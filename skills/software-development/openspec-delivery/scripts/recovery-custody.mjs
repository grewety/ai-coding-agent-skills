// The Driver supplies observations from private operator custody. Never infer
// integration from a worktree file, or admit the change that installs the rule.
import { lstatSync } from "node:fs";
import path from "node:path";
import { git } from "./git-environment.mjs";
import { ancestor, commit, integratedPolicyContext, planning } from "./change-guard.mjs";
import { externalSelection } from "./delivery-preflight.mjs";
import { scopedPath } from "./evidence-retention.mjs";
import { repositoryRecords } from "./records-maintenance.mjs";
import { applyRecovery, directChange, need, same, sealedObservation, text } from "./operator-records.mjs";
import { recoverySpend } from "./policy-context.mjs";
import { inspectRecovery, recoveryCard, recoveryGate, reconcileRecoverySpend } from "./operator-recovery.mjs";

const publication = new Set(["finish-readiness", "finish-preflight", "finish", "continue", "reserve-finish-trigger",
  "archive-change", "push-triggers", "stamp-promoted-specs", "contribute", "renew-contribution", "sync-skills"]);
const local = new Set(["proposal", "decision", "status", "approval-card", "record-approval-card",
  "approval-reply", "brief-continue", "policy", "preflight", "init", "checkpoint-relay", "freeze"]);

function location(input, change) {
  const layout = input.recordsLayout ?? {};
  need(typeof layout === "object" && !Array.isArray(layout), "Invalid records layout");
  const request = { ...input, change };
  for (const key of ["repo", "change", "project", "configRoot", "recordsRoot", "cacheRoot", "hostConfig"]) {
    if (layout[key] === undefined) continue;
    need(request[key] === undefined || request[key] === layout[key], "Conflicting records layout: " + key);
    request[key] = layout[key];
  }
  const { records } = repositoryRecords(request);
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
  const grant = input.event?.grant;
  if (grant?.kind === "advance" || request.held.phase !== "planning") {
    need(original.goalFirstOptIn && (input.mode === undefined || input.mode === "goal-first"),
      "Source recovery requires integrated Goal-First policy");
  }
  const direct = grant?.kind === "advance" || grant?.route?.route === "direct-cli" || grant?.actions?.includes("review");
  if (original.lowTouch || direct || policy.ledgerRoot) {
    need(policy.ledgerRoot && policy.changeIdentity && policy.ledgerIdentity && policy.hostSha256,
      "Missing historical review ledger and host pins");
    return { custom: Boolean(original.lowTouch), spend: locked => {
      const { phase, candidate } = inspectRecovery(request);
      return recoverySpend(policy, { ...request.held, phase, candidate }, original.lowTouch ?? {},
        [input.repo, ledger, input.workspace].filter(Boolean), locked, request.trust.key.sha256);
    } };
  }
  return { custom: false };
}

// The revision selected by the operation is authoritative. A submitted
// acceptance is an additional assertion, never a substitute for reading Git.
function publicationRevision(command, input) {
  return ["archive-change", "stamp-promoted-specs"].includes(command) ? input.base :
    command === "push-triggers" ? input.candidate : input.head;
}

export function publicationInputs(command, input, custom) {
  const { repo, change } = input;
  let plan = input.plan;
  if (input.finishCheckpoint && ["continue", "finish", "sync-skills", "reserve-finish-trigger"].includes(command)) {
    const { identity } = sealedObservation(input.finishCheckpoint);
    need(identity?.repo === repo && identity.change === change && identity.candidate === input.head &&
      identity.plan && (!plan || plan === identity.plan), "Recovery finish checkpoint differs from publication");
    plan = identity.plan;
  }
  const revision = publicationRevision(command, input);
  need(!input.openspecStore && typeof revision === "string", "Missing native recovery publication revision");
  const head = commit(repo, revision);
  if (command === "push-triggers") {
    need(git(repo, "ls-tree", "-d", "--name-only", head, "--", `openspec/changes/${change}`).trim(),
      "Archived closure candidates require checkpoint-based finish on the implementation head");
  }
  const actual = planning(repo, head, change, custom);
  let inputs = actual.inputs;
  if (plan && plan !== head) {
    const frozen = commit(repo, plan);
    ancestor(repo, frozen, head);
    const approved = planning(repo, frozen, change, custom);
    // The planning digest normalizes only native checkbox progress.
    need(actual.digest === approved.digest, "Publication planning bytes differ from the frozen plan");
    inputs = approved.inputs;
  }
  if (input.reviewAcceptance) need(same(input.reviewAcceptance.inputs, inputs),
    "Publication acceptance differs from committed planning inputs");
  return inputs;
}

function publicationCandidate(command, input, custom, reviewed) {
  const head = publicationRevision(command, input);
  if (!reviewed || head === reviewed) return head;
  const { repo, change } = input;
  const tasks = `openspec/changes/${change}/tasks.md`;
  if (!directChange(repo, reviewed, head, [tasks])) return head;
  const prior = planning(repo, reviewed, change, custom);
  const next = planning(repo, head, change, custom);
  need(prior.digest === next.digest && prior.taskStates.every(({ checked }, i) =>
    !checked || next.taskStates[i].checked), "Publication child changed more than native task progress");
  return reviewed;
}

export function externalRequest(input) {
  return { ...input, repo: input.repo ?? scopedPath(process.cwd()) };
}

export function recoveryBoundary(command, input) {
  if (command === "finish-readiness" && input.directEdit) {
    const nested = input.directEdit;
    need(!input.change || input.change === nested.change, "Conflicting direct-edit change");
    input = { ...input, ...nested, operatorRecovery: input.operatorRecovery ?? nested.operatorRecovery };
  }
  const request = input.operatorRecovery;
  if (command === "recovery" && !request) return recoveryCard(input.held, input.additions);
  if (!publication.has(command) && !local.has(command) && !["recovery", "record-recovery"].includes(command)) return;
  if (command === "push-triggers" && (!text(input.repo) || !text(input.change))) {
    return { action: "stop", reason: "RECOVERY_CUSTODY_UNVERIFIED" };
  }
  if (externalSelection(input) || command === "contribute" || command === "renew-contribution") {
    input = externalRequest(input);
  }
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
  const { spend, custom } = verifyRule(input, request, ledger);
  if (command === "record-recovery") {
    if (["settle", "repair", "close"].includes(input.event?.kind)) {
      need(input.observation && same(sealedObservation(input.observation), input.event),
        "Missing or mismatched retained recovery observation");
    }
    const { repo, observation, finishCheckpoint, finishRemote } = input;
    const grant = input.event?.grant;
    if (grant?.kind === "advance" && grant.phase === "implementation") {
      const prior = inspectRecovery(request);
      if (grant.candidate !== prior.candidate) {
        ancestor(repo, prior.candidate, commit(repo, grant.candidate));
        need(same(planning(repo, grant.candidate, change, custom).inputs, prior.inputs),
          "Initial implementation candidate changed planning inputs");
      }
    }
    const result = applyRecovery(request, input.event, spend && (() => spend(true)),
      { repo, custom, observation, finishCheckpoint, finishRemote });
    return { head: result.head, pending: result.pending, assessment: result.assessment,
      open: result.obligations.map(item => item.finding.id), authorized: false };
  }
  const state = inspectRecovery(request);
  if (command === "recovery") {
    const observed = !request.offline && spend ? spend(false) : state.spend;
    const balances = observed ? reconcileRecoverySpend(request.held, state, observed) : state;
    const unknown = request.offline && state.openingUnknown ?
      (observed.usage.runTokens ? ["rounds", "runTokens"] : ["rounds"]) : [];
    const card = recoveryCard({ ...request.held, ...balances }, input.additions,
      request.offline ? request.observedAt : Date.now(), unknown);
    const open = state.obligations.map(item => item.finding.id);
    return { ...card, spend: unknown.length ? null : observed, head: state.head, candidate: state.candidate, pending: state.pending, open, assessment: state.assessment,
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
    const inputs = publicationInputs(command, input, custom);
    const archive = ["archive-change", "stamp-promoted-specs"].includes(command);
    if (archive && state.integration) need(input.base === state.integration.integrated,
      "Archive base differs from authenticated integration");
    const candidate = archive && state.integration ? state.integration.candidate :
      publicationCandidate(command, input, custom, state.candidate);
    recoveryGate(request, "publish", inputs, { candidate });
    need(!input.reviewAcceptance?.conditions && !input.approval?.conditions && !input.grant?.conditions, "Conditional plan cannot publish");
  }
  const open = state.obligations.map(item => item.finding.id);
  const observation = { open, publicationHold: Boolean(open.length || state.repair) };
  if (command === "status" || command === "init") return observation;
  if (state.obligations.length) {
    need(command !== "brief-continue" && !input.delegation, "Conditional work requires explicit local approval");
    if (state.phase === "planning" && input.plan && command !== "proposal") {
      need(input.reviewAcceptance?.action === "conditional-local" &&
        same(input.reviewAcceptance.inputs, state.inputs), "Open findings require conditional proof");
    }
  }
  if (command === "decision") return observation;
}
