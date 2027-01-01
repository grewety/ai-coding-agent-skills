// Local delivery admission over verified observations. No worker, Git or task mutation.
import { correctionAllowance, inspectRecovery, recoveryGate } from "./operator-recovery.mjs";
import { sha256, stableJson, verifyGateRun } from "./evidence-retention.mjs";
import { directReviewAdopted, readLowTouchPolicy, readReviewProofLevel } from "./low-touch-policy.mjs";
import { intentAdrAdopted, planningLayout, safePlanningPath, validatePlanningInputs } from "./planning-inventory.mjs";
import { same, withinScope } from "./delivery-evaluation.mjs";
import { continuationDecision, contractChangePaths, hasExactFields, resolveDeliveryPolicy } from "./delivery-policy.mjs";

const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const text = (value) => typeof value === "string" && value.trim().length > 0;
const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const elapsed = (value) => Number.isFinite(value) && value >= 0;
const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0;
const keywords = ["schemaVersion", "outcome", "scope", "invariants", "nonGoals", "adaptableAssumptions", "acceptance", "gates", "localAuthority", "budgets"];
export { withinScope };
const distinctList = (value, predicate, min = 1) => Array.isArray(value) && value.length >= min &&
  value.every(predicate) && new Set(value.map(stableJson)).size === value.length;
const exactKeys = (value, names) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every((key) => Object.hasOwn(value, key));
const finiteBudget = (value, fractionalMinutes = false) => exactKeys(value, ["minutes", "corrections"]) &&
  (fractionalMinutes ? elapsed(value.minutes) : nonnegative(value.minutes)) &&
  value.minutes > 0 && nonnegative(value.corrections);

export function readGoalContract(proposal) {
  const blocks = [...proposal.matchAll(/^```openspec-goal-contract\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  requireThat(blocks.length === 1, "Expected one Goal Contract in the native proposal");
  return JSON.parse(blocks[0][1]);
}

export function goalContractIdentity({ change, policyRevision, contract, inputs, taskCount, customPlanning, modes, normalizedTasksSha256 }) {
  const layout = planningLayout(change);
  validatePlanningInputs(change, inputs, undefined, customPlanning);
  requireThat(sha(policyRevision) && taskCount === 1, "Goal-First requires an integrated policy and one native outcome task");
  requireThat(exactKeys(contract, keywords) && contract.schemaVersion === 1 && text(contract.outcome), "Incomplete Goal Contract");
  requireThat(distinctList(contract.scope, (file) => safePlanningPath(file) && !file.split("/").some((part) =>
    part.toLowerCase() === ".git") && file !== "openspec/config.yaml" &&
    !file.startsWith("openspec/changes/") && !withinScope("openspec/changes", [file])), "Invalid Goal Contract scope");
  for (const key of ["invariants", "nonGoals", "acceptance", "adaptableAssumptions"]) {
    requireThat(distinctList(contract[key], text, key === "adaptableAssumptions" ? 0 : 1), `Invalid Goal Contract ${key}`);
  }
  requireThat(distinctList(contract.gates, (argv) => Array.isArray(argv) && argv.length > 0 && text(argv[0]) &&
    argv.every((arg) => typeof arg === "string" && !arg.includes("\0"))), "Goal Contract requires executable gate argument vectors");
  requireThat(exactKeys(contract.localAuthority, ["commits", "stop"]) && typeof contract.localAuthority.commits === "boolean" &&
    text(contract.localAuthority.stop) && finiteBudget(contract.budgets), "Invalid Goal Contract local authority or budgets");
  const specs = Object.fromEntries(Object.entries(inputs).filter(([file]) => file.startsWith(`${layout.specs}/`)));
  requireThat(Object.keys(specs).some((file) => file.endsWith("/spec.md")), "Goal Contract requires a native spec delta");
  if (customPlanning) {
    const task = `${layout.directory}/tasks.md`;
    requireThat(digest(normalizedTasksSha256) && modes && Object.keys(modes).length === Object.keys(inputs).length &&
      Object.keys(inputs).every((file) => ["100644", "100755"].includes(modes[file])), "Unverified planning file modes or native task identity");
    const normalized = Object.fromEntries(Object.entries(inputs).map(([file, hash]) =>
      [file, { mode: modes[file], sha256: file === task ? normalizedTasksSha256 : hash }]));
    return sha256(stableJson({ change, policyRevision, contract, inputs: normalized }));
  }
  const boundInputs = { ...specs, "openspec/config.yaml": inputs["openspec/config.yaml"],
    [`${layout.directory}/.openspec.yaml`]: inputs[`${layout.directory}/.openspec.yaml`] };
  return sha256(stableJson({ change, policyRevision, contract, inputs: boundInputs }));
}

function matchesAuthority(record, identity) {
  return record?.schemaVersion === 1 && record.verified === true && text(record.reference) &&
    Object.entries(identity).every(([key, value]) => record[key] === value);
}

function reviewMatches(handoff, candidate, gateReference, active, group, delegated) {
  const result = handoff?.result;
  const request = handoff?.request;
  const id = result?.identity;
  return result?.status === "completed" && id?.role === "reviewer" &&
    id.candidate === candidate.head && id.change === candidate.change &&
    id.plan === candidate.plan && (id.planDigest === candidate.planDigest || handoff.goalContractDigest === candidate.planDigest) &&
    (delegated ? id.task === delegated.id.task : handoff.reviewSnapshot ? (group
      ? id.group === group.id && id.group === active?.group && group.taskIds.includes(id.task)
      : active?.group === id.group || active?.group === id.task) :
      id.workspace === candidate.workspace && (active?.group === id.group || active?.group === id.task)) &&
    candidate.taskIds?.includes(id.task) &&
    id.implementerSession === active?.implementerSession && text(active?.implementerSession) &&
    text(result.runtime?.session) && result.runtime.session !== active.implementerSession &&
    result.runtime.readOnly === true && result.coverageLimitations?.length === 0 && request?.acceptance?.includes(`gate-run:${gateReference}`);
}

export function selectTaskGroup({ groups, eligibleGroups, requested, activeGroup = null }) {
  if (!Array.isArray(groups) || !groups.length || !distinctList(eligibleGroups, text)) return { reason: "NATIVE_GROUPS_UNVERIFIED" };
  const completed = new Set();
  const seen = new Set();
  let next;
  for (const group of groups) {
    if (!text(group?.id) || seen.has(group.id) || typeof group.completed !== "boolean" ||
        !distinctList(group.requires, (id) => seen.has(id), 0) ||
        (group.completed && (next || group.requires.some((id) => !completed.has(id))))) return { reason: "NATIVE_GROUPS_UNVERIFIED" };
    seen.add(group.id);
    if (group.completed) completed.add(group.id);
    else next ??= group;
  }
  if (eligibleGroups.some((id) => !seen.has(id))) return { reason: "NATIVE_GROUPS_UNVERIFIED" };
  if (activeGroup !== null) {
    const index = groups.findIndex(({ id }) => id === activeGroup);
    if (index === -1 || groups.slice(0, index).some((entry) => !entry.completed)) return { reason: "DEPENDENCIES_PENDING" };
    next = groups[index];
  }
  if (!next) return { reason: "NATIVE_GROUPS_COMPLETE" };
  if (next.requires.some((id) => !completed.has(id))) return { reason: "DEPENDENCIES_PENDING" };
  if (!eligibleGroups.includes(next.id) || (requested !== null && requested !== next.id)) return { reason: "GROUP_AUTHORITY_PENDING" };
  if (next.authority === "external") return { reason: "EXTERNAL_AUTHORITY_PENDING" };
  if (next.authority !== "local") return { reason: "GROUP_AUTHORITY_UNVERIFIED" };
  return { group: next };
}

function correctionHistory(history, correctionCount) {
  return Array.isArray(history) && history.length === correctionCount &&
    history.every((entry) => text(entry?.reference) && sha(entry.rejectedSha) && sha(entry.successorSha) &&
      entry.rejectedSha !== entry.successorSha && text(entry.group)) &&
    new Set(history.map((entry) => entry.reference)).size === history.length;
}

export function deliveryDecision({ phase, policy, identity, contract, approval, grant, restrictions, observed, taskGroups,
  candidate, gateRun, handoff, delegated, operatorRecovery, planningInputs }) {
  const state = (action, reason, detail = {}) => ({ action, reason, remoteWrites: false, tasksComplete: false, ...detail });
  if (restrictions?.inspect === true) return state("inspect", null);
  if (!["dispatch", "boundary", "correction", "result"].includes(phase) ||
      !["goal-first", "task-guided"].includes(policy?.mode) || !sha(policy.policyRevision) ||
      !identity || !text(identity.change) || !text(identity.workspace) || !sha(identity.plan) || !digest(identity.planDigest)) {
    return state("stop", "DELIVERY_IDENTITY_UNVERIFIED");
  }
  const binding = { ...identity, mode: policy.mode, policyRevision: policy.policyRevision };
  if (approval?.kind !== (policy.mode === "goal-first" ? "exact-goal-approval" : "exact-plan-approval") ||
      !matchesAuthority(approval, binding) || approval.approved !== true) return state("queue", "EXACT_APPROVAL_PENDING");
  if (grant?.kind !== "local-execution-grant" || !matchesAuthority(grant, binding) || grant.reference === approval.reference ||
      grant.approvalReference !== approval.reference || grant.localOnly !== true || !finiteBudget(grant.budgets, Boolean(delegated)) ||
      typeof grant.commits !== "boolean" || !text(grant.stop)) return state("queue", "LOCAL_AUTHORITY_PENDING");
  if (policy.conditions) {
    try {
      requireThat(!operatorRecovery.offline && !delegated &&
        recoveryGate(operatorRecovery, "dispatch", contract?.inputs ?? planningInputs, {
          approval: approval.conditions?.digest, grant: grant.conditions?.digest,
        }).digest === policy.conditions.digest, "Conditional identity drift");
    } catch { return state("stop", "CONDITIONAL_APPROVAL_PENDING"); }
  }
  if (restrictions?.inspect !== false || typeof restrictions.noCommits !== "boolean" ||
      !(restrictions.group === null || text(restrictions.group))) return state("stop", "RESTRICTIONS_UNVERIFIED");
  if (phase === "dispatch" && observed?.preflightReady !== true) return state("stop", "PREFLIGHT_PENDING");
  if (observed?.stopReached === true) return state("stop", "DECLARED_STOP_REACHED");
  if (observed?.stopReached !== false) return state("stop", "DECLARED_STOP_UNVERIFIED");
  if (observed?.ownership !== (delegated && phase === "dispatch" ? "runtime-admission" : "exclusive")) {
    return state("stop", "OWNERSHIP_UNVERIFIED");
  }
  if (observed.host !== "ready") return state("stop", "ENVIRONMENT_BLOCKED");
  if (observed.humanInput !== "none") return state("stop", "HUMAN_INPUT_PENDING");
  if (observed.remoteRequired !== false) return state("queue", "EXTERNAL_AUTHORITY_PENDING");

  const goal = policy.mode === "goal-first";
  let group = null;
  if (goal) {
    try {
      requireThat(goalContractIdentity({ ...contract, change: identity.change, policyRevision: policy.policyRevision }) === identity.planDigest,
        "Approved Goal Contract differs");
    } catch {
      return state("stop", "DIRECTION_DRIFT_CHOICE", { clause: "goal-contract" });
    }
    if (restrictions.group !== null) return state("queue", "GROUP_AUTHORITY_PENDING");
  } else {
    const selection = selectTaskGroup({ groups: taskGroups, eligibleGroups: grant.eligibleGroups, requested: restrictions.group,
      activeGroup: phase === "dispatch" ? null : observed.activeAttempt?.group ?? null });
    if (!selection.group) return state("queue", selection.reason);
    group = selection.group;
    if (delegated && !group.taskIds.includes(delegated.id.task)) return state("stop", "DELEGATED_ACTION_MISMATCH");
  }
  if (observed.plan !== identity.plan || observed.planDigest !== identity.planDigest) {
    return state("stop", "DIRECTION_DRIFT_CHOICE", { clause: goal ? "goal-contract" : "frozen-plan" });
  }
  const clauses = goal ? ["scope", "invariants", "nonGoals", "acceptance", "localAuthority"] : ["frozen-plan", "order", "localAuthority"];
  const alignment = observed.alignment;
  if (!alignment || !clauses.every((clause) => ["aligned", "conflict"].includes(alignment[clause]))) return state("stop", "ALIGNMENT_UNVERIFIED");
  const conflict = clauses.find((clause) => alignment[clause] === "conflict");
  if (conflict) return state("stop", "DIRECTION_DRIFT_CHOICE", { clause: conflict });
  if (goal && (!Array.isArray(observed.adaptations) || observed.adaptations.some((item) =>
    !contract.contract.adaptableAssumptions.includes(item?.assumption) || !text(item.evidence)))) {
    return state("stop", "DIRECTION_DRIFT_CHOICE", { clause: "adaptableAssumptions" });
  }

  if (!goal && phase === "dispatch") {
    if (delegated && (!elapsed(observed.authorityBudgetUsed) || observed.authorityBudgetUsed >= grant.budgets.minutes ||
      (!group.budget && (!elapsed(observed.budgetUsed) || observed.budgetUsed >= grant.budgets.minutes)))) {
      return state("stop", "TASK_GUIDED_CONTINUATION_BLOCKED", { detail: "Missing or exhausted authority budget" });
    }
    const next = continuationDecision({ policy, change: identity.change, group, authority: grant, restrictions, observed,
      runtimeAdmission: Boolean(delegated) });
    if (next.action !== "advance") return state("stop", "TASK_GUIDED_CONTINUATION_BLOCKED", { detail: next.reason });
  }
  const limit = goal ? contract.contract.budgets : group.resultBudget;
  if (!finiteBudget(limit) || !elapsed(observed.minutesUsed) || !elapsed(observed.groupMinutesUsed) ||
      !nonnegative(observed.correctionsUsed) ||
      !correctionHistory(observed.correctionHistory, observed.correctionsUsed) ||
      (delegated && observed.delegatedCorrectionHistoryVerified === false) ||
      (observed.correctionsUsed > 0 && observed.correctionAncestryVerified !== true)) {
    return state("stop", "BUDGET_HISTORY_UNVERIFIED");
  }
  const inGroup = observed.correctionHistory.filter((entry) => entry.group === (group?.id ?? "goal")).length;
  const runtimeLimits = delegated?.grant.limits;
  const totalMinutes = Math.min(grant.budgets.minutes, runtimeLimits ? runtimeLimits.totalMs / 60000 : Infinity);
  const groupMinutes = Math.min(limit.minutes, runtimeLimits ? runtimeLimits.groupMs / 60000 : Infinity);
  let totalCorrections = grant.budgets.corrections;
  let groupCorrections = Math.min(limit.corrections, runtimeLimits?.corrections ?? Infinity);
  let delegatedResultOnly = false;
  if (operatorRecovery) {
    try {
      const journal = inspectRecovery(operatorRecovery);
      const sourcePhase = journal.phase;
      delegatedResultOnly = Boolean(delegated && (sourcePhase === "finish" || journal.integration));
      if ((sourcePhase === "finish" || delegatedResultOnly) && phase !== "result" || sourcePhase !== "planning" && !goal) {
        return state("stop", "RECOVERY_UNVERIFIED");
      }
      if (delegatedResultOnly) {
        requireThat(!operatorRecovery.offline && !journal.pending && operatorRecovery.held.change === identity.change &&
          journal.candidate === candidate?.head && same(journal.inputs, contract.inputs), "Recovery result differs");
        totalCorrections = Math.min(totalCorrections, observed.correctionsUsed);
        groupCorrections = Math.min(groupCorrections, observed.correctionsUsed);
      } else if (!delegated && sourcePhase !== "planning") {
        const base = Math.min(totalCorrections, groupCorrections);
        const effective = correctionAllowance(operatorRecovery, identity.change, sourcePhase,
          contract.inputs, base, observed.correctionsUsed,
          phase === "dispatch" && (candidate === null || candidate === undefined) ? identity.plan : candidate?.head,
          observed.correctionHistory, phase === "result");
        totalCorrections = effective;
        groupCorrections = effective;
      }
    } catch { return state("stop", "RECOVERY_UNVERIFIED"); }
  }
  if (observed.minutesUsed >= totalMinutes || observed.groupMinutesUsed >= groupMinutes ||
      observed.correctionsUsed > totalCorrections || inGroup > groupCorrections) return state("stop", "BUDGET_EXHAUSTED");
  const commits = !restrictions.noCommits && !delegated?.noCommits && grant.commits && (!goal || contract.contract.localAuthority.commits);
  const correct = () => {
    if (observed.failure !== "routine-in-scope" || !text(observed.failureReference) || !sha(candidate?.head)) {
      return state("stop", "CORRECTION_UNVERIFIED");
    }
    if (observed.correctionsUsed >= totalCorrections || inGroup >= groupCorrections) return state("stop", "BUDGET_EXHAUSTED");
    return state("correct", null, { group: group?.id ?? null, commits, retain: observed.failureReference });
  };
  if (phase === "correction" && !delegated) return correct();
  if (phase !== "result" && phase !== "correction") {
    return state(phase === "dispatch" ? "dispatch" : "continue", null, {
      group: group?.id ?? null, commits, ...(delegated && phase === "dispatch" ? { requiresExclusiveAdmission: true } : {}),
    });
  }

  if (!candidate || candidate.change !== identity.change || candidate.plan !== identity.plan ||
      candidate.planDigest !== identity.planDigest || candidate.workspace !== identity.workspace || !sha(candidate.head)) {
    return state("stop", "CANDIDATE_IDENTITY_UNVERIFIED");
  }
  let gates;
  try {
    gates = verifyGateRun(gateRun, { head: candidate.head, tree: candidate.tree, implementation: candidate.workspace,
      mode: policy.mode, plan: identity.plan, planDigest: identity.planDigest, change: identity.change, gates: goal ? contract.contract.gates : group.gates });
  } catch {
    return state("stop", "EXACT_GATES_UNVERIFIED");
  }
  if (!gates.passed) return observed.failure === "routine-in-scope" && observed.failureReference === gates.reference ?
    correct() : state("stop", "EXACT_GATES_FAILED");
  const review = handoff?.result;
  const exactReview = reviewMatches(handoff, candidate, gates.reference, observed.activeAttempt, group, delegated);
  if (review?.status === "completed" && review.verdict === "findings" && (!handoff.reviewSnapshot || exactReview) &&
      observed.failure === "routine-in-scope" && observed.failureReference === review.report?.sha256) {
    if (delegated && !review.findings.every(({ path }) => delegated.request.mutablePaths.includes(path))) {
      return state("stop", "CORRECTION_SCOPE_UNVERIFIED");
    }
    return correct();
  }
  if (!exactReview || review.verdict !== "no_findings" || review.nativeVerdict !== "Verdict: No findings" || review.findings?.length !== 0) {
    return state(delegatedResultOnly ? "stop" : "queue", "EXACT_REVIEW_PENDING");
  }
  if (phase === "correction") return state("stop", "CORRECTION_UNVERIFIED");
  return state("accept-result", null, { group: group?.id ?? null, head: candidate.head, commits, eligibleForTaskUpdate: true,
    ...(delegated || candidate.customPlanning ? { gateReference: gates.reference } : {}),
    ...(candidate.customPlanning ? { acceptedTaskIds: goal ? candidate.taskIds : group.taskIds,
      ...(group ? { approvedTaskGates: group.gates } : {}),
      independentZeroWaiver: Boolean(handoff.reviewSnapshot) && review.waivers === undefined } : {}) });
}

export function admissionDecision({ input, policy, implementation, shortFailure, awaitingApproval, shortAuthority,
  delegation, candidateFailure, delegationFailure, invalidHandover, handoff, delegated }) {
  if (input.restrictions?.inspect === true) return { action: "inspect", reason: null };
  if (shortFailure) return shortFailure;
  if (awaitingApproval) return { action: "queue", reason: "EXACT_APPROVAL_PENDING" };
  if (input.shortDecision && !shortAuthority?.grant) return { action: "queue", reason: "LOCAL_AUTHORITY_PENDING" };
  if (!implementation) return { action: "queue", reason: "DEDICATED_WORKSPACE_PENDING" };
  if (input.deliveryPhase === "dispatch" && implementation.dirty && !delegation?.timeoutContinuation)
    return { action: "stop", reason: "WORKSPACE_DIRTY" };
  if (candidateFailure) {
    return /Goal Contract|Approved plan digest|Planning content|Native outcome task/.test(candidateFailure) ?
      { action: "stop", reason: "DIRECTION_DRIFT_CHOICE", clause: /scope/.test(candidateFailure) ? "scope" :
        policy.mode === "goal-first" ? "goal-contract" : "frozen-plan", detail: candidateFailure } :
      { action: "stop", reason: "CANDIDATE_IDENTITY_UNVERIFIED", detail: candidateFailure };
  }
  if (delegationFailure) return { ...delegationFailure, commits: false, remoteWrites: false, tasksComplete: false };
  if (invalidHandover || (input.attempt?.id && !handoff && !(delegated && input.handover) && input.attempt.id !== delegation?.id.attempt)) {
    return { action: "stop", reason: "HANDOVER_UNVERIFIED" };
  }
  return null;
}

export function deliveryObservations({ input, preflightReady, correctionAncestryVerified, delegation, groups, snapshot, handoff }) {
  const active = delegation?.result?.runtime;
  const observations = { ...input.observed, preflightReady, correctionAncestryVerified,
    humanInput: handoff?.active?.state === "waiting" ? "waiting" : input.observed?.humanInput };
  if (delegation) {
    observations.ownership = delegation.phase === "dispatch" ? "runtime-admission" : "exclusive";
    if (active) observations.activeAttempt = {
      group: groups?.find((group) => group.taskIds.includes(delegation.id.task))?.id ?? null,
      implementerSession: active.session,
    };
    if (snapshot) {
      const corrections = delegation.history.filter(({ transition }) => transition === "review-correction");
      const history = observations.correctionHistory;
      observations.delegatedCorrectionHistoryVerified = correctionAncestryVerified && history.length >= corrections.length &&
        (delegation.launch?.transition !== "review-correction" || history.some(({ rejectedSha, successorSha }) =>
          rejectedSha === delegation.grant.head && successorSha === snapshot.head));
    }
  }
  return observations;
}

export function goalContentPaths(change, snapshot, policy) {
  const layout = planningLayout(change);
  const proposal = `${layout.directory}/proposal.md`;
  const task = `${layout.directory}/tasks.md`;
  // Preserve legacy content identity before packet-cap adoption.
  const isDelta = (file) => file.startsWith(`${layout.specs}/`);
  const paths = Object.keys(snapshot.inputs).filter((file) => policy.intentAdr || policy.lowTouch?.maxPackets !== undefined ||
    file === proposal || file === task || isDelta(file)).sort();
  requireThat(paths.includes(proposal) && paths.includes(task) && paths.some(isDelta),
    "Incomplete Goal Contract content inventory");
  return paths;
}

export function goalContentDigest(change, snapshot, policy, contract, paths, tree) {
  const task = `${planningLayout(change).directory}/tasks.md`;
  const files = paths.map((file) => {
    const entry = tree.get(file);
    requireThat(entry?.type === "blob" && ["100644", "100755"].includes(entry.mode), "Invalid Goal Contract content file");
    return { path: file, mode: entry.mode, sha256: file === task ? snapshot.normalizedTasksSha256 : snapshot.inputs[file] };
  });
  return sha256(stableJson({ domain: "openspec-goal-contract-content-v1", change, files, contract,
    policy: { goalFirstOptIn: policy.goalFirstOptIn, delegatedRuntime: policy.delegatedRuntime,
      proposeToFreeze: policy.proposeToFreeze, lowTouch: policy.lowTouch ?? null,
      directReviewer: policy.directReviewer ?? false, proofLevel: policy.proofLevel ?? null, markers: policy.contractMarkers } }));
}

export function fixCoverage(impacted, active, range) {
  requireThat(Array.isArray(impacted) && impacted.length <= 256 && same(impacted, [...new Set(impacted)].sort()) &&
    impacted.every((file) => safePlanningPath(file) && !file.startsWith(active) && !range.files.includes(file)),
  "Invalid impacted postimage inventory");
  return [...range.files, ...impacted].sort();
}

export function verifyFixCandidates(context, targeted, child, original, final) {
  requireThat(context.lowTouch && (targeted ? child.tasksComplete : original.tasksComplete) &&
    final.tasksComplete && original.planDigest === final.planDigest,
    "PR-fix lineage needs an applicable integrated parent and completed native tasks");
}

export function verifyRemediationFiles(range, decision) {
  requireThat(range.files.every((file) => decision.files.includes(file) && !file.startsWith("openspec/changes/") &&
    file !== "openspec/config.yaml") && decision.regressionPaths.every((file) => range.files.includes(file)),
  "Remediation differs from its bounded source and regression scope");
}

export function deliveryPolicyFor(input, context) {
  const { selection, declaredContractPaths, deliveryBoundary, contractDesignations = [],
    phase = "execute", legacy, recovery, orchestrationAvailable, reviewAcceptance } = input;
  return resolveDeliveryPolicy({ phase, context, selection: { ...selection, goalFirst: context.goalFirstOptIn },
    contractPaths: contractChangePaths({ declared: [], changed: context.changedPaths, designations: contractDesignations }),
    declaredContractPaths, deliveryBoundary, legacy, recovery, orchestrationAvailable, reviewAcceptance,
    operatorRecovery: input.operatorRecovery });
}

export function draftGoal(change, relative, proposal, context, policy) {
  requireThat(sha256(proposal) === context.inputs[relative], "Draft proposal changed after inventory");
  const { inputs, taskCount, customPlanning, modes, normalizedTasksSha256 } = context;
  const fields = { contract: readGoalContract(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(proposal)), inputs, taskCount, customPlanning, modes, normalizedTasksSha256 };
  return { ...fields, digest: goalContractIdentity({ change, policyRevision: policy.policyRevision, ...fields }) };
}

export function deliveryGrant(input, delegation, groups) {
  return delegation ? { ...delegation.verifiedGrant,
    eligibleGroups: groups?.filter(({ taskIds }) => taskIds.some((task) => delegation.grant.eligibleTasks.includes(task)))
      .map(({ id }) => id) } : input.grant;
}

export function integratedContractPolicy(rootContractSource, integrated, parent, target, contractInputs) {
  const source = rootContractSource.replace(/^ {0,3}(`{3,}|~{3,}).*\r?\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm, "");
  const contractMarkers = source.split(/\r?\n/).filter((line) => /^<!-- openspec-[^\r\n]* -->$/.test(line));
  const markers = [...source.matchAll(/^<!-- openspec-delivery-mode: ([a-z-]+) -->\r?$/gm)];
  const goalFirstOptIn = markers.length === 1 && markers[0][1] === "goal-first";
  const workers = [...source.matchAll(/^<!-- openspec-worker-runtime: ([^\r\n]*?) -->\r?$/gm)];
  requireThat(!integrated || !workers.length || workers.length === 1 && workers[0][1] === "exclusive",
    "Ambiguous or unsupported exclusive worker runtime selection");
  const delegatedRuntime = integrated && workers.length === 1;
  const proposals = [...source.matchAll(/^<!-- openspec-proposal: ([^\r\n]*?) -->\r?$/gm)];
  const proposeToFinishReady = integrated && proposals.length === 1 && proposals[0][1] === "propose-to-finish-ready";
  const proposeToFreeze = integrated && proposals.length === 1 && ["propose-to-freeze", "propose-to-finish-ready"].includes(proposals[0][1]);
  const lowTouch = integrated ? readLowTouchPolicy(rootContractSource) : null;
  const intentAdr = integrated && intentAdrAdopted(rootContractSource);
  requireThat(!intentAdr || lowTouch, "Intent-Driven ADR custody requires bounded custom planning inventory");
  const directReviewer = Boolean(lowTouch && directReviewAdopted(rootContractSource));
  const proofLevel = integrated ? readReviewProofLevel(rootContractSource, directReviewer) : undefined;
  return { ok: integrated, parent, target, contractInputs, contractMarkers, ...(intentAdr ? { intentAdr } : {}), ...(lowTouch ? { lowTouch } : {}), ...(proofLevel ? { proofLevel } : {}),
    ...(directReviewer ? { directReviewer } : {}), goalFirstOptIn: integrated && goalFirstOptIn, delegatedRuntime, proposeToFreeze,
    ...(proposeToFinishReady ? { proposeToFinishReady: true } : {}) };
}

export function verifyDelegatedAssignment(assignment, input, identity, context, shortAuthority) {
  const id = assignment.request.identity;
  requireThat(id.change === identity.change && id.workspace === identity.workspace && id.plan === identity.plan &&
    id.planDigest === identity.planDigest && same(id.inputs, context.inputs), "Worker request differs from the active plan or checkout");
  if (shortAuthority) {
    const link = input.runtimeAuthority;
    requireThat(same(assignment.approval, link.approval) && same(assignment.grant, link.grant) &&
      (!input.approval || input.approval.reference === assignment.approval.path) &&
      (!input.grant || input.grant.reference === assignment.grant.path),
    "Runtime authority link differs from the pinned assignment approval or grant");
  } else {
    requireThat(assignment.approval.path === input.approval?.reference && assignment.grant.path === input.grant?.reference,
      "Worker request differs from the active authority");
  }
  return id;
}

export function delegatedRestrictions(input, request, grant, policy, implementation, goal) {
  requireThat(grant.mode === policy.mode && grant.policyRevision === policy.policyRevision &&
    grant.branch === `refs/heads/${implementation.branch}` &&
    (policy.mode !== "goal-first" || goal && request.mutablePaths.every((file) => withinScope(file, goal.contract.scope))),
  "Runtime grant differs from integrated policy, branch, stop or scope");
  const noCommits = input.restrictions?.noCommits === true || request.restrictions.includes("no commits");
  const groupRestrictions = request.restrictions.filter((item) => item.startsWith("group:"));
  requireThat(groupRestrictions.length <= 1 && (!groupRestrictions.length ||
    groupRestrictions[0] === `group:${input.restrictions?.group}`), "Retained delegated group restriction differs");
  return { noCommits };
}

export function delegatedAuthority(identity, assignment, approval, grant) {
  const verifiedApproval = { ...identity, schemaVersion: 1, verified: true, approved: approval.approved,
    kind: approval.kind, mode: approval.mode, policyRevision: approval.policyRevision, reference: assignment.approval.path };
  const verifiedGrant = { ...identity, schemaVersion: 1, verified: true, kind: grant.kind, mode: grant.mode,
    policyRevision: grant.policyRevision, reference: assignment.grant.path, approvalReference: assignment.approval.path,
    localOnly: grant.localOnly, stop: grant.stop, commits: grant.commits === true,
    budgets: { minutes: grant.limits.totalMs / 60000, corrections: grant.limits.corrections },
    budget: { limit: Math.ceil(grant.limits.totalMs / 60000), unit: "minutes" } };
  return { verifiedApproval, verifiedGrant };
}

export function prFixDeclaration(declaration, schemaVersion) {
  requireThat(hasExactFields(declaration, ["schemaVersion", "change", "plan", "planDigest", "sourceSha256", "pullRequest",
    "range", "findings", "impacted", "postimages"]) && declaration.schemaVersion === schemaVersion, "Invalid PR-fix declaration");
  return declaration;
}

export function matchesRemediationHold(held, identity, hostConfigurationSha256, basename) {
  return held.mode === "auto-approved" && held.change === identity.change &&
    held.phase === "finish" && held.purpose === "candidate" && held.target === identity.candidate &&
    [held.requestSha256, held.exportSha256, held.configurationSha256, held.scopeSha256].every(digest) &&
    held.configurationSha256 === hostConfigurationSha256 &&
    Number.isSafeInteger(held.invocations) && held.invocations > 0 &&
    typeof held.reservedAt === "string" && Number.isFinite(Date.parse(held.reservedAt)) &&
    text(held.attempt) &&
    basename === sha256(stableJson([held.change, held.attempt]) + "\n") + ".json";
}
