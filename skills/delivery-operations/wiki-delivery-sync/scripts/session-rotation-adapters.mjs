import { randomUUID } from "node:crypto";
import path from "node:path";
import { sameNativePath } from "./lib.mjs";

export const CORE_COMMAND_TIMEOUT_MS = 5_000;
const CORE_ADDRESS = /^t[0-9a-z]+$/;
const CORE_SELECTOR = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
const CORE_ACTIVE_LINE = /^\s*[•◦✦✢✳✶✻✽…]?\s*(?:Working|Thinking|Running)(?:\s*\(|…|\.{3}|\s*$)/im;
const CORE_SETTLED = new Set(["finished", "exited", "failed", "killed"]);
const CORE_SHELLS = new Set(["bash", "zsh", "sh", "fish", "dash", "cmd", "pwsh", "powershell"]);
export const VERIFIED_YOLO_SUPERVISOR_AGENTS = Object.freeze(["agy", "codex", "claude", "claude-code", "grok", "grok-build", "hermes"]);

export function rotationFailure(reason) {
  return { ok: false, safeToRetirePredecessor: false, reason };
}

function normalizeFsPath(p) {
  const normalized = path.resolve(String(p ?? "")).replaceAll("\\", "/").replace(/\/+$/, "");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

export function parseCommandJson(result) {
  try { return JSON.parse(String(result.stdout || result.stderr || "")); }
  catch { return null; }
}

export function chooseAdapter(explicit, env) {
  if (explicit !== undefined) {
    if (["orca", "herdr", "herdr-core"].includes(explicit)) return explicit;
    throw new Error("Expected --adapter orca, herdr or herdr-core.");
  }
  const core = Boolean(env.HC_TERMINAL_ID || env.HC_TERMINAL_SOCKET || env.HC_SCOPE);
  const standalone = env.HERDR_ENV === "1" || Boolean(env.HERDR_SOCKET_PATH);
  if (core === standalone) {
    throw new Error("Cannot identify one Herdr runtime. Select --adapter explicitly.");
  }
  return core ? "herdr-core" : "herdr";
}

function coreLabels(value) {
  const labels = value?.labels;
  return labels && typeof labels === "object" && !Array.isArray(labels) ? labels : null;
}

export function validCoreLabel(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= 256 && !/[\p{Cc}\u2028\u2029]/u.test(value);
}

function coreVersionSupported(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value ?? "");
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major > 0 || minor > 1 || (minor === 1 && patch >= 23);
}

export function coreAttachment({ env, wikiRoot, currentTerminal, space }, runner) {
  const call = (args, timeoutMs = CORE_COMMAND_TIMEOUT_MS) => {
    const argv = args[0] === "run" ? ["run", "--json", ...args.slice(1)] : [...args, "--json"];
    return runner("hc", argv, { cwd: wikiRoot, timeoutMs, env });
  };
  const query = (args, timeoutMs) => {
    const result = call(args, timeoutMs);
    return result.status === 0 ? parseCommandJson(result) : null;
  };
  const status = query(["server", "status"]);
  const id = status?.core?.id;
  if (!coreVersionSupported(status?.version) || !/^[0-9a-f]{32}$/i.test(id ?? "")) return null;
  const connected = () => {
    const observed = query(["server", "status"]);
    return observed?.core?.id === id && observed.version === status.version;
  };
  const callerId = env.HC_TERMINAL_ID || currentTerminal;
  const caller = CORE_SELECTOR.test(callerId ?? "") ? query(["get", callerId]) : null;
  const labels = coreLabels(caller);
  const callerKnown = Boolean(caller?.state === "live" && CORE_ADDRESS.test(caller.address) &&
    (caller.address === callerId || caller.name === callerId) &&
    (!currentTerminal || [caller.address, caller.name].includes(currentTerminal)) && labels &&
    (!Object.hasOwn(labels, "herdr.space") || validCoreLabel(labels["herdr.space"])) &&
    (!Object.hasOwn(labels, "ovis.workspace") || validCoreLabel(labels["ovis.workspace"])));
  if (callerId && !callerKnown && space === undefined) {
    return { error: "Cannot verify the Core caller terminal or its space. No successor was launched." };
  }
  const callerSpace = callerKnown ? labels["herdr.space"] : undefined;
  const targetSpace = space ?? callerSpace;
  const labelArgs = targetSpace === undefined ? [] : ["--label", "herdr.space=" + targetSpace];
  if (targetSpace !== undefined && targetSpace === callerSpace && labels["ovis.workspace"] !== undefined) {
    labelArgs.push("--label", "ovis.workspace=" + labels["ovis.workspace"]);
  }
  return { call, query, connected, caller: callerKnown ? caller.address : null, canClean: !callerId || callerKnown,
    space: targetSpace, labelArgs };
}

function coreExecutable(value) {
  return typeof value === "string" ? path.win32.basename(value).toLowerCase().replace(/\.exe$/, "") : "";
}

function coreAgent(value) {
  const executable = coreExecutable(value);
  const aliases = { "claude-code": "claude", "grok-build": "grok", antigravity: "agy" };
  const agent = Object.hasOwn(aliases, executable) ? aliases[executable] : executable;
  return VERIFIED_YOLO_SUPERVISOR_AGENTS.includes(agent) ? agent : null;
}

function resolvedCoreAgent(terminal, expected = null) {
  const foreground = coreExecutable(terminal.foreground?.name);
  const argv0 = terminal.argv?.[0];
  if (CORE_SHELLS.has(foreground) || CORE_SHELLS.has(coreExecutable(argv0))) return null;
  if (CORE_SETTLED.has(terminal.state)) return coreAgent(argv0);
  if (terminal.state !== "live") return null;
  const app = terminal.status?.app;
  const statusAgent = coreAgent(app);
  const foregroundAgent = coreAgent(foreground);
  if (app != null && (!statusAgent || foregroundAgent && foregroundAgent !== statusAgent)) return null;
  const agent = statusAgent ?? foregroundAgent ?? (/^(?:node|python3?)$/.test(foreground) ? coreAgent(argv0) : null);
  return expected === null || expected === agent ? agent : null;
}

function coreTerminal(terminal, address, wikiRoot) {
  return terminal?.address === address && CORE_ADDRESS.test(address) && typeof terminal.cwd === "string" && path.isAbsolute(terminal.cwd) &&
    sameNativePath(terminal.cwd, wikiRoot) && Number.isSafeInteger(terminal.created_ms) && terminal.created_ms > 0 &&
    Number.isSafeInteger(terminal.pid) && terminal.pid > 0 && coreLabels(terminal) &&
    (terminal.foreground?.cwd == null || sameNativePath(terminal.foreground.cwd, wikiRoot));
}

function sameCoreTerminal(left, right) {
  return left.created_ms === right.created_ms && left.pid === right.pid && left.name === right.name;
}

export function closeCorePredecessors(core, wikiRoot, newHandle) {
  if (!core.canClean || !core.connected()) return [];
  const listed = core.query(["ls", "--all"])?.terminals;
  if (!Array.isArray(listed)) return [];
  const closed = [];
  const inspect = (address) => {
    const terminal = core.query(["get", address]);
    if (!coreTerminal(terminal, address, wikiRoot) || terminal.labels["herdr.space"] !== core.space) return null;
    const { role, "rotation.attempt": attempt } = terminal.labels;
    if (role !== undefined && role !== "supervisor") return null;
    const tagged = role === "supervisor" && /^[0-9a-f-]{36}$/.test(attempt ?? "");
    const taggedWithoutArgv = tagged && CORE_SETTLED.has(terminal.state) && terminal.argv == null &&
      !CORE_SHELLS.has(coreExecutable(terminal.foreground?.name));
    if (!(tagged || /(?:^|[-_])supervisor(?:$|[-_])/i.test(terminal.name ?? "")) ||
        (!resolvedCoreAgent(terminal) && !taggedWithoutArgv)) return null;
    return terminal;
  };
  for (const address of new Set(listed.map((terminal) => terminal?.address))) {
    if (!CORE_ADDRESS.test(address ?? "") || address === core.caller || address === newHandle) continue;
    const terminal = inspect(address);
    if (!terminal) continue;
    if (!CORE_SETTLED.has(terminal.state)) {
      // An idle status alone does not release wave custody.
      if (terminal.state !== "live" || !["retired", "exited"].includes(terminal.status?.state ?? terminal.status)) continue;
      if (core.call(["kill", address]).status !== 0) continue;
    }
    const settled = inspect(address);
    if (settled && sameCoreTerminal(settled, terminal) && CORE_SETTLED.has(settled.state) &&
        core.call(["rm", address]).status === 0) {
      closed.push(address);
    }
  }
  return closed;
}

export function coreLaunchConflict(core, name) {
  const existing = core.call(["get", name]);
  const observed = parseCommandJson(existing);
  if (existing.status === 3 && (observed?.error?.kind ?? observed?.kind) === "not_found") return null;
  const newHandle = existing.status === 0 && CORE_ADDRESS.test(observed?.address ?? "") ? observed.address : null;
  return { ...rotationFailure("Reconcile the existing or unverified Core rotation attempt before retrying."),
    adapter: "herdr-core", newHandle, attemptedName: name, closedStaleHandles: [] };
}

export function openCoreSuccessor(core, config) {
  const { agent, launch, pointer, wikiRoot, name, launchArgs, verifyTimeoutMs, verifyIntervalMs, now, sleep, mayProceed } = config;
  let newHandle = null;
  const failed = (reason) => ({ ...rotationFailure(reason), adapter: "herdr-core", newHandle,
    attemptedName: name, closedStaleHandles: [] });
  if (!core.connected()) return failed("The verified Core attachment changed before launch.");
  const conflict = coreLaunchConflict(core, name);
  if (conflict) return conflict;
  if (!mayProceed()) return failed("Rotation paused or expired before launch.");
  const attempt = randomUUID();
  const started = core.call([...launchArgs, "--label", "rotation.attempt=" + attempt, "--", ...launch.args]);
  const receipt = parseCommandJson(started);
  const address = typeof receipt === "string" ? receipt : receipt?.address ?? receipt?.terminal?.address;
  if (CORE_ADDRESS.test(address ?? "") && address !== core.caller) newHandle = address;
  const verifyDeadline = now() + verifyTimeoutMs;
  let binding;
  let pointerPending = launch.deliverPointerViaPane;
  while (mayProceed() && now() < verifyDeadline) {
    if (receipt?.first_message?.sent === false) break;
    const timeoutMs = Math.max(1, Math.min(CORE_COMMAND_TIMEOUT_MS, Math.ceil(verifyDeadline - now())));
    const observed = core.query(["get", newHandle ?? name], timeoutMs);
    if (coreTerminal(observed, observed?.address, wikiRoot) && observed.name === name &&
        observed.labels["rotation.attempt"] === attempt && observed.address !== core.caller) {
      newHandle ??= observed.address;
      binding ??= observed;
      if (observed.address !== newHandle || !sameCoreTerminal(binding, observed) ||
          observed.state !== "live" || observed.labels["herdr.space"] !== core.space ||
          observed.first_message?.sent === false) break;
      if (started.status !== 0) break;
      if (now() < verifyDeadline && resolvedCoreAgent(observed, coreAgent(agent))) {
        const status = observed.status?.state ?? observed.status;
        if (pointerPending && status === "idle") {
          if (core.call(["send", newHandle, pointer, "--if", "idle"], timeoutMs).status !== 0) break;
          pointerPending = false;
        } else if (!pointerPending && (status === "working" || status == null &&
            CORE_ACTIVE_LINE.test(core.query(["read", newHandle, "--lines", "0"], timeoutMs)?.text ?? "")) &&
            now() <= verifyDeadline && mayProceed() && core.connected()) {
          return { ok: true, newHandle };
        }
      }
    } else if (binding || started.status !== 0) break;
    const remaining = verifyDeadline - now();
    if (remaining <= 0) break;
    sleep(Math.min(verifyIntervalMs, remaining));
  }
  return failed(`Core did not prove the successor's active turn within ${verifyTimeoutMs} ms. Keep the predecessor and reconcile this attempt before retrying.`);
}

export function closeStaleSupervisorPanes({ adapter, wikiRoot, newHandle, currentTerminal = null, runner }) {
  const isStale = (pane) => ["idle", "retired", "exited"].includes(pane.status ?? pane.state);
  const closedStaleHandles = [];
  const targetWiki = normalizeFsPath(wikiRoot);
  if (adapter === "orca") {
    const listRes = runner("orca", ["terminal", "list", "--json"], { cwd: wikiRoot });
    if (listRes.status !== 0) return closedStaleHandles;
    let terminals = [];
    try {
      const parsed = JSON.parse(String(listRes.stdout ?? ""));
      terminals = parsed?.result?.terminals ?? [];
    } catch {
      return closedStaleHandles;
    }
    for (const term of terminals) {
      const handle = term?.handle;
      if (!handle || handle === newHandle || (currentTerminal && handle === currentTerminal)) continue;
      if (!term.worktreePath || normalizeFsPath(term.worktreePath) !== targetWiki) continue;
      const isSupervisorPane = /\bsupervisor\b/i.test(String(term.title ?? "")) && isStale(term);
      if (!isSupervisorPane) continue;
      const closeRes = runner("orca", ["terminal", "close", "--terminal", handle, "--json"], { cwd: wikiRoot });
      if (closeRes.status === 0) closedStaleHandles.push(handle);
    }
  } else if (adapter === "herdr") {
    const listRes = runner("herdr", ["pane", "list", "--json"], { cwd: wikiRoot });
    if (listRes.status !== 0) return closedStaleHandles;
    let panes = [];
    try {
      const parsed = JSON.parse(String(listRes.stdout ?? ""));
      panes = Array.isArray(parsed) ? parsed : (parsed?.panes ?? parsed?.terminals ?? []);
    } catch {
      return closedStaleHandles;
    }
    for (const pane of panes) {
      const handle = pane?.id ?? pane?.pane_id ?? pane?.address;
      if (!handle || handle === newHandle || (currentTerminal && handle === currentTerminal)) continue;
      const cwd = pane?.cwd ?? pane?.path ?? "";
      if (!cwd || normalizeFsPath(cwd) !== targetWiki) continue;
      const isSupervisorPane = /\bsupervisor\b/i.test(String(pane?.title ?? pane?.label ?? "")) && isStale(pane);
      if (!isSupervisorPane) continue;
      const closeRes = runner("herdr", ["pane", "close", handle], { cwd: wikiRoot });
      if (closeRes.status === 0) closedStaleHandles.push(handle);
    }
  }
  return closedStaleHandles;
}

export function orcaScreenText(stdout) {
  try {
    const result = JSON.parse(stdout)?.result;
    const tail = result?.terminal?.tail;
    return Array.isArray(tail)
      ? tail.join("\n")
      : String(result?.text ?? result?.screen ?? result?.content ?? stdout);
  } catch {
    return stdout;
  }
}
