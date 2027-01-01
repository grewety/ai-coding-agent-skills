import { spawn, spawnSync } from "node:child_process";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectPinnedFile, parseStrictJson } from "./agent-configuration.mjs";
import { resolveNativePython } from "./agent-discovery.mjs";
import { need } from "./role-config.mjs";
import { fields, jsonBytes, planningPrefix, relative, replyLimit, scanExport, sha, utf8, uuid } from "./review-schemas.mjs";
import { quotaFrames, auditClaudeStream, boundModel, evidenceForReport, jsonl, nonnegativeInteger, reviewAnswer } from "./review-stream-audit.mjs";
export { auditClaudeStream, boundModel, codexFinalMessage, codexThread, evidenceForReport, jsonl, nativeEvents,
  nonnegativeInteger, reviewAnswer, worktreeReviewReceipt } from "./review-stream-audit.mjs";

const helper = fileURLToPath(new URL("./review-direct-supervisor.py", import.meta.url));
const stdoutLimit = 4 * 1024 * 1024;
const stderrLimit = 128 * 1024;
const responseLimit = Math.ceil((stdoutLimit + stderrLimit) * 4 / 3) + 8192;
export const reviewBackends = Object.freeze({ linux: "linux-subreaper", win32: "windows-job", darwin: "macos-no-fork" });
export const unavailableProcess = Object.freeze({ code: null, signal: null, outcome: "supervisor-failed", quiescent: false });
const helperEnv = () => process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : { PATH: "/usr/bin:/bin" };

const windowsLongPath = (file, platform, minimum) =>
  platform === "win32" && file.length >= minimum ? path.win32.toNamespacedPath(file) : file;

export function supervisorScriptPath(script, platform = process.platform) {
  return windowsLongPath(script, platform, 240);
}

export function supervisorWorkingDirectory(cwd, platform = process.platform) {
  return windowsLongPath(cwd, platform, 259);
}

export function supervisorExecutablePath(executable, platform = process.platform) {
  // Windows treats trailing periods and spaces as part of batch name normalization.
  return platform === "win32" && /\.(?:cmd|bat)[.\s]*$/i.test(executable)
    ? executable : supervisorScriptPath(executable, platform);
}

export function supervisorCommand(excluded = []) {
  need(Object.hasOwn(reviewBackends, process.platform), "Unsupported native reviewer supervision platform");
  return resolveNativePython({ excluded });
}

export async function observeSupervisor(python, excluded) {
  const pin = () => inspectPinnedFile({ path: python }, { executable: true, excluded, discover: true }).sha256;
  const executableSha256 = pin();
  if (process.platform === "darwin") {
    const probe = spawnSync(python, ["-I", "-B", helper, "--macos-probe"], {
      cwd: "/", env: helperEnv(), encoding: "utf8", timeout: 3000, maxBuffer: 4096,
    });
    need(!probe.error && probe.status === 0 && probe.stdout === "macos-nproc-zero\n",
      "macOS reviewer requires native unprivileged fork and posix_spawn denial under RLIMIT_NPROC=0");
  }
  const noFork = process.platform === "darwin";
  const probe = await superviseReview(python, { executable: python,
    args: ["-I", "-B", "-c", "import sys; sys.stdout.write('review-supervisor')"], env: helperEnv(), input: "" },
  { cwd: process.platform === "win32" ? process.env.SystemRoot : "/", timeoutMs: 3000, noFork });
  need(probe.code === 0 && probe.outcome === "exit" && probe.quiescent && probe.stdout.toString() === "review-supervisor",
    "Native reviewer supervisor could not establish initial process control and settlement" +
    (probe.diagnostic ? " " + JSON.stringify(probe.diagnostic) : ""));
  need(pin() === executableSha256, "Native supervisor executable changed during its probe");
  return { backend: reviewBackends[process.platform], executableSha256 };
}

// Shim discovery shares the Python helper verbatim. Adapt only the Windows
// metadata liveness callback inside the original Job and settlement loop.
export const windowsMetadataSupervisor = String.raw`
import importlib.util
import json
import os
import sys

def load_supervisor(filename):
    spec = importlib.util.spec_from_file_location("review_supervisor", filename)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    supervise = helper.supervise

    def supervise_metadata(request, canceled, spawn, active, kill, **options):
        def pending(worker):
            try:
                return active(worker)
            except OSError as error:
                # ERROR_MORE_DATA or an incomplete process list during exit.
                # Only a later complete observation may establish settlement.
                if getattr(error, "winerror", None) == 234 or error.args == ("Incomplete Windows Job process ID list",):
                    return True
                raise

        return supervise(request, canceled, spawn, pending, kill, **options)

    helper.supervise = supervise_metadata
    return helper

if __name__ == "__main__":
    sys.argv.pop(0)
    try:
        load_supervisor(sys.argv[0]).main()
    except (OSError, ValueError, AttributeError, RuntimeError) as error:
        print(json.dumps(dict(error=type(error).__name__, winerror=getattr(error, "winerror", None),
                              errno=getattr(error, "errno", None))), flush=True)
        os._exit(1)
`;

export async function superviseReview(python, launch,
  { cwd, timeoutMs, signal, noFork = false, metadata = false, postLeaderGraceMs = 0 },
  { start = spawn, script = helper, platform = process.platform } = {}) {
  const maximum = platform === "win32" || platform === "linux" ? 1800000 : 600000;
  need(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= maximum, "Invalid reviewer wall-clock bound");
  const emptyCapture = () => ({ ...unavailableProcess, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
  if (signal?.aborted) return { ...emptyCapture(), outcome: "canceled", quiescent: true };
  const { executable, args, env, input } = launch;
  const capabilityProbe = platform === "linux" && metadata === true &&
    ["--help", "--version"].includes(args.at(-1)) && !args.includes("--max-turns");
  need(Number.isSafeInteger(postLeaderGraceMs) && postLeaderGraceMs >= 0, "Invalid metadata grace");
  const grace = capabilityProbe ? Math.min(postLeaderGraceMs, timeoutMs, 250) : 0;
  const longCwd = platform === "win32" && cwd.length >= 259;
  const nativeCwd = supervisorWorkingDirectory(cwd, platform);
  const nativeExecutable = supervisorExecutablePath(executable, platform);
  const payload = { argv: [nativeExecutable, ...args], cwd: longCwd ? null : nativeCwd,
    env, timeoutMs, stdoutLimit, stderrLimit, noFork,
    ...(grace ? { postLeaderGraceMs: grace, allowBrokenPipeGrace: true } : {}),
    input: Buffer.from(input).toString("base64") };
  return new Promise((resolve) => {
    let stderrBytes = 0;
    const fail = (cause, status = null, signal = null, detail = {}) =>
      resolve({ ...emptyCapture(), diagnostic: { cause, status, signal, stderrBytes, ...detail } });
    const spawnFailure = (error) => fail("spawn", null, null,
      typeof error?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(error.code) ? { error: error.code } : {});
    let child;
    try {
      const bootstrap = metadata && platform === "win32" ? ["-c", windowsMetadataSupervisor] : [];
      child = start(supervisorScriptPath(python, platform), ["-I", "-B", ...bootstrap, supervisorScriptPath(script, platform)], {
        cwd: nativeCwd, env: helperEnv(),
        windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (error) {
      return spawnFailure(error);
    }
    const chunks = [];
    let bytes = 0;
    const cancel = () => {
      if (!child.stdin.writableEnded) child.stdin.end("\n");
    };
    // The native helper owns termination and settlement. A wedged helper can
    // never hold the orchestrator indefinitely or establish quiescence.
    let expired = false;
    const watchdog = setTimeout(() => {
      expired = true;
      child.kill("SIGKILL");
    }, timeoutMs + 15000);
    watchdog.unref();
    child.stdin.on("error", () => {}); // close below supplies the authoritative terminal observation.
    child.stdout.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > responseLimit) cancel();
      else chunks.push(chunk);
    });
    // Tracebacks can include private paths or input. Only count stderr and
    // expose allowlisted fields from the helper's small error envelope.
    child.stderr?.on("data", (chunk) => { stderrBytes += chunk.length; });
    let pipeFailure;
    for (const stream of ["stdout", "stderr"]) {
      child[stream]?.on("error", () => {
        pipeFailure = stream;
        cancel();
      });
    }
    child.on("error", (error) => expired ? fail("watchdog") : spawnFailure(error));
    child.on("close", (code, helperSignal = null) => {
      clearTimeout(watchdog);
      signal?.removeEventListener("abort", cancel);
      child.stdin.end();
      if (expired) return fail("watchdog", code, helperSignal);
      if (code !== 0 || helperSignal !== null) {
        const detail = {};
        if (bytes > 0 && bytes <= 512) {
          try {
            const info = parseStrictJson(Buffer.concat(chunks));
            if (["OSError", "PermissionError", "FileNotFoundError", "ValueError", "AttributeError", "RuntimeError"].includes(info.error)) {
              detail.error = info.error;
              for (const key of ["winerror", "errno"]) {
                if (Number.isSafeInteger(info[key])) detail[key] = info[key];
              }
            }
          } catch { /* Exit status remains authoritative without a valid envelope. */ }
        }
        return fail("helper-exit", code, helperSignal, detail);
      }
      if (pipeFailure) return fail("helper-pipe", code, helperSignal, { stream: pipeFailure });
      if (bytes > responseLimit) return fail("response-limit", code);
      try {
        const result = parseStrictJson(Buffer.concat(chunks));
        fields(result, ["code", "signal", "outcome", "quiescent", "stdout", "stderr"], "supervisor result");
        need(["exit", "timeout", "canceled", "capture-quota", "surviving-descendants"].includes(result.outcome) &&
          typeof result.quiescent === "boolean" &&
          (result.code === null || nonnegativeInteger(result.code)) &&
          (result.signal === null || (typeof result.signal === "string" && /^[A-Z0-9_]{1,24}$/.test(result.signal))),
        "Invalid supervisor settlement");
        const captures = {};
        for (const [name, limit] of [["stdout", stdoutLimit], ["stderr", stderrLimit]]) {
          const value = Buffer.from(result[name], "base64");
          need(value.toString("base64") === result[name] && value.length <= limit, "Invalid supervisor capture");
          captures[name] = value;
        }
        resolve({ ...result, ...captures });
      } catch {
        fail("invalid-response", code);
      }
    });
    child.stdin.write(JSON.stringify(payload) + "\n");
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) cancel();
  });
}

function diffDirectories(workspace) {
  try {
    const marker = path.join(workspace, ".git");
    let gitDir = marker;
    const info = lstatSync(marker);
    if (info.isSymbolicLink() || !(info.isDirectory() || info.isFile())) return null;
    if (info.isFile()) {
      const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readGitText(marker));
      if (!match) return null;
      gitDir = path.resolve(workspace, match[1]);
    }
    let common = gitDir;
    try { common = path.resolve(gitDir, readGitText(path.join(gitDir, "commondir")).trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    return { gitDir, common };
  } catch { return null; }
}

export function readGitText(file) {
  return readStoreFile(file, 65536).bytes.toString("utf8");
}

function readStoreFile(indexPath, limit) {
  const stat = lstatSync(indexPath, { bigint: true });
  const stable = (entry) => entry.isFile() && !entry.isSymbolicLink() &&
    ["dev", "ino", "size", "mtimeNs", "ctimeNs"].every(key => entry[key] === stat[key]);
  need(stable(stat) && stat.ino !== 0n && stat.size <= limit, "Unsafe or oversized Git metadata");
  // Only an initially missing file may be treated as optional.
  try {
    let fd, bytes;
    try {
      fd = openSync(indexPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const opened = fstatSync(fd, { bigint: true });
      need(stable(opened) && stable(lstatSync(indexPath, { bigint: true })), "Git metadata changed before read");
      const size = Number(stat.size);
      const buffer = Buffer.alloc(size + 1);
      let offset = 0;
      while (offset < buffer.length) {
        const count = readSync(fd, buffer, offset, buffer.length - offset, null);
        if (!count) break;
        offset += count;
      }
      const readStat = fstatSync(fd, { bigint: true });
      need(offset === size && stable(readStat), "Git metadata changed during read");
      bytes = buffer.subarray(0, size);
    } finally { if (fd !== undefined) closeSync(fd); }
    need(stable(lstatSync(indexPath, { bigint: true })), "Git metadata replaced during read");
    return { bytes, stat };
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Git metadata disappeared during read", { cause: error });
    throw error;
  }
}

function attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git) {
  if (!sha(base) || !sha(target)) return null;
  const store = verifiedStore(workspace);
  if (!store) return null;
  const names = new Set([...oldTree.keys(), ...newTree.keys()]);
  const attributes = ".gitattributes";
  if ([...names].some((name) => !relative(name) || name.split("/").at(-1) === attributes)) return null;
  try {
    const directories = diffDirectories(workspace);
    if (!directories) return null;
    const { gitDir, common } = directories;
    const { bytes: index, stat: indexStat } = readStoreFile(path.join(gitDir, "index"), 32 * 1024 * 1024);
    if (index.length < 32 || index.toString("ascii", 0, 4) !== "DIRC" || index.readUInt32BE(4) !== 2 ||
        index.readUInt32BE(8) > Math.floor((index.length - 32) / 64) ||
        !createHash("sha1").update(index.subarray(0, -20)).digest().equals(index.subarray(-20)) ||
        index.includes(Buffer.from(attributes)) || index.includes(Buffer.from("link"))) return null;
    const files = new Set([gitDir, common].map((dir) => path.join(dir, "info/attributes")));
    files.add(path.join(workspace, attributes));
    const changed = [];
    for (const name of names) {
      const before = oldTree.get(name), after = newTree.get(name);
      if (before?.oid === after?.oid && before?.mode === after?.mode) continue;
      changed.push(name);
      let dir = path.dirname(name);
      while (dir !== ".") { files.add(path.join(workspace, dir, attributes)); dir = path.dirname(dir); }
    }
    for (const file of files) {
      try { lstatSync(file); return null; } catch (error) { if (error.code !== "ENOENT" && error.code !== "ENOTDIR") return null; }
    }
    if (!changed.length || changed.length > 512 || changed.reduce((sum, name) => sum + Buffer.byteLength(name) + 1, 0) > 65536 ||
        git(workspace, "check-attr", "--all", "-z", "--", ...changed).length) return null;
    return `${store}:${indexStat.dev}:${indexStat.ino}:${indexStat.size}:${indexStat.mtimeNs}:${indexStat.ctimeNs}`;
  } catch { return null; }
}

export function reviewDiff(workspace, args, base, target, oldTree, newTree, verifiedStore, git) {
  const store = attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git);
  const key = store && `${store}\0${JSON.stringify(args)}`;
  const cached = snapshotGitBytes(key);
  if (cached) return cached;
  const bytes = git(workspace, ...args);
  if (key && attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git) === store) snapshotGitBytes(key, bytes);
  return bytes;
}

export function worktreeGitArgs(workspace, platform = process.platform, readPointer = (file) => {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat || stat.isDirectory()) return "";
  need(stat.isFile() && stat.size <= 4096, "Invalid worktree Git pointer");
  return utf8(readFileSync(file));
}) {
  if (platform !== "win32") return [];
  const pointer = readPointer(path.win32.join(workspace, ".git"));
  if (!pointer.startsWith("gitdir: /")) return [];
  const match = /^gitdir: \/mnt\/([a-z])\/([^\r\n]+)\r?\n?$/i.exec(pointer);
  need(match && match[2].split("/").every((part) => part && part !== "." && part !== ".." &&
    !/[\\:*?"<>|\x00-\x1f]/.test(part)), "Unsupported WSL worktree Git pointer");
  const directory = match[1].toUpperCase() + ":\\" + match[2].replaceAll("/", "\\");
  return ["--git-dir", directory, "--work-tree", workspace];
}

export const launchSource = `import { spawn } from "node:child_process";
import { closeSync, openSync, readFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
const { executable, args, cwd, environment, probe } = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (probe) {
  const denied = (operation, hidden = false, allowed) => {
    try {
      const result = operation();
      if (allowed?.(result)) return;
    } catch (error) {
      if (["EACCES", "EPERM", "EROFS"].includes(error.code) || hidden && error.code === "ENOENT") return;
      throw error;
    }
    throw new Error("Sandbox allowed a prohibited operation");
  };
  for (const file of probe.writes) {
    closeSync(openSync(file, "r"));
    denied(() => closeSync(openSync(file, "r+")));
  }
  for (const file of probe.creates) {
    let created;
    try { denied(() => { created = openSync(file, "wx", 0o600); }); }
    finally {
      if (created !== undefined) {
        closeSync(created);
        unlinkSync(file);
      }
    }
  }
  denied(() => closeSync(openSync(probe.outside, "r")), true);
  for (const profile of probe.profiles) denied(() => readdirSync(profile), true);
  for (const { profile, stub, siblings } of probe.boundedProfiles ?? []) {
    denied(() => readdirSync(profile), true, entries =>
      stub === "packages" && entries.length === 1 && entries[0] === stub);
    for (const sibling of siblings) {
      denied(() => closeSync(openSync(sibling, "r")), true);
      denied(() => statSync(sibling), true);
      denied(() => readdirSync(sibling), true);
    }
  }
  process.stdout.write("review-sandbox-verified");
} else {
  const child = spawn(executable, args, { cwd, env: { ...process.env, ...environment }, shell: false,
    stdio: "inherit", windowsHide: true });
  child.on("error", (error) => { process.stderr.write(String(error.code)); process.exitCode = 1; });
  child.on("exit", (code) => { process.exitCode = code ?? 1; });
}
`;

export function safeReport(value, redactions = []) {
  need(typeof value === "string" && value.length > 0 && Buffer.byteLength(value) <= replyLimit, "Invalid native review report length");
  const report = value.replaceAll("\r\n", "\n");
  scanExport("native.txt", Buffer.from(report));
  need(redactions.every((sensitive) => !sensitive || !report.includes(sensitive)) &&
    !/(?:\b[A-Za-z]:[\\/]|(?:^|[\s"'(=])\/(?:home|Users|private|tmp|var|mnt|root)\/)/m.test(report),
  "Native review report exposed a host path or environment value");
  return report;
}

function exactPacketPath(value, cwd, paths) {
  for (const name of paths) if (value === path.join(cwd, name) || value === name || value === "./" + name) {
    return "/review/" + name;
  }
  throw new Error("Native Read targeted an unassigned path");
}

const claudeAdvisoryTypes = new Set(["rate_limit_event", "tool_progress", "tool_use_summary"]);
const claudeAdvisorySystemSubtypes = new Set([
  "api_retry", "away_summary", "checkpoint_done", "compact_boundary", "file_snapshot",
  "informational", "instruction_size_warning", "notification", "per_turn_effort_changed",
  "post_turn_summary", "session_metadata", "session_state_changed", "session_title_changed", "status",
  "turn_duration", "turn_starting", "ui_focus", "ui_invalidate", "ui_log", "ui_notify",
  "ui_notify_cancel", "ui_panes", "ui_placed", "ui_scroll", "ui_status", "ui_toast", "vcs_state_changed",
]);
const pick = (record, keys) => Object.fromEntries(keys.map((key) => [key, record[key]]));

function sanitizeClaude(events, cwd, paths, redactions) {
  return events.flatMap((event) => {
    const { type, subtype, session_id, parent_tool_use_id } = event;
    const common = { type, subtype, session_id, parent_tool_use_id };
    if (type === "system" && subtype === "init") {
      need(event.cwd === cwd, "Native reviewer ran in an unexpected directory");
      return [{ ...common, cwd: "/review", ...pick(event, [
        "tools", "mcp_servers", "skills", "slash_commands", "plugins", "permissionMode", "claude_code_version", "model",
      ]) }];
    } else if (type === "assistant") {
      const { id, model, content } = event.message;
      need(Array.isArray(content), "Missing Claude assistant content");
      return [{ ...common, message: { id, model, content: content.map((block) => {
        if (block.type === "thinking") return { type: block.type, thinking: "", signature: "" };
        if (block.type === "redacted_thinking") return { type: block.type, data: "redacted" };
        if (block.type === "text") return { ...block, text: safeReport(block.text, redactions) };
        fields(block.input, ["file_path"], "whole-file Read");
        return { ...block, input: { file_path: exactPacketPath(block.input.file_path, cwd, paths) } };
      }) } }];
    } else if (type === "user") {
      const { type: resultType, file } = event.tool_use_result ?? {};
      need(file, "Missing Read evidence");
      return [{ ...common, isSynthetic: event.isSynthetic, message: { content: event.message?.content },
        tool_use_result: { type: resultType, file: { ...file, filePath: exactPacketPath(file.filePath, cwd, paths) } } }];
    } else if (type === "result") {
      return [{ ...common, ...pick(event, ["is_error", "permission_denials", "num_turns", "total_cost_usd"]),
        result: safeReport(event.result, redactions) }];
    } else if (type === "system" && subtype === "thinking_tokens") {
      return [{ ...common, ...pick(event, ["estimated_tokens", "estimated_tokens_delta"]) }];
    } else if ((claudeAdvisoryTypes.has(type) || (type === "system" && claudeAdvisorySystemSubtypes.has(subtype))) && !parent_tool_use_id) {
      need(session_id === undefined || session_id === events[0]?.session_id, "Unexpected Claude advisory session");
      return [];
    } else {
      throw new Error("Unexpected Claude stream event");
    }
  });
}

export function sanitizeNative({ stdout, format, cwd, files, redactions = [], launch, maxBudgetUsd, proofLevel }) {
  const { session, runtime, process, maxTurns } = launch;
  const excludesRedactions = (output) => redactions.every((value) => !value || !output.includes(value));
  if (format === "claude-read") {
    const paths = [...files.keys()];
    const events = sanitizeClaude(jsonl(stdout), cwd, paths, redactions);
    const normalized = Buffer.concat(events.map(jsonBytes));
    need(excludesRedactions(normalized),
      "Native structured output exposed a host path or environment value");
    auditClaudeStream({ ...process, stdout: normalized }, {
      ...runtime, session, direct: true, maxBudgetUsd, proofLevel, maxTurns,
    }, paths, false, files);
    return normalized;
  }
  const observed = format === "text" ? { answer: utf8(stdout), nativeSession: null } :
    reviewAnswer(jsonl(stdout), format, { cwd, session });
  const { nativeSession, answer } = observed;
  if (format === "agy-json" && runtime.authenticationMode === "native-home")
    need(uuid(nativeSession), "Missing Antigravity conversation identifier");
  need(nativeSession === null || /^[a-zA-Z0-9_.-]{1,128}$/.test(nativeSession), "Invalid native session identifier");
  need(!nativeSession || excludesRedactions(nativeSession),
    "Native session exposed a host path or environment value");
  need(boundModel(observed, runtime.model), "Native reviewer model differs");
  const projected = Buffer.concat(evidenceForReport(format, { ...observed, answer: safeReport(answer, redactions) }).map(jsonBytes));
  need(excludesRedactions(projected), "Native structured output exposed an environment value");
  return projected;
}


export function zeroRecords(bytes) {
  const source = utf8(bytes);
  need(!source || source.endsWith("\0"), "Incomplete Git inventory");
  return source ? source.slice(0, -1).split("\0") : [];
}

export function citationPatchMatches(patch, originalLine, original, image, { line, disposition, evidence }) {
  let mapped = originalLine;
  for (const [, oldAt, oldLength = "1", newAt, newLength = "1"] of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const oldCount = Number(oldLength), newCount = Number(newLength);
    const oldStart = Number(oldAt) + (oldCount === 0 ? 1 : 0), newStart = Number(newAt);
    if (originalLine < oldStart) break;
    if (originalLine >= oldStart + oldCount) {
      mapped += newCount - oldCount;
      continue;
    }
    if (disposition !== "fixed") return false;
    if (newCount === 0) return line === newStart || line === newStart + 1;
    const replacement = utf8(image).split("\n").slice(newStart - 1, newStart - 1 + newCount);
    return line >= newStart && line < newStart + newCount &&
      !replacement.includes(original);
  }
  return disposition === "unfounded" && line === mapped && evidence === original.trim() &&
    utf8(image).split("\n")[mapped - 1] === original;
}

export function citationPacket(packets, name) {
  return packets.findIndex((packet) => packet.paths.includes(name));
}

export function citationPostimage(prepared, file) {
  const target = "target/" + file;
  return prepared.files.has(target) ? target : "base/" + file;
}

export function checkCitationCoverage(pending, prepared, observations, dispositionMatches) {
  const warnings = new Map(pending.map((entry) => [entry.warning.id, entry]));
  const checked = new Set();
  for (const [index, item] of observations.entries()) {
    for (const check of item.receipt?.citationChecks ?? []) {
      const entry = warnings.get(check.id);
      const finding = entry?.warning.finding;
      const original = finding?.path;
      const canonical = original?.startsWith("/review/target/") ? original.slice("/review/target/".length) : original;
      const name = citationPostimage(prepared, check.path);
      const image = prepared.files.get(name);
      const deletion = name.startsWith("base/");
      need(canonical === check.path && !checked.has(check.id) && image &&
        (!deletion || check.disposition === "fixed") &&
        citationPacket(prepared.manifest.packets, name) === index, "Citation check is not backed by its assigned postimage or deletion preimage");
      checked.add(check.id);
      const excerpt = utf8(image).split("\n")[check.line - 1]?.trim();
      if (excerpt === check.evidence &&
          dispositionMatches(entry.origin, { ...finding, path: canonical }, check, image, deletion)) warnings.delete(check.id);
    }
  }
  return [...warnings.values()];
}

const archiveRoot = "openspec/changes/archive/";
const same = (a, b) => Boolean(a && b && a.oid === b.oid && a.mode === b.mode);
const regular = (entry) => ["100644", "100755"].includes(entry?.mode);
const under = (entries, prefix) => [...entries.keys()].filter((name) => name.startsWith(prefix));

function archivePrefixes(entries, change) {
  const prefixes = new Set();
  for (const name of under(entries, archiveRoot)) {
    const directory = name.slice(archiveRoot.length).split("/", 1)[0];
    if (directory !== change && (directory.length !== change.length + 11 || directory.slice(10) !== "-" + change)) continue;
    const date = directory.slice(0, -(change.length + 1));
    const parsed = new Date(date + "T00:00:00.000Z");
    const prefix = archiveRoot + directory + "/";
    need(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(+parsed) &&
      parsed.toISOString().slice(0, 10) === date && name.startsWith(prefix), "Noncanonical archive change path");
    prefixes.add(prefix);
  }
  return [...prefixes];
}

// Logically map to the active coordinates only after verifying the exact move.
export function relocatedPlan({ change, targetTree, baseTree, frozenTree, predecessor, additions }) {
  const active = planningPrefix(change);
  const archives = archivePrefixes(targetTree, change);
  if (!archives.length) return targetTree;
  need(archives.length === 1 && !under(targetTree, active).length &&
    !archivePrefixes(frozenTree, change).length, "Ambiguous active/archive planning inventory");
  const archive = archives[0];
  const before = predecessor();
  for (const source of [before, baseTree]) {
    need(!archivePrefixes(source, change).length && under(source, active).length > 0,
      "Missing verified active archive predecessor");
    for (const name of new Set([...source.keys(), ...targetTree.keys()])) {
      if (same(source.get(name), targetTree.get(name))) continue;
      need(relative(name), "Unsafe archive diff path");
      if (name.startsWith(active)) {
        const entry = source.get(name);
        need(regular(entry) && same(entry, targetTree.get(archive + name.slice(active.length))),
          "Archive move changed or omitted a file's bytes or mode");
      } else if (name.startsWith(archive)) {
        const suffix = name.slice(archive.length);
        const entry = targetTree.get(name);
        need(same(source.get(active + suffix), entry) ||
          (entry?.mode === "100644" && /^evidence\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.json$/.test(suffix) && additions(name, entry)),
          "Unexpected archive addition or changed bytes or mode");
      } else throw new Error("Archive target is not a record-only diff");
    }
  }
  return new Map([...targetTree].map(([name, entry]) =>
    [name.startsWith(archive) ? active + name.slice(archive.length) : name, entry]));
}

export function parseNativeReviewFindings(lines) {
  const parsed = [];
  for (const line of lines) {
    const m = line.match(/^(critical|high|medium|low)\s+([^\s:]+):(\d+)\s+([^;]+);\s*([^;]+);\s*(.+)$/i);
    if (!m) continue;
    const [, severity, file, lineNumber, impact, trigger, remedy] = m;
    parsed.push({ severity: severity.toLowerCase(), path: file.trim(), line: Number(lineNumber),
      impact: impact.trim(), trigger: trigger.trim(), remedy: remedy.trim() });
  }
  return parsed;
}

const reviewSnapshots = new AsyncLocalStorage();

export function withReviewGitSnapshot(operation) {
  if (reviewSnapshots.getStore()) return operation();
  const snapshot = { roots: new Map(), reads: new Map(), bytes: 0 };
  return reviewSnapshots.run(snapshot, async () => {
    try { return await operation(); }
    finally { snapshot.roots.clear(); snapshot.reads.clear(); snapshot.bytes = 0; }
  });
}

export const reviewGitRoots = () => reviewSnapshots.getStore()?.roots;

export function snapshotGitBytes(key, bytes) {
  const snapshot = reviewSnapshots.getStore();
  if (!snapshot || !key) return;
  const { reads } = snapshot;
  const previous = reads.get(key);
  const keyBytes = Buffer.byteLength(key);
  if (bytes === undefined) return previous && Buffer.from(previous);
  const charge = keyBytes + bytes.length;
  if (charge > 32 * 1024 * 1024) return;
  if (previous) snapshot.bytes -= keyBytes + previous.length;
  reads.delete(key);
  reads.set(key, Buffer.from(bytes));
  snapshot.bytes += charge;
  while (reads.size > 4096 || snapshot.bytes > 32 * 1024 * 1024) {
    const [oldest, value] = reads.entries().next().value;
    snapshot.bytes -= Buffer.byteLength(oldest) + value.length;
    reads.delete(oldest);
  }
}

export function readReviewBlobBatch(requests, format, run, recheck, byteLimit) {
  const oidLength = format === "sha1" ? 40 : format === "sha256" ? 64 : 0;
  const results = new Map();
  let remaining = byteLimit;
  need(remaining >= 0, "Export byte or file limit exceeded");
  const oidPattern = /^[0-9a-f]+$/;
  for (const [oid, limit] of requests) {
    need(oid.length === oidLength && oidPattern.test(oid) && Number.isSafeInteger(limit) &&
      limit >= 0,
      "Expected bounded literal Git blob identity");
  }
  const oids = [...requests.keys()];
  for (let start = 0; start < oids.length; start += 512) {
    const chunk = oids.slice(start, start + 512);
    recheck();
    const input = chunk.join("\n") + "\n";
    const headerLimit = chunk.length * 128;
    const headers = run("--batch-check", Buffer.from(input), headerLimit);
    let offset = 0;
    let total = 0;
    const inventory = chunk.map(oid => {
      const end = headers.indexOf(10, offset);
      need(end >= offset && end - offset < 128, "Malformed Git batch inventory");
      const line = headers.subarray(offset, end);
      offset = end + 1;
      const match = /^([0-9a-f]+) blob (0|[1-9][0-9]*)$/.exec(line.toString("latin1"));
      need(match?.[1] === oid && match[0].length === line.length, "Invalid Git batch object");
      const size = Number(match[2]);
      need(Number.isSafeInteger(size) && size <= requests.get(oid), "Whole-file export limit exceeded");
      remaining -= size;
      need(remaining >= 0, "Export byte or file limit exceeded");
      total += size;
      return { oid, size, line };
    });
    need(offset === headers.length, "Unexpected Git batch inventory");
    recheck();
    const body = run("--batch", Buffer.from(input), total + headerLimit);
    recheck();
    let position = 0;
    for (const { oid, size, line } of inventory) {
      const end = position + line.length;
      need(body.subarray(position, end).equals(line) && body[end] === 10, "Invalid Git batch body header");
      const bytes = body.subarray(end + 1, end + 1 + size);
      position = end + 1 + size;
      need(body[position++] === 10, "Incomplete Git batch object");
      need(createHash(format).update(`blob ${size}\0`).update(bytes).digest("hex") === oid,
        "Git batch object content differs");
      results.set(oid, Buffer.from(bytes));
    }
    need(position === body.length, "Unexpected Git batch output");
  }
  return results;
}

const simpleGitKeys = { core: ["hookspath"], user: null, commit: [], remote: ["url", "fetch"], branch: ["remote", "merge"] };
const gitBooleanKeys = {
  core: ["filemode", "logallrefupdates", "ignorecase", "symlinks", "precomposeunicode"],
  commit: ["gpgsign"],
};

export function simpleGitConfig(config) {
  let section = "", format = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([A-Za-z][A-Za-z0-9.-]*)(?: "[A-Za-z0-9._/-]+")?\]$/.exec(line);
    if (header) { section = header[1].toLowerCase(); if (!Object.hasOwn(simpleGitKeys, section)) return false; continue; }
    const item = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*([^\\"#;]*)$/.exec(line);
    if (!section || !item || /[\x00-\x1f\u007f]/.test(item[2])) return false;
    const key = item[1].toLowerCase(), value = item[2].trim().toLowerCase();
    const boolean = value === "true" || value === "false";
    if (section === "core" && key === "repositoryformatversion") {
      if (value !== "0") return false;
      format = true;
    } else if (section === "core" && key === "bare") {
      if (value !== "false") return false;
    } else if (section !== "user" && !simpleGitKeys[section].includes(key) &&
      !(boolean && gitBooleanKeys[section]?.includes(key))) return false;
  }
  return format;
}

// Canonical frozen plan digest uses the same length framing as change-guard.
// Once frozen, task progress may change only real task checkboxes.
export function normalizeTasks(source, onTask = () => {}) {
  let fence = null;
  let comment = false;
  let count = 0;
  const bom = source.startsWith("\ufeff") ? "\ufeff" : "";
  const normalized = (source.slice(bom.length).match(/[^\n]*\n|[^\n]+$/g) ?? []).map((line) => {
    const body = line.replace(/\r?\n$/, "");
    const quote = /^(?: {0,3}> ?)*/.exec(body)[0];
    const content = body.slice(quote.length);
    const marker = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(content);
    if (fence) {
      if (marker && marker[2][0] === fence[0] && marker[2].length >= fence.length && !marker[3].trim()) fence = null;
      return line;
    }
    if (marker && !(marker[2][0] === "`" && marker[3].includes("`"))) { fence = marker[2]; return line; }
    if (comment) { if (content.includes("-->")) comment = false; return line; }
    if (content.startsWith("<!--")) { comment = !content.slice(4).includes("-->"); return line; }
    need(!/^(?: {4,}|\t)/.test(content) || !/^(?:[-*+]|\d{1,9}[.)])[ \t]+\[/.test(content.trimStart()), "Ambiguous task line");
    const task = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+)\[([^\]]*)\](.*)$/.exec(content);
    if (!task) return line;
    const [, indent, bullet, spacing, state, rest] = task;
    const checkbox = /^[ xX]$/.test(state);
    if (!checkbox && state.trim().length > 1 && /^[([]/.test(rest)) return line;
    need(checkbox && (!rest || /^[ \t]/.test(rest)), "Invalid task checkbox");
    count++;
    onTask(/^[ \t]+(\d+\.\d+)(?=\s|$)/.exec(rest)?.[1] ?? null, state.toLowerCase() === "x", state);
    return `${quote}${indent}${bullet}${spacing}[ ]${rest}${line.slice(body.length)}`;
  }).join("");
  need(!fence && !comment && count > 0, "Invalid frozen task file");
  return Buffer.from(bom + normalized);
}

// Prepare both commands before the first launch. The packet runner repeats
// the executable, disposable copy, environment and export checks at launch.
export function prepareCritiqueRunner({ buildPrompt, ...options }, { runDirectPacket, directAdapter, invocation, checkCommandLimit }) {
  const { config, expect, prepared, session, request } = options;
  const { reviewer, tokenLimit, maxBudgetUsd, proofLevel } = config;
  const files = new Map(prepared.manifest.packets[0].paths.map(name => [name, prepared.files.get(name)]));
  const maxTurns = tokenLimit && reviewer.client === "claude" ? Math.min(128, tokenLimit.maxRequests) : undefined;
  const { transport } = directAdapter(reviewer, session, maxBudgetUsd, proofLevel, config.authentication, maxTurns);
  const prompt = buildPrompt([...files.keys()], transport, proofLevel);
  const command = invocation({ config, session, prompt, files, cwd: "packet", promptFile: "prompt.txt",
    environmentRootsSha256: expect.runtime.environmentRootsSha256, maxTurns });
  if (tokenLimit) checkCommandLimit(command, tokenLimit, reviewer, session, maxBudgetUsd, proofLevel, files, prompt);
  return async (signal, deadline) => {
    const { launch, stdout, costTelemetry } = await runDirectPacket({
      ...options, prompt, signal, index: 0, begin: () => Math.floor(deadline - performance.now()),
    });
    const proc = launch.process;
    need(proc.quiescent === true && proc.outcome === "exit" && proc.code === 0 && proc.signal === null &&
      launch.session === session && launch.invocationSha256 === command.fingerprint &&
      launch.before?.head === request.snapshot.target && launch.copyBefore && launch.copyAfter &&
      launch.exportBefore && launch.exportAfter && jsonBytes(launch.before).equals(jsonBytes(launch.after)) &&
      !launch.diagnostic, "Unproved critique containment, output or process settlement");
    const { format } = command;
    let answer, nativeSession;
    if (format === "claude-read") {
      answer = auditClaudeStream({ ...proc, stdout }, { ...expect.runtime, session, direct: true,
        maxBudgetUsd, proofLevel, maxTurns }, [...files.keys()], false, files);
      nativeSession = session;
    } else {
      const events = jsonl(stdout);
      if (format === "text") {
        need(events.length === 1, "Ambiguous critique output");
        answer = events[0].report;
        nativeSession = null;
      } else {
        ({ answer, nativeSession } = reviewAnswer(events, format, { cwd: "/review", session }));
      }
    }
    return { answer, nativeSession, telemetry: costTelemetry, observation: launch.before };
  };
}

// Run before sanitizeClaude discards advisory rate_limit_event frames.
export function quotaProof(proc, launch, cwd) {
  if (proc.outcome !== "exit" || !proc.quiescent || proc.signal !== null || !nonnegativeInteger(proc.code) ||
      proc.stderr.length) return;
  try { return quotaFrames(jsonl(proc.stdout), launch, cwd); }
  catch { return undefined; }
}
