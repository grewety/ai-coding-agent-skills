import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { parse } from "yaml";
import { partitionTestFiles } from "../scripts/test-shard.mjs";
import { discoverTestFiles } from "./test-shards.mjs";

const read = relative => readFile(new URL(`../skills/${relative}`, import.meta.url), "utf8");

test("the native workflow schedules the full test inventory on each OS", async () => {
  const workflow = parse(await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"));
  const native = workflow.jobs["verify-native"];
  const { include } = native.strategy.matrix;
  assert.equal(native.steps.find(step => step.run === "npm test")?.if, "matrix.total_shards == 1");
  assert.equal(native.env?.TEST_SHARD_TIMINGS, "${{ matrix.os == 'macos-latest' && '1' || '' }}");
  assert.equal(include.length, 10);
  const files = discoverTestFiles();
  assert.deepEqual(files.filter(name => /^delivery-operations.*\.test\.mjs$/.test(name)), [
    "delivery-operations-briefs.test.mjs",
    "delivery-operations-supervisor.test.mjs",
    "delivery-operations.test.mjs",
  ]);
  for (const [os, platform] of [["ubuntu-latest", "linux"], ["macos-latest", "darwin"], ["windows-latest", "win32"]]) {
    const entries = include.filter(entry => entry.os === os);
    assert.equal(entries.length, platform === "win32" ? 8 : 1, os);
    const shards = partitionTestFiles(files, entries.length, platform);
    const assigned = entries.flatMap(({ shard, total_shards }) => {
      assert.equal(total_shards, entries.length);
      return shards[shard - 1];
    });
    assert.deepEqual(assigned.sort(), files, os);
  }
});

const benchmarkWorkflow = new URL("../.github/workflows/ci-runner-benchmark.yml", import.meta.url);

test("runner benchmark dispatch choices select approved labels and complete shard assignments", async () => {
  const workflow = parse(await readFile(benchmarkWorkflow, "utf8"));
  const inputs = workflow.on.workflow_dispatch.inputs;
  assert.deepEqual(Object.keys(inputs), ["provider", "os_filter", "windows_shards"]);
  const labels = {
    github: ["ubuntu-latest", "macos-latest", "windows-latest"],
    avrea: ["avrea-ubuntu-latest-4-vcpu", "avrea-macos-latest", "avrea-windows-latest"],
    blacksmith: ["blacksmith-4vcpu-ubuntu-2404", "blacksmith-6vcpu-macos-latest", "blacksmith-4vcpu-windows-2025"],
  };
  const systems = ["linux", "macos", "windows"];
  for (const [name, required, defaultValue, options] of [
    ["provider", true, "github", Object.keys(labels)],
    ["os_filter", false, "all", ["all", ...systems]],
    ["windows_shards", false, "8", ["1", "4", "8"]],
  ]) {
    assert.equal(inputs[name].type, "choice");
    assert.equal(inputs[name].required, required);
    assert.equal(inputs[name].default, defaultValue);
    assert.deepEqual(inputs[name].options, options);
  }

  const { plan, benchmark } = workflow.jobs;
  const matrixStep = plan.steps.find(step => step.id === "matrix");
  assert.deepEqual(matrixStep.env, {
    PROVIDER: "${{ inputs.provider }}",
    OS_FILTER: "${{ inputs.os_filter }}",
    WINDOWS_SHARDS: "${{ inputs.windows_shards }}",
  });
  assert.equal(plan.outputs.matrix, "${{ steps.matrix.outputs.matrix }}");
  assert.equal(benchmark.needs, "plan");
  assert.equal(benchmark["runs-on"], "${{ matrix.runner }}");
  assert.equal(benchmark.strategy.matrix, "${{ fromJSON(needs.plan.outputs.matrix) }}");
  assert.equal(benchmark.strategy["fail-fast"], false);

  const script = new Script(matrixStep.run.match(/^node -e '([\s\S]*)'\s*$/)[1]);
  function planMatrix(env) {
    let output = "";
    script.runInNewContext({
      process: { env: { ...env, GITHUB_OUTPUT: "matrix-output" } },
      require(name) {
        assert.equal(name, "node:fs");
        return {
          appendFileSync(file, message) {
            assert.equal(file, "matrix-output");
            output += message;
          },
        };
      },
    });
    assert.match(output, /^matrix=[^\r\n]+\n$/);
    return JSON.parse(output.slice("matrix=".length)).include;
  }

  const files = discoverTestFiles();
  for (const count of [1, 4, 8]) {
    assert.deepEqual(partitionTestFiles(files, count, "win32").flat().sort(), files);
  }
  for (const [provider, runners] of Object.entries(labels)) {
    for (const filter of inputs.os_filter.options) {
      for (const count of inputs.windows_shards.options) {
        const matrix = planMatrix({ PROVIDER: provider, OS_FILTER: filter, WINDOWS_SHARDS: count });
        const expected = systems.flatMap((os, index) => {
          if (filter !== "all" && filter !== os) return [];
          const total_shards = os === "windows" ? Number(count) : 1;
          return Array.from({ length: total_shards }, (_, shard) => ({
            runner: runners[index], shard: shard + 1, total_shards,
          }));
        });
        assert.deepEqual(matrix, expected, [provider, filter, count].join("/"));
      }
    }
  }
  const valid = { PROVIDER: "github", OS_FILTER: "all", WINDOWS_SHARDS: "8" };
  assert.throws(() => planMatrix({ ...valid, PROVIDER: "__proto__" }), /Unsupported benchmark provider/);
  assert.throws(() => planMatrix({ ...valid, OS_FILTER: "constructor" }), /Unsupported OS filter/);
  assert.throws(() => planMatrix({ ...valid, WINDOWS_SHARDS: "08" }), /Unsupported Windows shard count/);
});

test("runner benchmark times the native workload and audits Windows fixture tools", async () => {
  const workflow = parse(await readFile(benchmarkWorkflow, "utf8"));
  const steps = workflow.jobs.benchmark.steps;
  assert.equal(workflow.env.TEST_SHARD_TIMINGS, "1");
  assert.match(steps[0].run, /date -u.*\n.*Job start \(UTC\).*\$GITHUB_STEP_SUMMARY/);
  const audit = steps.find(step => step.if === "runner.os == 'Windows'");
  assert.equal(audit.shell, "pwsh");
  assert.match(audit.run, /usr\/bin[\s\S]*GITHUB_PATH/);
  assert.match(audit.run, /RUNNER_TOOL_CACHE[\s\S]*Get-Command python\.exe[\s\S]*standard locations/);
  assert.match(audit.run, /PSVersionTable\.PSVersion/);
  assert.match(audit.run, /''win-amd64''/);
  assert.doesNotMatch(audit.run, /"win-amd64"/);
  assert.match(audit.run, /icacls\.exe/);
  assert.match(audit.run, /finally\s*\{\s*\$global:LASTEXITCODE = 0/);
  assert.match(audit.run, /\$global:LASTEXITCODE = 0\s*$/);
  assert.match(audit.run, /\\csc\.exe/);

  const workload = steps.at(-1);
  assert.deepEqual(workload.env, {
    SHARD: "${{ matrix.shard }}",
    TOTAL_SHARDS: "${{ matrix.total_shards }}",
  });
  assert.equal(workload.shell, "bash");
  assert.match(workload.run, /exit %s.*\$GITHUB_STEP_SUMMARY/);
  assert.match(workload.run, /run_timed npm ci\nif \[\[ "\$TOTAL_SHARDS" == 1 \]\]; then\n  run_timed npm test\nelse\n  run_timed npm run test:shard -- --shard "\$SHARD\/\$TOTAL_SHARDS"\nfi\nrun_timed npm run build/);
});

test("transport requires consent before mutation and documents safe lifecycle units", async () => {
  const s = await read("autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md");
  const watcher = await read("autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md");
  assert.match(s, /Before reservation or any mutating pane command/);
  assert.match(s, /timed.out.*cancelled.*unanswered/is);
  assert.match(s, /sole candidate.*exec.*never.*consent/is);
  assert.match(s, /--orchestrator/);
  assert.match(s, /--selection/);
  assert.doesNotMatch(s, /\| python3/);
  assert.match(s, /terminal-adapters\.md#lifecycle-watch/);
  assert.match(watcher, /herdr_lifecycle_watch\.mjs/);
  assert.match(s, /--inspect/);
  assert.match(s, /resolveLegacyRouteRequest/);
  assert.match(s, /retired-route/);
  assert.match(watcher, /--wait-armed/);
  assert.match(watcher, /notify=true/);
  assert.match(watcher, /inconclusive_fast/);
  assert.match(watcher, /--resume-from/);
  assert.match(watcher, /never poll, run `herdr agent wait`, or inject input/);
  assert.match(s, /issue #141194/i);
  assert.match(s, /per-handoff\s+operator approval/i);
  assert.match(s, /only handoff authority/i);
  assert.match(watcher, /watcher receipt never authorizes a role handoff/i);
  const orchestration = await read("autonomous-ai-agents/autonomous-implementation-review/SKILL.md");
  assert.match(orchestration, /Iteration budget exhausted/);
  assert.match(orchestration, /never self-continues or\s+switches role/is);
  assert.match(orchestration, /Stop discovery once/);
  assert.match(orchestration, /Reuse.*evidence/);
  assert.match(orchestration, /installed.*version.*source/s);
});
