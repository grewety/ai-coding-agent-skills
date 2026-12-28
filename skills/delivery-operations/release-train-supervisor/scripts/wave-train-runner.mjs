#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { mkdirSync, lstatSync, realpathSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assertDecisionAllowsWave } from "./decision-gate-bridge.mjs";
import { custodyFailure, hostTurn, withProgress, execute, internalEnvironment, processIdentity, SecretInPatch } from "./agent-adapters.mjs";
import { compilePipeline, requireValid as need } from "./pipeline-schema.mjs";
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

export function readPipeline(root, project, approved) {
  const file = path.join(root, "pipeline.json");
  const fallback = path.join(root, "pipeline.validated.json");
  let value;
  try { value = compilePipeline(readBytes(file, 262144)); }
  catch (error) {
    if (/^Unsupported (client|effort)/.test(error.message)) throw error;
    need(exists(fallback), "Invalid pipeline without validated fallback");
    value = compilePipeline(readBytes(fallback, 262144));
  }
  need(value.project === project && approved.includes(digest(value)), "Unapproved pipeline");
  return value;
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
    const reply = await observe(ctx, request);
    return { ...request, adapter: host.adapter, revoked: reply.revoked, phase_authority: reply.phase_authority,
      live_scope_verified: reply.live_scope_verified, adapter_qualified: reply.adapter_qualified,
      goal_drift: reply.goal_drift, scope_drift: reply.scope_drift, invariant_drift: reply.invariant_drift,
      ci_failure: reply.ci_failure, security_finding: reply.security_finding,
      native_operation_verified: reply.native_operation_verified, evidence_verified: reply.evidence_verified,
      wiki_write_authority: reply.wiki_write_authority, root: reply.root };
  };
  return parseRecordJson(Buffer.from(await execute(process.execPath, args, {
    cwd: root, env: internalEnvironment(root), timeout: 120000, signal, respond,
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
  ctx.save = changes => {
    need(sameNode(lease, verifyPrivateDirectory(path.join(root, "runner.lock"))), "Lease changed");
    verifyPrivateDirectory(folder);
    const previous = readPrivateJson(file, max);
    need((previous?.generation ?? 0) === state.generation, "Stale writer");
    Object.assign(state, changes, { generation: state.generation + 1 });
    put(file, state, true);
    if (previous?.stage !== state.stage || previous?.integrationDeadline !== state.integrationDeadline) {
      ctx.progress?.({ transition: "stage", stage: state.stage, integrationDeadline: state.integrationDeadline });
    }
    host.checkpoint?.(structuredClone(state));
  };
  ctx.check = async (operation, extra = {}) => {
    signal.throwIfAborted();
    readPipeline(root, ctx.grant.project, host.pipelines);
    need(host.pipelines.includes(state.pipeline), "Pipeline approval revoked");
    const reply = await observe(ctx, { operation, nonce: randomUUID(), project: ctx.grant.project,
      change_id: state.change, grant_sha256: state.grant, pipeline_sha256: state.pipeline,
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
    await ctx.check(name, { operation_id: id });
    let outcome;
    if (prior) {
      const recovered = await hostTurn(ctx, "reconcile:" + name, signal => host.reconcile({ ...request, signal }));
      need(recovered?.status === "verified" || recovered?.status === "never-started", "Uncertain effect requires reconciliation");
      if (recovered.status === "verified") {
        need(recovered.output !== undefined, "Missing recovered receipt");
        outcome = recovered.output;
      }
      else need(!exists(record(receipt)), "Conflicting effect receipt");
    } else {
      state.effects[id] = { name };
      ctx.save({});
    }
    if (outcome === undefined) {
      await ctx.check(name, { operation_id: id });
      host.faultPoint?.("before", name, id);
      outcome = await run(request);
      host.faultPoint?.("after", name, id, structuredClone(outcome));
    }
    need(outcome !== undefined, "Missing effect receipt");
    const proof = ctx.put(receipt, outcome);
    state.effects[id] = { name, digest: proof };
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
  const next = locate(root, grant);
  const { exhausted, stopped } = next;
  const { wave, state } = exhausted ? {} : next;
  const paused = [grant.pause_file, "wave-train.pause"].some(name => exists(path.join(root, name)));
  return { project: grant.project, wave, max_waves: effectiveBounds(root, grant, grantDigest(grant)).max_waves,
    stage: stopped ? "failed" : exhausted ? "exhausted" : state?.stage ?? "idle", round: state?.round, paused,
    hold: state?.hold, pending: Object.values(state?.effects ?? {}).filter(x => !x.digest).length };
}

async function runOne(ctx, lease) {
  const { root, grant, host, folder, wave, receipt } = ctx;
  const sha = grantDigest(grant);
  checkGrant(root, grant, receipt);
  const pipeline = readPipeline(root, grant.project, host.pipelines);
  ctx.lifecycle = operation => withProgress(ctx, "lifecycle:" + operation, 120000, () => lifecycle(ctx, operation));
  ctx.preflight = operation => withProgress(ctx, "preflight:" + operation, 4400,
    () => observe(ctx, { operation, nonce: randomUUID(), project: grant.project, wave, grant_sha256: sha }));
  if (!ctx.state) {
    const brief = await selectBrief(ctx);
    if (!brief) return "empty";
    if (!exists(folder)) mkdirSync(folder, { mode: 0o700 });
    verifyPrivateDirectory(folder);
    put(path.join(root, "pipeline.validated.json"), pipeline, true);
    put(path.join(root, "grant.validated.json"), grant, true);
    need(!exists(folder + ".claim.json") && !exists(path.join(folder, "state.json")), "Preclaim collision");
    const handover = put(path.join(folder, "handover.json"), { grant_sha256: sha, planned: [brief.change],
      ...brief, wave }, true);
    ctx.state = { schema_version: 1, generation: 0, grant: sha, wave, stage: "PREFLIGHT", round: 1,
      pipeline: put(path.join(folder, "pipeline.json"), pipeline, true), effects: {}, handover, extension: receipt, ...brief };
    host.faultPoint?.("before", "initial-state");
  }
  const { state } = ctx;
  need(state.schema_version === 1 && state.grant === sha && state.wave === wave &&
    host.pipelines.includes(state.pipeline) && Number.isSafeInteger(state.generation), "Invalid or unapproved checkpoint");
  if (state.extension) effectiveBounds(root, grant, sha, state.extension);
  journal(ctx, lease);
  ctx.pipeline = compilePipeline(ctx.read("pipeline.json", state.pipeline));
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
  syncFriction(ctx);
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
    ctx.save({ hold, ...(incomplete && { recap_disposition: "incomplete" }) });
    throw uncertain ? error : ctx.signal.reason ?? error;
  } finally { clearInterval(timer); }
}

function acquireLease(root, lock, ticket, host, approved) {
  const guard = path.join(root, "runner.acquire");
  mkdirSync(guard, { mode: 0o700 });
  try {
    const reservation = path.join(root, "watchdog.pending.json");
    const pending = readPrivateJson(reservation, 1024);
    need(ticket ? pending?.ticket === ticket.id && pending.host === ticket.host && pending.grant === ticket.grant :
      pending === undefined, "Unverified watchdog reservation");
    const file = path.join(lock, "owner.json");
    if (exists(lock)) {
      verifyPrivateDirectory(lock);
      const owner = readPrivateJson(file, 65536);
      need(owner?.machine === hash(hostname()) && Number.isSafeInteger(owner.pid) && owner.pid > 0,
        "Unverifiable runner lease");
      let absent = false;
      try { process.kill(owner.pid, 0); }
      catch (error) { absent = error.code === "ESRCH"; }
      need(absent, "Outstanding runner lease");
      need(!owner.start && !owner.child, "Watchdog custody reconciliation required");
      unlinkSync(file);
      rmdirSync(lock);
    }
    mkdirSync(lock, { mode: 0o700 });
    const identity = verifyPrivateDirectory(lock);
    const now = Date.now();
    put(file, { ...processIdentity(process.pid), machine: hash(hostname()), stage: "START",
      project: host.project, grant: host.grant, host_sha256: approved,
      sequence: 0, progress_at: now, deadline: now + 180000, stall_timeout_ms: 180000, active: {}, child: null });
    if (ticket) {
      Object.assign(ticket, pending);
      unlinkSync(reservation);
    }
    return identity;
  } finally { rmdirSync(guard); }
}

function progressWriter(lock, lease) {
  const file = path.join(lock, "owner.json");
  const owner = readPrivateJson(file, 65536);
  return changes => {
    need(sameNode(lease, verifyPrivateDirectory(lock)), "Runner lease lost");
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
}

export async function runTrain(directory, host, ticket, approved) {
  const root = privateRecordsRoot(directory);
  const lock = path.join(root, "runner.lock");
  const lease = acquireLease(root, lock, ticket, host, approved);
  const progress = progressWriter(lock, lease);
  try {
    const grant = loadGrant(root);
    need(grant.project === host.project && grant.project !== "wiki" && host.grant === grantDigest(grant) &&
      realpathSync.native(host.vault) === host.vault, "Host binding mismatch");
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
    need(sameNode(lease, verifyPrivateDirectory(lock)), "Runner lease lost");
    const file = path.join(lock, "owner.json");
    if (!readPrivateJson(file, 65536).child) {
      unlinkSync(file);
      rmdirSync(lock);
    }
  }
}

async function main([command, ...args]) {
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    registry: { type: "string" }, ticket: { type: "string" }, "grant-sha256": { type: "string" },
    "records-root": { type: "string" }, "host-sha256": { type: "string" }, json: { type: "boolean" },
  } });
  need(tokens.length === Object.keys(values).length && values.json, "Use --json and unique arguments");
  const root = privateRecordsRoot(values["records-root"]);
  if (command === "status") return status(root);
  if (command === "dry-run") {
    const pipeline = compilePipeline(readBytes(path.join(root, "pipeline.json"), 262144));
    return { project: pipeline.project, pipeline_sha256: digest(pipeline) };
  }
  need(["start", "resume"].includes(command), "Unknown runner command");
  const host = await verifiedHost(root, values["host-sha256"]);
  const registry = values.registry ?? path.join(process.env.STATE_ROOT ?? root, "registry.json");
  if (values.ticket) {
    need(command === "resume" && values["grant-sha256"] === host.grant, "Invalid patrol launch");
    checkGrant(root, loadGrant(root));
  } else {
    const { enroll } = await import("./wave-train-watchdog.mjs");
    await enroll(registry, { root, project: host.project, vault: host.vault, bus: host.watch?.bus,
      host_sha256: values["host-sha256"], grant_sha256: host.grant }, false, true);
  }
  return runTrain(root, host, values.ticket && { id: values.ticket, host: values["host-sha256"], grant: host.grant }, values["host-sha256"]);
}

export async function verifiedHost(root, approved) {
  const bytes = readBytes(path.join(root, "runner-host.mjs"), 262144, { ownerOnly: true });
  need(hash(bytes) === approved, "Unverified operator host");
  const { default: host } = await import("data:text/javascript;base64," + bytes.toString("base64"));
  need(!host.command && !host.checkpoint && !host.faultPoint && !host.runtime && !host.wait, "Test overrides are unavailable in the CLI");
  return host;
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result))).catch(() => {
    console.error("Wave-Train held. Check private custody, pipeline, live authority and pending receipts.");
    process.exitCode = 1;
  });
}
