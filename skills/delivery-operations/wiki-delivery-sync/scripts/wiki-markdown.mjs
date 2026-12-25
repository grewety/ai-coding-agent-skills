function malformed() {
  throw new Error("Malformed frontmatter value");
}

// Preserve raw collections except for fields whose schema calls for decoded entries.
const decodedTags = Symbol("gate tags");

function fieldValue(text, field) {
  let pos = 0;
  function space() {
    while (text[pos] === " " || text[pos] === "\t") pos++;
  }
  function quoted() {
    const start = pos;
    const quote = text[pos++];
    while (pos < text.length) {
      const char = text[pos++];
      if (quote === '"' && char === "\\") {
        pos++;
      } else if (char === quote) {
        if (quote === "'" && text[pos] === "'") {
          pos++;
          continue;
        }
        if (quote === "'") return text.slice(start + 1, pos - 1).replace(/''/g, "'");
        try {
          return JSON.parse(text.slice(start, pos));
        } catch {
          malformed();
        }
      }
    }
    malformed();
  }
  function scalar(flow, key = false) {
    if (text[pos] === '"' || text[pos] === "'") return quoted();
    const start = pos;
    while (pos < text.length) {
      const char = text[pos];
      if (flow && ",[]{}".includes(char)) break;
      if (char === ":" && (key || pos + 1 === text.length || /\s/.test(text[pos + 1]) ||
        (flow && ",[]{}".includes(text[pos + 1])))) break;
      if (char === "#" && (pos === start || /\s/.test(text[pos - 1]))) malformed();
      pos++;
    }
    const value = text.slice(start, pos).trimEnd();
    if (!value || /^(?:[-?:](?:\s|$)|[,\]{}&*!|>%@`])/.test(value)) malformed();
    return value;
  }
  function value(depth) {
    if (depth > 32) malformed();
    const start = pos;
    const mapping = text[pos] === "{";
    if (!mapping && text[pos] !== "[") {
      const plain = !["'", '"'].includes(text[pos]);
      const result = scalar(depth > 0);
      if (plain && field === "custom_review_gates") {
        if (result === "true" || result === "false") return result === "true";
        if (/^(?:null|~)$/i.test(result)) return null;
      }
      return result;
    }
    const end = mapping ? "}" : "]";
    const keys = new Set();
    const entries = [];
    const object = Object.create(null);
    pos++;
    space();
    while (text[pos] !== end) {
      let key;
      if (mapping) {
        key = scalar(true, true);
        space();
        if (keys.has(key) || text[pos++] !== ":") malformed();
        keys.add(key);
        space();
      }
      if (mapping) object[key] = value(depth + 1);
      else entries.push(value(depth + 1));
      space();
      if (text[pos] === end) break;
      if (text[pos++] !== ",") malformed();
      space();
    }
    pos++;
    if (field === "custom_review_gates") return mapping ? object : entries;
    if (field === decodedTags && !depth && !mapping) return entries;
    return field === "trusted_approvers" && !depth && !mapping ? entries : text.slice(start, pos);
  }
  const result = value(0);
  if (pos !== text.length) malformed();
  return result;
}

// Only this list accepts flat mappings. Keep the existing scalar-list grammar elsewhere.
function gateField(gate, line) {
  const match = /^([a-z0-9_]+): +(.+)$/.exec(line);
  if (!match || Object.hasOwn(gate, match[1])) throw new Error("Malformed custom_review_gates entry");
  gate[match[1]] = fieldValue(match[2], "custom_review_gates");
}

export function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  const source = normalized.replace(/^\uFEFF/, "");
  const opening = /^---[ \t]*(?:\n|$)/.exec(source);
  if (!opening) return { data: {}, body: normalized };
  const rest = source.slice(opening[0].length);
  const close = /^---[ \t]*(?:\n|$)/m.exec(rest);
  if (!close) throw new Error("Unclosed frontmatter");
  const header = rest.slice(0, close.index);
  // LF and tab are the only control characters allowed in a normalized header.
  if (/(?![\n\t])[\p{Cc}\p{Zl}\p{Zp}]/u.test(header)) malformed();
  const data = {};
  let gateIndent;
  let listKey;
  let indent;
  for (const line of header.split("\n")) {
    if (!line.trim() || /^ *#/.test(line)) continue;
    const item = /^( *)-[ \t]+(.*)$/.exec(line);
    if (item && listKey) {
      indent ??= item[1];
      if (indent !== item[1]) malformed();
      data[listKey] ??= [];
      if (listKey === "custom_review_gates") {
        const first = item[2].trim();
        if (first.startsWith("{")) {
          gateIndent = undefined;
          data[listKey].push(fieldValue(first, listKey));
        } else {
          gateIndent = line.indexOf(first);
          const gate = Object.create(null);
          gateField(gate, first);
          data[listKey].push(gate);
        }
      } else {
        data[listKey].push(fieldValue(item[2].trim()));
      }
      continue;
    }
    if (listKey === "custom_review_gates" && line.startsWith(" ")) {
      if (line.length - line.trimStart().length !== gateIndent) malformed();
      gateField(data[listKey].at(-1), line.trim());
      continue;
    }
    const match = /^([\p{L}\p{N}_][\p{L}\p{N}_. -]*):(?:[ \t]+(.*))?$/u.exec(line);
    if (!match) throw new Error("Malformed frontmatter line");
    const key = match[1].trimEnd();
    if (Object.hasOwn(data, key)) throw new Error("Duplicate frontmatter key");
    const raw = match[2]?.trim();
    gateIndent = undefined;
    listKey = raw ? undefined : key;
    indent = undefined;
    const value = !raw || raw === "null" || raw === "~" ? null : fieldValue(raw, key);
    Object.defineProperty(data, key, { value, enumerable: true, writable: true, configurable: true });
  }
  return { data, body: rest.slice(close.index + close[0].length) };
}

export function gateTags(raw) {
  if (raw == null || typeof raw === "string" && !raw.trim()) return [];
  const flow = typeof raw === "string" && raw.startsWith("[") && raw.endsWith("]");
  const tags = flow ? fieldValue(raw, decodedTags) : raw;
  return Array.isArray(tags) ? tags : tags.split(",");
}

export function readGoalContract(text) {
  let fence = null;
  let contract = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (!fence.lines && marker && marker[1][0] === "`" && marker[2].trim().startsWith("openspec-goal-contract")) {
        throw new Error("Invalid nested goal contract fence");
      }
      if (marker && marker[1][0] === fence.marker[0] && marker[1].length >= fence.marker.length && !marker[2].trim()) {
        if (fence.lines) contract = fence.lines.join("\n");
        fence = null;
      } else {
        fence.lines?.push(line);
      }
    } else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      const info = marker[2].trim();
      const goal = info.startsWith("openspec-goal-contract");
      if (goal && (info !== "openspec-goal-contract" || contract !== null)) throw new Error("Invalid or multiple goal contract fences");
      fence = { marker: marker[1], lines: goal ? [] : null };
    }
  }
  if (fence?.lines) throw new Error("Invalid goal contract fence");
  return contract;
}

export function extractMarkdownSection(body, headingName) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const startRe = new RegExp(`^##\\s+${headingName}\\b`, "i");
  let active = false;
  let fenced = false;
  const collected = [];
  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      if (active) collected.push(line);
      continue;
    }
    if (!fenced && /^##\s+/.test(line)) {
      if (active) break;
      if (startRe.test(line)) active = true;
      continue;
    }
    if (active) collected.push(line);
  }
  return collected.join("\n");
}

export function extractBacktickSpans(text) {
  const spans = [];
  let fenced = false;
  for (const line of text.split("\n")) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    for (const match of line.matchAll(/`([^`\n]+)`/g)) {
      spans.push(match[1].trim());
    }
  }
  return spans;
}

export function projectPlaybook(text) {
  const { data, body } = parseFrontmatter(text);
  const companions = String(data.parallel_companions ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const section = body.match(/^##\s+Parallelism & Conflict Playbook\s*#*\s*$([\s\S]*?)(?=^#{1,2}\s|$(?![\s\S]))/m);
  const missing = companions.filter((p) => {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !section || !new RegExp(`(?<![A-Za-z0-9._/-])${escaped}(?![A-Za-z0-9._/-])`).test(section[1]);
  });
  return { data, companions, missing, hasSection: Boolean(section) };
}

export function markdownOutsideCode(text) {
  const lines = text.split("\n");
  let fenced = false;
  return lines.map((line) => {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      return "";
    }
    if (fenced) return "";
    return line.replace(/`[^`]*`/g, "");
  });
}
