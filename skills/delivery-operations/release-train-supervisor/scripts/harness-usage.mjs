import { closeSync, constants, fstatSync, lstatSync, openSync, readSync } from "node:fs";
import path from "node:path";

export const harnesses = ["claude", "codex", "agy", "pi"];
export const categories = ["input", "output", "cacheRead", "cacheWrite", "reasoning", "totalTokens"];
export const isCount = value => Number.isSafeInteger(value) && value >= 0;
const count = value => isCount(value) ? value : null;
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const id = value => (typeof value === "string" && value.length) || isCount(value) ? String(value) : null;

const messages = {
  missing: "Session file missing",
  unreadable: "Cannot read regular session file",
  empty: "No session records",
  unsupported_schema: "No recognized usage",
  malformed: "Invalid session record",
  limit: "Observation limit reached",
  overlap: "Uncertain or overlapping observations",
  resumed_boundary: "Session boundary unknown",
  missing_token_category: "Incomplete token categories",
  unverified_input: "Input accounting unverified",
  attribution: "Unknown or unsafe identifier",
  tools: "Incomplete tool observations",
  inconsistent: "Inconsistent usage counters",
};
export const knownReason = code => typeof code === "string" && Object.hasOwn(messages, code);
export function diagnostic(code) {
  return knownReason(code) ? { code, message: messages[code] } : null;
}

// Label fields are data, never paths, free-form messages or credential carriers.
export function safeLabel(value) {
  return typeof value === "string" && /^[a-zA-Z0-9._:/-]{1,128}$/.test(value) &&
    value.split("/").every(segment => !/^[a-z]:/i.test(segment) &&
      /^[a-z0-9][a-z0-9._-]*(?::[a-z0-9._-]+)?$/i.test(segment) &&
      !/(?:secret|token|password|prompt|api[-_]?key|bearer|private|^sk[-_]|^gh[pousr]_|^github_pat_|^AKIA|^AIza|[a-z0-9]{32})/i.test(segment));
}

const maximum = { bytes: 16 * 1024 * 1024, lines: 50000, lineBytes: 1024 * 1024 };
function budget(limits) {
  const result = {};
  for (const [key, cap] of Object.entries(maximum)) {
    result[key] = isCount(limits?.[key]) ? Math.min(cap, limits[key]) : cap;
  }
  return result;
}

// Share one budget across all selected files, including skipped history.
function scan(file, remaining, visit, mark) {
  let fd;
  try {
    const stat = lstatSync(file);
    if (!stat.isFile()) return mark("unreadable");
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const opened = fstatSync(fd);
    if (!opened.isFile() || opened.ino !== stat.ino || opened.dev !== stat.dev) return mark("unreadable");
    const buffer = Buffer.alloc(65536);
    const decoder = new TextDecoder("utf8", { fatal: true });
    let pending = Buffer.alloc(0);
    let line = 0;
    function consume(bytes) {
      remaining.lines--;
      line++;
      let row;
      try {
        const source = decoder.decode(bytes).trim();
        if (!source) return;
        row = JSON.parse(source);
      } catch {
        return mark("malformed");
      }
      if (!object(row)) return mark("malformed");
      visit(row, line, bytes.toString("utf8"));
    }
    let left = opened.size;
    while (left > 0) {
      if (!remaining.lines || !remaining.bytes) return mark("limit");
      const size = readSync(fd, buffer, 0, Math.min(buffer.length, remaining.bytes, left));
      if (!size) return mark("unreadable");
      left -= size;
      remaining.bytes -= size;
      let start = 0;
      const chunk = buffer.subarray(0, size);
      while (start < size) {
        if (!remaining.lines) return mark("limit");
        const end = chunk.indexOf(10, start);
        const part = chunk.subarray(start, end < 0 ? size : end);
        if (pending.length + part.length > remaining.lineBytes) return mark("limit");
        pending = Buffer.concat([pending, part]);
        if (end < 0) break;
        consume(pending);
        pending = Buffer.alloc(0);
        start = end + 1;
      }
    }
    if (pending.length) consume(pending);
    if (fstatSync(fd).size !== opened.size) mark("unreadable");
  } catch (error) {
    mark(error.code === "ENOENT" ? "missing" : "unreadable");
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function normalize(harness, usage) {
  if (!object(usage)) return null;
  const pi = harness === "pi";
  let input = count(pi ? usage.input : usage.input_tokens);
  const output = count(pi ? usage.output : usage.output_tokens);
  let cacheRead, cacheWrite, reasoning;
  let totalTokens = count(pi ? usage.totalTokens : usage.total_tokens);
  switch (harness) {
    case "claude":
      cacheRead = count(usage.cache_read_input_tokens);
      cacheWrite = count(usage.cache_creation_input_tokens);
      reasoning = count(usage.output_tokens_details?.thinking_tokens);
      totalTokens = [input, output, cacheRead, cacheWrite].every(isCount)
        ? count(input + output + cacheRead + cacheWrite) : null;
      break;
    case "codex":
      cacheRead = count(usage.cached_input_tokens);
      cacheWrite = count(usage.cache_write_input_tokens);
      reasoning = count(usage.reasoning_output_tokens);
      input = input === null || cacheRead === null ? null : Math.max(0, input - cacheRead - (cacheWrite ?? 0));
      break;
    case "agy":
      input = null;
      cacheRead = count(usage.cache_read_tokens);
      cacheWrite = null;
      reasoning = count(usage.thinking_tokens);
      break;
    case "pi":
      cacheRead = count(usage.cacheRead);
      cacheWrite = count(usage.cacheWrite);
      reasoning = count(usage.reasoning);
  }
  const tokens = { input, output, cacheRead, cacheWrite, reasoning, totalTokens };
  return Object.values(tokens).some(isCount) ? tokens : null;
}

export function aggregateUsage(samples, mark) {
  const groups = new Map();
  for (const { provider, model, tokens } of samples) {
    const key = JSON.stringify([provider, model]);
    const prior = groups.get(key);
    if (!prior && groups.size === 32) {
      mark("limit");
      break;
    }
    const { input, output, cacheRead, cacheWrite, reasoning, totalTokens } = tokens;
    if ((reasoning !== null && output !== null && reasoning > output) ||
        ([input, output, cacheRead, cacheWrite, totalTokens].every(isCount) &&
         input + output + cacheRead + cacheWrite !== totalTokens)) mark("inconsistent", false);
    const entry = { provider, model };
    for (const field of categories) {
      const current = tokens[field];
      const previous = prior ? prior[field] : 0;
      entry[field] = current === null || previous === null ? null : count(current + previous);
      if (entry[field] === null) mark("missing_token_category", false);
    }
    groups.set(key, entry);
  }
  return [...groups.values()];
}

function observeFile(state, source, index, remaining) {
  const { harness, mark, samples, tools } = state;
  const file = source?.file;
  if (typeof file !== "string" || !file) return mark("missing");
  const subagent = path.basename(path.dirname(file)) === "subagents" || source.subagent;
  if (source.startLine !== undefined && (!isCount(source.startLine) || !source.startLine)) return mark("malformed");
  let model = source.model;
  let provider = source.provider;
  let session = source.sessionId;
  let resumed = source.sessionOrigin === "resumed";
  let baseline;
  let rows = 0;
  let usable = false;
  let failed = false;
  const keylessRows = new Set();
  function replay(key, raw) {
    if (key) return false;
    if (keylessRows.size) mark("overlap");
    if (keylessRows.has(raw)) return true;
    keylessRows.add(raw);
    return false;
  }
  const events = [];
  const fallbackTools = new Set();
  let blocks = false;
  let serial = 0;
  function label(value) {
    if (safeLabel(value)) return value;
    mark("attribution", false);
    return "unknown";
  }
  function tool(key, fallback) {
    if (!key && !fallback) mark("tools");
    tools.add(key ? "id:" + key : "local:" + (fallback ?? index + ":" + serial++));
  }
  function add(key, usage, name = model, vendor = provider, child = subagent) {
    const tokens = normalize(harness, usage);
    if (!tokens) return mark("malformed");
    usable = true;
    if (!key) {
      if (child || index > 0) {
        mark("overlap");
        if (index > 0) return;
      }
      key = "line:" + serial++;
    } else key = "id:" + key;
    const sample = { provider: label(vendor), model: label(name), tokens };
    const prior = samples.get(key);
    if (prior && JSON.stringify(prior) !== JSON.stringify(sample)) {
      if (harness !== "claude" || prior.model !== sample.model || prior.provider !== sample.provider) {
        return mark("overlap");
      }
      // A Claude message can be split across snapshots and tool blocks.
      for (const field of categories) {
        const previous = prior.tokens[field];
        if (previous !== null && (tokens[field] === null || previous > tokens[field])) tokens[field] = previous;
      }
      if ([tokens.input, tokens.output, tokens.cacheRead, tokens.cacheWrite].every(isCount)) {
        tokens.totalTokens = count(tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite);
      }
    }
    samples.set(key, sample);
  }

  scan(file, remaining, (row, line, raw) => {
    rows++;
    const p = row.payload ?? {};
    const message = row.message ?? {};
    const content = Array.isArray(message.content) ? message.content : [];
    const selected = line >= (source.startLine ?? 1);
    if (row.resume || row.resumed || row.type === "resume" || row.continuation ||
        row.init?.continuation || row.init?.resume || row.parentSession || p.forked_from_id ||
        p.resume || p.resumed || p.source === "resume") resumed = true;
    switch (harness) {
      case "claude": {
        if ((row.parentUuid && rows === 1) || (session && row.sessionId && session !== row.sessionId)) resumed = true;
        session ??= row.sessionId;
        if (!selected) return;
        if (row.uuid) {
          if (state.replays.has(raw)) return;
          state.replays.add(raw);
        }
        if (row.type === "tools-used" && Array.isArray(row.tools)) {
          row.tools.forEach((item, i) => fallbackTools.add(id(item?.id) ?? (row.uuid ?? line) + ":" + i));
        }
        if (row.type !== "assistant") return;
        blocks ||= content.length > 0;
        for (const item of content) {
          if (item?.type === "tool_use") tool(id(item.id));
        }
        if (message.usage) {
          const key = id(message.id) ?? id(row.requestId);
          if (!key) mark("overlap");
          add(key, message.usage, message.model ?? row.requestedModel, "anthropic", row.isSidechain || subagent);
        }
        break;
      }
      case "pi": {
        if (row.type === "session") {
          if (session && row.id !== session) resumed = true;
          session = row.id;
        }
        if (row.type === "model_change") {
          provider = row.provider;
          model = row.modelId;
        }
        if (!selected || row.type !== "message" || message.role !== "assistant") return;
        const key = id(message.responseId) ?? id(row.responseId) ?? id(row.id);
        if (message.usage) {
          if (replay(key, raw)) return;
          add(key, message.usage, message.model ?? message.responseModel ?? row.responseModel, message.provider);
        }
        content.forEach((item, i) => {
          if (["toolCall", "tool_use"].includes(item?.type)) tool(id(item.id), key && key + ":" + i);
        });
        break;
      }
      case "agy": {
        if (row.event === "init") model = row.init?.model ?? model;
        if (!selected) return;
        if (row.event === "result" && row.result?.usage) {
          const name = row.result.model ?? row.model ?? model;
          const vendor = /^claude/i.test(name) ? "anthropic" : /^gpt/i.test(name) ? "openai" : "google";
          const key = id(row.result.response_id) ?? id(row.id);
          if (replay(key, raw)) return;
          add(key, row.result.usage, name, provider ?? vendor);
          mark("unverified_input", false);
        }
        const step = row.step ?? row.step_update ?? row;
        if (row.event === "step_update" && (step.type === "tool_call" || step.tool_call)) {
          const stepIndex = id(row.step_index);
          tool(id(step.tool_call?.id) ?? id(step.call_id) ?? id(step.id) ?? id(row.step_id),
            stepIndex && index + ":step:" + stepIndex);
        }
        break;
      }
      case "codex":
        if (row.type === "session_meta") {
          provider = p.model_provider ?? "openai";
          session = id(p.id) ?? session;
          if (p.source?.subagent) source.subagent = true;
        }
        if (row.type === "turn_context") model = p.model ?? model;
        if (!selected) {
          if (row.type === "event_msg" && p.type === "token_count" && p.info?.total_token_usage) {
            baseline = p.info.total_token_usage;
          }
          return;
        }
        if (row.type === "response_item" &&
            ["function_call", "custom_tool_call", "local_shell_call"].includes(p.type)) {
          tool(id(p.call_id) ?? id(p.id), index + ":" + line);
        }
        if (row.type === "token_usage_record") {
          state.recordSessions.add(id(session));
          const key = id(p.response_id) ?? id(row.response_id);
          if (!key) mark("overlap");
          add(key, p.usage, p.model, provider ?? "openai");
        }
        if (row.type === "event_msg" && p.type === "token_count" && object(p.info)) {
          events.push({ info: p.info, name: p.model ?? model, key: id(p.response_id) ?? id(row.id) ??
            id(p.event_id) ?? id(row.timestamp) ?? id(p.turn_id) });
        }
    }
  }, code => {
    failed = true;
    mark(code);
  });

  if (resumed) {
    if (!subagent && !source.subagent) state.resumed = true;
    if (!source.startLine) mark("resumed_boundary");
  }
  if (!blocks) for (const key of fallbackTools) tool(key);
  // Resolve event fallbacks after all files so a later copy with native
  // response records takes precedence over events for the same thread.
  if (events.length) state.fallbacks.push(() => {
    if (state.recordSessions.has(id(session))) return;
    const thread = id(session) ?? "unknown";
    const totals = events.filter(event => isCount(event.info.total_token_usage?.total_tokens));
    const lastOnly = events.every(event => object(event.info.last_token_usage));
    if (lastOnly) {
      for (const { info, name, key } of events) {
        const total = info.total_token_usage?.total_tokens;
        const identity = isCount(total) ? "total:" + total : key;
        if (!identity) mark("overlap");
        const eventKey = identity ?? JSON.stringify(info.last_token_usage);
        add(JSON.stringify([thread, eventKey]), info.last_token_usage, name, provider ?? "openai");
      }
    } else if (totals.length) {
      const latest = totals.at(-1);
      const mixed = new Set(events.map(event => event.name)).size > 1;
      if (events.length !== totals.length) mark("overlap");
      if (mixed || totals.some((event, i) => i &&
          event.info.total_token_usage.total_tokens < totals[i - 1].info.total_token_usage.total_tokens)) {
        mark("overlap");
      } else if (resumed || source.startLine > 1) {
        const current = latest.info.total_token_usage;
        if (!isCount(baseline?.total_tokens) || baseline.total_tokens > current.total_tokens) {
          return mark("resumed_boundary");
        }
        const delta = {};
        for (const field of Object.keys(current)) {
          if (isCount(current[field]) && isCount(baseline[field])) delta[field] = current[field] - baseline[field];
        }
        add("delta:" + thread, delta, latest.name, provider ?? "openai");
      } else {
        add("session:" + thread, latest.info.total_token_usage, latest.name, provider ?? "openai");
      }
    } else mark("unsupported_schema");
  });
  if (!usable && !events.length && !failed) mark(rows ? "unsupported_schema" : "empty");
}

export function extractHarnessUsage({ harness, files = [], limits, ...options }) {
  const remaining = budget(limits);
  const reasons = new Set();
  const coverage = { tokensPartial: false, toolsPartial: false, limitExceeded: false, reasons: [] };
  const state = {
    harness, samples: new Map(), tools: new Set(), replays: new Set(), recordSessions: new Set(),
    fallbacks: [], mark, resumed: options.sessionOrigin === "resumed",
  };
  function mark(code, affectsTools = true) {
    reasons.add(code);
    coverage.tokensPartial ||= code !== "tools";
    coverage.toolsPartial ||= affectsTools;
    coverage.limitExceeded ||= code === "limit";
  }
  if (!harnesses.includes(harness)) mark("unsupported_schema");
  else if (!Array.isArray(files) || !files.length) mark("missing");
  else {
    const seen = new Set();
    if (files.length > 32) mark("limit");
    for (const [index, item] of files.slice(0, 32).entries()) {
      const source = typeof item === "string" ? { ...options, file: item } : { ...options, ...item };
      if (seen.has(source.file)) continue;
      seen.add(source.file);
      observeFile(state, source, index, remaining);
      if (!remaining.lines || !remaining.bytes) {
        if (index + 1 < files.length) mark("limit");
        break;
      }
    }
  }
  for (const fallback of state.fallbacks) fallback();
  const attribution = aggregateUsage(state.samples.values(), mark);
  const usable = attribution.length > 0;
  if (!usable && !reasons.size) mark("unsupported_schema");
  if (!usable || (harness === "agy" && !state.tools.size)) mark("tools");
  coverage.reasons = [...reasons];
  const cause = coverage.reasons.find(code => code === "unsupported_schema" || code === "empty")
    ?? coverage.reasons[0];
  return {
    status: usable ? "usable" : "unavailable",
    sessionOrigin: usable ? (state.resumed ? "resumed" : "fresh") : null,
    attribution,
    toolCalls: usable && (!coverage.toolsPartial || state.tools.size) ? state.tools.size : null,
    coverage,
    diagnostics: usable ? null : diagnostic(cause),
  };
}
