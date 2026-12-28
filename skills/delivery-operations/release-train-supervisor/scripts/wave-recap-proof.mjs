import path from "node:path";
import { createHash } from "node:crypto";
import { privateRecordsRoot, publishBytes, readBytes, readPrivateJson, verifyPrivateDirectory } from "./record-io.mjs";
import { aggregateUsage, categories, diagnostic, harnesses, isCount, knownReason, safeLabel } from "./harness-usage.mjs";

export const hash = bytes => createHash("sha256").update(bytes).digest("hex");
export const wavePath = (directory, grant, wave) => path.join(directory, grant.grant_id + "-wave-" + wave);
const text = value => typeof value === "string" && value.trim().length >= 12 &&
  !/^(?:todo|tbd|placeholder|n\/a|unknown|pending)\b/i.test(value.trim());
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
function requireProof(ok) {
  if (!ok) throw new Error("Missing or invalid wave recap evidence");
}

function fields(value, names) {
  const keys = names.split(" ");
  requireProof(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length && keys.every(name => Object.hasOwn(value, name)));
}

function roiProof(roi, evidence, shipped) {
  if (roi?.status === "not-applicable") {
    fields(roi, "status rationale evidence_sha256");
    requireProof(text(roi.rationale) && roi.evidence_sha256 === evidence);
    return;
  }
  fields(roi, "status metric unit baseline target observed conditions direction gates_passed evidence_sha256");
  requireProof(shipped && [roi.metric, roi.unit].every(x => typeof x === "string" && x.trim()) &&
    [roi.baseline, roi.target, roi.observed].every(Number.isFinite) && text(roi.conditions) &&
    ["lower", "higher"].includes(roi.direction) && typeof roi.gates_passed === "boolean" && digest(roi.evidence_sha256));
  const met = roi.direction === "lower" ? roi.observed <= roi.target : roi.observed >= roi.target;
  requireProof(roi.status === (met && roi.gates_passed ? "keep" : "revert"));
}

export function validateRecap(value, grant, claim, settlement) {
  fields(value, "schema_version grant_sha256 wave claim_id handover_sha256 outcome evidence_sha256 " +
    "shipment_count shipped_ids shipment_receipts answers friction_miner pitfalls next governance drift roi " +
    "framework_relay_status relay_evidence");
  requireProof(value.schema_version === 1 && value.grant_sha256 === claim.grant_sha256 &&
    value.wave === claim.wave && value.claim_id === claim.claim_id && value.handover_sha256 === claim.handover_sha256 &&
    value.outcome === settlement.outcome && value.evidence_sha256 === settlement.evidence_sha256);
  const answers = value.answers;
  fields(answers, "1 2 3 4 5 6 7");
  requireProof(Object.values(answers).every(text) && new Set(Object.values(answers).map(x => x.trim())).size === 7);
  fields(value.pitfalls, "active_count changes");
  requireProof(Number.isInteger(value.pitfalls.active_count) && value.pitfalls.active_count >= 0 &&
    value.pitfalls.active_count <= 15 && text(value.pitfalls.changes) && text(value.next) && text(value.friction_miner));
  fields(value.governance, "hard auto_promote disposition");
  const policy = value.governance;
  requireProof(typeof policy.hard === "boolean" && typeof policy.auto_promote === "boolean" &&
    (!policy.auto_promote || (!policy.hard && grant.auto_promote_loop_improvements)) && text(policy.disposition));
  requireProof(["relayed", "none", "held"].includes(value.framework_relay_status) &&
    (value.framework_relay_status === "relayed" ? digest(value.relay_evidence) : text(value.relay_evidence)));
  const count = value.shipment_count;
  requireProof(Array.isArray(value.shipped_ids) && Array.isArray(value.shipment_receipts) &&
    count === value.shipped_ids.length && count === value.shipment_receipts.length &&
    value.shipment_receipts.every(digest) && new Set(value.shipped_ids).size === count &&
    value.shipped_ids.every(id => typeof id === "string" && /^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(id)));
  fields(value.drift, "status rationale evidence_sha256");
  requireProof(text(value.drift.rationale) && digest(value.drift.evidence_sha256));
  if (count) requireProof(settlement.outcome === "launched" && value.drift.status === "complete");
  else requireProof(value.drift.status === "no-scope" && value.drift.evidence_sha256 === value.evidence_sha256);
  roiProof(value.roi, value.evidence_sha256, count);
}

export function verifyRecap(directory, grant, claim, record) {
  const folder = wavePath(directory, grant, claim.wave);
  const file = path.join(folder, "recap.json");
  try {
    verifyPrivateDirectory(folder);
    const bytes = readBytes(file, 65536);
    requireProof(hash(bytes) === record.recap_sha256);
    const value = readPrivateJson(file, 65536);
    validateRecap(value, grant, claim, record);
    requireProof(bytes.equals(readBytes(file, 65536)));
    return value;
  } catch (cause) {
    throw new Error("Missing or invalid recap.json for wave " + claim.wave, { cause });
  }
}

function requireUsage(ok) {
  if (!ok) throw new Error("Invalid usage telemetry");
}

function validateStage(value) {
  fields(value, "stage harness effort status sessionOrigin attribution toolCalls coverage diagnostics");
  const { stage, harness, effort, status, sessionOrigin, attribution, toolCalls, coverage, diagnostics } = value;
  requireUsage(safeLabel(stage) && harnesses.includes(harness) && (effort === null || safeLabel(effort)));
  requireUsage(Array.isArray(attribution) && attribution.length <= 32);
  if (coverage !== null) {
    fields(coverage, "tokensPartial toolsPartial limitExceeded reasons");
    requireUsage([coverage.tokensPartial, coverage.toolsPartial, coverage.limitExceeded]
      .every(flag => typeof flag === "boolean"));
    const reasons = coverage.reasons;
    requireUsage(Array.isArray(reasons) && reasons.length <= 32 && reasons.every(knownReason) &&
      new Set(reasons).size === reasons.length && coverage.limitExceeded === reasons.includes("limit"));
    if (coverage.limitExceeded) requireUsage(coverage.tokensPartial && coverage.toolsPartial);
  }
  if (status === "unavailable") {
    fields(diagnostics, "code message");
    requireUsage(knownReason(diagnostics.code) && diagnostics.message === diagnostic(diagnostics.code).message &&
      sessionOrigin === null && attribution.length === 0 && toolCalls === null);
    return;
  }
  requireUsage(status === "usable" && diagnostics === null && coverage && attribution.length &&
    ["fresh", "resumed"].includes(sessionOrigin) && (isCount(toolCalls) || (toolCalls === null && coverage.toolsPartial)));
  const seen = new Set();
  for (const entry of attribution) {
    fields(entry, "provider model " + categories.join(" "));
    const key = JSON.stringify([entry.provider, entry.model]);
    requireUsage(safeLabel(entry.provider) && safeLabel(entry.model) && !seen.has(key));
    seen.add(key);
    requireUsage(categories.every(name => entry[name] === null || isCount(entry[name])));
    if (categories.some(name => entry[name] === null)) {
      requireUsage(coverage.tokensPartial && coverage.reasons.includes("missing_token_category"));
    }
    if (harness === "agy") requireUsage(entry.input === null && entry.cacheWrite === null);
  }
}

export function validateUsageTelemetry(value) {
  fields(value, "schema_version grant_id wave generated_at stages");
  requireUsage(value.schema_version === 1 && typeof value.grant_id === "string" && /^[a-z][a-z0-9-]{0,99}$/.test(value.grant_id) &&
    isCount(value.wave) && value.wave > 0 && typeof value.generated_at === "string" &&
    value.generated_at.length === 24 && Number.isFinite(Date.parse(value.generated_at)) &&
    new Date(value.generated_at).toISOString() === value.generated_at);
  requireUsage(Array.isArray(value.stages) && value.stages.length <= 64);
  for (const stage of value.stages) validateStage(stage);
  return value;
}

function sanitizeStage({ stage, harness, effort = null, observation }) {
  const { status, sessionOrigin, attribution, toolCalls, coverage, diagnostics } = observation;
  requireUsage(Array.isArray(attribution) && attribution.length <= 32);
  const reasons = new Set();
  if (coverage) {
    requireUsage(Array.isArray(coverage.reasons) && coverage.reasons.length <= 32);
    for (const reason of coverage.reasons) reasons.add(knownReason(reason) ? reason : "attribution");
  }
  function clean(value, fallback = "unknown") {
    if (safeLabel(value)) return value;
    reasons.add("attribution");
    return fallback;
  }
  const samples = attribution.map(entry => {
    requireUsage(categories.every(name => entry[name] === null || isCount(entry[name])));
    return { provider: clean(entry.provider), model: clean(entry.model), tokens: entry };
  });
  const merged = aggregateUsage(samples, code => reasons.add(code));
  const result = {
    stage: clean(stage), harness, effort: effort === null ? null : clean(effort, null),
    status, sessionOrigin, toolCalls,
    attribution: merged,
    diagnostics: status === "usable" ? null : diagnostic(diagnostics?.code) ?? diagnostic("unsupported_schema"),
    coverage: coverage ? {
      tokensPartial: coverage.tokensPartial || reasons.has("attribution") ||
        reasons.has("missing_token_category") || reasons.has("inconsistent"),
      toolsPartial: coverage.toolsPartial, limitExceeded: coverage.limitExceeded, reasons: [...reasons],
    } : null,
  };
  return result;
}

export function buildUsageTelemetry({ grant, wave, stages }) {
  requireUsage(Array.isArray(stages) && stages.length <= 64);
  return validateUsageTelemetry({
    schema_version: 1, grant_id: grant.grant_id, wave, generated_at: new Date().toISOString(),
    stages: stages.map(sanitizeStage),
  });
}

export function writeUsageTelemetry(directory, grant, wave, value) {
  validateUsageTelemetry(value);
  requireUsage(value.grant_id === grant.grant_id && value.wave === wave);
  const bytes = Buffer.from(JSON.stringify(value));
  const maximum = 1024 * 1024;
  requireUsage(bytes.length <= maximum);
  const record = validateUsageTelemetry(JSON.parse(bytes));
  requireUsage(record.grant_id === grant.grant_id && record.wave === wave);
  const folder = wavePath(privateRecordsRoot(directory), grant, wave);
  verifyPrivateDirectory(folder);
  const target = path.join(folder, "usage-telemetry.json");
  publishBytes(target, bytes);
  requireUsage(readBytes(target, maximum).equals(bytes));
  return validateUsageTelemetry(readPrivateJson(target, maximum));
}
