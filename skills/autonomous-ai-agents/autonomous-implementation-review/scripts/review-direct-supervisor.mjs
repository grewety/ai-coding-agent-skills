import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectPinnedFile, parseStrictJson } from "./agent-configuration.mjs";
import { resolveNativePython } from "./agent-discovery.mjs";
import { need } from "./role-config.mjs";
import { fields, jsonBytes, planningPrefix, relative, replyLimit, scanExport, sha, utf8, uuid } from "./review-schemas.mjs";
import { snapshotGitBytes } from "./implementer-state.mjs";
import { auditClaudeStream, boundModel, evidenceForReport, jsonl, nonnegativeInteger, reviewAnswer } from "./review-stream-audit.mjs";
export { auditClaudeStream, boundModel, codexFinalMessage, codexThread, evidenceForReport, jsonl, nativeEvents,
  nonnegativeInteger, reviewAnswer, worktreeReviewReceipt } from "./review-stream-audit.mjs";

const helper = fileURLToPath(new URL("./review-direct-supervisor.py", import.meta.url));
const stdoutLimit = 4 * 1024 * 1024;
const stderrLimit = 128 * 1024;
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
    "Native reviewer supervisor could not establish initial process control and settlement");
  need(pin() === executableSha256, "Native supervisor executable changed during its probe");
  return { backend: reviewBackends[process.platform], executableSha256 };
}

export async function superviseReview(python, launch, { cwd, timeoutMs, signal, noFork = false },
  { start = spawn, script = helper, platform = process.platform } = {}) {
  const maximum = platform === "win32" || platform === "linux" ? 1800000 : 600000;
  need(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= maximum, "Invalid reviewer wall-clock bound");
  const emptyCapture = () => ({ ...unavailableProcess, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
  if (signal?.aborted) return { ...emptyCapture(), outcome: "canceled", quiescent: true };
  const { executable, args, env, input } = launch;
  const longCwd = platform === "win32" && cwd.length >= 259;
  const nativeCwd = supervisorWorkingDirectory(cwd, platform);
  const nativeExecutable = supervisorExecutablePath(executable, platform);
  const payload = { argv: [nativeExecutable, ...args], cwd: longCwd ? null : nativeCwd,
    env, timeoutMs, stdoutLimit, stderrLimit, noFork,
    input: Buffer.from(input).toString("base64") };
  return new Promise((resolve) => {
    const child = start(supervisorScriptPath(python, platform), ["-I", "-B", supervisorScriptPath(script, platform)], {
      cwd: nativeCwd, env: helperEnv(),
      windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
    });
    const chunks = [];
    let bytes = 0;
    const cancel = () => {
      if (!child.stdin.writableEnded) child.stdin.end("\n");
    };
    // The native helper owns termination and settlement. A wedged helper can
    // never hold the orchestrator indefinitely or establish quiescence.
    const watchdog = setTimeout(() => child.kill("SIGKILL"), timeoutMs + 15000);
    watchdog.unref();
    child.stdin.on("error", () => {}); // close below supplies the authoritative terminal observation.
    child.stdout.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > Math.ceil((stdoutLimit + stderrLimit) * 4 / 3) + 8192) cancel();
      else chunks.push(chunk);
    });
    child.on("error", () => resolve(emptyCapture()));
    child.on("close", (code) => {
      clearTimeout(watchdog);
      signal?.removeEventListener("abort", cancel);
      child.stdin.end();
      try {
        need(code === 0, "Native supervisor failed");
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
        resolve(emptyCapture());
      }
    });
    child.stdin.write(JSON.stringify(payload) + "\n");
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) cancel();
  });
}

function attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git) {
  if (!sha(base) || !sha(target)) return null;
  const store = verifiedStore(workspace);
  if (!store) return null;
  const names = new Set([...oldTree.keys(), ...newTree.keys()]);
  const attributes = ".gitattributes";
  if ([...names].some((name) => !relative(name) || name.split("/").at(-1) === attributes)) return null;
  try {
    const marker = path.join(workspace, ".git");
    let gitDir = marker;
    if (lstatSync(marker).isFile()) {
      const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readFileSync(marker, "utf8"));
      if (!match) return null;
      gitDir = path.resolve(workspace, match[1]);
    }
    let common = gitDir;
    try { common = path.resolve(gitDir, readFileSync(path.join(gitDir, "commondir"), "utf8").trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const indexPath = path.join(gitDir, "index"), indexStat = lstatSync(indexPath, { bigint: true });
    if (!indexStat.isFile() || indexStat.size > 32n * 1024n * 1024n) return null;
    const sameIndex = (stat, fields) => fields.every((key) => stat[key] === indexStat[key]);
    let index, fd;
    try {
      fd = openSync(indexPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const opened = fstatSync(fd, { bigint: true });
      if (!sameIndex(opened, ["dev", "ino", "size"])) return null;
      index = Buffer.alloc(Number(indexStat.size));
      let offset = 0;
      while (offset < index.length) { const n = readSync(fd, index, offset, index.length - offset, null); if (!n) return null; offset += n; }
      const readStat = fstatSync(fd, { bigint: true });
      if (!sameIndex(readStat, ["size", "mtimeNs", "ctimeNs"])) return null;
    } finally { if (fd !== undefined) closeSync(fd); }
    const indexAfter = lstatSync(indexPath, { bigint: true });
    if (index.length < 32 || index.toString("ascii", 0, 4) !== "DIRC" || index.readUInt32BE(4) !== 2 ||
        index.readUInt32BE(8) > Math.floor((index.length - 32) / 64) ||
        !createHash("sha1").update(index.subarray(0, -20)).digest().equals(index.subarray(-20)) ||
        index.includes(Buffer.from(attributes)) || index.includes(Buffer.from("link")) ||
        !sameIndex(indexAfter, ["dev", "ino", "size", "mtimeNs", "ctimeNs"])) return null;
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
import { closeSync, openSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
const { executable, args, cwd, environment, probe } = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (probe) {
  const denied = (operation, hidden = false) => {
    try { operation(); }
    catch (error) {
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
