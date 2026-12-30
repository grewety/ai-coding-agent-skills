#!/usr/bin/env node
import { runTick, assertLegacy, statusPosition } from "./runner-tick.mjs";
import { inspectCommand } from "./runner-derivation.mjs";
import { randomUUID } from "node:crypto";
import { mkdirSync, lstatSync, realpathSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assertDecisionAllowsWave } from "./decision-gate-bridge.mjs";
import { groupAbsent, uuidPattern, custodyFailure, hostTurn, withProgress, execute, internalEnvironment, processIdentity, SecretInPatch } from "./agent-adapters.mjs";
import { checkPipeline, executionPipeline, explain, globalRoot, startPipeline } from "./pipeline-resolve.mjs";
import { requireValid as need } from "./pipeline-schema.mjs";
import { privateRecordsRoot, publishBytes, readBytes, readPrivateJson, parseRecordJson,
  verifyPrivateDirectory, sameNode } from "./record-io.mjs";
import { grantDigest, syncDirectory, validatedGrant, verifiedClaim, verifiedRecordedSettlement } from "./wave-train-lifecycle.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { hash, wavePath, verifyRecap } from "./wave-recap-proof.mjs";
import { syncFriction } from "./triage-recovery.mjs";
import { driveWave, selectBrief } from "./wave-train-runner-stages.mjs";

const script = fileURLToPath(import.meta.url);
const train = fileURLToPath(new URL("./wave-train.mjs", import.meta.url));
const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const max = 2097152;
const digest = value => hash(encode(value));

export function put(file, value, replace = false) {
  const bytes = encode(value);
  need(bytes.length <= max, "Oversized checkpoint");
  if (replace || !exists(file)) publishBytes(file, bytes, { replace });
  syncDirectory(path.dirname(file));
  need(readBytes(file, max).equals(bytes), "Checkpoint mismatch");
  return hash(bytes);
}

export function loadGrant(root) {
  const raw = readPrivateJson(path.join(root, "grant.json"), 65536);
  const grant = validatedGrant(raw);
  need(Object.keys(raw).every(key => Object.hasOwn(grant, key)) &&
    (!grant.decisionRecordsRoot || grant.decisionRecordsRoot === root), "Unrecognized grant controls");
  return grant;
}

function checkGrant(root, grant, receipt) {
  verifyPrivateDirectory(root);
  const live = loadGrant(root);
  need(grantDigest(live) === grantDigest(grant), "Grant changed");
  verifyTimeAndPause(root, live, grantDigest(live), Date.now, receipt);
}

// A qualified host reads the actual project controls for each challenge. A
// pipeline has no field for supplying observations, program paths or grants.
export async function observe(context, request) {
  const { root, grant, host, receipt, state } = context;
  checkGrant(root, grant, receipt);
  const now = Date.now();
  const signal = AbortSignal.timeout(4400);
  const reply = await Promise.race([host.observe(structuredClone(request), signal),
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }))]);
  need(reply && Object.entries(request).every(([key, value]) => Object.hasOwn(reply, key) && reply[key] === value) &&
    Number.isSafeInteger(reply.observed_at) && reply.observed_at >= now && reply.observed_at <= Date.now() &&
    Date.now() - now < 4500, "Missing, stale or mismatched live reply");
  need(reply.revoked === false && reply.phase_authority === true && reply.live_scope_verified === true &&
    reply.adapter_qualified === true && reply.adapter === host.adapter && reply.custody_verified === true &&
    reply.budget_available === true && reply.run_state === "active" &&
    ["goal_drift", "scope_drift", "invariant_drift", "ci_failure", "security_finding"].every(k => reply[k] === false),
  "Live custody, budget, CI or security hold");
  checkGrant(root, grant, receipt);
  if (state?.change) assertDecisionAllowsWave(root, grant.project, Date.now(), state.change, { requireChangeId: true });
  return reply;
}

export async function lifecycle(ctx, operation) {
  const { root, grant, state, folder, host, signal } = ctx;
  // effectiveBounds authenticates the complete prefix identified by the last pin.
  const prior = state.extension ?? ctx.receipt;
  const { receipt } = effectiveBounds(root, grant, state.grant, prior);
  need(!prior || receipt?.count >= prior.count, "Extension rollback");
  if (receipt) {
    ctx.put("receipt-" + receipt.count + ".json", receipt);
    if (state.extension?.count !== receipt.count) ctx.save({ extension: receipt });
  }
  ctx.receipt = receipt;
  const handover = path.join(folder, "handover.json");
  const args = [train, operation, "--claim-dir", root, "--records-root", root, "--project", grant.project,
    "--change-id", state.change, "--handover", handover];
  if (receipt) args.push("--expected-receipt", path.join(folder, "receipt-" + receipt.count + ".json"));
  const closing = operation === "close-wave";
  if (closing) args.push("--root", host.vault, "--wave", String(state.wave), "--claim-id", state.claim.claim_id,
    "--launch-evidence", path.join(folder, "launch.json"), "--recap", path.join(folder, "recap.json"));
  const env = internalEnvironment(root);
  if (state.pin?.strict) {
    args.push("--global-config-root", state.global_config_root);
    env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT = state.global_config_root;
  }
  const seen = new Set();
  const respond = async request => {
    need(request.operation === operation && request.project === grant.project && request.change_id === state.change &&
      request.grant_sha256 === state.grant && request.handover_sha256 === state.handover &&
      request.receipt_sha256 === (receipt?.sha256 ?? null) && typeof request.nonce === "string" &&
      !seen.has(request.nonce), "Live challenge mismatch");
    seen.add(request.nonce);
    if (request.claim_id) {
      const claim = verifiedClaim(folder + ".claim.json", state.grant, state.wave);
      need(request.wave === state.wave && request.claim_id === claim.claim_id &&
        claim.handover_sha256 === state.handover, "Claim identity mismatch");
    }
    if (closing) need(request.claim_id === state.claim.claim_id && request.evidence_sha256 === state.launch &&
      request.recap_sha256 === state.recap, "Close proof mismatch");
    const custody = new Map();
    checkPipeline(ctx, custody);
    const reply = await observe(ctx, request);
    checkPipeline(ctx, custody);
    return { ...request, adapter: host.adapter, revoked: reply.revoked, phase_authority: reply.phase_authority,
      live_scope_verified: reply.live_scope_verified, adapter_qualified: reply.adapter_qualified,
      goal_drift: reply.goal_drift, scope_drift: reply.scope_drift, invariant_drift: reply.invariant_drift,
      ci_failure: reply.ci_failure, security_finding: reply.security_finding,
      native_operation_verified: reply.native_operation_verified, evidence_verified: reply.evidence_verified,
      wiki_write_authority: reply.wiki_write_authority, root: reply.root };
  };
  return parseRecordJson(Buffer.from(await execute(process.execPath, args, {
    cwd: root, env, timeout: 120000, signal, respond,
  })));
}

function journal(ctx, lease) {
  const { root, state, folder, host, signal } = ctx;
  const file = path.join(folder, "state.json");
  const record = name => {
    need(/^[a-z0-9_-]+\.json$/.test(name), "Invalid private file");
    verifyPrivateDirectory(folder);
    return path.join(folder, name);
  };
  ctx.put = (name, value) => put(record(name), value);
  ctx.read = (name, expected) => {
    const bytes = readBytes(record(name), max);
    need(hash(bytes) === expected, "Evidence changed");
    return parseRecordJson(bytes);
  };
  ctx.teardown = () => teardown(ctx);
  ctx.childIdentity = childId => ({ parentRunId: state.parentRunId, childId, attemptUuid: randomUUID() });
  ctx.beginChild = ({ childId: operation, attemptUuid }, adapter) => {
    need(typeof host.watch?.childEvents === "function", "Missing child event custody");
    const effect = state.effects[operation];
    need(!effect.attemptUuid && state.children.every(child => complete(state, child)) &&
      readOwner(root).child === null, "Attempt already checkpointed or outstanding");
    const child = { childId: operation, attemptUuid, lastAckSeq: 0, terminalState: null };
    Object.assign(effect, { attemptUuid: child.attemptUuid, adapter });
    state.children.push(child);
    ctx.save({});
  };
  ctx.neverStarted = identity => {
    const child = state.children.find(row => row.childId === identity.childId);
    const effect = state.effects[child.childId];
    need(pendingOnly(readOwner(root).child, identity, effect.adapter), "Child custody changed");
    effect.eventReceipt = ctx.put(eventId(identity, 0) + ".json", stallProof(identity));
    child.terminalState = "never-started";
    ctx.save({});
  };
  ctx.drainChild = async identity => {
    const child = state.children.find(row => row.childId === identity.childId);
    const check = async () => {
      await ctx.check("child-events", { operation_id: identity.childId });
      const receipt = readOwner(root).child;
      need(receipt && !receipt.pending && receipt.operation === identity.childId &&
        Object.keys(identity).every(key => receipt[key] === identity[key]), "Child custody changed");
    };
    await drain(ctx, child, check, true);
    const receipt = readOwner(root).child;
    if (receipt.adapter !== "codex") {
      need(receipt.pid === receipt.group, "Unconfirmed Driver custody");
      const deadline = performance.now() + 2000;
      while (processIdentity(receipt.pid) !== null || !groupAbsent(receipt.group)) {
        need(receipt.adapter === "codex-app-server" && performance.now() < deadline, "Unconfirmed Driver custody");
        await wait(50, undefined, { signal });
        await check();
      }
      if (process.platform === "win32") {
        need(await hostTurn(ctx, "tree-exit", () => host.watch.treeExited(receipt), 10000) === true,
          "Unverified Windows tree exit");
      }
    }
    return child.terminalState;
  };
  let saved = state.generation ? digest(state) : undefined;
  ctx.save = changes => {
    need(sameNode(lease, verifyPrivateDirectory(path.join(root, "runner.lock"))), "Lease changed");
    verifyPrivateDirectory(folder);
    const previous = readPrivateJson(file, max);
    need((previous?.generation ?? 0) === state.generation && (previous ? digest(previous) : undefined) === saved,
      "Stale writer");
    if (changes.stage === "LOOP") ctx.teardown();
    Object.assign(state, changes, { generation: state.generation + 1 });
    cursors(state, folder);
    saved = put(file, state, true);
    if (previous?.stage !== state.stage || previous?.integrationDeadline !== state.integrationDeadline) {
      ctx.progress?.({ transition: "stage", stage: state.stage, integrationDeadline: state.integrationDeadline });
    }
    host.checkpoint?.(structuredClone(state));
  };
  ctx.check = async (operation, extra = {}) => {
    signal.throwIfAborted();
    checkPipeline(ctx);
    const reply = await observe(ctx, { operation, nonce: randomUUID(), project: ctx.grant.project,
      change_id: state.change, grant_sha256: state.grant, pipeline_sha256: state.pin?.pipeline_sha256 ?? state.pipeline,
      wave: state.wave, round: state.round, scope: state.scope, merge_authority: state.merge_authority,
      head: state.head ?? null, ...extra });
    signal.throwIfAborted();
    return reply;
  };
  const effectId = name => digest([state.grant, state.handover, state.wave, name]);
  const cachedEffect = (name, id) => {
    const prior = state.effects[id];
    if (prior?.digest) {
      need(prior.name === name, "Effect identity drift");
      return ctx.read(id + ".json", prior.digest);
    }
  };
  ctx.cachedEffect = name => cachedEffect(name, effectId(name));
  ctx.effect = (name, run, timeout = 120000) => withProgress(ctx, "effect:" + name, timeout,
    () => performEffect(name, run));
  async function performEffect(name, run) {
    const id = effectId(name);
    const receipt = id + ".json";
    const prior = state.effects[id];
    if (prior?.digest) return cachedEffect(name, id);
    const request = { name, id, change: state.change, wave: state.wave, folder, head: state.head, signal };
    const child = prior?.attemptUuid && state.children.find(row => row.childId === id);
    if (child) Object.assign(request, identityOf(state, child));
    await ctx.check(name, { operation_id: id });
    let outcome;
    if (prior) {
      const recovered = await hostTurn(ctx, "reconcile:" + name, signal => host.reconcile({ ...request, signal }));
      need(recovered?.status === "verified" || recovered?.status === "never-started", "Uncertain effect requires reconciliation");
      if (child?.terminalState === "never-started") {
        need(recovered.status === "never-started", "Conflicting effect receipt");
        outcome = { stalled: true };
      } else if (recovered.status === "verified") {
        need(recovered.output !== undefined, "Missing recovered receipt");
        outcome = recovered.output;
      }
      else need(!prior.attemptUuid && !exists(record(receipt)), "Conflicting effect receipt");
    } else {
      state.effects[id] = { name };
      ctx.save({});
    }
    if (outcome === undefined) {
      await ctx.check(name, { operation_id: id });
      host.faultPoint?.("before", name, id);
      if (name === "close-wave") ctx.teardown();
      outcome = await run(request);
      host.faultPoint?.("after", name, id, structuredClone(outcome));
    }
    need(outcome !== undefined, "Missing effect receipt");
    const proof = ctx.put(receipt, outcome);
    state.effects[id].digest = proof;
    ctx.save({});
    return outcome;
  }
  ctx.action = (name, data = {}) => ctx.effect(name, request =>
    hostTurn(ctx, name, signal => host.action({ ...request, data, signal })));
}

// The native ledger decides whether a wave is closed. No mutable cursor can
// skip a prior claim or make a damaged signed receipt look complete.
export function locate(root, grant, lease) {
  const sha = grantDigest(grant);
  const bounds = effectiveBounds(root, grant, sha);
  for (let wave = 1; wave <= bounds.max_waves; wave++) {
    const folder = wavePath(root, grant, wave);
    const settled = folder + ".settled.json";
    if (!exists(settled)) {
      if (exists(folder)) verifyPrivateDirectory(folder);
      const state = exists(folder) ? readPrivateJson(path.join(folder, "state.json"), max) : undefined;
      need(!exists(folder + ".claim.json") || state, "Unmanaged claim requires reconciliation");
      return { folder, state, wave, receipt: bounds.receipt };
    }
    const claim = readPrivateJson(folder + ".claim.json", 65536);
    need(claim?.grant_sha256 === sha && claim.wave === wave, "Claim drift");
    const record = readPrivateJson(settled, 65536);
    need(verifiedRecordedSettlement(record, claim, grant), "Invalid settlement");
    verifyRecap(root, grant, claim, record);
    const closed = readPrivateJson(path.join(folder, "state.json"), max);
    if (lease && closed?.stage === "SETTLE") {
      // Settlement may have committed just before losing the response. Recover
      // the exact receipt from signed evidence without invoking close again.
      need(closed.wave === wave && closed.grant === sha && closed.handover === claim.handover_sha256 &&
        closed.claim?.claim_id === claim.claim_id && closed.launch === record.evidence_sha256 &&
        closed.recap === record.recap_sha256, "Settlement checkpoint mismatch");
      const id = digest([sha, closed.handover, wave, "close-wave"]);
      need(closed.effects[id]?.name === "close-wave", "Missing close intent");
      const ctx = { root, state: closed, folder, host: {} };
      journal(ctx, lease);
      const proof = ctx.put(id + ".json", { claim_id: claim.claim_id, wave, status: "settled" });
      need(!closed.effects[id].digest || closed.effects[id].digest === proof, "Close receipt changed");
      closed.effects[id].digest = proof;
      ctx.save({ hold: null, stage: "LOOP", recap_disposition: "complete" });
    }
    if (closed?.terminalReason) return { stopped: true, wave, folder, state: closed };
    if (wave === bounds.max_waves) return { exhausted: true, wave, folder, state: closed };
  }
  return { exhausted: true };
}

export function status(directory) {
  const root = privateRecordsRoot(directory);
  const grant = loadGrant(root);
  const next = statusPosition(root, grant, effectiveBounds(root, grant, grantDigest(grant)).max_waves) ?? locate(root, grant);
  const { exhausted, stopped } = next;
  const { wave, state } = exhausted ? {} : next;
  const paused = [grant.pause_file, "wave-train.pause"].some(name => exists(path.join(root, name)));
  return { project: grant.project, wave, ...(next.unpublished && { unpublished: true }), max_waves: effectiveBounds(root, grant, grantDigest(grant)).max_waves,
    stage: stopped ? "failed" : exhausted ? "exhausted" : state?.stage ?? "idle", round: state?.round, paused,
    hold: state?.hold, pending: Object.values(state?.effects ?? {}).filter(x => !x.digest).length };
}

async function runOne(ctx, lease) {
  const { root, grant, host, folder, wave, receipt } = ctx;
  const sha = grantDigest(grant);
  checkGrant(root, grant, receipt);

  ctx.lifecycle = operation => withProgress(ctx, "lifecycle:" + operation, 120000, () => lifecycle(ctx, operation));
  ctx.preflight = operation => withProgress(ctx, "preflight:" + operation, 4400,
    () => observe(ctx, { operation, nonce: randomUUID(), project: grant.project, wave, grant_sha256: sha }));
  if (!ctx.state) {
    const { pipeline, pin, pin_sha256 } = startPipeline(root, host);
    const brief = await selectBrief(ctx);
    if (!brief) return "empty";
    if (!exists(folder)) mkdirSync(folder, { mode: 0o700 });
    verifyPrivateDirectory(folder);
    put(path.join(root, "grant.validated.json"), grant, true);
    need(!exists(folder + ".claim.json") && !exists(path.join(folder, "state.json")), "Preclaim collision");
    const handover = put(path.join(folder, "handover.json"), { grant_sha256: sha, planned: [brief.change],
      ...brief, wave, pin_sha256 }, true);
    ctx.state = { schema_version: 1, generation: 0, grant: sha, wave, stage: "PREFLIGHT", round: 1,
      pin, pin_sha256, global_config_root: pin.global_config_root,
      pipeline: put(path.join(folder, "pipeline.json"), pipeline, true), effects: {}, handover, extension: receipt, ...brief };
    host.faultPoint?.("before", "initial-state");
  }
  const { state } = ctx;
  need(state.schema_version === 1 && state.grant === sha && state.wave === wave &&
    Number.isSafeInteger(state.generation), "Invalid or unapproved checkpoint");
  if (state.extension) effectiveBounds(root, grant, sha, state.extension);
  journal(ctx, lease);
  checkPipeline(ctx);
  ctx.pipeline = executionPipeline(ctx.read("pipeline.json", state.pipeline), state.pin);
  ctx.policy = state.pin?.effectivePolicy;
  ctx.policyEnabled = Boolean(state.pin?.policy_sha256);
  const plan = ctx.read("handover.json", state.handover);
  need(plan.planned.length === 1 && plan.planned[0] === state.change && plan.wave === wave &&
    ["source", "change", "merge_authority", "scope", "intake"].every(k => plan[k] === state[k]) &&
    plan.grant_sha256 === sha && Number.isSafeInteger(state.round) && state.round > 0 &&
    state.round <= ctx.pipeline.max_review_rounds, "Handover mismatch");
  if (state.claim) {
    const native = verifiedClaim(folder + ".claim.json", sha, wave);
    need(digest(native) === digest(state.claim) && native.handover_sha256 === state.handover, "Claim drift");
  } else need(["PREFLIGHT", "CLAIM"].includes(state.stage), "Missing claim");
  ctx.progress?.({ transition: "resume", wave, stage: state.stage, integrationDeadline: state.integrationDeadline,
    stall_timeout_ms: ctx.pipeline.stall_timeout_ms ?? 180000, integration_timeout_ms: ctx.pipeline.integration_timeout_ms ?? 1800000 });
  if (!state.parentRunId) ctx.save({ parentRunId: randomUUID(), children: [] });
  syncFriction(ctx);
  if (state.policyHold) {
    need(ctx.policyEnabled && state.claim && host.settlePolicyHold === state.pin_sha256 + ":" + state.claim.claim_id,
      "Operator settlement required");
    ctx.save({ stage: "TERMINAL", terminalReason: state.policyHold, triageHalt: true, policyHold: null });
  }
  ctx.save({ hold: null });
  let checking;
  const timer = setInterval(() => {
    if (checking) return;
    checking = ctx.check("tick").catch(() => ctx.controller.abort(new Error("CanceledByReconciliation")))
      .finally(() => { checking = undefined; });
  }, 1000);
  try {
    await driveWave(ctx);
    if (checking) await checking;
    ctx.signal.throwIfAborted();
    return state.terminalReason ? "failed" : "settled";
  } catch (error) {
    const uncertain = custodyFailure(error);
    const hold = uncertain || error instanceof SecretInPatch ? error.message :
      ctx.signal.aborted ? "CanceledByReconciliation" : "Evidence or authority required";
    const incomplete = state.claim && !exists(folder + ".settled.json");
    ctx.save({ hold: state.policyHold || hold, ...(incomplete && { recap_disposition: "incomplete" }) });
    throw uncertain ? error : ctx.signal.reason ?? error;
  } finally { clearInterval(timer); }
}

// The caller holds runner.acquire and has checked for orphaned children.
export function createLease(lock, host, approved) {
  const file = path.join(lock, "owner.json");
  mkdirSync(lock, { mode: 0o700 });
  const identity = verifyPrivateDirectory(lock);
  const now = Date.now();
  put(file, { ...processIdentity(process.pid), machine: hash(hostname()), stage: "START",
    project: host.project, grant: host.grant, host_sha256: approved,
    sequence: 0, progress_at: now, deadline: now + 180000, stall_timeout_ms: 180000, active: {}, child: null });
  return identity;
}

async function acquireLease(root, lock, ticket, host, approved, grant) {
  const guard = path.join(root, "runner.acquire");
  mkdirSync(guard, { mode: 0o700 });
  try {
    assertLegacy(root, grant);
    const reservation = path.join(root, "watchdog.pending.json");
    const pending = readPrivateJson(reservation, 1024);
    if (ticket && pending?.strict === false && !host.global_config_root && !process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT) {
      need(typeof pending.global_config_root === "string" && path.resolve(pending.global_config_root) === pending.global_config_root,
        "Invalid enrolled root");
      host.enrolledRoot = pending.global_config_root;
    }
    need(ticket ? pending?.ticket === ticket.id && pending.host === ticket.host && pending.grant === ticket.grant &&
      (pending.global_config_root === undefined ? !host.policy_required :
        pending.global_config_root === (host.enrolledRoot ?? globalRoot(host.global_config_root))) :
      pending === undefined, "Unverified watchdog reservation");
    const file = path.join(lock, "owner.json");
    if (exists(lock)) {
      checkPipeline({ root, host, ...locate(root, grant) });
      const lease = verifyPrivateDirectory(lock);
      const owner = readPrivateJson(file, 65536);
      need(owner?.machine === hash(hostname()) && Number.isSafeInteger(owner.pid) && owner.pid > 0,
        "Unverifiable runner lease");
      let absent = false;
      try { process.kill(owner.pid, 0); }
      catch (error) { absent = error.code === "ESRCH"; }
      need(absent, "Outstanding runner lease");
      const waves = childWaves(root, grant, owner);
      if (owner.start || owner.child) {
        const { recover } = await import("./wave-train-watchdog.mjs");
        const bytes = readBytes(file, 65536, { ownerOnly: true });
        const verify = () => {
          need(sameNode(lease, verifyPrivateDirectory(lock)) && readBytes(file, 65536, { ownerOnly: true }).equals(bytes) &&
            digest(parseRecordJson(bytes)) === digest(owner) &&
            owner.project === host.project && owner.grant === host.grant && owner.host_sha256 === approved,
          "Runner advanced");
          checkGrant(root, grant);
        };
        verify();
        const hold = () => { throw new Error("Watchdog custody reconciliation required"); };
        need(await recover(recoveryOwner(owner, waves), {}, host, hold) === "recovered", "Outstanding runner lease");
        verify();
        await reconcileChildren(waves, host, lease, undefined, verify);
        verify();
      } else need(!waves.length, "Unverified legacy lease");
      unlinkSync(file);
      rmdirSync(lock);
    }
    childWaves(root, grant);
    const identity = createLease(lock, host, approved);
    if (ticket) {
      Object.assign(ticket, pending);
      unlinkSync(reservation);
    }
    return identity;
  } finally { rmdirSync(guard); }
}

function progressWriter(lock, lease) {
  const file = path.join(lock, "owner.json");
  const owner = parseRecordJson(readBytes(file, 65536, { ownerOnly: true }));
  const verify = () => {
    need(sameNode(lease, verifyPrivateDirectory(lock)) &&
      digest(readPrivateJson(file, 65536)) === digest(owner), "Runner advanced");
  };
  const progress = changes => {
    verify();
    const now = Date.now();
    const { begin, end, ...update } = changes;
    Object.assign(owner, update, { sequence: owner.sequence + 1, progress_at: now });
    if (begin) owner.active[begin.id] = now + begin.timeout + 30000;
    if (end) delete owner.active[end];
    const deadlines = Object.values(owner.active);
    const hasLiveTurn = deadlines.some(deadline => deadline > now);
    if (owner.stage === "INTEGRATE") {
      owner.ci_until = owner.integrationDeadline ?? owner.ci_until ?? now + owner.integration_timeout_ms;
      deadlines.push(owner.ci_until + 30000);
    } else delete owner.ci_until;
    const between = now + Math.max(180000, owner.stall_timeout_ms);
    owner.deadline = hasLiveTurn ? Math.max(...deadlines) : Math.max(between, ...deadlines);
    put(file, owner, true);
  };
  return Object.assign(progress, { verify });
}

export async function runTrain(directory, host, ticket, approved, options = {}) {
  host = { ...host, enrolledRoot: undefined, global_config_root: options.global_config_root ?? host.global_config_root,
    settlePolicyHold: options.settlePolicyHold ?? host.settlePolicyHold, host_sha256: approved };
  const root = privateRecordsRoot(directory);
  const lock = path.join(root, "runner.lock");
  const grant = loadGrant(root);
  need(grant.project === host.project && grant.project !== "wiki" && host.grant === grantDigest(grant) &&
    realpathSync.native(host.vault) === host.vault, "Host binding mismatch");
  const lease = await acquireLease(root, lock, ticket, host, approved, grant);
  const progress = progressWriter(lock, lease);
  try {
    await reconcileChildren(childWaves(root, grant), host, lease, progress);
    if (ticket) {
      const { reconcileEvents } = await import("./wave-train-watchdog.mjs");
      const context = { root, grant, host, progress, ...locate(root, grant) };
      await withProgress(context, "events", 120000, () => reconcileEvents(context, ticket));
    }
    for (;;) {
      const next = locate(root, grant, lease);
      if (next.stopped) return { reason: "failed" };
      if (next.exhausted) return { reason: "exhausted" };
      const controller = new AbortController();
      const reason = await runOne({ ...next, root, grant, host, progress, controller, signal: controller.signal }, lease);
      if (reason !== "settled") return { reason };
    }
  } finally {
    progress.verify();
    const file = path.join(lock, "owner.json");
    const owner = readOwner(root);
    if (!owner.child && childWaves(root, grant, owner).every(({ state, folder }) =>
      cursors(state, folder).every(child => complete(state, child)))) {
      unlinkSync(file);
      rmdirSync(lock);
    }
  }
}

function inspectionSummary(root) {
  const legacy = status(root);
  const grant = loadGrant(root);
  let active = false;
  try {
    verifyTimeAndPause(root, grant, grantDigest(grant), Date.now);
    active = !legacy.hold && !["failed", "exhausted"].includes(legacy.stage);
  } catch { /* Invalid time bounds and pauses hold inactive slots. */ }
  const ordinal = legacy.stage === "exhausted" ? legacy.max_waves : legacy.wave;
  return { legacy, grant: { grant_id: grant.grant_id, digest: grantDigest(grant), ordinal, active } };
}

async function main([command, ...args]) {
  if (["status", "explain-slot", "doctor"].includes(command)) {
    return inspectCommand(command, args, inspectionSummary);
  }
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    "global-config-root": { type: "string" }, "settle-policy-hold": { type: "string" },
    once: { type: "boolean" }, registry: { type: "string" }, ticket: { type: "string" }, "grant-sha256": { type: "string" },
    "records-root": { type: "string" }, "host-sha256": { type: "string" }, json: { type: "boolean" },
  } });
  need(tokens.length === Object.keys(values).length && (values.json || command === "tick"), "Use --json and unique arguments");
  const root = privateRecordsRoot(values["records-root"]);
  if (command === "tick") {
    need(values.once && Object.keys(values).every(k => ["once", "records-root", "host-sha256", "json"].includes(k)),
      "Use tick --once");
    // Bound a host that ignores cancellation. Process death leaves the lock
    // and launch receipts for the next contender to reconcile.
    const expiry = setTimeout(() => process.exit(1), 105000);
    try { return await runTick(root, values["host-sha256"], process.env.STATE_ROOT); }
    finally { clearTimeout(expiry); }
  }
  need(!values.once, "Unexpected --once");
  const global_config_root = values["global-config-root"];
  if (command === "dry-run") {
    const host = values["host-sha256"] ? await verifiedHost(root, values["host-sha256"]) : loadGrant(root);
    need(values["host-sha256"] || !exists(path.join(root, "runner-host.mjs")), "Pin the host for dry-run");
    const result = explain(root, { ...host, global_config_root });
    return { project: host.project, pipeline_sha256: result.pipeline_sha256, global_config_root: result.global_config_root,
      policy_sha256: result.policy_sha256, matched: result.matched, warnings: result.warnings };
  }
  need(["start", "resume"].includes(command), "Unknown runner command");
  assertLegacy(root, loadGrant(root));
  const host = await verifiedHost(root, values["host-sha256"]);
  const registry = values.registry ?? path.join(process.env.STATE_ROOT ?? root, "registry.json");
  if (values.ticket) {
    need(command === "resume" && values["grant-sha256"] === host.grant, "Invalid patrol launch");
    checkGrant(root, loadGrant(root));
  } else {
    const { enroll } = await import("./wave-train-watchdog.mjs");
    await enroll(registry, { root, global_config_root, project: host.project, vault: host.vault, bus: host.watch?.bus,
      host_sha256: values["host-sha256"], grant_sha256: host.grant }, false, true);
  }
  return runTrain(root, host, values.ticket && { id: values.ticket, host: values["host-sha256"], grant: host.grant },
    values["host-sha256"], { global_config_root, settlePolicyHold: values["settle-policy-hold"] });
}

export async function verifiedHost(root, approved) {
  const bytes = readBytes(path.join(root, "runner-host.mjs"), 262144, { ownerOnly: true });
  need(hash(bytes) === approved, "Unverified operator host");
  const { default: host } = await import("data:text/javascript;base64," + bytes.toString("base64"));
  need(!host.command && !host.checkpoint && !host.faultPoint && !host.runtime && !host.wait, "Test overrides are unavailable in the CLI");
  return host;
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  main(process.argv.slice(2)).then(result => console.log(typeof result === "string" ? result : JSON.stringify(result))).catch(() => {
    console.error("Wave-Train held. Check private custody, pipeline, live authority and pending receipts.");
    process.exitCode = 1;
  });
}

const terminals = ["succeeded", "failed", "cancelled"];
const validUuid = value => typeof value === "string" && uuidPattern.test(value);
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const identityOf = (state, child) => ({
  parentRunId: state.parentRunId, childId: child.childId, attemptUuid: child.attemptUuid,
});
const eventId = (identity, seq) => digest([...Object.values(identity), seq]);
const eventRow = (identity, seq, terminalState) => ({
  ...identity, seq, type: terminalState === null ? "progress" : "terminal", terminalState,
});

const stallProof = identity => ({ ...identity, stalled: true, neverStarted: true });
function pendingOnly(receipt, identity, adapter) {
  return digest(receipt) === digest({ ...identity, adapter, operation: identity.childId, pending: true });
}

function legacyReaders(state, folder, pending) {
  if (!pending.length) return true;
  const bytes = readBytes(path.join(folder, "pipeline.json"), 262144);
  need(hash(bytes) === state.pipeline, "Unverified legacy custody");
  const steps = executionPipeline(parseRecordJson(bytes), state.pin).stages.flatMap(stage => stage.steps.flatMap(entry => entry.parallel ?? [entry]));
  return pending.every(({ name }) => {
    const match = /^round-[1-9]\d*-([a-z][a-z0-9_-]*)(?:@triage-[1-9]\d*)?-invoke(?:-backoff)?$/.exec(name);
    return match && steps.some(step => step.id === match[1] && step.readOnly);
  });
}

function verifiedStall(state, child) {
  const effect = state.effects[child.childId];
  return child.lastAckSeq === 0 && !effect.eventIntent && !effect.eventHold &&
    (effect.digest === undefined || effect.digest === digest({ stalled: true })) &&
    effect.eventReceipt === digest(stallProof(identityOf(state, child)));
}

function validDisposition(state, child) {
  const { lastAckSeq, terminalState } = child;
  const effect = state.effects[child.childId];
  if (terminalState === "never-started") return verifiedStall(state, child);
  if (!lastAckSeq) return terminalState === null && effect.eventReceipt === undefined;
  return (terminalState === null || terminals.includes(terminalState)) &&
    effect.eventReceipt === digest(eventRow(identityOf(state, child), lastAckSeq, terminalState));
}

function cursors(state, folder) {
  const effects = Object.entries(state.effects);
  const bound = effects.filter(([, effect]) => ["attemptUuid", "eventHold", "eventReceipt", "eventIntent"]
    .some(field => Object.hasOwn(effect, field)));
  if (!Object.hasOwn(state, "children") && !Object.hasOwn(state, "parentRunId")) {
    const pending = Object.values(state.effects).filter(effect => !effect.digest && /-invoke(-backoff)?$/.test(effect.name));
    need(!bound.length && legacyReaders(state, folder, pending), "Unverified legacy custody");
    return [];
  }
  need(validUuid(state.parentRunId) && Array.isArray(state.children) && state.children.length <= 256 &&
    state.children.length === bound.length, "Invalid child cursor");
  const ids = new Set(), attempts = new Set();
  for (const child of state.children) {
    const { childId, attemptUuid, lastAckSeq, terminalState } = child;
    const effect = state.effects[childId];
    const stalled = terminalState === "never-started";
    need(Object.keys(child).length === 4 && sha(childId) && validUuid(attemptUuid) &&
      !ids.has(childId) && !attempts.has(attemptUuid) && effect?.attemptUuid === attemptUuid &&
      ["codex", "codex-direct", "codex-app-server"].includes(effect.adapter) &&
      digest([state.grant, state.handover, state.wave, effect.name]) === childId &&
      Number.isSafeInteger(lastAckSeq) && lastAckSeq >= 0 &&
      validDisposition(state, child) &&
      (effect.eventHold === undefined || effect.eventHold === true) &&
      (effect.eventIntent === undefined || (terminalState === null && sha(effect.eventIntent))),
    "Invalid child binding");
    if (stalled && folder) {
      const file = path.join(folder, eventId(identityOf(state, child), 0) + ".json");
      need(hash(readBytes(file, max)) === effect.eventReceipt, "Missing stall proof");
    }
    ids.add(childId);
    attempts.add(attemptUuid);
  }
  return state.children;
}

function complete(state, child) {
  const effect = state.effects[child.childId];
  return child.terminalState !== null && !effect.eventIntent && !effect.eventHold &&
    validDisposition(state, child);
}

function verifyReceipt(ctx, child) {
  if (!child.lastAckSeq && child.terminalState !== "never-started") return;
  const id = eventId(identityOf(ctx.state, child), child.lastAckSeq);
  ctx.read(id + ".json", ctx.state.effects[child.childId].eventReceipt);
}

function teardown(ctx) {
  const owner = readOwner(ctx.root);
  const stored = readPrivateJson(path.join(ctx.folder, "state.json"), max);
  need(stored?.generation === ctx.state.generation && stored.parentRunId === ctx.state.parentRunId &&
    digest(cursors(stored, ctx.folder)) === digest(cursors(ctx.state, ctx.folder)) &&
    cursors(stored, ctx.folder).every(child => complete(stored, child)), "Outstanding child checkpoint");
  need(owner.child === null, "Outstanding child custody");
  for (const child of cursors(ctx.state, ctx.folder)) {
    need(complete(ctx.state, child), "Incomplete child events");
    verifyReceipt(ctx, child);
  }
}

function validateBatch(rows, identity, child) {
  need(Array.isArray(rows) && rows.length <= 64 && encode(rows).length <= 32768, "Invalid child batch");
  let seq = child.lastAckSeq, terminal = child.terminalState;
  const events = [];
  for (const [index, row] of rows.entries()) {
    const duplicate = index === 0 && seq > 0 && row.seq === seq;
    const expected = eventRow(identity, duplicate ? seq : seq + 1, duplicate ? terminal : row.terminalState);
    need(Object.keys(row).length === 6 && Object.entries(expected).every(([key, value]) => row[key] === value) &&
      Number.isSafeInteger(row.seq) && (duplicate || terminal === null) &&
      (row.terminalState === null || terminals.includes(row.terminalState)), "Conflicting child history");
    if (duplicate) continue;
    events.push(expected);
    seq = row.seq;
    terminal = row.terminalState;
  }
  return events;
}

// The only event effect is exclusive publication of its canonical receipt.
// An interrupted publication can be retried with exactly the same bytes.
async function drain(ctx, child, check, live = false) {
  const { host, state } = ctx;
  const identity = identityOf(state, child);
  const effect = state.effects[child.childId];
  verifyReceipt(ctx, child);
  if (child.terminalState === "never-started") return;
  const overall = performance.now() + 300000;
  let deadline = Math.min(overall, performance.now() + 60000);
  let idleDeadline;
  for (let turn = 0; live || turn < 4; turn++) {
    await check();
    const remaining = Math.ceil(deadline - performance.now());
    if (remaining <= 0) break;
    const rows = await hostTurn(ctx, "child-events", () =>
      host.watch.childEvents({ ...identity }, child.lastAckSeq), Math.min(10000, remaining));
    const events = validateBatch(rows, identity, child);
    await check();
    for (const event of events) {
      need(performance.now() < overall, "Child drain deadline");
      const id = eventId(identity, event.seq);
      const proof = digest(event);
      need(!effect.eventIntent || effect.eventIntent === proof, "Child event changed");
      effect.eventIntent = proof;
      ctx.save({});
      host.faultPoint?.("before", "child-event", id);
      need(ctx.put(id + ".json", event) === proof, "Unverified child event");
      host.faultPoint?.("after", "child-event", id);
      effect.eventReceipt = proof;
      delete effect.eventIntent;
      Object.assign(child, { lastAckSeq: event.seq, terminalState: event.terminalState });
      ctx.save({});
    }
    if (child.terminalState !== null) {
      if (effect.eventHold) {
        delete effect.eventHold;
        ctx.save({});
      }
      return;
    }
    if (events.length) {
      idleDeadline = undefined;
      deadline = Math.min(overall, performance.now() + 60000);
    } else {
      // Decide whether to re-poll only after an empty batch. Once scheduled,
      // the poll gets its full timeout within the overall drain deadline.
      const now = performance.now();
      if (!live || (idleDeadline !== undefined && now >= idleDeadline)) break;
      idleDeadline ??= now + 2000;
      await wait(50, undefined, { signal: ctx.signal });
    }
  }
  throw new Error("Missing child terminal");
}

function readOwner(root) {
  return parseRecordJson(readBytes(path.join(root, "runner.lock", "owner.json"), 65536, { ownerOnly: true }));
}

export function childWaves(root, grant, owner) {
  const next = locate(root, grant);
  const waves = [];
  for (let wave = 1; wave <= next.wave; wave++) {
    const folder = wavePath(root, grant, wave);
    const state = wave === next.wave ? next.state : readPrivateJson(path.join(folder, "state.json"), max);
    if (!state) continue;
    if (state.stage === "LOOP" && owner?.wave !== wave) {
      need(cursors(state, folder).every(child => complete(state, child)), "Unsettled child");
      continue;
    }
    need(state.wave === wave && state.grant === grantDigest(grant) && state.schema_version === 1 &&
      Number.isSafeInteger(state.generation) && state.generation > 0, "Invalid wave checkpoint");
    const children = cursors(state, folder);
    if (children.length || (state.stage === "SETTLE" && exists(folder + ".settled.json"))) {
      waves.push({ root, grant, state, wave, folder });
    }
    for (const child of children) {
      if (!child.terminalState) need(owner?.wave === wave && owner.child?.childId === child.childId,
        "Missing child owner");
    }
  }
  if (owner?.child) {
    const state = waves.find(item => item.wave === owner.wave)?.state;
    const receipt = owner.child;
    const child = state?.children.find(item => item.childId === receipt.operation);
    need(child && receipt.childId === child.childId && receipt.attemptUuid === child.attemptUuid &&
      receipt.parentRunId === state.parentRunId && receipt.adapter === state.effects[child.childId].adapter &&
      (child.terminalState === "never-started" ? pendingOnly(receipt, identityOf(state, child), receipt.adapter) :
        receipt.adapter !== "codex" || receipt.attempt === child.attemptUuid), "Unbound child custody");
  }
  return waves;
}

// Only a validated pending lease with a durable no-launch receipt can skip process recovery.
export function recoveryOwner(owner, waves) {
  const wave = waves.find(item => item.wave === owner.wave);
  const child = wave?.state.children?.find(row => row.childId === owner.child?.childId);
  return child?.terminalState === "never-started" ? { ...owner, child: null } : owner;
}

export async function reconcileChildren(waves, host, lease, progress, verify = () => {}) {
  let failure;
  for (const wave of waves) {
    if (!wave.state.children?.length) continue;
    verify();
    const ctx = { ...wave, host, progress, signal: new AbortController().signal };
    journal(ctx, lease);
    const { state } = ctx;
    need(sha(state.handover) && sha(state.pipeline), "Invalid checkpoint");
    checkPipeline(ctx);
    ctx.read("handover.json", state.handover);
    ctx.read("pipeline.json", state.pipeline);
    for (const child of state.children) {
      try {
        await drain(ctx, child, async () => {
          await ctx.check("child-events", { operation_id: child.childId });
          verify();
        });
      } catch (error) {
        verify();
        state.effects[child.childId].eventHold = true;
        ctx.save({});
        failure ??= error;
      }
    }
  }
  if (failure) throw new Error("Unconfirmed Driver custody", { cause: failure });
}
