import { fields, need, parseStrictJson, plain, relative, text, utf8 }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

export const sha = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const severities = ["critical", "high", "medium", "low"];

export function jsonPayload(source) {
  const body = (typeof source === "string" ? source : utf8(source)).trim();
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/i.exec(body);
  return fenced ? fenced[1] : body;
}

export function json(source) {
  return parseStrictJson(Buffer.from(jsonPayload(source)));
}

function completeCandidatePrefix(leading) {
  leading = leading.trimStart();
  const prefix = leading.trimEnd();
  const arrayStart = /^\[[ \t\r\n]*(?=[[{"\d-]|true\b|false\b|null\b)/;
  const bracketProse = /^\[[^\r\n[\]{},"]+\][ \t]+[^\s[\]{},":]/;
  const objectStart = /^\{[ \t\r\n]*(?:["}]|\w+[ \t\r\n]*:)/;
  const bareBanner = /^\{\s*\w+\s*:\s*[\w.-][\w.\s-]*\}$/;
  const tokens = /"(?:\\[\s\S]|[^"\\])*"|[{}]/g;
  const arrayTail = /[,[{]$/.test(prefix);
  let start = 0;
  while (start < prefix.length) {
    const remaining = prefix.slice(start);
    if (remaining === "[" || (arrayTail && arrayStart.test(remaining) && !bracketProse.test(remaining))) {
      return false;
    }
    if (remaining === "{") return false;
    if (objectStart.test(remaining)) {
      tokens.lastIndex = start;
      let depth = 0;
      let end;
      for (let match; (match = tokens.exec(prefix));) {
        if (match[0] === "{") depth++;
        if (match[0] === "}" && --depth === 0) {
          end = tokens.lastIndex;
          break;
        }
      }
      if (end === undefined) return false;
      const newline = leading.indexOf("\n", end);
      if (newline === -1) return false;
      const banner = prefix.slice(start, end);
      if (!bareBanner.test(banner)) parseStrictJson(Buffer.from(banner));
      const tail = leading.slice(end, newline);
      if (tail.trim() && !/^[ \t]+[^\s[\]{},":]/.test(tail)) return false;
      start = end;
    }
    const newline = prefix.indexOf("\n", start);
    if (newline === -1) break;
    start = newline + 1;
    while (/\s/.test(prefix[start] ?? "")) start++;
  }
  return true;
}

export function hasLeadingCandidateOutput(payload) {
  const end = payload.trimEnd().length - 1;
  if (payload[end] !== "}") return false;
  // Walk back from the final brace to the only possible object suffix.
  let depth = 1;
  let inString = false;
  for (let index = end - 1; index > 0; index--) {
    const character = payload[index];
    if (character === '"') {
      let before = index - 1;
      while (payload[before] === "\\") before--;
      if ((index - 1 - before) % 2 === 0) inString = !inString;
    }
    if (inString) continue;
    if (character === "}") depth++;
    if (character !== "{" || --depth !== 0) continue;
    try {
      if (!completeCandidatePrefix(payload.slice(0, index))) return false;
      parseStrictJson(Buffer.from(payload.slice(index)));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function verdictJson(source) {
  const body = typeof source === "string" ? source : utf8(source);
  const fences = [...body.matchAll(/^[ \t]*```[^\r\n]*\r?$/gm)];
  if (!fences.length) return json(body);
  const [opening, closing] = fences;
  need(fences.length === 2 && closing[0].trim() === "```", "Expected one complete JSON verdict fence");
  const tag = opening[0].trim().toLowerCase();
  if (tag === "```") return json(body);
  need(tag === "```json", "Expected a JSON verdict fence");
  return parseStrictJson(Buffer.from(body.slice(opening.index + opening[0].length, closing.index)));
}

const claudeTranscriptTypes = new Set([
  "system", "assistant", "user", "rate_limit_event", "tool_progress", "tool_use_summary",
]);
const claudeRateLimitStatuses = ["allowed", "allowed_warning", "rejected"];
const claudeSubtypes = [
  "init", "success", "error", "failed", "error_during_execution", "error_max_turns",
  "error_max_budget_usd", "error_max_structured_output_retries", "compact_boundary", "status",
];
const claudeStopReasons = [
  null, "end_turn", "max_tokens", "stop_sequence", "tool_use", "pause_turn", "refusal",
  "model_context_window_exceeded", "tool_deferred",
];
const claudeTerminalReasons = [
  "completed", "max_turns", "tool_deferred", "aborted_streaming", "aborted_tools", "hook_stopped",
  "stop_hook_prevented", "background_requested", "blocking_limit", "rapid_refill_breaker",
  "prompt_too_long", "image_error", "model_error", "api_error", "malformed_tool_use_exhausted",
  "budget_exhausted", "structured_output_retry_exhausted", "tool_deferred_unavailable", "turn_setup_failed",
];
const claudeDiagnosticTools = new Set([
  "Read", "Glob", "Grep", "Bash", "Write", "Edit", "NotebookEdit", "WebFetch", "WebSearch",
]);

function requireClaudeEvent(condition, message, event) {
  if (condition) return;
  // Only print fixed labels, allowlisted values and counts from untrusted events.
  const label = (value, allowed) => allowed.includes(value) ? value : value === undefined ? "missing" : "unrecognized";
  const info = event?.rate_limit_info;
  const metadata = [
    "type=" + label(event?.type, [...claudeTranscriptTypes, "result", "error"]),
    "subtype=" + label(event?.subtype, claudeSubtypes),
    "rate_limit_info.status=" + label(info?.status, claudeRateLimitStatuses),
  ];
  if (event?.type === "result") {
    metadata.push(
      "is_error=" + label(event.is_error, [true, false]),
      "stop_reason=" + label(event.stop_reason, claudeStopReasons),
      "terminal_reason=" + label(event.terminal_reason, claudeTerminalReasons),
    );
  }
  if (info?.overageStatus !== undefined) {
    metadata.push("overageStatus=" + label(info.overageStatus, [...claudeRateLimitStatuses, "disabled"]));
  }
  if (info?.isUsingOverage !== undefined) {
    metadata.push("isUsingOverage=" + label(info.isUsingOverage, [true, false]));
  }
  if (event && claudeFailureFieldsPresent(event)) {
    const count = value => Array.isArray(value) ? value.length : label(value, []);
    metadata.push(
      "aborted=" + label(event.aborted, [true, false]),
      "error=" + (event.error == null ? "absent" : "present"),
      "errors=" + count(event.errors),
      "permission_denials=" + count(event.permission_denials),
    );
    if (Array.isArray(event.permission_denials)) {
      const tools = new Set(event.permission_denials.slice(0, 16)
        .map(denial => denial?.tool_name).filter(name => claudeDiagnosticTools.has(name)));
      if (tools.size) metadata.push("denied_tools=" + [...tools].join("|"));
    }
  }
  throw new Error(message + " (" + metadata.join(", ") + ")");
}

function claudeFailureFieldsPresent(event) {
  const failedList = value => value !== undefined && (!Array.isArray(value) || value.length > 0);
  return (event.aborted !== undefined && event.aborted !== false) || event.error != null ||
    failedList(event.errors) || failedList(event.permission_denials);
}

function claudeEventSucceeded(event) {
  return (event.is_error === undefined || event.is_error === false) && !claudeFailureFieldsPresent(event);
}

function validClaudeTranscriptEvent(event) {
  if (!plain(event) || !claudeTranscriptTypes.has(event.type)) return false;
  if (event.type === "system") return text(event.subtype);
  if (event.type === "assistant" || event.type === "user") {
    return plain(event.message) && (Array.isArray(event.message.content) ||
      event.type === "user" && typeof event.message.content === "string");
  }
  if (event.type === "rate_limit_event") {
    return plain(event.rate_limit_info) && claudeRateLimitStatuses.includes(event.rate_limit_info.status);
  }
  return true;
}

function claudeVerdict(report, session, live) {
  const transcript = Array.isArray(report);
  const result = transcript ? report.at(-1) : report;
  if (live || transcript) {
    requireClaudeEvent(plain(result) && result.type === "result" && result.subtype === "success" && result.is_error === false,
      "Claude result is missing or unsuccessful", result);
  }
  if (!plain(result) || !Object.hasOwn(result, "result")) {
    requireClaudeEvent(!live && !transcript, "Reviewer envelope lacks a JSON result", result);
    return report;
  }
  requireClaudeEvent((result.type === undefined || result.type === "result") &&
    (result.subtype === undefined || result.subtype === "success") && claudeEventSucceeded(result),
  "Reviewer reported an unsuccessful result", result);
  requireClaudeEvent(!session || result.session_id === session, "Reviewer session differs from the launch", result);
  if (transcript) {
    requireClaudeEvent(result.session_id === undefined || text(result.session_id), "Invalid Claude transcript session", result);
    for (const event of report.slice(0, -1)) {
      requireClaudeEvent(validClaudeTranscriptEvent(event), "Invalid Claude transcript event", event);
      requireClaudeEvent(event.session_id === undefined || event.session_id === result.session_id,
        "Claude transcript session differs from the result", event);
      const info = event.rate_limit_info;
      const allowedOverage = event.type === "rate_limit_event" &&
        (info.overageStatus === "allowed" || info.overageStatus === "allowed_warning") &&
        info.isUsingOverage === true;
      requireClaudeEvent(claudeEventSucceeded(event) && event.event !== "error" &&
        (info?.status !== "rejected" || allowedOverage) &&
        (event.subtype === undefined || text(event.subtype) && !/(^|[_.-])(error|failed)([_.-]|$)/i.test(event.subtype)),
      "Claude transcript reported an unsuccessful event", event);
    }
  }
  requireClaudeEvent(typeof result.result === "string", "Reviewer envelope lacks a JSON result", result);
  return verdictJson(result.result);
}

export function parseVerdict(source, expectedHead, { format = "text", session } = {}) {
  const liveClaude = format === "claude-json" && session !== undefined;
  const report = liveClaude ? json(source) : verdictJson(source);
  const value = format === "claude-json" || format === "prior-review"
    ? claudeVerdict(report, session, liveClaude) : report;
  fields(value, ["target", "verdict", "findings", "coverage_limitations"], "verdict");
  need(sha(value.target) && value.target === expectedHead, "Verdict target differs from the exact candidate HEAD");
  need(["approve", "changes-requested"].includes(value.verdict) &&
    Array.isArray(value.findings) && Array.isArray(value.coverage_limitations) &&
    value.coverage_limitations.every(text),
  "Invalid verdict disposition or coverage");
  for (const finding of value.findings) {
    fields(finding, ["severity", "path", "summary"], "finding", ["line"]);
    need(severities.includes(finding.severity) && relative(finding.path) && text(finding.summary) &&
      (!Object.hasOwn(finding, "line") || Number.isSafeInteger(finding.line) && finding.line > 0),
    "Invalid finding severity, path, summary or line");
  }
  need(value.verdict !== "approve" || value.findings.every(({ severity }) => severity === "low"),
  "Invalid verdict disposition or coverage");
  return value;
}

export function transportVerdict({ stdout, format }, head, session) {
  if (format === "text") return parseVerdict(stdout, head);
  if (format === "claude-json") return parseVerdict(stdout, head, { format, session });
  if (format === "agy-print-json") {
    const result = parseStrictJson(stdout);
    need(plain(result) && result.status === "SUCCESS" && text(result.conversation_id) &&
      (result.error === undefined || result.error === "") && typeof result.response === "string",
    "Unsuccessful or invalid AgY result");
    need(!result.denied_actions?.length, "AgY result contains denied actions");
    need(result.response.trim(), "AgY result has an empty response");
    return parseVerdict(result.response, head);
  }
  const events = utf8(stdout).trim().split(/\r?\n/).map(json);
  const first = events[0];
  const last = events.at(-1);
  need(events.every((event) => plain(event) && !["error", "turn.failed"].includes(event.type) &&
    event.event !== "error"), "Reviewer stream reported an error");
  if (format === "codex-json") {
    const answer = events.findLast(({ type, item }) => type === "item.completed" && item?.type === "agent_message");
    need(first.type === "thread.started" && text(first.thread_id) && last.type === "turn.completed" &&
      typeof answer?.item.text === "string", "Incomplete Codex reviewer stream");
    return parseVerdict(answer.item.text, head);
  }
  need(format === "agy-json" && first.event === "init" && text(first.conversation_id) &&
    last.event === "result" && last.result?.status === "SUCCESS" &&
    last.result.conversation_id === first.conversation_id && typeof last.result.response === "string",
  "Incomplete AgY reviewer stream");
  return parseVerdict(last.result.response, head);
}
