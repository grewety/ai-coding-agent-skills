import { test as nodeTest } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { acquireTick, intent, runTick, reap, reconcileReservations }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { claimLaunch, launchDir, machine, mono, record, save }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { readCheckpoint, writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { closeWave, publish, reconcileMember, tickPosition }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-integration.mjs";
import { tickCases, head, wave, mkdir, initial, scratch, repository, integrationFixture } from "./wave-train-runner-tick-helpers.mjs";

const { isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

isolated("exit receipts are consumed once and gate evidence must match the launch HEAD", async t => {
  for (const forged of [false, true]) {
    const root = scratch(t);
    const here = machine();
    const plan = { planCommit: head, planDigest: "a".repeat(64) };
    const slot = intent({ ...initial("sample"), ...plan, gates: "awaiting" }, "run-gates", 2, 30000, here, false, Date.now(), "core");
    mkdir(path.join(root, slot.change_id));
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    const dead = spawnSync(process.execPath, ["-e", ""]);
    const owner = { ...here, launch_id: slot.launch_id, pid: dead.pid, start_token: "c".repeat(64) };
    claimLaunch(directory, owner);
    save(path.join(directory, "containment.json"), { kind: "core", terminal: "t22q", server: "demo", space: "s1", attempt: slot.launch_id });
    const pass = { ...plan, head: forged ? "d".repeat(40) : head, change_id: "sample",
      identity: "unit", verdict: "pass", evidence: "e".repeat(64) };
    save(path.join(directory, "result.json"), { ...owner, ...plan, head, operation: "run-gates",
      wave_id: wave.wave_id, change_id: "sample", code: 0, stopped: false, result: { head, gates: [pass] } });
    for (let i = 0; i < 2; i++) {
      const current = readCheckpoint(root, "slot", "sample");
      await reap(root, current, here, "demo", async () => ({ verifyContainment: async () => true, treeEmpty: async () => true }));
    }
    const saved = readCheckpoint(root, "slot", "sample");
    assert.equal(saved.spend, 2);
    assert.equal(saved.tick.consumed, !forged);
    assert.deepEqual(saved.gates, forged ? "awaiting" : [pass]);
  }
});

isolated("result reader never ingests or unlinks an outstanding hard link", t => {
  const root = scratch(t);
  const target = path.join(root, "result.json");
  const sibling = path.join(root, "other.json");
  save(target, { code: 0 });
  fs.linkSync(target, sibling);
  assert.throws(() => record(target));
  assert.equal(fs.lstatSync(target).nlink, 2);
  fs.unlinkSync(sibling);
  assert.deepEqual(record(target), { code: 0 });
});

isolated("expired grant releases interrupted reservations and consumed launches even after closeout", async t => {
  const root = scratch(t);
  const state = scratch(t);
  const project = "demo";
  const member = { ...repository(root, "sample"), scope_paths: ["sample"] };
  mkdir(path.join(root, "sample"));
  mkdir(path.join(root, "waves"));
  const frozen = { ...wave, wave_ordinal: 1, schema_version: 1, started_at: new Date().toISOString(),
    members: [member], closeout: {} };
  writeCheckpoint(root, frozen);
  const slot = initial("sample");
  writeCheckpoint(root, slot);
  const grant = { schema_version: 1, project, grant_id: "demo", issued_at_ms: 1, expires_at_ms: 300000,
    max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
  save(path.join(root, "grant.json"), grant);
  save(path.join(state, "registry.json"), [{ root, project, host_sha256: "a".repeat(64), grant_sha256: grantDigest(grant),
    vault: root, status: "idle", restarts: [] }]);
  const pending = intent(slot, "phase1-propose", 1, 30000, machine(), false, Date.now() - 20000);

  const ledger = path.join(state, "driver-reservations.json");
  const reservations = [{ ...wave, project, repository: member.repository, change_id: "sample",
    scope_paths: member.scope_paths, previous_launch_id: null, launch_id: pending.launch_id }];
  const reserve = () => save(ledger, { schema_version: 1, reservations }, true);
  // Crash after the intent reservation, then crash after slot publication.
  reserve();
  await runTick(root, null, state);
  assert.deepEqual(record(ledger).reservations, []);
  reserve();
  mkdir(launchDir(root, pending));
  pending.last_tick_at = new Date().toISOString();
  pending.tick.elapsed = mono();
  writeCheckpoint(root, pending);
  await runTick(root, null, state);
  assert.equal(readCheckpoint(root, "slot", "sample").state, "exited");
  assert.deepEqual(record(ledger).reservations, []);
  reserve();
  writeCheckpoint(root, { ...frozen, closeout: { terminal: "d".repeat(64) } });
  const guard = await acquireTick(state, "portfolio");
  try { await reconcileReservations(state, guard); }
  finally { await guard.release(); }
  assert.deepEqual(record(ledger).reservations, []);
});

isolated("a bound never-started result permits retry without gate credit", async t => {
  const root = scratch(t);
  const here = machine();
  const slot = intent(initial("sample"), "phase1-propose", 2, 30000, here, false);
  mkdir(path.join(root, "sample"));
  const directory = launchDir(root, slot);
  mkdir(directory);
  writeCheckpoint(root, slot);
  const owner = { ...here, pid: spawnSync(process.execPath, ["-e", ""]).pid,
    start_token: "c".repeat(64), launch_id: slot.launch_id };
  claimLaunch(directory, owner);
  save(path.join(directory, "result.json"), { ...owner, head, operation: "phase1-propose", wave_id: wave.wave_id,
    planCommit: null, planDigest: null, change_id: "sample", started: false, code: 125, stopped: true, result: null });
  await reap(root, slot, here, "demo");
  const exited = readCheckpoint(root, "slot", "sample");
  assert.equal(exited.state, "exited");
  assert.equal(exited.tick.hold, null);
  const retry = intent(exited, "phase1-propose", 2, 30000, here, false);
  assert.equal(retry.spend, 4);
  assert.equal(retry.gates, null);
});

isolated("a missing result after verified empty exit preserves a clean checkout for retry", async t => {
  const root = scratch(t);
  const m = repository(root, "sample");
  mkdir(path.join(root, "waves"));
  mkdir(path.join(root, "sample"));
  writeCheckpoint(root, { ...wave, wave_ordinal: 1, schema_version: 1, started_at: new Date().toISOString(),
    members: [m], closeout: {} });
  const slot = intent({ ...initial("sample"), head: m.initial_head }, "phase1-propose", 1, 100000, machine(), false);
  const directory = launchDir(root, slot);
  mkdir(directory);
  writeCheckpoint(root, slot);
  const dead = spawnSync(process.execPath, ["-e", ""]).pid;
  claimLaunch(directory, { ...machine(), pid: dead, start_token: "a".repeat(64), launch_id: slot.launch_id });
  save(path.join(directory, "containment.json"), { kind: "subreaper", pid: dead, start: "b".repeat(64) });
  save(path.join(directory, "empty.json"), { pid: dead, stopped: false, code: 0 });
  await reap(root, slot, machine(), "demo");
  const saved = readCheckpoint(root, "slot", "sample");
  assert.ok(saved.tick.consumed);
  assert.equal(saved.gates, null);
  assert.equal(saved.review, null);
});

for (const external of [false, true]) {
  isolated("Tick resumes bounded slots through verified settlement " + (external ? "external" : "squash"), async t => {
    const { ctx, root, wave, member, slot, actions, crash, before, remote, grant } = integrationFixture(t, external);
    const expected = ["push", "create-pr", ...(external ? ["contribute", "retire-timers"] : ["merge", "archive", "brief-ship"]),
      "settlement", "wave-recap", "pitfalls", "relay"];
    expected.forEach(op => crash.add(op));
    const read = () => readCheckpoint(root, "wave", wave.wave_id);
    const next = async () => {
      const current = read();
      if (actions.includes("settlement") && !crash.has("wave-recap")) return closeWave(ctx, current);
      if (!remote.pr) return publish(ctx, current, member, slot);
      if (await closeWave(ctx, current)) return true;
      await reconcileMember(ctx, current, member, slot, remote.pr.merged ? "closeout" : "merge-ready");
      return closeWave(ctx, current);
    };
    for (const op of expected) {
      assert.ok(tickPosition(root, grant, 3).current);
      before.add(op);
      await assert.rejects(next(), /before effect/);
      assert.ok(!actions.includes(op));
      assert.ok(tickPosition(root, grant, 3).current);
      await assert.rejects(next(), /lost acknowledgement/);
      assert.equal(actions.at(-1), op);
    }
    assert.equal(await next(), true);
    assert.deepEqual(actions, expected);
    assert.equal(tickPosition(root, grant, 3).wave, 2);
    const lane = external ? ["contributed"] : ["shipped", "2026-12"];
    const brief = path.resolve(path.dirname(member.brief), "..", ...lane, member.change_id + ".md");
    fs.appendFileSync(brief, "Later wiki link\n");
    assert.equal(tickPosition(root, grant, 3).wave, 2);
    fs.renameSync(brief, member.brief);
    assert.equal(tickPosition(root, grant, 3).wave, 2);
    fs.appendFileSync(path.join(root, wave.wave_id + ".relay.json"), "invalid");
    assert.throws(() => tickPosition(root, grant, 3));
  });
}

runIsolated();
