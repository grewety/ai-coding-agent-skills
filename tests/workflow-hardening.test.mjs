import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { parse } from "yaml";
import { partitionTestFiles } from "../scripts/test-shard.mjs";
import { discoverTestFiles } from "./test-shards.mjs";

const read = relative => readFile(new URL(`../skills/${relative}`, import.meta.url), "utf8");

// Consume quoted strings and result references whole to keep their punctuation out of the scan.
const conditionTokens = new RegExp([
  /(?<![\w.-])(?<status>always|success|failure|cancelled)\s*\(\s*\)/.source,
  /(?<![\w.-])needs\s*(?:\.\s*(?<property>[\w-]+)|\[\s*'(?<index>[\w-]+)'\s*\])/.source +
    /\s*(?:\.\s*result(?![\w-])|\[\s*'result'\s*\])/.source,
  /'(?:[^']|'')*'/.source,
  /!=|\S/.source,
].join("|"), "gi");

// Track unary ! on status tokens and groups. Comparisons do not change polarity,
// and negating an outer function does not negate status calls in its arguments.
function jobCondition(value) {
  const expression = String(value ?? "").trim().replace(/^\$\{\{([\s\S]*)\}\}$/, "$1").trim();
  const results = new Set();
  const groupNegations = [];
  let groupNegated = false;
  let pendingNegation = false;
  let hasExplicitStatus = false;
  let hasSuccess = false;
  let hasSkipSafeStatus = false;

  for (const { 0: token, groups: { status, property, index } } of expression.matchAll(conditionTokens)) {
    if (token === "!") {
      pendingNegation = !pendingNegation;
      continue;
    }
    if (token === "(") {
      groupNegations.push(groupNegated);
      groupNegated = groupNegated !== pendingNegation;
    } else if (token === ")") {
      groupNegated = groupNegations.pop() ?? false;
    } else if (status) {
      const name = status.toLowerCase();
      const negated = groupNegated !== pendingNegation;
      hasExplicitStatus = true;
      hasSuccess ||= name === "success";
      hasSkipSafeStatus ||= negated ? name === "cancelled" : name === "always" || name === "failure";
    } else if (property || index) {
      results.add(property ?? index);
    }
    pendingNegation = false;
  }

  return {
    hasExplicitStatus,
    hasBypassStatus: hasSkipSafeStatus && !hasSuccess,
    results,
    usesStatusOnlyOptIn: /^(?:always|failure)\s*\(\s*\)$/i.test(expression),
  };
}

function skippedAncestorViolations(workflow, workflowName) {
  const jobs = workflow?.jobs;
  assert.ok(jobs && typeof jobs === "object" && !Array.isArray(jobs), `${workflowName}: expected a jobs mapping`);
  const visited = new Map();
  const visiting = new Set();
  const violations = [];

  function visit(id) {
    if (visited.has(id)) return visited.get(id);
    assert.ok(Object.hasOwn(jobs, id), `${workflowName}: unknown job ${id}`);
    assert.ok(!visiting.has(id), `${workflowName}: dependency cycle at ${id}`);
    visiting.add(id);

    const job = jobs[id];
    const condition = jobCondition(job.if);
    const needs = typeof job.needs === "string" ? [job.needs] : (job.needs ?? []);
    const upstream = needs.map(visit);
    const affected = needs.filter((_, index) => upstream[index].hasSkippedAncestorBypass);
    for (const need of affected) {
      if (!condition.usesStatusOnlyOptIn && (!condition.hasBypassStatus || !condition.results.has(need))) {
        violations.push(`${workflowName}: ${id} needs a status function that permits skips and a needs.${need}.result check, or standalone always() or failure()`);
      }
    }

    const hasConditionalAncestor = upstream.some(ancestor => ancestor.isConditional || ancestor.hasConditionalAncestor);
    const summary = {
      isConditional: Object.hasOwn(job, "if"),
      hasConditionalAncestor,
      // Any status call removes GitHub's implicit success() check on this hop.
      hasSkippedAncestorBypass: affected.length > 0 || (hasConditionalAncestor && condition.hasExplicitStatus),
    };
    visiting.delete(id);
    visited.set(id, summary);
    return summary;
  }

  Object.keys(jobs).forEach(visit);
  return violations;
}

test("workflow jobs explicitly handle results downstream of a skipped ancestor bypass", async () => {
  const workflows = new URL("../.github/workflows/", import.meta.url);
  const filenames = (await readdir(workflows)).filter(name => /\.ya?ml$/i.test(name)).sort();
  assert.ok(filenames.some(name => /^publish-skills\.ya?ml$/i.test(name)));
  const violations = await Promise.all(filenames.map(async name => {
    const workflow = parse(await readFile(new URL(name, workflows), "utf8"));
    return skippedAncestorViolations(workflow, name);
  }));
  assert.deepEqual(violations.flat(), []);
});

test("the guard catches implicit success in a Pages deployment fixture", () => {
  const workflow = parse(`
jobs:
  check_dispatch:
    if: github.event_name == 'workflow_dispatch'
  build:
    needs: check_dispatch
    if: \${{ !cancelled() && (github.event_name == 'push' || needs.check_dispatch.result == 'success') }}
  deploy:
    needs: build
    if: github.ref == 'refs/heads/main' && needs.build.result == 'success'
`);
  const expected = [
    "pages-fixture.yml: deploy needs a status function that permits skips and a needs.build.result check, or standalone always() or failure()",
  ];
  assert.deepEqual(skippedAncestorViolations(workflow, "pages-fixture.yml"), expected);

  workflow.jobs.build.if = "success() || needs.check_dispatch.result == 'skipped'";
  assert.deepEqual(skippedAncestorViolations(workflow, "pages-fixture.yml"), expected);
});

test("skipped ancestor guard follows bypasses across direct and multi-hop dependencies", () => {
  const workflow = parse(`
jobs:
  dispatch:
    if: github.event_name == 'workflow_dispatch'
  prepare:
    needs: dispatch
  build:
    needs: prepare
    if: always()
  package-site:
    needs: [build, prepare]
  deploy:
    needs: package-site
`);
  const { jobs } = workflow;
  const violations = () => skippedAncestorViolations(workflow, "fixture.yml");
  const deployViolation = "fixture.yml: deploy needs a status function that permits skips and a needs.package-site.result check, or standalone always() or failure()";
  assert.deepEqual(violations(), [
    "fixture.yml: package-site needs a status function that permits skips and a needs.build.result check, or standalone always() or failure()",
    deployViolation,
  ]);

  jobs["package-site"].if = "${{ !cancelled() && needs.build.result == 'success' }}";
  for (const condition of [
    "needs.package-site.result == 'success'",
    "success() && needs['package-site']['result'] != 'skipped'",
    "success() && !cancelled() && needs.package-site.result == 'success'",
    "!always() && needs.package-site.result == 'success'",
    "! ( ALWAYS() ) && needs.package-site.result == 'success'",
    "!success() && needs.package-site.result == 'success'",
    "!!cancelled() && needs.package-site.result == 'success'",
    "!(github.event_name == 'push' || failure()) && needs.package-site.result == 'success'",
    "!failure() && needs.package-site.result == 'success'",
    "!(failure()) && needs.package-site.result == 'success'",
    "!(failure() == false) && needs.package-site.result == 'success'",
    "cancelled() != true && needs.package-site.result == 'success'",
    "!(github.event_name == 'push' || always()) && needs.package-site.result == 'success'",
    "!(success() || cancelled()) && needs.package-site.result == 'success'",
    "!(!cancelled() || github.event_name == 'push') && needs.package-site.result == 'success'",
    "always() && needs.build.result == 'success'",
    "!cancelled() && needs.package-site.outputs.result == 'success'",
    "!cancelled() && contains('needs.package-site.result', 'result')",
    "needs.build.outputs.msg == 'always()' && needs.package-site.result == 'success'",
    "needs.build.outputs.msg == 'failure()' && needs.package-site.result == 'success'",
    "contains('it''s always()', 'always') && needs.package-site.result == 'success'",
  ]) {
    jobs.deploy.if = condition;
    assert.deepEqual(violations(), [deployViolation], condition);
  }

  for (const status of [
    "!cancelled()",
    "ALWAYS ()",
    "failure()",
    "!failure() && !cancelled()",
    "!(x && cancelled())",
    "!(cancelled() || failure())",
    "!(!(x || failure()))",
    "!(x || cancelled()) && needs.build.outputs.msg == 'it''s success() ) !('",
    "!(x || y) && failure()",
    "!contains(x, failure())",
  ]) {
    jobs.deploy.if = `${status} && needs['package-site']['result'] != 'skipped'`;
    assert.deepEqual(violations(), [], status);
  }

  for (const status of ["always()", "failure()"]) {
    jobs.deploy.if = `\${{ ${status} }}`;
    assert.deepEqual(violations(), [], status);
  }
});

test("the guard detects intermediate cancellation overrides and ignores quoted status text", () => {
  const workflow = {
    jobs: {
      conditional: { if: "github.event_name == 'workflow_dispatch'" },
      M: { needs: "conditional", if: "cancelled() || github.event_name == 'push'" },
      deploy: { needs: "M" },
    },
  };
  const violations = () => skippedAncestorViolations(workflow, "fixture.yml");
  assert.deepEqual(violations(), [
    "fixture.yml: deploy needs a status function that permits skips and a needs.M.result check, or standalone always() or failure()",
  ]);
  for (const condition of [
    "needs.build.outputs.msg == 'always()'",
    "needs.build.outputs.msg == 'it''s failure()'",
    "contains('success()', 'success')",
  ]) {
    workflow.jobs.M.if = condition;
    assert.deepEqual(violations(), [], condition);
  }
});

test("quoted status text leaves skip propagation intact across multiple hops", () => {
  const workflow = {
    jobs: {
      conditional: { if: "github.event_name == 'workflow_dispatch'" },
      a: { needs: "conditional" },
      build: { needs: "a", if: "contains('success()', 'success')" },
      verify: { needs: "build" },
      deploy: { needs: "verify" },
    },
  };
  const violations = () => skippedAncestorViolations(workflow, "fixture.yml");
  assert.deepEqual(violations(), []);

  workflow.jobs.build.if = "success()";
  assert.deepEqual(violations(), [
    "fixture.yml: verify needs a status function that permits skips and a needs.build.result check, or standalone always() or failure()",
    "fixture.yml: deploy needs a status function that permits skips and a needs.verify.result check, or standalone always() or failure()",
  ]);
});

test("the skipped ancestor guard requires a jobs mapping", () => {
  for (const workflow of [null, {}, { jobs: null }, { jobs: true }, { jobs: "build" }, { jobs: [] }]) {
    assert.throws(() => skippedAncestorViolations(workflow, "fixture.yaml"), {
      name: "AssertionError",
      message: "fixture.yaml: expected a jobs mapping",
    });
  }
});

test("the native workflow schedules the full test inventory on each OS", async () => {
  const workflow = parse(await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"));
  const native = workflow.jobs["verify-native"];
  const { GITHUB_HOSTED_MATRIX, BLACKSMITH_MATRIX } = workflow.jobs.classify.steps.find(step => step.id === "paths").env;
  assert.equal(native.steps.find(step => step.run === "npm test")?.if, "matrix.total_shards == 1");
  assert.equal(native.env?.TEST_SHARD_TIMINGS,
    "${{ (matrix.os == 'macos-latest' || matrix.os == 'blacksmith-6vcpu-macos-latest') && '1' || '' }}");
  const step = workflow.jobs["verify-fast"].steps.find(step => step.run?.startsWith("node --test "));
  assert.equal(step.if, undefined);
  const focused = step.run.split(" ").slice(2);
  assert.equal(focused.length, 22);
  assert.equal(new Set(focused).size, 22);
  for (const file of [
    "documentation", "docs-site", "openspec-policy-context", "wave-train-watchdog", "wave-train-runner-derivation",
    "wave-train-runner-tick", "wave-train-runner-tick-custody", "wave-train-runner-tick-closeout",
    "wave-train-runner-tick-recovery", "wave-train-runner-tick-guards", "wave-train-runner-tick-settlement",
  ]) {
    assert.ok(focused.includes(`tests/${file}.test.mjs`));
  }
  const files = discoverTestFiles();
  assert.deepEqual(files.filter(name => /^delivery-operations.*\.test\.mjs$/.test(name)), [
    "delivery-operations-briefs-intake.test.mjs",
    "delivery-operations-briefs.test.mjs",
    "delivery-operations-env-probe.test.mjs",
    "delivery-operations-portfolio.test.mjs",
    "delivery-operations-supervisor-evaluation.test.mjs",
    "delivery-operations-supervisor-lifecycle.test.mjs",
    "delivery-operations-supervisor-runner-boundary.test.mjs",
    "delivery-operations-supervisor-runner-preclaim.test.mjs",
    "delivery-operations-supervisor-runner-recovery.test.mjs",
    "delivery-operations-supervisor-runner.test.mjs",
    "delivery-operations-supervisor.test.mjs",
    "delivery-operations.test.mjs",
  ]);
  const fallback = parse(GITHUB_HOSTED_MATRIX);
  const managed = parse(BLACKSMITH_MATRIX);
  assert.equal(fallback.length, 10);
  assert.equal(managed.length, 15);
  function checkCoverage(table, os, platform, count) {
    const entries = table.filter(entry => entry.os === os);
    assert.equal(entries.length, count, os);
    const shards = partitionTestFiles(files, count, platform);
    assert.deepEqual(partitionTestFiles(files.toReversed(), count, platform), shards, os);
    assert.deepEqual(entries.flatMap(({ shard, total_shards }) => {
      assert.equal(total_shards, count);
      assert.ok(shards[shard - 1]);
      return shards[shard - 1];
    }).sort(), files, os);
  }
  for (const [os, platform] of [["ubuntu-latest", "linux"], ["macos-latest", "darwin"], ["windows-latest", "win32"]]) {
    checkCoverage(fallback, os, platform, platform === "win32" ? 8 : 1);
  }
  for (const [os, platform, count] of [
    ["blacksmith-4vcpu-ubuntu-2404", "linux", 1],
    ["blacksmith-6vcpu-macos-latest", "darwin", 2],
    ["blacksmith-4vcpu-windows-2025", "win32", 12],
  ]) {
    checkCoverage(managed, os, platform, count);
  }
});

const benchmarkWorkflow = new URL("../.github/workflows/ci-runner-benchmark.yml", import.meta.url);

test("runner benchmark dispatch choices select approved labels and complete shard assignments", async () => {
  const workflow = parse(await readFile(benchmarkWorkflow, "utf8"));
  const inputs = workflow.on.workflow_dispatch.inputs;
  assert.deepEqual(Object.keys(inputs), ["provider", "os_filter", "windows_shards", "macos_shards"]);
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
    ["macos_shards", false, "1", ["1", "2"]],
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
    MACOS_SHARDS: "${{ inputs.macos_shards }}",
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
      for (const [windows, macos] of inputs.windows_shards.options.flatMap(windows =>
        inputs.macos_shards.options.map(macos => [windows, macos]))) {
        const matrix = planMatrix({ PROVIDER: provider, OS_FILTER: filter, WINDOWS_SHARDS: windows, MACOS_SHARDS: macos });
        const expected = systems.flatMap((os, index) => {
          if (filter !== "all" && filter !== os) return [];
          const total_shards = Number({ linux: 1, macos, windows }[os]);
          return Array.from({ length: total_shards }, (_, shard) => ({
            runner: runners[index], shard: shard + 1, total_shards,
          }));
        });
        assert.deepEqual(matrix, expected, [provider, filter, windows, macos].join("/"));
      }
    }
  }
  const valid = { PROVIDER: "github", OS_FILTER: "all", WINDOWS_SHARDS: "8", MACOS_SHARDS: "1" };
  assert.throws(() => planMatrix({ ...valid, PROVIDER: "__proto__" }), /Unsupported benchmark provider/);
  assert.throws(() => planMatrix({ ...valid, OS_FILTER: "constructor" }), /Unsupported OS filter/);
  assert.throws(() => planMatrix({ ...valid, WINDOWS_SHARDS: "08" }), /Unsupported Windows shard count/);
  assert.throws(() => planMatrix({ ...valid, MACOS_SHARDS: "4" }), /Unsupported macOS shard count/);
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

  const workload = steps.find(step => step.if === "runner.os != 'Windows'");
  assert.deepEqual(workload.env, {
    SHARD: "${{ matrix.shard }}",
    TOTAL_SHARDS: "${{ matrix.total_shards }}",
  });
  assert.equal(workload.shell, "bash");
  assert.match(workload.run, /exit %s.*\$GITHUB_STEP_SUMMARY/);
  assert.match(workload.run, /run_timed npm ci --ignore-scripts\nif \[\[ "\$TOTAL_SHARDS" == 1 \]\]; then\n  run_timed npm test\nelse\n  run_timed npm run test:shard -- --shard "\$SHARD\/\$TOTAL_SHARDS"\nfi\nrun_timed npm run build/);
  const windows = steps.at(-1);
  assert.equal(windows.if, "runner.os == 'Windows'");
  assert.equal(windows.shell, "pwsh");
  assert.deepEqual(windows.env, workload.env);
  assert.match(windows.run, /& npm @args\n  \$status = \$LASTEXITCODE[\s\S]*exit \{2\}.*GITHUB_STEP_SUMMARY\n  if \(\$status -ne 0\) \{ exit \$status \}/);
  assert.match(windows.run, /Invoke-TimedNpm ci --ignore-scripts\nif \(\$env:TOTAL_SHARDS -eq '1'\) \{\n  Invoke-TimedNpm test\n\} else \{\n  Invoke-TimedNpm run test:shard '--' --shard "\$env:SHARD\/\$env:TOTAL_SHARDS"\n\}\nInvoke-TimedNpm run build/);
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
