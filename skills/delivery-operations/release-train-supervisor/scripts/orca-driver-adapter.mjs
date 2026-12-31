#!/usr/bin/env node
// Admission and command construction are separate from transport execution.
// The Supervisor retains observations and owns the durable request journal.
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { prepareDriverPrompt } from "./driver-prompt.mjs";

const text = value => typeof value === "string" && value.length > 0 && !/[\r\n\0]/.test(value);
const identifier = value => typeof value === "string" && /^[a-z\d][a-z\d._:-]*$/i.test(value);
const identityFields = ["runtime", "worktree", "terminal", "session", "driver"];
const bindingFields = [...identityFields, "change", "phase", "request"];
const launchFields = ["runtime", "worktree", "driver", "change", "phase", "request"];
const windowsDirectExecutable = file => /\.(?:exe|com)$/i.test(file);
const orcaCodexStartup = Object.freeze({
  nativeArgumentsSupported: false,
  configurationRoutes: Object.freeze(["host Codex configuration", "qualified argv-capable launcher"]),
});
const validIdentity = value => value && identityFields.every(key => text(value[key]));
const bound = value => validIdentity(value) && bindingFields.every(key => text(value[key]));
const sameFields = (a, b, fields) => fields.every(key => a?.[key] === b?.[key]);

function absoluteExecutable(command, paths) {
  return paths.isAbsolute(command) && (paths !== path.win32 ||
    /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+[\\/])/i.test(command));
}

/** Resolve once; `lookup` must return the actual executable path, not a shell command. */
export function resolveOrca({ env = {}, platform, lookup }) {
  if (typeof lookup !== "function" || !text(platform)) throw new Error("resolver inputs required");
  const paths = platform === "win32" ? path.win32 : path.posix;
  const command = env.ORCA_CLI_COMMAND || (env.ORCA_DEV_REPO_ROOT ? "orca-dev" : platform === "linux" ? "orca-ide" : "orca");
  if (!text(command) || /[\x00-\x1f\x7f&|<>^%!;`$"'()*?]/.test(command) ||
      (!absoluteExecutable(command, paths) && !/^[a-z\d][a-z\d._-]*$/i.test(command))) {
    throw new Error("invalid Orca executable selector");
  }
  const executable = lookup(command, env, platform);
  if (!text(executable) || !absoluteExecutable(executable, paths) || paths.normalize(executable) !== executable) {
    throw new Error("Orca executable unavailable");
  }
  if (executable === "/usr/bin/orca") throw new Error("screen reader is not Orca IDE");
  return { command, executable, shellFree: platform !== "win32" || windowsDirectExecutable(executable) };
}

/** Verify selection, ownership, monitoring and native interaction evidence before an action. */
export function admitAction(input) {
  const { adapter, action, binding, current, qualification, authority, journal } = input ?? {};
  if (adapter !== "orca") return { allowed: false, reason: "explicit-orca-selection-required" };
  if (action === "inspect") return { allowed: true, mode: "read-only" };
  if (!["launch", "retry-launch", "send", "retry", "wait", "approval"].includes(action)) return { allowed: false, reason: "unsupported-action" };
  if (action === "launch" || action === "retry-launch") {
    if (!binding || !launchFields.every(key => text(binding[key])) || !sameFields(binding, current, launchFields)) return { allowed: false, reason: "identity-conflict" };
    if (action === "launch" && (current.verified !== true || current.driverState !== "absent" || current.terminal || current.session)) return { allowed: false, reason: "driver-absence-unverified" };
    if (!authority || authority.verified !== true || authority.action !== action || !sameFields(authority, binding, launchFields)) return { allowed: false, reason: "authority-unverified" };
    if (!qualification || qualification.verified !== true || qualification.adapter !== "orca" || qualification.shellFree !== true || !sameFields(qualification, binding, ["runtime", "worktree"])) return { allowed: false, reason: "route-unqualified" };
    if (!text(input.agent) || binding.agent !== input.agent || authority.agent !== input.agent || qualification.agent !== input.agent) return { allowed: false, reason: "agent-conflict" };
    const monitor = qualification.monitor;
    if (!monitor || monitor.verified !== true || monitor.returnsToSupervisor !== true || monitor.readback !== true || monitor.retirement !== true || monitor.readyToArm !== true || !text(monitor.reference)) return { allowed: false, reason: "monitor-unqualified" };
    const native = qualification.nativeApproval;
    if (!native || native.verified !== true || native.approval !== true || native.denial !== true || native.sameSessionVerified !== true || !text(native.reference)) return { allowed: false, reason: "native-approval-unqualified" };
    if (!journal || journal.verified !== true || !sameFields(journal, binding, launchFields) ||
        journal.agent !== binding.agent) return { allowed: false, reason: "request-journal-unverified" };
    if (action === "launch" && journal.launchState !== "absent") return { allowed: false, reason: "launch-may-exist" };
    if (action === "retry-launch" && (journal.launchState !== "ambiguous" || !identifier(journal.operationId) ||
        current.verified !== true || !["absent", "unknown"].includes(current.driverState) || current.terminal || current.session ||
        current.launchRecovery?.verified !== true || current.launchRecovery.operationId !== journal.operationId ||
        !text(current.launchRecovery.reference))) return { allowed: false, reason: "launch-retry-unverified" };
    if (!requestBound(input.requestText, authority, journal)) return { allowed: false, reason: "request-bytes-unverified" };
    return { allowed: true, mode: "qualified-launch", binding: { ...binding } };
  }
  if (!bound(binding) || !bound(current) || !sameFields(binding, current, bindingFields)) return { allowed: false, reason: "identity-conflict" };
  if (!authority || authority.verified !== true || authority.action !== action || !sameFields(authority, binding, bindingFields)) return { allowed: false, reason: "authority-unverified" };
  if (!qualification || qualification.verified !== true || qualification.adapter !== "orca" || qualification.shellFree !== true || !sameFields(qualification, binding, identityFields)) return { allowed: false, reason: "route-unqualified" };
  const monitor = qualification.monitor;
  if (!monitor || monitor.verified !== true || monitor.returnsToSupervisor !== true || monitor.readback !== true || monitor.retirement !== true || !text(monitor.reference) || !sameFields(monitor, binding, bindingFields)) return { allowed: false, reason: "monitor-unqualified" };
  if (["send", "retry", "approval"].includes(action) && (qualification.nativeApproval?.verified !== true || qualification.nativeApproval.approval !== true || qualification.nativeApproval.denial !== true || qualification.nativeApproval.sameSessionVerified !== true || qualification.nativeApproval.session !== binding.session || !text(qualification.nativeApproval.reference))) return { allowed: false, reason: "native-approval-unqualified" };
  if (["send", "retry"].includes(action)) {
    if (!journal || journal.verified !== true || !sameFields(journal, binding, bindingFields)) return { allowed: false, reason: "request-journal-unverified" };
    if (action === "send" && journal.submissionState !== "not-submitted") return { allowed: false, reason: "request-may-exist" };
    if (action === "retry") {
      const awaitingTurn = journal.submissionState === "transport-accepted" && Array.isArray(journal.stages) &&
        journal.stages.includes("input_accepted") && !journal.stages.includes("turn_started");
      if ((!awaitingTurn && !["ambiguous", "rejected"].includes(journal.submissionState)) ||
          !identifier(journal.requestId)) return { allowed: false, reason: "retry-id-required" };
    }
    if (!requestBound(input.requestText, authority, journal)) return { allowed: false, reason: "request-bytes-unverified" };
  }
  return { allowed: true, mode: "qualified", binding: { ...binding } };
}

function requestBound(requestText, authority, journal) {
  if (typeof requestText !== "string" || !requestText.trim() || requestText.includes("\0")) return false;
  const digest = createHash("sha256").update(requestText, "utf8").digest("hex");
  return authority.requestSha256 === digest && journal.requestSha256 === digest;
}

function transportPrompt(input) {
  const { binding, qualification, requestText, journal } = input;
  return prepareDriverPrompt(requestText, {
    admission: binding.admission,
    agent: binding.agent,
    vault: binding.vault,
    project: binding.project,
    brief: binding.brief,
    recordsRoot: qualification.promptRecordsRoot,
    change: binding.change,
    request: journal.request,
    quoting: qualification.promptQuoting,
    verifyWindows: input.verifyPromptDirectory,
  });
}

function observedAgentWait(verdict) {
  if (!verdict || typeof verdict !== "object" || Array.isArray(verdict)) return false;
  const timestamp = Number.isSafeInteger(verdict.since) && verdict.since >= 0;
  if (verdict.source === "hook") return timestamp;
  if (verdict.source === "title") return true;
  return verdict.source === "prompt-text" && identifier(verdict.reason) &&
    (verdict.since === undefined || timestamp);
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
  const { action, binding, journal, timeoutMs } = input;
  if (action === "inspect") return { ...admission, argv: ["status", "--json"] };
  if (action === "send" || action === "retry") {
    const argv = ["terminal", "send", "--terminal", binding.terminal, "--text", transportPrompt(input), "--enter", "--wait-submit", "10", "--json"];
    if (action === "retry") argv.push("--retry-request", journal.requestId);
    return { ...admission, argv };
  }
  if (action === "wait") {
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) return { allowed: false, reason: "timeout-required" };
    const { current, qualification: { monitor } } = input;
    const condition = monitor.waitCondition;
    const tuiSupported = condition === "tui-idle" && observedAgentWait(current.agentWait) &&
      text(binding.agent) && current.agent === binding.agent && monitor.agent === binding.agent;
    if (current.verified !== true || !(condition === "exit" || tuiSupported)) {
      return { ...admission, mode: "timeout-fallback" };
    }
    return { ...admission, argv: ["terminal", "wait", "--terminal", binding.terminal, "--for", condition, "--timeout-ms", String(timeoutMs), "--json"] };
  }
  if (action === "launch" || action === "retry-launch") {
    const argv = ["agent", "launch", "--agent", input.agent, "--worktree", binding.worktree,
      "--surface", "terminal", "--prompt", transportPrompt(input), "--json"];
    if (action === "retry-launch") argv.push("--retry-launch", journal.operationId);
    return { ...admission, argv, ...(input.agent === "codex" && { codexStartup: orcaCodexStartup }) };
  }
  return { allowed: false, reason: "use-qualified-native-surface" };
}

export function orchestrationStartFor(input) {
  const admission = admitAction(input);
  if (!admission.allowed || !["launch", "retry-launch"].includes(input.action)) {
    throw new Error("Unqualified Orca orchestration launch");
  }
  const { binding, reuse, current, qualification, authority, journal } = input;
  const { run } = binding;
  if (!identifier(run) || run !== authority.run || run !== journal.run ||
      qualification.orchestrationStart !== true || !path.isAbsolute(binding.worktree)) {
    throw new Error("Orca orchestration launch binding is unverified");
  }
  const argv = ["orchestration", "worker-start", "--run", run, "--worktree", "path:" + binding.worktree,
    "--keep-open"];
  if (reuse) {
    const keys = ["runtime", "run", "worktree", "terminal", "dispatch", "agent"];
    if (reuse.verified !== true || reuse.settled !== true || reuse.keptOpen !== true ||
        !identifier(reuse.terminal) || !identifier(reuse.dispatch) ||
        reuse.runtime !== binding.runtime || reuse.run !== run || reuse.worktree !== binding.worktree ||
        reuse.agent !== binding.agent || !sameFields(reuse, current.reuse, keys) ||
        !sameFields(reuse, authority.reuse, keys) || !sameFields(reuse, journal.reuse, keys) ||
        current.reuse.verified !== true ||
        current.reuse.settled !== true || current.reuse.keptOpen !== true) {
      throw new Error("Settled Orca terminal reuse is unverified");
    }
    argv.push("--terminal", reuse.terminal);
  } else {
    argv.push("--agent", input.agent);
  }
  if (input.action === "retry-launch") argv.push("--retry-request", journal.operationId);
  return { argv: [...argv, "--spec", transportPrompt(input), "--json"],
    ...(input.agent === "codex" && { codexStartup: orcaCodexStartup }) };
}

export function orchestrationMailFor({ binding, current, authority, qualification, mail }) {
  const keys = ["runtime", "run", "worktree", "terminal", "dispatch", "change", "phase"];
  if (!keys.every(key => text(binding?.[key])) ||
      !["run", "terminal", "dispatch"].every(key => identifier(binding[key])) ||
      ![authority, current, qualification].every(value => value?.verified === true && sameFields(value, binding, keys)) ||
      qualification.adapter !== "orca" || qualification.shellFree !== true ||
      authority.action !== mail?.action || typeof mail.body !== "string" || !mail.body.trim() ||
      mail.body.includes("\0") || authority.bodySha256 !== createHash("sha256").update(mail.body).digest("hex")) {
    throw new Error("Unqualified Orca orchestration mail");
  }
  if (mail.action === "reply" && identifier(mail.message) &&
      mail.message === current.message && mail.message === authority.message) {
    return ["orchestration", "reply", "--id", mail.message, "--run", binding.run, "--body", mail.body, "--json"];
  }
  if (mail.action === "send" && text(mail.subject) && mail.subject === authority.subject) {
    return ["orchestration", "send", "--run", binding.run, "--to", binding.terminal,
      "--dispatch-id", binding.dispatch, "--subject", mail.subject, "--body", mail.body, "--json"];
  }
  throw new Error("Orca orchestration mail identity differs");
}

/** A transport result is not native phase-acceptance evidence. */
export function submissionObservation(envelope, { exitCode } = {}) {
  const { send, mutation, warnings } = envelope?.result ?? {};
  const { requestId: promptId, stages, provider, observation: providerObservation } = send?.prompt ?? {};
  const mutationId = mutation?.requestId;
  const ids = [promptId, mutationId].filter(value => value !== undefined);
  const requestId = ids.every(identifier) && new Set(ids).size === 1 ? ids[0] : null;
  const stagesValid = Array.isArray(stages) && stages.every(identifier);
  const observation = {
    requestId,
    stages: stagesValid ? [...stages] : [],
    warnings: Array.isArray(warnings) ? [...warnings] : [],
    provider: identifier(provider) ? provider : null,
    nativePhaseAccepted: false,
  };
  if (exitCode !== 0 || envelope?.ok !== true || send?.accepted !== true || requestId === null ||
      !stagesValid || !stages.includes("input_accepted") && !stages.includes("turn_started") ||
      observation.provider === null || ["old-host", "unsupported"].includes(provider) || providerObservation !== "supported") {
    return { ...observation, state: "ambiguous", retryOnlyWithOriginalId: true };
  }
  return { ...observation, state: "transport-accepted",
    ...(!stages.includes("turn_started") ? { retryOnlyWithOriginalId: true } : {}) };
}

/** An idle wait or mailbox notification is useful only for the bound check. */
export function monitorObservation(binding, observation) {
  if (!bound(binding) || !observation || !["terminal-wait", "orchestration"].includes(observation.route) || !sameFields(observation, binding, bindingFields) || observation.verified !== true || !text(observation.checkId)) return { state: "unverified", rearm: false };
  return { state: "wake", checkId: observation.checkId, rearm: true, nativePhaseAccepted: false };
}

export function lookupExecutable(command, env, platform = process.platform) {
  const windows = platform === "win32";
  const paths = windows ? path.win32 : path.posix;
  const windowsEnv = name => Object.entries(env).find(([key]) => key.toUpperCase() === name)?.[1];
  const searchPath = windows ? windowsEnv("PATH") : env.PATH;
  const defaultExtensions = ".COM;.EXE;.BAT;.CMD";
  const windowsExtensions = windows ? (windowsEnv("PATHEXT") || defaultExtensions).split(";")
    .filter(value => /^\.[a-z\d]+$/i.test(value)) : [];
  const suffix = paths.extname(command);
  if (windows && suffix && ![...windowsExtensions, ...defaultExtensions.split(";")]
      .some(extension => extension.toLowerCase() === suffix.toLowerCase())) {
    throw new Error("Orca executable unavailable");
  }
  const extensions = windows && !suffix ? windowsExtensions : [""];
  const locations = absoluteExecutable(command, paths) ? [paths.normalize(command)] :
    (searchPath || "").split(paths.delimiter).map(dir => windows ? dir.replace(/^"(.*)"$/, "$1") : dir)
      .filter(Boolean).map(dir => paths.resolve(dir, command));
  let interpreterRequired;
  for (const location of locations) {
    for (const extension of extensions) {
      const candidate = location + extension;
      let real;
      try {
        accessSync(candidate, constants.X_OK);
        real = realpathSync.native(candidate);
        if (!statSync(real).isFile()) continue;
      } catch {
        continue;
      }
      if (real === "/usr/bin/orca") throw new Error("screen reader is not Orca IDE");
      if (!windows || windowsDirectExecutable(real)) return real;
      interpreterRequired ??= real;
    }
  }
  if (interpreterRequired) return interpreterRequired;
  throw new Error("Orca executable unavailable");
}

// The executable provides a redacted discovery result; it never sends or prints a request.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3 || process.argv[2] !== "resolve") throw new Error("usage: orca-driver-adapter.mjs resolve");
    const resolved = resolveOrca({ env: process.env, platform: process.platform, lookup: lookupExecutable });
    process.stdout.write(JSON.stringify({ ok: true, executable: resolved.executable, shellFree: resolved.shellFree }) + "\n");
  } catch (error) { process.stderr.write(JSON.stringify({ ok: false, error: error.message }) + "\n"); process.exitCode = 1; }
}

export function orcaAttention(route, unread) {
  const live = route.current();
  if (typeof unread !== "boolean" || route.qualified !== true || !identifier(route.worktree) ||
      live?.verified !== true || live.role !== "supervisor" || live.dedicated !== true ||
      live.worktree !== route.worktree) throw new Error("Unverified Supervisor workspace");
  return route.run(["worktree", "set", "--worktree", "current", unread ? "--unread" : "--read"])?.status === 0;
}

export function orcaRecoveryPane(pane, placement) {
  return identifier(pane.pane) && identifier(placement) && pane.placement === placement && pane.workspaceVerified === true;
}
