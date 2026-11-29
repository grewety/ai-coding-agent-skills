import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = relative => readFile(new URL(`../skills/${relative}`, import.meta.url), "utf8");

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
