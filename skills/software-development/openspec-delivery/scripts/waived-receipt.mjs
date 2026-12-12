import { safePlanningPath } from "./planning-inventory.mjs";
import { separate, stableJson } from "./evidence-retention.mjs";
import { ancestor, commit, committedOutputHashes } from "./change-guard.mjs";

export const waivedReceiptKind = "operator-waived-closure-receipt";
export const waivedObligation = "implementation-review-findings";

const historicalReceipt = {
  change: "direct-driver-autopilot-zero-cost-closure-and-headroom-01m8pnzyp4eag523gd89mnyt4n",
  sha256: "c5946bb07a70e411d2e219b4fb81f618841f59a7b82eca92b9e720a8398c11a3",
};
export const historicalWaivedReceipt = (value, sha256) => value.schemaVersion === 2 &&
  value.recordKind === waivedReceiptKind && value.change === historicalReceipt.change &&
  sha256 === historicalReceipt.sha256;

const text = (value) => typeof value === "string" && value.trim().length > 0;
const exact = (value, fields) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === fields.length && fields.every((key) => Object.hasOwn(value, key));
const need = (condition, message) => { if (!condition) throw new Error(message); };
const same = (left, right) => left !== undefined && right !== undefined && stableJson(left) === stableJson(right);

export function replayHistoricalWaivedReceipt({ value, sha256 }, options) {
  need(historicalWaivedReceipt(value, sha256), "Unverified historical waiver");
  const { change, issue, implementationHead: head, mergedCommit: integrated } = value;
  const { repo } = options;
  need(change === options.change && options.issue === "https://github.com/grewety/ai-coding-agent-skills/issues/" + issue,
    "Historical waived receipt change/issue identity mismatch");
  const target = commit(repo, options.target);
  ancestor(repo, commit(repo, head), commit(repo, integrated));
  ancestor(repo, integrated, target);
  const published = `openspec/changes/archive/2026-12-01-${change}/evidence/receipt.json`;
  need((options["receipt-path"] === undefined || options["receipt-path"] === published) &&
    committedOutputHashes(repo, target, [published], 65536)[published] === sha256,
  "Historical waived receipt differs from the committed archive");
  return { change, head, integrated, target, receiptSha256: sha256, historicalWaiver: true };
}

export function waivedReceiptProvenance(value) {
  const { operatorWaiver, deferredItems } = value;
  need(value.schemaVersion === 3 && value.recordKind === waivedReceiptKind &&
    exact(operatorWaiver, ["reference", "obligation"]) && text(operatorWaiver.reference) &&
    operatorWaiver.obligation === waivedObligation, "Invalid operator-waived closure receipt schema");
  need(Array.isArray(deferredItems) && deferredItems.length > 0 && deferredItems.length <= 256,
    "Missing inline deferred-item provenance");
  const items = new Set();
  for (const item of deferredItems) {
    need(exact(item, ["source", "severity", "path", "line", "disposition", "rationale", "followUp"]) &&
      text(item.source) && ["critical", "high", "medium", "low"].includes(item.severity) &&
      typeof item.path === "string" && safePlanningPath(item.path) && Number.isSafeInteger(item.line) && item.line > 0 &&
      item.disposition === "deferred" && text(item.rationale) && text(item.followUp),
    "Invalid inline deferred-item provenance");
    const key = stableJson([item.source, item.severity, item.path, item.line]);
    need(!items.has(key), "Ambiguous inline deferred-item provenance");
    items.add(key);
  }
  return { operatorWaiver, deferredItems };
}

export function verifyWaivedReceiptAuthority(waiver, authorized) {
  need(same(waiver, authorized), "Operator waiver differs from independently retained authority");
}

export function verifyWaivedFindings(waiver, proof, result) {
  const items = waiver.deferredItems.filter(({ source }) => source === proof.reference);
  const key = ({ severity, path, line }) => stableJson([severity, path, line]);
  need(proof.zeroWaiver === false && result.status === "completed" && result.verdict === "findings" &&
    result.coverageLimitations?.length === 0 && Array.isArray(result.findings) && result.findings.length > 0 &&
    same(items.map(key).sort(), result.findings.map(key).sort()), "Operator waiver differs from exact reviewed findings");
}

export function acceptedFixReadiness(readiness, result, options, proof, gateAuthority) {
  need(result.head === proof.reviewedAncestor && result.gateReference === proof.ancestorGate &&
    options.reviewReference === proof.ancestorReview.reference, "Accepted ancestor review or gates differ");
  return { ...readiness, prFixLineage: proof, ...(proof.ancestorReview.reviewProof ? { reviewProof: proof.ancestorReview.reviewProof } : {}), ...(gateAuthority ? { gateAuthority } : {}) };
}

export function verifyDirectInputs(input, verifyHandover) {
  const { repo, review, parentGate, childGate, acceptedTaskIds } = input;
  need(input.mode === 'goal-first' && repo === input.workspace && typeof verifyHandover === 'function' && Array.isArray(acceptedTaskIds) &&
    acceptedTaskIds.length > 0 && review && parentGate && childGate, 'Missing direct-edit local evidence');
  need(['verifier', 'request', 'expect', 'exportDirectory', 'output'].every((key) =>
    typeof review[key] === 'string' && separate(repo, review[key])), 'Direct-edit review evidence overlaps the implementation');
}

export function receiptGateRows(run, ref, revision) {
  const commands = run.kind === 'exact-gate-bundle' ? run.results.map(({ record }) => record) :
    run.kind === 'disposable-gate-run' ? run.commands.slice(run.bootstrapCount) : null;
  need(Array.isArray(commands) && commands.length && commands.every((record) => record?.complete && record.revision === revision &&
    Array.isArray(record.argv) && Number.isInteger(record.exitStatus)), 'Direct-edit gate records are incomplete');
  return commands.map((record) => ({ command: record.argv.join(' '), argv: record.argv,
    commit: revision, exitCode: record.exitStatus, evidence: ref.file }));
}

export function receiptParent(custody, request, replay, lineage) {
  const parent = replay.rebase?.reviewedHead ?? replay.completion?.reviewedParent ?? replay.prFix?.proof.reviewedAncestor ?? request.head;
  const parentRef = replay.rebase?.oldGate ?? lineage?.ancestorGate ?? custody.taskCompletion?.reviewedGate ?? custody.implementationGate;
  return { parent, parentRef };
}

export function verifyDirectFix(proof, gate, completion) {
  need(proof.finalGate === gate.reference && (!completion || proof.reviewedAncestor === completion.reviewedParent &&
    proof.acceptanceChild === completion.acceptanceChild && JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds)),
  'Direct-edit PR-fix lineage differs from completion or final gates');
}

export function verifyDirectAncestor(proof, custody) {
  need(proof.ancestorReview.session === custody.implementationReview.session &&
    proof.ancestorReview.reference === custody.implementationReview.reference &&
    stableJson(proof.ancestorReview.reviewProof) === stableJson(custody.implementationReview.reviewProof),
    'Direct-edit ancestor review differs from the retained review');
}
