import { test as nodeTest } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { intent, newSlot, runTick } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { validCore, claimLaunch, launchDir, machine, record, save }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { readCheckpoint, writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { closeWave, finishRebase, publish, reconcileEffect, reconcileMember, tickPosition }
  from "../skills/delivery-operations/release-train-supervisor/scripts/runner-integration.mjs";
import { verifiedHost, wavePolicy } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs";
import { enroll } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs";
import { refinery } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs";
import { tickCases, migratedPilot, head, mkdir, scratch, repository, tickPipeline, integrationFixture }
  from "./wave-train-runner-tick-helpers.mjs";

const { isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

isolated("A lost BEHIND update consumes one reservation and invalidates both receipts", async t => {
  const { root, wave, ctx, slot, member, remote, git } = integrationFixture(t);
  await publish(ctx, wave, member, slot);
  const permit = ctx.authorize;
  ctx.authorize = (op, ...args) => {
    if (op === "refinery-check") throw Error("revoked after verification");
    return permit(op, ...args);
  };
  await assert.rejects(reconcileMember(ctx, wave, member, slot, "merge-ready"), /revoked after verification/);
  ctx.authorize = permit;
  const target = git("commit-tree", member.initial_head + "^{tree}", "-p", member.initial_head, "-m", "target");
  Object.assign(remote.pr, { baseRefOid: target, mergeStateStatus: "BEHIND" });
  let calls = 0;
  let result;
  ctx.host.effect = ({ operation, payload, mode, id }) => {
    assert.equal(operation, "rebase");
    if (mode === "lookup") return result;
    calls++;
    assert.equal(payload.head, slot.head);
    assert.equal(payload.target_sha, target);
    const plan = git("commit-tree", slot.planCommit + "^{tree}", "-p", target, "-m", "plan");
    const head = git("commit-tree", slot.head + "^{tree}", "-p", plan, "-m", "candidate");
    git("update-ref", "HEAD", head, slot.head);
    remote.pr.headRefOid = head;
    remote.pr.mergeStateStatus = "CLEAN";
    const file = path.join(root, member.change_id, "supervisor-decision.json");
    save(file, { ...record(file), candidate: head, rebasedPlanCommit: plan, rebaseBase: target }, true);
    result = { id, status: "verified", artifact: { head, previous: slot.head } };
    throw Error("lost acknowledgement");
  };
  await assert.rejects(reconcileMember(ctx, wave, member, slot, "update-branch"), /lost acknowledgement/);
  const read = () => readCheckpoint(root, "wave", wave.wave_id);
  assert.equal(await finishRebase(ctx, read(), member, slot), "rebased");
  const next = readCheckpoint(root, "slot", member.change_id);
  assert.equal(next.gates, "awaiting");
  assert.equal(next.review, null);
  assert.equal(await finishRebase(ctx, read(), member, next), null);
  remote.pr.mergeStateStatus = "BEHIND";
  await assert.rejects(reconcileMember(ctx, read(), member, next, "update-branch"));
  assert.equal(calls, 1);
});

isolated("Tick reconciles lost effect acknowledgements", async t => {
  const { ctx, root, wave, slot, member, actions, remote } = integrationFixture(t);
  const read = () => readCheckpoint(root, "wave", wave.wave_id);
  const lock = (action, options) => refinery({ action, repo: member.worktree, recordsRoot: root, ...options }).record;
  await publish(ctx, wave, member, slot);
  const competitor = lock("acquire", { candidate: "another", gates: ["unit"] });
  const merge = () => reconcileMember(ctx, read(), member, slot, "merge-ready");
  await assert.rejects(merge());
  assert.equal(lock("inspect").claim, competitor.claim);
  assert.throws(() => lock("abandon", { claim: "stale", reason: "wrong owner" }));
  lock("abandon", { claim: competitor.claim, reason: "verified competing checkout stopped" });
  const permit = ctx.authorize;
  ctx.authorize = (operation, ...args) => {
    if (operation === "merge") throw Error("approval revoked");
    return permit(operation, ...args);
  };
  await assert.rejects(merge(), /approval revoked/);
  const claim = lock("inspect");
  assert.equal(claim.candidate, member.change_id);
  assert.equal(claim.checklist.length, 2);
  assert.equal(remote.pr.merged, false);
  ctx.authorize = permit;
  assert.equal(await merge(), "merged");
  assert.equal(lock("inspect").claim, claim.claim);
  assert.equal(await reconcileMember(ctx, read(), member, slot, "closeout"), "shipped");
  assert.ok(lock("inspect").released_at);
  assert.equal(actions.filter(op => op === "merge").length, 1);
});

isolated("Tick holds uncertain effects before settlement", async t => {
  const { ctx, root, member, grant, wave } = integrationFixture(t);
  const current = () => readCheckpoint(root, "wave", wave.wave_id);
  let writes = 0;
  for (const corrupt of [null, {}, { status: "absent" }, { status: "verified", id: "wrong" },
    { status: "verified", artifact: { head: "wrong" } }, { status: "uncertain", retry_safe: true }]) {
    ctx.host.effect = ({ mode, id }) => {
      if (mode === "apply") writes++;
      return corrupt && { id, ...corrupt };
    };
    await assert.rejects(reconcileEffect(ctx, current(), "archive", member, {}, value => assert.equal(value.head, head)));
    assert.equal(writes, 0);
    assert.deepEqual(current().closeout, {});
    assert.equal(await closeWave(ctx, current()), false);
    assert.equal(tickPosition(root, grant, 3).wave, 1);
  }
});

isolated("Tick drains long histories without replay", async t => {
  const { ctx, root, wave, member, actions } = integrationFixture(t);
  const current = () => readCheckpoint(root, "wave", wave.wave_id);
  const entries = Array.from({ length: 64 }, (_, i) => "receipt-" + i);
  for (let restart = 0; restart < 3; restart++) {
    const active = current();
    for (const operation of entries) {
      await reconcileEffect(ctx, active, operation, member, { operation }, proof => assert.equal(proof.operation, operation));
    }
    assert.deepEqual(actions, entries);
    assert.equal(Object.keys(current().closeout).length, entries.length * 2);
  }
});

isolated("Damaged closed-wave evidence blocks work but permits overdue Core teardown", async t => {
  const { root, ctx, grant, member, wave, slot } = integrationFixture(t, true);
  const state = scratch(t);
  const registry = path.join(state, "registry.json");
  const source = "export default globalThis[" + JSON.stringify(root) + "];";
  const pin = hash(source);
  tickPipeline(root, grant);
  grant.host_sha256 = pin;
  save(path.join(root, "grant.json"), grant);
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  const digest = grantDigest(grant);
  let empty = false;
  let observations = 0;
  const host = { vault: root, project: grant.project, adapter: "herdr", grant: digest, hc: process.execPath,
    policy_required: false, pipelines: [grant.pipeline_sha256], tickContainment: "core",
    verifyContainment: (handle, owner) => validCore(handle, owner.launch_id), treeEmpty: () => empty,
    observe() { observations++; throw Error("history must block admission"); } };
  globalThis[root] = host;
  t.after(() => { delete globalThis[root]; });
  wave.closeout.policy = wavePolicy(root, wave, { ...host, host_sha256: pin }, true).handover;
  writeCheckpoint(root, wave);
  await publish(ctx, wave, member, slot);
  await reconcileMember(ctx, wave, member, slot, "merge-ready");
  assert.equal(await closeWave(ctx, wave), true);
  assert.equal(tickPosition(root, grant, 2).wave, 2);
  save(registry, [{ root, project: grant.project, vault: root, host_sha256: pin, grant_sha256: digest,
    status: "idle", restarts: [] }]);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  const next = { ...repository(root, "second"), scope_paths: ["second"] };
  const active = { ...wave, wave_id: "demo-wave-2", wave_ordinal: 2, members: [next], closeout: {} };
  active.closeout.policy = wavePolicy(root, active, { ...host, host_sha256: pin }, true).handover;
  writeCheckpoint(root, active);
  const here = machine();
  const running = intent(newSlot(active, next), "phase1-propose", 1, 100, here, false, Date.now() - 20000, "core");
  mkdir(path.join(root, next.change_id));
  const directory = launchDir(root, running);
  mkdir(directory);
  writeCheckpoint(root, running);
  const ledger = path.join(state, "driver-reservations.json");
  save(ledger, { schema_version: 1, reservations: [{ change_id: next.change_id, repository: next.repository,
    scope_paths: next.scope_paths, launch_id: running.launch_id, previous_launch_id: null,
    project: grant.project, wave_id: active.wave_id, grant_id: grant.grant_id }] });
  const owner = { ...here, pid: spawnSync(process.execPath, ["-e", ""]).pid,
    launch_id: running.launch_id, start_token: hash("exited") };
  claimLaunch(directory, owner);
  save(path.join(directory, "containment.json"), { kind: "core", terminal: "t81", server: "demo",
    space: "s1", attempt: running.launch_id });
  fs.writeFileSync(path.join(directory, "kill"), 'require("fs").writeFileSync("requested",process.argv[2])');
  fs.appendFileSync(path.join(root, wave.wave_id + ".relay.json"), "corrupt");
  await assert.rejects(verifiedHost(root, pin));
  const tick = () => runTick(root, pin, state);
  assert.equal((await tick()).status, "held");
  assert.equal(fs.readFileSync(path.join(directory, "requested"), "utf8"), "t81");
  assert.equal(record(path.join(directory, "teardown.json")).launch_id, running.launch_id);
  assert.equal(record(ledger).reservations.length, 1);
  empty = true;
  save(path.join(directory, "result.json"), { ...owner, code: 125, stopped: true, result: null,
    head: running.head, wave_id: running.wave_id, change_id: next.change_id, planCommit: null, planDigest: null,
    operation: running.tick.operation });
  assert.equal((await tick()).status, "held");
  const exited = readCheckpoint(root, "slot", next.change_id);
  assert.equal(exited.state, "exited");
  assert.equal(exited.tick.hold, null);
  assert.equal(exited.attempts, 1);
  assert.deepEqual(record(ledger).reservations, []);
  assert.equal(observations, 0);
  assert.throws(() => tickPosition(root, grant, 2));
});

isolated("An absent upstream base is fetched under authority before cross-fork publication", async t => {
  const { ctx, wave, member, slot, git, remote, actions } = integrationFixture(t, true);
  const other = scratch(t);
  execFileSync("git", ["clone", "-q", "--no-local", member.worktree, other]);
  const upstream = (...args) => execFileSync("git", ["-C", other, "-c", "user.name=Fixture",
    "-c", "user.email=fixture@example.invalid", ...args], { encoding: "utf8" }).trim();
  const base = upstream("commit-tree", member.initial_head + "^{tree}", "-p", member.initial_head, "-m", "advanced");
  upstream("update-ref", "refs/heads/main", base);
  remote.main = base;
  assert.notEqual(spawnSync("git", ["-C", member.worktree, "cat-file", "-e", base]).status, 0);
  const effect = ctx.host.effect;
  let fetched = 0;
  ctx.host.effect = request => {
    if (request.operation !== "fetch-base") return effect(request);
    assert.equal(request.mode, "refresh");
    assert.equal(request.payload.target_sha, base);
    assert.deepEqual(request.payload.argv.slice(-2), ["https://github.com/example/upstream.git", "refs/heads/main"]);
    fetched++;
    git("fetch", "--quiet", "--no-write-fetch-head", other, "refs/heads/main");
  };
  const permit = ctx.authorize;
  ctx.authorize = () => { throw Error("denied"); };
  await assert.rejects(publish(ctx, wave, member, slot), /denied/);
  assert.equal(fetched, 0);
  assert.deepEqual(actions, []);
  ctx.authorize = permit;
  assert.equal(await publish(ctx, wave, member, slot), "published");
  assert.equal(fetched, 1);
  remote.pr.baseRefOid = base;
  assert.equal(await reconcileMember(ctx, wave, member, slot, "merge-ready"), "contributed-external");
  assert.equal(git("rev-parse", "HEAD"), slot.head);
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
