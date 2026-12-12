import { createFinishReplay, directEditReview, finishReadiness, verifyRecordOnlyClosure } from "./finish-readiness.mjs";
import path from "node:path";
import { lstatSync } from "node:fs";
import { ancestor, candidate as candidateSnapshot, committedDocument, exactTree, goalSnapshot, policyContext, proveTaskCompletion, verifyArchive } from "./change-guard.mjs";
import { finishScratch } from "./records-maintenance.mjs";
import { evidenceCommand } from "./evidence-cli.mjs";
import { readBounded, sha256, verifyGateRun, verifyRepresentation, scopedPath, separate, verifyChildGatePolicy } from "./evidence-retention.mjs";
import { verifyLocalHarness } from "./local-harness.mjs";
import { verifyHarnessSeal } from "./harness-result.mjs";
import { validateDirectHost } from "./agent-role-adapters.mjs";
import { parseStrictJson } from "./agent-configuration.mjs";
import { protectedRemediation, verifyPrFixIntegration, verifyPrFixLineage, verifyRemediationEvidence } from "./pr-fix-lineage.mjs";
import { finishObservationBound as bound, finishReadbackWindow as readbackWindow, finishTimestamp as time, prUrl,
  approvedParentGates, closureReviewPass, protectedFinishResult as result, protectedFinishStop as stop, publication } from "./external-verification.mjs";
import { finishCreditDecision, finishCreditGrant, finishCreditJournal, settleFinishCredit } from "./finish-trigger-credits.mjs";
import { need, observed, privateRecords, same, sealedObservation, text } from "./operator-records.mjs";
import { reviewProofMatches } from "./low-touch-policy.mjs";
import { verifyWaivedFindings } from "./waived-receipt.mjs";

export { protectedCheckDecision } from "./external-verification.mjs";

const sha = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const maxWait = 60 * 60 * 1000;

function retainedPath(records, ref) {
  need(text(ref?.file) && ref.file.startsWith(records + path.sep), "Finish evidence is outside retained records");
  return ref.file;
}
function retainedFile(records, ref) {
  retainedPath(records, ref);
  return sealedObservation(ref);
}

function retainedReview(records, handover) {
  return handover?.kind === "review-candidate" && handover.waivers === undefined && digest(handover.expectFileSha256) &&
    ["request", "expect", "output", "exportDirectory"].every((key) => retainedPath(records, { file: handover[key] }));
}

function taskCompletionMatches(actual, { reviewedParent, acceptanceChild, taskIds }) {
  return same(actual, { reviewedParent, acceptanceChild, taskIds });
}

export function verifyReviewHostHarness(policy, options) {
  if (!policy.directReviewer) return verifyLocalHarness(options);
  const { hostConfiguration: ref, excluded, harness, candidate, now } = options;
  need(text(ref?.file) && excluded.every((root) => separate(root, ref.file)), "Host file overlaps candidate");
  const filename = scopedPath(ref.file);
  const stat = lstatSync(filename);
  need(stat.isFile() && stat.nlink === 1 && (stat.mode & 0o022) === 0 &&
    (process.getuid === undefined || [process.getuid(), 0].includes(stat.uid)), "Host file is untrusted");
  const bytes = readBounded(filename, 64 * 1024);
  need(sha256(bytes) === ref.sha256, "Host file SHA-256 mismatch");
  const { proofLevel, authentication, ...host } = parseStrictJson(bytes);
  if (proofLevel === undefined && authentication === undefined) return verifyLocalHarness(options);
  need(proofLevel === undefined || proofLevel === (policy.proofLevel ?? "whole-file-read"),
    "Host proof level differs from the integrated parent");
  const { localHarness: binding } = validateDirectHost(host);
  if (!binding) {
    need(!harness, "Unexpected harness evidence without a host binding");
    return null;
  }
  const result = verifyHarnessSeal({ reference: harness, binding, configurationSha256: ref.sha256,
    candidate, excluded: [...excluded, ref.file], now });
  return { sha256: harness.sha256, observedAt: result.observedAt };
}

function gatePass(ref, records, identity, head, gates) {
  const { repo, workspace, plan, planDigest, mode, change } = identity;
  const bytes = readBounded(retainedPath(records, ref));
  need(sha256(bytes) === ref.sha256, "Gate evidence file identity mismatch");
  const run = JSON.parse(bytes);
  return { ...verifyGateRun(run, { implementation: workspace, plan, planDigest, mode, change, head,
    tree: exactTree(repo, head), gates }), observedAt: run.kind === "exact-gate-bundle" ? run.results.map(({ record }) => record.observedAt).sort().at(-1) : run.commands.at(-1).observedAt };
}

async function protectedEvidence(pr, records) {
  const assertion = pr.assertion;
  if (assertion?.pullRequest !== pr.url || assertion.expectedHead !== pr.head ||
      (pr.state === "OPEN" ? assertion.mergedAt !== undefined || pr.mergedAt !== null : assertion.mergedAt !== pr.mergedAt) ||
      !same(assertion.applicableCheckIds, pr.requiredCheckIds) ||
      !Object.values(assertion.readbacks ?? {}).every((ref) => typeof ref.file === "string" && ref.file.startsWith(records + path.sep)) ||
      !(await evidenceCommand("assert-closeout", assertion)).ok) return false;
  const bytes = readBounded(retainedPath(records, assertion.readbacks.pr));
  if (sha256(bytes) !== assertion.readbacks.pr.sha256) return false;
  const readback = JSON.parse(verifyRepresentation(JSON.parse(bytes)));
  return readback.state === pr.state && (pr.state === "OPEN" || readback.mergeCommit === pr.mergeCommit);
}

async function verifyReadyPublication(chapter, remote, records) {
  const { decision } = chapter;
  if (decision?.action === "merge-ready" &&
      (!same(remote.requiredCheckIds, decision.required.map(({ id }) => id)) || !(await protectedEvidence(remote, records)))) {
    return { decision: { ...decision, action: "pause", reason: "PROTECTED_MERGE_EVIDENCE_UNVERIFIED" } };
  }
  return chapter;
}

function readFinishCheckpoint(input, now, archiveReplay = false) {
  const checkpoint = sealedObservation(input.finishCheckpoint);
  const { records, identity } = checkpoint;
  const { repo, repository, change, candidate, workspace, target, branch, issue, plan, targetRevision, policyRevision, planDigest } = identity;
  const issuePrefix = "https://github.com/" + repository + "/issues/";
  privateRecords(records, [repo, workspace, input.repo]);
  const read = (ref) => retainedFile(records, ref);
  need(checkpoint.schemaVersion === 1 && checkpoint.kind === "protected-finish-checkpoint" && observed(checkpoint) &&
    input.finishCheckpoint.file.startsWith(records + path.sep) &&
    (archiveReplay || input.repo === repo) && input.change === change && input.head === candidate &&
    /^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repository) && !repository.split("/").some((part) => part === "." || part === "..") &&
    text(target) && text(branch) && sha(candidate) && sha(plan) &&
    sha(targetRevision) && sha(policyRevision) && digest(planDigest) &&
    (issue === null || (typeof issue === "string" && issue.startsWith(issuePrefix) && /^[1-9][0-9]*$/.test(issue.slice(issuePrefix.length)))),
  "Finish checkpoint identity or location mismatch");
  const grant = read(checkpoint.grant);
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
  if (checkpoint.keepWorktree && !grant.keepWorktree) {
    const keep = read(checkpoint.keepDecision);
    need(bound(keep, identity, grant) && keep.kind === "keep-worktree" &&
      time(keep.observedAt) >= started && time(keep.observedAt) <= observation,
    "The added keep-worktree restriction is unverified");
  }
  return { checkpoint, grant, records, identity, read };
}

function readFinishAnchor({ checkpoint, grant, identity, read }) {
  const anchor = read(checkpoint.anchor);
  need(bound(anchor, identity, grant) && anchor.kind === "finish-readiness-readback" && anchor.ready === true &&
    observed(anchor.implementationReview) && text(anchor.implementationReview.session) &&
    digest(anchor.implementationGateSha256) && typeof anchor.keepWorktree === "boolean" &&
    (!anchor.keepWorktree || checkpoint.keepWorktree), "Original finish readiness or worktree restriction is unverified");
  return anchor;
}

function readFinishRemote({ checkpoint, grant, identity, read }, ref, now, archiveReplay = false) {
  const remote = read(ref);
  need(bound(remote, identity, grant) && time(remote.observedAt) >= time(checkpoint.observedAt) &&
    time(remote.observedAt) <= now && (archiveReplay || now - time(remote.observedAt) <= readbackWindow),
  "Finish readback identity or observation time is unverified");
  return remote;
}

async function verifyGovernedReview({ policy, identity, records, readback, handover, head, base, gate, host, verifyHandover,
  finishReference, requiredAcceptance, waived }) {
  need(verifyHandover && digest(handover?.requestFileSha256) && retainedReview(records, handover),
  "Missing independently sealed finish review");
  const replay = await verifyHandover(handover);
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
  if (waived) {
    verifyWaivedFindings(waived, proof, reviewed);
    return { proof, findings: reviewed.findings };
  }
  return proof;
}

function reviewedGates(completion, { identity, grant }, { gateCommands }) {
  if (completion?.gateInheritance !== "checkbox-child") {
    need(completion?.gateInheritance === undefined, "Unknown task gate inheritance");
    return gateCommands;
  }
  approvedParentGates(completion, gateCommands, grant);
  verifyChildGatePolicy({ integratedSpec: committedDocument(identity.repo, identity.policyRevision, "openspec/specs/openspec-integration/spec.md"),
    childArgv: gateCommands });
  return completion.reviewedGateCommands;
}

async function verifyGovernedImplementation(state, policy, anchor, implementationGate, fix, verifyHandover) {
  const { identity, records } = state;
  if (!policy.proofLevel) return undefined;
  const readback = anchor.implementationReview;
  if (fix) {
    const proof = fix.ancestorReview.reviewProof;
    need(proof?.zeroWaiver && same(proof, readback.reviewProof) && digest(proof.statusSha256) &&
      proof.reviewedHead === fix.reviewedAncestor && proof.reviewedPlan === identity.plan &&
      proof.reviewedPlanDigest === policy.planDigest,
      "PR-fix proof differs from the accepted review anchor");
    return proof;
  }
  const completion = anchor.taskCompletion;
  const gates = reviewedGates(completion, state, implementationGate);
  const head = completion?.reviewedParent ?? identity.candidate;
  const gate = completion ? gatePass(completion.reviewedGate, records, identity, head, gates) : implementationGate;
  need(gate.passed && (!completion || completion.reviewedGateReference === gate.reference),
    "Actual reviewed SHA lacks its exact original gates");
  return verifyGovernedReview({ policy, identity, records, readback, head, base: identity.plan, gate,
    handover: completion?.handover ?? anchor.implementationHandover, host: anchor.hostConfigurationSha256, verifyHandover });
}

async function verifyFinishPrFix(request, { checkpoint, records, identity, grant }, anchor, implementationGate, verifyHandover) {
  need(checkpoint.prs.implementation && digest(anchor.hostConfigurationSha256),
    "PR-fix finish requires the retained implementation PR and host pin");
  const lineage = anchor.remediationEvidence ? await verifyRemediationEvidence(request, anchor.remediationEvidence,
    anchor.prFixLineage, verifyHandover, { finishReference: grant.reference, finishGrant: grant, requireCheckout: false }) :
    await verifyPrFixLineage(request, anchor.prFixLineage, verifyHandover, { workspace: identity.workspace, records,
      hostConfigurationSha256: anchor.hostConfigurationSha256, pullRequest: checkpoint.prs.implementation,
      gateAuthority: anchor.gateAuthority });
  const { proof } = lineage;
  const { implementationReview } = anchor;
  if (anchor.remediationEvidence) need(lineage.hostConfigurationSha256 === anchor.hostConfigurationSha256,
    "Remediation finish host pin differs from the original grant");
  need(implementationGate.passed && proof.finalGate === anchor.implementationGateSha256 &&
    proof.finalGate === implementationGate.reference && proof.reviewedAncestor === implementationReview.head &&
    ["session", "reference"].every((key) => proof.ancestorReview[key] === implementationReview[key]) && proof.pullRequest === checkpoint.prs.implementation,
  "PR-fix reviews or final gates differ from finish readiness");
  return lineage;
}

function integratedFinishGate(repo, state, remote, merged, taskGateAuthority, checkpointSha256) {
  const { identity, grant, records } = state;
  const integrated = remote.integrated;
  if (!bound(integrated, identity, grant) || integrated.mergeCommit !== merged.mergeCommit ||
      !sha(integrated.head) || !Array.isArray(grant.integratedGates) || !integrated.gate) return;
  if (taskGateAuthority) {
    need(remote.checkpointSha256 === checkpointSha256, "Integrated finish readback does not bind the held checkpoint");
    need(same(grant.integratedGates, taskGateAuthority.gates),
      "Integrated PR-fix gate commands differ from approved acceptance");
  }
  ancestor(repo, merged.mergeCommit, integrated.head);
  return gatePass(integrated.gate, records, { ...identity, repo }, integrated.head, grant.integratedGates);
}

export async function replayPrFixFinish(request, {
  finishCheckpoint, finishRemote, prFixLineage, verifyHandover, issue, pullRequest, integrated, verified,
}) {
  need(finishCheckpoint && finishRemote, "Missing independently retained PR-fix finish checkpoint and readback");
  const now = Date.now();
  const state = readFinishCheckpoint({ ...request, finishCheckpoint }, now, true);
  const { checkpoint, identity, grant, records } = state;
  need(identity.mode === request.mode && identity.candidate === request.head &&
    identity.plan === request.plan && identity.planDigest === request["expect-plan"] &&
    identity.policyRevision === request.base && identity.targetRevision === request.target &&
    identity.issue === issue && checkpoint.prs.implementation === pullRequest, "Receipt differs from the held finish identity");
  const anchor = readFinishAnchor(state);
  need(!anchor.taskCompletion && same(anchor.prFixLineage, prFixLineage),
    "Receipt PR-fix lineage differs from the held checkpoint");
  const remote = readFinishRemote(state, finishRemote, now, true);
  need(remote.implementation?.state === "MERGED", "Held finish readback does not establish a protected merge");
  const { merged } = publication(identity, grant, remote, "implementation", request.head, checkpoint, time(remote.observedAt));
  need(merged && merged.mergeCommit === integrated && remote.integrated?.head === verified &&
    await protectedEvidence(merged, records), "Receipt merge or verified SHA differs from protected finish readback");
  const implementationGate = gatePass(anchor.implementationGate, records, { ...identity, repo: request.repo }, request.head);
  const lineage = await verifyFinishPrFix(request, state, anchor, implementationGate, verifyHandover);
  const gate = integratedFinishGate(request.repo, state, remote, merged, lineage.gateAuthority, finishCheckpoint.sha256);
  need(gate?.passed, "Missing or failed exact verified PR-fix gate run");
  return lineage;
}

export async function replayTaskGuidedFinish(request, options) {
  need(request.mode === "task-guided", "Receipt differs from the held finish identity");
  return replayPrFixFinish(request, options);
}

export const { replayFinishReviewProvenance, replayDirectEditCustody } = createFinishReplay({ need, same, policyContext, readFinishCheckpoint, readFinishAnchor, readFinishRemote, publication, time, protectedEvidence, gatePass, verifyFinishPrFix, verifyPrFixIntegration, integratedFinishGate, verifyGovernedImplementation, bound, sha, ancestor, closureReviewPass, verifyGovernedReview, digest, sealedObservation, path, privateRecords, retainedPath, retainedFile, text, separate, goalSnapshot, evidenceCommand, verifyRepresentation, directEditReview });

export async function protectedFinish(input, readiness, now = Date.now(), verifyHandover, triggerCommand) {
  const state = readFinishCheckpoint(input, now);
  const { checkpoint, grant, records, identity, read } = state;
  const { prs, keepWorktree, closureHead, deadline, triggerGrant: creditRef } = checkpoint;
  const boundToGrant = (record) => bound(record, identity, grant);
  const { repo, repository, change, candidate, workspace, plan, planDigest, mode, policyRevision, targetRevision } = identity;
  const { finishCheckpoint, finishRemote } = input;
  const { file: checkpointFile, sha256: checkpointSha256 } = finishCheckpoint;
  const journal = finishCreditJournal(records, grant, creditRef?.sha256 ?? null);
  const credits = creditRef && { grant: finishCreditGrant(read(creditRef), checkpoint, grant), journal };
  const triggerStatus = { identity, grantReference: grant.reference, checkpoint: checkpointFile,
    deadline, records, keepWorktree: keepWorktree || input.restrictions?.keepWorktree === true };
  if (triggerCommand === "settle") {
    return result("pause", null, { ...triggerStatus,
      ...settleFinishCredit(credits, read(input.finishTriggerOutcome), input.finishTriggerOutcome.sha256, now) });
  }
  if (credits?.journal.pending) {
    const { chapter, head, outcome } = credits.journal.pending;
    return stop(outcome ? "FINISH_TRIGGER_OUTCOME_UNCERTAIN" : "FINISH_TRIGGER_OUTCOME_PENDING", { ...triggerStatus, chapter, head });
  }
  const anchor = readFinishAnchor(state);
  const { hostConfigurationSha256, implementationReview } = anchor;
  const policy = policyContext({ repo, change, plan, target: targetRevision });
  need(policy.ok && policy.parent === policyRevision, "The original integrated policy identity differs");
  const request = { repo, change, head: candidate, base: policyRevision, plan, target: targetRevision, mode, "expect-plan": planDigest };
  const approved = candidateSnapshot(request, false);
  need(approved.tasksComplete, "The immutable implementation candidate has incomplete native tasks");
  const proposal = committedDocument(repo, plan, "openspec/changes/" + change + "/proposal.md");
  const metadata = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(proposal)?.[1];
  const issueFields = [...(metadata ?? "").matchAll(/^github_issue:[ \t]*(\S+)[ \t]*\r?$/gm)];
  if (issueFields.length) {
    need(issueFields.length === 1 && (issueFields[0][1] === "null" ? null : issueFields[0][1]) === identity.issue,
      "The finish issue differs from the frozen proposal");
  }
  const implementationGate = gatePass(anchor.implementationGate, records, identity, candidate);
  need(implementationGate.passed && implementationGate.reference === anchor.implementationGateSha256,
    "Original implementation gate evidence mismatch");
  const completion = anchor.taskCompletion;
  const fixRef = anchor.prFixLineage;
  need(!(completion && fixRef) && (!input.prFixLineage || same(input.prFixLineage, fixRef)),
    "Protected finish lineage differs from the retained checkpoint");
  let fix;
  let taskGateAuthority;
  if (fixRef) {
    ({ proof: fix, gateAuthority: taskGateAuthority } = await verifyFinishPrFix(request, state, anchor, implementationGate, verifyHandover));
    need(finishReadiness(request, { action: "accept-result", head: candidate }, undefined, false).ready,
      "PR-fix final head has unverified current-spec promotion");
  }
  if (policy.lowTouch) {
    need(implementationReview.head === (completion?.reviewedParent ?? fix?.reviewedAncestor ?? candidate),
      "Readiness anchor does not identify the actual reviewed SHA");
  }
  if (completion) {
    need(policy.lowTouch && verifyHandover && completion.acceptanceChild === candidate &&
      retainedReview(records, completion.handover),
    "Missing independently sealed task-completion provenance");
    const proof = proveTaskCompletion(request, completion.reviewedParent, completion.acceptedTaskIds);
    need(same(proof.taskIds, completion.taskIds), "Task-completion IDs differ from Git");
    const gates = reviewedGates(completion, state, implementationGate);
    const parentGate = gatePass(completion.reviewedGate, records, identity, proof.reviewedParent, gates);
    const parent = await verifyHandover(completion.handover);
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
    if (!prs.implementation) {
      const readback = finishReadiness({ ...request, repo: workspace }, { action: "accept-result", head: candidate });
      need(readback.ready, "Promoted current specs or exact child checkout are unverified");
    }
  }
  const reviewProof = await verifyGovernedImplementation(state, policy, anchor, implementationGate, fix, verifyHandover);
  const continuing = input.resume === "continue";
  const reply = continuing ? read(input.finishReply) : null;
  if (continuing) {
    need(boundToGrant(reply) && reply.kind === "finish-reply" && reply.reply === "continue" &&
      reply.checkpointSha256 === checkpointSha256 &&
      time(reply.observedAt) >= time(checkpoint.observedAt) && time(reply.observedAt) <= now &&
      reply.pullRequest && reply.pullRequest === (prs.closure ?? prs.implementation),
    "Continue does not match the retained finish grant and PR checkpoint");
  } else if (!prs.implementation) {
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

  const remote = readFinishRemote(state, finishRemote, now);
  if (reply) {
    const current = prs.closure ? remote.closure : remote.implementation;
    need(time(remote.observedAt) >= time(reply.observedAt) && time(current?.observedAt) >= time(reply.observedAt),
      "Continue requires a new exact remote PR readback");
  }
  let closureReviewProof;
  const observe = (value) => ({ ...value, identity,
    ...(policy.proofLevel ? { proofLevel: policy.proofLevel, reviewProof, ...(closureReviewProof ? { closureReviewProof } : {}) } : {}), checkpoint: checkpointFile, checkpointSha256,
    records, grantReference: grant.reference, deadline: deadline,
    readback: finishRemote.file, ...(fix ? { prFixLineage: fix } : {}), keepWorktree: triggerStatus.keepWorktree });
  if (input.remediation) {
    need(!triggerCommand, "Trigger reservation cannot start remediation");
    return observe(await protectedRemediation({ input, state, policy, remote, now,
      hostConfigurationSha256, verifyHandover }));
  }
  const triggerPolicy = credits ? { standingTriggers: [], ...policy.lowTouch, strictInventory: true } : policy.lowTouch;
  const report = (action, reason, fields) => observe(result(action, reason, fields));
  const pause = (reason, fields) => observe(stop(reason, fields));
  const mergeUnverified = "PROTECTED_MERGE_EVIDENCE_UNVERIFIED";
  const checkedDecision = (decision) => {
    const triggerReady = ["publish-ready", "retry-check-ready"].includes(decision.action);
    if (triggerCommand === "reserve" && !triggerReady) {
      return pause(decision.reason ?? "FINISH_TRIGGER_SELECTION_UNVERIFIED", { chapter: decision.chapter, head: decision.head });
    }
    if (!triggerReady) return observe(decision);
    const selection = triggerCommand === "reserve" ? input.finishTriggerSelection ?? {} : null;
    return observe({ ...decision, ...finishCreditDecision(credits, decision, finishRemote.sha256, selection, now) });
  };
  if (policy.lowTouch && remote.implementation?.state === "ABSENT") {
    verifyReviewHostHarness(policy, { hostConfiguration: input.hostConfiguration, harness: remote.implementation.harness,
      candidate, excluded: [repo, workspace], now });
    need(input.hostConfiguration.sha256 === hostConfigurationSha256, "Finish host binding changed");
  }
  const publishChapter = (chapter, head) => verifyReadyPublication(
    publication(identity, grant, remote, chapter, head, checkpoint, now, triggerPolicy, credits), remote[chapter], records);
  const implementation = await publishChapter("implementation", candidate);
  if (implementation.decision) return checkedDecision(implementation.decision);
  const merged = implementation.merged;
  if (!(await protectedEvidence(merged, records))) return pause(mergeUnverified, { pr: merged.url });
  ancestor(repo, candidate, merged.mergeCommit);
  const integrated = remote.integrated;
  const integratedGate = integratedFinishGate(repo, state, remote, merged, taskGateAuthority, checkpointSha256);
  if (!integratedGate) {
    return report("verify-integrated", "INTEGRATED_GATES_PENDING", { head: merged.head, integratedHead: merged.mergeCommit,
      pr: merged.url, prState: "MERGED" });
  }
  if (!integratedGate.passed) {
    return pause("INTEGRATED_GATE_FAILED", { head: integrated.head, pr: merged.url });
  }
  const { head: verified } = integrated;
  if (fix) verifyPrFixIntegration(request, fix, merged.mergeCommit, verified);
  const { closure: closurePr, closureCandidate: closure } = remote;
  if (!closure && closurePr?.state === "ABSENT" && boundToGrant(closurePr) &&
      closurePr.complete === true && closurePr.target === identity.target &&
      closurePr.url === null && time(closurePr.observedAt) >= time(checkpoint.observedAt) &&
      time(closurePr.observedAt) <= now && !prs.closure) {
    return report("prepare-closure", "RECORD_ONLY_CLOSURE_PENDING", { head: verified });
  }
  if (!boundToGrant(closure) || closure.integrated !== verified || !sha(closure.head) ||
      !digest(closure.receiptSha256)) return pause("CLOSURE_CANDIDATE_UNVERIFIED");
  if (prs.closure && closureHead !== closure.head) {
    return pause("PR_HEAD_CHANGED", { pr: prs.closure, head: closureHead, observedHead: closure.head });
  }
  const archive = { repo, change, verified, archive: closure.archive, receiptSha256: closure.receiptSha256,
    receiptFile: retainedPath(records, closure.receipt), committedReceiptPath: closure.receiptPath,
    issue: identity.issue, policyTarget: targetRevision,
    integrationReference: merged.url, prFixLineage: fixRef, verifyHandover,
    ...(taskGateAuthority || policy.proofLevel || fix?.schemaVersion === 2 ? { finishCheckpoint, finishRemote } : {}) };
  need(closure.receipt.sha256 === closure.receiptSha256, "Closure receipt declaration differs");
  const receipt = await verifyArchive({ ...archive, head: closure.head });
  need(receipt.integrated === merged.mergeCommit && receipt.verified === verified && receipt.head === candidate &&
    receipt.planDigest === planDigest && receipt.plan === plan && receipt.base === policyRevision &&
    receipt.receiptSha256 === closure.receiptSha256 && same(receipt.prFixLineage, fix) && same(receipt.reviewProof, reviewProof) &&
    (completion ? taskCompletionMatches(receipt.taskCompletion, completion) : !receipt.taskCompletion),
    "Closure receipt does not bind the accepted implementation and integrated gates");
  if (!closure.gate) return report("verify-closure", "FULL_ARCHIVE_TEST_PENDING", { head: closure.head });
  const gates = grant.closureGates;
  need(Array.isArray(gates) && gates.some((argv) => same(argv, ["npm", "test"])), "Full archive npm test must be a declared closure gate");
  const closureGate = gatePass(closure.gate, records, identity, closure.head, gates);
  if (!closureGate.passed) {
    return pause("CLOSURE_GATE_FAILED", { head: closure.head });
  }
  let recordOnly = false;
  if (policy.proposeToFinishReady && closure.recordOnlyProof?.schemaVersion === 2) {
    try { recordOnly = verifyRecordOnlyClosure({ repo, change, verified, head: closure.head,
      archive: closure.archive, receiptPath: closure.receiptPath, receiptSha256: closure.receiptSha256 }); } catch { /* Independent review remains required. */ }
  }
  const { closureReview } = remote;
  const factual = !recordOnly || Boolean(closureReview);
  if (factual && (!closureReviewPass(closureReview, identity, grant, { ...closure, gateObservedAt: closureGate.observedAt }, implementationReview) ||
      !(time(closureReview.observedAt) <= now))) {
    return report("review-closure", "EXACT_CLOSURE_REVIEW_PENDING", { head: closure.head });
  }
  if (policy.proofLevel && factual) {
    closureReviewProof = await verifyGovernedReview({ policy, identity, records, readback: closureReview,
      handover: closureReview.handover, head: closure.head, base: verified, gate: closureGate,
      host: hostConfigurationSha256, finishReference: grant.reference, verifyHandover });
    need(!fix || closureReviewProof.session !== fix.deltaReview.session && closureReviewProof.reference !== fix.deltaReview.reference,
      "Closure review must use independent evidence from the PR-fix review");
  }
  if (policy.lowTouch && ["ABSENT", "OPEN"].includes(closurePr?.state)) {
    const harness = verifyReviewHostHarness(policy, { hostConfiguration: input.hostConfiguration, harness: closure.harness,
      candidate: closure.head, excluded: [repo, workspace], now });
    need(input.hostConfiguration.sha256 === hostConfigurationSha256, "Closure host binding differs");
    if (factual && harness) need(closureReview.harnessSha256 === harness.sha256 &&
      time(harness.observedAt) <= time(closureReview.observedAt), "Closure review harness binding differs");
  }
  const closed = await publishChapter("closure", closure.head);
  if (closed.decision) return checkedDecision(closed.decision);
  const { merged: closedMerge } = closed;
  if (!(await protectedEvidence(closedMerge, records))) {
    return pause(mergeUnverified, { pr: closedMerge.url });
  }
  const { mergeCommit: closureMerge, url: closureUrl } = closedMerge;
  ancestor(repo, closure.head, closureMerge);
  await verifyArchive({ ...archive, head: closureMerge });
  const issue = remote.issue;
  const acceptance = { archive: closure.archive, closureMerge, receiptSha256: closure.receiptSha256 };
  const archived = { ...acceptance, archiveAccepted: true, pr: closureUrl, prState: "MERGED", head: closure.head,
    required: closedMerge.requiredCheckIds.map((id) => ({ id, state: "passed" })) };
  if (identity.issue !== null) {
    if (!boundToGrant(issue) || issue.url !== identity.issue || !same(issue.acceptance, acceptance) ||
        !["OPEN", "CLOSED"].includes(issue.state)) return pause("ISSUE_ACCEPTANCE_READBACK_PENDING", archived);
    if (issue.state === "OPEN") return report("close-issue", null, { ...archived, issue: issue.url, issueState: "OPEN" });
  }
  const settled = { ...archived, issueState: identity.issue === null ? "not-applicable" : issue.state };
  const { worktrees: inventory } = remote;
  if (!boundToGrant(inventory) || inventory.complete !== true) {
    return pause("WORKTREE_OWNERSHIP_PENDING", settled);
  }
  if (input.restrictions?.keepWorktree === true && !keepWorktree) {
    return pause("KEEP_WORKTREE_CHECKPOINT_PENDING", settled);
  }
  let worktrees;
  try {
    worktrees = await finishScratch({ repo, source: workspace, repository, change, target: closureMerge,
      ownership: inventory.entries, writers: inventory.writers,
      keepWorktree, recordsLayout: input.recordsLayout,
      apply: !input.inspectScratch, now });
  } catch (error) {
    return pause("WORKTREE_OWNERSHIP_UNVERIFIED", { ...settled, detail: error.message });
  }
  const sync = skillSyncDecision({ proposal: input.skillSync, release: remote.release, identity, acceptance, records,
    finishReference: grant.reference });
  const fields = { ...settled, worktrees, sync };
  if (worktrees.some(({ state }) => state === "eligible")) return report("retire-worktrees", null, fields);
  if (worktrees.some(({ state }) => state === "blocked")) return pause("WORKTREE_CLEANUP_BLOCKED", fields);
  return report("closed", null, fields);
}

export function skillSyncDecision({ proposal, release, identity, acceptance, records, finishReference }) {
  const acceptedRelease = () => observed(release) && same(release.identity, identity) && same(release.acceptance, acceptance) &&
    ["published", "deployment-inapplicable"].includes(release.state);
  if (!proposal) return acceptedRelease() && sha(release.source?.revision) ?
    result("select-sync", "SYNC_SELECTION_PENDING", { source: release.source }) : null;
  const { client, profile, source, packages } = proposal;
  const pause = (reason) => result("sync-pending", reason);
  if (!acceptedRelease() ||
      !sha(source?.revision) || !same(release.source, source) ||
      !["codex", "hermes"].includes(client) || !text(profile) || !Array.isArray(packages) || !packages.length ||
      (client === "codex" ? !path.isAbsolute(profile) || path.normalize(profile) !== profile || /[\u0000-\u001f\u007f]/.test(profile) :
        !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(profile)) ||
      !packages.every((pkg) => /^[a-z][a-z0-9-]*$/.test(pkg?.name) && digest(pkg.sha256) &&
        text(pkg.version) && (pkg.metadataVersion === null || text(pkg.metadataVersion))) ||
      new Set(packages.map(({ name }) => name)).size !== packages.length ||
      (client === "hermes" ? release.state !== "published" || source.route !== "scanner-managed" :
        source.route !== "reviewed-native-copy" || release.reviewed !== true) ||
      !same(release.packages, packages)) return pause("SYNC_PROVENANCE_UNVERIFIED");
  const selection = { client, profile, source, packages };
  if (client === "codex" && !same(release.nativeUpdatePackages, packages)) return pause("NATIVE_INSTALLER_SCOPE_MISMATCH");
  const offer = { ...selection, command: client === "codex" ?
    ["npm", "run", "install:local", "--", "--update", "--client", "codex", "--user-home", profile] : null,
    execution: "operator-controlled-outside-project-session", verification: ["complete-package-bytes", "skill-versions", "fresh-session"] };
  const authorityPending = "SEPARATE_SYNC_AUTHORITY_PENDING";
  if (!proposal.authority) return result("offer-sync", authorityPending, offer);
  let authority;
  try { authority = retainedFile(records, proposal.authority); }
  catch { return pause(authorityPending); }
  if (!observed(authority) || authority.kind !== "post-release-skill-sync" || [release.reference, finishReference].includes(authority.reference) ||
      !same(authority.selection, selection) || !same(authority.identity, identity) || !same(authority.acceptance, acceptance)) {
    return pause(authorityPending);
  }
  if (proposal.observation) {
    let readback;
    try { readback = retainedFile(records, proposal.observation); }
    catch { return pause("SYNC_VERIFICATION_BLOCKED"); }
    if (!observed(readback) || !same(readback.selection, selection) || readback.authorityReference !== authority.reference ||
        readback.collisionFree !== true || readback.backupOutsideDiscovery !== true ||
        (client === "hermes" ? readback.scanner !== "accepted" : readback.provenance !== "reviewed-native-copy") ||
        !same(readback.installedPackages, packages) || readback.freshSession !== true) return pause("SYNC_VERIFICATION_BLOCKED");
    return result("sync-verified", null, offer);
  }
  return result("operator-sync-ready", null, offer);
}
