import { mkdirSync, readdirSync, realpathSync, unlinkSync } from "node:fs";
import path from "node:path";
import { git, gitCheckoutPaths, sha256Hex, validCalendarDate, validChangeId } from "./lib.mjs";
import { privateRecordsRoot, publishBytes, readBytes, readPrivateJson, withPrivateRecordUpdate } from "./record-io.mjs";

const maximum = 256 * 1024;
const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const sha = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const positive = value => Number.isSafeInteger(value) && value > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const fields = (value, names) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every(key => Object.hasOwn(value, key));

function requireEvidence(ok, message = "Invalid contribution evidence") {
  if (!ok) throw new Error(message);
}

function canonical(value) {
  return JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item) ?
    Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}

function encode(value) {
  const bytes = Buffer.from(canonical(value));
  requireEvidence(bytes.length <= maximum, "Snapshot exceeds 256 KiB");
  return { value, bytes, digest: sha256Hex(bytes) };
}

function attachments(body, ranges) {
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
  return { state: pr.state, evidence: snapshot(repository, { ...pr, comments, reviews }, selection, {
    base, head, merge_base: diff.merge_base_commit.sha, diff_sha256: sha256Hex(canonical(files)),
  }) };
}

export const manualKeys = ["source-origin", "source-ref", "evidence-file", "evidence-sha256"];

function validateManual(value, ref) {
  requireEvidence(fields(value, ["schema_version", "kind", "source_ref", "body_sha256"]) &&
    value.schema_version === 1 && value.kind === "manual" && typeof ref === "string" &&
    /^[A-Za-z0-9][A-Za-z0-9._:#/-]{0,255}$/.test(ref) && value.source_ref === ref &&
    hash(value.body_sha256), "Invalid manual snapshot or source reference");
}

export function manualEvidence(options) {
  const file = options["evidence-file"];
  const digest = options["evidence-sha256"];
  requireEvidence(options["source-origin"] === "external-manual" && (file === undefined) !== (digest === undefined) &&
    options.lane !== "contributed" && !["upstream-pr", "contributed-date", "contributed-commit"].some(k => options[k] !== undefined),
    "Expected external-manual origin and exactly one evidence input without outbound fields");
  const value = file === undefined ? readSnapshot(options, digest) : readPrivateJson(path.resolve(file), maximum);
  validateManual(value, options["source-ref"]);
  return encode(value);
}

function directory(options, create = false, collection = "snapshots") {
  const root = options["records-root"] ?? options.recordsRoot ?? process.env.RECORDS_ROOT;
  requireEvidence(typeof root === "string" && path.normalize(root) === root, "Set a normalized absolute RECORDS_ROOT outside Git");
  let current = privateRecordsRoot(root);
  for (const name of ["intake", collection]) {
    current = path.join(current, name);
    if (create) {
      try { mkdirSync(current, { mode: 0o700 }); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    }
    privateRecordsRoot(current);
  }
  return current;
}

function readObject(dir, digest) {
  requireEvidence(hash(digest), "Invalid evidence_sha256");
  const file = path.join(dir, digest + ".json");
  const bytes = readBytes(file, maximum, { missing: true });
  requireEvidence(bytes, "Snapshot missing from the selected RECORDS_ROOT");
  requireEvidence(sha256Hex(bytes) === digest, "Changed contribution evidence");
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  requireEvidence(encode(value).bytes.equals(bytes), "Noncanonical contribution evidence");
  return value;
}

function readSnapshot(options, digest) {
  return readObject(directory(options), digest);
}

function binding(root, project, change_id) {
  requireEvidence(validChangeId(change_id));
  const checkout = gitCheckoutPaths(root);
  const identity = checkout?.common ?? root;
  return { vault: sha256Hex(realpathSync.native(identity)), project, change_id };
}

function indexFile(dir, digest) {
  return path.join(dir, digest + ".refs.json");
}

function references(dir, digest) {
  const record = readPrivateJson(indexFile(dir, digest), 1024 * 1024);
  requireEvidence(record !== undefined, "Missing evidence binding");
  requireEvidence(record?.digest === digest && Array.isArray(record.refs) && record.refs.length &&
    record.refs.every(row => hash(row?.vault) && validChangeId(row.change_id) && typeof row.project === "string" &&
      Number.isFinite(Date.parse(row.observed_at))), "Uncertain evidence references");
  const identities = record.refs.map(({ vault, project, change_id }) => canonical([vault, project, change_id]));
  requireEvidence(new Set(identities).size === identities.length, "Duplicate evidence binding");
  return record.refs;
}

function matches(row, ref) {
  return row.vault === ref.vault && row.project === ref.project && row.change_id === ref.change_id;
}

export function storeEvidence(options) {
  const dir = directory(options, true);
  return (evidence, root, project, changeId) => {
    const { digest, bytes } = evidence;
    const ref = binding(root, project, changeId);
    const file = path.join(dir, digest + ".json");
    withPrivateRecordUpdate(file, () => {
      const prior = readBytes(file, maximum, { missing: true });
      const refs = prior ? references(dir, digest) : [];
      requireEvidence(!prior || prior.equals(bytes), "Snapshot collision or changed bytes");
      if (!prior) {
        requireEvidence(!readBytes(indexFile(dir, digest), 1024 * 1024, { missing: true }), "Orphaned evidence index");
        publishBytes(file, bytes);
      }
      if (!refs.some(row => matches(row, ref))) refs.push({ ...ref, observed_at: new Date().toISOString() });
      const index = Buffer.from(canonical({ digest, refs }));
      requireEvidence(index.length <= 1024 * 1024, "Too many snapshot bindings");
      publishBytes(indexFile(dir, digest), index, { replace: Boolean(prior) });
      requireEvidence(readBytes(file, maximum).equals(bytes));
    });
  };
}

export function boundSnapshot(root, project, brief, options) {
  const digest = brief.evidence_sha256;
  let dir;
  try {
    dir = directory(options);
  } catch (error) {
    if (error.message === "Set a normalized absolute RECORDS_ROOT outside Git") throw error;
    throw new Error("Cannot verify the private snapshot directory under RECORDS_ROOT", { cause: error });
  }
  const value = readObject(dir, digest);
  const ref = binding(root, project, brief.change_id);
  requireEvidence(references(dir, digest).some(row => matches(row, ref)), "Missing evidence binding");
  if (brief.intake_origin === "external-manual") {
    validateManual(value, value.source_ref);
  } else if (brief.intake_origin === "github-pr") {
    requireEvidence(value.kind === "pr" && brief.slug === "github-pr-" + value.number &&
      Array.isArray(value.comments), "Invalid inbound PR binding");
  } else {
    requireEvidence(brief.intake_origin === undefined && value.kind === "issue" && brief.source_issue_sha256,
      "External evidence requires review");
  }
  return value;
}

// A shipped lane alone cannot establish age. Require the exact note on the
// protected tracking ref and measure from the later of shipment and recording.
function shipped(root, project, entry, digest, now) {
  const { data, file } = entry;
  if (data.type !== "brief" || data.slug !== data.change_id.slice(0, -27) ||
      data.project !== project || data.lane !== "shipped" || data.status !== "shipped" ||
      path.basename(path.dirname(file)) !== data.shipped_date?.slice(0, 7) ||
      path.basename(path.dirname(path.dirname(file))) !== "shipped" ||
      data.evidence_sha256 !== digest || !sha(data.shipped_commit) || !hash(data.receipt_sha256) ||
      !validCalendarDate(data.shipped_date) || path.basename(file) !== data.change_id + ".md") return false;
  const relative = path.relative(root, file).split(path.sep).join("/");
  const target = "refs/remotes/origin/main";
  if (Object.keys(process.env).some(key => /^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$/i.test(key))) return false;
  const revision = git(root, ["rev-parse", "--verify", target]).stdout.trim();
  if (!sha(revision) || git(root, ["status", "--porcelain", "--", relative]).stdout ||
      git(root, ["diff", "--no-ext-diff", "--no-textconv", "--exit-code", revision, "HEAD", "--", relative],
        { allowFailure: true }).status !== 0) return false;
  const committed = git(root, ["show", revision + ":" + relative]).stdout;
  if (committed.replaceAll("\r\n", "\n") !== readBytes(file, 1024 * 1024).toString("utf8").replaceAll("\r\n", "\n")) return false;
  const recorded = Number(git(root, ["log", "-1", "--format=%ct", revision, "--", relative]).stdout.trim());
  const cutoff = now - 7 * 86400000;
  return positive(recorded) && recorded * 1000 <= cutoff && Date.parse(data.shipped_date) <= cutoff &&
    git(root, ["rev-parse", "--verify", target]).stdout.trim() === revision;
}

export function pruneEvidence(root, project, options, inventory, now = Date.now()) {
  const dir = directory(options);
  const removed = [];
  const retained = [];
  for (const name of readdirSync(dir).sort()) {
    const digest = name.slice(0, -5);
    if (!name.endsWith(".json") || !hash(digest)) continue;
    const file = path.join(dir, name);
    withPrivateRecordUpdate(file, () => {
      const eligible = () => {
        try {
          readObject(dir, digest);
          const refs = references(dir, digest);
          const entries = inventory();
          return !entries.some(entry => entry.invalid) &&
            entries.filter(entry => entry.data.evidence_sha256 === digest).length === refs.length &&
            refs.every(row => {
              if (!matches(row, binding(root, project, row.change_id))) return false;
              const found = entries.filter(entry => entry.data.change_id === row.change_id);
              return found.length === 1 && shipped(root, project, found[0], digest, now);
            });
        } catch { return false; }
      };
      if (!eligible()) return retained.push(digest);
      // Re-read the complete binding set and tracking ref under the update guard.
      if (!eligible()) return retained.push(digest);
      unlinkSync(file);
      unlinkSync(indexFile(dir, digest));
      removed.push(digest);
    });
  }
  return { removed, retained };
}

const outputLimit = 65536;
const proseKeys = ["problem_statement", "expected_behavior", "observable_criteria", "uncertainties"];

function citations(value) {
  const items = new Map();
  function add(id, pin) {
    requireEvidence(hash(pin) && !items.has(id), "Invalid or ambiguous evidence item");
    items.set(id, pin);
  }
  requireEvidence(value?.schema_version === 1, "Unknown snapshot version");
  add("body", value.body_sha256);
  if (value.kind === "manual") {
    validateManual(value, value.source_ref);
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

// Sources are local UTF-8 bytes. Never serialize the snapshot, paths or provider metadata.
export function analysisEnvelope(options, digest, sources) {
  const items = citations(readSnapshot(options, digest));
  requireEvidence(sources instanceof Map && sources.size === items.size, "Expected exact source set");
  const evidence = [];
  let remaining = maximum;
  for (const [id, pin] of items) {
    const raw = sources.get(id);
    requireEvidence(Buffer.isBuffer(raw) && raw.length <= remaining && sha256Hex(raw) === pin,
      "Missing, oversized or changed source");
    remaining -= raw.length;
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
    const ranges = [];
    attachments(source, ranges);
    let offset = 0;
    let text = "";
    for (const [start, end] of ranges) {
      text += source.slice(offset, start) + "[omitted]";
      offset = end;
    }
    evidence.push({ id, sha256: pin, text: text + source.slice(offset) });
  }
  return encode({ snapshot_sha256: digest, evidence }).bytes;
}

function decodeAnalysis(bytes) {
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

function displayAnalysis({ digest, value }) {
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

export function reviewAnalysis(options, snapshotDigest, bytes, { save = false } = {}) {
  requireEvidence(typeof save === "boolean", "Expected explicit save flag");
  const result = validateAnalysis(bytes, snapshotDigest, readSnapshot(options, snapshotDigest));
  if (save) {
    const file = path.join(directory(options, true, "analyses"), result.digest + ".json");
    withPrivateRecordUpdate(file, () => {
      const prior = readBytes(file, outputLimit, { missing: true });
      requireEvidence(!prior || prior.equals(result.bytes), "Analysis collision");
      if (!prior) publishBytes(file, result.bytes);
      requireEvidence(readBytes(file, outputLimit).equals(result.bytes), "Analysis readback failed");
    });
  }
  return displayAnalysis(result);
}

export function replayAnalysis(options, snapshotDigest, digest) {
  requireEvidence(hash(digest), "Invalid analysis digest");
  const file = path.join(directory(options, false, "analyses"), digest + ".json");
  const bytes = readBytes(file, outputLimit);
  requireEvidence(sha256Hex(bytes) === digest, "Changed analysis");
  const result = validateAnalysis(bytes, snapshotDigest, readSnapshot(options, snapshotDigest));
  requireEvidence(result.bytes.equals(bytes), "Noncanonical analysis");
  return displayAnalysis(result);
}
