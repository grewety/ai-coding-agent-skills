import path from "node:path";
import { withinScope } from "./delivery-control.mjs";
import { separate, sha256, stableJson } from "./evidence-retention.mjs";
import { finishTimestamp as time, prUrl } from "./external-verification.mjs";
import { reviewProofMatches } from "./low-touch-policy.mjs";
import { need, observed, same, text } from "./operator-records.mjs";

const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const maxWait = 60 * 60 * 1000;

export function taskCompletionMatches(actual, { reviewedParent, acceptanceChild, taskIds }) {
  return same(actual, { reviewedParent, acceptanceChild, taskIds });
}

export function verifyCheckpointIdentity(input, checkpoint, archiveReplay) {
  const { records, identity } = checkpoint;
  const { repo, repository, change, candidate, workspace, target, branch, issue, plan, targetRevision, policyRevision, planDigest } = identity;
  const issuePrefix = "https://github.com/" + repository + "/issues/";
  need(checkpoint.schemaVersion === 1 && checkpoint.kind === "protected-finish-checkpoint" && observed(checkpoint) &&
    input.finishCheckpoint.file.startsWith(records + path.sep) &&
    (archiveReplay || input.repo === repo) && input.change === change && input.head === candidate &&
    /^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repository) && !repository.split("/").some((part) => part === "." || part === "..") &&
    text(target) && text(branch) && sha(candidate) && sha(plan) &&
    sha(targetRevision) && sha(policyRevision) && digest(planDigest) &&
    (issue === null || (typeof issue === "string" && issue.startsWith(issuePrefix) && /^[1-9][0-9]*$/.test(issue.slice(issuePrefix.length)))),
  "Finish checkpoint identity or location mismatch");
}

export function verifyCheckpointGrant(checkpoint, grant, now) {
  const { identity } = checkpoint;
  const { repository } = identity;
  const started = time(grant.startedAt);
  const deadline = time(checkpoint.deadline);
  const observation = time(checkpoint.observedAt);
  need(grant.schemaVersion === 1 && grant.kind === "protected-finish" && observed(grant) && same(grant.identity, identity) &&
    typeof grant.keepWorktree === "boolean" && typeof checkpoint.keepWorktree === "boolean" &&
    (!grant.keepWorktree || checkpoint.keepWorktree) &&
    started <= observation && observation <= now && deadline > started && deadline - started <= maxWait &&
    checkpoint.deadline === grant.deadline && (grant.uiDeclaration === null || typeof grant.uiDeclaration === "object") &&
    checkpoint.prs && ["implementation", "closure"].every((key) =>
      checkpoint.prs[key] === null || prUrl(repository, checkpoint.prs[key])) &&
    (!checkpoint.prs.closure || checkpoint.prs.implementation && sha(checkpoint.closureHead)),
  "Finish grant, retained restrictions or finite deadline mismatch");
  return { started, observation };
}

export function verifyReviewBinding(replay, { policy, identity, readback, head, base, gate, host,
  finishReference, requiredAcceptance, waived }) {
  const proof = replay.reviewProof;
  const { result: reviewed, request, reviewSnapshot: snapshot, reviewPolicyBinding: binding } = replay;
  need(reviewProofMatches(policy, replay) && replay.phase === "complete" && (waived ? proof?.zeroWaiver === false : proof?.zeroWaiver === true) &&
    same(proof, readback.reviewProof) && digest(proof.statusSha256) &&
    proof.reviewedHead === head && proof.reviewedPlan === identity.plan && proof.reviewedPlanDigest === policy.planDigest &&
    proof.session === readback.session && proof.reference === readback.reference &&
    reviewed.identity.candidate === head && reviewed.identity.change === identity.change &&
    [identity.repo, identity.workspace].every((root) => separate(root, reviewed.identity.workspace)) &&
    same(reviewed.identity.inputs, policy.inputs) && reviewed.runtime.readOnly === true &&
    snapshot?.target === head && snapshot.base === base && snapshot.plan === identity.plan &&
    snapshot.planDigest === policy.planDigest && !snapshot.prFix &&
    binding?.parent === identity.policyRevision && binding.target === identity.targetRevision &&
    (finishReference === undefined || binding.finishReference === finishReference) &&
    replay.reviewConfigurationSha256 === host && digest(host) &&
    request.acceptance.includes(`gate-run:${gate.reference}`) &&
    (requiredAcceptance === undefined || request.acceptance.includes(requiredAcceptance)) &&
    (finishReference !== undefined || identity.mode !== "goal-first" ||
      request.acceptance.includes(`goal-contract:${identity.planDigest}`)),
  "Finish review lacks matching proof, zero-waiver evidence or exact retained identity");
  return proof;
}

export function verifyCompletionReview(parent, parentGate, proof, policy, identity, anchor) {
  const { policyRevision, targetRevision, plan, planDigest, change, mode } = identity;
  const { taskCompletion: completion, hostConfigurationSha256, implementationReview } = anchor;
  const reviewed = parent.result;
  need((!policy.directReviewer || reviewProofMatches(policy, { transport: parent.reviewTransport, coverage: parent.reviewCoverage,
    proofLevel: parent.proofLevel, proofComplete: parent.proofComplete })) &&
    parentGate.passed && parentGate.reference === completion.reviewedGateReference &&
    parent.reviewPolicyBinding?.parent === policyRevision && parent.reviewPolicyBinding.target === targetRevision &&
    parent.reviewSnapshot?.base === plan && parent.reviewSnapshot.plan === plan &&
    parent.reviewSnapshot.planDigest === policy.planDigest && same(parent.request.identity.inputs, policy.inputs) &&
    parent.reviewConfigurationSha256 === hostConfigurationSha256 &&
    reviewed.identity.candidate === proof.reviewedParent && reviewed.identity.change === change &&
    completion.acceptedTaskIds.includes(reviewed.identity.task) && reviewed.runtime.readOnly === true &&
    reviewed.runtime.session === implementationReview.session && reviewed.report.sha256 === implementationReview.reference &&
    reviewed.status === "completed" && reviewed.verdict === "no_findings" && reviewed.nativeVerdict === "Verdict: No findings" &&
    reviewed.findings.length === 0 && reviewed.coverageLimitations.length === 0 &&
    parent.request.acceptance.includes(`gate-run:${parentGate.reference}`) &&
    (mode !== "goal-first" || parent.request.acceptance.includes(`goal-contract:${planDigest}`)),
  "Reviewed parent, original gates or zero-waiver result differ");
}

export function verifyPublicationReadiness(readiness, { identity, keepWorktree }, policy, anchor, implementationGate, reviewProof) {
  const { change, candidate } = identity;
  const { implementationReview, taskCompletion: completion } = anchor;
  need(readiness?.ready === true && readiness.head === candidate && readiness.change === change &&
    ["plan", "planDigest", "mode", "policyRevision", "workspace", "branch", "targetRevision"].every((key) => readiness[key] === identity[key]) &&
    (!readiness.gateReference || readiness.gateReference === implementationGate.reference) &&
    (!readiness.reviewReference || readiness.reviewReference === implementationReview.reference) &&
    (!policy.proofLevel || same(readiness.reviewProof, reviewProof)) &&
    (!readiness.keepWorktree || keepWorktree) &&
    (completion ? readiness.reviewedGateReference === completion.reviewedGateReference &&
      (readiness.gateInheritance ?? null) === (completion.gateInheritance ?? null) &&
      (completion.gateInheritance !== "checkbox-child" || same(readiness.reviewedGateCommands, completion.reviewedGateCommands)) &&
      readiness.taskCompletion && taskCompletionMatches(readiness.taskCompletion, completion) : !readiness.taskCompletion),
    "Exact candidate finish readiness is required before publication");
}

export function verifyFinishIssue(proposal, identity) {
  const metadata = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(proposal)?.[1];
  const issueFields = [...(metadata ?? "").matchAll(/^github_issue:[ \t]*(\S+)[ \t]*\r?$/gm)];
  if (issueFields.length) {
    need(issueFields.length === 1 && (issueFields[0][1] === "null" ? null : issueFields[0][1]) === identity.issue,
      "The finish issue differs from the frozen proposal");
  }
}

export function verifyHandoverRequest(input, { context, delegation }) {
  const delegated = Boolean(delegation);
  if (context.lowTouch && input.deliveryPhase !== "correction") {
    need(input.handover.kind === "review-candidate" && digest(input.handover.expectFileSha256),
      "Adopted result review requires an independently sealed contained review");
  }
  if (delegated) need(input.handover.kind === "review-candidate" && digest(input.handover.expectFileSha256) &&
    input.handover.verifier === path.join(delegation.scripts, "review-candidate.mjs") &&
    input.handover.verifierSha256 === delegation.reviewVerifierSha256 && input.handover.reviewSessionBinding,
  "Delegated delivery requires its pinned contained reviewer");
}

export function verifyHandoverIdentity(input, handoff, { context, policy, identity, snapshot, current, delegation }) {
  const delegated = Boolean(delegation);
  const id = handoff.request.identity;
  need(id.change === identity.change && id.plan === identity.plan &&
    id.planDigest === (handoff.reviewSnapshot && policy.mode === "goal-first" ? context.planDigest : identity.planDigest) &&
    id.attempt === input.attempt?.id &&
    handoff.request.authority.approvalReference === input.approval?.reference &&
    handoff.request.authority.executionReference === input.grant?.reference,
  "Handover is outside the retained active candidate or authority");
  if (handoff.reviewSnapshot) {
    const review = handoff.reviewSnapshot;
    need((input.deliveryPhase === "result" || delegated && input.deliveryPhase === "correction") &&
      (policy.mode === "task-guided" || delegated || context.lowTouch) && snapshot &&
      id.candidate === snapshot.head && review.target === snapshot.head && review.base === context.plan &&
      review.plan === context.plan && review.planDigest === context.planDigest &&
      stableJson(id.inputs) === stableJson(context.inputs) &&
      separate(id.workspace, identity.workspace) && separate(id.workspace, input.repo),
    "Contained review does not cover the full approved candidate from an isolated checkout");
    if (context.directReviewer) need(reviewProofMatches(context, handoff),
      "Candidate review does not establish the integrated Direct-CLI proof level");
    if (context.lowTouch) {
      need(handoff.reviewPolicyBinding?.parent === context.parent && handoff.reviewPolicyBinding.target === context.target &&
        handoff.reviewConfigurationSha256 === input.hostConfiguration?.sha256,
      "Contained review differs from the integrated or host-owned binding");
    }
  } else {
    need(id.workspace === identity.workspace &&
      (id.role === "reviewer" ? snapshot && id.candidate === snapshot.head && stableJson(id.inputs) === stableJson(current.inputs) :
        id.role === "implementer" && id.candidate === null && stableJson(id.inputs) === stableJson(context.inputs)),
    "Portable handover does not match the active checkout or inputs");
  }
}

export function verifyHarnessAttachment(input, handoff, harness) {
  const review = handoff.reviewSnapshot;
  need(harness ? digest(input.handover.expectFileSha256) &&
    sha256(stableJson(input.harness)) === handoff.reviewHarnessReferenceSha256 &&
    handoff.reviewAttachments[review.harness] === harness.sha256 :
    !review.harness && handoff.reviewHarnessReferenceSha256 === undefined,
    "Contained review omitted the exact host candidate harness result");
}

export function verifyReviewLocations(input, handoff, { identity, delegation }) {
  const id = handoff.request.identity;
  need([input.handover.request, input.handover.expect, input.handover.exportDirectory, input.handover.output]
    .every((location) => [input.repo, identity.workspace, id.workspace, delegation?.directory,
      ...(delegation?.request.evidenceRoots ?? [])].filter(Boolean).every((root) => separate(root, location))),
  "Reviewer evidence overlaps mutable or protected assignment state");
}

export function delegatedAuthority(input, delegation, shortAuthority, goal, groups) {
  const held = shortAuthority.grant;
  const runtime = delegation.verifiedGrant;
  const { group, noCommits } = input.restrictions;
  const scopeMatches = goal ? delegation.request.scope.every((file) => withinScope(file, goal.contract.scope)) :
    delegation.grant.eligibleTasks.every((task) => groups?.some(({ id, taskIds, authority }) =>
      authority === "local" && held.eligibleGroups.includes(id) && (group === null || group === id) && taskIds.includes(task)));
  const minutes = Math.min(held.budgets.minutes, held.budget?.limit ?? Infinity);
  need(scopeMatches && runtime.budgets.minutes <= minutes && runtime.budgets.corrections <= held.budgets.corrections &&
    delegation.request.budget.unit === "minutes" && delegation.request.budget.limit <= minutes &&
    runtime.stop === held.stop && (!runtime.commits || held.commits && !noCommits),
  "Delegated runtime grant expands the short-approved local grant");
  return { ...input, approval: delegation.verifiedApproval, grant: delegation.verifiedGrant };
}

export function workerStop(delegation) {
  if (!delegation.result) {
    const reasons = { "operator-input": "HUMAN_INPUT_PENDING", running: "ORIGINAL_ATTEMPT_ACTIVE",
      settling: "ORIGINAL_SETTLEMENT_PENDING", "recovery-pending": "ORIGINAL_RECOVERY_PENDING" };
    return { action: "stop", reason: reasons[delegation.phase] ?? "OWNERSHIP_UNVERIFIED" };
  }
  if (delegation.result.status === "completed") return null;
  return { action: "stop",
    reason: delegation.reason === "native-turn-cap" ? "NATIVE_TURN_CAP" :
      delegation.timeoutProgress ? "SUPERVISOR_TIMEOUT" : "DELEGATED_WORKER_STOPPED", detail: delegation.reason,
    ...(delegation.timeoutProgress ?
      { progressSha256: sha256(stableJson(delegation.timeoutProgress) + "\n") } : {}) };
}

export function verifyFinishLineage(input, bundle) {
  const completion = input.taskCompletion;
  if (bundle) need(same(bundle.ancestorReview, input.handover) && same(bundle.ancestorGate, input.gateRun),
    "PR-fix lineage must replay the original accepted review and gate evidence");
  if (completion) {
    need(typeof completion.reviewedParent === "string" &&
      completion.childGate && completion.reviewedParent !== input.head && input.handover?.kind === "review-candidate" &&
      input.handover.waivers === undefined && digest(input.handover.expectFileSha256),
      "A task-completion request requires an independently sealed parent review and exact child gate");
  }
}

export function gateArgv(run) {
  return run.kind === "exact-gate-bundle" ? run.gates.map(({ argv }) => argv) :
    run.commands.slice(run.bootstrapCount).map(({ argv }) => argv);
}

export function checkpointPending(decision) {
  return ["ORIGINAL_ATTEMPT_ACTIVE", "ORIGINAL_SETTLEMENT_PENDING", "ORIGINAL_RECOVERY_PENDING",
    "HUMAN_INPUT_PENDING", "OWNERSHIP_UNVERIFIED", "HANDOVER_UNVERIFIED", "DELEGATED_RUNTIME_UNVERIFIED",
    "SHORT_AUTHORITY_UNVERIFIED", "CANDIDATE_IDENTITY_UNVERIFIED", "DIRECTION_DRIFT_CHOICE"].includes(decision.reason);
}
