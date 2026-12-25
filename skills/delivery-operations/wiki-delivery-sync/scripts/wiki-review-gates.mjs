import { lstatSync } from "node:fs";
import path from "node:path";
import { readPrivateJson } from "./record-io.mjs";
import { gateTags } from "./wiki-markdown.mjs";
import {
  fileSnapshot, matchesBriefIdentity, parseFrontmatter, readText, safeVaultPath, sha256Hex, slugPattern, validCalendarDate, validChangeId,
} from "./lib.mjs";

function singleLine(value) {
  return typeof value === "string" && value.trim().length > 0 &&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
}

// The vault parser retains inline YAML collections as text.
function reviewText(value) {
  return singleLine(value) && !/^[\[{]/.test(value);
}

function validateRubric(root, rubric, field = "brief_review_rubric") {
  const message = field + " must name an existing vault-relative regular file without symbolic links";
  if (!reviewText(rubric) || rubric !== rubric.trim() || /[\\:]/.test(rubric)) throw new Error(message);
  const relative = rubric.toLowerCase();
  if (relative.split("/").includes(".git") || relative === "_meta/local.md") throw new Error(message);
  try {
    if (lstatSync(safeVaultPath(root, rubric)).isFile()) return;
  } catch {
    // Do not echo unsafe paths or operating system diagnostics.
  }
  throw new Error(message);
}

export function briefReviewPolicy(root, project, profile) {
  const data = profile ?? parseFrontmatter(readText(safeVaultPath(root, `projects/${project}/PROJECT.md`))).data;
  const { brief_review_gate: gate = "none", brief_review_rubric: rubric } = data;
  if (gate !== "none" && gate !== "required") throw new Error("brief_review_gate must be none or required");
  if (rubric !== undefined) validateRubric(root, rubric);
  return { required: gate === "required", rubric };
}

export function briefReviewDigest({ data, body }) {
  const { title = null, scope_paths = null, scope_specs = null, depends_on = null } = data;
  return sha256Hex(JSON.stringify({
    title, scope_paths, scope_specs, depends_on, body: body.replace(/\r\n?/g, "\n").trim(),
  }));
}

export function briefReviewHash(file, project, changeId) {
  const brief = parseFrontmatter(fileSnapshot(file).bytes.toString("utf8"));
  if (!matchesBriefIdentity({ file, data: brief.data }, project, path.basename(path.dirname(file)))) {
    throw new Error("Brief identity does not match the selected project, file and lane");
  }
  return { project, change_id: changeId, brief_review_sha256: briefReviewDigest(brief) };
}

export function briefReviewProblem(policy, brief) {
  if (!policy?.required) return null;
  const { brief_review_status: status, brief_review_by: reviewer,
    brief_review_at: date, brief_review_sha256: hash } = brief.data;
  if (status !== "approved" || !reviewText(reviewer) || !validCalendarDate(date) || date.startsWith("0000-") ||
      typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) return "brief_review_missing";
  return hash === briefReviewDigest(brief) ? null : "brief_review_stale";
}

export function reviewHint(policy) {
  return "Review the current brief and record approval using brief-review-hash" +
    (policy.rubric ? " and the rubric " + policy.rubric : "") + ".";
}

const phases = ["pre_plan", "pre_finish", "post_merge"];
const fields = new Set(["id", "phase", "trigger", "mode", "rubric", "required", "command", "skill", "trusted_sha256"]);
const validId = value => typeof value === "string" && slugPattern.test(value);
const split = value => value.split(",").map(item => item.trim());

function triggerTerms(trigger) {
  if (trigger === "always" || trigger === "opt_in") return [];
  if (reviewText(trigger)) {
    const terms = split(trigger.slice(trigger.indexOf(":") + 1));
    if (trigger.startsWith("brief_tag:") && terms.every(term => /^[\w./-]+$/.test(term))) return terms;
    if (trigger.startsWith("paths:") && terms.every(term => term.split("/").every(part =>
      /^[\w.*?-]+$/.test(part) && part !== "." && part !== ".." &&
      (!part.includes("**") || part === "**")))) return terms;
  }
  throw new Error("Invalid custom_review_gates trigger");
}

function validateDescriptor({ mode, command, skill, trusted_sha256: pin }) {
  if (mode === "command") {
    if (reviewText(command) && skill === undefined && typeof pin === "string" && /^[a-f0-9]{64}$/.test(pin)) return;
    throw new Error("A command gate requires a command and trusted_sha256 pin");
  }
  if (command === undefined && pin === undefined &&
      ((mode === "skill" && validId(skill)) || (mode === "evidence_only" && skill === undefined))) return;
  throw new Error("Invalid custom_review_gates mode or descriptor");
}

export function customReviewPolicy(root, project, profile) {
  const data = profile ?? parseFrontmatter(readText(safeVaultPath(root, "projects/" + project + "/PROJECT.md"))).data;
  const { custom_review_gates: gates = [] } = data;
  if (!Array.isArray(gates)) throw new Error("custom_review_gates must be a list");
  const ids = new Set();
  for (const gate of gates) {
    if (!validId(gate?.id) || ids.has(gate.id)) throw new Error("Expected unique kebab-case custom_review_gates IDs");
    ids.add(gate.id);
    if (Object.keys(gate).some(key => !fields.has(key)) ||
        !phases.includes(gate.phase) || typeof gate.required !== "boolean") {
      throw new Error("Invalid custom_review_gates field, phase or required boolean");
    }
    triggerTerms(gate.trigger);
    validateDescriptor(gate);
    if (gate.rubric !== undefined) {
      if (!reviewText(gate.rubric) || !/\.md$/i.test(gate.rubric)) throw new Error("Expected a Markdown gate rubric");
      validateRubric(root, gate.rubric, "custom_review_gates rubric");
    }
  }
  return gates;
}

function reviewScopes(value) {
  if (value == null) return null;
  const invalid = new Error("Invalid scope_paths for review gates");
  if (!reviewText(value)) throw invalid;
  if (/^none$/i.test(value.trim())) return [];
  const scopes = split(value);
  for (const scope of scopes) {
    if (!scope || /^none$/i.test(scope) || /^(?:[/\\]|[a-z]:)/i.test(scope) ||
        scope.split(/[/\\]/).includes("..")) throw invalid;
  }
  return scopes;
}

// Search a fixed-width run between stars without retrying overlapping prefixes.
function findRun(text, run, start) {
  if (!run.includes("?")) return text.indexOf(run, start);
  // Shift-And tracks every matching prefix in one mask. A ? accepts any character.
  const masks = new Map();
  for (let i = 0; i < run.length; i++) {
    masks.set(run[i], (masks.get(run[i]) ?? 0n) | (1n << BigInt(i)));
  }
  const wildcard = masks.get("?");
  const complete = 1n << BigInt(run.length - 1);
  let matched = 0n;
  for (let i = start; i < text.length; i++) {
    matched = ((matched << 1n) | 1n) & (wildcard | (masks.get(text[i]) ?? 0n));
    if (matched & complete) return i + 1 - run.length;
  }
  return -1;
}

// Anchor both ends and consume the earliest possible run after each star.
function matchSegment(text, pattern) {
  const runs = pattern.split("*");
  let offset = 0;
  for (const [index, run] of runs.entries()) {
    const last = index === runs.length - 1;
    if (offset + run.length > text.length) return false;
    if (!index || last) {
      if (index) offset = text.length - run.length;
      for (let i = 0; i < run.length; i++) {
        if (run[i] !== "?" && run[i] !== text[offset + i]) return false;
      }
    } else {
      offset = findRun(text, run, offset);
      if (offset === -1) return false;
    }
    offset += run.length;
  }
  return offset === text.length;
}

// Track reachable path positions so multiple ** segments never cause recursive backtracking.
// A declared directory may contain any matching descendant.
function matchesScope(scope, pattern) {
  const parts = scope.replaceAll("\\", "/").split("/").filter(part => part && part !== ".");
  const directory = /[/\\]$/.test(scope) || scope === ".";
  let literalPrefix = true;
  let positions = new Set([0]);
  for (const segment of pattern.split("/")) {
    // Offline, a literal prefix may name a directory. Never infer one from ** consuming a file.
    if ((directory || literalPrefix) && positions.has(parts.length)) return true;
    if (/[?*]/.test(segment)) literalPrefix = false;
    const next = new Set();
    if (segment === "**") {
      // Positions are inserted in ascending order. ** can consume any suffix from the first.
      const [first] = positions;
      for (let i = first; i <= parts.length; i++) next.add(i);
    } else {
      for (const i of positions) {
        if (i < parts.length && matchSegment(parts[i], segment)) next.add(i + 1);
      }
    }
    if (!next.size) return false;
    positions = next;
  }
  return positions.has(parts.length);
}

export function resolveReviewGates(gates, data) {
  const scopes = gates.some(gate => gate.trigger.startsWith("paths:")) ? reviewScopes(data.scope_paths) : null;
  const requested = new Set();
  if (data.review_gates != null) {
    if (!reviewText(data.review_gates)) throw new Error("review_gates must be comma-separated IDs");
    for (const id of split(data.review_gates)) {
      if (!gates.some(gate => gate.id === id)) throw new Error("Unknown gate ID in review_gates");
      requested.add(id);
    }
  }
  return gates.filter(({ id, trigger, required }) => {
    if (trigger === "always") return true;
    if (trigger === "opt_in") return requested.has(id);
    const terms = triggerTerms(trigger);
    if (trigger.startsWith("paths:")) {
      if (scopes === null) {
        if (required && ["next", "now", "shipped"].includes(data.lane)) {
          throw new Error("Declare scope_paths or none for required path review gates");
        }
        return requested.has(id);
      }
      return requested.has(id) || scopes.some(scope => terms.some(pattern => matchesScope(scope, pattern)));
    }
    const tags = [...gateTags(data.tags), ...gateTags(data.labels)];
    if (tags.some(tag => !singleLine(tag))) throw new Error("Invalid tags or labels for review gates");
    return requested.has(id) || tags.some(tag => terms.includes(tag.trim()));
  });
}

const recordFields = new Set(["gate_id", "phase", "head_sha", "status", "reviewed_by", "reviewed_at",
  "evidence_ref", "findings_count", "findings_summary", "waiver_reason", "rework_rounds", "duration_ms"]);
const count = number => Number.isSafeInteger(number) && number >= 0;
const commit = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);

function validRecord(item) {
  return validId(item?.gate_id) && Object.keys(item).every(key => recordFields.has(key)) &&
    phases.includes(item.phase) && commit(item.head_sha) &&
    ["pass", "fail", "waived", "skipped"].includes(item.status) &&
    reviewText(item.reviewed_by) && validCalendarDate(item.reviewed_at) && !item.reviewed_at.startsWith("0000-") &&
    reviewText(item.evidence_ref) && count(item.findings_count) &&
    (reviewText(item.findings_summary) ||
      (item.findings_summary === "" && item.findings_count === 0 && item.status !== "fail")) &&
    (item.status !== "waived" && item.waiver_reason === undefined || reviewText(item.waiver_reason)) &&
    (item.rework_rounds === undefined || count(item.rework_rounds)) &&
    (item.duration_ms === undefined || Number.isFinite(item.duration_ms) && item.duration_ms >= 0);
}

function validateRecords(records) {
  if (!Array.isArray(records) || !records.every(validRecord)) throw new Error("Invalid review-gates.json record schema");
  return records;
}

export function readGateRecords(recordsRoot, changeId) {
  if (!validChangeId(changeId) || !path.isAbsolute(recordsRoot ?? "")) {
    throw new Error("Expected an absolute --records-root and valid change ID for review gates");
  }
  let records;
  try {
    const file = safeVaultPath(recordsRoot, "changes/" + changeId + "/review-gates.json");
    if (!lstatSync(file).isFile()) throw new Error();
    records = readPrivateJson(file, 1024 * 1024);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw new Error("Unsafe or malformed review-gates.json");
  }
  return validateRecords(records);
}

export function verifyReviewGates(gates, records, currentHead) {
  validateRecords(records);
  if (!commit(currentHead)) throw new Error("Review gates require a full 40-hex shipped commit");
  for (const { id, phase, required } of gates) {
    if (!required) continue;
    const last = records.findLast(item => item.gate_id === id && item.phase === phase);
    if (!last) throw new Error("Missing required review gate evidence for " + id);
    if (last.head_sha !== currentHead) throw new Error("Stale review gate evidence for " + id);
    if (!["pass", "waived"].includes(last.status)) throw new Error("Required review gate did not pass: " + id);
  }
}

export function checkGateEvidence(gates, data, head, recordsRoot) {
  if (!gates.some(gate => gate.required)) {
    if (gates.length && recordsRoot) readGateRecords(recordsRoot, data.change_id);
    return;
  }
  if (!recordsRoot) throw new Error("Missing --records-root for required review gate evidence");
  verifyReviewGates(gates, readGateRecords(recordsRoot, data.change_id), head);
}

// Shipped briefs pre-dating the stamp have no recoverable gate policy.
export function shippedReviewGates(stamp) {
  if (stamp === undefined || stamp === "none") return [];
  const invalid = new Error("Expected unique gate_id:phase pairs or none in review_gates_required");
  if (!reviewText(stamp)) throw invalid;
  const ids = new Set();
  return split(stamp).map(token => {
    const [id, phase, extra] = token.split(":");
    if (!validId(id) || !phases.includes(phase) || extra !== undefined || ids.has(id)) throw invalid;
    ids.add(id);
    return { id, phase, required: true };
  });
}

export function checkShipmentGates(root, project, data, values) {
  const gates = resolveReviewGates(customReviewPolicy(root, project), { ...data, lane: "shipped" });
  const required = gates.filter(gate => gate.required);
  if (required.length && !commit(values.commit)) throw new Error("Review gates require a full 40-hex shipped commit");
  const recordsRoot = values["records-root"] ?? process.env.RECORDS_ROOT;
  checkGateEvidence(gates.filter(gate => gate.phase !== "post_merge"), data, values.commit, recordsRoot);
  return required.map(({ id, phase }) => id + ":" + phase).join(", ") || "none";
}
