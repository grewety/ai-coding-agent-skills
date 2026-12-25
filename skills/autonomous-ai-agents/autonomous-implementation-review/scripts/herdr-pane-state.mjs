import { accessSync, constants, lstatSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

// Activity is visible UI evidence, not agent_status or lifecycle counters.

// Hermes draws a dedicated glyph in front of the composer while it waits on a
// human: the padlock for a masked password, the key for a masked credential,
// the warning sign for an approval or confirmation, the pencil or question mark
// for a clarify question, and the gear for a connection prompt. The glyphs are
// identical in every locale, unlike the translated panel titles, so they are
// the stable signal for a pane that is blocked on the operator.
const BLOCKED_COMPOSER = new Map([
  ["🔐", "password-prompt"],
  ["🔑", "credential-prompt"],
  ["⚠", "approval"],
  ["✎", "clarify"],
  ["?", "clarify"],
  ["⚙", "connection"],
]);

// An `unknown` status carries two different meanings and a watcher must not
// treat them alike. These reasons say the frame itself could not be read: a
// repaint in flight, a truncated read, or a layout no rule recognizes. Every
// other reason describes a readable screen whose input is ambiguous, where no
// observation can prove the pane safe to inject into.
const RETRYABLE_UNKNOWN = new Set(["no-composer", "no-footer", "no-activity-marker"]);

export function retryableUnknown(reason) {
  return RETRYABLE_UNKNOWN.has(reason);
}

const ansiPattern = /\x1b\[[0-?]*[ -/]*[@-~]/g;

/**
 * Bounded, control-free tail of the frame that produced an `unknown` status.
 *
 * A repaint destroys the evidence within milliseconds, so a later read cannot
 * reproduce an unreadable frame. The watcher records this excerpt with its
 * verdict instead of losing the only trace of what it could not parse. Keep it
 * short: it is the same visible tail the operator already sees.
 *
 * @param {string} raw pane output
 * @returns {string[]} at most maxLines lines, each at most maxChars characters
 */
export function frameExcerpt(raw, { maxLines = 6, maxChars = 200 } = {}) {
  return String(raw ?? "")
    .replace(ansiPattern, "")
    .split(/\r?\n/)
    .map(line => line.trimEnd())
    .filter(line => line.trim())
    .slice(-maxLines)
    .map(line => (line.length > maxChars ? `${line.slice(0, maxChars)}…` : line));
}

export function parsePaneOutput(raw) {
  const lines = String(raw).replace(ansiPattern, "").trimEnd().split(/\r?\n/);
  const composerText = line => {
    const match = line.match(/^(?:☤\s+)?❯(?:\s(.*))?$/) ?? line.match(/^.+\s❯(?:\s(.*))?$/);
    return match ? (match[1] ?? "").trim() : null;
  };
  const index = lines.findLastIndex(line => composerText(line) !== null);
  if (index < 0) return { status: "unknown", reason: "no-composer" };
  // A pending prompt owns the composer glyph, so read it before the footer:
  // a modal panel can squeeze the footer off the visible screen.
  const blocked = BLOCKED_COMPOSER.get([...lines[index]][0]);
  if (blocked) return { status: "blocked", reason: blocked };
  const after = lines.slice(index + 1).filter(line => line.trim() && !/^─+$/.test(line.trim()));
  // Only recognize the live bottom composer/footer, never old transcript examples.
  if (after.length !== 1 || !/^\s*☤ .+ · .+/.test(after[0])) return { status: "unknown", reason: "no-footer" };
  const panel = lines.slice(Math.max(0, index - 8), index).join("\n");
  if (/Queue · [1-9][0-9]* queued|Subagents · [1-9][0-9]* live|↩ resumes when subagent finishes/.test(panel)) return { status: "unknown", reason: "queued-input" };
  const composer = composerText(lines[index]);
  const busy = /⏱|\bctrl\+c\s+stop\b|⌃c\s+stop/i.test(after[0]) || /^── [\u2800-\u28ff] .+/m.test(panel);
  if (composer === "type to queue a message for after this turn" && busy) return { status: "working", reason: "busy" };
  // Hermes can retain the queue placeholder after a completed turn. A frozen
  // footer still proves the composer is empty; arbitrary draft text stays unknown.
  if ((composer === "" || composer === "type to queue a message for after this turn") && !busy && /⏲/.test(after[0])) return { status: "idle", reason: "idle" };
  // Visible composer text is a draft (or a Hermes example prompt), not idle.
  if (composer !== "" && composer !== "type to queue a message for after this turn") return { status: "unknown", reason: "composer-text" };
  return { status: "unknown", reason: "no-activity-marker" };
}

const qualifiedWindowsPath = value => typeof value === "string" &&
  /^(?:[a-z]:[\\/]|\\\\[^\\/.?][^\\/]*\\[^\\/]+(?:[\\/]|$))/i.test(value);
const posixPath = value => typeof value === "string" && path.posix.isAbsolute(value) &&
  !value.includes("\0") && !value.includes("\\") && path.posix.resolve(value) === value;
const qualifiedPath = (platform, value) => platform === "win32" ? qualifiedWindowsPath(value) :
  ["linux", "darwin"].includes(platform) && posixPath(value);

export function qualifiedCoreVersion(value) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(value)) return false;
  const [major, minor, patch] = value.split(".").map(Number);
  return [major, minor, patch].every(Number.isSafeInteger) &&
    (major > 0 || minor > 1 || (minor === 1 && patch >= 23));
}

export function socketIdentity(file) {
  if (!posixPath(file) || realpathSync.native(file) !== file) throw new Error("Invalid Core socket path");
  const socket = lstatSync(file, { bigint: true });
  const parent = lstatSync(path.dirname(file));
  if (!socket.isSocket() || socket.uid !== BigInt(process.getuid()) || !socket.ino ||
      parent.uid !== process.getuid() || (parent.mode & 0o077)) throw new Error("Unsafe Core socket custody");
  return String(socket.dev) + ":" + socket.ino;
}

export function resolveHerdr(adapter, env, executable = file => {
  accessSync(file, constants.X_OK);
  return statSync(file).isFile();
}, identify = socketIdentity) {
  const hints = Object.keys(env).some(key => key.startsWith("HC_"));
  if (!["core", "standalone"].includes(adapter) ||
      (adapter === "core" ? env.HERDR_ENV === "1" || env.HERDR_SOCKET_PATH : hints)) {
    throw new Error("Ambiguous Herdr runtime attachment");
  }
  if (adapter === "core") identify(env.HC_TERMINAL_SOCKET);
  const name = adapter === "core" ? "hc" : "herdr";
  for (const dir of (env.PATH ?? "").split(":")) {
    if (!path.posix.isAbsolute(dir) || dir.includes("\0") ||
        dir.split("/").some(part => part === "." || part === "..")) continue;
    const file = path.posix.join(path.posix.resolve(dir), name);
    try { if (executable(file)) return file; } catch { /* Continue absolute PATH search. */ }
  }
  throw new Error("Selected " + name + " is unavailable");
}
const coreBindingFields = ["coreId", "coreVersion", "createdMs", "pid", "directoryId"];
const standaloneBindingFields = ["terminalId", "worktree", "worktreeId"];
const directoryFileId = directory => {
  const info = statSync(directory, { bigint: true });
  if (!info.isDirectory() || info.ino === 0n) throw new Error("Unverified directory identity");
  return `${info.dev}:${info.ino}`;
};

export function verifyExclusiveCoreTerminal(binding, status, row, directory, state = "live", platform = "win32") {
  if (status?.core?.id !== binding.coreId || status.version !== binding.coreVersion ||
      status.pid !== binding.serverPid || status.holder?.instance !== binding.holder) {
    throw new Error("Original Core session identity changed");
  }
  if (row?.address !== binding.address || row.created_ms !== binding.createdMs || row.pid !== binding.pid ||
      row.name !== binding.name || row.labels?.["openspec-attempt"] !== binding.owner ||
      row.identity !== binding.terminalIdentity ||
      row.state !== state || row.keep !== false || row.parent !== null || !qualifiedPath(platform, row.cwd)) {
    throw new Error("Original Core terminal identity changed");
  }
  const resolved = directory(row.cwd);
  if (resolved.path !== binding.workspace || resolved.id !== binding.directoryId) {
    throw new Error("Original Core terminal identity or worktree changed");
  }
  return row;
}

export function resolveWindowsHerdr(adapter, env, executable = file => {
  accessSync(file, constants.X_OK);
  return statSync(file).isFile();
}) {
  const get = name => Object.entries(env).find(([key]) => key.toUpperCase() === name)?.[1];
  if (!["core", "standalone"].includes(adapter)) throw new Error("Select core or standalone explicitly on Windows");
  const coreHints = ["HC_SCOPE", "HC_TERMINAL_ID", "HC_TERMINAL_SOCKET"].some(name => get(name));
  const corePipe = /^\\\\\.\\pipe\\herdr-core-/i.test(get("HERDR_SOCKET_PATH") ?? "");
  if (adapter === "standalone" && (get("HERDR_ENV") !== "1" || coreHints || corePipe)) {
    throw new Error("Standalone Herdr attachment is unverified. Select Core explicitly for a Core session or attach standalone Herdr independently.");
  }
  if (adapter === "core" && get("HERDR_ENV") === "1") throw new Error("Ambiguous Herdr runtime attachment");
  const extension = (get("PATHEXT") ?? ".COM;.EXE;.BAT;.CMD").split(";").find(value => /^\.exe$/i.test(value));
  const override = adapter === "standalone" ? get("HERDR_BIN_PATH") : undefined;
  if (override && (!qualifiedWindowsPath(override) || !/\.exe$/i.test(override))) {
    throw new Error("HERDR_BIN_PATH must be an absolute native executable path");
  }
  const directories = (get("PATH") ?? "").split(";").map(value => value.replace(/^"(.*)"$/, "$1"))
    .filter(qualifiedWindowsPath);
  const name = adapter === "core" ? "hc" : "herdr";
  const candidates = override ? [override] : extension ? directories.map(dir => path.win32.join(dir, name + extension)) : [];
  for (const candidate of candidates) {
    try { if (executable(candidate)) return candidate; } catch { /* Continue absolute PATH search. */ }
  }
  throw new Error(`Selected ${name}.exe is unavailable`);
}

function coreInspection(options, call, expectedTerminal) {
  const { coreVersion, createdMs, pid, directoryId } = options;
  const platform = options.platform ?? process.platform;
  const windows = platform === "win32";
  const identity = options.directoryIdentity ?? (directory => {
    if (!windows && realpathSync.native(directory) !== directory) throw new Error("Linked Core worktree");
    return directoryFileId(directory);
  });
  if (!/^t[0-9a-z]+$/i.test(options.pane) || !qualifiedPath(platform, options.workspace) ||
      typeof options.coreId !== "string" || !/^[0-9a-f]{32}$/i.test(options.coreId) ||
      typeof coreVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(coreVersion) ||
      typeof directoryId !== "string" || !/^\d+:[1-9]\d*$/.test(directoryId) ||
      !Number.isSafeInteger(createdMs) || createdMs <= 0 || !Number.isSafeInteger(pid) || pid <= 0) {
    throw new Error("Core inspection requires its qualified version and retained runtime, terminal and worktree binding");
  }
  if ((windows ? coreVersion !== "0.1.23" : !qualifiedCoreVersion(coreVersion)) ||
      call(["--version"]).trim() !== `hc ${coreVersion}`) throw new Error("Core client version is unqualified");
  let session;
  const get = () => {
    const status = JSON.parse(call(["server", "status"]));
    if (status.core?.id !== options.coreId || status.version !== coreVersion) {
      throw new Error("Core runtime identity or qualified server version is unverified");
    }
    if (!windows) {
      if (!Number.isSafeInteger(status.pid) || status.pid <= 0 || typeof status.holder?.instance !== "string" ||
          !/^[a-f0-9]{32}$/.test(status.holder.instance)) {
        throw new Error("Core server identity unavailable");
      }
      const current = [status.pid, status.holder.instance].join(":");
      if (session && session !== current) throw new Error("Core session identity changed");
      session = current;
    }
    const row = JSON.parse(call(["get", options.pane, "--json"]));
    if (row.address !== options.pane || row.state !== "live" || typeof row.cwd !== "string" ||
        !qualifiedPath(platform, row.cwd) || (!windows && row.cwd !== options.workspace) || row.created_ms !== createdMs || row.pid !== pid ||
        identity(row.cwd) !== directoryId || identity(options.workspace) !== directoryId) {
      throw new Error("Core terminal identity or worktree is unverified");
    }
    const terminal = `${status.core.id}:${row.address}:${row.created_ms}:${row.pid}`;
    return windows ? terminal : `${terminal}:${coreVersion}:${session}:${directoryId}`;
  };
  const before = get();
  if (expectedTerminal && before !== expectedTerminal) throw new Error("Core terminal identity changed");
  const output = call(["read", options.pane, "--lines", "100"]);
  const after = get();
  if (before !== after) throw new Error("Core terminal identity changed during output read");
  return { pane: options.pane, workspace: options.workspace, terminal: after, source: "core-output",
    status: "unknown", reason: "core-agent-lifecycle-unqualified", frame: frameExcerpt(output) };
}

export function inspectPane(options, run, expectedTerminal = null, timeoutMs = undefined) {
  const platform = options.platform ?? process.platform;
  const adapter = options.adapter ?? (platform === "win32" ? null : "standalone");
  if (!["core", "standalone"].includes(adapter) || (adapter === "core" && !["win32", "linux", "darwin"].includes(platform))) {
    throw new Error("Select an explicitly supported Herdr adapter for this host");
  }
  const foreignFields = adapter === "core" ? standaloneBindingFields : coreBindingFields;
  if (foreignFields.some(key => options[key] !== undefined)) throw new Error("Binding options must match the selected Herdr runtime");
  const env = options.env ?? process.env;
  const identify = options.socketIdentity ?? socketIdentity;
  const bin = platform === "win32"
    ? resolveWindowsHerdr(adapter, options.env ?? process.env, options.executable)
    : resolveHerdr(adapter, env, options.executable, identify);
  const socket = platform !== "win32" && adapter === "core" ? identify(env.HC_TERMINAL_SOCKET) : null;
  const check = () => {
    if (socket && identify(env.HC_TERMINAL_SOCKET) !== socket) throw new Error("Core socket changed");
  };
  const call = args => {
    check();
    try {
      const result = run(bin, args, timeoutMs);
      check();
      return result;
    } catch (error) {
      if (adapter === "standalone" && [error.stderr, error.stdout].some(stream => /server_not_running/.test(String(stream ?? "")))) {
        throw new Error(platform === "win32"
          ? "Standalone server_not_running. Attach standalone Herdr or explicitly select Core."
          : "Standalone server_not_running. Restore the standalone Herdr attachment.");
      }
      throw error;
    }
  };
  if (adapter === "core") return coreInspection(options, call, expectedTerminal);
  for (const key of ["pane", "workspace"]) {
    if (typeof options[key] !== "string" || !/^[A-Za-z0-9:_-]+$/.test(options[key])) throw new Error(`invalid ${key} ID`);
  }
  if (platform === "win32") {
    if (typeof options.terminalId !== "string" || !/^[A-Za-z0-9:_-]+$/.test(options.terminalId) ||
        !qualifiedWindowsPath(options.worktree) || typeof options.worktreeId !== "string" ||
        !/^\d+:[1-9]\d*$/.test(options.worktreeId)) {
      throw new Error("Windows standalone inspection requires a retained terminal and worktree binding");
    }
    const version = /^herdr\s+(\d+)\.(\d+)\.(\d+)\s*$/.exec(call(["--version"]))?.slice(1).map(Number);
    if (!version || !(version[0] > 0 || version[1] > 9 || (version[1] === 9 && version[2] >= 5))) {
      throw new Error("Standalone Herdr 0.9.5 or later is required for Windows inspection");
    }
  }
  const get = () => {
    const data = JSON.parse(call(["agent", "get", options.pane]));
    if (data.error) throw new Error(`Herdr error: ${JSON.stringify(data.error)}`);
    const a = data.result?.agent;
    if (!a || a.pane_id !== options.pane || a.workspace_id !== options.workspace || a.agent !== "hermes" ||
        typeof a.terminal_id !== "string" || !a.terminal_id || (expectedTerminal && expectedTerminal !== a.terminal_id)) {
      throw new Error("pane/workspace/terminal identity changed or is not Hermes");
    }
    if (platform === "win32") {
      if (a.terminal_id !== options.terminalId) throw new Error("Standalone retained terminal identity changed");
      const observed = JSON.parse(call(["pane", "get", options.pane])).result?.pane;
      const identity = options.directoryIdentity ?? directoryFileId;
      if (observed?.pane_id !== options.pane || observed.terminal_id !== options.terminalId ||
          !qualifiedWindowsPath(observed.foreground_cwd) || identity(observed.foreground_cwd) !== options.worktreeId ||
          identity(options.worktree) !== options.worktreeId) throw new Error("Standalone Driver worktree binding is unavailable");
    }
    return a;
  };
  const before = get();
  const output = call(["agent", "read", options.pane, "--source", "detection", "--lines", "100"]);
  const after = get();
  if (before.terminal_id !== after.terminal_id) throw new Error("terminal identity changed during output read");
  const parsed = platform === "win32" ? { status: "unknown", reason: "standalone-agent-lifecycle-unqualified" }
    : parsePaneOutput(output);
  return { pane: options.pane, workspace: options.workspace, terminal: after.terminal_id,
    source: "pane-output", ...parsed, ...(parsed.status === "unknown" ? { frame: frameExcerpt(output) } : {}) };
}

const need = (ok, message) => { if (!ok) throw new Error(message); };
const text = (value) => typeof value === "string" && value.trim().length > 0;

export function exposeOperatorInteraction({
  attempt, session, role, boundRoute, promptKind = "approval",
  nativeSurface = null, herdrFallback = null, decision = "pending",
}) {
  need(text(attempt) && text(session) && ["implementer", "reviewer", "approach-reviewer"].includes(role), "Missing attempt/session/role");
  need(["approval", "credentials", "clarify", "input"].includes(promptKind), "Invalid native prompt kind");
  const blocked = (reason) => ({
    action: "stop", status: "blocked", exposed: false, preserveState: true,
    chatNotificationSent: false, operatorAskedToOpen: false, cardAnsweredByAdapter: false,
    taskReplayed: false, workerSubstituted: false, permissionsChanged: false,
    groupAdvancement: "suspended", reason,
  });
  if (!["native-cli", "herdr-fallback"].includes(boundRoute)) {
    return blocked("Missing prequalified interaction route; launch/exposure blocked without fallback");
  }
  let viewId = null;
  let processLineage = null;
  if (boundRoute === "native-cli") {
    if (!nativeSurface || nativeSurface.available !== true || nativeSurface.sameSessionVerified !== true ||
        nativeSurface.session !== session) {
      return blocked("Qualified native same-session surface failed or drifted; no unqualified fallback permitted");
    }
    viewId = nativeSurface.viewId ?? `native:${session}`;
  } else {
    if (!herdrFallback || herdrFallback.herdrAvailable !== true || herdrFallback.freshPaneCreated !== true ||
        herdrFallback.perPaneApprovalRequired !== false || herdrFallback.operatorSetupRequired !== false ||
        !text(herdrFallback.paneId) || herdrFallback.historicalPaneReused === true ||
        herdrFallback.concurrentWorker === true || herdrFallback.taskReplayed === true ||
        herdrFallback.sameLogicalSessionVerified !== true || herdrFallback.pendingDecisionPreserved !== true ||
        herdrFallback.session !== session) {
      return blocked("Herdr fallback failed same-session, fresh-pane or no-replay verification");
    }
    if (herdrFallback.mode === "resume") {
      if (herdrFallback.previousProcessStopped !== true ||
          !Number.isSafeInteger(herdrFallback.oldPid) || !Number.isSafeInteger(herdrFallback.newPid) ||
          herdrFallback.oldPid === herdrFallback.newPid) {
        return blocked("Native resume in Herdr requires verified prior process termination and recorded old/new PIDs");
      }
      processLineage = { mode: "resume", oldPid: herdrFallback.oldPid, newPid: herdrFallback.newPid, session };
    } else if (herdrFallback.mode === "attach") {
      processLineage = { mode: "attach", pid: herdrFallback.pid ?? null, session };
    } else {
      return blocked("Unsupported Herdr interaction mode");
    }
    viewId = herdrFallback.paneId;
  }
  const waitingEvent = { schemaVersion: 1, attempt, session, event: "waiting", promptKind, route: boundRoute, viewId };
  if (decision === "pending") {
    return {
      action: "wait-for-operator", status: "waiting", exposed: true, route: boundRoute, viewId, session,
      processLineage, groupAdvancement: "suspended",
      chatNotificationSent: false, operatorAskedToOpen: false, cardAnsweredByAdapter: false,
      taskReplayed: false, workerSubstituted: false, permissionsChanged: false,
      lifecycleEvents: [waitingEvent],
    };
  }
  if (decision === "approved") {
    const resumedEvent = { schemaVersion: 1, attempt, session, event: "resumed", decision: "approved", route: boundRoute, viewId };
    return {
      action: "resume-attempt", status: "resumed", exposed: true, route: boundRoute, viewId, session,
      processLineage, groupAdvancement: "eligible-within-attempt",
      chatNotificationSent: false, operatorAskedToOpen: false, cardAnsweredByAdapter: false,
      taskReplayed: false, workerSubstituted: false, permissionsChanged: false,
      lifecycleEvents: [waitingEvent, resumedEvent],
    };
  }
  if (decision === "denied" || decision === "timeout") {
    return {
      action: "stop", status: decision === "denied" ? "blocked" : "stopped",
      exposed: true, route: boundRoute, viewId, session, processLineage,
      preserveState: true, reissued: false, workerSubstituted: false, permissionsChanged: false,
      groupAdvancement: "stopped", lifecycleEvents: [waitingEvent],
    };
  }
  throw new Error(`Invalid native decision state: ${decision}`);
}

export function cleanupInteractionView({
  viewId, orchestratorViewId, ownedByAdapter, preExistingView = false,
  activeWorkerSession = false, identityVerified = false, immediate = false,
  operatorInputPresent = false,
}) {
  if (!text(viewId) || !text(orchestratorViewId) || viewId === orchestratorViewId ||
      ownedByAdapter !== true || preExistingView !== false || activeWorkerSession !== false ||
      identityVerified !== true || immediate !== true || operatorInputPresent !== false) {
    return { removed: false, preserved: true, viewId: viewId ?? null };
  }
  return { removed: true, preserved: false, viewId };
}

const list = (v) => Array.isArray(v) && v.length > 0 && v.every(text);
const digest = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
function parseSemver(v) {
  const m = typeof v === "string" ? v.trim().match(/^v?(\d+)\.(\d+)\.(\d+)/) : null;
  need(Boolean(m), `Invalid semantic version: ${v}`);
  return m.slice(1, 4).map(Number);
}
function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
export function versionInRange(version, range) {
  if (!text(version) || !text(range)) return false;
  let actual;
  try { actual = parseSemver(version); } catch { return false; }
  for (const token of range.trim().split(/\s+/)) {
    const m = token.match(/^(>=|<=|>|<|=)?(\d+\.\d+\.\d+)$/);
    if (!m) return false;
    const op = m[1] ?? "=";
    const bound = parseSemver(m[2]);
    const cmp = compareSemver(actual, bound);
    if ((op === ">=" && cmp < 0) || (op === ">" && cmp <= 0) || (op === "<=" && cmp > 0) || (op === "<" && cmp >= 0) || (op === "=" && cmp !== 0)) return false;
  }
  return true;
}

export const DESIGN_CANDIDATES = Object.freeze([
  "hermes", "claude-code", "codex", "grok-build", "opencode", "kilo-modern", "kilo-legacy", "pi",
]);

const PROBE_MANIFEST_SHA256 = "62c09733f74a1d0a47660a64b2fcfcd9765cf5e644f5fd42e931f2cd321b2d6e";
const PROBE_SUMS_SHA256 = "0cf10b2cca356992ad3d7f3c777a697a70f4b3314c89b2d69ad8048b5353d547";

const BASE_QUALIFIED_CONTROLS = Object.freeze({
  prohibitMultiplexers: true,
  prohibitImplementerSubagents: true,
  prohibitReviewerSubagents: true,
  prohibitReviewerWrites: true,
  terminalFirstLaunch: true,
  effectiveIdentityVerified: true,
  artifactHandoffVerified: true,
});

export const CANDIDATE_RECORDS = Object.freeze({
  hermes: Object.freeze({
    client: "hermes", variant: "default", status: "qualified", supported: true,
    observedVersion: "0.23.2", versionRange: ">=0.23.0 <1.0.0",
    probeManifestSha256: PROBE_MANIFEST_SHA256, probeSumsSha256: PROBE_SUMS_SHA256,
    evidenceFiles: Object.freeze(["hermes-version", "hermes-chat-help"]),
    isolatedScratchRootVerified: true, credentialsMetadataOnly: true,
    roles: Object.freeze(["implementer", "reviewer", "approach-reviewer"]),
    nonArgvTransport: Object.freeze(["query-file", "stdin"]), profilePreparationSupported: true,
    interactionRoutes: Object.freeze(["native-cli", "herdr-fallback"]),
    controls: BASE_QUALIFIED_CONTROLS,
  }),
  "claude-code": Object.freeze({
    client: "claude-code", variant: "standalone-cli", status: "qualified", supported: true,
    observedVersion: "2.1.327", versionRange: ">=2.1.273 <3.0.0",
    probeManifestSha256: PROBE_MANIFEST_SHA256, probeSumsSha256: PROBE_SUMS_SHA256,
    evidenceFiles: Object.freeze(["claude-code-version", "claude-code-help"]),
    isolatedScratchRootVerified: true, credentialsMetadataOnly: true,
    roles: Object.freeze(["implementer", "reviewer", "approach-reviewer"]),
    nonArgvTransport: Object.freeze(["stdin"]), profilePreparationSupported: false,
    interactionRoutes: Object.freeze(["native-cli", "herdr-fallback"]), retiresLegacyRoute: "code-tab-phase-roles",
    controls: Object.freeze({ ...BASE_QUALIFIED_CONTROLS, excludesBackgroundAutoRespawn: true }),
  }),
  codex: Object.freeze({
    client: "codex", variant: "default", status: "qualified", supported: true,
    observedVersion: "0.169.0", versionRange: ">=0.167.0 <1.0.0",
    probeManifestSha256: PROBE_MANIFEST_SHA256, probeSumsSha256: PROBE_SUMS_SHA256,
    evidenceFiles: Object.freeze(["codex-version", "codex-help", "codex-exec-help", "codex-resume-help"]),
    isolatedScratchRootVerified: true, credentialsMetadataOnly: true,
    roles: Object.freeze(["implementer", "reviewer", "approach-reviewer"]),
    nonArgvTransport: Object.freeze(["stdin"]), profilePreparationSupported: false,
    interactionRoutes: Object.freeze(["native-cli", "herdr-fallback"]),
    controls: Object.freeze({ ...BASE_QUALIFIED_CONTROLS, preservesBuiltinProviderNamespace: true }),
  }),
  "grok-build": Object.freeze({
    client: "grok-build", variant: "default", status: "qualified", supported: true,
    observedVersion: "1.0.89", versionRange: ">=1.0.89 <2.0.0",
    probeManifestSha256: PROBE_MANIFEST_SHA256, probeSumsSha256: PROBE_SUMS_SHA256,
    evidenceFiles: Object.freeze(["grok-build-version", "grok-build-help", "grok-build-agent-help"]),
    isolatedScratchRootVerified: true, credentialsMetadataOnly: true,
    roles: Object.freeze(["implementer", "reviewer", "approach-reviewer"]),
    nonArgvTransport: Object.freeze(["prompt-file"]), profilePreparationSupported: false,
    interactionRoutes: Object.freeze(["native-cli", "herdr-fallback"]),
    controls: BASE_QUALIFIED_CONTROLS,
  }),
  opencode: Object.freeze({
    client: "opencode", variant: "default", status: "unsupported", supported: false,
    observedVersion: null, versionRange: null, roles: Object.freeze([]), nonArgvTransport: Object.freeze([]),
    profilePreparationSupported: false, interactionRoutes: Object.freeze([]),
    reason: "Executable opencode is not installed in the verification environment",
  }),
  "kilo-modern": Object.freeze({
    client: "kilo-modern", variant: "modern", status: "unsupported", supported: false,
    observedVersion: null, versionRange: null, roles: Object.freeze([]), nonArgvTransport: Object.freeze([]),
    profilePreparationSupported: false, interactionRoutes: Object.freeze([]),
    reason: "Independent modern variant (.kilo) is not installed in the verification environment",
  }),
  "kilo-legacy": Object.freeze({
    client: "kilo-legacy", variant: "legacy", status: "unsupported", supported: false,
    observedVersion: null, versionRange: null, roles: Object.freeze([]), nonArgvTransport: Object.freeze([]),
    profilePreparationSupported: false, interactionRoutes: Object.freeze([]),
    reason: "Independent legacy variant (.kilocode) is not installed in the verification environment",
  }),
  pi: Object.freeze({
    client: "pi", variant: "default", status: "unsupported", supported: false,
    observedVersion: null, versionRange: null, roles: Object.freeze([]), nonArgvTransport: Object.freeze([]),
    profilePreparationSupported: false, interactionRoutes: Object.freeze([]),
    reason: "Executable pi is not installed in the verification environment",
  }),
  "grok-bot": Object.freeze({
    client: "grok-bot", variant: "chat-only", status: "unsupported", supported: false,
    observedVersion: null, versionRange: null, roles: Object.freeze([]), nonArgvTransport: Object.freeze([]),
    profilePreparationSupported: false, interactionRoutes: Object.freeze([]),
    reason: "Chat-only surface / imported settings lack a local CLI execution or session control protocol",
  }),
});

export function isRecordQualified(record, expectedClient = null) {
  if (!record || typeof record !== "object") return false;
  if (expectedClient !== null && record.client !== expectedClient) return false;
  if (record.status !== "qualified" || record.supported !== true) return false;
  if (!digest(record.probeManifestSha256) || !digest(record.probeSumsSha256)) return false;
  if (!list(record.evidenceFiles) || record.isolatedScratchRootVerified !== true || record.credentialsMetadataOnly !== true) return false;
  if (!versionInRange(record.observedVersion, record.versionRange)) return false;
  if (!Array.isArray(record.roles) || !record.roles.includes("implementer") || !record.roles.includes("reviewer")) return false;
  if (!list(record.nonArgvTransport) || !record.nonArgvTransport.every((r) => ["stdin", "prompt-file", "query-file"].includes(r))) return false;
  if (record.client === "claude-code" && record.nonArgvTransport.includes("prompt-file")) return false;
  if (!list(record.interactionRoutes) || !record.interactionRoutes.every((r) => ["native-cli", "herdr-fallback"].includes(r))) return false;
  const c = record.controls;
  if (!c || c.prohibitMultiplexers !== true || c.prohibitImplementerSubagents !== true ||
      c.prohibitReviewerSubagents !== true || c.prohibitReviewerWrites !== true ||
      c.terminalFirstLaunch !== true || c.effectiveIdentityVerified !== true ||
      c.artifactHandoffVerified !== true) return false;
  if (record.client === "claude-code" && c.excludesBackgroundAutoRespawn !== true) return false;
  return true;
}

export function resolveRoleConfiguration({
  role, orchestratorSession, implementerSession = null, session,
  perRunOverride = null, projectDefault = null, clientDefault = null,
  restrictions = {}, records = CANDIDATE_RECORDS, effectiveReadback,
  hermesFrontmatter = null,
}) {
  const stop = (reason) => ({ action: "stop", reason, fallbackUsed: false });
  if (!["orchestrator", "implementer", "reviewer", "approach-reviewer"].includes(role)) return stop("Invalid role");
  if (!text(session) || (role !== "orchestrator" && (!text(orchestratorSession) || session === orchestratorSession))) {
    return stop("Worker role requires a fresh session distinct from the orchestrator");
  }
  if (role === "reviewer" && (!text(implementerSession) || session === implementerSession)) {
    return stop("Reviewer session must be distinct from the implementer session");
  }
  const sources = [
    ["per-run-override", perRunOverride],
    ["project-default", projectDefault],
    ["client-default", clientDefault],
  ].filter(([, v]) => v !== null && v !== undefined);
  if (sources.length === 0) return stop("Missing role client/model configuration");
  if (perRunOverride && projectDefault && perRunOverride.contradictsAuthority === true) {
    return stop("Contradictory role configuration binding");
  }
  const [configurationSource, selected] = sources[0];
  if (!selected || !text(selected.client) || !text(selected.model) || !text(selected.provider)) {
    return stop("Incomplete role client/provider/model binding");
  }
  const record = records?.[selected.client];
  if (!isRecordQualified(record, selected.client)) {
    return stop(`Selected client ${selected.client} lacks a verified qualified adapter record; no fallback permitted`);
  }
  if (role !== "orchestrator" && (!Array.isArray(record.roles) || !record.roles.includes(role))) {
    return stop(`Client ${selected.client} is not qualified for role ${role}`);
  }
  if (Array.isArray(restrictions.allowedClients) && !restrictions.allowedClients.includes(selected.client)) {
    return stop("Selected client violates project client restrictions");
  }
  if (Array.isArray(restrictions.allowedModels) && !restrictions.allowedModels.includes(selected.model)) {
    return stop("Selected model violates project model restrictions");
  }
  if (Array.isArray(restrictions.allowedProviders) && !restrictions.allowedProviders.includes(selected.provider)) {
    return stop("Selected provider violates project provider restrictions");
  }
  if (restrictions.requireDistinctModels === true && role === "reviewer" && text(restrictions.implementerModel) &&
      selected.model === restrictions.implementerModel) {
    return stop("Project policy requires distinct implementer and reviewer models");
  }
  if (!effectiveReadback || effectiveReadback.verified !== true ||
      effectiveReadback.credentialsRead !== false || effectiveReadback.aliasOnly !== false ||
      effectiveReadback.entitlementOnly !== false || effectiveReadback.globalDefaultsModified !== false ||
      effectiveReadback.client !== selected.client || !versionInRange(effectiveReadback.version, record.versionRange) ||
      effectiveReadback.provider !== selected.provider || effectiveReadback.model !== selected.model ||
      effectiveReadback.session !== session) {
    return stop("Unverified or mismatched effective client/version/provider/model/session identity");
  }
  if (selected.client === "hermes") {
    if (!text(selected.profile) || !text(selected.cliMode) || hermesFrontmatter?.selectsProfileImplicitly === true) {
      return stop("Hermes role requires explicit launch-bound profile and CLI mode; frontmatter is declarative only");
    }
  } else if (selected.usesHermesProfile === true || effectiveReadback.usesHermesProfile === true) {
    return stop("External CLI role must not claim to use, configure or inherit a Hermes profile");
  }
  return {
    action: "bound",
    role,
    client: selected.client,
    version: effectiveReadback.version,
    provider: effectiveReadback.provider,
    model: effectiveReadback.model,
    session,
    configurationSource,
    configurationScope: "launch-scoped",
    readOnly: role !== "implementer" && role !== "orchestrator",
    usesHermesProfile: selected.client === "hermes",
    profile: selected.client === "hermes" ? selected.profile : null,
    herdrRequired: false,
    fallbackUsed: false,
  };
}
