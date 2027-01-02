import { correctionAllowance, inspectRecovery, recoveryDigest } from "./operator-recovery.mjs";
import { count, list, planningCorrection, sameInputs } from "./run-implementer.mjs";
export { planningCorrection };
import { hashBytes as hash, parseStrictJson } from "./agent-configuration.mjs";
import { amendmentRepair, fields, validateAmendment, jsonBytes, changeName, charterReadOnlyBoundary, equal as reviewEqual, maxPackets, utf8 } from "./review-schemas.mjs";
export { charterReadOnlyBoundary, createReviewValidation } from "./review-schemas.mjs";
import { directReviewClients } from "./agent-role-adapters.mjs";
import { validatePlanningInputs } from "./planning-inventory.mjs";
import { CANDIDATE_RECORDS, isRecordQualified } from "./terminal-adapters.mjs";
// Pure packet/evidence checks plus re-exported adapter handoff/supervision helpers.
// Pure core functions do no client launch or process control; adapter execution lives in terminal-adapters.mjs.
// No Git or task-progress writes; inputs are retained observations, not authenticated grants.
export { createAttempt, publishResult, readHandoff } from "./worker-handoff.mjs";
export {
  CANDIDATE_RECORDS,
  DESIGN_CANDIDATES,
  HERMES_PROFILE_PREPARATION_KEYS,
  bootstrapSupervisorDecision,
  cleanupInteractionView,
  executeTerminalAdapterAttempt,
  exposeOperatorInteraction,
  handleWorkerStopOrViolation,
  isRecordQualified,
  preparePromptTransport,
  qualifyCandidateAdapter,
  replacementReadiness,
  resolveLegacyRouteRequest,
  superviseWorkerLaunch,
  verifyHermesProfilePreparation,
  versionInRange,
  resolveRoleConfiguration,
} from "./terminal-adapters.mjs";
const need = (condition, message) => { if (!condition) throw new Error(message); };
const text = (value) => typeof value === "string" && value.trim().length > 0;
const distinctSessions = (author, reviewer) => text(author) && text(reviewer) && author !== reviewer;
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

function inventory(change, inputs) {
  try { validatePlanningInputs(change, inputs); }
  catch { validatePlanningInputs(change, inputs, undefined, true); }
}
const resolvedFinding = (finding) => finding?.blocking === false && (
  (finding.disposition === "unfounded" && text(finding.evidence) && text(finding.reason)) ||
  (finding.disposition === "applied" && text(finding.evidence) && text(finding.reReviewReference)) ||
  (finding.disposition === "operator-disposed" && text(finding.operatorReference) && text(finding.reason))
);
// Dispositions preserve history; they are never a substitute for a fresh verdict.
const completeNoFindings = (entry) => entry?.verdict === "Verdict: No findings" &&
  Array.isArray(entry.findings) && entry.findings.length === 0 &&
  Array.isArray(entry.coverageLimitations) && entry.coverageLimitations.length === 0;

export function approachPacket({ change, workspace, inputs, authorSession, reviewerSession }) {
  inventory(change, inputs);
  need(text(workspace), "Missing review workspace");
  need(distinctSessions(authorSession, reviewerSession), "Missing independent reviewer session");
  return structuredClone({ change, workspace, inputs, authorSession, reviewerSession,
    forbidden: ["edits", "shell", "git", "profiles", "persistence", "implementation", "subagents", "multiplexers"],
    report: "Severity-ordered path:line findings with impact, trigger and minimal remedy, or literal Verdict: No findings; record coverage limitations",
  });
}

export function acceptApproachReview({ packet, review, currentInputs }) {
  approachPacket(packet);
  inventory(packet.change, currentInputs);
  need(review?.reviewerSession === packet.reviewerSession, "Wrong reviewer session");
  need(review.readOnly === true, "Review must remain read-only");
  need(text(review.reference), "Missing retained review reference");
  need(sameInputs(packet.inputs, review.inputs) && sameInputs(packet.inputs, currentInputs), "Planning input drift or incomplete review inputs");
  need(completeNoFindings(review), "Missing complete literal no-findings approach review");
  return { readyForFreeze: true, planApproved: false, executionAuthorized: false, entry: structuredClone(review) };
}

export function reviewReadiness({ change, inputs, record, recordIntegrityVerified, recovery }) {
  inventory(change, inputs);
  const latest = Array.isArray(record?.entries) ? record.entries.at(-1) : undefined;
  const perCycle = record?.cumulativeCycles === null && record.countDisposition?.mode === "per-cycle" && text(record.countDisposition.reference);
  const validEntry = (entry) => {
    if (!entry || !text(entry.reference) || !distinctSessions(entry.authorSession, entry.reviewerSession) || entry.readOnly !== true ||
        typeof entry.automaticCycle !== "boolean" || !Array.isArray(entry.findings)) return false;
    try { inventory(change, entry.inputs); } catch { return false; }
    if (!entry.automaticCycle) return true;
    const correction = entry.correction;
    if (!correction || !text(correction.finding?.id) || correction.finding.classification !== "routine" ||
        !text(correction.finding.evidence) || !text(correction.finding.remedy) ||
        !sameInputs(correction.finding.inputs, correction.beforeInputs) ||
        !sameInputs(correction.amendedInputs, entry.inputs) || correction.reReviewReference !== entry.reference) return false;
    try { inventory(change, correction.beforeInputs); } catch { return false; }
    return !perCycle || (text(entry.cycleAuthorization?.reference) &&
      entry.cycleAuthorization.findingId === correction.finding.id && sameInputs(entry.cycleAuthorization.inputs, correction.beforeInputs));
  };
  const intact = recordIntegrityVerified === true && record?.schemaVersion === 1 && record.change === change &&
    text(record.goal) && ((count(record.cumulativeCycles) && text(record.countReference)) || perCycle) &&
    latest && sameInputs(latest.inputs, inputs) && record.entries.every(validEntry);
  if (!intact) {
    if (recovery?.verified === true && text(recovery.reference)) {
      if (count(recovery.cumulativeCycles)) return { action: "validate-and-review", cumulativeCycles: recovery.cumulativeCycles, requireCycleAuthorization: false, reference: recovery.reference };
      if (recovery.mode === "per-cycle") return { action: "validate-and-review", cumulativeCycles: null, requireCycleAuthorization: true, reference: recovery.reference };
    }
    return { action: "operator-disposition", cumulativeCycles: null, reason: "Review acceptance invalid; recover cumulative count from retained external reports or retain an operator disposition" };
  }
  const findings = new Map();
  for (const entry of record.entries) {
    for (const finding of [...(entry.correction?.finding ? [entry.correction.finding] : []), ...entry.findings]) {
      // Anonymous findings cannot be silently matched to a later disposition.
      findings.set(text(finding?.id) ? finding.id : Symbol(), finding);
    }
  }
  const ready = latest.automaticCycle === false && completeNoFindings(latest) && [...findings.values()].every(resolvedFinding);
  return { action: ready ? "freeze-ready" : "resolve-findings", cumulativeCycles: record.cumulativeCycles,
    requireCycleAuthorization: Boolean(perCycle), reference: latest.reference, inputs: structuredClone(inputs) };
}

export function outcomePacket({ group, authority, workerSession }) {
  need(group && authority, "Missing outcome authority");
  need(changeName.test(group.change ?? "") && text(group.group), "Missing outcome identity");
  for (const field of ["outcome", "workspace", "stop"]) need(text(group[field]), `Missing outcome ${field}`);
  for (const field of ["acceptance", "scope", "nonGoals"]) need(list(group[field]), `Missing outcome ${field}`);
  const budget = group.budget ?? authority.budget;
  need(budget && Number.isSafeInteger(budget.limit) && budget.limit > 0 && text(budget.unit), "Missing finite outcome budget");
  need(authority.change === group.change && authority.group === group.group, "Outcome authority scope mismatch");
  need(sha(authority.plan) && digest(authority.planDigest), "Missing approved plan identity");
  need(text(authority.approvalReference) && text(authority.executionReference), "Missing approval or execution authority");
  need(text(authority.orchestrator) && authority.writer === authority.orchestrator, "Conflicting progress/Git writer");
  need(authority.ownershipVerified === true, "Unverified ownership");
  need(text(workerSession) && workerSession !== authority.orchestrator, "Worker must be a distinct session");
  return structuredClone({
    outcome: { ...group, budget }, authority, workerSession,
    taskAuthority: `openspec/changes/${group.change}/tasks.md`,
    progressWriter: authority.orchestrator,
    forbidden: ["tasks", "git", "profiles", "remote", "subagents", "multiplexers"],
  });
}

export function correctionDecision(request) {
  const { actor, orchestrator, kind, frozen, grant, qualifiedImplementer } = request;
  const stop = { action: "operator-disposition", goal: request.goal, cumulativeCycles: request.cumulativeCycles,
    executionAuthorized: false, finding: { ...structuredClone(request.finding), blocking: true } };
  if (!text(orchestrator) || actor !== orchestrator || !["planning", "source", "test", "implementation-documentation"].includes(kind) ||
      typeof frozen !== "boolean" || request.nativeInput !== false || request.identityVerified !== true ||
      ![request.groupBudgetRemaining, request.authorityBudgetRemaining].every((n) => Number.isFinite(n) && n > 0) ||
      !["write", "validate", "review"].every((p) => grant?.[p] === true)) return stop;
  if (kind === "planning" && frozen && (grant.planningAmendment !== true || grant.successorFreeze !== true)) return stop;
  if (kind !== "planning" && (!text(qualifiedImplementer) || qualifiedImplementer === orchestrator || grant.launch !== true)) return stop;
  let sourcePhase = "implementation";
  if (kind !== "planning" && request.operatorRecovery) {
    try { sourcePhase = inspectRecovery(request.operatorRecovery).phase; }
    catch { return stop; }
    if (!["implementation", "review"].includes(sourcePhase)) return stop;
  }
  const decision = planningCorrection({ ...request, frozen: false,
    phase: kind === "planning" ? "planning" : sourcePhase });
  if (decision.action === "operator-disposition") return stop;
  return { ...decision, writer: kind === "planning" ? orchestrator : qualifiedImplementer,
    action: decision.action === "retain-unfounded" ? decision.action : kind === "planning" ?
      (frozen ? "amend-validate-freeze-review" : "apply-validate-review") : "dispatch-implementer",
    requiresExactPlanApproval: kind === "planning", executionAuthorized: false };
}

export function acceptSuccessorReview({ change, identity, receipt, currentInputs, currentPackageHashes, chain, validation }) {
  inventory(change, identity?.inputs);
  need(sha(identity.plan) && sha(identity.tree) && digest(identity.planDigest), "Missing successor identity");
  const hashes = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every(digest);
  need(chain?.verified === true && chain.preservationVerified === true && text(chain.reference) && hashes(chain.superseded), "Missing verified append-only preservation chain");
  need(receipt && ["plan", "tree", "planDigest"].every((k) => receipt[k] === identity[k]) &&
    sameInputs(receipt.inputs, identity.inputs) && sameInputs(currentInputs, identity.inputs), "Successor review identity/input drift");
  need(hashes(receipt.packageHashes) && sameInputs(receipt.packageHashes, currentPackageHashes), "Review package hash drift");
  need(text(receipt.model) && text(receipt.reference) && text(receipt.authorSession) && text(receipt.reviewerSession) &&
    receipt.authorSession !== receipt.reviewerSession && receipt.readOnly === true && completeNoFindings(receipt), "Missing complete independent successor verdict");
  need(validation?.plan === identity.plan && validation.exitCode === 0 && text(validation.reference) &&
    sameInputs(validation.inputs, identity.inputs), "Missing retained successful successor validation");
  return { action: "freeze-ready", inputs: structuredClone(identity.inputs), reference: receipt.reference,
    plan: identity.plan, planDigest: identity.planDigest, planApproved: false, executionAuthorized: false };
}

export function candidateReviewPacket({ group, authority, implementerSession, reviewerSession, head, base, gates }) {
  need(distinctSessions(implementerSession, reviewerSession), "Missing independent reviewer session");
  const packet = outcomePacket({ group, authority, workerSession: reviewerSession });
  need(sha(head) && sha(base), "Missing frozen candidate/base identity");
  need(Array.isArray(gates) && gates.length > 0 && gates.every((gate) =>
    gate && text(gate.command) && gate.commit === head && gate.exitCode === 0 && text(gate.evidence)), "Missing, failed or wrong-candidate gate evidence");
  return { ...packet, head, base, implementerSession, reviewerSession, gates: structuredClone(gates), forbidden: [...packet.forbidden, "edits", "persistence"] };
}

export function acceptCandidateReview({ packet, review, currentHead, currentPlanDigest }) {
  candidateReviewPacket({ ...packet, group: packet.outcome });
  need(review?.reviewerSession === packet.reviewerSession && review.readOnly === true && text(review.reference), "Missing independent read-only review evidence");
  need(currentHead === packet.head && review.head === packet.head && currentPlanDigest === packet.authority.planDigest &&
    review.planDigest === packet.authority.planDigest, "Candidate or plan changed after review");
  need(completeNoFindings(review), "Missing complete literal no-findings candidate review");
  return { accepted: true, head: packet.head, planDigest: packet.authority.planDigest, reference: review.reference, publicationAuthorized: false };
}

// Structural checks over retained observations; never launches or authenticates a reviewer.
const strings = (v) => Array.isArray(v) && v.every(text) && new Set(v).size === v.length;
const equal = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])]));
  return v;
}
const fingerprint = value => hash(jsonBytes(value));
const admissions = new WeakMap();
const amendedEntry = entry => entry.receipt?.identity?.correction?.amendment !== undefined;

// Only the independently loaded expectation supplies this observation. No
// private decision or mutable reservation is serialized into the packet.
export function bindAmendment(record, admission) {
  admissions.set(record, structuredClone(admission));
}

function verifiedInventory(inputs, modes) {
  need(modes && equal(Object.keys(modes).sort(), Object.keys(inputs).sort()) &&
    Object.values(modes).every(mode => ["100644", "100755"].includes(mode)), "Missing planning modes");
  return fingerprint({ inputs, modes });
}

function replayEntry(record, entry, admission) {
  const { identity } = entry.receipt;
  return acceptConvergenceReview({ record, packet: { identity }, review: entry.receipt,
    currentInputs: entry.inputs, currentPacketHashes: identity.packetHashes, recordIntegrityVerified: true, admission });
}

function amendmentHistory(record, admission, inputs, correction, reviewerSession) {
  const repair = record.cumulativeCycles === 4;
  const entries = repair ? record.entries.slice(0, -1) : record.entries;
  need(record.budget === 3 && (repair || record.cumulativeCycles === 3) && entries.length >= 4 &&
    admission?.status === "active", "Missing exhausted charter or independent admission");
  let previous = { ...record, entries: [], ledger: [], cumulativeCycles: 0 };
  for (const entry of entries) {
    need(!amendedEntry(entry), "Repeated amendment");
    previous = replayEntry(previous, entry).record;
  }
  const last = record.entries.at(-1);
  const amendment = repair ? last.receipt.identity.correction?.amendment : correction?.amendment;
  validateAmendment(amendment);
  const { decision, beforeModes, modes, reservation, at } = admission;
  const retryFields = reservation.failures ? ["retryAuthorized", "priorOutput", "priorStatusSha256"] : [];
  fields(reservation, ["change", "predecessorSha256", "decisionSha256", "session", "state", "failures",
    ...retryFields, ...(repair ? ["chargedSha256", "firstStatusSha256"] : [])], "amendment reservation");
  fields(decision, ["schemaVersion", "reference", "change", "parent", "target", "predecessorSha256",
    "beforeSha256", "successorSha256", "expiresAt"], "operator decision");
  const { expiresAt, ...terms } = decision;
  const predecessorSha256 = fingerprint(previous);
  need(previous.cumulativeCycles === 3 && equal(previous.entries, entries) &&
    (repair || equal(record, previous)) && amendment.change === record.change &&
    amendment.predecessorSha256 === predecessorSha256 &&
    amendment.beforeSha256 === verifiedInventory(previous.entries.at(-1).inputs, beforeModes) &&
    amendment.successorSha256 === verifiedInventory(inputs, modes) &&
    equal(amendment, { ...terms, decisionSha256: fingerprint(decision) }) &&
    Date.parse(at) < Date.parse(expiresAt) && new Date(at).toISOString() === at &&
    new Date(expiresAt).toISOString() === expiresAt, "Charter decision or history drift");
  need(reservation.change === record.change && reservation.predecessorSha256 === predecessorSha256 &&
    reservation.decisionSha256 === amendment.decisionSha256 && reservation.session === reviewerSession &&
    [0, 1].includes(reservation.failures) && reservation.state === (repair ? "repair" : "reserved"),
  "Wrong amendment reservation");
  if (reservation.failures === 1) {
    need(reservation.retryAuthorized === true && text(reservation.priorOutput) &&
      digest(reservation.priorStatusSha256), "Missing bounded retry evidence");
  }
  if (repair) {
    need(!correction && equal(last.inputs, inputs) && admission.first?.reservation?.state === "reserved" &&
      equal(admission.first.decision, decision), "Only unchanged packet repair is permitted");
    const charged = replayEntry(previous, last, admission.first);
    need(charged.historicalAction === "repair-packet" && equal(charged.record, record) &&
      digest(reservation.firstStatusSha256) && reservation.chargedSha256 === fingerprint(record), "Unverified fourth correction or exhausted packet repair");
  }
}

function validateFixed(r, extended = false) {
  need(r?.schemaVersion === 1 && text(r.goal) && text(r.change) && r.passRule === 'charter-v1' && Number.isSafeInteger(r.budget) && r.budget > 0 && r.budget <= 3, 'Invalid fixed terms');
  need(r.charter && ['clauses', 'boundaries', 'tasks', 'gates'].every((k) => strings(r.charter[k])) && r.charter.clauses.length > 0, 'Invalid charter');
  const b = r.binding;
  need(b && equal(Object.keys(b).sort(), ['client', 'independent', 'model', 'permissions', 'qualified', 'readOnly', 'route']) && b.qualified === true && b.independent === true && b.readOnly === true && text(b.client) &&
    (b.route === 'direct-cli' && directReviewClients.includes(b.client) ||
      b.route === 'terminal-adapter' && isRecordQualified(CANDIDATE_RECORDS[b.client], b.client) &&
      CANDIDATE_RECORDS[b.client].roles.includes('approach-reviewer')) && text(b.model) && equal(b.permissions, ['read']), 'Unqualified review binding');
  const extension = r.recoveryBinding;
  if (extension !== undefined) need(digest(extension.head) && digest(extension.inputs) &&
    count(extension.limit) && extension.limit > r.budget, 'Invalid charter recovery binding');
  need(!extension || !extended && !r.entries.some(amendedEntry), "Conflicting charter extensions");
  need(count(r.cumulativeCycles) && (r.cumulativeCycles <= (extension?.limit ?? r.budget) || extended && r.budget === 3 && r.cumulativeCycles === 4) && Array.isArray(r.entries) && Array.isArray(r.ledger), 'Invalid continuity record');
  need(r.cumulativeCycles === 4 || !r.entries.some(amendedEntry), "Consumed amendment cannot be reset");
}
export function startConvergenceReview({ change, goal, charter, binding, passRule, budget }) {
  const record = { schemaVersion: 1, change, goal, charter: structuredClone(charter), binding, passRule, budget,
    cumulativeCycles: 0, entries: [], ledger: [] };
  validateFixed(record);
  need(changeName.test(change), 'Invalid change');
  if (!record.charter.boundaries.includes(charterReadOnlyBoundary)) record.charter.boundaries.push(charterReadOnlyBoundary);
  return structuredClone(record);
}
export function convergencePacket({ record, inputs, packetHashes, authorSession, reviewerSession, correction,
  admission = admissions.get(record) }) {
  const amended = correction?.amendment !== undefined || amendmentRepair(record);
  validateFixed(record, amended); inventory(record.change, inputs);
  if (record.recoveryBinding) need(record.recoveryBinding.inputs === recoveryDigest(inputs),
    "Changed recovery packet inputs");
  need(packetHashes && typeof packetHashes === 'object' && !Array.isArray(packetHashes) && Object.keys(packetHashes).length > 0 && Object.entries(packetHashes).every(([k, v]) => text(k) && /^[a-f0-9]{64}$/.test(v)), 'Missing packet hashes');
  need(distinctSessions(authorSession, reviewerSession) && !record.entries.some((e) => e.reviewerSession === reviewerSession), 'Reviewer session must be fresh and independent');
  need(record.entries.filter((e) => equal(e.inputs, inputs) && e.coverageLimitations.some((l) => l.class === 'packet-gap')).length < 2, 'Packet-gap retry exhausted for planning snapshot');
  if (correction?.amendment !== undefined) fields(correction,
    ["verified", "reference", "strictExitCode", "metadataExitCode", "beforeInputs", "amendedInputs", "amendment"],
    "amended correction");
  if (amended) amendmentHistory(record, admission, inputs, correction, reviewerSession);
  const latest = record.entries.at(-1);
  if (latest && !equal(latest.inputs, inputs)) {
    need(correction?.verified === true && text(correction.reference) && correction.strictExitCode === 0 && correction.metadataExitCode === 0 && equal(correction.beforeInputs, latest.inputs) && equal(correction.amendedInputs, inputs) && (record.cumulativeCycles < (record.recoveryBinding?.limit ?? record.budget) || amended), 'Missing validated plan correction');
  } else need(correction === undefined, 'Unexpected plan correction');
  const identity = { change: record.change, goal: record.goal, charter: record.charter, binding: record.binding, passRule: record.passRule, budget: record.budget, cumulativeCycles: record.cumulativeCycles, inputs, packetHashes, authorSession, reviewerSession, model: record.binding.model, ledger: record.ledger, correction: correction ?? null };
  if (record.recoveryBinding) identity.recoveryBinding = record.recoveryBinding;
  return structuredClone({ identity });
}
function validFinding(f, charter, outside) {
  return f && text(f.id) && ['High', 'Medium', 'Low'].includes(f.severity) && text(f.path) && Number.isSafeInteger(f.line) && f.line > 0 && text(f.impact) && text(f.trigger) && text(f.remedy) &&
    (outside ? f.scopeDisposition === 'outside-charter' && f.clause === null : charter.clauses.includes(f.clause));
}
export function acceptConvergenceReview({ record, packet, review, currentInputs, currentPacketHashes, recordIntegrityVerified, admission }) {
  need(recordIntegrityVerified === true, 'Unverified retained record');
  const i = packet?.identity;
  need(i, 'Missing packet');
  const expected = convergencePacket({ record, admission, inputs: i.inputs, packetHashes: i.packetHashes, authorSession: i.authorSession, reviewerSession: i.reviewerSession, ...(i.correction ? { correction: i.correction } : {}) });
  need(equal(packet, expected) && equal(review?.identity, i) && equal(currentInputs, i.inputs) && equal(currentPacketHashes, i.packetHashes), 'Review identity or input drift');
  need(review.readOnly === true && text(review.reference) && Array.isArray(review.findings) && Array.isArray(review.observations) && Array.isArray(review.coverageLimitations) && Array.isArray(review.ledgerChecks), 'Incomplete receipt');
  need(['Verdict: No findings', 'Verdict: Findings'].includes(review.verdict) && (review.verdict === 'Verdict: No findings') === (review.findings.length === 0), 'Contradictory verdict');
  const all = [...review.findings, ...review.observations];
  need(review.findings.every((f) => validFinding(f, record.charter, false)) && review.observations.every((f) => validFinding(f, record.charter, true)) && new Set(all.map((f) => f.id)).size === all.length, 'Invalid findings');
  const next = structuredClone(record);
  const open = next.ledger.filter((f) => f.status === 'open');
  need(review.ledgerChecks.length === open.length && new Set(review.ledgerChecks.map((c) => c.id)).size === open.length && open.every((f) => review.ledgerChecks.some((c) => c.id === f.id)), 'Incomplete ledger checks');
  for (const c of review.ledgerChecks) {
    const f = open.find((x) => x.id === c.id);
    need(f && ['persistent', 'regression', 'resolved'].includes(c.status), 'Invalid ledger check');
    if (c.status === 'resolved') {
      need((c.disposition === 'applied' && text(c.evidence) && c.reReviewReference === review.reference) || (c.disposition === 'unfounded' && text(c.evidence) && text(c.reason)), 'Invalid disposition');
      f.status = 'resolved'; f.dispositions.push(structuredClone(c));
    } else f.dispositions.push(structuredClone(c));
  }
  for (const f of all) {
    const old = next.ledger.find((x) => x.id === f.id);
    const scope = review.findings.includes(f) ? 'in-scope' : 'outside-charter';
    if (old) {
      need(old.severity === f.severity && old.scope === scope && (old.status === 'open' || f.regression === true), 'Finding identity or severity changed');
      if (old.status === 'resolved') { old.status = 'open'; old.dispositions.push({ status: 'regression', reference: review.reference }); }
    } else next.ledger.push({ ...structuredClone(f), scope, status: 'open', dispositions: [] });
  }
  let gap = false, bad = false;
  for (const l of review.coverageLimitations) {
    need(l && text(l.class), 'Invalid limitation');
    if (l.class === 'packet-gap') { need(text(l.detail), 'Missing packet gap detail'); gap = true; }
    else if (l.class === 'declared-deferral') { if (!((text(l.task) && record.charter.tasks.includes(l.task)) || (text(l.gate) && record.charter.gates.includes(l.gate)))) bad = true; }
    else if (l.class === 'containment-boundary') { if (!record.charter.boundaries.includes(l.boundary)) bad = true; }
    else bad = true;
  }
  const priorGap = record.entries.some((e) => equal(e.inputs, i.inputs) && e.coverageLimitations.some((l) => l.class === 'packet-gap'));
  if (i.correction) next.cumulativeCycles++;
  if (amendmentRepair(next)) need(!record.entries.some(entry => entry.reference === review.reference),
    "Amended receipt reference must be fresh");
  next.entries.push({ inputs: structuredClone(i.inputs), authorSession: i.authorSession, reviewerSession: i.reviewerSession, reference: review.reference, coverageLimitations: structuredClone(review.coverageLimitations), receipt: structuredClone(review) });
  const blockers = next.ledger.some((f) => f.status === 'open' && f.scope === 'in-scope' && f.severity !== 'Low');
  const action = gap && !priorGap && !bad ? 'repair-packet' : gap || bad || blockers ? 'blocked' : 'freeze-ready';
  const decision = amendmentRepair(next) ? { action: "recorded", historicalAction: action } : { action };
  return { ...decision, record: next, inputs: structuredClone(i.inputs), reference: review.reference, policy: record.passRule, planApproved: false, executionAuthorized: false, remoteAuthorized: false };
}

// Decision only: the caller retains observations and performs any authorized work.
export function convergenceDecision({ record, operatorRecovery, authority, preflight, launchFailures, priorAttempt, repeated, contradictory, drift, validation, finding, currentInputs, authorizedPaths, amendmentRequest }) {
  const authorityResult = { freeze: false, approval: false, execution: false, remote: false };
  const stop = (reason) => ({ action: 'stop', reason, options: ['inspect evidence', 'request disposition'], recommendation: 'inspect evidence', authority: authorityResult });
  const amendment = amendmentRequest ?? admissions.get(record)?.packet;
  try {
    validateFixed(record, Boolean(amendment));
    if (amendment) {
      need(!operatorRecovery, "Conflicting charter extensions");
      const packet = convergencePacket({ ...amendment, record, inputs: currentInputs });
      const admission = amendment.admission ?? admissions.get(record);
      need((packet.identity.correction?.amendment || record.cumulativeCycles === 4) &&
        admission.reservation.failures === launchFailures, "Invalid amendment launch");
      if (launchFailures) need(admission.reservation.priorOutput === priorAttempt?.reference &&
        admission.reservation.retryAuthorized === true, "Unverified amendment retry");
    }
  } catch { return stop('Invalid retained record'); }
  if (!text(authority?.reference) || !['write', 'validate', 'review'].every((key) => authority[key] === true)) return stop('Missing exact authority');
  if (preflight !== true || drift !== false || repeated !== false || contradictory !== false || validation !== 'pass') return stop('Preflight, drift, repetition, contradiction or validation');
  if (!count(launchFailures) || launchFailures >= 2) return stop('Launch retry exhausted');
  if (launchFailures === 1) {
    if (!amendment && record.cumulativeCycles >= (record.recoveryBinding?.limit ?? record.budget) &&
        !equal(currentInputs, record.entries.at(-1)?.inputs)) return stop('Correction budget exhausted');
    if (priorAttempt?.verified !== true || !text(priorAttempt.reference) || !equal(priorAttempt.binding, record.binding) || !equal(priorAttempt.inputs, currentInputs)) return stop('Missing matching verified prior launch');
    return { action: 'retry-launch', authority: authorityResult };
  }
  if (amendment) return { action: record.cumulativeCycles === 4 ? 'repair-packet' : 'apply-validate-review',
    cumulativeCycles: record.cumulativeCycles, authority: authorityResult };
  let ceiling;
  try {
    ceiling = correctionAllowance(operatorRecovery, record.change, "planning", currentInputs, record.budget, record.cumulativeCycles);
  } catch (error) { return stop(error.message); }
  if (record.cumulativeCycles >= ceiling) return stop('Correction budget exhausted');
  const decision = planningCorrection({ operatorRecovery, change: record.change, phase: "charter", goal: record.goal, frozen: false, finding, currentInputs, authorizedPaths, cumulativeCycles: record.cumulativeCycles, repeated, contradictory });
  if (decision.action !== 'apply-validate-review') return stop('Correction is not authorized and routine');
  return { action: decision.action, cumulativeCycles: decision.cumulativeCycles, authority: authorityResult };
}

export function fixInputValidators(git, { planningPrefix, tree, blob, reviewBlobs, normalizeTasks, changedPathsBetween }) {
  function fixPaths(w, oldTree, newTree, entries, impacted, scopeMessage, impactedMessage) {
    const prefix = planningPrefix(w.identity.change);
    const names = changedPathsBetween(oldTree, newTree).sort();
    need(names.length >= 1 && names.length <= 3 && reviewEqual(entries.map(({ after }) => after).sort(), names) &&
      entries.every(({ status, after }) => status === "M" && oldTree.get(after)?.mode === newTree.get(after)?.mode &&
        !after.startsWith(prefix) && after !== "openspec/config.yaml" &&
        w.scope.some((scope) => after === scope || after.startsWith(scope + "/"))), scopeMessage);
    need(impacted.every((name) => !names.includes(name) && !name.startsWith(prefix)), impactedMessage);
    return names;
  }

  const fixPostimages = (names, impacted, tree) =>
    Object.fromEntries([...names, ...impacted].map((name) => [name, tree.get(name)]));

  function targetedFixInputs(request, oldTree, newTree, entries, diff, files) {
    const { snapshot: s, worker: w } = request;
    const { workspace, change } = w.identity;
    const { prFix, target, plan } = s;
    const { acceptance: { reviewedParent, acceptanceChild, taskIds }, impacted } = prFix;
    const parents = (revision) => utf8(git(workspace, "rev-list", "--parents", "-n", "1", revision)).trim().split(" ");
    need(reviewEqual(parents(target), [target, acceptanceChild]) &&
      reviewEqual(parents(acceptanceChild), [acceptanceChild, reviewedParent]), "Targeted PR-fix lineage differs from Git");
    git(workspace, "merge-base", "--is-ancestor", plan, reviewedParent);
    const task = planningPrefix(change) + "tasks.md";
    const reviewedTree = tree(workspace, reviewedParent);
    need(reviewEqual(changedPathsBetween(reviewedTree, oldTree).sort(), [task]) && reviewedTree.get(task)?.mode === oldTree.get(task)?.mode,
      "Acceptance child changed more than native checkboxes");
    const inventory = reviewBlobs(workspace, [reviewedTree.get(task), oldTree.get(task)]);
    const before = blob(workspace, reviewedTree.get(task), task, inventory);
    const accepted = blob(workspace, oldTree.get(task), task, inventory);
    const states = (bytes) => {
      const values = new Map();
      const normalized = normalizeTasks(utf8(bytes), (id, checked, state) => {
        need(id && !values.has(id), "Ambiguous accepted task ID");
        values.set(id, state);
      });
      return { values, normalized };
    };
    const original = states(before);
    const child = states(accepted);
    const checked = [...original.values.keys()].filter((id) => original.values.get(id) !== child.values.get(id));
    need(original.normalized.equals(child.normalized) && reviewEqual(checked, taskIds) &&
      checked.every((id) => original.values.get(id) === " " && child.values.get(id) === "x") &&
      [...child.values.values()].every((state) => state.toLowerCase() === "x"), "Acceptance child task states differ");

    const names = fixPaths(w, oldTree, newTree, entries, impacted, "Targeted PR-fix changed an unapproved path, mode or topology",
      "Targeted PR-fix impacted inventory conflicts with the diff");
    const declaration = parseStrictJson(files.get("context/" + prFix.declaration));
    need(declaration.schemaVersion === 2 && declaration.change === change && declaration.plan === plan &&
      declaration.sourceSha256 === request.attachments[prFix.source] && reviewEqual(declaration.range, {
        reviewedAncestor: reviewedParent, acceptanceChild, head: target, files: names,
        edges: [{ revision: target, files: names, patch: diff }],
      }) && reviewEqual(declaration.impacted, impacted) &&
      reviewEqual(declaration.postimages, fixPostimages(names, impacted, newTree)),
    "Targeted PR-fix declaration or postimages differ from the packet");
    return [["base/" + task, accepted], ["plan/reviewed-parent-tasks.md", before]];
  }

  return { targetedFixInputs, fixPaths, fixPostimages };
}

export function createCandidatePlanExporter({ planFiles, relocatedPlan, git, sha, tree, blob }) {
  return ({ request, workspace, change, w, s, frozenTree, newTree, oldTree, common, remember, custom }) => {
    for (const [name, bytes] of planFiles(w, frozenTree, true, undefined, custom)) common.push(remember("plan/" + name, bytes));
    const logicalTree = relocatedPlan({ change, targetTree: newTree, baseTree: oldTree, frozenTree,
      predecessor: () => {
        const { target, plan, base } = s;
        const [commit, ...parents] = utf8(git(workspace, "rev-list", "--parents", "-n", "1", target)).trim().split(" ");
        need(commit === target && parents.length === 1 && sha(parents[0]), "Archive requires one verified immediate parent");
        for (const ref of [plan, base]) git(workspace, "merge-base", "--is-ancestor", ref, parents[0]);
        const parent = tree(workspace, parents[0]);
        planFiles(w, parent, false, undefined, custom);
        return parent;
      },
      additions: (name, entry) => {
        const expected = custom ? s.archiveEvidence : request.attachments;
        return expected && Object.hasOwn(expected, name) && expected[name] === hash(blob(workspace, entry, name));
      },
    });
    planFiles(w, logicalTree, false, undefined, custom);
  };
}

export function deduplicateAttachments(request, files, common) {
  const protectedPaths = new Set([...(request.snapshot.gates ?? []).map((gate) => gate.evidence),
    request.snapshot.prFix?.declaration, request.snapshot.prFix?.source, request.snapshot.localFix?.declaration,
    request.snapshot.citationPrior?.declaration, request.snapshot.harness]);
  const removed = [];
  for (const name of Object.keys(request.attachments).sort()) {
    const context = `context/${name}`;
    const covered = ['target/', 'base/', 'plan/'].map((prefix) => prefix + name).find((candidate) => files.has(candidate) &&
      files.get(context)?.equals(files.get(candidate)));
    if (!protectedPaths.has(name) && covered) {
      const index = common.indexOf(context);
      need(index >= 0, "Deduplication target is missing from the common inventory");
      common.splice(index, 1, covered); files.delete(context); removed.push(name);
    }
  }
  return removed;
}

export function packetize(diff, entries, limit, fits = () => true) {
  const sections = diff.split(/(?=^diff --git )/m).filter(Boolean);
  need(sections.length === entries.length && sections.every((section) => section.startsWith("diff --git ")), "Unmatched diff entry");
  const result = [];
  const emptyPacket = () => ({ diff: "", paths: [], units: [] });
  let current = emptyPacket();
  for (const [file, section] of sections.entries()) {
    const { paths } = entries[file];
    const [header, ...hunks] = section.split(/(?=^@@ )/m);
    need(!section.includes("\nBinary files ") && !section.includes("\nGIT binary patch"), "Unsupported binary diff");
    const units = Buffer.byteLength(section) <= limit || !hunks.length ? [section] : hunks.map((hunk) => header + hunk);
    for (const [part, unit] of units.entries()) {
      need(Buffer.byteLength(unit) <= limit, "Diff hunk exceeds packet limit");
      const combinedPaths = () => [...new Set([...current.paths, ...paths])];
      if (current.units.length && (Buffer.byteLength(current.diff) + Buffer.byteLength(unit) > limit ||
        !fits(combinedPaths(), current.diff + unit))) {
        result.push(current);
        current = emptyPacket();
      }
      need(fits(combinedPaths(), current.diff + unit), "Whole packet Read budget exceeded");
      current.diff += unit;
      current.paths = combinedPaths().sort();
      current.units.push({ file, part, parts: units.length, sha256: hash(unit) });
    }
  }
  result.push(current);
  need(result.length <= maxPackets, "Diff packet count limit exceeded");
  return result;
}
