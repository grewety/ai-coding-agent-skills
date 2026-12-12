import path from "node:path";
import { hashBytes as hash, parseStrictJson } from "./agent-configuration.mjs";
import { piReviewer } from "./agent-role-adapters.mjs";
import { usdMicros } from "./low-touch-policy.mjs";
import { need } from "./role-config.mjs";
import { equal, fields, jsonBytes, relative, replyLimit, text, utf8, uuid } from "./review-schemas.mjs";

const nonemptyText = (value) => typeof value === "string" && value.trim().length > 0;

const eventType = (type) => (event) => event.type === type;
const codexAnswer = (event) => event.type === "item.completed" && event.item?.type === "agent_message";
export const codexThread = (events) => {
  const started = events.filter(eventType("thread.started"));
  return started.length === 1 && events[0] === started[0];
};
const agyComplete = (first, last) => first.event === "init" && last.event === "result" &&
  last.result?.status === "SUCCESS" && last.result.conversation_id === first.conversation_id;

function nativeWorktreeResult(stdout, format, session) {
  const output = utf8(stdout).trim();
  if (format === "text") return { answer: output, session };
  if (format === "claude-json") {
    const report = parseStrictJson(Buffer.from(output));
    const value = Array.isArray(report) ? report.at(-1) : report;
    const init = Array.isArray(report) ? report[0] : null;
    if (init) {
      need(init.type === "system" && init.subtype === "init" && init.session_id === session &&
        report.filter(eventType("result")).length === 1 &&
        report.every((event) => !event.session_id || event.session_id === session),
      "Claude review stream has inconsistent session evidence");
    }
    const { type, subtype, is_error, session_id, permission_denials, result, num_turns, total_cost_usd, modelUsage } = value;
    need(type === "result" && subtype === "success" && is_error === false &&
      session_id === session && !permission_denials?.length, "Claude returned an unsuccessful review");
    return { answer: result, session, turns: num_turns, cost: total_cost_usd,
      model: init?.model ?? Object.keys(modelUsage ?? {})[0] };
  }
  const events = output.split(/\r?\n/).map((line) => parseStrictJson(Buffer.from(line)));
  const first = events[0], last = events.at(-1);
  need(!events.some((event) => ["error", "turn.failed"].includes(event.type)), "Native review stream reported an error");
  if (format === "codex-json") {
    const answers = events.filter(codexAnswer);
    need(codexThread(events) && last.type === "turn.completed" && answers.length,
      "Codex review stream is incomplete");
    return { answer: answers.at(-1).item.text, session: first.thread_id,
      turns: events.filter(eventType("turn.completed")).length };
  }
  if (format === "agy-json") {
    need(agyComplete(first, last), "AgY review stream is incomplete");
    return { answer: last.result.response, session: first.conversation_id, turns: last.result.num_turns, model: first.init?.model };
  }
  need(format === "opencode-json" && last.type === "step_finish" && last.part?.reason === "stop" &&
    events.every(({ sessionID }) => sessionID === last.sessionID), "OpenCode or Kilo review stream is incomplete");
  return { answer: events.filter(({ type, part }) => type === "text" && part?.messageID === last.part.messageID)
    .map(({ part }) => part.text).join(""), session: last.sessionID,
  turns: events.filter(eventType("step_finish")).length };
}

export function worktreeReviewReceipt({ settings, stdout, format, session, head, base }) {
  const { answer, session: nativeSession, turns, cost, model } = nativeWorktreeResult(stdout, format, session);
  const { model: requestedModel, client } = settings;
  need(typeof nativeSession === "string" && /^[\w.-]{1,128}$/.test(nativeSession) &&
    (turns === undefined || Number.isSafeInteger(turns) && turns > 0) &&
    (cost === undefined || Number.isFinite(cost) && cost >= 0),
  "Native reviewer identity or telemetry is invalid");
  if (model !== undefined) {
    need(model === requestedModel || model.startsWith(requestedModel + "-") ||
      ({ opus: 1, sonnet: 1, haiku: 1 })[requestedModel] &&
      model.startsWith(`claude-${requestedModel}-`), "Native reviewer model differs from the requested model");
  }
  need(typeof answer === "string", "Native reviewer did not return a result");
  const result = parseStrictJson(Buffer.from(answer.trim()));
  const { verdict, findings, coverage_limitations } = result;
  need(Array.isArray(findings) && Array.isArray(coverage_limitations) &&
    coverage_limitations.every(nonemptyText) &&
    verdict === (findings.length ? "findings" : "no-findings") &&
    findings.every(({ path: file, line, severity, description }) => relative(file) &&
      Number.isSafeInteger(line) && line > 0 && ["critical", "high", "medium", "low"].includes(severity) &&
      nonemptyText(description)), "Malformed worktree review verdict");
  return { client, model: requestedModel, head, base, session_id: nativeSession,
    num_turns: turns ?? null, total_cost_usd: cost ?? null, is_error: false, verdict, findings, coverage_limitations };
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
  const events = nativeEvents(utf8(proc.stdout), 3, 4096, "Partial native stream", "Invalid native stream size");
  const init = events[0];
  const end = events.at(-1);
  const { session, model: expectedModel, version, maxTurns, maxBudgetUsd, direct, proofLevel, explicit } = runtime ?? {};
  need(runtime && events.every((event) => event && event.session_id === session && !event.parent_tool_use_id) &&
    init.type === "system" && init.subtype === "init" && init.model === expectedModel &&
    init.claude_code_version === version && init.cwd === "/review" && init.permissionMode === "dontAsk",
    "Native stream identity mismatch");
  const { result, permission_denials: denials, num_turns: turns, total_cost_usd: cost, is_error: isError } = end;
  need(Array.isArray(init.tools) && init.tools.length === 1 && init.tools[0] === "Read" &&
    [init.mcp_servers, init.skills, init.slash_commands].every(empty) &&
    Array.isArray(init.plugins) && init.plugins.every(builtinPlugin) &&
    (init.agents === undefined || (Array.isArray(init.agents) && init.agents.every(text))), "Unexpected native startup inventory");
  need(end.type === "result" && end.subtype === "success" && isError === false &&
    empty(denials) && typeof result === "string" && result.length > 0 &&
    Buffer.byteLength(result) <= replyLimit &&
    Number.isSafeInteger(turns) && turns > 0 && turns <= (maxTurns ?? 128) &&
    (cost === undefined || typeof cost === "number" &&
      Number.isFinite(cost) &&
      cost >= 0 && cost <= (maxBudgetUsd ?? (direct ? Infinity : 1))),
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
      need((pending.size === 0 || sameMessage) && (model === undefined || model === expectedModel),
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
        need(maxTurns === undefined || proofLevel === "receipt-only" || !turnPaths.has(pathname),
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
      fields(metadata.file, ["filePath", "content", "startLine", "numLines"], "native Read file metadata", ["totalLines"]);
      const { filePath, content: fileContent, startLine, numLines, totalLines } = metadata.file;
      const bytes = pathname && files?.get(pathname.slice("/review/".length));
      const emptyFile = bytes?.length === 0 || bytes === undefined && pathname?.endsWith(".patch");
      need(block.type === "tool_result" && pathname && [false, undefined].includes(block.is_error) &&
        typeof block.content === "string" &&
        metadata.type === "text" && filePath === pathname && typeof fileContent === "string" &&
        startLine === 1 && nonnegativeInteger(numLines) &&
        (emptyFile ? numLines === 0 && fileContent === "" && block.content === "" :
          numLines > 0 && block.content.length > 0) &&
        (totalLines === undefined || numLines === totalLines), "Failed or partial Read result");
      if (explicit || direct) {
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
        const exactResponse = proofLevel !== "whole-file-read" || Buffer.from(fileContent).equals(bytes);
        need(exactResponse && normalizedFile(fileContent) === content && forms.some((form) => numLines === form.length) &&
          (delivered === content || rendered),
          "Native Read differs from the full exported file");
      }
      seenPaths.add(pathname);
      pending.delete(block.tool_use_id);
    } else {
      throw new Error("Unexpected native stream event");
    }
  }
  need(!pending.size && (proofLevel === "receipt-only" || paths.size === seenPaths.size) && finalText.join("") === result, "Native Read coverage or final stream text mismatch");
  if (probe) need(result === "REVIEW_PROBE_OK", "Unexpected probe result");
  return result;
}

export function nativeEvents(source, minimum, maximum, truncated, tooMany) {
  need(source.endsWith("\n"), truncated);
  const lines = source.slice(0, -1).split("\n");
  need(lines.length >= minimum && lines.length <= maximum, tooMany);
  return lines.map((line) => parseStrictJson(Buffer.from(line)));
}

export function jsonl(bytes) {
  return nativeEvents(utf8(bytes).replaceAll("\r\n", "\n"), 1, 4096,
    "Truncated native JSONL", "Too many native stream events");
}

export function reviewAnswer(events, format, { cwd, session } = {}) {
  const first = events[0];
  const last = events.at(-1);
  if (format === "codex-json") {
    const answers = events.filter(codexAnswer);
    need(codexThread(events) && text(first.thread_id) && answers.length === 1 &&
      last.type === "turn.completed" && events.every((event) =>
        ["thread.started", "turn.started", "turn.completed", "item.started", "item.updated", "item.completed"].includes(event.type) &&
        (!event.item || ["agent_message", "reasoning"].includes(event.item.type))), "Unexpected Codex session, tool, or output");
    return { answer: answers[0].item.text, nativeSession: first.thread_id };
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
    const { conversation_id: nativeSession, init } = first;
    const { result } = last;
    need(agyComplete(first, last) && text(nativeSession) && result.num_turns === 1 &&
      path.normalize(init?.cwd ?? "") === path.normalize(cwd) &&
      init.permission_mode === "strict" && text(init.model) &&
      updates.every((step) => step && step.conversation_id === nativeSession &&
        ["user_input", "agent_response", "checkpoint"].includes(step.step_type) && ["ACTIVE", "DONE"].includes(step.state) &&
        !Object.hasOwn(step, "tool_name") && !Object.hasOwn(step, "tool_info") && !Object.hasOwn(step, "subagent_info")) &&
      updates.filter((step) => step.step_type === "agent_response").map((step) => step.text_delta ?? "").join("") === result.response,
    "Unexpected Antigravity session, tool, or output");
    return { answer: result.response, nativeSession, model: init.model };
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
  const answer = events.filter(eventType("text"));
  const { type, sessionID: nativeSession, part } = last;
  need(answer.length > 0 && text(nativeSession) && type === "step_finish" && part?.reason === "stop" &&
    /^[a-zA-Z0-9_.-]{1,128}$/.test(part.messageID ?? "") &&
    answer.every((event) => event.part?.messageID === part.messageID) &&
    events.every((event) => ["step_start", "step_finish", "text"].includes(event.type) && event.sessionID === nativeSession &&
      (event.type !== "text" || typeof event.part?.text === "string") &&
      (event.part?.sessionID === undefined || event.part.sessionID === nativeSession)), "Unexpected OpenCode or Kilo session, tool, or output");
  return { answer: answer.map((event) => event.part.text).join(""), nativeSession, messageId: part.messageID };
}

export function evidenceForReport(format, { nativeSession: session, model, provider, messageId, answer }) {
  switch (format) {
    case "text":
      return [{ report: answer }];
    case "codex-json":
      return [{ type: "thread.started", thread_id: session },
        { type: "item.completed", item: { type: "agent_message", text: answer } }, { type: "turn.completed" }];
    case "hermes-json":
      return [{ type: "system", subtype: "init", session_id: session, model },
        { type: "result", session_id: session, exit_code: 0, text: answer }];
    case "agy-json": {
      const conversation = { conversation_id: session };
      return [{ event: "init", ...conversation, init: { cwd: "/review", permission_mode: "strict", model } },
        { event: "step_update", step_update: { ...conversation, step_type: "agent_response", state: "DONE", text_delta: answer } },
        { event: "result", result: { ...conversation, status: "SUCCESS", num_turns: 1, response: answer } }];
    }
    case "pi-json":
      return [{ type: "session", id: session, cwd: "/review" },
        { type: "message_end", message: { role: "assistant", stopReason: "stop", model, provider, content: [{ type: "text", text: answer }] } },
        { type: "agent_settled", aborted: false }];
    case "opencode-json":
      return [{ type: "text", sessionID: session, part: { messageID: messageId, text: answer } },
        { type: "step_finish", sessionID: session, part: { messageID: messageId, reason: "stop" } }];
  }
}

export function boundModel(observed, model) {
  return observed.model === undefined || observed.model === model ||
    (observed.provider !== undefined && `${observed.provider}/${observed.model}` === model);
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
      if (codexAnswer(event)) {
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

function piText(content) {
  const invalid = "Unexpected Pi text content";
  need(Array.isArray(content) && content.length > 0, invalid);
  return content.map((part) => {
    fields(part, ["type", "text"], "Pi text part");
    need(part.type === "text" && typeof part.text === "string", invalid);
    return part.text;
  }).join("");
}

// Pin the Pi 1.5.2 system prompt and Read tool.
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
  const { role, content, api, model, provider, usage, stopReason, timestamp,
    rawStopReason, durationMs, thinkingLevel, responseId } = message;
  piUsage(usage);
  need(role === "assistant" && model === runtime.model && provider === runtime.explicit.provider &&
    api === "openai-completions" && Array.isArray(content) && nonnegativeInteger(timestamp) &&
    (starting ? stopReason === "pending" && !content.length :
      thinkingLevel === piReviewer.effort && nonnegativeInteger(durationMs) &&
      (responseId === undefined || piId(responseId)) &&
      (stopReason === "stop" && rawStopReason === "stop" ||
       stopReason === "toolUse" && rawStopReason === "tool_calls")), "Pi assistant identity or completion mismatch");
}

const piId = (id) => typeof id === "string" && /^[\w.-]{1,128}$/.test(id);

function piRead(block, allowed) {
  fields(block, ["type", "id", "name", "arguments"], "Pi Read call");
  fields(block.arguments, ["path"], "Pi whole-file Read");
  const pathname = block.arguments.path;
  const name = typeof pathname === "string" && pathname.startsWith("/review/") && pathname.slice(8);
  need(block.type === "toolCall" && block.name === "read" && piId(block.id) &&
    relative(name) && allowed.has(name), "Unexpected Pi Read call");
  return name;
}

function piUpdate(event, turn, allowed) {
  fields(event, ["type", "usage", "assistantMessageEvent"], "Pi message update");
  piUsage(event.usage);
  const { assistantMessageEvent: update } = event;
  const index = update?.contentIndex;
  need(turn?.start?.role === "assistant" && nonnegativeInteger(index) && index <= 4096, "Unexpected Pi message update");
  const previous = turn.updates.get(index);
  const kind = /^(text|toolcall)_(start|delta|end)$/.exec(update.type);
  need(kind, "Unexpected Pi update type");
  const [, type, phase] = kind;
  const baseFields = ["type", "contentIndex"];
  if (phase === "start") {
    fields(update, [...baseFields, ...(type === "toolcall" ? ["id", "toolName"] : [])], "Pi update start");
    need(!previous && (type === "text" || update.toolName === "read" &&
      piId(update.id)), "Unexpected Pi Read update");
    turn.updates.set(index, { type, id: update.id, delta: "" });
    return;
  }
  const delta = phase === "delta";
  const member = delta ? "delta" : type === "text" ? "content" : "toolCall";
  fields(update, [...baseFields, member], "Pi update " + phase);
  need(previous?.type === type && !previous.block && (!delta || typeof update.delta === "string"),
    "Unpaired Pi update " + phase);
  if (delta) {
    previous.delta += update.delta;
  } else if (type === "text") {
    need(update.content === previous.delta, "Mismatched Pi streamed text");
    previous.block = { type: "text", text: update.content };
  } else {
    const { toolCall } = update;
    piRead(toolCall, allowed);
    need(toolCall.id === previous.id && equal(parseStrictJson(Buffer.from(previous.delta)), toolCall.arguments),
      "Mismatched Pi streamed Read call");
    previous.block = toolCall;
  }
}

export function auditPiStream(proc, runtime, assigned, probe, files, requireParallel = false, prompt) {
  const { explicit, version, model, route, session: expectedSession, maxTurns } = runtime;
  need(explicit?.client === piReviewer.client && explicit.provider === piReviewer.provider &&
    explicit.reasoningEffort === piReviewer.effort && version === piReviewer.version &&
    model === piReviewer.model && route === piReviewer.relay && uuid(expectedSession) &&
    Number.isSafeInteger(maxTurns) && maxTurns >= 1 && maxTurns <= 128 &&
    explicit.requestLimit === maxTurns, "Pi stream binding mismatch");
  const { quiescent, outcome, code, signal, stderr } = proc;
  need(quiescent === true && outcome === "exit" && code === 0 && signal === null &&
    Buffer.isBuffer(stderr) && stderr.length === 0, "Pi process or supervisor did not complete cleanly");
  const events = nativeEvents(utf8(proc.stdout), 12, 65536, "Partial Pi native stream", "Invalid Pi native stream size");
  const [session, start] = events;
  fields(session, ["type", "version", "id", "timestamp", "cwd"], "Pi session");
  fields(start, ["type"], "Pi startup");
  const { type, version: schema, id, cwd, timestamp } = session;
  need(type === "session" && schema === 3 && id === expectedSession && cwd === "/review" &&
    typeof timestamp === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(timestamp) &&
    Number.isFinite(Date.parse(timestamp)) && start.type === "agent_start", "Pi native session identity mismatch");

  const covered = new Set();
  const usedIds = new Set();
  const history = [];
  const allowed = new Set(assigned);
  let turns = 0;
  let turn;
  let finalText;
  let observedParallel = false;
  const messageFields = ["type", "message"];
  const payloadFields = ["role", "content", "timestamp"];

  for (const event of events.slice(2, -2)) {
    need(event, "Unexpected Pi native stream event");
    const { message, toolCallId, toolName } = event;
    switch (event.type) {
      case "turn_start":
        fields(event, ["type"], "Pi turn start");
        need(!turn && finalText === undefined && ++turns <= explicit.requestLimit,
          "Unexpected Pi turn or request limit exceeded");
        turn = { calls: new Map(), updates: new Map(), results: [] };
        break;
      case "message_update":
        piUpdate(event, turn, allowed);
        break;
      case "message_start": {
        fields(event, messageFields, "Pi message start");
        need(turn && !turn.start, "Unexpected Pi message start");
        if (!history.length) {
          fields(message, [...payloadFields, "sections", "toolsAdded"], "Pi system inventory");
          const { role, content, timestamp, sections, toolsAdded } = message;
          need(turns === 1 && role === "system" && content === "" && nonnegativeInteger(timestamp) &&
            hash(JSON.stringify([sections, toolsAdded])) === piSystemSha256, "Unexpected Pi system inventory");
        } else if (history.length === 1) {
          fields(message, payloadFields, "Pi user message");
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
        fields(event, messageFields, "Pi message end");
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
      case "tool_execution_start":
      case "tool_execution_end": {
        const starting = event.type === "tool_execution_start";
        const members = starting ? ["args"] : ["result", "isError", "durationMs"];
        fields(event, ["type", "toolCallId", "toolName", ...members], starting ? "Pi Read start" : "Pi Read result");
        const call = turn?.calls.get(toolCallId);
        if (starting) {
          need(call && !call.started && toolName === "read" && equal(call.args, event.args), "Unpaired Pi Read start");
          if ([...turn.calls.values()].some((other) => other.started && !other.result)) observedParallel = true;
          call.started = true;
          break;
        }
        const { result, durationMs, isError } = event;
        need(call?.started && !call.result && toolName === "read" && isError === false &&
          nonnegativeInteger(durationMs), "Unpaired or rejected Pi Read result");
        fields(result, ["content", "structuredContent"], "Pi whole-file result");
        const bytes = files?.get(call.name);
        need(Buffer.isBuffer(bytes) && result.content?.length === 1 &&
          piText(result.content) === utf8(bytes) && result.structuredContent === utf8(bytes),
        "Pi Read differs from the full exported file");
        call.result = result;
        call.durationMs = durationMs;
        break;
      }
      case "turn_end":
        fields(event, [...messageFields, "toolResults"], "Pi turn end");
        need(turn?.assistant && !turn.start && equal(message, turn.assistant) && equal(event.toolResults, turn.results) &&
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
    typeof finalText === "string" && finalText.length > 0 && Buffer.byteLength(finalText) <= replyLimit &&
    (!probe || finalText === "REVIEW_PROBE_OK"), "Pi Read coverage or final stream result mismatch");
  return finalText;
}

const telemetryLines = (stdout) =>
  new TextDecoder("utf-8", { fatal: true }).decode(stdout).trimEnd().split(/\r?\n/);

export function extractCostTelemetry(stdout, format, maxBudgetUsd, session) {
  const malformed = { state: "malformed" };
  const absent = { state: "absent" };
  if (format !== "claude-read") return absent;
  let lines;
  try { lines = telemetryLines(stdout); }
  catch { return absent; }
  let result;
  for (const line of lines) {
    let event;
    try { event = parseStrictJson(Buffer.from(line)); }
    catch { if (line.includes('"total_cost_usd"')) return malformed; continue; }
    if (event?.type !== "result") continue;
    if (result) return malformed;
    result = { event, line };
  }
  if (!result || !Object.hasOwn(result.event, "total_cost_usd")) return absent;
  const { event, line } = result;
  const match = /"total_cost_usd"\s*:\s*([^,}\s]+)/.exec(line);
  const value = event.total_cost_usd;
  if (event.session_id !== session || !match || !/^\d+(?:\.\d+)?$/.test(match[1]) ||
      typeof value !== "number" || !Number.isFinite(value) || Number(match[1]) !== value ||
      value < 0) return malformed;
  let maxPacketMicros;
  try { maxPacketMicros = usdMicros(maxBudgetUsd); } catch { return malformed; }
  if (event.subtype === "error_max_budget_usd" && value >= maxBudgetUsd) return { state: "present", usdMicros: maxPacketMicros };
  if (value > maxBudgetUsd) return malformed;
  const cost = Math.min(Math.ceil(value * 1_000_000), maxPacketMicros);
  return Number.isSafeInteger(cost) ? { state: "present", usdMicros: cost } : malformed;
}

// Only terminal usage from supported, settled native streams can reduce a hold.
export function extractTokenTelemetry(stdout, format, session) {
  const absent = { state: "absent" };
  const malformed = { state: "malformed" };
  if (!["codex-json", "claude-read"].includes(format) || !stdout.length) return absent;
  let events;
  try {
    events = telemetryLines(stdout)
      .map((line) => parseStrictJson(Buffer.from(line)));
  } catch { return malformed; }
  if (events.some((event) => !event || typeof event !== "object")) return malformed;
  const codex = format === "codex-json";
  const terminalType = codex ? "turn.completed" : "result";
  const terminal = events.filter(({ type }) => type === terminalType);
  if (!terminal.length) return absent;
  if (terminal.length !== 1 || terminal[0] !== events.at(-1)) return malformed;
  const event = terminal[0];
  const nativeSession = codex ? events[0].thread_id : session;
  if (codex ? !codexThread(events) || (typeof nativeSession !== "string" || !nativeSession.trim()) : event.session_id !== session) return malformed;
  if (!Object.hasOwn(event, "usage")) return absent;
  const usage = event.usage;
  if (!usage || Object.getPrototypeOf(usage) !== Object.prototype) return malformed;
  const { input_tokens, output_tokens } = usage;
  const tokenKeys = codex ? ["cached_input_tokens", "reasoning_output_tokens"] :
    ["cache_read_input_tokens", "cache_creation_input_tokens"];
  if (![input_tokens, output_tokens].every(nonnegativeInteger) ||
    !tokenKeys.every((key) => !Object.hasOwn(usage, key) || nonnegativeInteger(usage[key]))) return malformed;
  const [cached, extra] = tokenKeys.map((key) => usage[key] ?? 0);
  const reasoning = codex ? extra : 0;
  const input = codex ? input_tokens : input_tokens + cached + extra;
  const output = output_tokens - reasoning;
  if (!nonnegativeInteger(output) || !nonnegativeInteger(input + output + reasoning) ||
      codex && cached > input) return malformed;
  return { state: "present", format, nativeSession, sha256: hash(jsonBytes({ nativeSession, event })), input, output, reasoning };
}
