import { recoveryGate, inspectRecovery } from "./operator-recovery.mjs";
export { validateSkillSpecialization } from "./skill-specialization.mjs";
import { validatePlanningInputs } from "./planning-inventory.mjs";
import path from "node:path";
import { stableJson } from "./evidence-retention.mjs";
import { reviewProofMatches } from "./low-touch-policy.mjs";
const same = (a, b) => stableJson(a) === stableJson(b);
// Read-only policy decisions from retained observations. No scheduler or authority service.
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const text = (value) => typeof value === "string" && value.trim().length > 0;
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const sameInputs = (a, b) => a && b && JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const safePath = (value) => text(value) && !value.includes("\\") && !value.includes(":") && value.split("/").every((part) => part && part !== "." && part !== "..");
const canonicalPaths = (paths) => {
  requireThat(Array.isArray(paths) && paths.every(safePath) && new Set(paths).size === paths.length, "Invalid or duplicate contract path");
  return [...paths].sort();
};
const nativeContract = (name) => ["AGENTS.md", "CLAUDE.md"].includes(name.split("/").at(-1));

export function externalStorePolicy(context, config) {
  requireThat(context.ok && /^[a-f0-9]{40}$/.test(context.target), "Expected integrated store target");
  const hasRoot = ["AGENTS.md", "CLAUDE.md"].some(file => Object.hasOwn(context.contractInputs, file));
  const declarations = config.split(/\r?\n/).filter(line => /^openspec-delivery-mode\s*:/.test(line));
  requireThat(!declarations.length || declarations.length === 1 &&
    /^openspec-delivery-mode:\s+goal-first\s*$/.test(declarations[0]), "Unsupported external store delivery mode");
  requireThat((!hasRoot || context.goalFirstOptIn) && !context.proofLevel &&
    !context.delegatedRuntime && !context.intentAdr && !context.lowTouch && !context.proposeToFreeze,
  "External store requires compatible integrated Goal-First policy");
  return { ...context, goalFirstOptIn: true, mode: "goal-first", executionAuthorized: false };
}

export function contractChangePaths({ declared, changed, designations }) {
  const candidates = new Set([...canonicalPaths(declared), ...canonicalPaths(changed)]);
  requireThat(Array.isArray(designations) && designations.every((edge) => safePath(edge?.parent) && safePath(edge?.path)), "Invalid contract designation path");
  const known = new Set([...candidates, ...designations.map((edge) => edge.parent)].filter(nativeContract));
  let added = true;
  while (added) {
    added = false;
    for (const edge of designations) if (known.has(edge.parent) && !known.has(edge.path)) { known.add(edge.path); added = true; }
  }
  return [...candidates].filter((name) => nativeContract(name) || known.has(name)).sort();
}

// Admission only: the caller must durably reserve before directing any work.
export function prRemediationAdmission({ policy, identity, grant, finding, spend, remote, remoteSha256, goal, now }) {
  const deny = (reason) => ({ action: "pause", reason, remoteWrites: false });
  const budget = grant?.remediationBudget;
  const positive = (value) => Number.isSafeInteger(value) && value > 0;
  const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0;
  const review = policy?.lowTouch?.budget;
  const unit = review?.mode === "tokens" ? "Tokens" : "UsdMicros";
  const unlimited = review?.mode === "unlimited";
  const ceiling = budget?.["max" + unit];
  const used = spend?.["used" + unit];
  const upper = spend?.["upper" + unit];
  if (!policy?.lowTouch || identity?.mode !== "goal-first" || grant?.kind !== "protected-finish" ||
      grant.verified !== true || !text(grant.reference) || !budget || budget.maxCycles !== 1 ||
      (!unlimited && !positive(ceiling)) || (review?.mode === "tokens" && ceiling > review.maxChangeTokens) ||
      (review && (Object.hasOwn(budget, "maxUsdMicros") || unlimited && Object.hasOwn(budget, "maxTokens"))) ||
      !positive(budget.maxMinutes) || !Number.isFinite(now) ||
      !(Date.parse(grant.deadline) > now)) return deny("REMEDIATION_AUTHORITY_UNVERIFIED");
  if (!spend || spend.verified !== true || !text(spend.reference) || !text(spend.ledgerReference) ||
      spend.grantReference !== grant.reference || spend.change !== identity.change || spend.head !== identity.candidate ||
      spend.processesSettled !== true || spend.holdVerified !== true || !digest(spend.holdSha256) ||
      (!unlimited && (!nonnegative(spend["held" + unit]) || spend["held" + unit] < upper ||
        spend["max" + unit] !== ceiling || !nonnegative(used) || !positive(upper) ||
        !Number.isSafeInteger(used + upper) || used + upper > ceiling)) ||
      (review && Object.keys(spend).some((key) => /UsdMicros$/.test(key) || unlimited && /Tokens$/.test(key))) ||
      !Number.isFinite(spend.usedMinutes) || spend.usedMinutes < 0 || !Number.isFinite(spend.upperMinutes) ||
      spend.upperMinutes <= 0 || spend.usedMinutes + spend.upperMinutes > budget.maxMinutes)
    return deny("REMEDIATION_BUDGET_UNVERIFIED");
  const checks = remote?.implementation?.protectionReadback?.checks;
  const pr = remote?.implementation;
  if (!digest(remoteSha256) || !finding || finding.verified !== true || !text(finding.reference) ||
      finding.grantReference !== grant.reference || finding.change !== identity.change || finding.head !== identity.candidate ||
      finding.remoteSha256 !== remoteSha256 || finding.pullRequest !== pr?.url || pr?.state !== "OPEN" || pr.head !== identity.candidate ||
      !["logic", "custody"].includes(finding.kind) || finding.classification !== "genuine" ||
      finding.disposition !== "fix" || finding.safeguardWeakening !== false || !text(finding.checkId) ||
      checks?.verified !== true || checks.complete !== true || checks.head !== identity.candidate || checks.pullRequest !== pr.url ||
      !Array.isArray(checks.entries) || checks.entries.some((entry) => !text(entry?.id) || entry.head !== identity.candidate) ||
      new Set(checks.entries.map((entry) => entry.id)).size !== checks.entries.length ||
      checks.entries.filter((entry) => entry.id === finding.checkId &&
        entry.head === identity.candidate && entry.state === "failed").length !== 1)
    return deny("REMEDIATION_FINDING_UNVERIFIED");
  const files = finding.files;
  const tests = finding.regressionPaths;
  const scope = goal?.contract?.scope;
  const inScope = (file) => safePath(file) && !["openspec", "openspec/changes", "openspec/config.yaml"].includes(file) &&
    !file.startsWith("openspec/changes/") && scope.some((root) => file === root || file.startsWith(root + "/"));
  const testPath = (file) => /(?:^|\/)(?:tests?|__tests__)\//.test(file) ||
    /(?:^|\/)(?:test_[^/]+|[^/]+(?:[._-]test|[._-]spec))\.[a-z0-9]+$/i.test(file);
  if (!Array.isArray(scope) || !Array.isArray(files) || !files.length || new Set(files).size !== files.length ||
      !files.every(inScope) || !Array.isArray(tests) || !tests.length || new Set(tests).size !== tests.length ||
      !tests.every((file) => files.includes(file) && inScope(file) && testPath(file)) ||
      !Array.isArray(finding.regressionArgv) || !finding.regressionArgv.length ||
      !finding.regressionArgv.every((arg) => typeof arg === "string" && arg.length > 0 && !arg.includes("\0")))
    return deny("REMEDIATION_SCOPE_UNVERIFIED");
  return { action: "reserve-remediation", reason: null, remoteWrites: false,
    head: identity.candidate, pullRequest: pr.url, grantReference: grant.reference,
    ...(unlimited ? {} : { ["upper" + unit]: upper }), files: [...files].sort(), regressionPaths: [...tests].sort() };
}

function checkGrant({ change, inputs, paths, grant, customPlanning }) {
  const declared = canonicalPaths(paths);
  validatePlanningInputs(change, inputs, undefined, customPlanning === true);
  requireThat(grant?.stage === "pre-freeze" && grant.change === change && text(grant.reference), "Missing separate pre-freeze contributor grant");
  requireThat(sameInputs(inputs, grant.inputs) && JSON.stringify(declared) === JSON.stringify(canonicalPaths(grant.paths)), "Contributor grant input/path mismatch");
  return declared;
}

// Callers select customPlanning from the verified integrated policy.
export function bindContractGrant({ change, inputs, paths, grant, plan, planDigest, customPlanning }) {
  requireThat(sha(plan) && digest(planDigest), "Invalid grant freeze identity");
  const declared = checkGrant({ change, inputs, paths, grant, customPlanning });
  return structuredClone({ change, plan, planDigest, inputs, paths: declared, grantReference: grant.reference });
}

export function verifyContractGrant(request) {
  const expected = bindContractGrant(request);
  const binding = request.binding;
  requireThat(binding && binding.change === expected.change && binding.plan === expected.plan && binding.planDigest === expected.planDigest &&
    binding.grantReference === expected.grantReference && sameInputs(binding.inputs, expected.inputs) &&
    JSON.stringify(canonicalPaths(binding.paths)) === JSON.stringify(expected.paths), "Contributor grant binding changed; refreeze requires a new grant");
  return true;
}

export function resolveDeliveryPolicy({ phase, context, selection, contractPaths, declaredContractPaths, legacy, recovery, orchestrationAvailable, reviewAcceptance, operatorRecovery, deliveryBoundary }) {
  requireThat(["draft", "freeze", "execute"].includes(phase), "Unknown delivery policy phase");
  requireThat(context && sha(context.parent) && sha(context.target), "Missing integrated parent identity");
  validatePlanningInputs(context.change, context.inputs, context.inventory, Boolean(context.lowTouch));
  if (phase === "execute") requireThat(sha(context.plan) && digest(context.planDigest), "Missing frozen plan identity");
  const exempt = phase === "execute" && legacy?.verified === true && legacy.predatesIntegrityGuards === true &&
    legacy.plan === context.plan && legacy.planDigest === context.planDigest && text(legacy.reference);
  const recoveryChange = "profile-oriented-autonomous-orchestration-01m7d0f7jvv3wyg9ng26fq2w99";
  const recoveryBase = "ae6488e23414a07d12959bf22bcd283b84d9d8a3";
  let policyRevision = context.parent;
  if (recovery !== undefined) {
    // This named, expiring recovery is not a generic unintegrated-parent bypass.
    // All values are independently retained observations, never inferred grants.
    requireThat(!exempt && context.change === recoveryChange && recovery?.change === recoveryChange &&
      recovery.policyBase === recoveryBase && recovery.integratedBaseVerified === true &&
      recovery.changeIntegrated === false && recovery.identityVerified === true &&
      recovery.preservationVerified === true && recovery.parent === context.parent &&
      recovery.target === context.target && recovery.plan === context.plan &&
      recovery.planDigest === context.planDigest && sameInputs(recovery.inputs, context.inputs) &&
      text(recovery.reference) && text(recovery.recoveryReference) &&
      (phase !== "execute" || (text(recovery.approvalReference) && text(recovery.executionReference))),
    "Missing, mismatched or expired named recovery evidence/grants");
    policyRevision = recoveryBase;
  }
  requireThat(exempt || recovery !== undefined || context.ok === true, "Plan parent is not a verified integrated target revision");
  requireThat(selection?.revision === policyRevision && text(selection.reference) &&
    typeof selection.preExecutionReview === "boolean" && typeof selection.continuousGoal === "boolean", "Policy must come from the plan parent contributor contract");
  const paths = canonicalPaths(contractPaths);
  if (!exempt && paths.length) {
    requireThat(Array.isArray(declaredContractPaths), "Missing declared contributor-contract path set");
    const declared = canonicalPaths(declaredContractPaths);
    requireThat(paths.every((p) => declared.includes(p)), "Undeclared contributor-contract edit requires operator disposition");
  }
  requireThat(selection.approachConvergence === undefined || typeof selection.approachConvergence === "boolean", "Invalid convergence selection");
  requireThat(selection.approachConvergence !== true || selection.preExecutionReview === true, "Convergence requires approach review");
  if (selection.preExecutionReview || selection.continuousGoal) requireThat(orchestrationAvailable === true, "Selected policy requires the orchestration package");
  if (operatorRecovery) requireThat(operatorRecovery.trust.policy.parent === context.parent &&
    operatorRecovery.held.change === context.change && !legacy && !recovery,
  "Different recovery policy parent or subject");
  requireThat(!reviewAcceptance?.conditions || reviewAcceptance.action === "conditional-local",
    "Conditional review cannot be claimed as clean");
  const manual = operatorRecovery?.held.phase === "planning";
  if (manual && phase !== "draft") {
    const state = inspectRecovery(operatorRecovery);
    const planningClosure = state.phase === "planning" ? state.closure : state.planningClosure;
    requireThat(!operatorRecovery.offline && !state.pending && same(state.inputs, context.inputs) &&
      (state.phase !== "planning" || !state.obligations.length || reviewAcceptance?.action === "conditional-local") &&
      (!planningClosure || planningClosure.receipt === reviewAcceptance?.reviewProof?.statusSha256),
    "Successor or conditional proof differs from retained history");
  }
  let conditions;
  if (phase !== "draft" && reviewAcceptance?.action === "conditional-local") {
    requireThat(operatorRecovery && !operatorRecovery.offline && !legacy && !recovery &&
      selection.approachConvergence && operatorRecovery.held.change === context.change &&
      operatorRecovery.trust.policy.parent === context.parent &&
      operatorRecovery.held.proof.receipt === reviewAcceptance.reviewProof?.statusSha256,
    "Missing exact conditional review evidence");
    conditions = recoveryGate(operatorRecovery, "freeze", context.inputs);
    requireThat(conditions.open.length && same(conditions, reviewAcceptance.conditions) &&
      reviewAcceptance.reviewProof.zeroWaiver === false, "Conditional review identity changed");
  }
  if (selection.preExecutionReview && phase !== "draft") requireThat((conditions || reviewAcceptance?.action === "freeze-ready") && text(reviewAcceptance.reference) &&
    sameInputs(reviewAcceptance.inputs, context.inputs) &&
    (!context.lowTouch || sameInputs(reviewAcceptance.planningModes, context.modes)) &&
    (!context.proofLevel || reviewProofMatches(context, { ...reviewAcceptance.reviewProof,
      transport: "direct-cli", proofComplete: true }) && (conditions || reviewAcceptance.reviewProof.zeroWaiver === true) &&
      digest(reviewAcceptance.reviewProof.statusSha256) && sameInputs(reviewAcceptance.reviewProof.reviewedPlan?.inputs, context.inputs)) &&
    (selection.approachConvergence === true ? reviewAcceptance.policy === "charter-v1" : reviewAcceptance.policy === undefined || reviewAcceptance.policy === "strict"), "Missing matching complete approach-review acceptance");
  requireThat(selection.goalFirst === undefined || typeof selection.goalFirst === "boolean", "Invalid Goal-First selection");
  const boundary = deliveryBoundary;
  const eligible = boundary?.reversibleLocal === true && boundary.prescribedMethod === false &&
    boundary.orderedDependencies === false && boundary.stagedAuthority === false;
  // Committed contexts carry the marker read from the integrated root contract.
  // Older contexts and named legacy recoveries always retain Task-Guided policy.
  const mode = !exempt && recovery === undefined && context.goalFirstOptIn === true &&
    selection.goalFirst === true && eligible ? "goal-first" : "task-guided";
  return { mode, continuation: selection.continuousGoal ? "continuous-goal" : "single-group", requireApproachReview: selection.preExecutionReview,
    approachPolicy: selection.approachConvergence === true ? "charter-v1" : "strict",
    proposeToFreeze: !exempt && recovery === undefined && context.proposeToFreeze === true && (!context.proposeToFinishReady || manual),
    ...(conditions ? { conditions } : {}),
    ...(context.proposeToFinishReady && !manual && !exempt && recovery === undefined ? { proposeToFinishReady: true } : {}),
    integrityGuards: !exempt, policyRevision, ...(!exempt && recovery === undefined && context.lowTouch ? { lowTouch: context.lowTouch } : {}),
    ...(context.directReviewer ? { directReviewer: true } : {}),
    ...(context.proofLevel ? { proofLevel: context.proofLevel } : {}), planApproved: false, executionAuthorized: false };
}

export function continuationDecision({ policy, change, group, authority, restrictions, observed, runtimeAdmission = false }) {
  const stop = (reason) => ({ action: "stop", reason, commits: false, remoteWrites: false });
  if (restrictions?.inspect === true) return { ...stop("Read-only inspection"), action: "inspect" };
  if (observed?.workerStatus === "capped") return stop("Worker cap requires workerContinuationDecision; current group remains incomplete");
  if (!restrictions || restrictions.inspect !== false || typeof restrictions.noCommits !== "boolean" ||
      !(restrictions.group === null || text(restrictions.group))) return stop("Missing retained operator restrictions");
  if (!authority || authority.change !== change || !sha(authority.plan) || !digest(authority.planDigest) ||
      !text(authority.reference) || !text(authority.approvalReference)) return stop("Missing approval or execution authority");
  if (!observed || observed.plan !== authority.plan || observed.planDigest !== authority.planDigest) return stop("Approved-plan/digest mismatch");
  if (!text(group?.id) || (restrictions.group !== null && restrictions.group !== group.id)) return stop("Narrower group restriction");
  for (const [key, expected] of Object.entries({ ownership: runtimeAdmission ? "runtime-admission" : "exclusive",
    dependencies: "accepted", gates: "pass", review: "pass", host: "ready", humanInput: "none",
    stopReached: false, remoteRequired: false, nextChange: false })) {
    if (observed[key] !== expected) return stop(`Unresolved ${key} boundary`);
  }
  const budget = group.budget ?? authority.budget;
  if (!text(group.stop)) return stop("Missing declared stop condition");
  if (!budget || !Number.isSafeInteger(budget.limit) || budget.limit <= 0 || !text(budget.unit) ||
      !Number.isFinite(observed.budgetUsed) || observed.budgetUsed < 0 || observed.budgetUsed >= budget.limit) return stop("Missing or exhausted budget");
  if (group.budget && authority.budget && (!Number.isSafeInteger(authority.budget.limit) || authority.budget.limit <= 0 || !text(authority.budget.unit) ||
      !Number.isFinite(observed.authorityBudgetUsed) || observed.authorityBudgetUsed < 0 || observed.authorityBudgetUsed >= authority.budget.limit)) return stop("Missing or exhausted authority budget");
  if (!Number.isSafeInteger(observed.completedGroups) || observed.completedGroups < 0) return stop("Missing group completion evidence");
  if (!["single-group", "continuous-goal"].includes(policy?.continuation)) return stop("Missing selected continuation policy");
  if ((policy.continuation === "single-group" || restrictions.group !== null) && observed.completedGroups > 0) return stop("Authorized group completed");
  return { action: "advance", group: group.id, commits: !restrictions.noCommits, remoteWrites: false };
}

export function contractAlignment({ declared, changed, head, review }) {
  const stop = { action: "operator-disposition", policyChanged: false };
  const paths = canonicalPaths(changed);
  if (!paths.every((p) => canonicalPaths(declared).includes(p)) || !sha(head) || review?.head !== head ||
      !text(review.reference) || review.readOnly !== true || !text(review.reviewerSession) ||
      !text(review.implementerSession) || review.reviewerSession === review.implementerSession ||
      review.goalAligned !== true || review.materialConflict !== false ||
      JSON.stringify(paths) !== JSON.stringify(canonicalPaths(review.paths))) return stop;
  return { action: "aligned", policyChanged: false, reference: review.reference };
}

// Observations must come from retained history and fresh adapter identity readback.
// This returns one record to retain BEFORE launch; it never launches or resumes.
export function workerContinuationDecision({ actor, orchestrator, before, after, nativeTasks, history, historyVerified,
  previousSession, nextSession, nextAttempt, cappedProcess, observed }) {
  const stop = (reason) => ({ action: "stop", reason, progressComplete: false, preserveProcess: true });
  if (!text(orchestrator) || actor !== orchestrator) return stop("Only the orchestrator may continue a worker");
  if (!before || !after || !sameInputs(before, after)) return stop("Changed continuation boundary");
  for (const field of ["change", "group", "task", "workspace", "outcome", "stop", "authorityReference"]) if (!text(before[field])) return stop("Incomplete bounded assignment");
  if (!sha(before.plan) || !digest(before.planDigest) || !["implementer", "reviewer", "approach-reviewer"].includes(before.role) ||
      ![before.acceptance, before.scope, before.restrictions].every((v) => Array.isArray(v) && v.length && v.every(text)) ||
      !Number.isSafeInteger(before.budget?.limit) || before.budget.limit <= 0 || !text(before.budget.unit)) return stop("Missing identity or budget");
  // Use the native task id itself as the canonical unfinished-action key. Labels
  // and session IDs are not keys and can never mint another allowance.
  if (!/^\d+$/.test(before.group) || !new RegExp(`^${before.group}\\.\\d+$`).test(before.task) ||
      before.action !== before.task || !Array.isArray(nativeTasks) ||
      nativeTasks.filter((t) => t.id === before.task).length !== 1 ||
      !nativeTasks.some((t) => t.id === before.task && t.group === before.group && t.completed === false)) return stop("No unique unfinished in-group native action");
  if (historyVerified !== true || !Array.isArray(history) || history.some((r) =>
    r?.schemaVersion !== 1 || ![r.change, r.group, r.task, r.previousSession, r.nextSession, r.progressReference].every(text))) return stop("Missing retained continuation history");
  if (history.some((r) => r.change === before.change && r.group === before.group && r.task === before.task)) return stop("Native action continuation already consumed");
  if (!text(previousSession) || previousSession === orchestrator) return stop("Continuation requires a distinct original session");
  if (nextAttempt !== undefined) {
    // The native session is emitted only after the exclusive launcher starts.
    // Check that session at settlement, and reserve this bounded attempt first.
    if (before.role !== "implementer" || nextSession !== undefined || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(nextAttempt)) {
      return stop("Continuation requires a fresh bounded native attempt");
    }
  } else if (!text(nextSession) || nextSession === previousSession || nextSession === orchestrator ||
      history.some((r) => [r.previousSession, r.nextSession].includes(nextSession))) return stop("Continuation requires a fresh distinct session");
  const required = { status: "capped", identityVerified: true, session: previousSession, onTrack: true, unfinishedAction: before.task,
    ...(nextAttempt === undefined ? { freshSession: true } : {}), nativePrompt: false, failedGate: false, drift: false,
    contradictory: false, stopReached: false };
  if (!observed || Object.entries(required).some(([key, value]) => observed[key] !== value) ||
      !text(observed.progressReference) || JSON.stringify(observed.acceptance) !== JSON.stringify(before.acceptance) ||
      !text(observed.qualifiedRoute) || observed.nextQualifiedRoute !== observed.qualifiedRoute ||
      typeof observed.readOnly !== "boolean" || (before.role !== "implementer" && observed.readOnly !== true) ||
      ![observed.groupBudgetRemaining, observed.authorityBudgetRemaining].every((v) => Number.isFinite(v) && v > 0)) return stop("Unproved progress, identity, route or stop boundary");
  // The adapter retains the original process-tree binding independently. A PID,
  // idle client or capped turn alone cannot establish that no writer remains.
  const proof = observed.quiescence;
  if (!cappedProcess || cappedProcess.session !== previousSession ||
      !Number.isSafeInteger(cappedProcess.pid) || cappedProcess.pid <= 0 ||
      !text(cappedProcess.startIdentity) || !text(cappedProcess.treeIdentity) ||
      !proof || !sameInputs(proof.process, cappedProcess) ||
      proof.identityReadback?.verified !== true || proof.identityReadback.immediate !== true ||
      !text(proof.identityReadback.reference) || !sameInputs(proof.identityReadback.process, cappedProcess) ||
      !text(proof.reference) ||
      !((proof.method === "terminated" && proof.terminationVerified === true) ||
        (proof.method === "non-writing" && proof.cannotWriteVerified === true))) return stop("Unverified capped process-tree quiescence; preserve process and evidence");
  return { action: "continue-worker", progressComplete: false, record: structuredClone({ schemaVersion: 1,
    change: before.change, group: before.group, task: before.task, action: before.task,
    previousSession, ...(nextAttempt === undefined ? { nextSession } : { nextAttempt }),
    boundary: before, route: observed.qualifiedRoute, progressReference: observed.progressReference,
    quiescence: proof }) };
}

const canonicalPr = /^https:\/\/github\.com\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+\/pull\/[1-9][0-9]*$/;
export const hasExactFields = (value, keys) => value && same(Object.keys(value).sort(), [...keys].sort());

export function validatePrFixBundle(bundle, workspace) {
  const targeted = bundle?.schemaVersion === 2;
  requireThat(hasExactFields(bundle, ["schemaVersion", "workspace", "reviewedAncestor", "ancestorGate", "finalGate",
    "ancestorReview", "deltaReview", "declaration", "source",
    ...(targeted ? ["acceptanceChild", "acceptanceGate", "acceptedTaskIds"] : [])]) &&
    (bundle.schemaVersion === 1 || targeted && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(bundle.acceptanceChild)) &&
    (workspace === undefined || bundle.workspace === workspace) && path.isAbsolute(bundle.workspace) &&
    path.normalize(bundle.workspace) === bundle.workspace, "Invalid PR-fix evidence bundle");
  return targeted;
}

export function validatePrFixSource(provenance, record, sourceSha256, input, range, declaration, expectedPr, remediation) {
  const { pullRequest, head, checks } = record;
  requireThat(canonicalPr.test(pullRequest) && (expectedPr === undefined || pullRequest === expectedPr) &&
    provenance.scope === pullRequest && provenance.revision === head && head === (range.acceptanceChild ?? range.reviewedAncestor) &&
    provenance.source === "github-check-runs" && provenance.exitStatus === 0 && provenance.pagination === "complete" &&
    provenance.readbackType === "original-response" &&
    Array.isArray(checks) && checks.every((check) => check.head === head && text(check.id)) &&
    new Set(checks.map((check) => check.id)).size === checks.length,
  "PR-fix reasons lack exact original check evidence");
  requireThat(declaration.pullRequest === pullRequest && declaration.change === input.change &&
    declaration.plan === input.plan && declaration.planDigest === input["expect-plan"] &&
    declaration.sourceSha256 === sourceSha256 && same(declaration.range, range),
  "PR-fix declaration differs from the approved plan or exact Git range");
  const findings = declaration.findings;
  requireThat(Array.isArray(findings) && findings.length > 0 && new Set(findings.map(({ id }) => id)).size === findings.length &&
    findings.every((finding) => hasExactFields(finding, ["id", "kind", "reason", "disposition", "files"]) &&
      (remediation ? ["logic", "custody"].includes(finding.kind) : ["security", "ci"].includes(finding.kind)) && text(finding.reason) && finding.disposition === "fixed" &&
      checks.some((check) => check.id === finding.id && ["failure", "action_required"].includes(check.conclusion)) &&
      Array.isArray(finding.files) && finding.files.length && new Set(finding.files).size === finding.files.length &&
      finding.files.every((file) => range.files.includes(file))) &&
    same([...new Set(findings.flatMap(({ files }) => files))].sort(), range.files),
  "PR-fix findings are unresolved, waived or omit changed paths");
  return pullRequest;
}

export function checkPrFixReview(handoff, snapshot, context, gate, base, host, kind) {
  const { result, request, reviewSnapshot: review } = handoff;
  const id = result.identity;
  const session = result.runtime.session;
  requireThat(handoff.phase === "complete" && result.status === "completed" && result.verdict === "no_findings" &&
    result.nativeVerdict === "Verdict: No findings" && result.findings.length === 0 &&
    result.coverageLimitations.length === 0 && result.waivers === undefined &&
    result.runtime.readOnly === true && text(session) && text(id.implementerSession) &&
    ![id.implementerSession, request.authority.authorSession, request.authority.orchestrator,
      request.authority.writer].includes(session) &&
    review.base === base && review.target === snapshot.head && id.candidate === snapshot.head &&
    id.change === context.change && review.plan === snapshot.plan && review.planDigest === context.planDigest &&
    same(id.inputs, context.inputs) && (!context.directReviewer || reviewProofMatches(context, { transport: handoff.reviewTransport,
      coverage: handoff.reviewCoverage, proofLevel: handoff.proofLevel, proofComplete: handoff.proofComplete })) &&
    handoff.reviewPolicyBinding?.parent === context.parent &&
    handoff.reviewPolicyBinding.target === context.target && handoff.reviewConfigurationSha256 === host &&
    request.acceptance.includes(`gate-run:${gate.reference}`), `Invalid zero-waiver PR-fix ${kind} review`);
  if (context.proofLevel) requireThat(handoff.reviewProof?.zeroWaiver && handoff.reviewProof.reviewedHead === snapshot.head &&
    handoff.reviewProof.reference === result.report.sha256 && handoff.reviewProof.session === session,
  "PR-fix review proof does not bind the actual reviewed SHA");
  return { session, reference: result.report.sha256, ...(handoff.reviewProof ? { reviewProof: handoff.reviewProof } : {}) };
}


export function verifyRebaseBundle(bundle, options) {
  const targeted = bundle?.schemaVersion === 2;
  requireThat([1, 2].includes(bundle?.schemaVersion) && bundle.kind === 'clean-rebase-review' &&
    hasExactFields(bundle, ['schemaVersion', 'kind', 'workspace', 'oldPlan', 'oldBase', 'oldTarget', 'reviewedHead', 'acceptedHead',
      'oldGate', 'successorGate', 'authority', 'review', 'completion', ...(targeted ? ['deltaReview'] : [])]) && path.isAbsolute(bundle.workspace) &&
    (!options.workspace || options.workspace === bundle.workspace), 'Invalid rebase review bundle');
  return targeted;
}

export function verifyRebaseSessions(handoff, rereview, reviewed, delta) {
  requireThat(Array.isArray(rereview.sessions) && rereview.sessions.length === 1 && rereview.sessions[0] === delta.session &&
    Array.isArray(handoff.sessions) && handoff.sessions.length > 0 && !handoff.sessions.includes(delta.session) &&
    reviewed.reference !== delta.reference && delta.reviewProof?.zeroWaiver === true,
  'Mechanical rebase needs one fresh zero-waiver packet');
}

export function verifyPrFixScope(bundle, context, options, completion, taskGuided, change, range) {
  const { acceptedTaskIds } = bundle;
  if (bundle.schemaVersion === 2) {
    requireThat(context.directReviewer && (!options.requireAcceptedTaskIds || Array.isArray(options.acceptedTaskIds) &&
      acceptedTaskIds.every((id) => options.acceptedTaskIds.includes(id))) &&
      (taskGuided || acceptedTaskIds.length === completion.taskIds.length),
    "Targeted PR-fix task IDs differ from accepted native progress");
  }
  const active = `openspec/changes/${change}/`;
  requireThat(range.files.every((file) => !file.startsWith(active) && file !== "openspec/config.yaml"),
    "PR-fix lineage cannot change frozen planning inputs or native task progress");
  return active;
}

export function verifyRemediationScope(input, reservation) {
  const { identity, decision } = reservation;
  requireThat(reservation.kind === "pr-remediation-reservation" && decision?.action === "reserve-remediation" &&
    identity.mode === "goal-first" && input.head !== identity.candidate && input.change === identity.change &&
    input.plan === identity.plan && input["expect-plan"] === identity.planDigest, "Invalid remediation completion identity");
}
