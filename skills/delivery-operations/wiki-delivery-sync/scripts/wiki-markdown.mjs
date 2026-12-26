import { lstatSync, readdirSync } from "node:fs";
import { posix as path } from "node:path";

function malformed() {
  throw new Error("Malformed frontmatter value");
}

// Preserve raw collections except for fields whose schema calls for decoded entries.
const decodedLists = new Set(["trusted_approvers", "tags", "labels"]);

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
    return !depth && !mapping && decodedLists.has(field) ? entries : text.slice(start, pos);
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
  return Array.isArray(raw) ? raw : raw.split(",");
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

// Preserve offsets so callers can edit only destination spans in the original text.
function maskInline(lines, start, end) {
  const block = lines.slice(start, end).join("\n");
  const runs = [...block.matchAll(/`+/g)];
  const next = new Map();
  for (let i = runs.length - 1; i >= 0; i--) {
    const run = runs[i];
    run.close = next.get(run[0]);
    next.set(run[0], i);
  }
  let offset = 0;
  const parts = [];
  for (let i = 0; i < runs.length; i++) {
    const { index, close } = runs[i];
    if (close === undefined) continue;
    let before = index;
    while (block[before - 1] === "\\") before--;
    if ((index - before) % 2) continue;
    const stop = runs[close].index + runs[close][0].length;
    parts.push(block.slice(offset, index), block.slice(index, stop).replace(/[^\n]/g, " "));
    offset = stop;
    i = close;
  }
  if (offset) {
    parts.push(block.slice(offset));
    const masked = parts.join("").split("\n");
    for (let i = start; i < end; i++) lines[i] = masked[i - start];
  }
}

function matchContainers(line, containers) {
  let count = 0;
  let rest = line;
  for (const container of containers) {
    if (container === "quote") {
      const prefix = /^[ \t]*>[ \t]?/.exec(rest);
      if (!prefix) break;
      rest = rest.slice(prefix[0].length);
    } else {
      // Blank lines continue a list but still need any inner quote markers.
      const indent = /^[ \t]*/.exec(rest)[0];
      if (rest.trim() && indent.replaceAll("\t", "    ").length < container) break;
      rest = rest.slice(Math.min(container, indent.length));
    }
    count++;
  }
  return { count, rest };
}

function blockLine(line, activeList = []) {
  const { count, rest } = matchContainers(line, activeList);
  const containers = activeList.slice(0, count);
  let depth = containers.filter(value => value === "quote").length;
  let list = false;
  let offset = line.length - rest.length;
  const marker = /([ \t]*)(?:(>)[ \t]?|(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$))/y;
  while (offset < line.length) {
    marker.lastIndex = offset;
    const match = marker.exec(line);
    if (!match) break;
    if (match[2]) {
      depth++;
      containers.push("quote");
    } else {
      list = true;
      // Both ordered and bullet examples can continue with two spaces.
      containers.push(match[1].length + 2);
    }
    offset = marker.lastIndex;
  }
  return { depth, list, containers, content: line.slice(offset).trim() };
}

// An explicitly paired, indented example can contain flush-left sample
// list items. Give its closing delimiter precedence over those markers.
function pairedExample(lines, opening, marker) {
  const indent = /^[ \t]+/.exec(lines[opening])?.[0];
  if (!indent) return false;
  for (let i = opening + 1; i < lines.length; i++) {
    const next = /^([ \t]*)(`{3,}|~{3,})(.*)\r?$/.exec(lines[i]);
    if (next) return next[1] === indent && next[2].startsWith(marker) && !next[3].trim();
  }
  return false;
}

function tableCells(content) {
  const cells = content.split(/(?<!\\)\|/);
  if (cells.length < 2) return [];
  if (!cells[0]) cells.shift();
  if (!cells.at(-1)) cells.pop();
  return cells;
}

function startsTable(header, nextLine, depth) {
  if (!header.includes("|") || !nextLine?.includes("|")) return false;
  const next = blockLine(nextLine);
  if (next.depth !== depth) return false;
  const cells = tableCells(next.content);
  return cells.length > 0 && cells.every(cell => /^:?-+:?$/.test(cell.trim())) &&
    cells.length === tableCells(header).length;
}

function separateBlock(content) {
  return !content || /^#{1,6}(?:\s|$)/.test(content) ||
    /^(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(content);
}

export function markdownOutsideCode(text, { stripFrontmatter = false } = {}) {
  const lines = text.split("\n");
  let start = 0;
  if (stripFrontmatter && /^\uFEFF?---[ \t]*\r?$/.test(lines[0])) {
    const close = lines.findIndex((line, i) => i && /^---[ \t]*\r?$/.test(line));
    if (close > 0) {
      start = close + 1;
      lines.fill("", 0, start);
    }
  }
  let fence;
  let activeList = [];
  let quoteDepth = 0;
  let inTable = false;
  for (let i = start; i < lines.length; i++) {
    if (fence) {
      const { count, rest } = matchContainers(lines[i], fence.containers);
      if (count === fence.containers.length) {
        const code = rest.trim();
        lines[i] = "";
        if (code.startsWith(fence.marker) && /^(?:`+|~+)$/.test(code)) {
          fence = undefined;
          start = i + 1;
        }
        continue;
      }
      // A sibling item or the end of the enclosing block also ends its fence.
      fence = undefined;
      start = i;
    }
    const { depth, list, containers, content } = blockLine(lines[i], activeList);
    // Keep indentation for continuation lines. Quotes after the last list
    // marker are parsed afresh because a blank line can end just the quote.
    const lastList = containers.findLastIndex(value => value !== "quote");
    activeList = containers.slice(0, lastList + 1);
    const marker = /^(`{3,}|~{3,})(.*)$/.exec(content);
    if (depth !== quoteDepth || list) inTable = false;
    inTable = inTable ? tableCells(content).length > 0 : startsTable(content, lines[i + 1], depth);
    const standalone = inTable || separateBlock(content);
    // Fewer quote markers on plain paragraph lines are lazy continuations.
    // Retain the paragraph depth so an explicit marker can resume the quote.
    if (depth < quoteDepth && start < i && !list && !marker && !standalone) continue;
    if (depth !== quoteDepth || list) {
      maskInline(lines, start, i);
      start = i;
    }
    quoteDepth = depth;
    if (marker && !(marker[1][0] === "`" && marker[2].includes("`"))) {
      maskInline(lines, start, i);
      inTable = false;
      const paired = !list && !depth && containers.length && pairedExample(lines, i, marker[1]);
      fence = { marker: marker[1], containers: paired ? [] : containers };
      lines[i] = "";
    } else if (standalone) {
      maskInline(lines, start, i);
      maskInline(lines, i, i + 1);
      start = i + 1;
    }
  }
  if (!fence) maskInline(lines, start, lines.length);
  // Escaped brackets cannot delimit Markdown labels.
  return lines.map(line => line.replace(/\\+[\[\]]/g, run =>
    run.length % 2 === 0 ? " ".repeat(run.length) : run));
}

export const portabilityLanes = ["later", "next", "now", "parked"];
const automaticNote = "Advisory: brief-ship will rebase automatically. Do not add ../ by hand.";
const manualNote = "Cannot safely rebase this link. Use a repo-relative path in backticks or an intra-vault link through a common ancestor.";

// Consume destinations in source order. Closing an image label leaves the
// enclosing link label open, so both targets receive their own edit.
function* destinations(line) {
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "[") depth++;
    if (line[i] !== "]" || !depth) continue;
    depth--;
    if (line[i + 1] !== "(") continue;
    const end = line.indexOf(")", i + 2);
    if (end < 0) break;
    const spec = line.slice(i + 2, end);
    const value = spec.trimStart();
    const raw = value.split(/\s+["']/)[0].trimEnd();
    if (raw) yield { column: end - value.length, raw };
    i = end;
  }
}

function normalizedTarget(directory, relative) {
  return path.join(directory, relative).replace(/\/+$/, "");
}

function* briefDestinations(text) {
  const original = text.split("\n");
  let offset = 0;
  for (const [index, line] of markdownOutsideCode(text, { stripFrontmatter: true }).entries()) {
    const start = offset;
    offset += original[index].length + 1;
    for (const { column, raw } of destinations(line)) {
      if (/^(?:[a-z][a-z0-9+.-]+:|#)/i.test(raw)) continue;
      const entry = { line: index + 1, offset: start + column, raw };
      const value = raw.split("#", 1)[0];
      let decoded;
      try {
        decoded = decodeURIComponent(value);
      } catch {
        // Report invalid escapes with the other broken links during collection.
      }
      if (!decoded || /^(?:\/|[a-z]:)|[\\\x00-\x1f]/i.test(decoded) || /\p{Cc}/u.test(raw) ||
          original[index].slice(column, column + raw.length) !== raw) decoded = null;
      yield { entry, decoded };
    }
  }
}

function archiveName(resolve, changes, changeId) {
  const active = resolve(changes + "/" + changeId);
  try {
    if (!lstatSync(active).isDirectory()) throw new Error("Unsafe active change directory");
    return null;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const archive = resolve(changes + "/archive");
  let names;
  try {
    names = readdirSync(archive).filter(name => name.endsWith("-" + changeId));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  if (!names.length) return null;
  if (names.length > 1) throw new Error("Ambiguous change archive for " + changeId);
  const directory = resolve(changes + "/archive/" + names[0]);
  if (!lstatSync(directory).isDirectory()) throw new Error("Unsafe archive directory");
  return names[0];
}

export function archiveBriefLinks(file, text, changeId, resolve) {
  if (!text.includes(changeId) && !text.includes("%")) return { text, preview: [] };
  const archives = new Map();
  const preview = [];
  const chunks = [];
  let end = 0;
  for (const { entry: { raw, line, offset }, decoded } of briefDestinations(text)) {
    if (!decoded?.includes("openspec/changes/")) continue;
    const parts = decoded.split("/");
    // A nested example under another change or an archive belongs to that outer tree.
    const index = parts.findIndex((part, i) => part === "openspec" && parts[i + 1] === "changes");
    if (index < 0 || parts[index + 2] !== changeId) continue;
    const changes = normalizedTarget(path.dirname(file), parts.slice(0, index + 2).join("/"));
    if (!archives.has(changes)) archives.set(changes, archiveName(resolve, changes, changeId));
    const name = archives.get(changes);
    if (!name) continue;
    const segments = raw.split("#", 1)[0].split("/");
    if (parts.length !== segments.length || parts.slice(index + 3).includes("..")) {
      throw new Error("Unsafe archive link");
    }
    // Keep the original URL spelling outside the replaced directory segment.
    const prefix = segments.slice(0, index + 2).join("/") + "/";
    const suffix = raw.slice(prefix.length + segments[index + 2].length);
    const encoded = encodeURIComponent(name).replaceAll("(", "%28").replaceAll(")", "%29");
    const replacement = prefix + "archive/" + encoded + suffix;
    preview.push(`line ${line}: ${raw} -> ${replacement}`);
    chunks.push(text.slice(end, offset), replacement);
    end = offset + raw.length;
  }
  chunks.push(text.slice(end));
  return { text: chunks.join(""), preview };
}

// The resolver validates actual vault entries. Compare normalized paths before
// touching a candidate so a decoy at shipped depth can never authorize a rewrite.
export function collectBriefLinks(text, file, destination, verify) {
  const from = path.dirname(file);
  const to = destination ? path.dirname(destination) : path.join(from, "../shipped/YYYY-MM");
  const links = [];
  for (const { entry, decoded } of briefDestinations(text)) {
    try {
      if (!decoded) throw new Error("Unsafe Markdown link");
      const target = normalizedTarget(from, decoded);
      verify(target);
      if (target === file || normalizedTarget(path.dirname(to), decoded) !== target) {
        links.push({ ...entry, severity: "warn", message: manualNote });
      } else if (normalizedTarget(to, decoded) !== target) {
        links.push({ ...entry, severity: "info", message: automaticNote });
      }
    } catch {
      links.push({ ...entry, severity: "fail", message: "Broken Markdown link or unsafe vault path" });
    }
  }
  return links;
}

export function rebaseBriefLinks(text, links) {
  const chunks = [];
  let end = text.length;
  for (const { offset, severity } of links.toReversed()) {
    if (severity !== "info") throw new Error("Unverified brief link");
    chunks.push(text.slice(offset, end), "../");
    end = offset;
  }
  chunks.push(text.slice(0, end));
  return chunks.reverse().join("");
}
