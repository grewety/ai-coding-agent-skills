import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { chmod, lstat, mkdir, rename, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { hash, jsonBytes, need, parseStrictJson, separate, absolute, equal, fileLimit, fields, relative, text, utf8, uuid, git, verifiedGitRoot, reviewRepositoryRoots } from "./review-inputs.mjs";
import { piReviewer } from "./agent-role-adapters.mjs";
import { readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const ownerPrivate = (name, info) => process.platform === "win32" ? privatePath(name, info) :
  info.uid === process.getuid() && (info.mode & 0o077) === 0;

export function createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError }) {
  return function directPacket(request, expect, prepared, index, launch, stdout) {
    try {
      let runtime = expect.runtime;
      if (launch.fallback) {
        const { fallback, ...primary } = launch;
        const failed = verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index,
          launch: primary, stdout: Buffer.alloc(0), runtime, maxBudgetUsd: expect.maxBudgetUsd,
          proofLevel: expect.proofLevel, reference: "direct-cli:" + request.session });
        need(expect.fallbackRuntime && ["upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable"].includes(failed.failure) &&
          primary.process.quiescent === true && primary.process.outcome === "exit" &&
          Number.isSafeInteger(primary.process.code) && primary.process.code > 0 && primary.process.signal === null &&
          equal(primary.before, primary.after) && equal(primary.before, fallback.before) &&
          primary.exportBefore && primary.exportAfter && primary.copyBefore && primary.copyAfter &&
          uuid(fallback.session) && fallback.session !== primary.session && !fallback.fallback, "Invalid pinned fallback evidence");
        runtime = expect.fallbackRuntime;
        launch = fallback;
      }
      return verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index, launch,
        stdout, runtime, maxBudgetUsd: expect.maxBudgetUsd, proofLevel: expect.proofLevel, reference: "direct-cli:" + request.session });
    } catch (error) {
      const failure = { failure: request.mode === "approach" ? "invalid-receipt" : "receipt-invalid",
        ...(request.mode === "candidate" ? { rejection: { packet: index + 1, packetSha256: launch.inventorySha256,
          target: request.snapshot.target, session: launch.session } } : {}) };
      return expect.proofLevel ? { ...failure, reason: (request.reviewProtocol === "incremental-v1" ?
        error instanceof ReceiptFramingError : /framing|markers|preamble/.test(error.message)) ?
        "receipt-framing" : "packet-proof", ...(error instanceof ReceiptFramingError && error.nativeSession ?
          { nativeSession: error.nativeSession } : {}) } : failure;
    }
  };
}

export function pinnedFallbackRuntime(runtime, fallback) {
  need(runtime?.client === "agy" && runtime.model === "claude-opus-5-5-medium" &&
    runtime.authenticationMode === "native-home" && fallback?.client === "agy" &&
    fallback.model === "gemini-4-carbon-medium", "Invalid pinned fallback runtime");
  const result = { ...runtime, model: fallback.model };
  delete result.reasoningEffort;
  if (fallback.reasoningEffort !== undefined) result.reasoningEffort = fallback.reasoningEffort;
  return result;
}

export function collectFallbackSession(launch, sessions, priorSessions, nativeSessions, request) {
  if (!launch.fallback) return;
  const session = launch.fallback.session;
  need(!sessions.includes(session) && !priorSessions.includes(session) && !nativeSessions.has(session) &&
    ![request.worker.identity.implementerSession, request.worker.authority.authorSession,
      request.worker.authority.orchestrator].includes(session), "Reused fallback session");
  sessions.push(session);
}

export function verifyReviewContainmentPolicy(request, policy, command) {
  need(!request.containmentClassification || policy.fallbackAllowed, 'Containment policy not adopted');
  if (request.mode === 'approach' && policy.fallbackAllowed && command !== '--verify') {
    need(request.containmentClassification === 'charter-v1', 'Adopted approach review requires declared containment classification');
  }
}

// The destination is part of the independently pinned request; this helper
// never rewrites that request or reuses an unidentified directory.
export async function autoDetachedWorkspace(request, source) {
  const workspace = request.worker.identity.workspace, change = request.worker.identity.change;
  const target = request.snapshot.target, parent = path.dirname(workspace);
  need(request.mode === "candidate" && absolute(source) && absolute(workspace) && /^[a-f0-9]{40}$/.test(target) &&
    separate(source, workspace) && request.worker.evidenceRoots.every((p) => separate(p, workspace)), "Invalid automatic workspace identity");
  await verifiedGitRoot(source); await safePath(parent);
  const parentInfo = await lstat(parent);
  need(parentInfo.isDirectory() && ownerPrivate(parent, parentInfo) && (process.platform === "win32" || (parentInfo.mode & 0o777) === 0o700) &&
    reviewRepositoryRoots(source).every((root) => separate(root, workspace)), "Automatic workspace parent or separation is unsafe");
  need(utf8(git(source, "rev-parse", "--verify", target + "^{commit}")).trim() === target, "Candidate commit is unavailable");
  const marker = path.join(parent, "." + path.basename(workspace) + ".auto-detached.json");
  let existing;
  try { existing = await lstat(workspace); } catch (error) { if (error.code !== "ENOENT") throw error; }
  if (existing) {
    await safePath(workspace); await safePath(marker);
    const markerInfo = await lstat(marker), saved = parseStrictJson(await readClosed(marker, 65536));
    need(existing.isDirectory() && ownerPrivate(workspace, existing) && markerInfo.isFile() && markerInfo.nlink === 1 && ownerPrivate(marker, markerInfo) &&
      saved.workspace === workspace && saved.source === source && saved.change === change &&
      saved.device === String(existing.dev) && saved.inode === String(existing.ino) && /^[a-f0-9]{40}$/.test(saved.target) &&
      saved.attachments && Object.getPrototypeOf(saved.attachments) === Object.prototype &&
      Object.entries(saved.attachments).every(([name, sha]) => relative(name) && /^[a-f0-9]{64}$/.test(sha)),
    "Superseded workspace ownership or identity is unverified");
    await verifiedGitRoot(workspace);
    need((await lstat(path.join(workspace, ".git"))).isDirectory() &&
      utf8(git(workspace, "rev-parse", "HEAD")).trim() === saved.target &&
      utf8(git(workspace, "branch", "--show-current")).trim() === "", "Superseded workspace is not detached");
    const status = utf8(git(workspace, "status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored"));
    const rows = status ? status.split("\0").filter(Boolean) : [];
    need(rows.every((row) => row.startsWith("?? ") && Object.hasOwn(saved.attachments, row.slice(3))) &&
      rows.length === Object.keys(saved.attachments).length, "Superseded workspace contains unowned changes");
    for (const [name, expected] of Object.entries(saved.attachments))
      need(hash(await readClosed(path.join(workspace, name), fileLimit)) === expected, "Superseded attachment changed");
    const trash = path.join(parent, "openspec-trash");
    try { await mkdir(trash, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; }
    await safePath(trash); const trashInfo = await lstat(trash);
    need(trashInfo.isDirectory() && ownerPrivate(trash, trashInfo) && (process.platform === "win32" || (trashInfo.mode & 0o777) === 0o700) &&
      trashInfo.dev === existing.dev, "Quarantine is unsafe or on a different filesystem");
    const name = `obsolete-${change}-${new Date().toISOString().replace(/[-:.]/g, "")}-${randomUUID()}`;
    await rename(workspace, path.join(trash, name));
    await rename(marker, path.join(trash, name + ".json"));
  } else {
    try { await lstat(marker); throw new Error("Orphaned automatic workspace marker"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  git(source, "clone", "--no-local", "--no-checkout", "--", source, workspace);
  if (process.platform !== "win32") await chmod(workspace, 0o700);
  git(workspace, "checkout", "--detach", target);
  await verifiedGitRoot(workspace);
  need((await lstat(path.join(workspace, ".git"))).isDirectory() &&
    utf8(git(workspace, "rev-parse", "HEAD")).trim() === target &&
    !utf8(git(workspace, "status", "--porcelain=v1", "--untracked-files=all", "--ignored")).trim(), "Detached clone is not clean at the candidate");
  const attachments = {};
  for (const [name, expected] of Object.entries(request.attachments)) {
    need(relative(name), "Unsafe attachment path");
    const destination = path.join(workspace, name);
    let present = true;
    try { await safePath(destination); } catch (error) { if (error.code === "ENOENT") present = false; else throw error; }
    if (present) { need(hash(await readClosed(destination, fileLimit)) === expected, "Tracked attachment differs from request"); continue; }
    const bytes = await readClosed(path.join(source, name), fileLimit);
    need(hash(bytes) === expected, "Attachment source differs from request");
    let current = workspace;
    for (const component of name.split("/").slice(0, -1)) {
      current = path.join(current, component);
      try { await mkdir(current, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; }
      await safePath(current); need((await lstat(current)).isDirectory(), "Unsafe attachment directory");
    }
    await writeClosed(destination, bytes); attachments[name] = expected;
  }
  const info = await lstat(workspace);
  await writeFile(marker, jsonBytes({ workspace, source, change, target, device: String(info.dev), inode: String(info.ino), attachments }),
    { flag: "wx", mode: 0o600 });
  return { workspace, target, copiedAttachments: Object.keys(attachments).sort() };
}

// An attachment is redundant only when the reviewed postimage is present and
// byte-identical. Gate and targeted-fix evidence remains independently named.
export { deduplicateAttachments } from "./review-inputs.mjs";

export async function trustedJson(file, excluded, privateFile = false) {
  need(absolute(file) && excluded.every((root) => separate(file, root)), "Trusted configuration overlaps the checkout or review records");
  const bytes = await readClosed(file, 65536);
  const stat = await lstat(file);
  need(stat.isFile() && stat.nlink === 1 && (process.platform === "win32" ?
    (privateFile ? privatePath(file, stat) : trustedHostPath(file) === file) :
    (stat.mode & (privateFile ? 0o077 : 0o022)) === 0 &&
    [0, process.getuid()].includes(stat.uid)), "Untrusted configuration ownership");
  return { value: parseStrictJson(bytes), configurationSha256: hash(bytes) };
}

export function checkPacketTurns({ manifest }, maxTurns) {
  need(Number.isSafeInteger(maxTurns) && maxTurns <= 128, "Invalid maxTurns for packet review");
  need(maxTurns >= 11, "maxTurns must be at least 11 to leave a 10-turn reserve for at least 1 whole-file read");
  for (const [index, packet] of manifest.packets.entries()) {
    need(packet.paths.length <= maxTurns - 10,
      `Packet ${index + 1} requires ${packet.paths.length} whole-file reads. maxTurns ${maxTurns} allows ${maxTurns - 10} after reserve.`);
  }
}

export function reviewClock(config, count, { signal, now = () => performance.now(), wait = delay } = {}) {
  const interval = config.interPacketDelayMs ?? 0;
  const deadline = now() + (config.runTimeoutMs ?? (count + (config.schemaVersion === 3 ? 0 : 1)) * config.timeoutMs + Math.max(0, count - 1) * interval);
  function remaining() {
    signal?.throwIfAborted();
    return Math.max(0, Math.floor(deadline - now()));
  }
  return {
    remaining,
    async next(index, stop) {
      const waitSignal = signal && stop ? AbortSignal.any([signal, stop]) : signal ?? stop;
      waitSignal?.throwIfAborted();
      if (index > 0 && interval) {
        if (remaining() <= interval) return false;
        const earliest = now() + interval;
        await wait(interval, undefined, { signal: waitSignal });
        while (stop && now() < earliest) {
          await wait(Math.ceil(earliest - now()), undefined, { signal: waitSignal });
        }
      }
      waitSignal?.throwIfAborted();
      return remaining() > 0;
    },
  };
}

export const upstreamClasses = Object.freeze(["upstream-rate-limited", "upstream-overloaded", "upstream-auth-failed", "inference-relay-refused"]);
export function classifyUpstream(status) {
  if (status === 429) return upstreamClasses[0];
  if (status === 529) return upstreamClasses[1];
  if (status === 401 || status === 403) return upstreamClasses[2];
  return null;
}


export function packetConcurrency(value) {
  need(value === undefined || Number.isSafeInteger(value) && value >= 1 && value <= 3,
    "Invalid packetConcurrency (expected an integer from 1 through 3)");
  return value ?? 1;
}

// A prepared packet enters the schedule only when the runtime is about to
// start its sandbox. The same callback checks the deadline and failure latch.
export async function schedulePackets(count, concurrency, clock, run) {
  const events = [];
  const active = new Set();
  const stop = new AbortController();
  let error;
  try {
    for (let packet = 1; packet <= count && !stop.signal.aborted; packet++) {
      if (active.size === concurrency) await Promise.race(active);
      if (stop.signal.aborted || !await clock.next(packet - 1, stop.signal)) break;
      const ready = Promise.withResolvers();
      let launched = false;
      const begin = () => {
        if (stop.signal.aborted) return 0;
        const timeoutMs = clock.remaining();
        if (timeoutMs === 0) return 0;
        need(!launched, "Packet already launched");
        launched = true;
        events.push(["launch", packet]);
        ready.resolve();
        return timeoutMs;
      };
      const halt = () => {
        if (!launched || stop.signal.aborted) return;
        events.push(["halt", packet]);
        stop.abort();
      };
      const pending = Promise.resolve().then(() => run(packet, begin, halt, stop.signal)).then((passed) => {
        if (launched) events.push(["settle", packet]);
        if (!passed) stop.abort();
      }).catch((cause) => {
        error ??= cause;
        stop.abort();
      }).finally(() => {
        active.delete(pending);
        ready.resolve();
      });
      active.add(pending);
      await ready.promise;
    }
  } catch (cause) {
    if (!stop.signal.aborted && cause?.name !== "AbortError") error ??= cause;
    stop.abort();
  } finally {
    await Promise.all(active);
  }
  if (error) throw error;
  return events;
}

export function replayPacketSchedule(events, concurrency, packets, probePassed) {
  need(Array.isArray(events) && events.length <= packets.length * 2 + 1, "Missing or invalid packet schedule");
  const active = new Set();
  let next = 1;
  let stopped = !probePassed;
  let firstFailure;
  for (const event of events) {
    need(Array.isArray(event) && event.length === 2, "Invalid packet schedule event");
    const [action, packet] = event;
    const observation = packets[packet - 1];
    need(Number.isSafeInteger(packet) && observation, "Packet schedule has no matching capture");
    if (action === "launch") {
      need(!stopped && packet === next && active.size < concurrency, "Packet launched after failure or outside its schedule");
      next++;
      active.add(packet);
    } else if (action === "halt") {
      need(!stopped && active.has(packet) && observation.failure, "Unproved packet schedule halt");
      stopped = true;
      firstFailure = observation;
    } else {
      need(action === "settle" && active.delete(packet), "Packet settlement has no active launch");
      if (observation.failure) {
        stopped = true;
        firstFailure ??= observation;
      }
    }
  }
  need(active.size === 0 && next === packets.length + 1, "Packet schedule does not settle every captured launch");
  return firstFailure;
}


const empty = (value) => Array.isArray(value) && value.length === 0;
const builtinPlugin = (plugin) => {
  if (!plugin || typeof plugin !== "object" || Array.isArray(plugin)) return false;
  const keys = Object.keys(plugin);
  return keys.length === 3 && keys.every((key) => ["name", "path", "source"].includes(key)) &&
    text(plugin.name) && plugin.path === "builtin" && plugin.source === `${plugin.name}@builtin`;
};
const nonnegativeInteger = (value) => Number.isSafeInteger(value) && value >= 0;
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
    Buffer.byteLength(end.result) <= fileLimit &&
    Number.isSafeInteger(end.num_turns) && end.num_turns > 0 && end.num_turns <= (runtime.maxTurns ?? 128) &&
    (end.total_cost_usd === undefined || typeof end.total_cost_usd === "number" &&
      Number.isFinite(end.total_cost_usd) &&
      end.total_cost_usd >= 0 && end.total_cost_usd <= (runtime.maxBudgetUsd ?? 1)),
    "Invalid terminal native stream result");
  const paths = new Set(assigned.map((name) => "/review/" + name));
  const pending = new Map();
  const usedIds = new Set();
  const seenPaths = new Set();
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
      need(block.type === "tool_result" && pathname && [false, undefined].includes(block.is_error) &&
        typeof block.content === "string" && (block.content.length > 0 || pathname.endsWith(".patch")) &&
        metadata.type === "text" && file.filePath === pathname && typeof file.content === "string" &&
        file.startLine === 1 && nonnegativeInteger(file.numLines) &&
        (file.numLines > 0 || (file.content === "" && pathname.endsWith(".patch"))) &&
        (file.totalLines === undefined || file.numLines === file.totalLines), "Failed or partial Read result");
      if (runtime.explicit || runtime.direct) {
        const bytes = files?.get(pathname.slice("/review/".length));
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

function piText(content) {
  need(Array.isArray(content) && content.length > 0, "Unexpected Pi text content");
  return content.map((part) => {
    fields(part, ["type", "text"], "Pi text part");
    need(part.type === "text" && typeof part.text === "string", "Unexpected Pi text content");
    return part.text;
  }).join("");
}

// Pi 1.5.2's bundled prompt sections and single read tool declaration at the fixed mount.
const piSystemSha256 = "717493f40f04b05d9342bce562ae8d442d4160ef4423e2efe71e7b17e9364704";

function piUsage(usage) {
  const counts = ["input", "output", "cacheRead", "cacheWrite"];
  fields(usage, [...counts, "totalTokens", "cost"], "Pi usage");
  fields(usage.cost, [...counts, "total"], "Pi cost");
  need([...counts, "totalTokens"].every((key) => nonnegativeInteger(usage[key])) &&
    [...counts, "total"].every((key) => Number.isFinite(usage.cost[key]) && usage.cost[key] >= 0), "Invalid Pi usage");
}

function piAssistant(message, runtime, starting) {
  fields(message, ["role", "content", "api", "model", "provider", "usage", "stopReason", "timestamp",
    ...(starting ? [] : ["rawStopReason", "durationMs", "thinkingLevel"])], "Pi assistant",
  starting ? [] : ["responseId"]);
  piUsage(message.usage);
  need(message.role === "assistant" && message.model === runtime.model && message.provider === runtime.explicit.provider &&
    message.api === "openai-completions" && Array.isArray(message.content) && nonnegativeInteger(message.timestamp) &&
    (starting ? message.stopReason === "pending" && !message.content.length :
      message.thinkingLevel === piReviewer.effort && nonnegativeInteger(message.durationMs) &&
      (message.responseId === undefined || typeof message.responseId === "string" && /^[\w.-]{1,128}$/.test(message.responseId)) &&
      (message.stopReason === "stop" && message.rawStopReason === "stop" ||
       message.stopReason === "toolUse" && message.rawStopReason === "tool_calls")), "Pi assistant identity or completion mismatch");
}

function piRead(block, allowed) {
  fields(block, ["type", "id", "name", "arguments"], "Pi Read call");
  fields(block.arguments, ["path"], "Pi whole-file Read");
  const pathname = block.arguments.path;
  const name = typeof pathname === "string" && pathname.startsWith("/review/") && pathname.slice(8);
  need(block.type === "toolCall" && block.name === "read" && typeof block.id === "string" && /^[\w.-]{1,128}$/.test(block.id) &&
    relative(name) && allowed.has(name), "Unexpected Pi Read call");
  return name;
}

function piUpdate(event, turn, allowed) {
  fields(event, ["type", "usage", "assistantMessageEvent"], "Pi message update");
  piUsage(event.usage);
  const update = event.assistantMessageEvent;
  const index = update?.contentIndex;
  need(turn?.start?.role === "assistant" && nonnegativeInteger(index) && index <= 4096, "Unexpected Pi message update");
  const previous = turn.updates.get(index);
  const kind = /^(text|toolcall)_(start|delta|end)$/.exec(update.type);
  need(kind, "Unexpected Pi update type");
  const [, type, phase] = kind;
  if (phase === "start") {
    fields(update, ["type", "contentIndex", ...(type === "toolcall" ? ["id", "toolName"] : [])], "Pi update start");
    need(!previous && (type === "text" || update.toolName === "read" &&
      typeof update.id === "string" && /^[\w.-]{1,128}$/.test(update.id)), "Unexpected Pi Read update");
    turn.updates.set(index, { type, id: update.id, delta: "" });
  } else if (phase === "delta") {
    fields(update, ["type", "contentIndex", "delta"], "Pi update delta");
    need(previous?.type === type && !previous.block && typeof update.delta === "string", "Unpaired Pi update delta");
    previous.delta += update.delta;
  } else {
    fields(update, ["type", "contentIndex", type === "text" ? "content" : "toolCall"], "Pi update end");
    need(previous?.type === type && !previous.block, "Unpaired Pi update end");
    if (type === "text") {
      need(update.content === previous.delta, "Mismatched Pi streamed text");
      previous.block = { type: "text", text: update.content };
    } else {
      piRead(update.toolCall, allowed);
      need(update.toolCall.id === previous.id && equal(parseStrictJson(Buffer.from(previous.delta)), update.toolCall.arguments),
        "Mismatched Pi streamed Read call");
      previous.block = update.toolCall;
    }
  }
}

export function auditPiStream(proc, runtime, assigned, probe, files, requireParallel = false, prompt) {
  need(runtime.explicit?.client === piReviewer.client && runtime.explicit.provider === piReviewer.provider &&
    runtime.explicit.reasoningEffort === piReviewer.effort && runtime.version === piReviewer.version &&
    runtime.model === piReviewer.model && runtime.route === piReviewer.relay && uuid(runtime.session) &&
    Number.isSafeInteger(runtime.maxTurns) && runtime.maxTurns >= 1 && runtime.maxTurns <= 128 &&
    runtime.explicit.requestLimit === runtime.maxTurns, "Pi stream binding mismatch");
  need(proc.quiescent === true && proc.outcome === "exit" && proc.code === 0 && proc.signal === null &&
    Buffer.isBuffer(proc.stderr) && proc.stderr.length === 0, "Pi process or supervisor did not complete cleanly");
  const source = utf8(proc.stdout);
  need(source.endsWith("\n"), "Partial Pi native stream");
  const lines = source.slice(0, -1).split("\n");
  need(lines.length >= 12 && lines.length <= 65536, "Invalid Pi native stream size");
  const events = lines.map((line) => parseStrictJson(Buffer.from(line)));
  const [session, start] = events;
  fields(session, ["type", "version", "id", "timestamp", "cwd"], "Pi session");
  fields(start, ["type"], "Pi startup");
  need(session.type === "session" && session.version === 3 && session.id === runtime.session && session.cwd === "/review" &&
    typeof session.timestamp === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(session.timestamp) &&
    Number.isFinite(Date.parse(session.timestamp)) && start.type === "agent_start", "Pi native session identity mismatch");

  const covered = new Set();
  const usedIds = new Set();
  const history = [];
  const allowed = new Set(assigned);
  let turns = 0;
  let turn;
  let finalText;
  let observedParallel = false;

  for (const event of events.slice(2, -2)) {
    switch (event.type) {
      case "turn_start":
        fields(event, ["type"], "Pi turn start");
        need(!turn && finalText === undefined && ++turns <= runtime.explicit.requestLimit,
          "Unexpected Pi turn or request limit exceeded");
        turn = { calls: new Map(), updates: new Map(), results: [] };
        break;
      case "message_update":
        piUpdate(event, turn, allowed);
        break;
      case "message_start": {
        fields(event, ["type", "message"], "Pi message start");
        const message = event.message;
        need(turn && !turn.start, "Unexpected Pi message start");
        if (!history.length) {
          fields(message, ["role", "content", "sections", "timestamp", "toolsAdded"], "Pi system inventory");
          need(turns === 1 && message.role === "system" && message.content === "" && nonnegativeInteger(message.timestamp) &&
            hash(JSON.stringify([message.sections, message.toolsAdded])) === piSystemSha256, "Unexpected Pi system inventory");
        } else if (history.length === 1) {
          fields(message, ["role", "content", "timestamp"], "Pi user message");
          need(message.role === "user" && nonnegativeInteger(message.timestamp) && message.content?.length === 1 &&
            (prompt === undefined ? piText(message.content).length > 0 : piText(message.content) === prompt), "Unexpected Pi user message");
        } else if (!turn.assistant) {
          piAssistant(message, runtime, true);
        } else {
          fields(message, ["role", "toolCallId", "toolName", "content", "isError", "durationMs", "timestamp"], "Pi Read message");
          const call = turn.calls.get(message.toolCallId);
          need(message.role === "toolResult" && message.toolName === "read" && message.isError === false &&
            call?.result && !call.delivered && equal(call.result.content, message.content) &&
            call.durationMs === message.durationMs && nonnegativeInteger(message.timestamp), "Unpaired or mismatched Pi Read message");
        }
        turn.start = message;
        break;
      }
      case "message_end": {
        fields(event, ["type", "message"], "Pi message end");
        const message = event.message;
        need(turn?.start && turn.start.role === message?.role, "Pi message without matching start");
        if (message.role === "assistant") {
          piAssistant(message, runtime, false);
          need(message.timestamp === turn.start.timestamp && message.content.length === turn.updates.size &&
            message.content.every((block, index) => equal(block, turn.updates.get(index)?.block)), "Pi assistant stream snapshots differ");
          turn.assistant = message;
          const output = [];
          for (const block of message.content) {
            if (block?.type === "text") { output.push(piText([block])); continue; }
            const name = piRead(block, allowed);
            need(!probe && !usedIds.has(block.id), "Unexpected Pi Read call");
            usedIds.add(block.id);
            turn.calls.set(block.id, { name, args: block.arguments });
          }
          need((message.stopReason === "toolUse") === (turn.calls.size > 0), "Unexpected Pi turn stop reason");
          if (!turn.calls.size) finalText = output.join("");
        } else {
          need(equal(message, turn.start), "Mismatched Pi message snapshots");
          if (message.role === "toolResult") {
            const call = turn.calls.get(message.toolCallId);
            call.delivered = true;
            turn.results.push(message);
            covered.add(call.name);
          }
        }
        turn.start = undefined;
        history.push(message);
        break;
      }
      case "tool_execution_start": {
        fields(event, ["type", "toolCallId", "toolName", "args"], "Pi Read start");
        const call = turn?.calls.get(event.toolCallId);
        need(call && !call.started && event.toolName === "read" && equal(call.args, event.args), "Unpaired Pi Read start");
        if ([...turn.calls.values()].some((other) => other.started && !other.result)) observedParallel = true;
        call.started = true;
        break;
      }
      case "tool_execution_end": {
        fields(event, ["type", "toolCallId", "toolName", "result", "isError", "durationMs"], "Pi Read result");
        const call = turn?.calls.get(event.toolCallId);
        need(call?.started && !call.result && event.toolName === "read" && event.isError === false &&
          nonnegativeInteger(event.durationMs), "Unpaired or rejected Pi Read result");
        fields(event.result, ["content", "structuredContent"], "Pi whole-file result");
        const bytes = files?.get(call.name);
        need(Buffer.isBuffer(bytes) && event.result.content?.length === 1 &&
          piText(event.result.content) === utf8(bytes) && event.result.structuredContent === utf8(bytes),
        "Pi Read differs from the full exported file");
        call.result = event.result;
        call.durationMs = event.durationMs;
        break;
      }
      case "turn_end":
        fields(event, ["type", "message", "toolResults"], "Pi turn end");
        need(turn?.assistant && !turn.start && equal(event.message, turn.assistant) && equal(event.toolResults, turn.results) &&
          [...turn.calls.values()].every((call) => call.delivered), "Incomplete or mismatched Pi turn");
        turn = undefined;
        break;
      default:
        throw new Error("Unexpected Pi native stream event");
    }
  }
  const [end, settled] = events.slice(-2);
  fields(end, ["type", "messages", "willRetry"], "Pi terminal result");
  fields(settled, ["type", "aborted"], "Pi settlement");
  need(end.type === "agent_end" && end.willRetry === false && settled.type === "agent_settled" && settled.aborted === false &&
    !turn && equal(end.messages, history) && (!requireParallel || observedParallel) && covered.size === allowed.size &&
    typeof finalText === "string" && finalText.length > 0 && Buffer.byteLength(finalText) <= fileLimit &&
    (!probe || finalText === "REVIEW_PROBE_OK"), "Pi Read coverage or final stream result mismatch");
  return finalText;
}

export function createReviewValidation({ plain, digest, maxPackets, validateRequest, validatePlanningInputs, sha, canonical, fileLimit }) {
function inventory(value) {
  need(plain(value) && Object.keys(value).length <= 256 &&
    Object.entries(value).every(([name, sha256]) => relative(name) && digest(sha256)), "Invalid approved file inventory");
}

function validateReviewRequest(request) {
  fields(request, ["schemaVersion", "mode", "session", "worker", "snapshot", "attachments", "limits"], "review request", ["policy", "fileAcceptance", "reviewProtocol", "packetRetry", "receiptSchemaVersion", "containmentClassification"]);
  need(request.reviewProtocol === undefined || request.reviewProtocol === "incremental-v1" && request.policy,
    "Unsupported or unbound review protocol");
  need(request.receiptSchemaVersion === undefined || request.receiptSchemaVersion === 2 && request.mode === "approach",
    "Unsupported receipt schema version");
  need(request.containmentClassification === undefined || request.mode === "approach" && request.policy &&
    request.containmentClassification === "charter-v1" && request.snapshot?.record?.charter?.boundaries?.includes(
      "Read-only reviewer cannot execute shell commands or rehash external files"), "Unbound containment classification");
  if (request.packetRetry !== undefined) {
    const retry = request.packetRetry;
    fields(retry, ["priorDirectory", "priorStatusSha256", "priorRequestPath", "priorRequestSha256", "packets"], "packet retry");
    need(request.reviewProtocol === "incremental-v1" && request.mode === "candidate" &&
      absolute(retry.priorDirectory) && absolute(retry.priorRequestPath) &&
      separate(retry.priorDirectory, retry.priorRequestPath) && digest(retry.priorStatusSha256) &&
      digest(retry.priorRequestSha256) && Array.isArray(retry.packets) && retry.packets.length > 0 &&
      retry.packets.length <= maxPackets && retry.packets.every((packet, index) =>
        Number.isSafeInteger(packet) && packet >= 1 && packet <= maxPackets &&
        (index === 0 || retry.packets[index - 1] < packet)), "Invalid packet retry binding");
  }
  need(request.schemaVersion === 1 && ["candidate", "approach"].includes(request.mode) && uuid(request.session), "Invalid review request version, mode or session");
  const w = request.worker;
  validateRequest(w);
  need(plain(w?.identity) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(w.identity.change) &&
    absolute(w.identity.workspace) && plain(w.authority) && w.identity.role === (request.mode === "candidate" ? "reviewer" : "approach-reviewer") &&
    ![w.identity.implementerSession, w.authority.authorSession, w.authority.orchestrator].includes(request.session), "Invalid independent worker binding");
  inventory(w.identity.inputs);
  validatePlanningInputs(w.identity.change, w.identity.inputs, undefined, Boolean(request.policy));
  if (request.policy !== undefined) {
    fields(request.policy, ["parent", "target"], "integrated policy binding", ["planningModes", "finishReference"]);
    need(sha(request.policy.parent) && sha(request.policy.target) &&
      (request.policy.finishReference === undefined || request.mode === "candidate" && text(request.policy.finishReference)),
    "Invalid integrated policy binding");
  }
  if (request.fileAcceptance !== undefined) {
    need(Array.isArray(request.fileAcceptance) && request.fileAcceptance.length > 0 && request.fileAcceptance.length <= 256,
      "Invalid file-specific acceptance list");
    for (const entry of request.fileAcceptance) {
      fields(entry, ["packet", "path", "criterion"], "file-specific acceptance");
      need(Number.isSafeInteger(entry.packet) && entry.packet > 0 && relative(entry.path) && text(entry.criterion) &&
        !w.acceptance.includes(entry.criterion), "File-specific acceptance requires a packet and canonical path");
    }
    need(new Set(request.fileAcceptance.map(canonical)).size === request.fileAcceptance.length, "Duplicate file-specific acceptance");
  }
  inventory(request.attachments);
  fields(request.limits, ["diffBytes"], "packet limits");
  need(Number.isSafeInteger(request.limits.diffBytes) && request.limits.diffBytes >= 256 &&
    request.limits.diffBytes <= fileLimit, "Invalid diff packet limit");
  const s = request.snapshot;
  if (request.mode === "candidate") {
    fields(s, ["base", "target", "plan", "planDigest", "diffSha256", "gates"], "candidate snapshot", ["archiveEvidence", "harness", "prFix", "localFix"]);
    if (s.archiveEvidence !== undefined) inventory(s.archiveEvidence);
    if (s.localFix !== undefined) {
      const fix = s.localFix;
      fields(fix, ["declaration", "parent", "parentDirectory", "parentStatusSha256", "parentRequestPath", "parentRequestSha256", "parentExport", "parentExportSha256", "impacted"], "local fix scope");
      need(request.reviewProtocol === "incremental-v1" && !request.packetRetry && !s.prFix && !s.archiveEvidence &&
        relative(fix.declaration) && Object.hasOwn(request.attachments, fix.declaration) && sha(fix.parent) && fix.parent === s.base &&
        [fix.parentDirectory, fix.parentRequestPath, fix.parentExport].every(absolute) &&
        separate(fix.parentDirectory, fix.parentRequestPath) && separate(fix.parentDirectory, fix.parentExport) &&
        separate(fix.parentRequestPath, fix.parentExport) &&
        [fix.parentStatusSha256, fix.parentRequestSha256, fix.parentExportSha256].every(digest) &&
        Array.isArray(fix.impacted) && fix.impacted.length <= 256 && fix.impacted.every(relative) &&
        equal(fix.impacted, [...new Set(fix.impacted)].sort()), "Invalid local fix scope");
    }
    if (s.prFix !== undefined) {
      fields(s.prFix, ["declaration", "source", "impacted"], "PR-fix review scope", ["acceptance"]);
      need(request.policy && s.base !== s.plan && !s.archiveEvidence && relative(s.prFix.declaration) &&
        relative(s.prFix.source) && s.prFix.source !== s.prFix.declaration &&
        [s.prFix.declaration, s.prFix.source].every((file) => Object.hasOwn(request.attachments, file)) && Array.isArray(s.prFix.impacted) &&
        s.prFix.impacted.length <= 256 && s.prFix.impacted.every(relative) &&
        equal(s.prFix.impacted, [...new Set(s.prFix.impacted)].sort()), "Invalid PR-fix review scope");
      if (s.prFix.acceptance !== undefined) {
        const edge = s.prFix.acceptance;
        fields(edge, ["reviewedParent", "acceptanceChild", "taskIds"], "PR-fix acceptance edge");
        need(sha(edge.reviewedParent) && edge.reviewedParent !== s.base && edge.acceptanceChild === s.base &&
          Array.isArray(edge.taskIds) && edge.taskIds.length && new Set(edge.taskIds).size === edge.taskIds.length &&
          edge.taskIds.every((id) => typeof id === "string" && /^\d+\.\d+$/.test(id)), "Invalid PR-fix acceptance edge");
      }
    }
    if (s.harness !== undefined) need(relative(s.harness) && Object.hasOwn(request.attachments, s.harness), "Missing harness attachment");
    need([s.base, s.target, s.plan].every(sha) && [s.planDigest, s.diffSha256].every(digest) &&
      s.target === w.identity.candidate && s.plan === w.identity.plan && s.planDigest === w.identity.planDigest, "Candidate identity mismatch");
    need(Array.isArray(s.gates) && s.gates.length > 0, "Missing retained gates");
    for (const gate of s.gates) {
      fields(gate, ["command", "commit", "exitCode", "evidence"], "gate");
      need(text(gate.command) && gate.commit === s.target && gate.exitCode === 0 &&
        Object.hasOwn(request.attachments, gate.evidence), "Invalid or unexported candidate gate evidence");
    }
  } else {
    fields(s, ["record", "correction", "authority", "priorLaunches"], "approach snapshot");
    fields(s.record, ["schemaVersion", "change", "goal", "charter", "binding", "passRule", "budget",
      "cumulativeCycles", "entries", "ledger"], "convergence record");
    fields(s.record.charter, ["clauses", "boundaries", "tasks", "gates"], "review charter");
    if (s.correction !== null) fields(s.correction, ["verified", "reference", "strictExitCode", "metadataExitCode",
      "beforeInputs", "amendedInputs"], "planning correction");
    need(s.record?.change === w.identity.change && (s.record.binding?.client === "claude-code" || s.record.binding?.route === "direct-cli") &&
      Array.isArray(s.priorLaunches) && s.priorLaunches.length <= 1 &&
      (s.correction === null || plain(s.correction)), "Invalid approach identity");
    for (const prior of s.priorLaunches) {
      fields(prior, ["request", "expect", "export", "output"], "prior launch");
      need(Object.values(prior).every(absolute), "Invalid retained launch references");
    }
    fields(s.authority, ["reference", "write", "validate", "review"], "approach authority");
    need(text(s.authority.reference) && s.authority.review === true &&
      [s.authority.write, s.authority.validate].every((v) => typeof v === "boolean"), "Invalid approach authority");
  }
}

return validateReviewRequest;
}

export function createFixInputValidators({ planningPrefix, tree, blob, normalizeTasks }) {
function targetedFixInputs(request, oldTree, newTree, entries, diff, files) {
  const { snapshot: s, worker: w } = request;
  const { workspace, change } = w.identity;
  const { reviewedParent, acceptanceChild, taskIds } = s.prFix.acceptance;
  const parents = (revision) => utf8(git(workspace, "rev-list", "--parents", "-n", "1", revision)).trim().split(" ");
  need(equal(parents(s.target), [s.target, acceptanceChild]) &&
    equal(parents(acceptanceChild), [acceptanceChild, reviewedParent]), "Targeted PR-fix lineage differs from Git");
  git(workspace, "merge-base", "--is-ancestor", s.plan, reviewedParent);
  const changed = (left, right) => [...new Set([...left.keys(), ...right.keys()])].filter((name) =>
    left.get(name)?.oid !== right.get(name)?.oid || left.get(name)?.mode !== right.get(name)?.mode).sort();
  const task = planningPrefix(change) + "tasks.md";
  const reviewedTree = tree(workspace, reviewedParent);
  need(equal(changed(reviewedTree, oldTree), [task]) && reviewedTree.get(task)?.mode === oldTree.get(task)?.mode,
    "Acceptance child changed more than native checkboxes");
  const before = blob(workspace, reviewedTree.get(task), task);
  const accepted = blob(workspace, oldTree.get(task), task);
  const states = (bytes) => {
    const values = new Map();
    const normalized = normalizeTasks(utf8(bytes), (id, checked, state) => {
      need(id && !values.has(id), "Ambiguous accepted task ID");
      values.set(id, state);
    });
    return { values, normalized };
  };
  const original = states(before);
  const child = states(accepted);
  const checked = [...original.values.keys()].filter((id) => original.values.get(id) !== child.values.get(id));
  need(original.normalized.equals(child.normalized) && equal(checked, taskIds) &&
    checked.every((id) => original.values.get(id) === " " && child.values.get(id) === "x") &&
    [...child.values.values()].every((state) => state.toLowerCase() === "x"), "Acceptance child task states differ");

  const names = changed(oldTree, newTree);
  need(names.length >= 1 && names.length <= 3 && equal(entries.map(({ after }) => after).sort(), names) &&
    entries.every(({ status, after }) => status === "M" && oldTree.get(after)?.mode === newTree.get(after)?.mode &&
      !after.startsWith(planningPrefix(change)) && after !== "openspec/config.yaml" &&
      w.scope.some((scope) => after === scope || after.startsWith(scope + "/"))),
  "Targeted PR-fix changed an unapproved path, mode or topology");
  const impacted = s.prFix.impacted;
  need(impacted.every((name) => !names.includes(name) && !name.startsWith(planningPrefix(change))),
    "Targeted PR-fix impacted inventory conflicts with the diff");
  const declaration = parseStrictJson(files.get("context/" + s.prFix.declaration));
  need(declaration.schemaVersion === 2 && declaration.change === change && declaration.plan === s.plan &&
    declaration.sourceSha256 === request.attachments[s.prFix.source] && equal(declaration.range, {
      reviewedAncestor: reviewedParent, acceptanceChild, head: s.target, files: names,
      edges: [{ revision: s.target, files: names, patch: diff }],
    }) && equal(declaration.impacted, impacted) &&
    equal(declaration.postimages, Object.fromEntries([...names, ...impacted].map((name) => [name, newTree.get(name)]))),
  "Targeted PR-fix declaration or postimages differ from the packet");
  return [["base/" + task, accepted], ["plan/reviewed-parent-tasks.md", before]];
}

return { targetedFixInputs };
}

export function createReviewCommands({ need, loadDirectInputs, loadInputs, packetConcurrency, equal, checkExport, verifyDirect, verify, convergenceDecision, trustedJson, directReviewHost, observeDirectRuntime, performance, hash, jsonBytes, separate, checkProbeSpend, protectedParent, newAttemptPath, reviewerAuthHome, withProbeSettlement, mkdir, randomUUID, receiptContext, directPacketPrompt, runDirectPacket, directPacket, writeJson, writeClosed, path, sealDirectories }) {
async function checkPrior(request, expect, prepared) {
  if (request.mode !== "approach" || !request.snapshot.priorLaunches.length) return;
  const [prior] = request.snapshot.priorLaunches;
  const direct = expect.schemaVersion === 2;
  const retained = await (direct ? loadDirectInputs : loadInputs)(prior.request, prior.expect);
  need(retained.request.mode === "approach" && retained.request.snapshot.priorLaunches.length === 0 &&
    retained.expect.configurationSha256 === expect.configurationSha256 && retained.expect.model === expect.model &&
    packetConcurrency(retained.expect.packetConcurrency) === packetConcurrency(expect.packetConcurrency) &&
    equal(retained.expect.explicit, expect.explicit) && equal(retained.expect.generator, expect.generator) &&
    equal(retained.expect.runtime, expect.runtime) && retained.expect.maxBudgetUsd === expect.maxBudgetUsd &&
    retained.expect.proofLevel === expect.proofLevel && equal(retained.request.policy, request.policy) &&
    equal(retained.request.worker.identity.inputs, request.worker.identity.inputs) &&
    equal(retained.request.attachments, request.attachments) && equal(retained.request.limits, request.limits) &&
    equal(retained.request.snapshot.record, request.snapshot.record) &&
    equal(retained.request.snapshot.correction, request.snapshot.correction) &&
    equal(retained.request.snapshot.authority, request.snapshot.authority) &&
    retained.request.worker.authority.authorSession === request.worker.authority.authorSession &&
    retained.request.worker.identity.workspace === request.worker.identity.workspace &&
    request.worker.identity.predecessor === retained.request.worker.identity.attempt,
    "Retry binding differs from retained launch");
  const oldExport = await checkExport(prior.export, retained.expect.exportSha256, retained.request);
  need(equal(prepared.manifest.files, oldExport.manifest.files), "Retry export bytes changed");
  const readback = await (direct ? verifyDirect : verify)(prior.output, retained.request, retained.expect, oldExport);
  need(readback.phase === "invalid-receipt" && !readback.sessions.includes(request.session), "Prior launch does not authorize receipt retry");
  const decision = convergenceDecision({ record: request.snapshot.record, authority: request.snapshot.authority,
    preflight: true, launchFailures: 1, priorAttempt: { verified: true, reference: prior.output,
      binding: request.snapshot.record.binding, inputs: request.worker.identity.inputs },
    currentInputs: request.worker.identity.inputs, drift: false, repeated: false, contradictory: false, validation: "pass" });
  need(decision.action === "retry-launch", "Existing convergence decision stopped the retry");
}

async function directProbe(command, options) {
  const hostFile = options["host-config"];
  const excluded = [options.expect, options.admission, options.output].filter(Boolean);
  const host = await trustedJson(hostFile, excluded);
  const config = directReviewHost(host.value);
  const nativeCap = config.client === "claude";
  need(config.proofLevel && (nativeCap || config.proofLevel === "receipt-only" &&
    ["grok", "codex", "pi", "agy"].includes(config.client)) && config.maxBudgetUsd <= 0.01 &&
    config.timeoutMs <= 30_000 && (config.runTimeoutMs ?? config.timeoutMs) <= 30_000 &&
    config.packetConcurrency === 1 && !config.localHarness,
  "Probe requires an eligible reviewer and proof level, one packet and bounds of $0.01 and 30 seconds");
  const outerTimeoutMs = 30_000;
  const deadline = performance.now() + outerTimeoutMs;
  const observed = await observeDirectRuntime(config, [...excluded, hostFile], { probe: true, deadline });
  const pin = { schemaVersion: 1, kind: "standalone-review-probe", proofLevel: config.proofLevel,
    runtime: observed.runtime, configurationSha256: host.configurationSha256, maxBudgetUsd: config.maxBudgetUsd,
    costControl: nativeCap ? "native-dollar-and-turn-caps" : "external-bound-required",
    outerTimeoutMs, timeoutMs: Math.min(config.timeoutMs, config.runTimeoutMs ?? config.timeoutMs) };
  const explicitRuntimeSha256 = hash(jsonBytes(pin));
  need(performance.now() < deadline, "Standalone probe metadata deadline exhausted");
  if (command === "--probe-check") return { ...pin, explicitRuntimeSha256 };
  const directory = options.output;
  const protectedPaths = [hostFile, observed.executable, observed.python, ...excluded];
  need(protectedPaths.filter((file) => file !== directory).every((file) => separate(directory, file)),
    "Probe output overlaps protected inputs");
  const expectation = await trustedJson(options.expect, protectedPaths.filter((file) => file !== options.expect), true);
  need(equal(expectation.value, pin), "Standalone probe expectation differs from the exact runtime or bounds");
  const spend = await checkProbeSpend({ file: options.admission, configurationSha256: pin.configurationSha256,
    maxBudgetUsd: pin.maxBudgetUsd, explicitRuntimeSha256, nativeCap,
    excluded: protectedPaths.filter((file) => file !== options.admission) });
  await protectedParent(directory);
  await newAttemptPath(directory);
  reviewerAuthHome(config, { excluded: [...protectedPaths, spend.grant.ledger] });
  return withProbeSettlement(spend, async () => {
    await mkdir(directory, { mode: 0o700 });
    const session = randomUUID();
    const name = "target/smoke.txt";
    const bytes = Buffer.from("Synthetic compatibility fixture.\n");
    const manifest = { files: [{ name, bytes: bytes.length, sha256: hash(bytes) }], packets: [{ paths: [name] }] };
    const prepared = { manifest, files: new Map([[name, bytes]]) };
    const request = { mode: "candidate", session, snapshot: { target: hash(bytes).slice(0, 40) } };
    const context = receiptContext(request, prepared);
    const prompt = directPacketPrompt(request, context, prepared, 0, session, config.reviewer, pin.maxBudgetUsd, pin.proofLevel);
    const expect = { ...pin, exportSha256: hash(jsonBytes(manifest)) };
    const observation = await runDirectPacket({ request, expect, prepared, config, executable: observed.executable,
      python: observed.python, excluded: [...protectedPaths, spend.grant.ledger], index: 0, session, prompt,
      begin: () => pin.timeoutMs, probe: true, deadline });
    const { launch, stdout } = observation;
    const packet = directPacket(request, expect, prepared, 0, launch, stdout);
    const expired = performance.now() >= deadline;
    const compatible = !expired && !packet.failure && packet.receipt.verdict === "Verdict: No findings" &&
      packet.receipt.coverageLimitations.length === 0 &&
      packet.coverage === (pin.proofLevel === "whole-file-read" ? "whole-file" : "receipt-only");
    const result = { ...pin, costControl: nativeCap ? pin.costControl : spend.grant.costControl.class,
      explicitRuntimeSha256, compatible, session, packetSha256: launch.inventorySha256,
      classification: expired ? "timeout" : packet.failure ?? (compatible ? "compatible" : "review-incomplete"),
      ...(packet.reason ? { reason: packet.reason } : {}),
      settled: launch.process.quiescent === true, qualification: false, deliveryAccepted: false };
    await writeJson(directory, "launch.json", launch);
    await writeClosed(path.join(directory, "stdout.jsonl"), stdout, true);
    await writeJson(directory, "result.json", result);
    await sealDirectories(directory);
    return { ...result, resultSha256: hash(jsonBytes(result)) };
  });
}

return { checkPrior, directProbe };
}

export function createRuntimeSettingsValidator({ digest, directReviewSettings, reviewerProvider, reviewerHelp, reviewBackends }) {
function settingsFromRuntime(runtime, proofLevel) {
  const { provider, version, executableSha256, capabilitySha256, environmentRootsSha256, supervisor, authenticationMode, ...settings } = runtime;
  need(authenticationMode === undefined || settings.client === "agy" && authenticationMode === "native-home" && proofLevel === "receipt-only",
    "Unsupported retained reviewer authentication mode");
  need(typeof version === "string" && /^\d+\.\d+\.\d+[0-9A-Za-z.+-]*$/.test(version) &&
    digest(executableSha256) && digest(environmentRootsSha256),
    "Invalid independently retained Direct-CLI runtime identity");
  fields(supervisor, ["backend", "executableSha256"], "native supervisor identity");
  need(Object.values(reviewBackends).includes(supervisor.backend) && digest(supervisor.executableSha256),
    "Invalid independently retained native supervisor identity");
  need(equal(settings, directReviewSettings(settings)), "Direct-CLI runtime settings are incomplete");
  need(provider === reviewerProvider(settings), "Direct-CLI reviewer provider differs from the effective settings");
  need(capabilitySha256 === hash(jsonBytes(reviewerHelp(settings, version, proofLevel))), "Native CLI capability binding differs");
  return settings;
}

return settingsFromRuntime;
}
