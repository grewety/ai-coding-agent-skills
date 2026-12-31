#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";
import { assertUnlinkedPath, fileSnapshot, localGitEnv, sameNativePath, projectNames, safeVaultPath, vaultRoot } from "./lib.mjs";
import { rotationBounds } from "./wiki-fleet-status.mjs";
import { rotationSettings } from "./local-config.mjs";
import { checkAgyLaunch } from "./wiki-env-probe.mjs";
import {
  CORE_COMMAND_TIMEOUT_MS, VERIFIED_YOLO_SUPERVISOR_AGENTS, chooseAdapter, closeCorePredecessors,
  closeStaleSupervisorPanes, coreAttachment, coreLaunchConflict, openCoreSuccessor, orcaScreenText,
  parseCommandJson, rotationDocuments, rotationFailure, validCoreLabel,
} from "./session-rotation-adapters.mjs";

export { VERIFIED_YOLO_SUPERVISOR_AGENTS, closeStaleSupervisorPanes };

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
const sleepSignal = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
const FORBIDDEN_FLAGS = new Set(["--resume", "--continue", "/compact", "ConversationService/CreateConversation"]);
const SUPPORTED_ROTATION_MODES = Object.freeze(["sequential", "parallel"]);

const usage = `Usage:
  node scripts/session-rotation.mjs check [--transcript <path>] [--used-pct <n>] [--threshold-pct <n>] [--soft-bytes <n>] [--hard-bytes <n>] [--json]
  node scripts/session-rotation.mjs rotate [--mid-wave] [--change-id <id> --phase <phase> --session-id <id> --retro-note Q1=<text> ...] [--project <name|all>] --wave <id> --records-root <dir> [--deadline <iso> --waves-remaining <n>] --max-wall-hours <n> --auto-promote <true|false> [--adapter orca|herdr|herdr-core] [--space <id>] [--hold <text> ...] [--pause-file <path>] [--agent agy|codex|claude|grok|hermes] [--model <id>] [--effort <level>] [--profile <hermes-profile>] [--zero-touch <true|false>] [--close-old-panes <true|false>] [--current-terminal <handle>] [--layout split|tab] [--repo-root <dir>] [--wiki-root <dir>] [--verify-timeout-ms <ms>] [--dry-run] [--json]
`;

function normalizeOutput(value) {
  return String(value ?? "").trim();
}

function formatRunnerDiagnostic(prefix, { stderr, stdout }, { fallback = "", fallbackToStdout = true } = {}) {
  const detail = normalizeOutput(stderr) || (fallbackToStdout ? normalizeOutput(stdout) : "") || fallback;
  return detail ? `${prefix}: ${detail}` : prefix;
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

export function buildAgentLaunchCommand(options) {
  const wikiRoot = path.resolve(options.wikiRoot ?? vaultRoot());
  const settings = rotationSettings({ ...options, wikiRoot });
  return launchCommand(settings, settings.agent === "agy" ? { ...options, wikiRoot } : options);
}

function launchCommand({ agent, zeroTouch, model, effort, profile, bindings }, options) {
  const { pointer, wikiRoot, core = false } = options;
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
  const flags = [];
  if (model) flags.push(agent === "codex" ? "-m" : "--model", model);
  if (effort) {
    if (agent === "codex") flags.push("-c", 'model_reasoning_effort="' + effort + '"');
    else flags.push("--effort", effort);
  }
  args.splice(1, 0, ...flags);
  if (agent === "agy") checkAgyLaunch(wikiRoot, bindings, options, args);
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

function checkBoundProductRepos(bindings, runner, midWave) {
  for (const binding of bindings) {
    if (binding.project_key === "wiki") continue;
    const failure = checkCleanGitRepo(binding.repository_root, binding.project_key, runner, { checkWorktrees: !midWave });
    if (failure) return failure;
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
  const closeOldPanes = options.closeOldPanes !== false;
  const wikiRoot = path.resolve(options.wikiRoot ?? vaultRoot());
  const standalone = options.skipCleanCheck && runner !== defaultRunner;
  const settings = rotationSettings({ ...options, wikiRoot }, standalone);
  const { agent, zeroTouch } = settings;
  const project = options.project ?? "all";
  const wave = options.wave;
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
  if (!options.recordsRoot || !path.isAbsolute(options.recordsRoot)) throw new Error("An absolute --records-root is required.");
  const recordsRoot = path.resolve(options.recordsRoot);
  const derive = () => rotationBounds(recordsRoot, project, wikiRoot, options.midWave);
  const bounds = derive();
  const deadline = bounds?.deadline ?? options.deadline;
  const wavesRemaining = bounds?.wavesRemaining ?? Number(options.wavesRemaining);
  if (!deadline || !Number.isFinite(Date.parse(deadline)) || Date.parse(deadline) <= Date.now()) {
    throw new Error("Expected --deadline to be a valid future ISO-8601 UTC timestamp (halt wave train if expired).");
  }
  if (!Number.isInteger(wavesRemaining) || wavesRemaining < 1) {
    throw new Error("Expected --waves-remaining to be an integer >= 1 (halt wave train when 0).");
  }

  const pauseFile = path.resolve(options.pauseFile ?? path.join(recordsRoot, "wave-train.pause"));
  const pausePaths = new Set([pauseFile]);
  if (bounds) {
    pausePaths.add(bounds.pauseFile);
    pausePaths.add(path.join(recordsRoot, "wave-train.pause"));
  }
  const paused = () => [...pausePaths].some(file => lstatSync(file, { throwIfNoEntry: false }));
  if (paused()) {
    return {
      ok: false,
      halted: true,
      safeToRetirePredecessor: false,
      reason: "Kill-switch pause file is present; halting cleanly without rotating.",
    };
  }

  if (!standalone) {
    const wikiFailure = checkCleanGitRepo(wikiRoot, "wiki", runner);
    if (wikiFailure) return rotationFailure(wikiFailure);
    if (options.repoRoot) {
      if (options.midWave) {
        if (!settings.bindings.some(row => (project === "all" || row.project_key === project) &&
            row.repository_root && sameNativePath(row.repository_root, path.resolve(options.repoRoot)))) {
          return rotationFailure("Mid-wave repository does not match the selected binding");
        }
      }
      const productFailure = checkCleanGitRepo(path.resolve(options.repoRoot), "product", runner, { checkWorktrees: !options.midWave });
      if (productFailure) return rotationFailure(productFailure);
    } else if (project === "all") {
      const productFailure = checkBoundProductRepos(settings.bindings, runner, options.midWave);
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
  const mayProceed = () => {
    try {
      return !paused() && Date.parse(deadline) > Date.now() &&
        JSON.stringify(derive()) === JSON.stringify(bounds);
    } catch {
      // Keep successor details available for reconciliation if evidence changes.
      return false;
    }
  };
  const waveDir = path.join(recordsRoot, "waves", wave);
  const handoverFile = path.join(waveDir, "handover.md");
  const rotationFile = path.join(waveDir, "rotation-prompt.md");

  const wikiScript = path.join(wikiRoot, "scripts", "wiki.mjs");
  const wavePlanBaseArgs = [
    wikiScript,
    "wave-plan",
    "--project", project,
    "--emit-rotation", "--dry-run",
    ...(options.midWave ? ["--mid-wave"] : []),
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
  if (options.midWave ? recommendation.mode !== "resume" : !SUPPORTED_ROTATION_MODES.includes(recommendation.mode)) {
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
  if (options.midWave) {
    const evidence = fullPayload.handover.evidence;
    if (evidence?.brief_lane !== "now" || evidence.briefs?.length !== recommendation.briefs.length ||
        recommendation.briefs.some(({ project, changeId }, index) => {
          const item = evidence.briefs[index];
          return item?.source !== "projects/" + project + "/briefs/now/" + changeId + ".md" ||
            fileSnapshot(safeVaultPath(wikiRoot, item.source)).digest !== item.sha256;
        })) return rotationFailure("Mid-wave Now evidence changed during rotation preflight");
  }
  let launch;
  try {
    launch = launchCommand(settings, { ...options, env, pointer, wikiRoot, core: Boolean(core) });
  } catch (error) {
    if (error.message.startsWith("AgY ")) return rotationFailure(error.message);
    throw error;
  }
  const name = core && "supervisor-" + createHash("sha256").update(JSON.stringify([wikiRoot, wave])).digest("hex").slice(0, 20);
  const launchArgs = core && ["run", "--bg", "--name", name, "--cwd", wikiRoot, "--no-parent", "--no-notify",
    "--outlive-parent", "--label", "role=supervisor", ...core.labelArgs];

  const handoverDoc = {
    ...fullPayload.handover,
    ...(currentTerminal ? { prior_supervisor_handle: currentTerminal, prior_supervisor_adapter: adapter } : {}),
  };
  const rotationPrompt = core
    ? fullPayload.rotation_prompt.replace(/^5\. Default pane cleanup on startup:.*$/m,
      "5. Use the Herdr Core adapter (hc) in this space. The verified predecessor retires itself after receiving the rotation result. Preserve unrelated terminals.")
    : fullPayload.rotation_prompt;
  if (dryRun) {
    const files = rotationDocuments(options, handoverDoc, rotationPrompt);
    return {
      ...(files.digest && { carried_wave_observations: files.digest }),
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
  const files = rotationDocuments(options, handoverDoc, rotationPrompt);
  if (!mayProceed()) return rotationFailure("Rotation paused or expired");
  publishBytes(handoverFile, files.document, { replace: true });
  publishBytes(rotationFile, files.prompt, { replace: true });
  if (!mayProceed()) return rotationFailure("Rotation paused or expired");

  if (core) {
    const opened = openCoreSuccessor(core, {
      agent, launch, pointer, wikiRoot, name, launchArgs, verifyTimeoutMs, verifyIntervalMs, now, sleep, mayProceed,
    });
    if (!opened.ok) return opened;
    const { newHandle } = opened;
    if (!mayProceed()) {
      return { ...rotationFailure("Rotation controls changed during startup"), adapter,
        newHandle, attemptedName: name, closedStaleHandles: [] };
    }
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

  if (!mayProceed()) {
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
      tokens: true,
      allowPositionals: true,
      options: {
        transcript: { type: "string" },
        "used-pct": { type: "string" },
        "threshold-pct": { type: "string" },
        "soft-bytes": { type: "string" },
        "hard-bytes": { type: "string" },
        project: { type: "string" },
        "mid-wave": { type: "boolean" },
        "retro-note": { type: "string", multiple: true },
        "change-id": { type: "string" },
        "session-id": { type: "string" },
        phase: { type: "string" },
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
        model: { type: "string" },
        effort: { type: "string" },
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
      const seen = new Set();
      for (const { kind, name } of parsed.tokens) {
        if (kind !== "option" || !["agent", "model", "effort", "profile", "zero-touch"].includes(name)) continue;
        if (seen.has(name)) throw new Error("Repeated rotation option --" + name);
        seen.add(name);
      }
      for (const key of ["zero-touch", "close-old-panes"]) {
        if (values[key] !== undefined && !["true", "false"].includes(values[key])) throw new Error("Invalid --" + key);
      }
      const { model, effort } = values;
      const mode = values["zero-touch"];
      const zeroTouch = mode === undefined ? undefined : mode === "true";
      const closeOldPanes = values["close-old-panes"] === undefined ? true : values["close-old-panes"] !== "false";
      const result = executeRotation({
        project: values.project,
        midWave: values["mid-wave"],
        retroNotes: values["retro-note"],
        changeId: values["change-id"],
        phase: values.phase,
        sessionId: values["session-id"],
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
        model,
        effort,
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
