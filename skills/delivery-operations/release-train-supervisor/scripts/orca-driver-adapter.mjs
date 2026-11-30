#!/usr/bin/env node
// Admission and command construction are separate from transport execution.
// The Supervisor retains observations and owns the durable request journal.
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

const text = value => typeof value === "string" && value.length > 0 && !/[\r\n\0]/.test(value);
const identityFields = ["runtime", "worktree", "terminal", "session", "driver"];
const bindingFields = [...identityFields, "change", "phase", "request"];
const validIdentity = value => value && identityFields.every(key => text(value[key]));
const bound = value => validIdentity(value) && bindingFields.every(key => text(value[key]));
const sameFields = (a, b, fields) => fields.every(key => a?.[key] === b?.[key]);

/** Resolve once; `lookup` must return the actual executable path, not a shell command. */
export function resolveOrca({ env = {}, platform, lookup }) {
  if (typeof lookup !== "function" || !text(platform)) throw new Error("resolver inputs required");
  const command = env.ORCA_CLI_COMMAND || (env.ORCA_DEV_REPO_ROOT ? "orca-dev" : platform === "linux" ? "orca-ide" : "orca");
  if (!text(command) || /\s/.test(command)) throw new Error("invalid Orca executable selector");
  const executable = lookup(command);
  if (!text(executable) || !path.isAbsolute(executable) || path.normalize(executable) !== executable) throw new Error("Orca executable unavailable");
  if (executable === "/usr/bin/orca") throw new Error("screen reader is not Orca IDE");
  return { command, executable };
}

/** Verify selection, ownership, monitoring and native interaction evidence before an action. */
export function admitAction(input) {
  const { adapter, action, binding, current, qualification, authority, journal } = input ?? {};
  if (adapter !== "orca") return { allowed: false, reason: "explicit-orca-selection-required" };
  if (action === "inspect") return { allowed: true, mode: "read-only" };
  if (!["launch", "send", "retry", "wait", "approval"].includes(action)) return { allowed: false, reason: "unsupported-action" };
  if (action === "launch") {
    const launchFields = ["runtime", "worktree", "driver", "change", "phase", "request"];
    if (!binding || !launchFields.every(key => text(binding[key])) || !sameFields(binding, current, launchFields)) return { allowed: false, reason: "identity-conflict" };
    if (current.verified !== true || current.driverState !== "absent" || current.terminal || current.session) return { allowed: false, reason: "driver-absence-unverified" };
    if (!authority || authority.verified !== true || authority.action !== action || !sameFields(authority, binding, launchFields)) return { allowed: false, reason: "authority-unverified" };
    if (!qualification || qualification.verified !== true || qualification.adapter !== "orca" || !sameFields(qualification, binding, ["runtime", "worktree"])) return { allowed: false, reason: "route-unqualified" };
    if (!text(input.agent) || binding.agent !== input.agent || authority.agent !== input.agent || qualification.agent !== input.agent) return { allowed: false, reason: "agent-conflict" };
    const monitor = qualification.monitor;
    if (!monitor || monitor.verified !== true || monitor.returnsToSupervisor !== true || monitor.readback !== true || monitor.retirement !== true || monitor.readyToArm !== true || !text(monitor.reference)) return { allowed: false, reason: "monitor-unqualified" };
    const native = qualification.nativeApproval;
    if (!native || native.verified !== true || native.approval !== true || native.denial !== true || native.sameSessionVerified !== true || !text(native.reference)) return { allowed: false, reason: "native-approval-unqualified" };
    if (!journal || journal.verified !== true || !sameFields(journal, binding, launchFields)) return { allowed: false, reason: "request-journal-unverified" };
    if (journal.launchState !== "absent") return { allowed: false, reason: "launch-may-exist" };
    if (!requestBound(input.requestText, authority, journal)) return { allowed: false, reason: "request-bytes-unverified" };
    return { allowed: true, mode: "qualified-launch", binding: { ...binding } };
  }
  if (!bound(binding) || !bound(current) || !sameFields(binding, current, bindingFields)) return { allowed: false, reason: "identity-conflict" };
  if (!authority || authority.verified !== true || authority.action !== action || !sameFields(authority, binding, bindingFields)) return { allowed: false, reason: "authority-unverified" };
  if (!qualification || qualification.verified !== true || qualification.adapter !== "orca" || !sameFields(qualification, binding, identityFields)) return { allowed: false, reason: "route-unqualified" };
  const monitor = qualification.monitor;
  if (!monitor || monitor.verified !== true || monitor.returnsToSupervisor !== true || monitor.readback !== true || monitor.retirement !== true || !text(monitor.reference) || !sameFields(monitor, binding, bindingFields)) return { allowed: false, reason: "monitor-unqualified" };
  if (["send", "retry", "approval"].includes(action) && (qualification.nativeApproval?.verified !== true || qualification.nativeApproval.approval !== true || qualification.nativeApproval.denial !== true || qualification.nativeApproval.sameSessionVerified !== true || qualification.nativeApproval.session !== binding.session || !text(qualification.nativeApproval.reference))) return { allowed: false, reason: "native-approval-unqualified" };
  if (["send", "retry"].includes(action)) {
    if (!journal || journal.verified !== true || !sameFields(journal, binding, bindingFields)) return { allowed: false, reason: "request-journal-unverified" };
    if (action === "send" && journal.submissionState !== "not-submitted") return { allowed: false, reason: "request-may-exist" };
    if (action === "retry" && (!["ambiguous", "rejected"].includes(journal.submissionState) || !text(journal.operationId))) return { allowed: false, reason: "retry-id-required" };
    if (!requestBound(input.requestText, authority, journal)) return { allowed: false, reason: "request-bytes-unverified" };
  }
  return { allowed: true, mode: "qualified", binding: { ...binding } };
}

function requestBound(requestText, authority, journal) {
  if (!text(requestText)) return false;
  const digest = createHash("sha256").update(requestText, "utf8").digest("hex");
  return authority.requestSha256 === digest && journal.requestSha256 === digest;
}

/** Rebind only a stale terminal handle after independent ownership readback. */
export function rediscover(binding, observation) {
  if (!bound(binding) || !observation || observation.verified !== true || observation.ownerVerified !== true || !bound(observation.current) || !sameFields(binding, observation.current, bindingFields.filter(k => k !== "terminal")) || !text(observation.reference)) return null;
  return { ...binding, terminal: observation.current.terminal };
}

/** Build a literal argv only after admission. The caller must not log the request text. */
export function commandFor(input) {
  const admission = admitAction(input);
  if (!admission.allowed) return admission;
  const { action, binding, requestText, journal, timeoutMs } = input;
  if (action === "inspect") return { ...admission, argv: ["status", "--json"] };
  if (action === "send" || action === "retry") {
    if (!text(requestText)) return { allowed: false, reason: "literal-request-required" };
    const argv = ["terminal", "send", "--terminal", binding.terminal, "--text", requestText, "--enter", "--wait-submit", "10", "--json"];
    if (action === "retry") argv.push("--retry-request", journal.operationId);
    return { ...admission, argv };
  }
  if (action === "wait") {
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) return { allowed: false, reason: "timeout-required" };
    return { ...admission, argv: ["terminal", "wait", "--terminal", binding.terminal, "--for", "tui-idle", "--timeout-ms", String(timeoutMs), "--json"] };
  }
  if (action === "launch") {
    if (!text(requestText) || !text(input.agent)) return { allowed: false, reason: "literal-request-and-agent-required" };
    return { ...admission, argv: ["agent", "launch", "--agent", input.agent, "--worktree", binding.worktree, "--prompt", requestText, "--json"] };
  }
  return { allowed: false, reason: "use-qualified-native-surface" };
}

/** A transport result is not native phase-acceptance evidence. */
export function submissionObservation(result) {
  if (!result || result.exitCode !== 0 || result.accepted !== true || !text(result.operationId)) return { state: "ambiguous", operationId: text(result?.operationId) ? result.operationId : null, retryOnlyWithOriginalId: true };
  return { state: "transport-accepted", operationId: result.operationId, nativePhaseAccepted: false };
}

/** An idle wait or mailbox notification is useful only for the bound check. */
export function monitorObservation(binding, observation) {
  if (!bound(binding) || !observation || !["terminal-wait", "orchestration"].includes(observation.route) || !sameFields(observation, binding, bindingFields) || observation.verified !== true || !text(observation.checkId)) return { state: "unverified", rearm: false };
  return { state: "wake", checkId: observation.checkId, rearm: true, nativePhaseAccepted: false };
}

export function lookupExecutable(command, env) {
  const candidates = path.isAbsolute(command) ? [command] : (env.PATH || "").split(path.delimiter).filter(Boolean).map(dir => path.resolve(dir, command));
  for (const candidate of candidates) {
    try { accessSync(candidate, constants.X_OK); const real = realpathSync(candidate); if (real === "/usr/bin/orca") throw new Error("screen reader is not Orca IDE"); if (!statSync(real).isFile()) continue; return real; } catch (error) { if (error.message === "screen reader is not Orca IDE") throw error; }
  }
  throw new Error("Orca executable unavailable");
}

// The executable provides a redacted discovery result; it never sends or prints a request.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3 || process.argv[2] !== "resolve") throw new Error("usage: orca-driver-adapter.mjs resolve");
    const resolved = resolveOrca({ env: process.env, platform: process.platform, lookup: command => lookupExecutable(command, process.env) });
    process.stdout.write(JSON.stringify({ ok: true, executable: resolved.executable }) + "\n");
  } catch (error) { process.stderr.write(JSON.stringify({ ok: false, error: error.message }) + "\n"); process.exitCode = 1; }
}
