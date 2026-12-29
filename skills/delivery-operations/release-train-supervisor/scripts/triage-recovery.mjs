import path from "node:path";
import { userInfo } from "node:os";
import { hostTurn, scrub } from "./agent-adapters.mjs";
import { frictionKey, requireValid as need, runnerOptions } from "./pipeline-schema.mjs";
import { parseRecordJson, publishBytes, readBytes } from "./record-io.mjs";
import { syncDirectory } from "./wave-train-lifecycle.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { stepEffort } from "./effort-profiles.mjs";

const actions = ["refresh-binding", "renew-session", "refresh-dependencies", "reset-sandbox", "refresh-cache"];
const unsafe = /token|secret|password|credential|bearer|private[ _-]?key|(?<![a-z0-9])(?:gh[pousr]_|github_pat_|sk-|akia)|[a-z0-9]{32}/i;

function localUsername() {
  try { return userInfo().username || ""; }
  catch { return process.env.USER || process.env.USERNAME || ""; }
}

function clean(value) {
  if (typeof value !== "string") return "";
  if (value.length > 16384) return "[oversized output withheld]";
  const username = localUsername().toLowerCase();
  return scrub(value)
    .replace(/\b[\w-]*(?:token|secret|password|credential|bearer|private[ _-]?key)\b(?:\s*[:=]\s*|\s+)\S+/gi, "[redacted]")
    .replace(/\bprivate\s+key\b/gi, "[redacted]")
    .replace(/\b[\w.-]+\b/g, word => username && word.toLowerCase() === username ? "[user]" : word)
    .replace(/\b(?:user(?:name)?|login|owner)\s*[:= ]\s*\S+/gi, "[private]")
    .replace(/\S+/g, word => /[\\/@~]/.test(word) ? "[private]" : word)
    .replace(/\S+/g, word => unsafe.test(word) ? "[redacted]" : word)
    .replace(/\s+/g, " ").trim();
}

function busText(value, limit) {
  const text = clean(value).replace(/[^\p{L}\p{N} ,_-]/gu, " ").replace(/^[^\p{L}\d]+/u, "")
    .replace(/ +/g, " ").slice(0, limit).trim();
  need(text && !unsafe.test(text), "Unsafe quirk");
  return text;
}

function fields(value, names, optional) {
  need(value && Object.getPrototypeOf(value) === Object.prototype &&
    names.every(name => Object.hasOwn(value, name)) &&
    Object.keys(value).every(name => names.includes(name) || name === optional), "Invalid triage fields");
}

export function parseTriage(raw) {
  need(typeof raw === "string" && Buffer.byteLength(raw) <= 16384, "Invalid triage response");
  const reply = parseRecordJson(Buffer.from(raw));
  fields(reply, ["diagnosis", "recovery_action", "retry_stage", "classification"], "quirk");
  const { diagnosis, recovery_action, retry_stage, classification, quirk } = reply;
  need(clean(diagnosis) && typeof recovery_action === "string" && recovery_action.trim() &&
    typeof retry_stage === "boolean" && ["project", "environment", "framework"].includes(classification),
  "Invalid triage response");
  const result = { diagnosis: clean(diagnosis).slice(0, 512), retry_stage, classification,
    recovery_action: actions.includes(recovery_action) ? recovery_action : null };
  if (quirk !== undefined) {
    fields(quirk, ["friction_key", "root_cause", "reproduction", "prevention_proposal"]);
    need(frictionKey(quirk.friction_key) && !unsafe.test(quirk.friction_key) &&
      clean(quirk.friction_key) === quirk.friction_key, "Invalid friction key");
    result.quirk = { classification, friction_key: quirk.friction_key, title: busText(quirk.root_cause, 160),
      summary: "Reproduce " + busText(quirk.reproduction, 230) + ", Prevent " + busText(quirk.prevention_proposal, 230) };
  }
  return result;
}

export function failureDetails(result) {
  return { exitCode: Number.isSafeInteger(result?.exitCode) ? result.exitCode : null,
    stdout: clean(result?.stdout ?? result?.output).slice(-512), stderr: clean(result?.stderr).slice(-512) };
}

// state.json is the write-ahead record. A restart can finish publishing a
// missing suffix, but cannot overwrite unrelated or conflicting evidence.
export function syncFriction({ folder, state }) {
  if (!state.friction) return;
  const file = path.join(folder, "friction-log.json");
  const old = readBytes(file, 2097152, { missing: true, ownerOnly: true });
  const entries = old ? parseRecordJson(old) : [];
  need(Array.isArray(entries) && JSON.stringify(entries) === JSON.stringify(state.friction.slice(0, entries.length)),
    "Friction log conflict");
  if (entries.length === state.friction.length) return;
  publishBytes(file, Buffer.from(JSON.stringify(state.friction) + "\n"), { replace: Boolean(old) });
  syncDirectory(folder);
}

export function logEvent(ctx, event, changes = {}) {
  ctx.save({ ...changes, friction: [...(ctx.state.friction ?? []), event] });
  syncFriction(ctx);
}

export async function decisionCard(ctx, reason) {
  const card = await ctx.action("decision-card", { number: 1, reason, options: ["Inspect evidence", "Stop"] });
  need(card?.number === 1 && card.emitted === true, "Decision Card unconfirmed");
}

function halt(ctx, reason, event, changes = {}) {
  logEvent(ctx, { ...event, outcome: reason }, { ...changes, stage: "TERMINAL", terminalReason: reason,
    recap_disposition: "incomplete", triageHalt: true });
}

export function eligibleStage(stage) {
  return ["IMPLEMENT", "VERIFY_AND_REVIEW", "FIX"].includes(stage);
}

export function policyHold(ctx, reason) {
  ctx.save({ hold: reason, policyHold: reason, recap_disposition: "incomplete" });
  throw new Error(reason);
}

export async function secondOpinion(ctx, name, profile) {
  if (!ctx.policyEnabled || !profile?.secondOpinion) return;
  if (typeof ctx.host.secondOpinion !== "function") policyHold(ctx, "Required second opinion unavailable");
  const result = await ctx.effect(name + "-second-opinion", async request => {
    const reply = await hostTurn(ctx, name + "-opinion", signal =>
      ctx.host.secondOpinion({ ...request, signal, profile, readOnly: true }), profile.timeoutMs);
    return { approved: reply?.approved === true && reply.independent === true };
  }, profile.timeoutMs);
  if (!result.approved) policyHold(ctx, "Required second opinion blocked");
}

export function triageProfile(pipeline, failedStep, retry, policy) {
  const members = stage => stage.steps.flatMap(job => job.parallel ?? [job]);
  const implementation = pipeline.stages.find(stage => stage.name === "implement");
  const agent = (implementation && members(implementation).find(step => step.role !== "gate")) ??
    pipeline.stages.flatMap(members).find(step => step.id === failedStep && step.role !== "gate");
  need(agent, "Missing triage agent");
  const profile = stepEffort({ adapter: agent.adapter, model: agent.model, role: "triage" }, retry, policy);
  profile.timeoutMs = Math.min(profile.timeoutMs, agent.timeout);
  return profile;
}

export function stepEffectName(state, id) {
  const key = state.round + "-" + id;
  const retry = state.retries?.[key];
  return "round-" + key + (retry ? "@triage-" + retry.attempt : "");
}

// Parallel failures can resolve in a different order on replay. Only a
// verified failure of the recorded peer in this attempt can explain drift.
function failedPeer(ctx, current, diagnostic) {
  const { state, pipeline } = ctx;
  if (state.stage !== "VERIFY_AND_REVIEW") return false;
  const stage = pipeline.stages.find(item => item.name === "verify_and_review");
  const peers = stage.steps.find(job => job.parallel?.some(step => step.id === current))?.parallel;
  if (!peers?.some(step => step.id === diagnostic.step && step.adapter === diagnostic.command)) return false;
  const name = stepEffectName(state, diagnostic.step);
  const receipt = ctx.cachedEffect(name + "-repair-backoff") ?? ctx.cachedEffect(name + "-repair") ??
    ctx.cachedEffect(name + "-invoke-backoff") ?? ctx.cachedEffect(name + "-invoke");
  return receipt?.rejection !== true && (receipt?.failed === true || receipt?.malformed === true);
}

function checkDiagnostic(diagnostic, stage, step, priorActions, replay) {
  need(diagnostic?.stage === stage && JSON.stringify(priorActions) === JSON.stringify(diagnostic.priorActions) &&
    (diagnostic.step === step || (replay && failedPeer(replay, step, diagnostic))), "Diagnostic drift");
}

async function captureDiagnostic(ctx, error, attempt, priorActions) {
  const { state, host } = ctx;
  const name = "diagnostic-" + attempt + ".json";
  // A crash can publish the diagnostic before the state transition. Preserve
  // the original observation even if the workspace has since changed.
  const prior = readBytes(path.join(ctx.folder, name), 65536, { missing: true, ownerOnly: true });
  if (prior) {
    const diagnostic = parseRecordJson(prior);
    checkDiagnostic(diagnostic, state.stage, error.step.id, priorActions, ctx);
    return { diagnostic, diagnosticDigest: hash(prior) };
  }
  const status = await hostTurn(ctx, "git-status", signal =>
    host.gitStatus?.({ cwd: state.workspace, scope: state.scope, signal }));
  const diagnostic = { stage: state.stage, step: error.step.id, command: error.step.adapter,
    ...failureDetails(error.details), gitStatus: clean(status).slice(-512) || "unavailable", priorActions };
  return { diagnostic, diagnosticDigest: ctx.put(name, diagnostic) };
}

export async function enterTriage(ctx, error) {
  const { state } = ctx;
  need(eligibleStage(state.stage), "Ineligible triage stage");
  const maxTriageAttempts = runnerOptions(ctx.pipeline).max_triage_attempts;
  const triageAttempts = state.triageAttempts ?? 0;
  const priorActions = state.priorActions ?? [];
  const triageQuirks = state.triageQuirks ?? [];
  await ctx.check("triage-diagnostic");
  const { diagnostic, diagnosticDigest } = await captureDiagnostic(ctx, error, triageAttempts, priorActions);
  logEvent(ctx, { diagnostic, attempt: triageAttempts, outcome: "failed" }, {
    stage: "TRIAGE_RECOVER", failedStage: state.stage, failedStep: diagnostic.step, triageAttempts,
    maxTriageAttempts, priorActions, diagnosticDigest, triageQuirks });
}

export async function recover(ctx) {
  const { state, host, pipeline } = ctx;
  const { triageAttempts, failedStage, failedStep, priorActions, diagnosticDigest } = state;
  need(Number.isSafeInteger(triageAttempts) && triageAttempts >= 0 &&
    state.maxTriageAttempts === runnerOptions(pipeline).max_triage_attempts &&
    eligibleStage(failedStage), "Invalid triage checkpoint");
  const diagnostic = ctx.read("diagnostic-" + triageAttempts + ".json", diagnosticDigest);
  checkDiagnostic(diagnostic, failedStage, failedStep, priorActions);
  if (triageAttempts >= state.maxTriageAttempts) {
    if (ctx.policyEnabled) policyHold(ctx, "Triage exhausted");
    return halt(ctx, "Triage exhausted", { attempt: triageAttempts });
  }
  const attempt = triageAttempts + 1;
  const profile = triageProfile(pipeline, failedStep, triageAttempts, ctx.policy);
  const prefix = "triage-" + attempt;
  await secondOpinion(ctx, prefix, profile);
  const result = await ctx.effect(prefix + "-diagnose", async request => {
    const live = await ctx.check("triage", { diagnosticDigest, attempt, ...profile });
    need(live.triage_authorized === true, "Triage not granted");
    const raw = await hostTurn(ctx, prefix + "-diagnose", signal =>
      host.triage({ ...request, signal, profile, diagnostic, actions: [...actions],
        scope: state.scope, fresh: true, readOnly: true }), profile.timeoutMs);
    try { return parseTriage(raw); }
    catch { return { invalid: true }; }
  }, profile.timeoutMs);
  const event = { attempt, ...profile, result };
  const triageQuirks = [...state.triageQuirks];
  if (result.quirk?.classification === "framework") triageQuirks.push(result.quirk);
  const action = result.recovery_action;
  if (!result.retry_stage || !actions.includes(action) || priorActions.includes(action)) {
    return halt(ctx, "Triage stopped", event, { triageQuirks, triageAttempts: attempt });
  }
  const repaired = await ctx.effect(prefix + "-recover", async request => {
    need(await hostTurn(ctx, "recovery-workspace", () => host.workspace({
      cwd: state.workspace, base: state.workspace, change: state.change, scope: state.scope,
      head: state.head, step: { id: failedStep, role: "recovery" },
    })) === true,
    "Unverified recovery workspace");
    const live = await ctx.check("recover", { operation_id: request.id, action, diagnosticDigest, attempt });
    need(live.recovery_authorized === true && live.scope === state.scope, "Recovery not granted");
    const proof = await hostTurn(ctx, prefix + "-recover", signal =>
      host.recover({ ...request, signal, action, scope: state.scope, step: failedStep }));
    need(typeof proof?.recovered === "boolean" && proof.scope === state.scope && proof.gates_unchanged === true && proof.tests_unchanged === true &&
      proof.isolated === true, "Unverified recovery boundary");
    return { recovered: proof.recovered === true };
  });
  const changes = { triageAttempts: attempt, triageQuirks, priorActions: [...priorActions, action] };
  if (repaired.recovered) {
    const key = state.round + "-" + failedStep;
    const previous = state.retries?.[key];
    const retries = { ...state.retries, [key]: { attempt, count: (previous?.count ?? 0) + 1 } };
    logEvent(ctx, { ...event, outcome: "retry" }, { ...changes, retries, stage: failedStage });
  } else {
    const next = { ...diagnostic, priorActions: changes.priorActions };
    changes.diagnosticDigest = ctx.put("diagnostic-" + attempt + ".json", next);
    logEvent(ctx, { ...event, outcome: "recovery-failed" }, changes);
  }
}
