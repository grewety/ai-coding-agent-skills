import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
