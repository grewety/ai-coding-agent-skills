#!/usr/bin/env node
import { externalRequest, recoveryBoundary } from "./recovery-custody.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ancestor, candidate, checkoutObservation, commit, draftPolicyContext, goalContractContentDigest, goalSnapshot, planning, planningWorktree, policyContext, prFixRange, committedPostimages, committedDocument } from "./change-guard.mjs";
import { reconcileWorkspace } from "./change-workspace.mjs";
import { foreignMode } from "./delivery-evaluation.mjs";
import { contribute, integratedGateSnapshot } from "./external-verification.mjs";
import { externalSelection } from "./delivery-preflight.mjs";
import { externalSnapshot, externalDraft } from "./change-guard.mjs";
import { deliveryFeasibility, createPlanningHelpers, nativeGroups, checkedPreflight } from "./delivery-preflight.mjs";
import { admissionDecision, deliveryDecision, deliveryObservations, deliveryPolicyFor, draftGoal, deliveryGrant } from "./delivery-control.mjs";
import { closeoutStatus, deliveryStatus, proposalStatus } from "./delivery-status.mjs";
import { captureGateBundle, verifyCheckboxInheritance, verifyHandover, watchPullRequest, evidenceCommand } from "./evidence-cli.mjs";
import { readBounded, sha256, stableJson, verifyChildGatePolicy } from "./evidence-retention.mjs";
import { planningLayout } from "./planning-inventory.mjs";
import { directEditReadiness, finishPrFixReadiness, finishReadiness, stampPromotedSpecs } from "./finish-readiness.mjs";
import { discovery, externalVerificationDecision, pushTriggerDecision, reserveExternalRun, uiAcceptanceDecision } from "./external-verification.mjs";
import { inspectPredecessor, readDelegation, verifyPairedReview, verifyWorkerScope } from "./delegated-delivery.mjs";
import { verifyBriefContinuation } from "./operator-planning.mjs";
import { currentCard, narrowRestrictions, need, observed, privateRecords, readSeparateGrant,
  readShortAuthority, rebindContentAuthority, same, sealedObservation, verifyShortRoles } from "./operator-records.mjs";
import { finishSummary, missingCandidate, checkpointObservation, operatorStatus, relayCheckpoint, resumeCheckpoint } from "./operator-status.mjs";
import { runLocalHarness } from "./local-harness.mjs";
import { readPrFixBundle } from "./pr-fix-lineage.mjs";
import { protectedFinish, replayDirectEditCustody, verifyReviewHostHarness } from "./protected-finish.mjs";
import { checkpointPending, delegatedAuthority, gateArgv, verifyFinishLineage, verifyHandoverIdentity,
  verifyHandoverRequest, verifyHarnessAttachment, verifyReviewLocations, workerStop } from "./delivery-evaluation.mjs";
import { inspectReviewPolicy } from "./policy-context.mjs";
import { archiveChange, pruneRecords, repositoryRecords, runDeliveryCli } from "./records-maintenance.mjs";

export { finishSummary, missingCandidate } from "./operator-status.mjs";
export { deliveryPolicyFor, draftGoal, deliveryGrant } from "./delivery-control.mjs";
export { captureGateBundle, verifyCheckboxInheritance, verifyHandover, watchPullRequest } from "./evidence-cli.mjs";
export { verifyChildGatePolicy } from "./evidence-retention.mjs";

const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function retainedJson({ file, sha256: expected }) {
  const bytes = readBounded(file);
  need(digest(expected) && sha256(bytes) === expected, "Retained observation file identity mismatch");
  return JSON.parse(utf8.decode(bytes));
}

function inspectPolicy(input) {
  const { repo, change, plan, parent, target, phase = "execute", legacy, recovery } = input;
  const draft = ["draft", "freeze"].includes(phase) && !plan;
  const context = draft ? draftPolicyContext({ repo, change, parent, target, draftHead: input.draftHead, unattended: input.unattendedProposal }) :
    policyContext({ repo, change, plan, target }, { allowUnintegratedParent: phase === "execute" && Boolean(legacy || recovery) });
  const policy = deliveryPolicyFor(input, context);
  let goal = null;
  if (policy.mode === "goal-first") {
    if (draft) {
      const relative = `${planningLayout(change).directory}/proposal.md`;
      const proposal = readBounded(path.join(repo, relative), 4 * 1024 * 1024);
      goal = draftGoal(change, relative, proposal, context, policy);
    } else goal = goalSnapshot(repo, plan, change, policy.policyRevision);
  }
  return { policy, context, goal, planDigest: draft ? null : goal?.digest ?? context.planDigest };
}

const { operatorIdentity, assessProposal, approvalCardCommand } = createPlanningHelpers(inspectPolicy);

function briefAuthority(input, { context, policy, goal }, workspace, message) {
  const { repo, briefSeal, freeze, briefBudget } = input;
  const { change, parent, plan, target } = context;
  const records = privateRecords(input.briefRecords, [repo, workspace.workspace]);
  const expected = path.join(records, `brief-${sha256(stableJson([change, parent]))}.json`);
  need(briefSeal?.file === expected && [freeze, briefBudget].every((ref) =>
    typeof ref?.file === "string" && ref.file.startsWith(records + path.sep)), message);
  const result = verifyBriefContinuation({ brief: sealedObservation(briefSeal), briefSha256: briefSeal.sha256,
    freeze: sealedObservation(freeze), freezeSha256: freeze.sha256, context, policy, goal, workspace,
    spend: sealedObservation(briefBudget) });
  const contentDigest = goalContractContentDigest(repo, plan, change, parent, target);
  return { ...result, approval: { ...result.approval, contentDigest }, grant: { ...result.grant, contentDigest } };
}

const stopped = (reason, detail) => ({ action: "stop", reason, detail });

async function readDeliveryHandover(input, reviewContext) {
  const { context, policy, identity, snapshot, delegation } = reviewContext;
  verifyHandoverRequest(input, reviewContext);
  const handoff = await verifyHandover(input.handover, delegation?.reviewCommand);
  verifyHandoverIdentity(input, handoff, reviewContext);
  if (handoff.reviewSnapshot && (delegation || context.lowTouch)) {
    if (context.lowTouch) {
      const id = handoff.request.identity;
      const harness = verifyReviewHostHarness(context, { hostConfiguration: input.hostConfiguration, harness: input.harness,
        candidate: snapshot.head, excluded: [input.repo, identity.workspace, id.workspace, input.handover.request,
          input.handover.expect, input.handover.exportDirectory, input.handover.output, ...handoff.request.evidenceRoots,
          delegation?.directory, ...(delegation?.request.evidenceRoots ?? [])].filter(Boolean) });
      verifyHarnessAttachment(input, handoff, harness);
    }
    verifyReviewLocations(input, handoff, reviewContext);
    if (delegation) await verifyPairedReview(delegation, handoff, input);
    if (policy.mode === "goal-first") {
      need(handoff.request.acceptance.includes(`goal-contract:${identity.planDigest}`),
        "Contained review is missing the exact Goal Contract binding");
      handoff.goalContractDigest = identity.planDigest;
    }
  }
  return handoff;
}

async function deliveryEvaluation(input, options) {
  const evaluation = inspectPolicy({ ...input, phase: "execute" });
  const { policy, context, goal, planDigest } = evaluation;
  const { change, parent, plan, target, lowTouch } = context;
  const workspace = reconcileWorkspace({ ...input, base: parent });
  const implementation = workspace.implementation;
  if (implementation) ancestor(implementation.workspace, plan, implementation.head);
  const identity = { change, plan, planDigest, workspace: implementation?.workspace ?? null };
  const rebind = ({ approval, grant }) => rebindContentAuthority({ repo: input.repo, target,
    identity, policyRevision: policy.policyRevision, approval, grant });
  let shortFailure;
  let shortAuthority;
  let authorityEvidence;
  if (input.shortDecision) {
    try {
      need(policy.proposeToFreeze, "Integrated plan parent has not selected short approval cards");
      const bound = operatorIdentity(input, evaluation, implementation);
      if (input.deliveryPhase === "dispatch" && !input.shortDecision.resumeCheckpoint) {
        need(same(planningWorktree(implementation.workspace, bound.change, Boolean(lowTouch)).inputs, bound.inputs),
          "Working planning inputs differ from the complete frozen bytes");
      }
      const authority = readShortAuthority(input.shortDecision, bound, implementation.head,
        input.deliveryPhase, !options?.observationsOnly && input.restrictions?.inspect !== true, (prior) => {
          need(policy.mode === "goal-first" && bound.contentDigest,
            "Content rebase requires a retained content-bound authority");
          return rebind(prior);
        });
      authorityEvidence = authority.replyFile;
      if (!authority.grant && input.shortDecision.localGrant) {
        if (authority.rebased) {
          const original = readSeparateGrant(input.shortDecision.localGrant,
            { ...authority, approval: authority.sourceApproval }, authority.sourceIdentity);
          authority.grant = rebind({ approval: authority.sourceApproval, grant: original }).grant;
        } else authority.grant = readSeparateGrant(input.shortDecision.localGrant, authority, bound);
        authority.roles = authority.grant.roles;
      }
      const pair = authority.grant ? verifyShortRoles(authority.roles, input.roleBindings) : null;
      let restrictions = narrowRestrictions(authority.restrictions, input.restrictions);
      if (input.shortDecision.resumeCheckpoint) {
        const checkpoint = resumeCheckpoint(input, identity, implementation, authority.grant);
        restrictions = narrowRestrictions(checkpoint.restrictions, restrictions);
      }
      if (input.delegation && authority.grant) {
        // Retain the short transaction in the pinned runtime authority.
        need(input.runtimeAuthority?.approvalReference === authority.approval.reference &&
          input.runtimeAuthority?.grantReference === authority.grant.reference &&
          observed(input.runtimeAuthority), "Runtime authority is not bound to the short operator transaction");
        input = { ...input, restrictions };
      } else input = { ...input, approval: authority.approval, grant: authority.grant, restrictions };
      shortAuthority = { ...authority, roles: pair };
    } catch (error) {
      shortFailure = stopped("SHORT_AUTHORITY_UNVERIFIED", error.message);
    }
  } else if ([input.approval, input.grant].some((item) => item?.reference?.startsWith("operator:"))) {
    shortFailure = stopped("SHORT_AUTHORITY_UNVERIFIED", "Load the original short decision journal");
  }
  if (policy.proposeToFinishReady && (input.approval || input.grant) && !shortFailure) {
    try {
      need(input.approval && input.grant && implementation, "Missing brief authority");
      const basePlan = input.approval.rebase?.plan ?? input.approval.plan;
      const baseRevision = input.approval.rebase?.policyRevision ?? input.approval.policyRevision;
      const original = basePlan === plan ? evaluation : inspectPolicy({ ...input, plan: basePlan,
        selection: { ...input.selection, revision: baseRevision }, phase: "execute" });
      const workspace = basePlan === plan && !input.approval.rebase ? implementation :
        { ...implementation, head: basePlan, dirty: false };
      const base = briefAuthority(input, original, workspace, "Brief evidence outside records");
      const verified = input.approval.rebase ? rebind(base) : base;
      need(same(input.approval, verified.approval) && same(input.grant, verified.grant), "Brief authority mismatch");
    } catch (error) { shortFailure = stopped("BRIEF_AUTHORITY_UNVERIFIED", error.message); }
  }
  if (!input.shortDecision && input.approval?.contentDigest && input.approval.plan !== identity.plan && !shortFailure) {
    try {
      need(policy.mode === "goal-first" && !input.delegation && implementation, "Content rebase requires direct Goal-First authority");
      input = { ...input, ...rebind(input) };
    } catch (error) { shortFailure = stopped("CONTENT_APPROVAL_UNVERIFIED", error.message); }
  }
  const candidateRequest = implementation && input.head ? { repo: implementation.workspace, base: parent,
    head: input.head, plan, change, mode: policy.mode, target, "expect-plan": planDigest } : null;
  let snapshot = null;
  let current = null;
  let candidateFailure = null;
  try {
    if (candidateRequest) {
      const reviewedParent = options?.reviewedParent;
      if (reviewedParent) checkoutObservation(candidateRequest.repo, candidateRequest.head);
      const verified = reviewedParent ? candidate({ ...candidateRequest, head: reviewedParent }, false) : candidate(candidateRequest);
      current = planning(implementation.workspace, verified.head, change, Boolean(lowTouch));
      snapshot = { ...verified, change, workspace: implementation.workspace, taskIds: current.taskStates.map(({ id }) => id) };
    }
  } catch (error) { candidateFailure = error.message; }
  let handoff = null;
  let invalidHandover = false;
  let delegation = null;
  let delegationFailure = null;
  const delegated = context.delegatedRuntime || input.selection?.delegatedRuntime === true ||
    input.grant?.delegatedRuntime === true || input.delegation !== undefined;
  const awaitingApproval = (policy.proposeToFreeze || policy.proposeToFinishReady) && !input.approval && !input.shortDecision && !input.attempt?.id;
  const groups = implementation && nativeGroups(input, evaluation, implementation);
  if (delegated && implementation && !shortFailure && !awaitingApproval &&
      input.restrictions?.inspect !== true && (!input.shortDecision || shortAuthority?.grant)) {
    try {
      delegation = await readDelegation(input, { context, policy, identity, implementation, goal, shortAuthority }, options?.registry);
      if (shortAuthority) input = delegatedAuthority(input, delegation, shortAuthority, goal, groups);
      if (input.deliveryPhase === "dispatch") {
        await inspectPredecessor(input, delegation, implementation, groups, (prior) => deliveryEvaluation(prior, options));
      }
    } catch (error) {
      delegation = null;
      delegationFailure = stopped("DELEGATED_RUNTIME_UNVERIFIED", error.message);
    }
    if (delegation && !delegationFailure && input.deliveryPhase !== "dispatch") {
      if (delegation.result) {
        try {
          await verifyWorkerScope(delegation, snapshot, implementation, options?.reviewedParent);
        } catch (error) { delegationFailure = stopped("POST_WORKER_SCOPE_UNVERIFIED", error.message); }
      }
      if (!delegationFailure) delegationFailure = workerStop(delegation);
    }
  }
  const reviewContext = { context, policy, identity, snapshot, current, delegation };
  if (!delegated && input.handover && input.restrictions?.inspect !== true) {
    try { handoff = await readDeliveryHandover(input, reviewContext); }
    catch { invalidHandover = true; }
  }
  let decision = admissionDecision({ input, policy, implementation, shortFailure, awaitingApproval, shortAuthority,
    delegation, candidateFailure, delegationFailure, invalidHandover, handoff, delegated });
  if (!decision) {
    const checked = input.deliveryPhase === "dispatch" ? checkedPreflight(input, policy, delegation) : null;
    let correctionAncestryVerified = false;
    try {
      const history = input.observed?.correctionHistory;
      if (Array.isArray(history) && history.length <= 200) {
        let previous = plan;
        for (const entry of history) {
          const rejected = commit(implementation.workspace, entry.rejectedSha);
          const successor = commit(implementation.workspace, entry.successorSha);
          ancestor(implementation.workspace, previous, rejected);
          ancestor(implementation.workspace, rejected, successor);
          ancestor(implementation.workspace, successor, snapshot?.head ?? implementation.head);
          previous = successor;
        }
        correctionAncestryVerified = true;
      }
    } catch { /* A missing or repinned correction boundary fails closed. */ }
    const observations = deliveryObservations({ input, preflightReady: checked?.ready, correctionAncestryVerified,
      delegation, groups, snapshot, handoff });
    let gateRun;
    try { gateRun = input.gateRun ? retainedJson(input.gateRun) : null; }
    catch (error) { if (!delegated) throw error; }
    const grant = deliveryGrant(input, delegation, groups);
    const decisionInput = { phase: input.deliveryPhase, policy, identity, contract: goal, planningInputs: context.inputs,
      approval: delegation?.verifiedApproval ?? input.approval, grant,
      restrictions: input.restrictions, observed: observations, taskGroups: groups, candidate: snapshot,
      gateRun, handoff, delegated: delegation, operatorRecovery: input.operatorRecovery };
    decision = deliveryDecision(decisionInput);
    if (decision.action === "dispatch" && delegation?.roles.attemptPolicy === true) {
      decision = { ...decision, timeoutMs: delegation.timeoutMs };
    }
    if (delegated && input.handover && decision.reason === "EXACT_REVIEW_PENDING") {
      try {
        handoff = await readDeliveryHandover(input, reviewContext);
        await verifyWorkerScope(delegation, snapshot, implementation, options?.reviewedParent);
        decision = deliveryDecision({ ...decisionInput, handoff });
      } catch {
        invalidHandover = true;
        decision = { action: "stop", reason: "HANDOVER_UNVERIFIED", commits: false, remoteWrites: false, tasksComplete: false };
      }
    }
  }
  if (context.proofLevel && decision.action === "accept-result") {
    need(handoff?.reviewProof?.zeroWaiver, "Exact candidate proof or zero-waiver verdict is missing");
    decision = { ...decision, reviewProof: handoff.reviewProof };
  }
  return { policy, context, identity, planDigest, snapshot, decision, handoff, invalidHandover, candidateRequest, delegation,
    implementation, authorityEvidence, restrictions: input.restrictions,
    grant: shortFailure ? null : input.shortDecision ? shortAuthority.grant : delegation?.verifiedGrant ?? input.grant };
}


async function evaluateFinishReadiness(input, options) {
  const completion = input.taskCompletion;
  const fix = input.prFixLineage;
  need(!(completion && fix), "Task-only and PR-fix lineage are separate finish routes");
  const bundle = fix ? readPrFixBundle(fix, input.repo, input.workspace) : null;
  verifyFinishLineage(input, bundle);
  const e = await deliveryEvaluation(input, { ...options, observationsOnly: true, reviewedParent: completion?.reviewedParent ?? bundle?.reviewedAncestor });
  const { candidateRequest, context, decision } = e;
  if (!candidateRequest) return { e, readiness: null };
  const request = completion ? { ...candidateRequest, "gate-run": completion.childGate.file,
    "gate-run-sha256": completion.childGate.sha256 } : candidateRequest;
  let reviewedGateCommands;
  if (completion && decision.action === "accept-result") {
    need(decision.commits === true, "The accepted local grant did not authorize the task completion commit");
    const parentArgv = gateArgv(retainedJson(input.gateRun));
    const childArgv = gateArgv(retainedJson(completion.childGate));
    if (completion.gateInheritance === "checkbox-child") {
      // The integrated parent controls this exception.
      const policySpec = committedDocument(input.repo, context.parent, "openspec/specs/openspec-integration/spec.md");
      verifyChildGatePolicy({ integratedSpec: policySpec, childArgv });
      need(parentArgv.length > 0 && !same(parentArgv, childArgv), "Missing distinct approved parent gates");
      reviewedGateCommands = parentArgv;
      // The child still needs its exact gates and checkbox proof.
    } else {
      need(completion.gateInheritance === undefined &&
        same(parentArgv, childArgv),
      "The exact child gates differ from the accepted parent's declared gates");
    }
  }
  const reviewReference = e.handoff?.result?.report?.sha256;
  const checked = fix ? await finishPrFixReadiness(request, decision, fix, verifyHandover,
    { hostConfigurationSha256: input.hostConfiguration?.sha256, reviewReference, workspace: request.repo,
      remediationEvidence: input.remediationEvidence }) :
    finishReadiness(request, decision, completion);
  const gateReference = checked.prFixLineage?.finalGate ??
    (completion && checked.ready ? retainedJson(completion.childGate).wrapperSha256 : decision.gateReference);
  return { e, readiness: finishSummary(e, checked, completion, gateReference, reviewReference, reviewedGateCommands) };
}

function decorateStatus(base, input, evaluation, extras = {}) {
  const { policy, implementation, identity, delegation, restrictions, decision, authorityEvidence } = evaluation ?? {};
  return operatorStatus(base, { policy, workspace: implementation, identity,
    preflight: checkedPreflight(input, policy, delegation), restrictions: restrictions ?? input.restrictions,
    alignment: input.observed?.alignment, pullRequest: input.pullRequest, detail: decision?.detail,
    evidence: authorityEvidence, ...extras });
}

function failureStatus(input, detail) {
  return decorateStatus(deliveryStatus({ change: input.change, failure: true }), input, null, { detail });
}

function externalCommand(command, input) {
  need(input.storeTarget, "Explicit --store-target is required");
  const request = externalRequest(input);
  switch (command) {
    case "contribute":
    case "renew-contribution":
      return contribute(request, command === "renew-contribution");
    case "proposal":
    case "preflight":
      return externalDraft(request);
    case "freeze":
      return externalSnapshot(request, "freeze");
    case "status":
      return request.storePlan === undefined ? externalDraft(request) : externalSnapshot(request);
    case "evaluate":
      return externalSnapshot(request);
    case "records-paths": {
      const snapshot = externalSnapshot(request);
      return { ...repositoryRecords(request), store: snapshot.store, codeHeadSha: snapshot.head };
    }
    case "gate-capture": {
      const integrated = foreignMode(request) && request.verified !== undefined;
      const snapshot = integrated ? integratedGateSnapshot(request) : externalSnapshot(request);
      need(Array.isArray(request.gates) && same(request.gates.map(gate => gate.argv), snapshot.gates),
        "External gates differ from approved commands");
      return captureGateBundle({ ...request, head: snapshot.head, plan: snapshot.plan, mode: snapshot.mode, planDigest: snapshot.planDigest });
    }
    case "archive-change":
      return archiveChange(request);
    case "finish":
      return protectedFinish(request);
    default:
      throw new Error("Unsupported external store operation");
  }
}

function recoveryStatus(status, recovery) {
  if (!recovery) return status;
  const result = { ...status, ...recovery };
  if (recovery.publicationHold && status.state === "finish-ready") {
    result.state = "blocked";
    result.stopPredicate = "RECOVERY_PUBLICATION_HOLD";
    result.recommendedNextAction = { code: "RESOLVE_STOP", subject: status.change };
  }
  return result;
}

export function decisionOutput({ identity, decision, policy }, status, recovery) {
  return { schemaVersion: 1, identity, ...decision, ...(policy.conditions && { conditions: policy.conditions }),
    ...recovery, ...(status && { status: recoveryStatus(status, recovery) }) };
}

export async function deliveryCommand(command, input, options) {
  foreignMode(input);
  const recovery = recoveryBoundary(command, input);
  if (recovery && !["decision", "status", "init"].includes(command)) return recovery;
  if (externalSelection(input)) return externalCommand(command, input);
  if (command === "finish-readiness" && input.directEdit) return directEditReadiness(input.directEdit, verifyHandover);
  switch (command) {
    case "policy-context": return inspectReviewPolicy(input, repositoryRecords);
    case "records-paths": return repositoryRecords(input);
    case "prune": return pruneRecords(input);
    case "gate-capture": return captureGateBundle(input);
    case "verify-checkbox-inheritance": return verifyCheckboxInheritance(input);
    case "finish-preflight": return deliveryCommand("finish-readiness", input, options);
    case "pr-watch": return watchPullRequest(input);
    case "stamp-promoted-specs": return stampPromotedSpecs(input);
    case "archive-change": return archiveChange(input);
    case "direct-edit-custody": return replayDirectEditCustody(input.request, { ...input.evidence, verifyHandover });
    case "finish":
    case "reserve-finish-trigger":
    case "settle-finish-trigger":
    case "sync-skills":
    case "continue": {
      let closeout;
      try {
        let readiness;
        if (["finish", "reserve-finish-trigger"].includes(command) && input.plan && !input.remediation) {
          ({ readiness } = await evaluateFinishReadiness(input, options));
        }
        closeout = await protectedFinish({ ...input, resume: command === "continue" ? "continue" : null, inspectScratch: command === "sync-skills" },
          readiness, Date.now(), verifyHandover,
          { "reserve-finish-trigger": "reserve", "settle-finish-trigger": "settle" }[command]);
        if (command === "sync-skills") {
          closeout = closeout.sync ? { ...closeout, cleanupAction: closeout.action, action: "sync-assessment", reason: null } :
            { ...closeout, action: "pause", reason: "SYNC_RELEASE_OR_CLOSEOUT_PENDING" };
        }
      } catch (error) {
        closeout = { schemaVersion: 1, action: "pause", reason: "FINISH_OBSERVATIONS_UNVERIFIED", detail: error.message,
          checkpoint: input.finishCheckpoint?.file ?? null, readback: input.finishRemote?.file ?? null,
          remoteWrites: false, profileWrites: false };
      }
      const id = closeout.identity;
      const base = closeoutStatus(input.change, closeout);
      return { ...closeout, status: decorateStatus(base, input, { policy: id, identity: id,
        implementation: id ? { workspace: id.workspace, branch: id.branch, head: id.candidate } : null },
      { closeout, evidence: closeout.readback, detail: closeout.detail,
        restrictions: { ...input.restrictions, keepWorktree: closeout.keepWorktree === true || input.restrictions?.keepWorktree === true } }) };
    }
    case "proposal": {
      try {
        const result = await assessProposal(input);
        const base = proposalStatus(input.change, result);
        return { ...result, status: decorateStatus(base, input, { policy: result.policy, implementation: result.workspace },
          { proposal: result, detail: result.reason }) };
      } catch (error) {
        return { action: "stop", reason: "PLANNING_OBSERVATIONS_UNVERIFIED", detail: error.message,
          status: failureStatus(input, error.message) };
      }
    }
    case "approval-card":
    case "record-approval-card":
    case "approval-reply": {
      try { return approvalCardCommand(command, input); }
      catch (error) {
        return { schemaVersion: 1, ok: false, error: error.message, status: failureStatus(input, error.message) };
      }
    }
    case "brief-continue": {
      const evaluation = inspectPolicy({ ...input, phase: "execute" });
      const { context } = evaluation;
      const { implementation: workspace } = reconcileWorkspace({ ...input, base: context.parent });
      need(workspace, "Brief continuation requires a registered workspace");
      const working = planningWorktree(workspace.workspace, context.change, Boolean(context.lowTouch));
      need(same(working.inputs, context.inputs) && (!context.lowTouch || same(working.modes, context.modes)),
        "Brief continuation requires exact frozen working inputs and modes");
      return briefAuthority(input, evaluation, workspace, "Brief continuation evidence is outside retained records");
    }
    case "policy": {
      const { context, policy, planDigest, goal } = inspectPolicy(input);
      const contentDigest = goal && context.plan && context.ok && policy.policyRevision === context.parent ?
        goalContractContentDigest(input.repo, context.plan, context.change, context.parent, context.target) : null;
      return { schemaVersion: 1, context, policy, planDigest, goalContractDigest: goal?.digest ?? null, contentDigest };
    }
    case "workspace": return reconcileWorkspace(input);
    case "pr-fix-range": {
      const range = prFixRange(input.repo, input.reviewedAncestor, input.head, input.acceptanceChild);
      return { range, postimages: committedPostimages(input.repo, input.head, [...range.files, ...(input.impacted ?? [])].sort()) };
    }
    case "preflight": {
      if (input.feasibility !== undefined) return deliveryFeasibility(input);
      let policy;
      try {
        if (input.plan) policy = inspectPolicy(input).policy;
      } catch { /* P7 reports blocked. */ }
      return checkedPreflight(input, policy);
    }
    case "handover": {
      const verified = await verifyHandover(input);
      return { schemaVersion: 1, verified: true, identity: verified.request.identity, state: verified.active?.state ?? verified.result.status,
        verdict: verified.result?.verdict ?? null, deliveryAccepted: false };
    }
    case "discovery": return discovery(input);
    case "run-harness": {
      const policy = policyContext(input);
      ancestor(input.repo, policy.plan, commit(input.repo, input.candidate));
      return runLocalHarness(input, policy);
    }
    case "external": return externalVerificationDecision(input);
    case "reserve-external": return reserveExternalRun(input);
    case "push-triggers": return pushTriggerDecision(input);
    case "ui": return uiAcceptanceDecision(input);
    case "decision":
    case "finish-readiness":
    case "checkpoint-relay":
    case "init":
    case "status": {
      const statusCommand = command === "status" || command === "init";
      if (statusCommand && input.finishCheckpoint && recovery?.publicationHold) {
        const blocked = deliveryStatus({ change: input.change, failure: true });
        return decorateStatus({ ...blocked, ...recovery, stopPredicate: "RECOVERY_PUBLICATION_HOLD" }, input);
      }
      if (statusCommand && (input.finishCheckpoint || !input.plan)) {
        const route = input.finishCheckpoint ? "finish" : input.proposal ? "proposal" : null;
        return recoveryStatus(route ? (await deliveryCommand(route, input, options)).status :
          decorateStatus(deliveryStatus({ change: input.change }), input), recovery);
      }
      const hasLineage = input.taskCompletion || input.prFixLineage;
      if (command === "finish-readiness" && hasLineage) {
        const { readiness } = await evaluateFinishReadiness(input, options);
        return readiness ?? missingCandidate(input.change, input.head);
      }
      const observationsOnly = statusCommand || command === "checkpoint-relay";
      let e;
      let completionReadiness;
      try {
        if (statusCommand && hasLineage) {
          ({ e, readiness: completionReadiness } = await evaluateFinishReadiness(input,
            { ...options, observationsOnly: true }));
        } else e = await deliveryEvaluation(observationsOnly && input.restrictions?.inspect === true ?
          { ...input, restrictions: { ...input.restrictions, inspect: false } } : input,
        { ...options, observationsOnly });
      } catch (error) {
        if (statusCommand) return recoveryStatus(failureStatus(input, error.message), recovery);
        throw error;
      }
      const { identity, decision, implementation } = e;
      if (command === "decision" && !e.policy.proposeToFreeze) return decisionOutput(e, null, recovery);
      const finish = completionReadiness ?? (e.candidateRequest &&
        (command === "finish-readiness" || decision.action === "accept-result") ?
        finishReadiness(e.candidateRequest, decision) : null);
      if (command === "finish-readiness") return finish ?? missingCandidate(identity.change, null);
      let closure;
      let snapshot = completionReadiness?.ready && (completionReadiness.taskCompletion || completionReadiness.prFixLineage) ?
        { ...e.snapshot, head: completionReadiness.head, tasksComplete: true } : e.snapshot;
      const closeout = input.closeout;
      if (closeout && closeout.expectedHead === input.head &&
          closeout.closureExpected?.archive?.endsWith(`-${identity.change}`)) {
        try {
          const checked = await evidenceCommand("assert-closeout", closeout);
          if (checked.ok && checked.assertions.some(({ predicate }) => predicate === "CLOSURE_PREDICATES_MET")) {
            const { context, policy } = e;
            // Retired candidates remain readable by ID from shared history.
            snapshot ??= { ...candidate({ repo: input.repo, base: context.parent, plan: context.plan, mode: policy.mode,
              target: context.target, head: input.head, change: context.change, "expect-plan": identity.planDigest }, false), change: context.change };
            if (snapshot.tasksComplete && !context.proofLevel) closure = { verified: true, change: identity.change, candidateSha: snapshot.head };
          }
        } catch { /* Incomplete retained readback cannot prove closure. */ }
      }
      const context = input.phaseBoundary?.verified === true && input.phaseBoundary.attempt === input.attempt?.id ?
        input.phaseBoundary.contextHint : null;
      const attempt = input.attempt ?? (e.delegation?.id ? { id: e.delegation.id.attempt } : null);
      let base = deliveryStatus({ ...e, change: identity.change, candidate: snapshot, finish, closure, context,
        handoff: e.handoff ?? e.delegation, attempt: { ...attempt, invalid: e.invalidHandover } });
      base = recoveryStatus(base, recovery);
      if (e.policy.conditions) base.conditions = e.policy.conditions;
      let checkpoint;
      let shortCard;
      let detail = decision.detail;
      try {
        const pending = checkpointPending(decision);
        if (input.checkpointFile) {
          need(!pending && (!attempt?.id || base.activeAttemptId === attempt.id && !e.handoff?.active && !e.delegation?.active) &&
            implementation && !implementation.dirty, "Checkpoint ownership or original settlement is unresolved");
          checkpoint = checkpointObservation(input, identity, implementation, attempt?.id, e.grant);
        }
        if (e.policy.proposeToFreeze && input.operator && base.state === "approval-pending" && !implementation?.dirty) {
          need(implementation && same(planningWorktree(implementation.workspace, identity.change, Boolean(e.context.lowTouch)).inputs, e.context.inputs),
            "Working planning inputs differ from the complete frozen bytes");
          shortCard = currentCard(input.operator, operatorIdentity(input, e, implementation), implementation.head);
        }
        if (command === "checkpoint-relay") return relayCheckpoint(input, checkpoint,
          pending || e.handoff?.active || e.delegation?.active, e.grant);
      } catch (error) {
        if (command === "checkpoint-relay") return { action: "preserve-predecessor", reason: "CHECKPOINT_RELAY_UNVERIFIED", detail: error.message };
        base = { ...base, state: "blocked", stopPredicate: "OPERATOR_EVIDENCE_UNVERIFIED",
          recommendedNextAction: { code: "RESOLVE_STOP", subject: base.change } };
        detail = error.message;
      }
      const status = decorateStatus(base, input, e, { checkpoint, shortCard, detail,
        evidence: e.authorityEvidence ?? shortCard?.file ?? input.checkpointFile?.file });
      return command === "decision" ? decisionOutput(e, status, recovery) : status;
    }
    default: throw new Error("Unknown delivery command");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runDeliveryCli(deliveryCommand, process.argv.slice(2));
}
