import { sha256Hex } from "./lib.mjs";

export const maximum = 256 * 1024;
export const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const sha = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
export const positive = value => Number.isSafeInteger(value) && value > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export const fields = (value, names) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every(key => Object.hasOwn(value, key));

export function requireEvidence(ok, message = "Invalid contribution evidence") {
  if (!ok) throw new Error(message);
}

export function canonical(value) {
  return JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item) ?
    Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}

export function encode(value) {
  const bytes = Buffer.from(canonical(value));
  requireEvidence(bytes.length <= maximum, "Snapshot exceeds 256 KiB");
  return { value, bytes, digest: sha256Hex(bytes) };
}

export function attachments(body, ranges) {
  const result = [];
  // Consume each destination once, including unterminated titles. A failed
  // match must never rescan a long run of whitespace or nested openers.
  const opener = /(!?)\[[^[\]\r\n]*\]\(/g;
  for (let match; (match = opener.exec(body));) {
    let cursor = opener.lastIndex;
    while (body[cursor] === " " || body[cursor] === "\t") cursor++;
    const angled = body[cursor] === "<";
    if (angled) cursor++;
    const start = cursor;
    const stop = angled ? /[>\r\n]/ : /[\s)]/;
    while (cursor < body.length && !stop.test(body[cursor])) cursor++;
    const end = cursor;
    if (angled && body[cursor] === ">") cursor++;
    else if (angled) {
      opener.lastIndex = cursor;
      continue;
    }
    const title = body[cursor] === " " || body[cursor] === "\t";
    if (title) {
      while (cursor < body.length && !/[)\r\n]/.test(body[cursor])) cursor++;
    }
    opener.lastIndex = cursor;
    if (end === start || body[cursor] !== ")") continue;
    result.push({ kind: match[1] ? "image" : "link", target_sha256: sha256Hex(body.slice(start, end)) });
    ranges?.push([start, end]);
    requireEvidence(result.length <= 3000, "Too many attachment descriptors");
  }
  return result;
}

export function selectComments(flags = []) {
  requireEvidence(Array.isArray(flags) && flags.length <= 1000, "Invalid comment selection");
  const selections = new Map();
  for (const flag of flags) {
    const match = /^([1-9]\d*):(issue|review):([1-9]\d*)$/.exec(flag);
    requireEvidence(match && positive(+match[1]) && positive(+match[3]), "Expected --comment <number>:issue|review:<id>");
    const number = +match[1];
    const list = selections.get(number) ?? [];
    requireEvidence(!list.some(row => row.kind === match[2] && row.id === +match[3]), "Duplicate comment selection");
    list.push({ kind: match[2], id: +match[3] });
    selections.set(number, list);
  }
  return selections;
}

export function snapshot(repository, item, selection = [], pins) {
  const comments = selection.map(({ kind, id }) => {
    requireEvidence(["issue", "review"].includes(kind) && positive(id), "Invalid comment selector");
    const source = kind === "issue" ? item.comments : pins && item.reviews;
    const matches = source && source.filter(row => row?.id === id);
    requireEvidence(matches?.length === 1 && typeof matches[0].body === "string", "Missing or ambiguous selected comment");
    const row = matches[0];
    const field = kind === "issue" ? "issue_url" : "pull_request_url";
    const route = kind === "issue" ? "issues" : "pulls";
    requireEvidence(row[field]?.toLowerCase() === "https://api.github.com/repos/" + repository + "/" + route + "/" + item.number,
      "Foreign or unverifiable comment");
    return { kind, id, body_sha256: sha256Hex(row.body), attachments: attachments(row.body) };
  }).sort((a, b) => compare(a.kind, b.kind) || a.id - b.id);
  const body = item.body ?? "";
  return encode({ schema_version: 1, kind: pins ? "pr" : "issue", repository, number: item.number,
    title_sha256: sha256Hex(item.title), body_sha256: sha256Hex(body), attachments: attachments(body), comments, ...pins });
}

export function pullSnapshot(repository, number, selection = [], gh) {
  const get = suffix => gh(["api", "--hostname", "github.com", "--method", "GET", "repos/" + repository + "/" + suffix]);
  const route = "pulls/" + number;
  const read = () => {
    const pr = get(route);
    requireEvidence(pr?.number === number && pr.base?.repo?.full_name?.toLowerCase() === repository &&
      pr.base.repo.private === false && pr.base.repo.visibility === "public" &&
      sha(pr.base.sha) && sha(pr.head?.sha) && typeof pr.title === "string" &&
      (pr.body === null || typeof pr.body === "string") && ["open", "closed"].includes(pr.state) &&
      positive(pr.changed_files) && pr.changed_files <= 300, "Unverified PR or more than 300 files");
    return { number, title: pr.title, body: pr.body, base: pr.base.sha, head: pr.head.sha,
      count: pr.changed_files, state: pr.state, comments: pr.comments, reviews: pr.review_comments };
  };
  const pr = read();
  const { base, head } = pr;
  const diff = get("compare/" + base + "..." + head);
  requireEvidence(diff?.base_commit?.sha === base && sha(diff.merge_base_commit?.sha) &&
    Array.isArray(diff.commits) && diff.commits.length <= 250 && diff.commits.at(-1)?.sha === head &&
    diff.total_commits === diff.commits.length &&
    diff.truncated !== true && Array.isArray(diff.files) && diff.files.length === pr.count,
    "Incomplete GitHub compare evidence");
  const seen = new Set();
  const files = diff.files.map(file => {
    const { filename, previous_filename, status, additions, deletions } = file;
    requireEvidence(typeof filename === "string" && filename && !seen.has(filename) && sha(file.sha) &&
      ["added", "removed", "modified", "renamed", "copied", "changed"].includes(status) &&
      (previous_filename === undefined || typeof previous_filename === "string") &&
      (status !== "renamed" || previous_filename) &&
      [additions, deletions].every(n => Number.isSafeInteger(n) && n >= 0), "Invalid compare file");
    seen.add(filename);
    return { filename, previous_filename, status, sha: file.sha, additions, deletions };
  }).sort((a, b) => compare(a.filename, b.filename));
  const discussion = (kind, count, endpoint) => {
    if (!selection.some(row => row.kind === kind)) return [];
    requireEvidence(positive(count) && count <= 1000, "Unverified discussion count");
    const rows = [];
    const ids = new Set();
    for (let page = 1; rows.length < count; page++) {
      const items = get(endpoint + "/comments?per_page=100&page=" + page);
      requireEvidence(Array.isArray(items) && items.length === Math.min(100, count - rows.length),
        "Incomplete comment pagination");
      for (const item of items) {
        requireEvidence(positive(item?.id) && !ids.has(item.id), "Duplicate comment page");
        ids.add(item.id);
        rows.push(item);
      }
    }
    return rows;
  };
  const comments = discussion("issue", pr.comments, "issues/" + number);
  const reviews = discussion("review", pr.reviews, route);
  requireEvidence(canonical(read()) === canonical(pr), "PR changed during capture");
  const paths = files.flatMap(file => [file.filename, ...(file.previous_filename ? [file.previous_filename] : [])]);
  return { state: pr.state, paths, evidence: snapshot(repository, { ...pr, comments, reviews }, selection, {
    base, head, merge_base: diff.merge_base_commit.sha, diff_sha256: sha256Hex(canonical(files)),
  }) };
}

export function validateManual(value, ref) {
  const title = Object.hasOwn(value ?? {}, "title_sha256");
  requireEvidence(fields(value, ["schema_version", "kind", "source_ref", "body_sha256", ...(title ? ["title_sha256"] : [])]) &&
    (!title || hash(value.title_sha256)) &&
    value.schema_version === 1 && value.kind === "manual" && typeof ref === "string" &&
    /^[A-Za-z0-9][A-Za-z0-9._:#/-]{0,255}$/.test(ref) && value.source_ref === ref &&
    hash(value.body_sha256), "Invalid manual snapshot or source reference");
}

export const outputLimit = 65536;
const proseKeys = ["problem_statement", "expected_behavior", "observable_criteria", "uncertainties"];

export function citations(value) {
  const items = new Map();
  function add(id, pin) {
    requireEvidence(hash(pin) && !items.has(id), "Invalid or ambiguous evidence item");
    items.set(id, pin);
  }
  requireEvidence(value?.schema_version === 1, "Unknown snapshot version");
  add("body", value.body_sha256);
  if (value.kind === "manual") {
    validateManual(value, value.source_ref);
    if (Object.hasOwn(value, "title_sha256")) add("title", value.title_sha256);
    return items;
  }
  const pr = value.kind === "pr";
  const keys = ["schema_version", "kind", "repository", "number", "title_sha256", "body_sha256", "attachments", "comments"];
  if (pr) keys.push("base", "head", "merge_base", "diff_sha256");
  const descriptors = list => Array.isArray(list) && list.length <= 3000 && list.every(entry =>
    entry && fields(entry, ["kind", "target_sha256"]) && ["image", "link"].includes(entry.kind) && hash(entry.target_sha256));
  requireEvidence(fields(value, keys) && (pr || value.kind === "issue") && positive(value.number) &&
    typeof value.repository === "string" && value.repository.trim() && Array.isArray(value.comments) &&
    descriptors(value.attachments) && (!pr || (sha(value.base) && sha(value.head) &&
      sha(value.merge_base) && hash(value.diff_sha256))), "Invalid contribution snapshot");
  add("title", value.title_sha256);
  for (const row of value.comments) {
    requireEvidence(positive(row?.id) && fields(row, ["kind", "id", "body_sha256", "attachments"]) &&
      descriptors(row.attachments) && (row.kind === "issue" || (pr && row.kind === "review")),
      "Invalid selected comment");
    add(row.kind + ":" + row.id, row.body_sha256);
  }
  return items;
}

export function decodeAnalysis(bytes) {
  requireEvidence(Buffer.isBuffer(bytes) && bytes.length <= outputLimit, "Invalid analysis size");
  try {
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    const value = JSON.parse(source);
    // Compare key tokens with surviving properties, including escaped duplicate spellings.
    const count = text => Array.from(text.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?/g))
      .filter(match => match[1]).length;
    requireEvidence(count(source) === count(JSON.stringify(value)));
    return value;
  } catch {
    throw new Error("Invalid or duplicate analysis JSON");
  }
}

function cleanProse(text, limit) {
  const bounded = s => typeof s === "string" && s.isWellFormed() && s.trim() && Buffer.byteLength(s) <= limit;
  requireEvidence(bounded(text), "Invalid prose field");
  const clean = text.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, "")
    .replace(/<!--((?:(?!<!--|-->)[\s\S])*)-->/gu, (whole, body) => {
      requireEvidence(!/^(?:>|->)|--!>|<!-$/.test(body), "Malformed HTML comment");
      return "";
    });
  const unsafe = /<!--|-->|[\x00-\x08\x0b-\x1f\x7f-\x9f\p{Cf}\ufe00-\ufe0f\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/u;
  requireEvidence(bounded(clean) && !unsafe.test(clean),
    "Unsafe or empty analysis prose");
  return clean;
}

export function validateAnalysis(bytes, digest, snapshotValue) {
  requireEvidence(encode(snapshotValue).digest === digest, "Changed snapshot");
  const items = citations(snapshotValue);
  const value = decodeAnalysis(bytes);
  requireEvidence(value?.schema_version === 1 && value.snapshot_sha256 === digest &&
    fields(value, ["schema_version", "snapshot_sha256", ...proseKeys, "evidence_refs"]), "Invalid analysis schema");
  for (const key of proseKeys.slice(0, 2)) value[key] = cleanProse(value[key], 4096);
  for (const key of proseKeys.slice(2)) {
    const list = value[key];
    requireEvidence(Array.isArray(list) && list.length <= 16 &&
      (key === "uncertainties" || list.length > 0), "Invalid analysis list");
    value[key] = list.map(text => cleanProse(text, 1024));
  }
  const refs = value.evidence_refs;
  requireEvidence(Array.isArray(refs) && refs.length >= 1 && refs.length <= 32, "Invalid citation count");
  const seen = new Set();
  for (const ref of refs) {
    requireEvidence(ref && fields(ref, ["id", "sha256"]) && items.has(ref.id) &&
      items.get(ref.id) === ref.sha256 && !seen.has(ref.id), "Invalid analysis citation");
    seen.add(ref.id);
  }
  const result = encode(value);
  requireEvidence(result.bytes.length <= outputLimit, "Oversized canonical analysis");
  return result;
}

export function displayAnalysis({ digest, value }) {
  // Quote each value on one line and encode punctuation so even auto-links stay inert.
  const quote = text => JSON.stringify(text).replace(/[!-/:-@[-\x60{-~\u2028\u2029]/gu,
    char => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));
  const lines = ["Untrusted suggestions for manual review", "Snapshot " + value.snapshot_sha256];
  for (const key of proseKeys) {
    for (const text of [value[key]].flat()) lines.push(key + " " + quote(text));
  }
  for (const ref of value.evidence_refs) lines.push("Evidence " + ref.id + " " + ref.sha256);
  return { analysis_sha256: digest, display: lines.join("\n") };
}
