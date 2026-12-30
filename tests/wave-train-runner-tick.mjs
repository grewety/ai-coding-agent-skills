import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { acquireTick, assertLegacy, intent, newSlot, overlaps, requestHold, runTick, reap, sample,
  inspectDiff } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { claimLaunch, launchDir, linuxWorkload, machine, mono, record, save, terminate }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { assertDecisionAllowsWave, assertTickAllowed, createDecisionCard, inspectDecisionCard, verifyDecisionReply }
  from "../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs";
import { processIdentity } from "../skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs";
import { readCheckpoint, writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";

import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";

const scripts = new URL("../skills/delivery-operations/release-train-supervisor/scripts/", import.meta.url);
const cli = fileURLToPath(new URL("wave-train-runner.mjs", scripts));
const native = { skip: process.platform !== "linux" && "Linux subreaper fixture" };
const head = "b".repeat(40);
const wave = { wave_id: "demo-wave-1", grant_id: "demo" };
const mkdir = folder => fs.mkdirSync(folder, { mode: 0o700 });
const initial = key => newSlot(wave, { change_id: key, initial_head: head, stage: "brief" });
function scratch(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "tick-"));
  t.after(() => fs.rmSync(root, { force: true, recursive: true, maxRetries: 5 }));
  if (process.platform === "win32") execFileSync("icacls", [root, "/inheritance:r", "/grant:r", process.env.USERNAME + ":(OI)(CI)F"]);
  return root;
}

function abandoned(root) {
  const code = 'import { acquireTick } from ' + JSON.stringify(new URL("runner-tick.mjs", scripts).href) +
    '; await acquireTick(process.argv[1]); process.exit(0)';
  execFileSync(process.execPath, ["--input-type=module", "-e", code, root]);
}

test("manual and scheduled ticks serialize, including a two-contender stale takeover", async t => {
  const root = scratch(t);
  abandoned(root);
  const contenders = await Promise.all([acquireTick(root), acquireTick(root)]);
  assert.equal(contenders.filter(Boolean).length, 1);
  const manual = spawnSync(process.execPath, [cli, "tick", "--once", "--json", "--records-root", root], { encoding: "utf8" });
  assert.equal(manual.status, 0, manual.stderr);
  assert.deepEqual(JSON.parse(manual.stdout), { status: "busy" });
  assert.throws(() => assertLegacy(root, wave));
  await contenders.find(Boolean).release();
  assertLegacy(root, wave);
});

test("guard death before and after no-replace publication leaves recoverable custody", async t => {
  for (const point of ["guard", "removed", "published"]) {
    const root = scratch(t);
    if (point === "removed") abandoned(root);
    const code = 'import { acquireTick } from ' + JSON.stringify(new URL("runner-tick.mjs", scripts).href) +
      '; await acquireTick(process.argv[1],"tick",process.argv[2])';
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", code, root, point]);
    assert.notEqual(result.status, 0);
    const lease = await acquireTick(root);
    assert.ok(lease);
    await lease.release();
  }
});

test("slot decisions isolate peers, retry a second durable hold and keep old ledgers strict", t => {
  const root = scratch(t);
  const context = { recordsRoot: root, project: "demo" };
  const keys = ["first", "second"];
  for (const key of keys) {
    mkdir(path.join(root, key));
    requestHold(root, "demo", intent(initial(key), "phase1-propose", 1, 20000, machine(), false), "scope");
  }
  const first = inspectDecisionCard(context);
  assert.equal(first.scope, "slot");
  assert.throws(() => assertDecisionAllowsWave(root, "demo", Date.now()));
  assert.throws(() => assertTickAllowed(root, "demo", "first", keys));
  assertTickAllowed(root, "demo", "second", keys);
  const second = readCheckpoint(root, "slot", "second");
  assert.equal(second.tick.card, null);
  assert.equal(second.tick.hold, "scope");
  verifyDecisionReply(context, { cardId: first.cardId, code: "A2" });
  requestHold(root, "demo", second, "scope");
  assert.equal(inspectDecisionCard(context).changeId, "second");
  verifyDecisionReply(context, { cardId: second.tick.card, code: "A2" });
  createDecisionCard(context, { changeId: "first", gateType: first.gateType, summary: first.summary,
    dangerTag: first.dangerTag, options: first.options.map(o => ({ ...o, code: "B" + o.code[1] })) });
  assert.throws(() => assertTickAllowed(root, "demo", "second", keys));
});

test("clock rollback and a second sleep cannot confer extra deadline grace", () => {
  const slot = intent(initial("first"), "phase1-propose", 1, 100000, machine(), false);
  const deadline = Date.parse(slot.deadline_at);
  const wall = Date.parse(slot.last_tick_at);
  const start = slot.tick.elapsed;
  sample(slot, wall + 65000, start + 10);
  sample(slot, wall + 130000, start + 20);
  assert.equal(Date.parse(slot.deadline_at), deadline + 30000);
  assert.ok(sample(slot, wall, start + 30).rollback);
});

test("parallel candidates respect origin, path boundaries and case", () => {
  const row = (p, repository = "example/app") => ({ repository, scope_paths: [p] });
  assert.ok(overlaps(row("Src/"), row("src/lib", "Example/App")));
  assert.ok(!overlaps(row("src"), row("src-other")));
  assert.ok(!overlaps(row("src"), row("src", "example/docs")));
  assert.throws(() => overlaps(row("src"), row("../src")));
});

test("crashes before and after claim, gates and review preserve spend without granting credit", async t => {
  for (const operation of ["phase1-propose", "run-gates", "dispatch-review"]) {
    const root = scratch(t);
    const here = machine();
    mkdir(path.join(root, "sample"));
    const slot = intent(initial("sample"), operation, 3, 30000, here, false, Date.now() - 16000);
    slot.tick.elapsed = mono() - 16000;
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    if (operation !== "phase1-propose") {
      const dead = spawnSync(process.execPath, ["-e", ""]);
      claimLaunch(directory, { ...here, pid: dead.pid, start_token: "a".repeat(64), launch_id: slot.launch_id });
    }
    await reap(root, slot, here, "demo");
    assert.throws(() => claimLaunch(directory, { launch_id: slot.launch_id }));
    const saved = readCheckpoint(root, "slot", "sample");
    assert.ok(saved.tick.hold);
    assert.equal(saved.spend, 3);
    assert.equal(saved.attempts, 1);
    assert.equal(saved.gates, null);
    assert.equal(saved.review, null);
  }
});

async function until(predicate) {
  const deadline = Date.now() + 30000;
  while (!predicate()) {
    assert.ok(Date.now() < deadline, "fixture did not reach barrier");
    await wait(25);
  }
}

test("pause still reaps a hung setsid grandchild after leader exit", native, async t => {
  const root = scratch(t);
  mkdir(path.join(root, "sample"));
  const slot = intent(initial("sample"), "phase1-propose", 1, 5, machine(), false, Date.now() - 1000);
  const directory = launchDir(root, slot);
  mkdir(directory);
  save(path.join(root, "wave-train.pause"), {});
  writeCheckpoint(root, slot);
  claimLaunch(directory, { ...machine(), launch_id: slot.launch_id, pid: process.pid,
    start_token: processIdentity(process.pid).start });
  const marker = path.join(directory, "child");
  const script = 'const c=require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},30000)"],' +
    '{detached:true,stdio:"ignore"});c.unref();require("fs").writeFileSync(process.argv[1],String(c.pid))';
  const work = linuxWorkload(directory, { argv: [process.execPath, "-e", script, marker], cwd: root }, async () => {});
  await until(() => fs.existsSync(marker));
  const pid = Number(fs.readFileSync(marker));
  assert.equal(processIdentity(pid).group, pid);
  assert.equal((await runTick(root)).status, "held");
  const proof = await work;
  assert.ok(proof.stopped);
  assert.equal(processIdentity(pid), null);
  assert.equal(readCheckpoint(root, "slot", "sample").state, "running");
});

test("normal subreaper completion waits for a new session and verifies exit", native, async t => {
  const root = scratch(t);
  const script = 'require("child_process").spawn(process.execPath,["-e","setTimeout(()=>require(\'fs\').writeFileSync(\'done\',\'yes\'),100)"],' +
    '{detached:true,stdio:"ignore"}).unref()';
  const proof = await linuxWorkload(root, { argv: [process.execPath, "-e", script], cwd: root }, async () => {});
  assert.equal(proof.code, 0);
  assert.equal(fs.readFileSync(path.join(root, "done"), "utf8"), "yes");
});

function repository(root, key) {
  const worktree = path.join(root, key + "-git");
  mkdir(worktree);
  const git = (...args) => execFileSync("git", ["-C", worktree, ...args], { encoding: "utf8" }).trim();
  git("init", "-q", "-b", "change/" + key);
  git("remote", "add", "origin", "https://github.com/example/app.git");
  fs.writeFileSync(path.join(worktree, key), "base");
  git("add", key);
  git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "-qm", "base");
  const brief = path.join(root, "projects", "demo", "briefs", "next", key + ".md");
  fs.mkdirSync(path.dirname(brief), { recursive: true });
  fs.writeFileSync(brief, "---\nchange_id: " + key + "\nlane: next\nstage: brief\nscope_paths: " + key + "\n---\n");
  return { change_id: key, worktree, brief, lane: "next", stage: "brief", repository: "example/app",
    base: "main", initial_head: git("rev-parse", "HEAD"), max_attempts: 2, max_spend: 10,
    checks: ["unit"], reviewer: "auditor" };
}

test("dirty recovery snapshots binary changes once and preserves ambiguous edits", t => {
  const root = scratch(t);
  const m = repository(root, "sample");
  const slot = intent({ ...initial("sample"), head: m.initial_head }, "phase2-apply", 1, 20000, machine(), false);
  const file = path.join(m.worktree, "sample");
  fs.writeFileSync(file, Buffer.from([0, 1, 2]));
  inspectDiff(m, slot, root, true);
  const snapshot = record(path.join(root, fs.readdirSync(root).find(f => f.startsWith("recovery-"))));
  assert.match(snapshot.unstaged, /GIT binary patch/);
  const retry = intent(slot, "phase2-apply", 1, 20000, machine(), true);
  assert.throws(() => intent(retry, "phase2-apply", 1, 20000, machine(), true));
  fs.writeFileSync(path.join(m.worktree, "escape"), "keep");
  assert.throws(() => inspectDiff(m, slot, root, true));
  assert.deepEqual(fs.readFileSync(file), Buffer.from([0, 1, 2]));
});

test("wrapper crash leaves subreaper supervising a setsid child until verified shutdown", native, async t => {
  const directory = scratch(t);
  const marker = path.join(directory, "orphan");
  const program = 'const c=require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},30000)"],' +
    '{detached:true,stdio:"ignore"});c.unref();require("fs").writeFileSync(process.argv[1],String(c.pid))';
  const command = { argv: [process.execPath, "-e", program, marker], cwd: directory };
  const code = 'import { linuxWorkload } from ' + JSON.stringify(new URL("runner-wrapper.mjs", scripts).href) +
    '; await linuxWorkload(process.argv[1],JSON.parse(process.argv[2]),async()=>{})';
  const wrapper = spawn(process.execPath, ["--input-type=module", "-e", code, directory, JSON.stringify(command)]);
  await until(() => fs.existsSync(marker));
  const child = Number(fs.readFileSync(marker));
  wrapper.kill("SIGKILL");
  const handle = record(path.join(directory, "containment.json"));
  await terminate(directory, handle);
  await until(() => record(path.join(directory, "empty.json")));
  assert.equal(processIdentity(child), null);
  assert.equal(record(path.join(directory, "result.json")), null);
});

test("tick freezes parallel disjoint members before moves and resumes partial admission without backfill", native, async t => {
  const root = scratch(t);
  const state = scratch(t);
  const members = ["first", "second", "third"].map(key => repository(root, key));
  const now = Date.now();
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: now, expires_at_ms: now + 300000,
    max_waves: 2, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
  save(path.join(root, "grant.json"), grant);
  const digest = grantDigest(grant);
  const gh = path.join(root, "gh");
  fs.writeFileSync(gh, '#!/bin/sh\necho \'{"data":{"repository":{"nameWithOwner":"example/app","pullRequests":{"totalCount":0,"nodes":[],"pageInfo":{"hasNextPage":false,"endCursor":null}}}}}\'\n', { mode: 0o700 });
  const old = process.env.PATH;
  process.env.PATH = root + path.delimiter + old;
  t.after(() => { process.env.PATH = old; });
  const source = `
import fs from "node:fs";
import path from "node:path";
const members = ${JSON.stringify(members)};
const root = ${JSON.stringify(root)};
export default {
  vault: root, project: "demo", adapter: "herdr", grant: "${digest}",
  observe: request => ({ ...request, members, observed_at: Date.now(), revoked: false, phase_authority: true,
    live_scope_verified: true, adapter_qualified: true, adapter: "herdr", custody_verified: true,
    budget_available: true, run_state: "active", goal_drift: false, scope_drift: false, invariant_drift: false,
    ci_failure: false, security_finding: false, timeout_ms: 60000, cost: 1 }),
  moveTick({change_id}) {
    if (!fs.existsSync(path.join(root,"waves/demo-wave-1.json"))) throw Error();
    const from = members.find(m=>m.change_id===change_id).brief;
    const dest = path.resolve(path.dirname(from),"../now",change_id+".md");
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.renameSync(from,dest);
    fs.writeFileSync(dest,fs.readFileSync(dest,"utf8").replace("lane: next","lane: now"));
    if (fs.existsSync(path.join(root,"interrupt"))) {
      fs.writeFileSync(path.join(root,"wave-train.pause"),"");
      throw Error();
    }
  },
  prepareTick({member}) {
    const barrier = "setInterval(()=>{if(require('fs').existsSync(process.argv[1]))process.exit(1)},50);" +
      "setTimeout(()=>process.exit(2),45000)";
    return {cwd:member.worktree,argv:[process.execPath,"-e",barrier,path.join(root,"wave-train.pause")]};
  }
};`;
  const pin = hash(source);
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  const registry = path.join(state, "registry.json");
  save(registry, [{ root, project: "demo", host_sha256: pin, grant_sha256: digest, vault: root, status: "idle", restarts: [] }]);
  const tick = () => runTick(root, pin, state);
  assert.equal((await tick()).status, "held");
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  const legacy = path.join(root, "demo-wave-1.claim.json");
  save(legacy, {});
  assert.equal((await tick()).status, "held");
  fs.unlinkSync(legacy);
  const interrupt = path.join(root, "interrupt");
  save(interrupt, {});
  assert.equal((await tick()).status, "held");
  const frozen = readCheckpoint(root, "wave", "demo-wave-1");
  assert.deepEqual(frozen.members.map(m => m.change_id), ["first", "second"]);
  assert.throws(() => assertLegacy(root, grant));
  fs.unlinkSync(interrupt);
  fs.unlinkSync(path.join(root, "wave-train.pause"));
  const launched = await tick();
  assert.deepEqual(launched.slots.map(s => s.status), ["launched", "launched"]);
  assert.ok(fs.existsSync(members[2].brief));
  const dirs = frozen.members.map(m => launchDir(root, readCheckpoint(root, "slot", m.change_id)));
  await until(() => dirs.every(d => record(path.join(d, "go.json"))));
  assert.ok(dirs.every(d => !record(path.join(d, "empty.json"))));
  save(path.join(root, "wave-train.pause"), {});
  await until(() => dirs.every(d => record(path.join(d, "result.json"))));
  await until(() => dirs.every(d => !processIdentity(record(path.join(d, "claim.json")).pid)));
  assert.equal((await tick()).status, "held");
  for (const m of frozen.members) {
    const slot = readCheckpoint(root, "slot", m.change_id);
    assert.equal(slot.state, "exited");
    assert.equal(slot.attempts, 1);
  }
  assert.deepEqual(readCheckpoint(root, "wave", "demo-wave-1"), frozen);
});

test("foreign boot and PID reuse never authorize cleanup or replacement", async t => {
  for (const foreign of [true, false]) {
    const root = scratch(t);
    const here = machine();
    const identity = foreign ? { ...here, boot_id: "other", host_id: "elsewhere" } : here;
    const slot = intent(initial("sample"), "run-gates", 1, 5, identity, false, Date.now() - 1500);
    mkdir(path.join(root, slot.change_id));
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    claimLaunch(directory, { ...identity, launch_id: slot.launch_id, pid: process.pid,
      start_token: foreign ? processIdentity(process.pid).start : "f".repeat(64) });
    save(path.join(directory, "containment.json"), { kind: "core", terminal: "synthetic" });
    let calls = 0;
    await reap(root, slot, here, "demo", () => { calls++; });
    assert.equal(calls, 0);
    const retained = readCheckpoint(root, "slot", "sample");
    assert.ok(retained.tick.hold);
    assert.equal(retained.tick.consumed, false);
  }
});

test("exit receipts are consumed once and gate evidence must match the launch HEAD", async t => {
  for (const forged of [false, true]) {
    const root = scratch(t);
    const here = machine();
    const plan = { planCommit: head, planDigest: "a".repeat(64) };
    const slot = intent({ ...initial("sample"), ...plan, gates: "awaiting" }, "run-gates", 2, 30000, here, false);
    mkdir(path.join(root, slot.change_id));
    const directory = launchDir(root, slot);
    mkdir(directory);
    writeCheckpoint(root, slot);
    const dead = spawnSync(process.execPath, ["-e", ""]);
    const owner = { ...here, launch_id: slot.launch_id, pid: dead.pid, start_token: "c".repeat(64) };
    claimLaunch(directory, owner);
    save(path.join(directory, "containment.json"), { kind: "core", terminal: "synthetic" });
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

test("result reader never ingests or unlinks an outstanding hard link", t => {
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
