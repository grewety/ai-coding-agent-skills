import { lstatSync } from "node:fs";
import path from "node:path";
import {
  fileSnapshot, matchesBriefIdentity, parseFrontmatter, readText, safeVaultPath, sha256Hex, validCalendarDate,
} from "./lib.mjs";

// The vault parser retains inline YAML collections as text. Require a single-line scalar.
function reviewText(value) {
  return typeof value === "string" && value.trim().length > 0 &&
    !/^[\[{]|[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
}

function validateRubric(root, rubric) {
  const message = "brief_review_rubric must name an existing vault-relative regular file without symbolic links";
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
