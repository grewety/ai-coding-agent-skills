import { test as nodeTest } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { wrapperContext, assertLegacy, intent, overlaps, requestHold, runTick, reap, sample, inspectDiff, observeSlots }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { claimLaunch, launchDir, machine, mono, record, save }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { assertDecisionAllowsWave, assertTickAllowed, createDecisionCard, inspectDecisionCard, verifyDecisionReply }
  from "../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs";
import { boundedTurn, processIdentity } from "../skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs";
import { inSlotScope, readCheckpoint, writeCheckpoint }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { enroll, patrol, observations, statusServer }
  from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";
import { derive } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-derivation.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { closeWave, publish, reconcileMember, tickPosition }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-integration.mjs";
import { verifiedHost } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs";
import { approve, explain, migrate } from "../skills/delivery-operations/release-train-supervisor/scripts/pipeline-resolve.mjs";
import { tickCases, scripts, cli, native, wave, mkdir, initial, scratch, until, repository, tickPipeline, integrationFixture }
  from "./wave-train-runner-tick-helpers.mjs";

const { test, isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

isolated("slot decisions isolate peers, retry a second durable hold and keep old ledgers strict", t => {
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

isolated("crashes before and after claim, gates and review preserve spend without granting credit", async t => {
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
    if (operation === "phase1-propose") {
      assert.equal(saved.state, "exited");
      assert.ok(saved.tick.consumed);
      const retry = intent(saved, operation, 3, 30000, here, false);
      assert.equal(retry.attempts, 2);
      assert.equal(retry.spend, 6);
    } else assert.ok(saved.tick.hold);
    assert.equal(saved.spend, 3);
    assert.equal(saved.attempts, 1);
    assert.equal(saved.gates, null);
    assert.equal(saved.review, null);
  }
});

test("tick freezes parallel disjoint members before moves and resumes partial admission without backfill", native, async t => {
  const root = scratch(t);
  const state = scratch(t);
  const members = ["first", "second", "third"].map(key => repository(root, key));
  const now = Date.now();
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: now, expires_at_ms: now + 300000,
    max_waves: 2, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
  tickPipeline(root, grant);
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
  vault: root, project: "demo", adapter: "herdr", policy_required: false, pipelines: ["${grant.pipeline_sha256}"],
  get tickContainment() { return fs.existsSync(path.join(root,"unsupported")) ? "core" : null; },
  observe(request) {
    if (request.operation === "tick-intent" && fs.existsSync(path.join(root,"interrupt-reservation"))) {
      if (!fs.existsSync(path.join(root,"wave-train.pause"))) fs.writeFileSync(path.join(root,"wave-train.pause"),"");
      throw Error("interrupted reservation");
    }
    return { ...request, members, observed_at: Date.now(), revoked: false, phase_authority: true,
    live_scope_verified: true, adapter_qualified: true, adapter: "herdr", custody_verified: true,
    budget_available: true, run_state: "active", goal_drift: false, scope_drift: false, invariant_drift: false,
    ci_failure: false, security_finding: false, timeout_ms: 60000, cost: 1 };
  },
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
  captureTick() { throw Error("No successful exit expected"); },
  prepareTick({member}) {
    const barrier = "setInterval(()=>{if(require('fs').existsSync(process.argv[1]))process.exit(1)},50);" +
      "setTimeout(()=>process.exit(2),45000)";
    return {cwd:member.worktree,argv:[process.execPath,"-e",barrier,path.join(root,"wave-train.pause")]};
  }
};`;
  const pin = hash(source);
  grant.host_sha256 = pin;
  save(path.join(root, "grant.json"), grant);
  const digest = grantDigest(grant);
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
  const unsupported = path.join(root, "unsupported");
  save(unsupported, {});
  const denied = await tick();
  assert.ok(denied.slots.every(row => row.reason === "containment-unsupported"));
  assert.equal(readCheckpoint(root, "slot", "first").spend, 0);
  assert.deepEqual(record(path.join(state, "driver-reservations.json")).reservations, []);
  fs.unlinkSync(unsupported);
  const pending = path.join(root, "interrupt-reservation");
  save(pending, {});
  assert.equal((await tick()).status, "held");
  const ledger = path.join(state, "driver-reservations.json");
  assert.equal(record(ledger).reservations.length, 1);
  assert.equal(readCheckpoint(root, "slot", "first").attempts, 0);
  assert.equal((await tick()).status, "held");
  assert.deepEqual(record(ledger).reservations, []);
  fs.unlinkSync(pending);
  fs.unlinkSync(path.join(root, "wave-train.pause"));
  const launched = await tick();
  assert.deepEqual(launched.slots.map(s => s.status), ["launched", "launched"]);
  assert.ok(fs.existsSync(members[2].brief));
  const dirs = frozen.members.map(m => launchDir(root, readCheckpoint(root, "slot", m.change_id)));
  await until(() => dirs.every(d => record(path.join(d, "go.json"))));
  assert.ok(dirs.every(d => !record(path.join(d, "empty.json"))));
  await t.test("wrapper releases the portfolio and revalidates after each transient patrol guard", async t => {
    const slot = readCheckpoint(root, "slot", "first");
    const context = await wrapperContext(root, slot, pin, state);
    const lock = path.join(state, "portfolio.lock");
    for (const guard of [registry + ".update", path.join(root, "runner.acquire")]) {
      mkdir(guard);
      const owners = new Set();
      const stat = fs.lstatSync;
      const probe = t.mock.method(fs, "lstatSync", (file, options) => {
        if (file === guard) {
          owners.add(record(lock).nonce);
          if (owners.size === 2 && fs.existsSync(guard)) fs.rmdirSync(guard);
        }
        return stat(file, options);
      });
      try { await context.authorize(); }
      finally { probe.mock.restore(); }
      assert.equal(owners.size, 2);
      assert.equal(record(lock), null);
    }
    save(path.join(root, "runner.lock"), {});
    await assert.rejects(context.authorize());
    fs.unlinkSync(path.join(root, "runner.lock"));
  });
  save(path.join(root, "wave-train.pause"), {});
  await until(() => dirs.every(d => record(path.join(d, "result.json"))));
  await until(() => dirs.every(d => !processIdentity(record(path.join(d, "claim.json")).pid)));
  assert.equal((await tick()).status, "held");
  for (const m of frozen.members) {
    const slot = readCheckpoint(root, "slot", m.change_id);
    assert.equal(slot.state, "exited");
    assert.equal(slot.attempts, 1);
  }
  assert.deepEqual(record(path.join(state, "driver-reservations.json")).reservations, []);
  const final = readCheckpoint(root, "wave", "demo-wave-1");
  assert.deepEqual({ ...final, closeout: frozen.closeout }, frozen);
  assert.equal(final.closeout.policy, frozen.closeout.policy);
  assert.equal(Object.keys(final.closeout).filter(k => k.startsWith("turn-")).length, 2);
});

test("bounded turns reject synchronous cancellation even when the host returns or throws", async () => {
  for (const throws of [false, true]) {
    const controller = new AbortController();
    const reason = new Error("custody deadline");
    await assert.rejects(boundedTurn(controller.signal, () => {
      controller.abort(reason);
      if (throws) throw new Error("late host error");
      return "late success";
    }), error => error === reason);
    await assert.rejects(boundedTurn(controller.signal, assert.fail), error => error === reason);
  }
});

test("a slow host cannot settle a timed-out turn or leak a later rejection", async () => {
  const signal = AbortSignal.timeout(10);
  const late = wait(50).then(() => { throw new Error("late host failure"); });
  await assert.rejects(boundedTurn(signal, () => late), error => error === signal.reason);
  await wait(60);
});

test("bounded observation batches give overdue work priority and retain each timeout", async () => {
  const jobs = Array.from({ length: 12 }, (_, key) => ({ key, deadline_at: new Date(500000 - key * 1000).toISOString() }));
  const visits = [];
  let running = 0, peak = 0;
  const keepAlive = setInterval(() => {}, 1000);
  try {
    assert.equal(await observeSlots(jobs, async (job, signal) => {
      visits.push(job.key);
      peak = Math.max(peak, ++running);
      await new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
      running--;
    }, 20), false);
  } finally { clearInterval(keepAlive); }
  assert.equal(peak, 4);
  assert.deepEqual(visits, jobs.map(j => j.key).reverse());
});

isolated("registration survives patrol while a frozen grant owns queued briefs", async t => {
  const root = scratch(t);
  const state = scratch(t);
  const m = repository(root, "queued");
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: 1, expires_at_ms: 300000,
    max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
  save(path.join(root, "grant.json"), grant);
  const registry = path.join(state, "registry.json");
  save(registry, [{ root, project: "demo", host_sha256: "a".repeat(64), grant_sha256: grantDigest(grant),
    vault: root, status: "idle", restarts: [] }]);
  const before = fs.readFileSync(registry);
  mkdir(path.join(root, "waves"));
  writeCheckpoint(root, { ...wave, wave_ordinal: 1, schema_version: 1, started_at: new Date().toISOString(),
    members: [{ ...m, scope_paths: ["queued"] }], closeout: {} });
  let launches = 0;
  await patrol(registry, { launch: () => { launches++; } });
  assert.equal(launches, 0);
  assert.deepEqual(fs.readFileSync(registry), before);
  assert.equal(fs.existsSync(path.join(root, "watchdog.pending.json")), false);
});

isolated("own plan files advance proposal to application without granting a sibling change", t => {
  const root = scratch(t);
  const m = repository(root, "sample");
  const own = "openspec/changes/sample/tasks.md";
  assert.ok(inSlotScope(own, "sample", ["src"]));
  assert.ok(!inSlotScope("openspec/changes/sibling/tasks.md", "sample", ["openspec"]));
  const file = path.join(m.worktree, own);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "- [ ] 1.1 Apply\n");
  const git = (...args) => execFileSync("git", ["-C", m.worktree, ...args], { encoding: "utf8" }).trim();
  git("add", own);
  git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "-qm", "plan");
  const current = git("rev-parse", "HEAD");
  const started_at = new Date(Date.now() - 5000).toISOString();
  const slot = intent(initial("sample"), "phase1-propose", 1, 20000, machine(), false);
  Object.assign(slot, { head: current, planCommit: current, planDigest: "a".repeat(64), gates: "awaiting",
    state: "exited", pid: 9999, start_token: "prior" });
  slot.tick.consumed = true;
  inspectDiff(m, slot, root);
  const observation = { slot, custody: true, owner: "exited",
    wave: { ...wave, wave_ordinal: 1, schema_version: 1, started_at, members: [m], closeout: {} },
    grant: { grant_id: "demo", ordinal: 1, active: true },
    brief: { change_id: "sample", lane: "now", stage: "proposing", scope_paths: ["sample"] },
    git: { head: current, after: current, dirty: [], busy: false }, discovery: { complete: true, pr: null },
    plan: { approved: true, head: current, tasks: fs.readFileSync(file, "utf8") } };
  assert.equal(derive(observation).action, "phase2-apply");
  observation.git.dirty = [own];
  assert.equal(derive(observation).action, "inspect-and-recover");
  observation.git.dirty = ["openspec/changes/other/tasks.md"];
  assert.equal(derive(observation).state, "hold");
});

isolated("Pinned JSON host rejects mixed bindings, shell strings, escaped cwd and byte drift", async t => {
  const root = scratch(t);
  const cwd = scratch(t);
  const file = path.join(root, "host.json");
  const pipeline = path.join(root, "pipeline.json");
  save(pipeline, { project: "demo" });
  const win = process.platform === "win32";
  const tool = path.join(root, win ? "probe.exe" : "probe");
  fs.copyFileSync(win ? path.join(process.env.SystemRoot, "System32", "whoami.exe") : "/usr/bin/true", tool);
  if (!win) fs.chmodSync(tool, 0o700);
  const bytes = fs.readFileSync(tool);
  const spec = { schema_version: 1, project: "demo", adapter: "herdr", policy_required: false, vault: root,
    executable_sha256: { [tool]: hash(bytes) }, worktrees: [cwd], executables: [tool], environment: ["LANG"], commands: { "run-gates": [tool, "a b", "$literal"] } };
  const bind = value => {
    save(file, value, true);
    const pin = hash(fs.readFileSync(file));
    save(path.join(root, "grant.json"), { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: 1,
      expires_at_ms: Date.now() + 3600000, max_wall_hours: 1, max_waves: 2, pause_file: "wave-train.pause",
      auto_promote_loop_improvements: false, host_sha256: pin, pipeline_sha256: hash(fs.readFileSync(pipeline)) }, true);
    return pin;
  };
  for (const commands of [{ x: "echo bad" }, { x: [tool, "-c", "bad"] }, { x: [process.execPath] }]) {
    await assert.rejects(verifiedHost(root, bind({ ...spec, commands })));
  }
  await assert.rejects(verifiedHost(root, bind({ ...spec, environment: ["NODE_OPTIONS"] })));
  const blocked = ["pythonw", "py", "nodejs", "bun", "deno", "php", "lua", "mshta", "rundll32",
    "pypy", "pypy3", "rscript", "julia", "awk", "gawk", "timeout", "nohup", "nice", "setsid", "stdbuf", "xargs", "sudo"];
  for (const name of blocked.flatMap(base => win ? [base + ".exe"] : [base, base.toUpperCase() + ".EXE"])) {
    const file = path.join(root, name);
    fs.writeFileSync(file, bytes, { mode: 0o700 });
    await assert.rejects(verifiedHost(root, bind({ ...spec, executables: [file],
      executable_sha256: { [file]: hash(bytes) }, commands: { observe: [file] } })));
  }
  fs.writeFileSync(tool, "#!/bin/sh\nexit 0\n");
  await assert.rejects(verifiedHost(root, bind({ ...spec, executable_sha256: { [tool]: hash(fs.readFileSync(tool)) } })));
  fs.writeFileSync(tool, bytes);
  if (!win) {
    fs.chmodSync(tool, 0o755);
    await assert.rejects(verifiedHost(root, bind(spec)));
    fs.chmodSync(tool, 0o700);
  }
  const pin = bind(spec);
  const host = await verifiedHost(root, pin);
  const request = { operation: "run-gates", member: { worktree: cwd }, directory: root };
  await assert.rejects(host.prepareTick({ ...request, member: { worktree: root } }));
  const command = await host.prepareTick(request);
  assert.deepEqual(command.argv, spec.commands["run-gates"]);
  assert.equal(command.env.PATH, undefined);
  fs.appendFileSync(tool, "changed");
  await assert.rejects(host.prepareTick(request), /Invalid host command/);
  await assert.rejects(verifiedHost(root, pin));
  fs.writeFileSync(tool, bytes);
  fs.appendFileSync(pipeline, " ");
  await assert.rejects(verifiedHost(root, pin));
  bind(spec);
  save(path.join(root, "runner-host.mjs"), {});
  await assert.rejects(verifiedHost(root, pin));
});

isolated("Custom host code stays unloaded without matching private grant pins", async t => {
  const root = scratch(t);
  const source = 'throw Error("unexpected import");';
  const pin = hash(source);
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: 1,
    expires_at_ms: Date.now() + 3600000, max_wall_hours: 1, max_waves: 2, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false };
  save(path.join(root, "grant.json"), grant);
  await assert.rejects(verifiedHost(root, pin), /pinned host/);
  tickPipeline(root, grant);
  save(path.join(root, "grant.json"), { ...grant, host_sha256: pin }, true);
  fs.appendFileSync(path.join(root, "pipeline.json"), " ");
  await assert.rejects(verifiedHost(root, pin), /Changed host or pipeline/);
});

async function migratedPilot(t) {
  const state = scratch(t);
  const root = scratch(t);
  const config = scratch(t);
  const registry = path.join(state, "registry.json");
  const offline = { project: "demo", vault: root, policy_required: true, pipelines: [] };
  const source = "export default globalThis[" + JSON.stringify(root) + "] ?? " + JSON.stringify(offline) + ";";
  const pin = hash(source);
  const grant = { schema_version: 1, project: "demo", grant_id: "demo", issued_at_ms: Date.now() - 1000,
    expires_at_ms: Date.now() + 600000, max_wall_hours: 1, max_waves: 2, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: false, host_sha256: pin };
  tickPipeline(root, grant);
  const host = { vault: root, adapter: "herdr", project: grant.project, policy_required: true, pipelines: [],
    members: [], moves: [], challenges: [], allow: true,
    observe(request) {
      this.challenges.push(request);
      return { ...request, members: this.members, observed_at: Date.now(), revoked: !this.allow,
        phase_authority: true, live_scope_verified: true, adapter_qualified: true, adapter: this.adapter,
        custody_verified: true, budget_available: true, run_state: "active", goal_drift: false, scope_drift: false,
        invariant_drift: false, ci_failure: false, security_finding: false, evidence_verified: true };
    },
    moveTick(request) {
      this.moves.push(request.change_id);
      throw Error("stop before move");
    } };
  globalThis[root] = host;
  t.after(() => { delete globalThis[root]; });
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  save(path.join(root, "grant.json"), grant);
  save(path.join(config, "policy.json"), { schema_version: 1, min_runner_version: "1.31.22", global: {} });
  const binding = { project: grant.project, root, vault: root, grant_sha256: grantDigest(grant),
    host_sha256: pin, global_config_root: config };
  const site = { ...host, ...binding };
  const preview = migrate(root, site);
  migrate(root, site, preview.preview_sha256, () => assert.equal(fs.existsSync(path.join(root, "waves")), false));
  assert.equal(fs.existsSync(preview.legacy), false);
  const digest = explain(root, site).pipeline_sha256;
  const approval = revoke => {
    const options = { selections: ["demo=" + digest], revoke };
    approve(root, site, { ...options, apply: approve(root, site, options).preview_sha256 });
  };
  approval(false);
  await enroll(registry, binding);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  const tick = () => runTick(root, pin, state, config);
  let dispatches = 0;
  const once = async () => (await patrol(registry, { execute: async (file, args, options) => {
    assert.equal(file, process.execPath);
    assert.equal(args.at(-1), config);
    assert.equal(options.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT, config);
    dispatches++;
    return JSON.stringify(await tick());
  } }))[0].status;
  return { root, state, registry, config, grant, host, tick, once, approval, binding,
    calls: () => dispatches, pipeline: preview.preferred };
}

isolated("Patrol reconciles one eligible tick", async t => {
  const { root, host, once, pipeline, calls, approval, config, binding } = await migratedPilot(t);
  const dry = execFileSync(process.execPath, [cli, "dry-run", "--json", "--records-root", root,
    "--host-sha256", binding.host_sha256, "--global-config-root", config], { encoding: "utf8" });
  assert.equal(JSON.parse(dry).global_config_root, config);
  assert.equal(await once(), "idle");
  assert.equal(calls(), 1);
  host.members.push(repository(root, "first"));
  assert.equal(await once(), "held");
  const frozen = readCheckpoint(root, "wave", "demo-wave-1");
  const file = path.join(root, "waves", frozen.wave_id, "pipeline.json");
  const original = record(file);
  save(pipeline, { ...original, max_review_rounds: 1 }, true);
  assert.equal(await once(), "held");
  assert.deepEqual(host.moves, ["first", "first"]);
  assert.deepEqual(record(file), original);
  assert.deepEqual(readCheckpoint(root, "wave", frozen.wave_id), frozen);
  approval(true);
  assert.equal(await once(), "held");
  assert.equal(calls(), 3);
  assert.equal(host.moves.length, 2);
});

isolated("Tick admits only verified disjoint recommendations", async t => {
  const { root, tick, host } = await migratedPilot(t);
  const [a, b, c] = ["first", "second", "third"].map(name => repository(root, name));
  fs.writeFileSync(b.brief, fs.readFileSync(b.brief, "utf8").replace("scope_paths: second", "scope_paths: FIRST/sub"));
  host.members.push(a, b, c);
  host.allow = false;
  assert.equal((await tick()).status, "held");
  assert.equal(fs.existsSync(path.join(root, "waves")), false);
  host.allow = true;
  await tick();
  assert.deepEqual(readCheckpoint(root, "wave", "demo-wave-1").members.map(m => m.change_id), ["first", "third"]);
  assert.deepEqual(host.moves, ["first", "third"]);
});

isolated("Patrol verifies registry, grant and host pins", async t => {
  const { root, registry, grant, once, calls } = await migratedPilot(t);
  const rows = record(registry);
  for (const key of ["grant_sha256", "host_sha256"]) {
    save(registry, [{ ...rows[0], [key]: hash("foreign") }], true);
    assert.equal(await once(), "held");
  }
  save(registry, rows, true);
  save(path.join(root, "grant.json"), { ...grant, host_sha256: hash("foreign") }, true);
  assert.equal(await once(), "held");
  save(path.join(root, "grant.json"), grant, true);
  fs.appendFileSync(path.join(root, "runner-host.mjs"), " ");
  assert.equal(await once(), "held");
  assert.equal(calls(), 0);
});

isolated("Patrol rechecks trusted observations without replay", async t => {
  const { host, once, calls } = await migratedPilot(t);
  const user = { login: "operator", id: 55 };
  const target = { repository: "owner/repo", number: 7, trusted_approvers: [user] };
  const body = "/wave-admit evidence=" + hash("e") + " brief=" + hash("b") + " policy=" + hash("p") + " rev=1";
  const created_at = new Date().toISOString();
  const comment = { id: 123, user, author_association: "OWNER", body, created_at, updated_at: created_at };
  let admitted = 0;
  const watched = { watch: { issues: [target], admission: () => { admitted++; return true; } } };
  const transport = { gh: args => args.at(-1).includes("comments") ? [comment] :
    { number: 7, state: "open", comments: 1, updated_at: created_at } };
  assert.equal((await observations(watched, transport)).length, 1);
  comment.user = { ...user, id: 56 };
  assert.deepEqual(await observations(watched, transport), []);
  comment.user = user;
  comment.updated_at = "changed";
  await assert.rejects(observations(watched, transport));
  assert.equal(admitted, 1);
  assert.equal(await once(), "idle");
  host.allow = false;
  assert.equal(await once(), "held");
  assert.equal(calls(), 1);
  const challenges = host.challenges.filter(c => c.operation === "watchdog-tick");
  assert.equal(new Set(challenges.map(c => c.nonce)).size, 2);
});

isolated("Patrol exposes only redacted loopback status", async t => {
  const { registry, root } = await migratedPilot(t);
  save(registry, [{ ...record(registry)[0], project: "token-test" }], true);
  assert.throws(() => statusServer(registry, "0.0.0.0"));
  const server = statusServer(registry, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => server.once("listening", resolve).once("error", reject));
    const url = "http://127.0.0.1:" + server.address().port + "/api/v1/state";
    const response = await fetch(url);
    assert.deepEqual(await response.json(), [{ project: "project-" + hash("token-test").slice(0, 12), status: "idle" }]);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await fetch(url, { method: "POST" })).status, 405);
    assert.equal((await fetch(url + "?root=" + encodeURIComponent(root))).status, 404);
  } finally {
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
});

isolated("A rotated grant preserves closed history while admitting pipeline edits", async t => {
  const { configure } = await import(new URL("wave-train-pipeline.mjs", scripts));
  const { ctx, grant, root, wave, slot, member } = integrationFixture(t, true);
  await publish(ctx, wave, member, slot);
  await reconcileMember(ctx, wave, member, slot, "merge-ready");
  await closeWave(ctx, wave);
  const previous = path.join(root, wave.wave_id + ".terminal.json");
  const proof = fs.readFileSync(previous);
  const next = { ...grant, grant_id: "rotated", host_sha256: hash("new") };
  tickPipeline(root, next);
  save(path.join(root, "grant.json"), next);
  const gate = record(path.join(root, "pipeline.json")).stages[0].steps[0];
  const prompt = "add preflight " + JSON.stringify({ ...gate, id: "extra" });
  const preview = configure(root, { prompt });
  configure(root, { prompt, apply: preview.preview_sha256, confirm: true });
  assert.deepEqual(fs.readFileSync(previous), proof);
  assert.equal(tickPosition(root, grant, 3).wave, 2);
});

isolated("Pinned enrollment and admission require two distinct validated signing keys", async t => {
  const { root, registry, binding, host, grant, once, tick, calls } = await migratedPilot(t);
  const rows = record(registry);
  const file = path.join(root, "grant.json");
  // A grant cannot pin a relative decision root or silently omit a required one.
  assert.throws(() => grantDigest({ ...grant, requirePinnedDecisionRoot: true }), /decision-records-root-required/);
  assert.throws(() => grantDigest({ ...grant, decisionRecordsRoot: "relative" }), /invalid Wave-Train grant/);
  const pinned = { ...grant, store_id: "primary", requirePinnedDecisionRoot: true, decisionRecordsRoot: root };
  assert.throws(() => grantDigest({ ...pinned, store_id: "../other" }), /invalid Wave-Train grant/);
  assert.throws(() => grantDigest({ ...pinned, requirePinnedDecisionRoot: "yes" }), /invalid Wave-Train grant/);
  assert.throws(() => grantDigest({ ...pinned, pipeline_sha256: undefined }), /Missing host or pipeline pin/);
  assert.throws(() => grantDigest({ ...pinned, pause_file: "../pause" }), /invalid Wave-Train grant/);
  assert.notEqual(grantDigest(pinned), grantDigest({ ...pinned, store_id: "secondary" }));
  assert.notEqual(grantDigest(pinned), grantDigest(grant));
  assert.equal(grantDigest(pinned), grantDigest({ ...pinned, decisionRecordsRoot: root + path.sep + "." }));
  host.members.push(repository(root, "first"));
  for (const field of ["closeout_public_key", "recovery_public_key"]) {
    const incomplete = { ...grant };
    delete incomplete[field];
    const grant_sha256 = grantDigest(incomplete);
    save(file, incomplete, true);
    await assert.rejects(enroll(registry, { ...binding, grant_sha256 }), /distinct closeout/);
    // Simulate an existing enrollment from before admission required both keys.
    save(registry, [{ ...rows[0], grant_sha256 }], true);
    assert.equal(await once(), "held");
    assert.equal((await tick()).status, "held");
    assert.equal(fs.existsSync(path.join(root, "waves")), false);
    assert.equal(calls(), 0);
    assert.deepEqual(host.challenges, []);
    assert.throws(() => grantDigest({ ...grant, [field]: "malformed" }));
  }
  assert.throws(() => grantDigest({ ...grant, recovery_public_key: grant.closeout_public_key }));
  save(file, grant, true);
  save(registry, rows, true);
  await tick();
  assert.deepEqual(host.moves, ["first"]);
});

runIsolated();
