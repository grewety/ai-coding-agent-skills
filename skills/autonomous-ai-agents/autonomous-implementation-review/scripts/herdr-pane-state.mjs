import { accessSync, constants, statSync } from "node:fs";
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
const qualifiedCoreVersion = "0.1.23";
const coreBindingFields = ["coreId", "coreVersion", "createdMs", "pid", "directoryId"];
const standaloneBindingFields = ["terminalId", "worktree", "worktreeId"];
const directoryFileId = directory => {
  const info = statSync(directory, { bigint: true });
  if (!info.isDirectory() || info.ino === 0n) throw new Error("Unverified directory identity");
  return `${info.dev}:${info.ino}`;
};

export function verifyExclusiveCoreTerminal(binding, status, row, directory, state = "live") {
  if (status?.core?.id !== binding.coreId || status.version !== binding.coreVersion ||
      status.pid !== binding.serverPid || status.holder?.instance !== binding.holder) {
    throw new Error("Original Core session identity changed");
  }
  if (row?.address !== binding.address || row.created_ms !== binding.createdMs || row.pid !== binding.pid ||
      row.name !== binding.name || row.labels?.["openspec-attempt"] !== binding.owner ||
      row.identity !== binding.terminalIdentity ||
      row.state !== state || row.keep !== false || row.parent !== null || !qualifiedWindowsPath(row.cwd)) {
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
  const identity = options.directoryIdentity ?? directoryFileId;
  if (!/^t[0-9a-z]+$/i.test(options.pane) || !qualifiedWindowsPath(options.workspace) ||
      typeof options.coreId !== "string" || !/^[0-9a-f]{32}$/i.test(options.coreId) ||
      typeof coreVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(coreVersion) ||
      typeof directoryId !== "string" || !/^\d+:[1-9]\d*$/.test(directoryId) ||
      !Number.isSafeInteger(createdMs) || createdMs <= 0 || !Number.isSafeInteger(pid) || pid <= 0) {
    throw new Error("Core inspection requires its qualified version and retained runtime, terminal and worktree binding");
  }
  if (coreVersion !== qualifiedCoreVersion ||
      call(["--version"]).trim() !== `hc ${coreVersion}`) throw new Error("Core client version is unqualified");
  const get = () => {
    const status = JSON.parse(call(["server", "status"]));
    if (status.core?.id !== options.coreId || status.version !== coreVersion) {
      throw new Error("Core runtime identity or qualified server version is unverified");
    }
    const row = JSON.parse(call(["get", options.pane, "--json"]));
    if (row.address !== options.pane || row.state !== "live" || typeof row.cwd !== "string" ||
        !qualifiedWindowsPath(row.cwd) || row.created_ms !== createdMs || row.pid !== pid ||
        identity(row.cwd) !== directoryId || identity(options.workspace) !== directoryId) {
      throw new Error("Core terminal identity or worktree is unverified");
    }
    return `${status.core.id}:${row.address}:${row.created_ms}:${row.pid}`;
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
  if (!["core", "standalone"].includes(adapter) || (adapter === "core" && platform !== "win32")) {
    throw new Error("Select an explicitly supported Herdr adapter for this host");
  }
  const foreignFields = adapter === "core" ? standaloneBindingFields : coreBindingFields;
  if (foreignFields.some(key => options[key] !== undefined)) throw new Error("Binding options must match the selected Herdr runtime");
  const bin = platform === "win32"
    ? resolveWindowsHerdr(adapter, options.env ?? process.env, options.executable)
    : "herdr";
  const call = args => {
    try { return run(bin, args, timeoutMs); }
    catch (error) {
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

const streamLimits = Object.freeze({ stdoutLimit: 4 * 1024 * 1024, stderrLimit: 1024 * 1024 });
