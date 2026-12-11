import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectPinnedFile } from "./agent-configuration.mjs";
import { resolveNativePython } from "./agent-discovery.mjs";
import { fields, jsonBytes, need, parseStrictJson, relative, replyLimit, scanExport, sha, text, utf8, uuid } from "./review-inputs.mjs";
import { snapshotGitBytes } from "./worker-handoff.mjs";

const helper = fileURLToPath(new URL("./review-direct-supervisor.py", import.meta.url));
const stdoutLimit = 4 * 1024 * 1024;
const stderrLimit = 128 * 1024;
export const reviewBackends = Object.freeze({ linux: "linux-subreaper", win32: "windows-job", darwin: "macos-no-fork" });
export const unavailableProcess = Object.freeze({ code: null, signal: null, outcome: "supervisor-failed", quiescent: false });
const helperEnv = () => process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : { PATH: "/usr/bin:/bin" };

export function supervisorScriptPath(script, platform = process.platform) {
  return platform === "win32" && script.length >= 240 ? path.win32.toNamespacedPath(script) : script;
}

export function supervisorWorkingDirectory(cwd, platform = process.platform) {
  // Legacy Windows tools accept a plain cwd through 258 characters.
  return platform === "win32" && cwd.length >= 259 ? path.win32.toNamespacedPath(cwd) : cwd;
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
  if (signal?.aborted) return { ...unavailableProcess, outcome: "canceled", quiescent: true, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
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
    const fallback = () => ({ ...unavailableProcess, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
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
    child.on("error", () => resolve(fallback()));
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
          (result.code === null || (Number.isSafeInteger(result.code) && result.code >= 0)) &&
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
        resolve(fallback());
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
  if (!store || [...oldTree.keys(), ...newTree.keys()].some(name => !relative(name) || name.split("/").at(-1) === ".gitattributes")) return null;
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
    let index, fd;
    try {
      fd = openSync(indexPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const opened = fstatSync(fd, { bigint: true });
      if (opened.dev !== indexStat.dev || opened.ino !== indexStat.ino || opened.size !== indexStat.size) return null;
      index = Buffer.alloc(Number(indexStat.size));
      let offset = 0;
      while (offset < index.length) { const n = readSync(fd, index, offset, index.length - offset, null); if (!n) return null; offset += n; }
      const readStat = fstatSync(fd, { bigint: true });
      if (readStat.size !== indexStat.size || readStat.mtimeNs !== indexStat.mtimeNs || readStat.ctimeNs !== indexStat.ctimeNs) return null;
    } finally { if (fd !== undefined) closeSync(fd); }
    const indexAfter = lstatSync(indexPath, { bigint: true });
    if (index.length < 32 || index.toString("ascii", 0, 4) !== "DIRC" || index.readUInt32BE(4) !== 2 ||
        index.readUInt32BE(8) > Math.floor((index.length - 32) / 64) ||
        !createHash("sha1").update(index.subarray(0, -20)).digest().equals(index.subarray(-20)) ||
        index.includes(Buffer.from(".gitattributes")) || index.includes(Buffer.from("link")) ||
        indexStat.dev !== indexAfter.dev || indexStat.ino !== indexAfter.ino || indexStat.size !== indexAfter.size ||
        indexStat.mtimeNs !== indexAfter.mtimeNs || indexStat.ctimeNs !== indexAfter.ctimeNs) return null;
    const files = new Set([path.join(gitDir, "info/attributes"), path.join(common, "info/attributes"), path.join(workspace, ".gitattributes")]);
    const changed = [];
    for (const name of new Set([...oldTree.keys(), ...newTree.keys()])) {
      if (oldTree.get(name)?.oid === newTree.get(name)?.oid && oldTree.get(name)?.mode === newTree.get(name)?.mode) continue;
      changed.push(name);
      let dir = path.dirname(name);
      while (dir !== ".") { files.add(path.join(workspace, dir, ".gitattributes")); dir = path.dirname(dir); }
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

function nativeWorktreeResult(stdout, format, session) {
  const output = utf8(stdout).trim();
  if (format === "text") return { answer: output, session };
  if (format === "claude-json") {
    const report = parseStrictJson(Buffer.from(output));
    const value = Array.isArray(report) ? report.at(-1) : report;
    const init = Array.isArray(report) ? report[0] : null;
    if (init) {
      need(init.type === "system" && init.subtype === "init" && init.session_id === session &&
        report.filter((event) => event.type === "result").length === 1 &&
        report.every((event) => !event.session_id || event.session_id === session),
      "Claude review stream has inconsistent session evidence");
    }
    need(value.type === "result" && value.subtype === "success" && value.is_error === false &&
      value.session_id === session && !value.permission_denials?.length, "Claude returned an unsuccessful review");
    return { answer: value.result, session, turns: value.num_turns, cost: value.total_cost_usd,
      model: init?.model ?? Object.keys(value.modelUsage ?? {})[0] };
  }
  const events = output.split(/\r?\n/).map((line) => parseStrictJson(Buffer.from(line)));
  const first = events[0], last = events.at(-1);
  need(!events.some((event) => ["error", "turn.failed"].includes(event.type)), "Native review stream reported an error");
  if (format === "codex-json") {
    const answers = events.filter(({ type, item }) => type === "item.completed" && item?.type === "agent_message");
    const threads = events.filter(({ type }) => type === "thread.started");
    need(threads.length === 1 && first === threads[0] && last.type === "turn.completed" && answers.length,
      "Codex review stream is incomplete");
    return { answer: answers.at(-1).item.text, session: first.thread_id,
      turns: events.filter(({ type }) => type === "turn.completed").length };
  }
  if (format === "agy-json") {
    need(first.event === "init" && last.event === "result" && last.result?.status === "SUCCESS" &&
      last.result.conversation_id === first.conversation_id, "AgY review stream is incomplete");
    return { answer: last.result.response, session: first.conversation_id, turns: last.result.num_turns, model: first.init?.model };
  }
  need(format === "opencode-json" && last.type === "step_finish" && last.part?.reason === "stop" &&
    events.every(({ sessionID }) => sessionID === last.sessionID), "OpenCode or Kilo review stream is incomplete");
  return { answer: events.filter(({ type, part }) => type === "text" && part?.messageID === last.part.messageID)
    .map(({ part }) => part.text).join(""), session: last.sessionID,
  turns: events.filter(({ type }) => type === "step_finish").length };
}

export function worktreeReviewReceipt({ settings, stdout, format, session, head, base }) {
  const native = nativeWorktreeResult(stdout, format, session);
  need(typeof native.session === "string" && /^[\w.-]{1,128}$/.test(native.session) &&
    (native.turns === undefined || Number.isSafeInteger(native.turns) && native.turns > 0) &&
    (native.cost === undefined || Number.isFinite(native.cost) && native.cost >= 0),
  "Native reviewer identity or telemetry is invalid");
  if (native.model !== undefined) {
    need(native.model === settings.model || native.model.startsWith(settings.model + "-") ||
      ({ opus: "claude-opus", sonnet: "claude-sonnet", haiku: "claude-haiku" })[settings.model] &&
      native.model.startsWith(`claude-${settings.model}-`), "Native reviewer model differs from the requested model");
  }
  need(typeof native.answer === "string", "Native reviewer did not return a result");
  const result = parseStrictJson(Buffer.from(native.answer.trim()));
  const { verdict, findings, coverage_limitations } = result;
  need(Array.isArray(findings) && Array.isArray(coverage_limitations) &&
    coverage_limitations.every((entry) => typeof entry === "string" && entry.trim()) &&
    verdict === (findings.length ? "findings" : "no-findings") &&
    findings.every(({ path: file, line, severity, description }) => relative(file) &&
      Number.isSafeInteger(line) && line > 0 && ["critical", "high", "medium", "low"].includes(severity) &&
      typeof description === "string" && description.trim()), "Malformed worktree review verdict");
  return { client: settings.client, model: settings.model, head, base, session_id: native.session,
    num_turns: native.turns ?? null, total_cost_usd: native.cost ?? null, is_error: false, verdict, findings, coverage_limitations };
}

const empty = (value) => Array.isArray(value) && value.length === 0;
const builtinPlugin = (plugin) => {
  if (!plugin || typeof plugin !== "object" || Array.isArray(plugin)) return false;
  const keys = Object.keys(plugin);
  return keys.length === 3 && keys.every((key) => ["name", "path", "source"].includes(key)) &&
    text(plugin.name) && plugin.path === "builtin" && plugin.source === `${plugin.name}@builtin`;
};
export const nonnegativeInteger = (value) => Number.isSafeInteger(value) && value >= 0;
const normalizedFile = (value) => value.replaceAll("\r\n", "\n").replace(/\n$/, "");
const blocks = (event) => {
  need(Array.isArray(event.message?.content) && event.message.content.length > 0 && !event.parent_tool_use_id,
    "Invalid native stream message");
  return event.message.content;
};

export function auditClaudeStream(proc, runtime, assigned, probe, files) {
  need(proc.quiescent === true && proc.outcome === "exit" && proc.code === 0 && proc.signal === null, "Native process or supervisor did not complete");
  const source = utf8(proc.stdout);
  need(source.endsWith("\n"), "Partial native stream");
  const lines = source.slice(0, -1).split("\n");
  need(lines.length >= 3 && lines.length <= 4096, "Invalid native stream size");
  const events = lines.map((line) => parseStrictJson(Buffer.from(line)));
  const init = events[0];
  const end = events.at(-1);
  need(events.every((event) => event?.session_id === runtime.session && !event.parent_tool_use_id) &&
    init.type === "system" && init.subtype === "init" && init.model === runtime.model &&
    init.claude_code_version === runtime.version && init.cwd === "/review" && init.permissionMode === "dontAsk",
    "Native stream identity mismatch");
  need(Array.isArray(init.tools) && init.tools.length === 1 && init.tools[0] === "Read" &&
    [init.mcp_servers, init.skills, init.slash_commands].every(empty) &&
    Array.isArray(init.plugins) && init.plugins.every(builtinPlugin) &&
    (init.agents === undefined || (Array.isArray(init.agents) && init.agents.every(text))), "Unexpected native startup inventory");
  need(end.type === "result" && end.subtype === "success" && end.is_error === false &&
    empty(end.permission_denials) && typeof end.result === "string" && end.result.length > 0 &&
    Buffer.byteLength(end.result) <= replyLimit &&
    Number.isSafeInteger(end.num_turns) && end.num_turns > 0 && end.num_turns <= (runtime.maxTurns ?? 128) &&
    (end.total_cost_usd === undefined || typeof end.total_cost_usd === "number" &&
      Number.isFinite(end.total_cost_usd) &&
      end.total_cost_usd >= 0 && end.total_cost_usd <= (runtime.direct ? runtime.maxBudgetUsd ?? Infinity : runtime.maxBudgetUsd ?? 1)),
    "Invalid terminal native stream result");
  const paths = new Set(assigned.map((name) => "/review/" + name));
  const pending = new Map();
  const usedIds = new Set();
  const seenPaths = new Set();
  const turnPaths = new Set();
  let activeMessageId;
  let finalText = [];
  for (const event of events.slice(1, -1)) {
    if (event.type === "system" && event.subtype === "thinking_tokens") {
      fields(event, ["type", "subtype", "session_id", "estimated_tokens", "estimated_tokens_delta"],
        "native thinking advisory", ["uuid", "user_message_uuid"]);
      need(nonnegativeInteger(event.estimated_tokens) && nonnegativeInteger(event.estimated_tokens_delta) &&
        event.estimated_tokens_delta <= event.estimated_tokens &&
        [event.uuid, event.user_message_uuid].every((value) => value === undefined || text(value)),
      "Invalid native thinking advisory");
    } else if (event.type === "assistant") {
      const { id: messageId, model } = event.message ?? {};
      const sameMessage = typeof messageId === "string" && messageId.length > 0 && messageId === activeMessageId;
      need((pending.size === 0 || sameMessage) && (model === undefined || model === runtime.model),
        "Unexpected native stream assistant turn");
      if (!sameMessage) {
        activeMessageId = messageId;
        finalText = [];
        turnPaths.clear();
      }
      for (const block of blocks(event)) {
        if (block.type === "text") {
          fields(block, ["type", "text"], "native text", ["citations"]);
          need(typeof block.text === "string" && !block.citations?.length, "Invalid native text");
          finalText.push(block.text);
          continue;
        }
        if (block.type === "thinking") {
          fields(block, ["type", "thinking", "signature"], "native thinking block");
          need(typeof block.thinking === "string" && typeof block.signature === "string", "Invalid native thinking block");
          continue;
        }
        if (block.type === "redacted_thinking") {
          fields(block, ["type", "data"], "native redacted thinking block");
          need(text(block.data), "Invalid native redacted thinking block");
          continue;
        }
        fields(block, ["type", "id", "name", "input"], "native Read", ["caller"]);
        if (block.caller !== undefined) {
          fields(block.caller, ["type"], "native Read caller");
          need(block.caller.type === "direct", "Unexpected native Read caller");
        }
        fields(block.input, ["file_path"], "whole-file Read");
        const pathname = block.input.file_path;
        need(!probe && block.type === "tool_use" && block.name === "Read" && text(block.id) &&
          !usedIds.has(block.id) && paths.has(pathname), "Unexpected native Read");
        need(runtime.maxTurns === undefined || runtime.proofLevel === "receipt-only" || !turnPaths.has(pathname),
          "Duplicate whole-file Read in one bounded Claude turn");
        turnPaths.add(pathname);
        usedIds.add(block.id);
        pending.set(block.id, pathname);
      }
    } else if (event.type === "user") {
      const results = blocks(event);
      need(results.length === 1 && !event.isSynthetic, "Unpaired native Read result");
      const [block] = results;
      fields(block, ["type", "tool_use_id", "content"], "native Read result", ["is_error"]);
      const pathname = pending.get(block.tool_use_id);
      const metadata = event.tool_use_result;
      fields(metadata, ["type", "file"], "native Read metadata");
      const { file } = metadata;
      fields(file, ["filePath", "content", "startLine", "numLines"], "native Read file metadata", ["totalLines"]);
      const bytes = pathname && files?.get(pathname.slice("/review/".length));
      const emptyFile = bytes?.length === 0 || bytes === undefined && pathname?.endsWith(".patch");
      need(block.type === "tool_result" && pathname && [false, undefined].includes(block.is_error) &&
        typeof block.content === "string" &&
        metadata.type === "text" && file.filePath === pathname && typeof file.content === "string" &&
        file.startLine === 1 && nonnegativeInteger(file.numLines) &&
        (emptyFile ? file.numLines === 0 && file.content === "" && block.content === "" :
          file.numLines > 0 && block.content.length > 0) &&
        (file.totalLines === undefined || file.numLines === file.totalLines), "Failed or partial Read result");
      if (runtime.explicit || runtime.direct) {
        need(Buffer.isBuffer(bytes), "Missing exact exported bytes for the native Read");
        const exported = utf8(bytes);
        const content = normalizedFile(exported);
        const lines = bytes.length ? content.split("\n") : [];
        const delivered = normalizedFile(block.content);
        const numbered = delivered.split("\n");
        const forms = exported.endsWith("\n") ? [lines, [...lines, ""]] : [lines];
        const rendered = forms.some((form) => form.length === numbered.length && form.every((line, index) => {
          const match = /^ *(\d+)[\t→]([\s\S]*)$/.exec(numbered[index]);
          return match && Number(match[1]) === index + 1 && match[2] === line;
        }));
        const exactResponse = runtime.proofLevel !== "whole-file-read" || Buffer.from(file.content).equals(bytes);
        need(exactResponse && normalizedFile(file.content) === content && forms.some((form) => file.numLines === form.length) &&
          (delivered === content || rendered),
          "Native Read differs from the full exported file");
      }
      seenPaths.add(pathname);
      pending.delete(block.tool_use_id);
    } else {
      throw new Error("Unexpected native stream event");
    }
  }
  need(!pending.size && (runtime.proofLevel === "receipt-only" || paths.size === seenPaths.size) && finalText.join("") === end.result, "Native Read coverage or final stream text mismatch");
  if (probe) need(end.result === "REVIEW_PROBE_OK", "Unexpected probe result");
  return end.result;
}

export function jsonl(bytes) {
  const source = utf8(bytes).replaceAll("\r\n", "\n");
  need(source.endsWith("\n"), "Truncated native JSONL");
  const lines = source.slice(0, -1).split("\n");
  need(lines.length <= 4096, "Too many native stream events");
  return lines.map((line) => parseStrictJson(Buffer.from(line)));
}

export function safeReport(value, redactions = []) {
  need(typeof value === "string" && value.length > 0 && Buffer.byteLength(value) <= replyLimit, "Invalid native review report length");
  const report = value.replaceAll("\r\n", "\n");
  scanExport("native.txt", Buffer.from(report));
  need(redactions.every((sensitive) => !sensitive || !report.includes(sensitive)) &&
    !/(?:\b[A-Za-z]:[\\/]|(?:^|[\s"'(=])\/(?:home|Users|private|tmp|var|mnt|root)\/)/m.test(report),
  "Native review report exposed a host path or environment value");
  return report;
}

export function reviewAnswer(events, format, { cwd, session } = {}) {
  const first = events[0];
  const last = events.at(-1);
  if (format === "codex-json") {
    const threads = events.filter((event) => event.type === "thread.started");
    const answers = events.filter((event) => event.type === "item.completed" && event.item?.type === "agent_message");
    need(threads.length === 1 && events[0] === threads[0] && text(threads[0].thread_id) && answers.length === 1 &&
      last.type === "turn.completed" && events.every((event) =>
        ["thread.started", "turn.started", "turn.completed", "item.started", "item.updated", "item.completed"].includes(event.type) &&
        (!event.item || ["agent_message", "reasoning"].includes(event.item.type))), "Unexpected Codex session, tool, or output");
    return { answer: answers[0].item.text, nativeSession: threads[0].thread_id };
  }
  if (format === "hermes-json") {
    need(first.type === "system" && first.subtype === "init" && text(first.session_id) &&
      last.type === "result" && last.exit_code === 0 && last.session_id === first.session_id &&
      !last.error && !last.replay_gap && events.slice(1, -1).every((event) => event.type === "text"),
    "Unexpected Hermes session, tool, or output");
    return { answer: last.text, nativeSession: first.session_id, model: first.model };
  }
  if (format === "agy-json") {
    const updates = events.slice(1, -1).map((event) => event.event === "step_update" && event.step_update);
    need(first.event === "init" && text(first.conversation_id) && last.event === "result" &&
      last.result?.status === "SUCCESS" && last.result.conversation_id === first.conversation_id &&
      last.result.num_turns === 1 && path.normalize(first.init?.cwd ?? "") === path.normalize(cwd) &&
      first.init.permission_mode === "strict" && text(first.init.model) &&
      updates.every((step) => step && step.conversation_id === first.conversation_id &&
        ["user_input", "agent_response", "checkpoint"].includes(step.step_type) && ["ACTIVE", "DONE"].includes(step.state) &&
        !Object.hasOwn(step, "tool_name") && !Object.hasOwn(step, "tool_info") && !Object.hasOwn(step, "subagent_info")) &&
      updates.filter((step) => step.step_type === "agent_response").map((step) => step.text_delta ?? "").join("") === last.result.response,
    "Unexpected Antigravity session, tool, or output");
    return { answer: last.result.response, nativeSession: first.conversation_id, model: first.init.model };
  }
  if (format === "pi-json") {
    const answers = events.filter((event) => event.type === "message_end" && event.message?.role === "assistant");
    const message = answers[0]?.message;
    const parts = (content) => Array.isArray(content) && content.every((part) => ["text", "thinking"].includes(part.type));
    need(first.type === "session" && first.id === session && path.normalize(first.cwd) === path.normalize(cwd) &&
      last.type === "agent_settled" && last.aborted === false && answers.length === 1 && message.stopReason === "stop" &&
      text(message.model) && text(message.provider) && parts(message.content) && events.slice(1, -1).every((event) =>
        ["agent_start", "turn_start", "message_start", "message_update", "message_end", "turn_end", "agent_end"].includes(event.type) &&
        (event.type !== "turn_end" || Array.isArray(event.toolResults) && event.toolResults.length === 0) &&
        (event.type !== "agent_end" || event.willRetry === false && Array.isArray(event.messages) &&
          event.messages.every((entry) => entry.role === "user" || entry.role === "assistant" && parts(entry.content))) &&
        (event.type !== "message_update" || /^(?:text|thinking)_(?:start|delta|end)$/.test(event.assistantMessageEvent?.type)) &&
        (!event.message || event.message.role === "user" || event.message.role === "assistant" && parts(event.message.content))),
    "Unexpected Pi session, model, tool, or output");
    return { answer: message.content.filter((part) => part.type === "text").map((part) => part.text).join(""),
      nativeSession: first.id, model: message.model, provider: message.provider };
  }
  const answer = events.filter((event) => event.type === "text");
  need(answer.length > 0 && text(last.sessionID) && last.type === "step_finish" && last.part?.reason === "stop" &&
    /^[a-zA-Z0-9_.-]{1,128}$/.test(last.part.messageID ?? "") &&
    answer.every((event) => event.part?.messageID === last.part.messageID) &&
    events.every((event) => ["step_start", "step_finish", "text"].includes(event.type) && event.sessionID === last.sessionID &&
      (event.type !== "text" || typeof event.part?.text === "string") &&
      (event.part?.sessionID === undefined || event.part.sessionID === last.sessionID)), "Unexpected OpenCode or Kilo session, tool, or output");
  return { answer: answer.map((event) => event.part.text).join(""), nativeSession: last.sessionID, messageId: last.part.messageID };
}

export function evidenceForReport(format, { nativeSession, model, provider, messageId, answer }) {
  switch (format) {
    case "text":
      return [{ report: answer }];
    case "codex-json":
      return [{ type: "thread.started", thread_id: nativeSession },
        { type: "item.completed", item: { type: "agent_message", text: answer } }, { type: "turn.completed" }];
    case "hermes-json":
      return [{ type: "system", subtype: "init", session_id: nativeSession, model },
        { type: "result", session_id: nativeSession, exit_code: 0, text: answer }];
    case "agy-json":
      return [{ event: "init", conversation_id: nativeSession, init: { cwd: "/review", permission_mode: "strict", model } },
        { event: "step_update", step_update: { conversation_id: nativeSession, step_type: "agent_response", state: "DONE", text_delta: answer } },
        { event: "result", result: { conversation_id: nativeSession, status: "SUCCESS", num_turns: 1, response: answer } }];
    case "pi-json":
      return [{ type: "session", id: nativeSession, cwd: "/review" },
        { type: "message_end", message: { role: "assistant", stopReason: "stop", model, provider, content: [{ type: "text", text: answer }] } },
        { type: "agent_settled", aborted: false }];
    case "opencode-json":
      return [{ type: "text", sessionID: nativeSession, part: { messageID: messageId, text: answer } },
        { type: "step_finish", sessionID: nativeSession, part: { messageID: messageId, reason: "stop" } }];
  }
}

export function boundModel(observed, model) {
  return observed.model === undefined || observed.model === model ||
    (observed.provider !== undefined && `${observed.provider}/${observed.model}` === model);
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
function sanitizeClaude(events, cwd, paths, redactions) {
  const projected = [];
  for (const event of events) {
    const { type, subtype, session_id, parent_tool_use_id } = event;
    const common = { type, subtype, session_id, parent_tool_use_id };
    if (type === "system" && subtype === "init") {
      need(event.cwd === cwd, "Native reviewer ran in an unexpected directory");
      const { tools, mcp_servers, skills, slash_commands, plugins, permissionMode, claude_code_version, model } = event;
      projected.push({ ...common, cwd: "/review", tools, mcp_servers, skills, slash_commands, plugins,
        permissionMode, claude_code_version, model });
    } else if (type === "assistant") {
      const { id, model, content } = event.message;
      need(Array.isArray(content), "Missing Claude assistant content");
      projected.push({ ...common, message: { id, model, content: content.map((block) => {
        if (block.type === "thinking") return { type: block.type, thinking: "", signature: "" };
        if (block.type === "redacted_thinking") return { type: block.type, data: "redacted" };
        if (block.type === "text") return { ...block, text: safeReport(block.text, redactions) };
        fields(block.input, ["file_path"], "whole-file Read");
        return { ...block, input: { file_path: exactPacketPath(block.input.file_path, cwd, paths) } };
      }) } });
    } else if (type === "user") {
      const { type: resultType, file } = event.tool_use_result ?? {};
      need(file, "Missing Read evidence");
      projected.push({ ...common, isSynthetic: event.isSynthetic, message: { content: event.message?.content },
        tool_use_result: { type: resultType, file: { ...file, filePath: exactPacketPath(file.filePath, cwd, paths) } } });
    } else if (type === "result") {
      const { is_error, permission_denials, num_turns, total_cost_usd } = event;
      projected.push({ ...common, is_error, permission_denials, num_turns, total_cost_usd,
        result: safeReport(event.result, redactions) });
    } else if (type === "system" && subtype === "thinking_tokens") {
      const { estimated_tokens, estimated_tokens_delta } = event;
      projected.push({ ...common, estimated_tokens, estimated_tokens_delta });
    } else if ((claudeAdvisoryTypes.has(type) || (type === "system" && claudeAdvisorySystemSubtypes.has(subtype))) && !parent_tool_use_id) {
      need(session_id === undefined || session_id === events[0]?.session_id, "Unexpected Claude advisory session");
      continue;
    } else {
      throw new Error("Unexpected Claude stream event");
    }
  }
  return projected;
}

export function sanitizeNative({ stdout, format, cwd, files, redactions = [], launch, maxBudgetUsd, proofLevel }) {
  if (format === "claude-read") {
    const events = sanitizeClaude(jsonl(stdout), cwd, [...files.keys()], redactions);
    const normalized = Buffer.concat(events.map(jsonBytes));
    need(redactions.every((value) => !value || !normalized.includes(value)),
      "Native structured output exposed a host path or environment value");
    auditClaudeStream({ ...launch.process, stdout: normalized }, {
      ...launch.runtime, session: launch.session, direct: true, maxBudgetUsd, proofLevel, maxTurns: launch.maxTurns,
    }, [...files.keys()], false, files);
    return normalized;
  }
  const observed = format === "text" ? { answer: utf8(stdout), nativeSession: null } :
    reviewAnswer(jsonl(stdout), format, { cwd, session: launch.session });
  if (format === "agy-json" && launch.runtime.authenticationMode === "native-home")
    need(uuid(observed.nativeSession), "Missing Antigravity conversation identifier");
  need(observed.nativeSession === null || /^[a-zA-Z0-9_.-]{1,128}$/.test(observed.nativeSession), "Invalid native session identifier");
  need(!observed.nativeSession || redactions.every((value) => !value || !observed.nativeSession.includes(value)),
    "Native session exposed a host path or environment value");
  need(boundModel(observed, launch.runtime.model), "Native reviewer model differs");
  const projected = Buffer.concat(evidenceForReport(format, { ...observed, answer: safeReport(observed.answer, redactions) }).map(jsonBytes));
  need(redactions.every((value) => !value || !projected.includes(value)), "Native structured output exposed an environment value");
  return projected;
}

const nonemptyText = (value) => typeof value === "string" && value.trim().length > 0;

export function parseNativeReviewFindings(lines) {
  const parsed = [];
  for (const line of lines) {
    const m = line.match(/^(critical|high|medium|low)\s+([^\s:]+):(\d+)\s+([^;]+);\s*([^;]+);\s*(.+)$/i);
    if (m) {
      parsed.push({
        severity: m[1].toLowerCase(),
        path: m[2].trim(),
        line: Number(m[3]),
        impact: m[4].trim(),
        trigger: m[5].trim(),
        remedy: m[6].trim(),
      });
    }
  }
  return parsed;
}

export function codexFinalMessage(stdout) {
  let answer = null;
  let started = false;
  let completed = false;
  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(stdout);
    for (const line of source.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (!nonemptyText(event?.type) || completed || ["error", "turn.failed"].includes(event.type)) return null;
      if (event.type === "turn.started") {
        if (started) return null;
        started = true;
      }
      if (event.type === "item.completed" && event.item?.type === "agent_message") {
        if (!started) return null;
        answer = event.item.text;
      }
      completed = event.type === "turn.completed";
    }
  } catch {
    return null;
  }
  return completed && nonemptyText(answer) ? Buffer.from(answer, "utf8") : null;
}

export function zeroRecords(bytes) {
  const source = utf8(bytes);
  need(!source || source.endsWith("\0"), "Incomplete Git inventory");
  return source ? source.slice(0, -1).split("\0") : [];
}
