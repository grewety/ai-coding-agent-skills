#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";
import { assertUnlinkedPath, localGitEnv, projectNames, readText, safeVaultPath, sameNativePath, vaultRoot } from "./lib.mjs";
import { privateSafe, readBindings } from "./scaffold.mjs";

export const DEFAULT_THRESHOLD_PCT = 65;
export const DEFAULT_REQUIRED_PCT = 80;
export const DEFAULT_SOFT_BYTES = 1_500_000;
export const DEFAULT_HARD_BYTES = 2_500_000;
export const DEFAULT_SOFT_LINES = 250;
export const DEFAULT_HARD_LINES = 450;

const COMPACTION_RE = /<CONTEXT_SUMMARY>|"type"\s*:\s*"compaction"|"event"\s*:\s*"context_compaction"|"context_compacted"\s*:\s*true/i;

function detectCompaction(text) {
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj?.type === "compaction" || obj?.event === "context_compaction" || obj?.context_compacted === true) {
        return true;
      }
      if (typeof obj?.text === "string" && obj.text.includes("<CONTEXT_SUMMARY>")) return true;
      if ((obj?.role === "system" || obj?.role === "user") && typeof obj?.content === "string" && obj.content.includes("<CONTEXT_SUMMARY>")) {
        return true;
      }
    } catch {
      if (COMPACTION_RE.test(trimmed)) return true;
    }
  }
  return false;
}
const ACTIVE_TURN_RE = /\b(?:Working|Running|Thinking|steps)\b/i;
const DEFAULT_VERIFY_TIMEOUT_MS = 15_000;
const DEFAULT_VERIFY_INTERVAL_MS = 1_000;
const MAX_READ_STDERR_LENGTH = 240;
const MAX_BLOCKED_DETAIL_ITEMS = 5;
const MAX_BLOCKED_REASON_LENGTH = 1_024;
const READINESS_PER_PROJECT_MS = 4 * 15_000;
const WAVE_PLAN_OVERHEAD_MS = 15_000;
const CORE_COMMAND_TIMEOUT_MS = 5_000;
const CORE_ADDRESS = /^t[0-9a-z]+$/;
const CORE_SELECTOR = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
const CORE_ACTIVE_LINE = /^\s*[•◦✦✢✳✶✻✽…]?\s*(?:Working|Thinking|Running)(?:\s*\(|…|\.{3}|\s*$)/im;
const CORE_SETTLED = new Set(["finished", "exited", "failed", "killed"]);
const CORE_SHELLS = new Set(["bash", "zsh", "sh", "fish", "dash", "cmd", "pwsh", "powershell"]);
const sleepSignal = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
const FORBIDDEN_FLAGS = new Set(["--resume", "--continue", "/compact", "ConversationService/CreateConversation"]);
const SUPPORTED_ROTATION_MODES = Object.freeze(["sequential", "parallel"]);
export const VERIFIED_YOLO_SUPERVISOR_AGENTS = Object.freeze(["agy", "codex", "claude", "claude-code", "grok", "grok-build", "hermes"]);

const usage = `Usage:
  node scripts/session-rotation.mjs check [--transcript <path>] [--used-pct <n>] [--threshold-pct <n>] [--soft-bytes <n>] [--hard-bytes <n>] [--json]
  node scripts/session-rotation.mjs rotate [--project <name|all>] --wave <id> --records-root <dir> --deadline <iso> --waves-remaining <n> --max-wall-hours <n> --auto-promote <true|false> [--adapter orca|herdr|herdr-core] [--space <id>] [--hold <text> ...] [--pause-file <path>] [--agent agy|codex|claude|grok|hermes] [--profile <hermes-profile>] [--zero-touch <true|false>] [--close-old-panes <true|false>] [--current-terminal <handle>] [--layout split|tab] [--repo-root <dir>] [--wiki-root <dir>] [--verify-timeout-ms <ms>] [--dry-run] [--json]
`;

function normalizeOutput(value) {
  return String(value ?? "").trim();
}

function formatRunnerDiagnostic(prefix, { stderr, stdout }, { fallback = "", fallbackToStdout = true } = {}) {
  const detail = normalizeOutput(stderr) || (fallbackToStdout ? normalizeOutput(stdout) : "") || fallback;
  return detail ? `${prefix}: ${detail}` : prefix;
}

function rotationFailure(reason) {
  return { ok: false, safeToRetirePredecessor: false, reason };
}

function sanitizeBlockedDetail(value) {
  return String(value ?? "").replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, " ").trim();
}

function wavePlanDiagnostic(subcommand, result, timeoutMs) {
  if (result.error?.code === "ETIMEDOUT") return `${subcommand} timed out after ${timeoutMs} ms`;
  return formatRunnerDiagnostic(subcommand + " failed", result, { fallback: result.error?.code ?? "" });
}

function diagnoseEmptyRotationPlan(wikiScript, project, planOptions, runner) {
  const result = runner(process.execPath, [wikiScript, "wave-plan",
    ...(project === "all" ? [] : ["--project", project]), "--readiness-lint", "--json"], planOptions);
  if (result.status !== 0) {
    return wavePlanDiagnostic("wave-plan --readiness-lint", result, planOptions.timeoutMs);
  }
  let plan;
  try {
    plan = JSON.parse(String(result.stdout ?? ""));
  } catch {
    return "wave-plan --readiness-lint returned invalid JSON.";
  }
  if (!Array.isArray(plan?.excluded) || !Array.isArray(plan.readiness) || !Array.isArray(plan.recommendation?.briefs)) {
    return "wave-plan --readiness-lint returned an invalid payload.";
  }
  if (plan.recommendation.mode !== "empty" || plan.recommendation.briefs.length > 0) {
    return "wave-plan recommendation changed during rotation preflight. Retry rotation with a fresh plan.";
  }
  const { excluded, readiness } = plan;
  if (excluded.length === 0 && readiness.length === 0) return "wave-plan found an empty next/ lane.";

  const details = excluded.map((entry) => {
    const brief = entry?.brief;
    const label = [brief?.project, brief?.changeId ?? brief?.filename].map(sanitizeBlockedDetail).filter(Boolean).join("/");
    const blockers = Array.isArray(entry?.blockers)
      ? entry.blockers.map((blocker) => sanitizeBlockedDetail(blocker?.detail ?? blocker?.type)).filter(Boolean).join("; ") : "";
    return [label, blockers].filter(Boolean).join(": ");
  }).filter(Boolean);
  for (const finding of readiness) {
    const message = sanitizeBlockedDetail(finding?.message);
    if (message) details.push([sanitizeBlockedDetail(finding.project), message].filter(Boolean).join(": "));
  }
  const counts = [`${excluded.length} excluded`];
  if (readiness.length) counts.push(`${readiness.length} readiness finding(s)`);
  const summary = `wave-plan found a blocked next/ lane (${counts.join(", ")})`;
  if (details.length === 0) return `${summary}.`;

  const displayed = details.slice(0, MAX_BLOCKED_DETAIL_ITEMS);
  const omitted = details.length - displayed.length;
  const detail = displayed.join(" | ");
  const prefix = `${summary}: `;
  const suffix = omitted > 0 ? ` | +${omitted} more` : "";
  const detailLimit = MAX_BLOCKED_REASON_LENGTH - prefix.length - suffix.length;
  const boundedDetail = detail.length > detailLimit
    ? `${detail.slice(0, detailLimit - 1).toWellFormed().trimEnd()}…` : detail;
  return `${prefix}${boundedDetail}${suffix}`;
}

export function resolveExecutable(command, { platform = process.platform, env = process.env } = {}) {
  if (platform !== "win32" || path.isAbsolute(command) || /[\\/]/.test(command)) return command;
  const isFile = (file) => {
    try { return Boolean(file && path.isAbsolute(file) && statSync(file).isFile()); }
    catch { return false; }
  };
  if (command === "orca") {
    const override = env.ORCA_CLI_COMMAND;
    if (isFile(override)) return override;
  }
  for (const entry of (env.PATH ?? env.Path ?? "").split(";")) {
    const directory = entry.trim().replace(/^"(.+)"$/, "$1");
    if (!path.isAbsolute(directory)) continue;
    const candidate = path.join(directory, command + ".exe");
    if (isFile(candidate)) return candidate;
  }
  const fallback = command === "orca" ? "orca/resources/bin/orca.exe" : null;
  if (fallback && env.LOCALAPPDATA) {
    const candidate = path.join(env.LOCALAPPDATA, "Programs", fallback);
    if (isFile(candidate)) return candidate;
  }
  throw new Error("Cannot locate Windows executable for " + command);
}

function defaultRunner(command, args, options = {}) {
  const env = options.env ?? process.env;
  let executable;
  try {
    executable = resolveExecutable(command, { env });
  } catch (error) {
    return { status: 1, stdout: "", stderr: error.message, error };
  }
  const res = spawnSync(executable, args, {
    encoding: "utf8",
    shell: false,
    windowsHide: true,
    timeout: options.timeoutMs ?? 30_000,
    cwd: options.cwd,
    env,
  });
  return {
    status: res.status ?? (res.error ? 1 : 0),
    stdout: String(res.stdout ?? ""),
    stderr: String(res.stderr || res.error?.code || ""),
    error: res.error ?? null,
  };
}

export function checkSessionSize(options = {}) {
  const thresholdPct = Number(options.thresholdPct ?? DEFAULT_THRESHOLD_PCT);
  const requiredPct = Number(options.requiredPct ?? DEFAULT_REQUIRED_PCT);
  const softBytes = Number(options.softBytes ?? DEFAULT_SOFT_BYTES);
  const hardBytes = Number(options.hardBytes ?? DEFAULT_HARD_BYTES);
  const softLines = Number(options.softLines ?? DEFAULT_SOFT_LINES);
  const hardLines = Number(options.hardLines ?? DEFAULT_HARD_LINES);

  if (!Number.isFinite(thresholdPct) || thresholdPct <= 0 || thresholdPct > 100) {
    throw new Error("Expected --threshold-pct to be a number between 1 and 100.");
  }

  if (![requiredPct, softBytes, hardBytes, softLines, hardLines].every((n) => Number.isFinite(n) && n > 0) ||
      requiredPct > 100 || softBytes > hardBytes || softLines > hardLines) throw new Error("Invalid session thresholds");
  let usedPct = null;
  if (options.usedPct !== undefined && options.usedPct !== null && options.usedPct !== "") {
    const parsed = Number(options.usedPct);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      throw new Error("Expected --used-pct to be a number between 0 and 100.");
    }
    usedPct = parsed;
  }

  let transcriptPresent = false;
  let measuredBytes = 0;
  let measuredLines = 0;
  let compacted = false;

  if (options.transcript) {
    const resolved = path.resolve(options.transcript);
    if (existsSync(resolved)) {
      transcriptPresent = true;
      assertUnlinkedPath(resolved);
      const bytes = readBytes(resolved, 128 * 1024 * 1024);
      measuredBytes = bytes.length;
      const text = bytes.toString("utf8");
      measuredLines = text.length === 0 ? 0 : text.split(/\r?\n/).filter(Boolean).length;
      compacted = detectCompaction(text);
    }
  }

  const reasons = [];
  let status = "ok";

  if (compacted) {
    status = "rotate_required";
    reasons.push("Context compaction detected in session transcript.");
  }
  if (usedPct !== null) {
    if (usedPct >= requiredPct) {
      status = "rotate_required";
      reasons.push(`Context utilization ${usedPct}% >= hard ceiling ${requiredPct}%.`);
    } else if (usedPct >= thresholdPct) {
      if (status !== "rotate_required") status = "rotate_recommended";
      reasons.push(`Context utilization ${usedPct}% >= rotation threshold ${thresholdPct}%.`);
    }
  }
  if (transcriptPresent) {
    if (measuredBytes >= hardBytes) {
      status = "rotate_required";
      reasons.push(`Transcript size ${measuredBytes} B >= hard ceiling ${hardBytes} B.`);
    } else if (measuredBytes >= softBytes) {
      if (status !== "rotate_required") status = "rotate_recommended";
      reasons.push(`Transcript size ${measuredBytes} B >= soft threshold ${softBytes} B.`);
    }
    if (measuredLines >= hardLines) {
      status = "rotate_required";
      reasons.push(`Transcript lines ${measuredLines} >= hard ceiling ${hardLines}.`);
    } else if (measuredLines >= softLines) {
      if (status !== "rotate_required") status = "rotate_recommended";
      reasons.push(`Transcript lines ${measuredLines} >= soft threshold ${softLines}.`);
    }
  }

  return {
    status,
    shouldRotate: status !== "ok",
    reason: reasons.length > 0 ? reasons.join(" ") : "Session size within healthy bounds.",
    thresholdPct,
    usedPct,
    compacted,
    measuredBytes,
    measuredLines,
    transcriptPresent,
  };
}

export function buildAgentLaunchCommand({ agent = "agy", zeroTouch = true, pointer, wikiRoot, profile, core = false }) {
  if (!pointer || typeof pointer !== "string" || !pointer.trim()) {
    throw new Error("A non-empty rotation pointer is required.");
  }
  if (pointer.length > 500) {
    throw new Error(`Rotation pointer exceeds 500 characters (${pointer.length}).`);
  }
  if (/[\r\n]/.test(pointer)) {
    throw new Error("Rotation pointer must be a single line.");
  }
  if ([pointer, profile, wikiRoot].some((value) => /[\x00-\x1f\x7f'‘’]/.test(value ?? ""))) {
    throw new Error("Unsafe rotation command argument");
  }
  const safeQuote = (value) => `'${value}'`;
  let args;
  let deliverPointerViaPane = false;
  if (agent === "agy") {
    args = zeroTouch
      ? ["agy", "--dangerously-skip-permissions", "-i", pointer]
      : ["agy", "-i", pointer];
  } else if (agent === "codex") {
    args = zeroTouch
      ? ["codex", "--dangerously-bypass-approvals-and-sandbox", "-C", wikiRoot, "--", pointer]
      : ["codex", "--approve-for-me", "-C", wikiRoot, "--", pointer];
    if (core) args.splice(1, 0, "--no-daemon", "-c", "tui.notifications=false");
  } else if (agent === "claude" || agent === "claude-code") {
    args = zeroTouch
      ? ["claude", "--dangerously-skip-permissions", pointer]
      : ["claude", pointer];
  } else if (agent === "grok" || agent === "grok-build") {
    args = zeroTouch
      ? ["grok", "--always-approve", "--cwd", wikiRoot, pointer]
      : ["grok", "--cwd", wikiRoot, pointer];
  } else if (agent === "hermes") {
    if (typeof profile !== "string" || !/^[a-z0-9][a-z0-9_.-]*$/i.test(profile)) {
      throw new Error('Hermes rotation requires an explicit --profile <name> (fail-closed).');
    }
    args = zeroTouch
      ? ["hermes", "-p", profile.trim(), "chat", "--in", wikiRoot, "--yolo", "--accept-hooks"]
      : ["hermes", "-p", profile.trim(), "chat", "--in", wikiRoot];
    deliverPointerViaPane = true;
  } else {
    throw new Error(
      `No live-verified rotation/YOLO launch specification is registered for agent "${agent}" (fail-closed). Verified agents: agy, codex, claude, grok, hermes.`,
    );
  }
  for (const token of args) {
    if (FORBIDDEN_FLAGS.has(token)) {
      throw new Error(`Forbidden rotation token "${token}" detected.`);
    }
  }
  const commandString = args.map((token, idx) => (idx === 0 || /^[A-Za-z0-9_.:/-]+$/.test(token) ? token : safeQuote(token))).join(" ");
  return { agent, zeroTouch, args, commandString, deliverPointerViaPane };
}

function checkCleanGitRepo(dir, label, runner, { checkWorktrees = false } = {}) {
  const env = localGitEnv();
  const st = runner("git", ["-C", dir, "--no-optional-locks", "status", "--porcelain"], { env });
  if (st.status !== 0) {
    return formatRunnerDiagnostic(`Failed to inspect ${label} Git status`, st, { fallback: "unknown error", fallbackToStdout: false });
  }
  if (normalizeOutput(st.stdout) !== "") {
    return `${label} checkout is dirty; commit or clean before rotating.`;
  }
  if (checkWorktrees) {
    const wt = runner("git", ["-C", dir, "worktree", "list", "--porcelain"], { env });
    if (wt.status !== 0) {
      return formatRunnerDiagnostic(`Failed to inspect ${label} worktrees`, wt, { fallback: "unknown error", fallbackToStdout: false });
    }
    const count = String(wt.stdout ?? "").split(/\r?\n/).filter((line) => line.startsWith("worktree ")).length;
    if (count > 1) {
      return `${label} still has ${count - 1} linked worktree(s); retire them before rotating.`;
    }
  }
}

function checkBoundProductRepos(wikiRoot, runner) {
  const localFile = safeVaultPath(wikiRoot, "_meta/local.md");
  if (!existsSync(localFile)) return;
  privateSafe(wikiRoot);
  for (const binding of readBindings(readText(localFile))) {
    if (binding.project_key === "wiki") continue;
    const failure = checkCleanGitRepo(binding.repository_root, binding.project_key, runner, { checkWorktrees: true });
    if (failure) return failure;
  }
}

function normalizeFsPath(p) {
  const normalized = path.resolve(String(p ?? "")).replaceAll("\\", "/").replace(/\/+$/, "");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function parseCommandJson(result) {
  try { return JSON.parse(String(result.stdout || result.stderr || "")); }
  catch { return null; }
}

function chooseAdapter(explicit, env) {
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

function validCoreLabel(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= 256 && !/[\p{Cc}\u2028\u2029]/u.test(value);
}

function coreVersionSupported(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value ?? "");
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major > 0 || minor > 1 || (minor === 1 && patch >= 23);
}

function coreAttachment({ env, wikiRoot, currentTerminal, space }, runner) {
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

function closeCorePredecessors(core, wikiRoot, newHandle) {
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

function coreLaunchConflict(core, name) {
  const existing = core.call(["get", name]);
  const observed = parseCommandJson(existing);
  if (existing.status === 3 && (observed?.error?.kind ?? observed?.kind) === "not_found") return null;
  const newHandle = existing.status === 0 && CORE_ADDRESS.test(observed?.address ?? "") ? observed.address : null;
  return { ...rotationFailure("Reconcile the existing or unverified Core rotation attempt before retrying."),
    adapter: "herdr-core", newHandle, attemptedName: name, closedStaleHandles: [] };
}

function openCoreSuccessor(core, config) {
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

function orcaScreenText(stdout) {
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

export function executeRotation(options = {}, runner = defaultRunner) {
  if (options.background) {
    throw new Error("Hidden background rotation (ConversationService) is forbidden when a visible pane adapter is active.");
  }
  const env = options.env ?? process.env;
  const adapter = chooseAdapter(options.adapter, env);
  if (options.space !== undefined && (adapter !== "herdr-core" || !validCoreLabel(options.space))) {
    throw new Error("--space requires herdr-core and a valid space ID.");
  }
  const agent = options.agent ?? "agy";
  const zeroTouch = options.zeroTouch !== false;
  const closeOldPanes = options.closeOldPanes !== false;
  const wikiRoot = path.resolve(options.wikiRoot ?? vaultRoot());
  const project = options.project ?? "all";
  const wave = options.wave;
  const recordsRoot = options.recordsRoot;
  const deadline = options.deadline;
  const wavesRemaining = Number(options.wavesRemaining);
  const { maxWallHours, autoPromote } = options;
  if (!["number", "string"].includes(typeof maxWallHours) ||
      !/^(?:0?\.\d+|[1-9]\d*(?:\.\d+)?)$/.test(String(maxWallHours)) ||
      !Number.isFinite(Number(maxWallHours)) || Number(maxWallHours) <= 0) {
    throw new Error("Expected an explicit positive finite --max-wall-hours.");
  }
  if (![true, false, "true", "false"].includes(autoPromote)) {
    throw new Error("Expected explicit --auto-promote true or false.");
  }
  const holds = [options.holds, options.hold].flat().filter((value) => value !== undefined);
  if (holds.some((value) => typeof value !== "string" || !value.trim() || /[\r\n]/.test(value))) {
    throw new Error("Expected non-empty single-line --hold values.");
  }
  const dryRun = Boolean(options.dryRun);
  const title = options.title ?? `Supervisor ${wave ?? "next"}`;
  const verifyTimeoutMs = options.verifyTimeoutMs ?? DEFAULT_VERIFY_TIMEOUT_MS;
  const verifyIntervalMs = options.verifyIntervalMs ?? DEFAULT_VERIFY_INTERVAL_MS;
  const now = options.now ?? (() => performance.now());
  const sleep = options.sleep ?? ((ms) => Atomics.wait(sleepSignal, 0, 0, ms));

  if (!Number.isSafeInteger(verifyTimeoutMs) || verifyTimeoutMs <= 0) {
    throw new Error("Expected --verify-timeout-ms to be a positive integer.");
  }
  if (!Number.isSafeInteger(verifyIntervalMs) || verifyIntervalMs <= 0) {
    throw new Error("Expected verifyIntervalMs to be a positive integer.");
  }
  if (!project.trim()) throw new Error('Expected a project name or "all" for --project. Omit the option to rotate across all projects.');
  if (!wave || !/^[a-z0-9][a-z0-9._-]*$/i.test(wave)) throw new Error("Missing or invalid --wave identifier.");
  if (!recordsRoot || !path.isAbsolute(recordsRoot)) throw new Error("An absolute --records-root is required.");
  if (!deadline || !Number.isFinite(Date.parse(deadline)) || Date.parse(deadline) <= Date.now()) {
    throw new Error("Expected --deadline to be a valid future ISO-8601 UTC timestamp (halt wave train if expired).");
  }
  if (!Number.isInteger(wavesRemaining) || wavesRemaining < 1) {
    throw new Error("Expected --waves-remaining to be an integer >= 1 (halt wave train when 0).");
  }

  const pauseFile = path.resolve(options.pauseFile ?? path.join(recordsRoot, "wave-train.pause"));
  if (existsSync(pauseFile)) {
    return {
      ok: false,
      halted: true,
      safeToRetirePredecessor: false,
      reason: "Kill-switch pause file is present; halting cleanly without rotating.",
    };
  }

  if (!options.skipCleanCheck || runner === defaultRunner) {
    const wikiFailure = checkCleanGitRepo(wikiRoot, "wiki", runner);
    if (wikiFailure) return rotationFailure(wikiFailure);
    if (options.repoRoot) {
      const productFailure = checkCleanGitRepo(path.resolve(options.repoRoot), "product", runner, { checkWorktrees: true });
      if (productFailure) return rotationFailure(productFailure);
    } else if (project === "all") {
      const productFailure = checkBoundProductRepos(wikiRoot, runner);
      if (productFailure) return rotationFailure(productFailure);
    }
  }

  let core;
  if (adapter === "herdr-core") {
    core = coreAttachment({ env, wikiRoot, currentTerminal: options.currentTerminal, space: options.space }, runner);
    if (!core || core.error) return rotationFailure(core?.error ?? "Cannot verify the Herdr Core attachment (requires hc 0.1.23+).");
  } else if (adapter === "herdr" && options.adapter === undefined) {
    const observed = runner("herdr", ["pane", "list", "--json"], { cwd: wikiRoot, env, timeoutMs: CORE_COMMAND_TIMEOUT_MS });
    const parsed = parseCommandJson(observed);
    if (observed.status !== 0 || !Array.isArray(parsed?.panes ?? parsed?.terminals ?? parsed)) {
      return rotationFailure("Cannot verify the standalone Herdr attachment. Select the intended --adapter.");
    }
  }
  const currentTerminal = core ? core.caller : options.currentTerminal ?? null;
  const selectedProjects = project === "all" ? Math.max(1, projectNames(wikiRoot).length) : 1;
  const planOptions = { cwd: wikiRoot, timeoutMs: selectedProjects * READINESS_PER_PROJECT_MS + WAVE_PLAN_OVERHEAD_MS };
  const mayProceed = () => !existsSync(pauseFile) && Date.parse(deadline) > Date.now();
  const waveDir = path.join(recordsRoot, "waves", wave);
  const handoverFile = path.join(waveDir, "handover.md");
  const rotationFile = path.join(waveDir, "rotation-prompt.md");

  const wikiScript = path.join(wikiRoot, "scripts", "wiki.mjs");
  const wavePlanBaseArgs = [
    wikiScript,
    "wave-plan",
    "--project", project,
    "--emit-rotation", "--dry-run",
    "--handover-file", handoverFile,
    "--rotation-file", rotationFile,
    "--deadline", deadline,
    "--waves-remaining", String(wavesRemaining),
    "--max-wall-hours", String(maxWallHours),
    "--auto-promote", String(autoPromote),
    ...holds.map((hold) => `--hold=${hold}`),
    "--pause-file", pauseFile,
  ];
  const fullRes = runner(process.execPath, [...wavePlanBaseArgs, "--json"], planOptions);
  if (fullRes.status !== 0) {
    if (fullRes.error?.code !== "ETIMEDOUT" && /empty next lane/.test(fullRes.stderr)) {
      return rotationFailure(diagnoseEmptyRotationPlan(wikiScript, project, planOptions, runner));
    }
    return rotationFailure(wavePlanDiagnostic("wave-plan --emit-rotation", fullRes, planOptions.timeoutMs));
  }
  let fullPayload;
  try {
    fullPayload = JSON.parse(String(fullRes.stdout ?? ""));
  } catch {
    return rotationFailure("wave-plan --emit-rotation returned invalid JSON.");
  }
  const recommendation = fullPayload?.handover?.recommendation;
  if (!Array.isArray(recommendation?.briefs) || typeof fullPayload.rotation_prompt !== "string" || !fullPayload.rotation_prompt.trim()) {
    return rotationFailure("wave-plan --emit-rotation returned an invalid payload.");
  }
  if (recommendation.mode === "empty") {
    if (recommendation.briefs.length > 0) {
      return rotationFailure('wave-plan --emit-rotation returned an inconsistent payload: mode "empty" has non-empty briefs.');
    }
    return rotationFailure(diagnoseEmptyRotationPlan(wikiScript, project, planOptions, runner));
  }
  if (!SUPPORTED_ROTATION_MODES.includes(recommendation.mode)) {
    return rotationFailure(`wave-plan --emit-rotation returned unsupported recommendation mode ${JSON.stringify(recommendation.mode)}.`);
  }
  if (recommendation.briefs.length === 0) {
    return rotationFailure("wave-plan --emit-rotation returned an invalid payload.");
  }

  const ptrRes = runner(process.execPath, [...wavePlanBaseArgs, "--pointer"], planOptions);
  if (ptrRes.status !== 0) {
    return rotationFailure(wavePlanDiagnostic("wave-plan --emit-rotation --pointer", ptrRes, planOptions.timeoutMs));
  }
  const pointer = normalizeOutput(ptrRes.stdout);
  if (!pointer) return rotationFailure("wave-plan --emit-rotation --pointer returned an empty pointer.");
  if (!mayProceed()) return rotationFailure("Rotation paused or expired");
  const launch = buildAgentLaunchCommand({ agent, zeroTouch, pointer, wikiRoot, profile: options.profile, core: Boolean(core) });
  const name = core && "supervisor-" + createHash("sha256").update(JSON.stringify([wikiRoot, wave])).digest("hex").slice(0, 20);
  const launchArgs = core && ["run", "--bg", "--name", name, "--cwd", wikiRoot, "--no-parent", "--no-notify",
    "--outlive-parent", "--label", "role=supervisor", ...core.labelArgs];

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      adapter,
      agent,
      zeroTouch,
      title,
      handoverFile,
      rotationFile,
      pointer,
      launchCommand: launch.commandString,
      ...(core && { launchArgv: ["hc", ...launchArgs, "--", ...launch.args] }),
      safeToRetirePredecessor: false,
    };
  }

  const conflict = core && coreLaunchConflict(core, name);
  if (conflict) return conflict;
  verifyPrivateDirectory(recordsRoot);
  safeVaultPath(recordsRoot, "waves/" + wave);
  mkdirSync(waveDir, { recursive: true, mode: 0o700 });
  verifyPrivateDirectory(waveDir);
  const handoverDoc = {
    ...fullPayload.handover,
    ...(currentTerminal ? { prior_supervisor_handle: currentTerminal, prior_supervisor_adapter: adapter } : {}),
  };
  publishBytes(handoverFile, Buffer.from(JSON.stringify(handoverDoc, null, 2) + "\n"), { replace: true });
  const rotationPrompt = core
    ? fullPayload.rotation_prompt.replace(/^5\. Default pane cleanup on startup:.*$/m,
      "5. Use the Herdr Core adapter (hc) in this space. The verified predecessor retires itself after receiving the rotation result. Preserve unrelated terminals.")
    : fullPayload.rotation_prompt;
  publishBytes(rotationFile, Buffer.from(rotationPrompt + "\n"), { replace: true });
  if (!mayProceed()) return rotationFailure("Rotation paused or expired");

  if (core) {
    const opened = openCoreSuccessor(core, {
      agent, launch, pointer, wikiRoot, name, launchArgs, verifyTimeoutMs, verifyIntervalMs, now, sleep, mayProceed,
    });
    if (!opened.ok) return opened;
    const { newHandle } = opened;
    if (!mayProceed()) return { ...rotationFailure("Rotation paused or expired during startup"), newHandle };
    const closedStaleHandles = closeOldPanes ? closeCorePredecessors(core, wikiRoot, newHandle) : [];
    return { ok: true, adapter, agent, zeroTouch, closeOldPanes, newHandle, priorSupervisorHandle: currentTerminal,
      closedStaleHandles, title, handoverFile, rotationFile, pointer, launchCommand: launch.commandString,
      safeToRetirePredecessor: true };
  }

  let newHandle = null;

  if (adapter === "orca") {
    const useSplit = options.layout === "split" && Boolean(options.currentTerminal);
    const createArgs = useSplit
      ? ["terminal", "split", "--terminal", options.currentTerminal, "--command", launch.commandString, "--json"]
      : ["terminal", "create", "--worktree", `path:${wikiRoot.replaceAll("\\", "/")}`, "--title", title, "--command", launch.commandString, "--focus", "--json"];
    const created = runner("orca", createArgs, { cwd: wikiRoot });
    if (created.status !== 0) {
      return rotationFailure(formatRunnerDiagnostic("Failed to open new visible Orca pane", created));
    }
    try {
      const parsed = JSON.parse(String(created.stdout ?? ""));
      newHandle = parsed?.result?.handle ?? parsed?.result?.terminal?.handle ?? null;
    } catch {
      newHandle = null;
    }
    if (!newHandle || newHandle === options.currentTerminal) {
      return {
        ok: false,
        safeToRetirePredecessor: false,
        reason: "Orca pane launch returned no terminal handle; keeping predecessor active.",
      };
    }
    if (useSplit) {
      runner("orca", ["terminal", "set-pane-title", "--terminal", newHandle, "--title", title, "--json"], { cwd: wikiRoot });
    }

  } else {
    const splitRes = runner("herdr", ["pane", "split", "--cwd", wikiRoot], { cwd: wikiRoot });
    const splitOutput = normalizeOutput(splitRes.stdout);
    if (splitRes.status !== 0 || !splitOutput) {
      return rotationFailure(formatRunnerDiagnostic("Failed to open new visible Herdr pane", splitRes));
    }
    newHandle = splitOutput.split(/\s+/)[0];
    if (newHandle === options.currentTerminal) return rotationFailure("Successor must use a fresh pane");
    const sendRes = runner("herdr", ["pane", "send-text", newHandle, launch.commandString], { cwd: wikiRoot });
    if (sendRes.status !== 0) {
      return {
        ok: false,
        newHandle,
        safeToRetirePredecessor: false,
        reason: formatRunnerDiagnostic(`Failed to send launch command to Herdr pane ${newHandle}`, sendRes),
      };
    }
    if (runner("herdr", ["pane", "send-keys", newHandle, "enter"], { cwd: wikiRoot }).status !== 0) {
      return rotationFailure("Failed to submit Herdr launch");
    }
  }

  const readArgs = adapter === "orca"
    ? ["terminal", "read", "--terminal", newHandle, "--screen", "--json"]
    : ["pane", "read", newHandle];
  const verifyDeadline = now() + verifyTimeoutMs;
  let remainingMs = verifyTimeoutMs;
  let pointerPending = launch.deliverPointerViaPane;
  let verified = false;
  let lastReadStderr = "";
  while (remainingMs > 0) {
    const readRes = runner(adapter, readArgs, { cwd: wikiRoot, timeoutMs: Math.ceil(remainingMs) });
    remainingMs = verifyDeadline - now();
    if (readRes.status !== 0) {
      const stderr = normalizeOutput(readRes.stderr).replace(/\s+/g, " ");
      if (stderr) lastReadStderr = stderr;
    }
    // Fail closed on reads that complete after the deadline, even if the screen looks active.
    if (readRes.status === 0 && remainingMs >= 0) {
      const stdout = String(readRes.stdout ?? "");
      const screenText = adapter === "orca" ? orcaScreenText(stdout) : stdout;
      if (pointerPending && /hermes/i.test(screenText)) {
        const send = adapter === "orca" ? ["terminal", "send", "--terminal", newHandle, "--text", pointer, "--enter"] :
          ["pane", "send-text", newHandle, pointer];
        if (runner(adapter, send, { cwd: wikiRoot }).status !== 0 ||
            (adapter === "herdr" && runner(adapter, ["pane", "send-keys", newHandle, "enter"], { cwd: wikiRoot }).status !== 0)) {
          return rotationFailure("Failed to deliver Hermes pointer");
        }
        pointerPending = false;
      } else if (!pointerPending && ACTIVE_TURN_RE.test(screenText)) {
        verified = true;
        break;
      }
    }
    if (remainingMs <= 0) break;
    sleep(Math.min(verifyIntervalMs, remainingMs));
    remainingMs = verifyDeadline - now();
  }
  if (!verified) {
    const stderr = lastReadStderr.length > MAX_READ_STDERR_LENGTH
      ? `${lastReadStderr.slice(0, MAX_READ_STDERR_LENGTH - 1).trimEnd()}…`
      : lastReadStderr;
    const diagnostic = stderr ? ` Last pane read stderr: ${stderr}` : "";
    return {
      ok: false,
      adapter,
      newHandle,
      safeToRetirePredecessor: false,
      closedStaleHandles: [],
      reason: `New visible pane did not confirm active turn startup within ${verifyTimeoutMs} ms; keeping predecessor alive.${diagnostic}`,
    };
  }

  if (existsSync(pauseFile) || Date.parse(deadline) <= Date.now()) {
    return { ...rotationFailure("Rotation paused or expired during startup"), newHandle };
  }
  if (adapter === "orca") {
    runner("orca", ["terminal", "switch", "--terminal", newHandle, "--json"], { cwd: wikiRoot });
  }
  const closedStaleHandles = closeOldPanes
    ? closeStaleSupervisorPanes({ adapter, wikiRoot, newHandle, currentTerminal: options.currentTerminal ?? null, runner })
    : [];

  return {
    ok: true,
    adapter,
    agent,
    zeroTouch,
    closeOldPanes,
    newHandle,
    priorSupervisorHandle: options.currentTerminal ?? null,
    closedStaleHandles,
    title,
    handoverFile,
    rotationFile,
    pointer,
    launchCommand: launch.commandString,
    safeToRetirePredecessor: true,
  };
}

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      options: {
        transcript: { type: "string" },
        "used-pct": { type: "string" },
        "threshold-pct": { type: "string" },
        "soft-bytes": { type: "string" },
        "hard-bytes": { type: "string" },
        project: { type: "string" },
        wave: { type: "string" },
        "records-root": { type: "string" },
        deadline: { type: "string" },
        "waves-remaining": { type: "string" },
        "max-wall-hours": { type: "string" },
        "auto-promote": { type: "string" },
        hold: { type: "string", multiple: true },
        "pause-file": { type: "string" },
        adapter: { type: "string" },
        space: { type: "string" },
        agent: { type: "string" },
        profile: { type: "string" },
        "zero-touch": { type: "string" },
        "close-old-panes": { type: "string" },
        "current-terminal": { type: "string" },
        layout: { type: "string" },
        title: { type: "string" },
        "repo-root": { type: "string" },
        "wiki-root": { type: "string" },
        "verify-timeout-ms": { type: "string" },
        background: { type: "boolean", default: false },
        "dry-run": { type: "boolean", default: false },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  const { positionals, values } = parsed;
  const subcommand = positionals[0];
  if (values.help || !subcommand) {
    console.log(usage.trimEnd());
    if (!values.help) process.exitCode = 1;
    return;
  }

  try {
    if (subcommand === "check") {
      const result = checkSessionSize({
        transcript: values.transcript,
        usedPct: values["used-pct"],
        thresholdPct: values["threshold-pct"],
        softBytes: values["soft-bytes"],
        hardBytes: values["hard-bytes"],
      });
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else console.log(`${result.status}: ${result.reason}`);
      return;
    }
    if (subcommand === "rotate") {
      for (const key of ["zero-touch", "close-old-panes"]) {
        if (values[key] !== undefined && !["true", "false"].includes(values[key])) throw new Error("Invalid --" + key);
      }
      const zeroTouch = values["zero-touch"] === undefined ? true : values["zero-touch"] !== "false";
      const closeOldPanes = values["close-old-panes"] === undefined ? true : values["close-old-panes"] !== "false";
      const result = executeRotation({
        project: values.project,
        wave: values.wave,
        recordsRoot: values["records-root"],
        deadline: values.deadline,
        wavesRemaining: values["waves-remaining"],
        maxWallHours: values["max-wall-hours"],
        autoPromote: values["auto-promote"],
        holds: values.hold,
        pauseFile: values["pause-file"],
        adapter: values.adapter,
        space: values.space,
        agent: values.agent,
        profile: values.profile,
        zeroTouch,
        closeOldPanes,
        currentTerminal: values["current-terminal"],
        layout: values.layout,
        title: values.title,
        repoRoot: values["repo-root"],
        wikiRoot: values["wiki-root"],
        verifyTimeoutMs: values["verify-timeout-ms"] === undefined ? undefined : Number(values["verify-timeout-ms"]),
        background: values.background,
        dryRun: values["dry-run"],
      });
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else console.log(result.ok ? `rotate ok (${result.dryRun ? "dry-run" : result.newHandle})` : `rotate blocked: ${result.reason}`);
      if (!result.ok) process.exitCode = 1;
      return;
    }
    console.error(`Unknown subcommand "${subcommand}".\n${usage.trimEnd()}`);
    process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
