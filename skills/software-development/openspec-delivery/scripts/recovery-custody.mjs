// The Driver supplies observations from private operator custody. Never infer
// integration from a worktree file, or admit the change that installs the rule.
import { lstatSync } from "node:fs";
import path from "node:path";
import { ancestor, integratedPolicyContext } from "./change-guard.mjs";
import { repositoryRecords } from "./records-maintenance.mjs";
import { applyRecovery, need, same, sealedObservation } from "./operator-records.mjs";
import { recoverySpend } from "./policy-context.mjs";
import { inspectRecovery, recoveryCard, recoveryGate, reconcileRecoverySpend } from "./operator-recovery.mjs";

const publication = new Set(["finish-readiness", "finish-preflight", "finish", "reserve-finish-trigger",
  "archive-change", "push-triggers", "stamp-promoted-specs", "contribute", "renew-contribution", "sync-skills"]);
const local = new Set(["proposal", "decision", "status", "approval-card", "record-approval-card",
  "approval-reply", "brief-continue", "policy", "preflight", "continue", "init", "checkpoint-relay", "freeze"]);

function location(input, change) {
  const { records } = repositoryRecords({ ...input, change });
  return path.join(records, "recovery", change);
}

function verifyRule(input, request, ledger) {
  const { policy } = request.trust;
  need(request.trust.ledger === ledger && request.held.change === input.change && !input.recovery &&
    !input.legacy && !input.revision?.operatorRecovery && input.target && input.repo,
  "Different recovery custody or competing authority");
  const acceptance = sealedObservation(request.integrationEvidence);
  need(request.integrationEvidence.sha256 === policy.independentAcceptance &&
    acceptance.verified === true && acceptance.independent === true && acceptance.accepted === true &&
    acceptance.change === policy.sourceChange && acceptance.change !== input.change &&
    acceptance.revision === policy.revision && acceptance.integration === policy.integration &&
    acceptance.originalReplay === policy.originalReplay && acceptance.mapping === policy.mapping,
  "Missing independent recovery policy acceptance or historical mapping");
  const original = integratedPolicyContext(input.repo, policy.parent, input.target);
  const integrated = integratedPolicyContext(input.repo, policy.revision, policy.integration);
  ancestor(input.repo, policy.integration, input.target);
  const marker = "<!-- openspec-operator-recovery: v1 -->";
  const rules = integrated.contractMarkers.filter(line => line.startsWith("<!-- openspec-operator-recovery:"));
  need(rules.length === 1 && rules[0] === marker,
    "Recovery policy is not independently integrated");
  if (original.lowTouch) {
    need(policy.ledgerRoot && policy.changeIdentity && policy.ledgerIdentity && policy.hostSha256,
      "Missing historical review ledger and host pins");
    return locked => recoverySpend(policy, request.held, original.lowTouch,
      [input.repo, ledger, input.workspace].filter(Boolean), locked);
  }
}

export function recoveryBoundary(command, input) {
  const request = input.operatorRecovery;
  if (command === "recovery" && !request) return recoveryCard(input.held, input.additions);
  if (!publication.has(command) && !local.has(command) && !["recovery", "record-recovery"].includes(command)) return;
  const change = input.change ?? input.directEdit?.change;
  if (!request) {
    need(!input.reviewAcceptance?.conditions && !input.approval?.conditions && !input.grant?.conditions,
      "Recovery history required for conditional work");
    if (!change || !input.repo || typeof change !== "string") {
      need(command !== "record-recovery", "Missing recovery custody");
      return;
    }
  }
  need(change && input.repo, "Missing recovery change or repository");
  const ledger = location(input, change);
  if (!request) {
    need(!lstatSync(ledger, { throwIfNoEntry: false }) && command !== "record-recovery",
    "Recovery history required for this change");
    return;
  }
  const spend = verifyRule(input, request, ledger);
  if (command === "record-recovery") {
    if (["settle", "repair", "close"].includes(input.event?.kind)) {
      need(input.observation && same(sealedObservation(input.observation), input.event),
        "Missing or mismatched retained recovery observation");
    }
    const result = applyRecovery(request, input.event, spend && (() => spend(true)));
    return { head: result.head, pending: result.pending, assessment: result.assessment,
      open: result.obligations.map(item => item.finding.id), authorized: false };
  }
  const state = inspectRecovery(request);
  if (command === "recovery") {
    const observed = !request.offline && spend ? spend(false) : state.spend;
    const balances = observed ? reconcileRecoverySpend(request.held, state, observed) : state;
    const card = recoveryCard({ ...request.held, ...balances }, input.additions,
      request.offline ? request.observedAt : Date.now());
    const open = state.obligations.map(item => item.finding.id);
    return { ...card, spend: observed, head: state.head, pending: state.pending, open, assessment: state.assessment,
      report: card.report + "\nOpen findings " + open.join(", ") + "\nPending " + (state.pending ?? "none") };
  }
  need(!request.offline && !state.pending, "Historical or unsettled recovery evidence cannot admit work");
  if (request.held.phase === "planning") {
    need(command !== "brief-continue", "Planning recovery requires explicit reapproval");
    if (state.amendment && input.plan && command === "decision" && input.deliveryPhase === "dispatch") {
      const alignment = sealedObservation(input.alignment);
      need(alignment.verified === true && alignment.plan === input.plan && alignment.change === change &&
        alignment.implementation === state.amendment.implementation && same(alignment.inputs, state.inputs) &&
        ["isolated", "reconciled"].includes(alignment.status), "Prior implementation alignment missing");
    }
  }
  if (publication.has(command)) {
    recoveryGate(request, "publish", input.reviewAcceptance?.inputs ?? state.inputs);
    need(!input.reviewAcceptance?.conditions && !input.approval?.conditions && !input.grant?.conditions, "Conditional plan cannot publish");
  }
  if (state.obligations.length) {
    need(command !== "brief-continue" && !input.delegation, "Conditional work requires explicit local approval");
    if (input.plan && command !== "proposal") {
      need(input.reviewAcceptance?.action === "conditional-local" &&
        same(input.reviewAcceptance.inputs, state.inputs), "Open findings require conditional proof");
    }
  }
}
