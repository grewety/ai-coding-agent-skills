import { lstatSync } from "node:fs";
import path from "node:path";
import { readPrivateJson } from "./record-io.mjs";
import { gateTags } from "./wiki-markdown.mjs";
import {
  fileSnapshot, matchesBriefIdentity, parseFrontmatter, readText, safeVaultPath, sha256Hex, slugPattern, validCalendarDate, validChangeId,
} from "./lib.mjs";

// The vault parser retains inline YAML collections as text. Require a single-line scalar.
function reviewText(value) {
  return typeof value === "string" && value.trim().length > 0 &&
    !/^[\[{]|[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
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
    if (reviewText(command) && skill === undefined && typeof pin === "string" && /^[a-f0-9]{64}$/i.test(pin)) return;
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

// Track reachable path positions so multiple ** segments never cause recursive backtracking.
// A declared directory may contain any matching descendant.
function matchesScope(scope, pattern) {
  const parts = scope.replaceAll("\\", "/").split("/").filter(part => part && part !== ".");
  if (parts.includes("..") || !scope) throw new Error("Invalid scope_paths for review gates");
  const directory = /[/\\]$/.test(scope) || scope === ".";
  let positions = new Set([0]);
  for (const segment of pattern.split("/")) {
    if (directory && positions.has(parts.length)) return true;
    const next = new Set();
    if (segment === "**") {
      // Positions are inserted in ascending order. ** can consume any suffix from the first.
      const [first] = positions;
      for (let i = first; i <= parts.length; i++) next.add(i);
    } else {
      // Prefix both segments so a wildcard can also match a leading dot.
      for (const i of positions) {
        if (i < parts.length && path.posix.matchesGlob("_" + parts[i], "_" + segment)) next.add(i + 1);
      }
    }
    if (!next.size) return false;
    positions = next;
  }
  return positions.has(parts.length);
}

export function resolveReviewGates(gates, data) {
  const requested = new Set();
  if (data.review_gates !== undefined) {
    if (!reviewText(data.review_gates)) throw new Error("review_gates must be comma-separated IDs");
    for (const id of split(data.review_gates)) {
      if (!gates.some(gate => gate.id === id)) throw new Error("Unknown gate ID in review_gates");
      requested.add(id);
    }
  }
  return gates.filter(({ id, trigger, required }) => {
    if (requested.has(id) || trigger === "always") return true;
    if (trigger === "opt_in") return false;
    const terms = triggerTerms(trigger);
    if (trigger.startsWith("paths:")) {
      if (data.scope_paths == null) {
        if (required && ["next", "now", "shipped"].includes(data.lane)) {
          throw new Error("Declare scope_paths or none for required path review gates");
        }
        return false;
      }
      if (data.scope_paths === "none") return false;
      if (!reviewText(data.scope_paths)) throw new Error("Invalid scope_paths for review gates");
      return split(data.scope_paths).some(scope => terms.some(pattern => matchesScope(scope, pattern)));
    }
    const tags = [...gateTags(data.tags), ...gateTags(data.labels)];
    if (tags.some(tag => !reviewText(tag))) throw new Error("Invalid tags or labels for review gates");
    return tags.some(tag => terms.includes(tag.trim()));
  });
}

const recordFields = new Set(["gate_id", "phase", "head_sha", "status", "reviewed_by", "reviewed_at",
  "evidence_ref", "findings_count", "findings_summary", "waiver_reason", "rework_rounds", "duration_ms"]);
const count = number => Number.isSafeInteger(number) && number >= 0;
const commit = value => typeof value === "string" && /^[a-f0-9]{40}$/i.test(value);

function validRecord(item) {
  return validId(item?.gate_id) && Object.keys(item).every(key => recordFields.has(key)) &&
    phases.includes(item.phase) && commit(item.head_sha) &&
    ["pass", "fail", "waived", "skipped"].includes(item.status) &&
    reviewText(item.reviewed_by) && validCalendarDate(item.reviewed_at) && !item.reviewed_at.startsWith("0000-") &&
    reviewText(item.evidence_ref) && count(item.findings_count) &&
    (reviewText(item.findings_summary) || (item.findings_summary === "" && item.findings_count === 0)) &&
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

export function checkGateEvidence(gates, data, head, recordsRoot = process.env.RECORDS_ROOT) {
  if (!gates.some(gate => gate.required)) {
    if (gates.length && recordsRoot) readGateRecords(recordsRoot, data.change_id);
    return;
  }
  if (!recordsRoot) throw new Error("Missing --records-root for required review gate evidence");
  verifyReviewGates(gates, readGateRecords(recordsRoot, data.change_id), head);
}

export function checkShipmentGates(root, project, data, values) {
  const gates = resolveReviewGates(customReviewPolicy(root, project), { ...data, lane: "shipped" });
  checkGateEvidence(gates.filter(gate => gate.phase !== "post_merge"), data, values.commit, values["records-root"]);
}
