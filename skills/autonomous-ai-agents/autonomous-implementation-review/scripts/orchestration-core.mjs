import { directReviewClients } from "./agent-role-adapters.mjs";
import { validatePlanningInputs } from "./planning-inventory.mjs";
import { CANDIDATE_RECORDS, isRecordQualified, versionInRange } from "./terminal-adapters.mjs";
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
} from "./terminal-adapters.mjs";
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const text = (value) => typeof value === "string" && value.trim().length > 0;
const list = (value) => Array.isArray(value) && value.length > 0 && value.every(text);
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
import { absolute, equal as equalReviewData, fields, hash, jsonBytes, relative, separate, text as reviewText, uuid } from "./review-inputs.mjs";

function inventory(change, inputs) {
  try { validatePlanningInputs(change, inputs); }
  catch { validatePlanningInputs(change, inputs, undefined, true); }
}
const sameInputs = (a, b) => a && b && JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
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
  requireThat(text(workspace), "Missing review workspace");
  requireThat(text(authorSession) && text(reviewerSession) && authorSession !== reviewerSession, "Missing independent reviewer session");
  return structuredClone({ change, workspace, inputs, authorSession, reviewerSession,
    forbidden: ["edits", "shell", "git", "profiles", "persistence", "implementation", "subagents", "multiplexers"],
    report: "Severity-ordered path:line findings with impact, trigger and minimal remedy, or literal Verdict: No findings; record coverage limitations",
  });
}

export function acceptApproachReview({ packet, review, currentInputs }) {
  approachPacket(packet);
  inventory(packet.change, currentInputs);
  requireThat(review?.reviewerSession === packet.reviewerSession, "Wrong reviewer session");
  requireThat(review.readOnly === true, "Review must remain read-only");
  requireThat(text(review.reference), "Missing retained review reference");
  requireThat(sameInputs(packet.inputs, review.inputs) && sameInputs(packet.inputs, currentInputs), "Planning input drift or incomplete review inputs");
  requireThat(completeNoFindings(review), "Missing complete literal no-findings approach review");
  return { readyForFreeze: true, planApproved: false, executionAuthorized: false, entry: structuredClone(review) };
}

export function reviewReadiness({ change, inputs, record, recordIntegrityVerified, recovery }) {
  inventory(change, inputs);
  const count = (value) => Number.isSafeInteger(value) && value >= 0;
  const latest = Array.isArray(record?.entries) ? record.entries.at(-1) : undefined;
  const perCycle = record?.cumulativeCycles === null && record.countDisposition?.mode === "per-cycle" && text(record.countDisposition.reference);
  const validEntry = (entry) => {
    if (!entry || !text(entry.reference) || !text(entry.authorSession) || !text(entry.reviewerSession) ||
        entry.authorSession === entry.reviewerSession || entry.readOnly !== true ||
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

export function planningCorrection({ goal, frozen, finding, currentInputs, authorizedPaths, cumulativeCycles, repeated, contradictory, cycleAuthorization }) {
  const result = { action: "operator-disposition", goal, cumulativeCycles, finding: { ...structuredClone(finding), blocking: true } };
  if (!text(goal) || frozen !== false || finding?.classification !== "routine" || !text(finding.id) ||
      !sameInputs(finding.inputs, currentInputs) || !text(finding.evidence)) return result;
  if (repeated !== false || contradictory !== false ||
      (cumulativeCycles !== null && (!Number.isSafeInteger(cumulativeCycles) || cumulativeCycles < 0 || cumulativeCycles >= 8))) return result;
  if (finding.disposition === "unfounded" && text(finding.reason)) {
    return { ...result, action: "retain-unfounded", finding: { ...result.finding, blocking: false } };
  }
  if (!text(finding.remedy) || !list(finding.paths) || !Array.isArray(authorizedPaths) ||
      !finding.paths.every((name) => authorizedPaths.includes(name)) || repeated !== false || contradictory !== false) return result;
  if (cumulativeCycles === null) {
    if (cycleAuthorization?.verified !== true || !text(cycleAuthorization.reference) ||
        cycleAuthorization.findingId !== finding.id || !sameInputs(cycleAuthorization.inputs, currentInputs)) return result;
  } else if (!Number.isSafeInteger(cumulativeCycles) || cumulativeCycles < 0 || cumulativeCycles >= 8) return result;
  return { ...result, action: "apply-validate-review", cumulativeCycles: cumulativeCycles === null ? null : cumulativeCycles + 1,
    cycleAuthorization: cumulativeCycles === null ? structuredClone(cycleAuthorization) : null };
}

export function outcomePacket({ group, authority, workerSession }) {
  requireThat(group && authority, "Missing outcome authority");
  requireThat(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(group.change ?? "") && text(group.group), "Missing outcome identity");
  for (const field of ["outcome", "workspace", "stop"]) requireThat(text(group[field]), `Missing outcome ${field}`);
  for (const field of ["acceptance", "scope", "nonGoals"]) requireThat(list(group[field]), `Missing outcome ${field}`);
  const budget = group.budget ?? authority.budget;
  requireThat(budget && Number.isSafeInteger(budget.limit) && budget.limit > 0 && text(budget.unit), "Missing finite outcome budget");
  requireThat(authority.change === group.change && authority.group === group.group, "Outcome authority scope mismatch");
  requireThat(sha(authority.plan) && digest(authority.planDigest), "Missing approved plan identity");
  requireThat(text(authority.approvalReference) && text(authority.executionReference), "Missing approval or execution authority");
  requireThat(text(authority.orchestrator) && authority.writer === authority.orchestrator, "Conflicting progress/Git writer");
  requireThat(authority.ownershipVerified === true, "Unverified ownership");
  requireThat(text(workerSession) && workerSession !== authority.orchestrator, "Worker must be a distinct session");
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
  const decision = planningCorrection({ ...request, frozen: false });
  if (decision.action === "operator-disposition") return stop;
  return { ...decision, writer: kind === "planning" ? orchestrator : qualifiedImplementer,
    action: decision.action === "retain-unfounded" ? decision.action : kind === "planning" ?
      (frozen ? "amend-validate-freeze-review" : "apply-validate-review") : "dispatch-implementer",
    requiresExactPlanApproval: kind === "planning", executionAuthorized: false };
}

export function acceptSuccessorReview({ change, identity, receipt, currentInputs, currentPackageHashes, chain, validation }) {
  inventory(change, identity?.inputs);
  requireThat(sha(identity.plan) && sha(identity.tree) && digest(identity.planDigest), "Missing successor identity");
  const hashes = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every(digest);
  requireThat(chain?.verified === true && chain.preservationVerified === true && text(chain.reference) && hashes(chain.superseded), "Missing verified append-only preservation chain");
  requireThat(receipt && ["plan", "tree", "planDigest"].every((k) => receipt[k] === identity[k]) &&
    sameInputs(receipt.inputs, identity.inputs) && sameInputs(currentInputs, identity.inputs), "Successor review identity/input drift");
  requireThat(hashes(receipt.packageHashes) && sameInputs(receipt.packageHashes, currentPackageHashes), "Review package hash drift");
  requireThat(text(receipt.model) && text(receipt.reference) && text(receipt.authorSession) && text(receipt.reviewerSession) &&
    receipt.authorSession !== receipt.reviewerSession && receipt.readOnly === true && completeNoFindings(receipt), "Missing complete independent successor verdict");
  requireThat(validation?.plan === identity.plan && validation.exitCode === 0 && text(validation.reference) &&
    sameInputs(validation.inputs, identity.inputs), "Missing retained successful successor validation");
  return { action: "freeze-ready", inputs: structuredClone(identity.inputs), reference: receipt.reference,
    plan: identity.plan, planDigest: identity.planDigest, planApproved: false, executionAuthorized: false };
}

export function candidateReviewPacket({ group, authority, implementerSession, reviewerSession, head, base, gates }) {
  requireThat(text(implementerSession) && text(reviewerSession) && implementerSession !== reviewerSession, "Missing independent reviewer session");
  const packet = outcomePacket({ group, authority, workerSession: reviewerSession });
  requireThat(sha(head) && sha(base), "Missing frozen candidate/base identity");
  requireThat(Array.isArray(gates) && gates.length > 0 && gates.every((gate) =>
    gate && text(gate.command) && gate.commit === head && gate.exitCode === 0 && text(gate.evidence)), "Missing, failed or wrong-candidate gate evidence");
  return { ...packet, head, base, implementerSession, reviewerSession, gates: structuredClone(gates), forbidden: [...packet.forbidden, "edits", "persistence"] };
}

export function acceptCandidateReview({ packet, review, currentHead, currentPlanDigest }) {
  candidateReviewPacket({ ...packet, group: packet.outcome });
  requireThat(review?.reviewerSession === packet.reviewerSession && review.readOnly === true && text(review.reference), "Missing independent read-only review evidence");
  requireThat(currentHead === packet.head && review.head === packet.head && currentPlanDigest === packet.authority.planDigest &&
    review.planDigest === packet.authority.planDigest, "Candidate or plan changed after review");
  requireThat(completeNoFindings(review), "Missing complete literal no-findings candidate review");
  return { accepted: true, head: packet.head, planDigest: packet.authority.planDigest, reference: review.reference, publicationAuthorized: false };
}

// Structural checks over retained observations; never launches or authenticates a reviewer.
const need = (ok, message) => { if (!ok) throw new Error(message); };
const strings = (v) => Array.isArray(v) && v.every(text) && new Set(v).size === v.length;
const equal = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])]));
  return v;
}
function validateFixed(r) {
  need(r?.schemaVersion === 1 && text(r.goal) && text(r.change) && r.passRule === 'charter-v1' && Number.isSafeInteger(r.budget) && r.budget > 0 && r.budget <= 3, 'Invalid fixed terms');
  need(r.charter && ['clauses', 'boundaries', 'tasks', 'gates'].every((k) => strings(r.charter[k])) && r.charter.clauses.length > 0, 'Invalid charter');
  const b = r.binding;
  need(b && equal(Object.keys(b).sort(), ['client', 'independent', 'model', 'permissions', 'qualified', 'readOnly', 'route']) && b.qualified === true && b.independent === true && b.readOnly === true && text(b.client) &&
    (b.route === 'direct-cli' && directReviewClients.includes(b.client) ||
      b.route === 'terminal-adapter' && isRecordQualified(CANDIDATE_RECORDS[b.client], b.client) &&
      CANDIDATE_RECORDS[b.client].roles.includes('approach-reviewer')) && text(b.model) && equal(b.permissions, ['read']), 'Unqualified review binding');
  need(Number.isSafeInteger(r.cumulativeCycles) && r.cumulativeCycles >= 0 && r.cumulativeCycles <= r.budget && Array.isArray(r.entries) && Array.isArray(r.ledger), 'Invalid continuity record');
}
export const charterReadOnlyBoundary = 'Read-only reviewer cannot execute shell commands or rehash external files';
export function startConvergenceReview({ change, goal, charter, binding, passRule, budget }) {
  const record = { schemaVersion: 1, change, goal, charter: structuredClone(charter), binding, passRule, budget,
    cumulativeCycles: 0, entries: [], ledger: [] };
  validateFixed(record);
  need(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(change), 'Invalid change');
  if (!record.charter.boundaries.includes(charterReadOnlyBoundary)) record.charter.boundaries.push(charterReadOnlyBoundary);
  return structuredClone(record);
}
export function convergencePacket({ record, inputs, packetHashes, authorSession, reviewerSession, correction }) {
  validateFixed(record); inventory(record.change, inputs);
  need(packetHashes && typeof packetHashes === 'object' && !Array.isArray(packetHashes) && Object.keys(packetHashes).length > 0 && Object.entries(packetHashes).every(([k, v]) => text(k) && /^[a-f0-9]{64}$/.test(v)), 'Missing packet hashes');
  need(text(authorSession) && text(reviewerSession) && authorSession !== reviewerSession && !record.entries.some((e) => e.reviewerSession === reviewerSession), 'Reviewer session must be fresh and independent');
  need(record.entries.filter((e) => equal(e.inputs, inputs) && e.coverageLimitations.some((l) => l.class === 'packet-gap')).length < 2, 'Packet-gap retry exhausted for planning snapshot');
  const latest = record.entries.at(-1);
  if (latest && !equal(latest.inputs, inputs)) {
    need(correction?.verified === true && text(correction.reference) && correction.strictExitCode === 0 && correction.metadataExitCode === 0 && equal(correction.beforeInputs, latest.inputs) && equal(correction.amendedInputs, inputs) && record.cumulativeCycles < record.budget, 'Missing validated plan correction');
  } else need(correction === undefined, 'Unexpected plan correction');
  const identity = { change: record.change, goal: record.goal, charter: record.charter, binding: record.binding, passRule: record.passRule, budget: record.budget, cumulativeCycles: record.cumulativeCycles, inputs, packetHashes, authorSession, reviewerSession, model: record.binding.model, ledger: record.ledger, correction: correction ?? null };
  return structuredClone({ identity });
}
function validFinding(f, charter, outside) {
  return f && text(f.id) && ['High', 'Medium', 'Low'].includes(f.severity) && text(f.path) && Number.isSafeInteger(f.line) && f.line > 0 && text(f.impact) && text(f.trigger) && text(f.remedy) &&
    (outside ? f.scopeDisposition === 'outside-charter' && f.clause === null : charter.clauses.includes(f.clause));
}
export function acceptConvergenceReview({ record, packet, review, currentInputs, currentPacketHashes, recordIntegrityVerified }) {
  need(recordIntegrityVerified === true, 'Unverified retained record');
  const i = packet?.identity;
  need(i, 'Missing packet');
  const expected = convergencePacket({ record, inputs: i.inputs, packetHashes: i.packetHashes, authorSession: i.authorSession, reviewerSession: i.reviewerSession, ...(i.correction ? { correction: i.correction } : {}) });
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
    if (old) {
      need(old.severity === f.severity && old.scope === (review.findings.includes(f) ? 'in-scope' : 'outside-charter') && (old.status === 'open' || f.regression === true), 'Finding identity or severity changed');
      if (old.status === 'resolved') { old.status = 'open'; old.dispositions.push({ status: 'regression', reference: review.reference }); }
    } else next.ledger.push({ ...structuredClone(f), scope: review.findings.includes(f) ? 'in-scope' : 'outside-charter', status: 'open', dispositions: [] });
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
  next.entries.push({ inputs: structuredClone(i.inputs), authorSession: i.authorSession, reviewerSession: i.reviewerSession, reference: review.reference, coverageLimitations: structuredClone(review.coverageLimitations), receipt: structuredClone(review) });
  const blockers = next.ledger.some((f) => f.status === 'open' && f.scope === 'in-scope' && f.severity !== 'Low');
  const action = gap && !priorGap && !bad ? 'repair-packet' : gap || bad || blockers ? 'blocked' : 'freeze-ready';
  return { action, record: next, inputs: structuredClone(i.inputs), reference: review.reference, policy: record.passRule, planApproved: false, executionAuthorized: false, remoteAuthorized: false };
}

// Decision only: the caller retains observations and performs any authorized work.
export function convergenceDecision({ record, authority, preflight, launchFailures, priorAttempt, repeated, contradictory, drift, validation, finding, currentInputs, authorizedPaths }) {
  const authorityResult = { freeze: false, approval: false, execution: false, remote: false };
  const stop = (reason) => ({ action: 'stop', reason, options: ['inspect evidence', 'request disposition'], recommendation: 'inspect evidence', authority: authorityResult });
  try { validateFixed(record); } catch { return stop('Invalid retained record'); }
  if (!text(authority?.reference) || !['write', 'validate', 'review'].every((key) => authority[key] === true)) return stop('Missing exact authority');
  if (preflight !== true || drift !== false || repeated !== false || contradictory !== false || validation !== 'pass') return stop('Preflight, drift, repetition, contradiction or validation');
  if (!Number.isSafeInteger(launchFailures) || launchFailures < 0 || launchFailures >= 2) return stop('Launch retry exhausted');
  if (launchFailures === 1) {
    if (priorAttempt?.verified !== true || !text(priorAttempt.reference) || !equal(priorAttempt.binding, record.binding) || !equal(priorAttempt.inputs, currentInputs)) return stop('Missing matching verified prior launch');
    return { action: 'retry-launch', authority: authorityResult };
  }
  if (record.cumulativeCycles >= record.budget) return stop('Correction budget exhausted');
  const decision = planningCorrection({ goal: record.goal, frozen: false, finding, currentInputs, authorizedPaths, cumulativeCycles: record.cumulativeCycles, repeated, contradictory });
  if (decision.action !== 'apply-validate-review') return stop('Correction is not authorized and routine');
  return { action: decision.action, cumulativeCycles: decision.cumulativeCycles, authority: authorityResult };
}

export function resolveRoleConfiguration({
  role, orchestratorSession, implementerSession = null, session,
  perRunOverride = null, projectDefault = null, clientDefault = null,
  restrictions = {}, records = CANDIDATE_RECORDS, effectiveReadback,
  hermesFrontmatter = null,
}) {
  const stop = (reason) => ({ action: "stop", reason, fallbackUsed: false });
  if (!["orchestrator", "implementer", "reviewer", "approach-reviewer"].includes(role)) return stop("Invalid role");
  if (!text(session) || (role !== "orchestrator" && (!text(orchestratorSession) || session === orchestratorSession))) {
    return stop("Worker role requires a fresh session distinct from the orchestrator");
  }
  if (role === "reviewer" && (!text(implementerSession) || session === implementerSession)) {
    return stop("Reviewer session must be distinct from the implementer session");
  }
  const sources = [
    ["per-run-override", perRunOverride],
    ["project-default", projectDefault],
    ["client-default", clientDefault],
  ].filter(([, v]) => v !== null && v !== undefined);
  if (sources.length === 0) return stop("Missing role client/model configuration");
  if (perRunOverride && projectDefault && perRunOverride.contradictsAuthority === true) {
    return stop("Contradictory role configuration binding");
  }
  const [configurationSource, selected] = sources[0];
  if (!selected || !text(selected.client) || !text(selected.model) || !text(selected.provider)) {
    return stop("Incomplete role client/provider/model binding");
  }
  const record = records?.[selected.client];
  if (!isRecordQualified(record, selected.client)) {
    return stop(`Selected client ${selected.client} lacks a verified qualified adapter record; no fallback permitted`);
  }
  if (role !== "orchestrator" && (!Array.isArray(record.roles) || !record.roles.includes(role))) {
    return stop(`Client ${selected.client} is not qualified for role ${role}`);
  }
  if (Array.isArray(restrictions.allowedClients) && !restrictions.allowedClients.includes(selected.client)) {
    return stop("Selected client violates project client restrictions");
  }
  if (Array.isArray(restrictions.allowedModels) && !restrictions.allowedModels.includes(selected.model)) {
    return stop("Selected model violates project model restrictions");
  }
  if (Array.isArray(restrictions.allowedProviders) && !restrictions.allowedProviders.includes(selected.provider)) {
    return stop("Selected provider violates project provider restrictions");
  }
  if (restrictions.requireDistinctModels === true && role === "reviewer" && text(restrictions.implementerModel) &&
      selected.model === restrictions.implementerModel) {
    return stop("Project policy requires distinct implementer and reviewer models");
  }
  if (!effectiveReadback || effectiveReadback.verified !== true ||
      effectiveReadback.credentialsRead !== false || effectiveReadback.aliasOnly !== false ||
      effectiveReadback.entitlementOnly !== false || effectiveReadback.globalDefaultsModified !== false ||
      effectiveReadback.client !== selected.client || !versionInRange(effectiveReadback.version, record.versionRange) ||
      effectiveReadback.provider !== selected.provider || effectiveReadback.model !== selected.model ||
      effectiveReadback.session !== session) {
    return stop("Unverified or mismatched effective client/version/provider/model/session identity");
  }
  if (selected.client === "hermes") {
    if (!text(selected.profile) || !text(selected.cliMode) || hermesFrontmatter?.selectsProfileImplicitly === true) {
      return stop("Hermes role requires explicit launch-bound profile and CLI mode; frontmatter is declarative only");
    }
  } else if (selected.usesHermesProfile === true || effectiveReadback.usesHermesProfile === true) {
    return stop("External CLI role must not claim to use, configure or inherit a Hermes profile");
  }
  return {
    action: "bound",
    role,
    client: selected.client,
    version: effectiveReadback.version,
    provider: effectiveReadback.provider,
    model: effectiveReadback.model,
    session,
    configurationSource,
    configurationScope: "launch-scoped",
    readOnly: role !== "implementer" && role !== "orchestrator",
    usesHermesProfile: selected.client === "hermes",
    profile: selected.client === "hermes" ? selected.profile : null,
    herdrRequired: false,
    fallbackUsed: false,
  };
}

export function createReviewValidation({ plain, digest, maxPackets, validateRequest, validatePlanningInputs, sha, canonical }) {
function inventory(value) {
  need(plain(value) && Object.keys(value).length <= 256 &&
    Object.entries(value).every(([name, sha256]) => relative(name) && digest(sha256)), "Invalid approved file inventory");
}

function validateReviewRequest(request) {
  fields(request, ["schemaVersion", "mode", "session", "worker", "snapshot", "attachments", "limits"], "review request", ["policy", "fileAcceptance", "reviewProtocol", "packetRetry", "receiptSchemaVersion", "containmentClassification", "standalone"]);
  need(request.standalone === undefined || request.standalone === true && !request.policy && request.mode === "candidate",
    "Invalid standalone review selection");
  need(request.reviewProtocol === undefined || request.reviewProtocol === "incremental-v1" && request.policy,
    "Unsupported or unbound review protocol");
  need(request.receiptSchemaVersion === undefined || request.receiptSchemaVersion === 2 && request.mode === "approach",
    "Unsupported receipt schema version");
  need(request.containmentClassification === undefined || request.mode === "approach" && request.policy &&
    request.containmentClassification === "charter-v1" &&
    request.snapshot?.record?.charter?.boundaries?.includes(charterReadOnlyBoundary), "Unbound containment classification");
  if (request.packetRetry !== undefined) {
    const retry = request.packetRetry;
    fields(retry, ["priorDirectory", "priorStatusSha256", "priorRequestPath", "priorRequestSha256", "packets"], "packet retry");
    need(request.reviewProtocol === "incremental-v1" && request.mode === "candidate" &&
      absolute(retry.priorDirectory) && absolute(retry.priorRequestPath) &&
      separate(retry.priorDirectory, retry.priorRequestPath) && digest(retry.priorStatusSha256) &&
      digest(retry.priorRequestSha256) && Array.isArray(retry.packets) && retry.packets.length > 0 &&
      retry.packets.length <= maxPackets && retry.packets.every((packet, index) =>
        Number.isSafeInteger(packet) && packet >= 1 && packet <= maxPackets &&
        (index === 0 || retry.packets[index - 1] < packet)), "Invalid packet retry binding");
  }
  need(request.schemaVersion === 1 && ["candidate", "approach"].includes(request.mode) && uuid(request.session), "Invalid review request version, mode or session");
  const w = request.worker;
  validateRequest(w);
  need(plain(w?.identity) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(w.identity.change) &&
    absolute(w.identity.workspace) && plain(w.authority) && w.identity.role === (request.mode === "candidate" ? "reviewer" : "approach-reviewer") &&
    ![w.identity.implementerSession, w.authority.authorSession, w.authority.orchestrator].includes(request.session), "Invalid independent worker binding");
  inventory(w.identity.inputs);
  if (!request.standalone) validatePlanningInputs(w.identity.change, w.identity.inputs, undefined, Boolean(request.policy));
  if (request.policy !== undefined) {
    fields(request.policy, ["parent", "target"], "integrated policy binding", ["planningModes", "finishReference"]);
    need(sha(request.policy.parent) && sha(request.policy.target) &&
      (request.policy.finishReference === undefined || request.mode === "candidate" && reviewText(request.policy.finishReference)),
    "Invalid integrated policy binding");
  }
  if (request.fileAcceptance !== undefined) {
    need(Array.isArray(request.fileAcceptance) && request.fileAcceptance.length > 0 && request.fileAcceptance.length <= 256,
      "Invalid file-specific acceptance list");
    for (const entry of request.fileAcceptance) {
      fields(entry, ["packet", "path", "criterion"], "file-specific acceptance");
      need(Number.isSafeInteger(entry.packet) && entry.packet > 0 && relative(entry.path) && reviewText(entry.criterion) &&
        !w.acceptance.includes(entry.criterion), "File-specific acceptance requires a packet and canonical path");
    }
    need(new Set(request.fileAcceptance.map(canonical)).size === request.fileAcceptance.length, "Duplicate file-specific acceptance");
  }
  inventory(request.attachments);
  fields(request.limits, ["diffBytes"], "packet limits");
  need(Number.isSafeInteger(request.limits.diffBytes) && request.limits.diffBytes >= 256 &&
    request.limits.diffBytes <= 64 * 1024, "Invalid diff packet limit");
  const s = request.snapshot;
  if (request.mode === "candidate") {
    fields(s, ["base", "target", "plan", "planDigest", "diffSha256", "gates"], "candidate snapshot", ["archiveEvidence", "harness", "prFix", "localFix", "citationPrior"]);
    if (request.standalone) need(Object.keys(w.identity.inputs).length === 0 && s.plan === s.base &&
      s.planDigest === hash(jsonBytes({ base: s.base })) && !s.archiveEvidence && !s.prFix && !s.localFix,
    "Standalone identity must use the exact diff base and an empty planning inventory");
    if (s.citationPrior !== undefined) {
      const prior = s.citationPrior;
      fields(prior, ["declaration", "directory", "statusSha256", "request", "requestSha256", "export", "exportSha256"],
        "citation review predecessor");
      need(!request.packetRetry && !s.prFix && !s.localFix && !s.archiveEvidence &&
        relative(prior.declaration) && Object.hasOwn(request.attachments, prior.declaration) &&
        [prior.directory, prior.request, prior.export].every(absolute) &&
        [prior.statusSha256, prior.requestSha256, prior.exportSha256].every(digest), "Invalid citation review predecessor");
    }
    if (s.archiveEvidence !== undefined) inventory(s.archiveEvidence);
    if (s.localFix !== undefined) {
      const fix = s.localFix;
      fields(fix, ["declaration", "parent", "parentDirectory", "parentStatusSha256", "parentRequestPath", "parentRequestSha256", "parentExport", "parentExportSha256", "impacted"], "local fix scope");
      need(request.reviewProtocol === "incremental-v1" && !request.packetRetry && !s.prFix && !s.archiveEvidence &&
        relative(fix.declaration) && Object.hasOwn(request.attachments, fix.declaration) && sha(fix.parent) && fix.parent === s.base &&
        [fix.parentDirectory, fix.parentRequestPath, fix.parentExport].every(absolute) &&
        separate(fix.parentDirectory, fix.parentRequestPath) && separate(fix.parentDirectory, fix.parentExport) &&
        separate(fix.parentRequestPath, fix.parentExport) &&
        [fix.parentStatusSha256, fix.parentRequestSha256, fix.parentExportSha256].every(digest) &&
        Array.isArray(fix.impacted) && fix.impacted.length <= 256 && fix.impacted.every(relative) &&
        equalReviewData(fix.impacted, [...new Set(fix.impacted)].sort()), "Invalid local fix scope");
    }
    if (s.prFix !== undefined) {
      fields(s.prFix, ["declaration", "source", "impacted"], "PR-fix review scope", ["acceptance"]);
      need(request.policy && s.base !== s.plan && !s.archiveEvidence && relative(s.prFix.declaration) &&
        relative(s.prFix.source) && s.prFix.source !== s.prFix.declaration &&
        [s.prFix.declaration, s.prFix.source].every((file) => Object.hasOwn(request.attachments, file)) && Array.isArray(s.prFix.impacted) &&
        s.prFix.impacted.length <= 256 && s.prFix.impacted.every(relative) &&
        equalReviewData(s.prFix.impacted, [...new Set(s.prFix.impacted)].sort()), "Invalid PR-fix review scope");
      if (s.prFix.acceptance !== undefined) {
        const edge = s.prFix.acceptance;
        fields(edge, ["reviewedParent", "acceptanceChild", "taskIds"], "PR-fix acceptance edge");
        need(sha(edge.reviewedParent) && edge.reviewedParent !== s.base && edge.acceptanceChild === s.base &&
          Array.isArray(edge.taskIds) && edge.taskIds.length && new Set(edge.taskIds).size === edge.taskIds.length &&
          edge.taskIds.every((id) => typeof id === "string" && /^\d+\.\d+$/.test(id)), "Invalid PR-fix acceptance edge");
      }
    }
    if (s.harness !== undefined) need(relative(s.harness) && Object.hasOwn(request.attachments, s.harness), "Missing harness attachment");
    need([s.base, s.target, s.plan].every(sha) && [s.planDigest, s.diffSha256].every(digest) &&
      s.target === w.identity.candidate && s.plan === w.identity.plan && s.planDigest === w.identity.planDigest, "Candidate identity mismatch");
    need(Array.isArray(s.gates) && s.gates.length > 0, "Missing retained gates");
    for (const gate of s.gates) {
      fields(gate, ["command", "commit", "exitCode", "evidence"], "gate");
      need(reviewText(gate.command) && gate.commit === s.target && gate.exitCode === 0 &&
        Object.hasOwn(request.attachments, gate.evidence), "Invalid or unexported candidate gate evidence");
    }
  } else {
    fields(s, ["record", "correction", "authority", "priorLaunches"], "approach snapshot");
    fields(s.record, ["schemaVersion", "change", "goal", "charter", "binding", "passRule", "budget",
      "cumulativeCycles", "entries", "ledger"], "convergence record");
    fields(s.record.charter, ["clauses", "boundaries", "tasks", "gates"], "review charter");
    if (s.correction !== null) fields(s.correction, ["verified", "reference", "strictExitCode", "metadataExitCode",
      "beforeInputs", "amendedInputs"], "planning correction");
    need(s.record?.change === w.identity.change && (s.record.binding?.client === "claude-code" || s.record.binding?.route === "direct-cli") &&
      Array.isArray(s.priorLaunches) && s.priorLaunches.length <= 1 &&
      (s.correction === null || plain(s.correction)), "Invalid approach identity");
    for (const prior of s.priorLaunches) {
      fields(prior, ["request", "expect", "export", "output"], "prior launch");
      need(Object.values(prior).every(absolute), "Invalid retained launch references");
    }
    fields(s.authority, ["reference", "write", "validate", "review"], "approach authority");
    need(reviewText(s.authority.reference) && s.authority.review === true &&
      [s.authority.write, s.authority.validate].every((v) => typeof v === "boolean"), "Invalid approach authority");
  }
}

return validateReviewRequest;
}
