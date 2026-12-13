import path from "node:path";
import { checkPrFixReview } from "./delivery-policy.mjs";
import { separate, sha256, stableJson } from "./evidence-retention.mjs";
import { reviewAuthority, reviewPacketCount, reviewProofMatches, reviewTokenReservation } from "./low-touch-policy.mjs";

export { verifyTaskEdits, parseGuardTree, parseClosureTree } from "./adr-guard.mjs";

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


export const need = (condition, message) => { if (!condition) throw new Error(message); };
export const text = (value) => typeof value === "string" && value.trim().length > 0;
export const same = (a, b) => stableJson(a) === stableJson(b);
export const observed = (value) => value?.verified === true && text(value.reference);

export const withinScope = (file, scope) => scope.some((root) => file === root || file.startsWith(`${root}/`));

export const finishTimestamp = (value) => {
  const when = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(when) && new Date(when).toISOString() === value ? when : NaN;
};
const time = finishTimestamp;

export function prUrl(repository, url) {
  const prefix = "https://github.com/" + repository + "/pull/";
  return typeof url === "string" && url.startsWith(prefix) && /^[1-9][0-9]*$/.test(url.slice(prefix.length));
}

export function verifyEvidenceIdentity(value, o) {
  need(o.allowIssueAbsent === true && o.issue === null ||
    /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/issues\/[1-9][0-9]*$/.test(o.issue ?? ""), "Expected a canonical GitHub issue URL");
  need(value.change === o.change && value.issueUrl === o.issue, "Evidence change/issue identity mismatch");
}
function gates(value, ref) {
  need(Array.isArray(value) && value.length > 0, "Missing executed gate evidence");
  for (const gate of value) need(gate && text(gate.command) && gate.commit === ref && gate.exitCode === 0 && text(gate.evidence), "Failed, missing or wrong-revision gate evidence");
}
export function verifyEvidenceReview(value, snapshot, o) {
  need(value && typeof value === "object", "Missing review evidence");
  need(value.schemaVersion === 1, "Unsupported review schema");
  verifyEvidenceIdentity(value, o);
  need(value.head === snapshot.head && value.planDigest === snapshot.planDigest, "Review names a stale candidate or plan");
  need(value.verdict === "pass" && Array.isArray(value.findings) && value.findings.length === 0, "Unresolved review findings");
  need(text(value.reviewer) && text(value.reference), "Missing independent review references");
  if (!o.directGates) gates(value.gates, snapshot.head);
}

export function verifyReceiptReview(value, snapshot, o, replay, fix, waived) {
  const { taskCompletion: completion, review: sealedReview, directEditCustody: direct, integrationReference: pullRequest } = value;
  const { integrationReference } = o;
  const reviewedHead = replay?.rebase?.reviewedHead ?? completion?.reviewedParent ?? fix?.reviewedAncestor ?? snapshot.head;
  let reviewRecord = sealedReview;
  if (waived) {
    need(replay?.waivedFindings && reviewRecord?.verdict === "findings" &&
      stableJson(reviewRecord.findings) === stableJson(replay.waivedFindings), "Waived receipt differs from sealed findings");
    reviewRecord = { ...reviewRecord, verdict: "pass", findings: [] };
  }
  verifyEvidenceReview(reviewRecord, { ...snapshot, head: reviewedHead, planDigest: replay?.rebase?.originalPlanDigest ?? snapshot.planDigest }, { ...o, directGates: Boolean(direct) });
  const { reviewProof, closureReviewProof, completion: anchoredCompletion } = replay ?? {};
  if (replay) {
    need(Boolean(completion) === Boolean(anchoredCompletion) &&
      (!completion || completion.reviewedParent === anchoredCompletion.reviewedParent &&
        completion.acceptanceChild === anchoredCompletion.acceptanceChild && stableJson(completion.taskIds) === stableJson(anchoredCompletion.taskIds)) &&
      stableJson(reviewProof) === stableJson(value.reviewProof) && reviewProof.reviewedHead === reviewedHead &&
      sealedReview.reference === reviewProof.reference && sealedReview.reviewer === reviewProof.session,
    "Receipt review proof differs from the independently sealed review");
  } else need(value.reviewProof === undefined, "Unexpected review proof for an earlier parent");
  const { issue } = o;
  const prPrefix = issue === null ? null : issue.split("/issues/")[0] + "/pull/";
  need((integrationReference === undefined || pullRequest === integrationReference) &&
    (prPrefix === null ? text(integrationReference) : typeof pullRequest === "string" &&
      pullRequest.startsWith(prPrefix) && /^[1-9][0-9]*$/.test(pullRequest.slice(prPrefix.length))),
  "Missing canonical integration PR reference");
  return { reviewProof, closureReviewProof };
}

export function verifyReceiptGates(value, snapshot, verified, replay, gateAuthority) {
  const { directEditCustody: direct, review: sealedReview } = value;
  if (!direct) gates(value.gates, verified);
  const { hermes } = value;
  if (replay?.hermes) need(hermes?.command === "npm run test:security" &&
    hermes.commit === verified && hermes.exitCode === 1 && hermes.baselineDisposition?.baselineSha === snapshot.base &&
    stableJson(hermes.baselineDisposition) === stableJson(replay.hermes), "Receipt Hermes disposition differs from independently verified gates");
  else if (direct) need(hermes === undefined, "Unexpected Hermes baseline disposition");
  if (gateAuthority) {
    const { gates: approved } = gateAuthority;
    for (const rows of [sealedReview.gates, value.gates]) {
      need(stableJson(rows.map(({ argv }) => argv)) === stableJson(approved) &&
        rows.every(({ command }, index) => command === approved[index].join(" ")), "Receipt gate commands differ from approved acceptance");
    }
  }
}

export function verifyReceiptCustody(value, o, waived) {
  const { schemaVersion, directEditCustody: direct, taskCompletion: completion, prFixLineage: lineage } = value;
  const { finishCheckpoint, finishRemote, directEditCustody, prFixLineage } = o;
  need(schemaVersion === 1 || direct && value.bootstrapDisposition === undefined, "Receipt schema requires direct-edit custody");
  need(!waived || direct && !completion && !lineage, "Waived receipt requires exact-head custody");
  need(!(direct && (finishCheckpoint || finishRemote)) &&
    Boolean(direct) === Boolean(directEditCustody) && (!o.directClosure || direct), "Direct-edit custody conflicts or is missing");
  need((direct || !(completion && lineage)) && Boolean(lineage) === Boolean(prFixLineage), "Receipt PR-fix custody is missing or conflicts with task completion");
}

export const reviewPins = (review) => digest(review.expectFileSha256) && digest(review.requestFileSha256) && review.waivers === undefined;
export const reviewOutside = (review, repo, workspace) => [repo, workspace].every((root) => separate(root, review.result.identity.workspace));

export function verifyPrFixReviews({ input, bundle, parent, delta, options, range, final, original,
  context, originalGate, finalGate, completion, impacted }) {
  const { repo, mode, plan } = input;
  const { workspace, acceptanceChild } = bundle;
  const targeted = bundle.schemaVersion === 2;
  if (options.remediation) need(Array.isArray(options.requiredAcceptance) && options.requiredAcceptance.length > 0 &&
    options.requiredAcceptance.every((item) => delta.request.acceptance.includes(item)),
  "PR remediation delta review lacks required regression or safeguard coverage");
  const host = options.hostConfigurationSha256 ?? parent.reviewConfigurationSha256;
  need(digest(host) && !parent.reviewSnapshot.prFix &&
    [parent, delta].every((review) => reviewOutside(review, repo, workspace)) &&
    range.files.every((file) => withinScope(file, parent.request.scope) && (!targeted || withinScope(file, delta.request.scope))) &&
    ["approvalReference", "executionReference", "authorSession", "orchestrator", "writer"]
      .every((key) => parent.request.authority[key] === delta.request.authority[key]) &&
    ["group", "task", "action"].every((key) => parent.result.identity[key] === delta.result.identity[key]) &&
    (mode !== "goal-first" || [parent, delta].every((review) =>
      review.request.acceptance.includes(`goal-contract:${final.planDigest}`))),
  "PR-fix scope, review isolation or retained authority differs");
  const reviewed = checkPrFixReview(parent, original, context, originalGate, plan, host, "ancestor");
  const reReview = checkPrFixReview(delta, final, context, finalGate, acceptanceChild ?? original.head, host, "delta");
  const special = delta.reviewSnapshot.prFix;
  need(special && same(special.impacted, impacted) &&
    delta.reviewAttachments[special.declaration] === bundle.declaration.sha256 &&
    delta.reviewAttachments[special.source] === bundle.source.sha256 &&
    reviewed.session !== reReview.session && reviewed.session !== delta.result.identity.implementerSession &&
    reReview.session !== parent.result.identity.implementerSession,
  "Independent exact-delta scope and impacted postimage determination is missing");
  if (targeted) {
    need(same(special.acceptance, completion) && same(delta.sessions, [reReview.session]) &&
      Array.isArray(parent.sessions) && parent.sessions.includes(reviewed.session) &&
      !parent.sessions.includes(reReview.session) && reviewed.reference !== reReview.reference &&
      completion.taskIds.includes(parent.result.identity.task),
    "Targeted PR-fix lacks one fresh packet or matching accepted task authority");
  } else need(special.acceptance === undefined, "Historical PR-fix cannot contain a checkbox child");
  return { reviewed, reReview };
}

export function verifyRemediationGrant(reservation, checkpoint, grant, anchor, remote, finishGrant) {
  const { grantReference, identity, decision, hostConfigurationSha256 } = reservation;
  need(grant.schemaVersion === 1 && grant.kind === "protected-finish" && observed(grant) && grant.reference === grantReference &&
    same(grant.identity, identity) && checkpoint.deadline === grant.deadline &&
    checkpoint.prs?.implementation === decision.pullRequest && observed(anchor) && anchor.kind === "finish-readiness-readback" &&
    anchor.ready === true && same(anchor.identity, identity) && anchor.grantReference === grant.reference && observed(remote) &&
    same(remote.identity, identity) && remote.grantReference === grant.reference &&
    anchor.hostConfigurationSha256 === hostConfigurationSha256, "Original remediation grant or readback differs");
  if (finishGrant) need(same({ ...finishGrant, identity: { ...finishGrant.identity, candidate: identity.candidate } }, grant),
    "Successor finish grant expands or differs from the original grant");
}

export function verifyHoldAccounting(held, spend, lowTouch) {
  const budget = lowTouch.budget && reviewAuthority(lowTouch, { phase: "finish", budget: held.budget }).budget;
  const upperTokens = budget && reviewTokenReservation(budget, held.invocations, reviewPacketCount(held));
  return budget ? held.schemaVersion === 2 && same(budget, held.budget) &&
    (budget.mode === "unlimited" ? !Object.hasOwn(held, "upperTokens") :
      upperTokens === held.upperTokens &&
      held.upperTokens === spend.upperTokens && spend.heldTokens === held.upperTokens) :
    held.schemaVersion === 1 && held.upperUsdMicros === spend.upperUsdMicros && spend.heldUsdMicros === held.upperUsdMicros;
}

export function verifyClosurePaths({ change, verified, head, archive, receiptPath, receiptSha256 }) {
  need(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(verified) && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head) &&
    /^[a-z0-9][a-z0-9-]*$/.test(change) && /^[a-f0-9]{64}$/.test(receiptSha256), "Invalid closure identity");
  const active = `openspec/changes/${change}/`;
  const prefix = 'openspec/changes/archive/';
  const date = archive?.slice(prefix.length, prefix.length + 10);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  need(archive === `${prefix}${date}-${change}` && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === date &&
    receiptPath?.startsWith(`${archive}/evidence/`) && /^evidence\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.json$/.test(receiptPath.slice(archive.length + 1)),
  "Invalid archive or receipt path");
  return active;
}

export function verifyLocalReview(input, replay, frozen, goal) {
  const { repo, plan, change, base } = input;
  const proof = replay.reviewProof, parent = proof?.reviewedHead;
  need(replay.phase === 'complete' && replay.deliveryAccepted === false && proof?.zeroWaiver === true &&
    proof.reviewedPlan === plan && proof.reviewedPlanDigest === frozen.digest &&
    replay.result?.identity?.change === change && replay.reviewSnapshot?.target === parent &&
    replay.reviewSnapshot?.base === plan && replay.reviewSnapshot?.plan === plan && replay.reviewSnapshot?.planDigest === frozen.digest &&
    stableJson(replay.result.identity.inputs) === stableJson(frozen.inputs) &&
    replay.reviewPolicyBinding?.parent === base && replay.reviewPolicyBinding?.target === input.target &&
    /^[a-f0-9]{64}$/.test(input.hostConfigurationSha256 ?? '') && replay.reviewConfigurationSha256 === input.hostConfigurationSha256 &&
    replay.result?.runtime?.readOnly === true && replay.result.runtime.session !== replay.request?.authority?.authorSession &&
    replay.result.runtime.session !== replay.request?.authority?.orchestrator &&
    replay.result?.findings?.length === 0 && replay.result?.coverageLimitations?.length === 0 &&
    replay.request?.acceptance?.includes(`goal-contract:${goal.digest}`) &&
    [repo, input.workspace].every((root) => root && separate(root, replay.result.identity.workspace)),
  'Direct-edit review identity or zero-waiver proof differs');
  return { proof, parent };
}

export function verifyDirectCustody(custody, request, issue) {
  need(custody.schemaVersion === 1 && custody.kind === "direct-edit-custody" && custody.records && custody.identity &&
    custody.authority && custody.implementationGate && custody.integratedGate && custody.implementationReview &&
    custody.handover && custody.mergeReadbacks && digest(custody.hostConfigurationSha256), "Incomplete direct-edit custody");
  const identity = custody.identity;
  const { repo, head, plan, mode, change, base, target } = request;
  need(identity.repo === repo && identity.change === change && identity.plan === plan &&
    identity.planDigest === request["expect-plan"] && identity.mode === mode && identity.candidate === head &&
    identity.policyRevision === base && identity.targetRevision === target && identity.issue === issue &&
    path.isAbsolute(identity.workspace) && separate(identity.repo, identity.workspace), "Direct-edit identity differs");
  return identity;
}

export function verifyDirectAuthority(authority, custody, integrated, verified, pullRequest, records) {
  const { identity, handover, hostConfigurationSha256 } = custody;
  need(authority.schemaVersion === 1 && authority.kind === "direct-edit-authority" && authority.authorized === true &&
    text(authority.reference) && text(authority.orchestrator) && same(authority.identity, identity) && authority.integrated === integrated &&
    authority.verified === verified && authority.pullRequest === pullRequest &&
    authority.hostConfigurationSha256 === hostConfigurationSha256 &&
    digest(authority.verifierSha256) && authority.verifierSha256 === handover.verifierSha256 &&
    [identity.repo, identity.workspace, records].every((root) => separate(root, handover.verifier)) &&
    Array.isArray(authority.closureGates) && authority.closureGates.some((argv) => same(argv, ["npm", "test"])),
  "Direct-edit authority or exact integration identity differs");
}

export function verifySealAuthority(value, request, workspace) {
  const { repo, change, plan, head, base } = request;
  need(value.schemaVersion === 1 && value.kind === 'direct-edit-authority' && value.authorized === true &&
    value.identity?.repo === repo && value.identity.workspace === workspace && value.identity.change === change &&
    value.identity.plan === plan && value.identity.planDigest === request['expect-plan'] &&
    value.identity.candidate === head && value.identity.policyRevision === base && value.identity.targetRevision === request.target &&
    typeof value.reference === 'string' && value.reference.trim() && typeof value.orchestrator === 'string' && value.orchestrator.trim() &&
    /^[a-f0-9]{64}$/.test(value.hostConfigurationSha256 ?? '') && /^[a-f0-9]{64}$/.test(value.verifierSha256 ?? '') &&
    Array.isArray(value.closureGates) && value.closureGates.length > 0,
  'Retained direct-edit authority differs from request');
}

export function verifyDirectRows(record, reviewGates, integratedGates) {
  for (const [actual, rows] of [[record.review?.gates, reviewGates], [record.gates, integratedGates]]) {
    need(Array.isArray(actual) && actual.length === rows.length && actual.every((item, i) =>
      item?.command === rows[i].command && item.commit === rows[i].commit && item.exitCode === rows[i].exitCode &&
      typeof item.evidence === 'string' && item.evidence.trim() &&
      (item.argv === undefined || stableJson(item.argv) === stableJson(rows[i].argv))), 'Direct-edit receipt gates differ from retained captures');
  }
}

// Foreign maintainers control integration. All remote observations and trusted
// pins are supplied independently by the writer, never fetched by this module.
import { parseStrictJson } from "./agent-configuration.mjs";
import { git, verifyCommit } from "./git-environment.mjs";
import { safePlanningPath } from "./planning-inventory.mjs";
import { ancestor, changedFiles } from "./change-guard.mjs";
import { verifyGateBundle, readBounded, scopedPath } from "./evidence-retention.mjs";

const foreign = "external-upstream";
const limit = 1024 * 1024;
const keys = (value, names) => need(value && typeof value === "object" && !Array.isArray(value) &&
  same(Object.keys(value).sort(), names.split(" ").sort()), "Invalid foreign evidence fields");
const slug = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/(?!\.{1,2}$)[A-Za-z0-9_.-]{1,100}$/;
const repository = value => typeof value === "string" && slug.test(value);
const ref = bytes => ({ sha256: sha256(bytes), bytes: bytes.length });

export function foreignMode(input) {
  const { integrationMode = "operator" } = input;
  need(!Object.hasOwn(input, "integration-mode"), "Unexpected integration mode alias");
  need(integrationMode === "operator" || integrationMode === foreign, "Unknown integration mode");
  if (integrationMode === foreign) {
    need(input.openspecStore, "Foreign integration mode requires an external store");
    need(!["directEdit", "directEditCustody", "directClosure", "finishCheckpoint", "prFixLineage",
      "allowIssueAbsent", "taskCompletion", "waivedFindings"].some(k => input[k] !== undefined),
    "Mixed foreign and operator custody");
    return true;
  }
  need(!["upstreamPrUrl", "integrationStrategy", "submission", "mergeEvidence", "originalCodeParentSha",
    "contributionAuthority"].some(k => input[k] !== undefined), "Foreign evidence requires explicit integration mode");
  return false;
}

export function proposalIssue(source, change) {
  const lines = source.split(/\r?\n/);
  const end = lines.indexOf("---", 1);
  need(lines[0] === "---" && end > 0, "Missing foreign proposal identity");
  const metadata = Object.create(null);
  for (const line of lines.slice(1, end)) {
    const row = /^([a-z_]+): +([^\s]+)$/.exec(line);
    need(row && !Object.hasOwn(metadata, row[1]), "Invalid foreign proposal metadata");
    metadata[row[1]] = row[2];
  }
  keys(metadata, "metadata_version change artifact github_issue");
  need(metadata.change === change && metadata.metadata_version === "1" && metadata.artifact === "proposal",
    "Wrong foreign proposal identity");
  const value = metadata.github_issue;
  if (value === "null") return null;
  const match = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/[1-9][0-9]*$/.exec(value);
  need(match && repository(match[1]), "Invalid documentation issue");
  return value;
}

export function foreignPlan(o, proposal, originalCodeParentSha, externalDigest) {
  const { integrationMode, upstreamRepository, upstreamBranch, issue, forkRepository } = o;
  need(repository(forkRepository) && repository(upstreamRepository) &&
    forkRepository.toLowerCase() !== upstreamRepository.toLowerCase(), "Expected distinct fork and upstream");
  need(typeof upstreamBranch === "string" && upstreamBranch && !upstreamBranch.startsWith("-") &&
    upstreamBranch !== "HEAD" && !upstreamBranch.startsWith("refs/"), "Invalid upstream branch");
  git(o.repo, "check-ref-format", "refs/heads/" + upstreamBranch);
  need(proposalIssue(proposal, o.change) === issue, "Foreign proposal issue mismatch");
  return sha256(stableJson({ schemaVersion: 1, integrationMode, upstreamRepository, upstreamBranch,
    issue, originalCodeParentSha, externalDigest }));
}

function commit(repo, sha) {
  need(typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha), "Expected full upstream commit SHA");
  return verifyCommit(repo, sha);
}

function checkPaths(paths, allowed) {
  need(paths.every(file => safePlanningPath(file) &&
    !/(?:^|\/)(?:openspec|\.openspec\.yaml|_meta|AGENTS\.md)(?:\/|$)/i.test(file) && allowed(file)),
  "Forbidden or out-of-delta contribution path");
}

function submitted(repo, base, head, scope) {
  ancestor(repo, commit(repo, base), commit(repo, head));
  const delta = changedFiles(repo, base, head);
  need(delta.length, "Empty foreign contribution");
  const allowed = file => withinScope(file, scope);
  checkPaths(delta, allowed);
  const history = git(repo, "rev-list", "--parents", base + ".." + head).trim();
  for (const row of history.split("\n")) {
    const [sha, ...parents] = row.split(" ");
    need(parents.length, "Unrelated contribution history");
    for (const parent of parents) checkPaths(changedFiles(repo, parent, sha), allowed);
  }
  return delta;
}

// Compare the entire landing, including deletions, modes and symlink blobs.
// Only unrelated drift before integrationBase or after integrated is irrelevant.
export function verifyLanding(repo, submission, merge) {
  const { codeParentSha: base, codeHeadSha: head } = submission;
  const { integrationStrategy: strategy, integrationBase: start, integrated, verified } = merge;
  need(["merge", "squash", "rebase"].includes(strategy), "Invalid integration strategy");
  ancestor(repo, commit(repo, base), commit(repo, start));
  ancestor(repo, commit(repo, integrated), commit(repo, verified));
  const paths = changedFiles(repo, base, head);
  const landed = changedFiles(repo, start, integrated);
  need(paths.length && same(paths, landed), "Landing differs from submitted delta");
  const allowed = new Set(paths);
  const edges = git(repo, "rev-list", "--first-parent", "--parents", start + ".." + integrated).trim().split("\n");
  need(start !== integrated && (strategy === "rebase" || edges.length === 1), "Incorrect landing length");
  let next = integrated;
  for (const row of edges) {
    const [sha, parent, ...others] = row.split(" ");
    need(sha === next && parent && same(others, strategy === "merge" ? [head] : []), "Invalid landing parents");
    checkPaths(changedFiles(repo, parent, sha), file => allowed.has(file));
    next = parent;
  }
  need(next === start, "Incorrect integration base");
  for (const file of paths) {
    const entry = sha => git(repo, "--literal-pathspecs", "ls-tree", "-z", sha, "--", file);
    need(entry(head) === entry(integrated), "Landing mode or postimage mismatch");
  }
}

function portable(value) {
  JSON.stringify(value, (key, item) => {
    const local = /(?:^|[\s="'(])\/|[a-z]:[\\/](?!\/)|\\|(?:^|[\s="'(:,])\/(?!\/)|file:|[\u0000-\u001f]/i;
    need(!local.test(key) && (typeof item !== "string" || !local.test(item)), "Local path in contribution evidence");
    return item;
  });
  const bytes = Buffer.from(stableJson(value) + "\n");
  need(bytes.length <= limit, "Oversized foreign evidence");
  return bytes;
}

function read(directory, pointer, raw = false) {
  keys(pointer, "sha256 bytes");
  need(digest(pointer.sha256) && Number.isSafeInteger(pointer.bytes) && pointer.bytes > 0, "Invalid evidence reference");
  const bytes = readBounded(path.join(scopedPath(directory), pointer.sha256), limit);
  need(same(ref(bytes), pointer), "Foreign evidence digest mismatch");
  const record = parseStrictJson(bytes);
  if (!raw) need(bytes.equals(portable(record)), "Noncanonical foreign evidence");
  return record;
}

function checkGates(ctx, rows, head, tree, trusted) {
  const { change, plan, planDigest, gates } = ctx.snapshot;
  need(Array.isArray(rows) && rows.length === gates.length && same(rows[0]?.run, trusted), "Missing trusted gate evidence");
  const run = read(ctx.input.evidenceDirectory, trusted, true);
  need(run.identity?.integrationMode === foreign && run.identity?.detached === true &&
    run.kind === "exact-gate-bundle" && !run.securityBaselineDisposition &&
    run.results.every(row => row.record?.exitStatus === 0 && !row.record.baselineDisposition &&
      !row.final?.ignoredGenerated?.length && !row.error) &&
    verifyGateBundle(run, { head, tree, gates, plan, change, mode: "goal-first", planDigest }).passed,
  "Foreign gate capture failed");
  need(same(rows, gates.map(argv => ({ argv, commit: head, tree, exitCode: 0, run: trusted }))),
    "Wrong foreign gate evidence");
}

export { keys as foreignKeys, submitted as submittedPaths, read as readContribution, checkGates as checkContributionGates, portable as portableRecord, ref as recordRef };
