#!/usr/bin/env node
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFile, execFileSync } from "node:child_process";
import os from "node:os";
import { parseArgs, promisify } from "node:util";
import { ancestor, candidate, checkoutObservation, commit, draftPolicyContext, goalSnapshot, integratedPolicyContext, planning, planningWorktree, policyContext, prFixRange, proveTaskCompletion, committedPostimages, committedDocument } from "./change-guard.mjs";
import { reconcileWorkspace, sourceObservation, workspacePreview } from "./change-workspace.mjs";
import { contractChangePaths, resolveDeliveryPolicy, workerContinuationDecision } from "./delivery-policy.mjs";
import { deliveryDecision, goalContractIdentity, readGoalContract, withinScope } from "./delivery-control.mjs";
import { deliveryStatus, preflight } from "./delivery-status.mjs";
import { captureCommand, evidenceCommand } from "./evidence-cli.mjs";
import { gitEnvironment } from "./git-environment.mjs";
import { maxCommands, readBounded, readJson, scopedPath, separate, sha256, stableJson, verifyChildGatePolicy, verifyGateBundle } from "./evidence-retention.mjs";
import { planningLayout } from "./planning-inventory.mjs";
import { finishPrFixReadiness, finishReadiness } from "./finish-readiness.mjs";
import { discovery, externalVerificationDecision, pushTriggerDecision, reserveExternalRun, uiAcceptanceDecision } from "./external-verification.mjs";
import { readDelegation, verifyPairedReview, verifyWorkerScope } from "./delegated-delivery.mjs";
import { proposalInput, charterObservation, proposalFreeze } from "./operator-planning.mjs";
import { cardDisplay, currentCard, narrowRestrictions, observed, recordCard, recordReply,
  readPlanningFeedback, readSeparateGrant, readShortAuthority, same, sealedObservation, verifyShortRoles } from "./operator-records.mjs";
import { checkpointObservation, operatorStatus, relayCheckpoint, resumeCheckpoint } from "./operator-status.mjs";
import { runLocalHarness } from "./local-harness.mjs";
import { readPrFixBundle } from "./pr-fix-lineage.mjs";
import { protectedFinish, verifyReviewHostHarness } from "./protected-finish.mjs";
import { reviewProofMatches } from "./low-touch-policy.mjs";

export { verifyChildGatePolicy } from "./evidence-retention.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const runFile = promisify(execFile);
const watchSha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

// This observes an already existing PR. It never starts checks or changes remote state.
export async function watchPullRequest(input, { observe = observePullRequest, now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  const { repository, number, head, timeoutMs, intervalMs } = input;
  need(typeof repository === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) &&
    Number.isSafeInteger(number) && number > 0 && watchSha(head), 'Invalid PR identity');
  need(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 600000 &&
    Number.isSafeInteger(intervalMs) && intervalMs >= 1000 && intervalMs <= 60000, 'Invalid finite watch bounds');
  const deadline = now() + timeoutMs;
  let observations = 0;
  for (;;) {
    const remaining = deadline - now();
    if (remaining <= 0) return { schemaVersion: 1, state: 'timeout', repository, number, head, observations };
    let result;
    try { result = await observe({ repository, number, timeoutMs: Math.min(remaining, 30000) }); }
    catch (error) { return { schemaVersion: 1, state: 'unverified', repository, number, head, observations, detail: String(error.message) }; }
    observations++;
    if (now() >= deadline) return { schemaVersion: 1, state: 'timeout', repository, number, head, observations };
    if (!result || !watchSha(result.head) || !Array.isArray(result.checks))
      return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.head !== head) return { schemaVersion: 1, state: 'changed-head', repository, number, head, observedHead: result.head, observations };
    if (!['OPEN', 'CLOSED', 'MERGED'].includes(result.prState)) return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.prState !== 'OPEN') return { schemaVersion: 1, state: 'closed', repository, number, head, observations, prState: result.prState };
    if (!result.checks.length || result.checks.some((check) => !['pending', 'success', 'failure'].includes(check)))
      return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.checks.includes('failure')) return { schemaVersion: 1, state: 'failure', repository, number, head, observations };
    if (result.checks.every((check) => check === 'success')) return { schemaVersion: 1, state: 'complete', repository, number, head, observations };
    const delay = Math.min(intervalMs, Math.max(0, deadline - now()));
    if (delay) await sleep(delay);
  }
}

async function observePullRequest({ repository, number, timeoutMs }) {
  const { stdout } = await runFile('gh', ['pr', 'view', String(number), '--repo', repository, '--json', 'headRefOid,state,statusCheckRollup'],
    { timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true });
  const value = JSON.parse(stdout);
  need(Array.isArray(value.statusCheckRollup), 'Missing check rollup');
  const checks = value.statusCheckRollup.map((item) => {
    if (item.__typename === 'StatusContext') return ({ SUCCESS: 'success', FAILURE: 'failure', ERROR: 'failure', PENDING: 'pending', EXPECTED: 'pending' })[item.state];
    if (item.__typename !== 'CheckRun') return undefined;
    if (item.status !== 'COMPLETED') return ['QUEUED', 'IN_PROGRESS', 'PENDING', 'WAITING', 'REQUESTED'].includes(item.status) ? 'pending' : undefined;
    return ({ SUCCESS: 'success', FAILURE: 'failure', CANCELLED: 'failure', TIMED_OUT: 'failure', ACTION_REQUIRED: 'failure', STARTUP_FAILURE: 'failure', STALE: 'failure' })[item.conclusion];
  });
  return { head: value.headRefOid, prState: value.state, checks };
}

const sha = value => typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const hash = value => sha256(stableJson(value));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: gitEnvironment(process.env), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const seal = payload => ({ ...payload, wrapperSha256: hash(payload) });

// Every command gets its own clone and scratch home. This isolates filesystem
// output; it is not an OS sandbox or evidence of network/process containment.
function snapshot(repo, head, root, index) {
  const dir = path.join(root, `gate-${index}`);
  const home = path.join(root, `home-${index}`);
  mkdirSync(home, { mode: 0o700 });
  git(root, 'clone', '--quiet', '--no-hardlinks', '--no-local', '--', repo, dir);
  git(dir, 'checkout', '--quiet', '--detach', head);
  const initial = checkoutObservation(dir, head, { detached: true });
  return { dir, home, initial };
}

export async function captureGateBundle(request, { prepareSnapshot = snapshot } = {}) {
  const { repo, head, gates, output, generated = [], execution = 'parallel' } = request;
  scopedPath(repo); scopedPath(output, true);
  need(separate(repo, output) && sha(head) && ['parallel', 'sequential'].includes(execution) &&
    Array.isArray(gates) && gates.length > 0 && gates.length <= maxCommands &&
    gates.every(g => Array.isArray(g.argv) && g.argv.length && g.argv.every(a => typeof a === 'string' && !a.includes('\0')) &&
      Number.isSafeInteger(g.timeoutMs) && g.timeoutMs > 0 && g.timeoutMs <= 3600000), 'Invalid gate capture request');
  const tree = git(repo, 'rev-parse', `${head}^{tree}`);
  let identity = null;
  if (request.plan !== undefined) {
    const checked = candidate({ ...request, 'expect-plan': request.planDigest }, false);
    need(checked.tree === tree, 'Candidate tree mismatch');
    identity = { implementation: repo, change: request.change, plan: request.plan, planDigest: checked.planDigest, mode: request.mode ?? 'task-guided' };
  }
  need(git(repo, 'rev-parse', `${head}^{commit}`) === head, 'Revision must be an exact commit SHA');
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'delivery-gates-')));
  let mode = execution;
  let snapshots = [];
  try {
    if (mode === 'parallel') {
      try { snapshots = gates.map((_, i) => prepareSnapshot(repo, head, root, i)); }
      catch {
        // Discard every prepared tree before attempting the complete sequential route.
        rmSync(root, { recursive: true, force: true });
        mkdirSync(root, { mode: 0o700 });
        mode = 'sequential'; snapshots = [];
      }
    }
    const run = async (spec, i) => {
      let snap;
      try {
        snap = snapshots[i] ?? snapshot(repo, head, root, i);
        need(snap.initial.tree === tree, 'Snapshot tree mismatch');
        const env = { ...process.env, HOME: snap.home, TMPDIR: snap.home, TMP: snap.home, TEMP: snap.home,
          XDG_CACHE_HOME: path.join(snap.home, 'cache'), XDG_CONFIG_HOME: path.join(snap.home, 'config') };
        const record = await captureCommand({ ...spec, cwd: snap.dir, revision: head, scope: 'gate', environmentScope: 'isolated-snapshot', env });
        const final = checkoutObservation(snap.dir, head, { detached: true, generated });
        return { checkout: snap.dir, initial: snap.initial, final, record };
      } catch (error) { return { checkout: snap?.dir ?? null, initial: snap?.initial ?? null, final: null, record: null, error: error.message }; }
    };
    const results = mode === 'parallel' ? await Promise.all(gates.map(run)) : [];
    if (mode === 'sequential') for (let i = 0; i < gates.length; i++) results.push(await run(gates[i], i));
    // Recheck every tree after all parallel commands settle, not only on each exit.
    if (mode === 'parallel') for (let i = 0; i < results.length; i++) {
      try { results[i].final = checkoutObservation(snapshots[i].dir, head, { detached: true, generated }); }
      catch (error) { results[i].final = null; results[i].error = error.message; }
    }
    const bundle = seal({ schemaVersion: 1, kind: 'exact-gate-bundle', head, tree, identity, generated, execution: mode, gates, results });
    let passed = false;
    try { passed = verifyGateBundle(bundle, { head, tree, gates }).passed; } catch { /* Retain incomplete results as failure. */ }
    const bytes = Buffer.from(`${JSON.stringify(bundle)}\n`);
    writeFileSync(output, bytes, { flag: 'wx', mode: 0o600 });
    return { ok: passed, head, execution: mode, output, fileSha256: sha256(bytes), wrapperSha256: bundle.wrapperSha256 };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

// Proof remains governed by the existing candidate/plan and native task guard.
export function verifyCheckboxInheritance({ parentBundle, expectedParent, parentGates, childBundle, childGates, candidate, acceptedTaskIds }) {
  need(expectedParent !== candidate.head, 'Parent and child must differ');
  const parent = verifyGateBundle(parentBundle, { head: expectedParent, gates: parentGates, tree: git(candidate.repo, 'rev-parse', `${expectedParent}^{tree}`) });
  need(parent.passed, 'Parent full gates did not pass');
  const required = [['openspec', 'validate', '--all', '--strict'], ['npm', 'run', 'validate:openspec', '--', '--require-issue']];
  need(stableJson(childGates.map(g => g.argv)) === stableJson(required), 'Incorrect checkbox-child gate inventory');
  const child = verifyGateBundle(childBundle, { head: candidate.head, gates: childGates, tree: git(candidate.repo, 'rev-parse', `${candidate.head}^{tree}`) });
  need(child.passed, 'Child gates did not pass');
  const proof = proveTaskCompletion(candidate, expectedParent, acceptedTaskIds);
  return { ok: true, ...proof, parentGate: parent.reference, childGate: child.reference };
}

const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function retainedJson({ file, sha256: expected }) {
  const bytes = readBounded(file);
  need(digest(expected) && sha256(bytes) === expected, "Retained observation file identity mismatch");
  return JSON.parse(utf8.decode(bytes));
}

function inspectPolicy(input) {
  const { repo, change, plan, parent, target, selection, declaredContractPaths, deliveryBoundary,
    contractDesignations = [], phase = "execute", legacy, recovery, orchestrationAvailable, reviewAcceptance } = input;
  const draft = ["draft", "freeze"].includes(phase) && !plan;
  const context = draft ? draftPolicyContext({ repo, change, parent, target, draftHead: input.draftHead }) :
    policyContext({ repo, change, plan, target }, { allowUnintegratedParent: phase === "execute" && Boolean(legacy || recovery) });
  const policy = resolveDeliveryPolicy({ phase, context, selection: { ...selection, goalFirst: context.goalFirstOptIn },
    contractPaths: contractChangePaths({ declared: [], changed: context.changedPaths, designations: contractDesignations }),
    declaredContractPaths, deliveryBoundary, legacy, recovery, orchestrationAvailable, reviewAcceptance });
  let goal = null;
  if (policy.mode === "goal-first") {
    if (draft) {
      const relative = `${planningLayout(change).directory}/proposal.md`;
      const proposal = readBounded(path.join(repo, relative), 4 * 1024 * 1024);
      need(sha256(proposal) === context.inputs[relative], "Draft proposal changed after inventory");
      const { inputs, taskCount, customPlanning, modes, normalizedTasksSha256 } = context;
      const fields = { contract: readGoalContract(utf8.decode(proposal)), inputs, taskCount, customPlanning, modes, normalizedTasksSha256 };
      goal = { ...fields, digest: goalContractIdentity({ change, policyRevision: policy.policyRevision, ...fields }) };
    } else goal = goalSnapshot(repo, plan, change, policy.policyRevision);
  }
  return { policy, context, goal, planDigest: draft ? null : goal?.digest ?? context.planDigest };
}

function operatorIdentity(input, { context, policy, planDigest }, workspace) {
  need(workspace && observed(input.repositoryObservation) && input.repositoryObservation.repo === input.repo &&
    typeof input.repositoryObservation.repository === "string" && input.repositoryObservation.repository.trim(),
  "Missing verified repository identity or registered dedicated workspace");
  return { repo: input.repo, repository: input.repositoryObservation.repository, change: context.change,
    mode: policy.mode, policyRevision: policy.policyRevision, workspace: workspace.workspace,
    branch: workspace.branch, plan: context.plan, planDigest, inputs: context.inputs };
}

async function assessProposal(input) {
  const parent = integratedPolicyContext(input.repo, input.parent, input.target);
  const proposal = proposalInput(input, parent);
  need(["prepare", "assess", "correct"].includes(input.proposal.phase), "Unknown proposal phase");
  if (input.proposal.phase === "prepare") return { action: "prepare-native-draft", proposal,
    workspace: workspacePreview("prepare", { ...input, base: parent.parent }) };
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: parent.parent });
  need(workspace, "Prepare and verify the registered draft workspace before native scaffolding");
  let revision;
  if (input.revision) {
    const previous = inspectPolicy({ ...input, reviewAcceptance: input.revision.reviewAcceptance,
      plan: input.revision.plan, phase: "execute" });
    need(previous.context.parent === parent.parent && previous.policy.proposeToFreeze, "Revision crosses the inherited integrated policy");
    revision = { ...readPlanningFeedback(input.revision.operator, operatorIdentity(input, previous, workspace), workspace.head),
      inputs: previous.context.inputs };
  }
  need(workspace.head === (revision?.plan ?? parent.parent), "Draft HEAD differs from the integrated parent or recorded predecessor");
  const request = { ...input, repo: workspace.workspace, plan: undefined, phase: "draft", draftHead: revision?.plan };
  const restrictions = revision ? narrowRestrictions(revision.restrictions, input.restrictions) : input.restrictions;
  const revisionProposal = { ...proposal, revision, draftOnly: proposal.draftOnly || restrictions?.noCommits === true };
  const evaluation = inspectPolicy(request);
  const { context, policy } = evaluation;
  const charterRequired = policy.approachPolicy === "charter-v1" && (policy.requireApproachReview || proposal.reviewRequested);
  if (input.proposal.phase === "correct" || charterRequired && input.charter) {
    need(charterRequired, "Charter corrections require selected charter-v1 policy");
    const charter = await charterObservation(input, context, revisionProposal, workspace);
    const after = inspectPolicy(request);
    need(same(context.inputs, after.context.inputs), "Complete draft planning inventory changed during charter verification");
    if (input.proposal.phase === "correct") return { ...charter, proposal, workspace, policy };
    return proposalFreeze({ input, context: after.context, policy, proposal: revisionProposal, workspace, charter });
  }
  const result = proposalFreeze({ input: charterRequired ? { ...input, reviewAcceptance: null } : input,
    context, policy, proposal: revisionProposal, workspace });
  return result;
}

function approvalCardCommand(command, input) {
  const evaluation = inspectPolicy({ ...input, phase: "execute" });
  const { context, goal, policy } = evaluation;
  need(policy.proposeToFreeze, "Integrated plan parent has not selected short approval cards");
  const { implementation: workspace } = reconcileWorkspace({ ...input, base: context.parent });
  const identity = operatorIdentity(input, evaluation, workspace);
  need(!workspace.dirty && workspace.head === identity.plan, "Frozen checkout must be clean and at the exact plan SHA");
  need(same(planningWorktree(workspace.workspace, identity.change, Boolean(context.lowTouch)).inputs, identity.inputs),
    "Working planning inputs differ from the complete frozen bytes");
  if (command === "approval-reply") return recordReply(input.operator, identity, workspace.head);
  const freeze = sealedObservation(input.freeze);
  need(freeze.action === "freeze-ready" && freeze.change === context.change && freeze.policyRevision === context.parent &&
    freeze.policy?.mode === policy.mode && freeze.workspace?.workspace === workspace.workspace &&
    freeze.workspace?.branch === workspace.branch && freeze.workspace?.head === (freeze.proposal?.revision?.plan ?? context.parent) &&
    freeze.proposal?.draftOnly === false && same(freeze.inputs, context.inputs) && (!context.lowTouch || same(freeze.modes, context.modes)) &&
    context.changedPaths.length > 0 && context.changedPaths.every((file) => Object.hasOwn(context.inputs, file)),
  "Frozen commit differs from the validated plan-only freeze observation");
  const summary = input.cardSummary;
  if (goal) {
    need(summary.outcome === goal.contract.outcome && same(summary.gates, goal.contract.gates) &&
      same(summary.exclusions, goal.contract.nonGoals), "Displayed summary differs from the frozen Goal Contract");
    if (summary.local) need(summary.local.budgets?.minutes <= goal.contract.budgets.minutes &&
      summary.local.budgets?.corrections <= goal.contract.budgets.corrections &&
      summary.local.stop === goal.contract.localAuthority.stop && (!summary.local.commits || goal.contract.localAuthority.commits),
    "Displayed grant exceeds the frozen Goal Contract");
  } else {
    need(observed(input.cardScope) && input.cardScope.planDigest === identity.planDigest &&
      same(input.cardScope.summary, summary), "Missing verified frozen Task-Guided scope and gate readback");
  }
  if (summary.local) verifyShortRoles(summary.local.roles, input.roleBindings);
  return command === "approval-card" ? cardDisplay(input.operator, identity, summary) :
    recordCard(input.operator, identity, summary, workspace.head, freeze.proposal?.revision?.plan);
}

async function companion(entry, filename) {
  const selected = scopedPath(entry.verifier);
  need(path.basename(selected) === filename && digest(entry.verifierSha256) &&
    sha256(readBounded(selected, 1024 * 1024)) === entry.verifierSha256, "Companion verifier identity mismatch");
  return import(pathToFileURL(selected).href);
}

function candidateReviewProof({ result, coverage, proofLevel }, expectation) {
  return { proofLevel, coverage, reviewedHead: result.identity.candidate, reviewedPlan: result.identity.plan,
    reviewedPlanDigest: result.identity.planDigest, statusSha256: expectation.statusSha256,
    reference: result.report.sha256, session: result.runtime.session,
    zeroWaiver: result.status === "completed" && result.verdict === "no_findings" &&
      result.nativeVerdict === "Verdict: No findings" && result.findings.length === 0 &&
      result.coverageLimitations.length === 0 && result.waivers === undefined };
}

export async function verifyHandover(input, pinnedReviewCommand) {
  if (input.kind === "review-candidate") {
    const reviewCommand = pinnedReviewCommand ?? (await companion(input, "review-candidate.mjs")).reviewCommand;
    const { request, expect, exportDirectory, output } = input;
    const requestBytes = readBounded(request, 1024 * 1024);
    need(digest(input.requestFileSha256) && sha256(requestBytes) === input.requestFileSha256,
      "Reviewer request file identity mismatch");
    const requestRecord = JSON.parse(utf8.decode(requestBytes));
    const expectBytes = readBounded(expect, 1024 * 1024);
    if (input.expectFileSha256 !== undefined) {
      need(digest(input.expectFileSha256) && sha256(expectBytes) === input.expectFileSha256, "Reviewer expectation file identity mismatch");
    }
    const expectation = JSON.parse(utf8.decode(expectBytes));
    need(requestRecord.mode === "candidate" && expectation.requestSha256 === sha256(`${stableJson(requestRecord)}\n`),
      "Expected independently retained candidate review request");
    const verified = await reviewCommand(["--verify", "--request", request, "--expect", expect, "--export", exportDirectory, "--output", output]);
    need(verified.phase === "complete" && verified.result?.identity?.role === "reviewer" &&
      stableJson(requestRecord.worker.identity) === stableJson(verified.result.identity) &&
      verified.result.runtime?.session === requestRecord.session &&
      verified.sessions?.[expectation.schemaVersion === 2 ? 0 : 1] === requestRecord.session &&
      (expectation.schemaVersion !== 2 || digest(input.expectFileSha256) &&
        verified.transport === "direct-cli" && ["whole-file", "receipt-only"].includes(verified.coverage)) &&
      readBounded(request, 1024 * 1024).equals(requestBytes) && readBounded(expect, 1024 * 1024).equals(expectBytes),
    "Reviewer request or runtime identity differs from its handover");
    need(verified.proofLevel === expectation.proofLevel &&
      (!expectation.proofLevel || verified.proofComplete === true && digest(expectation.statusSha256)),
    "Sealed review proof differs from its independent expectation");
    const reviewProof = expectation.proofLevel ? candidateReviewProof(verified, expectation) : undefined;
    return { ...verified, ...(reviewProof ? { reviewProof } : {}), request: requestRecord.worker, reviewSnapshot: requestRecord.snapshot,
      reviewPolicyBinding: requestRecord.policy, reviewConfigurationSha256: expectation.configurationSha256,
      reviewExplicitBinding: expectation.explicit, reviewGenerator: expectation.generator,
      reviewTransport: verified.transport, reviewCoverage: verified.coverage, reviewRuntime: expectation.runtime,
      reviewAttachments: requestRecord.attachments,
      reviewHarnessReferenceSha256: expectation.harness === undefined ? undefined : sha256(stableJson(expectation.harness)),
      reviewStatusSha256: expectation.statusSha256 };
  }
  const { readClosed, readHandoff, requestBytes, validateRequest } = await companion(input, "worker-handoff.mjs");
  const { expected, runtime } = input;
  if (input.kind === "active-attempt") {
    validateRequest(expected.request);
    const identity = expected.request.identity;
    const directory = scopedPath(expected.directory);
    need(expected.request.evidenceRoots.includes(directory) && input.activeFile === path.join(directory, "active.json"),
      "Active attempt is outside its retained evidence root");
    const req = await readClosed(path.join(directory, "request.md"), 1024 * 1024, true);
    need(sha256(req) === expected.requestSha256 && req.equals(requestBytes(expected.request)), "Active request identity mismatch");
    const bytes = await readClosed(input.activeFile, 1024 * 1024, true);
    need(sha256(bytes) === input.activeSha256, "Active observation seal mismatch");
    const active = JSON.parse(utf8.decode(bytes));
    need(active.schemaVersion === 1 && active.kind === "active-attempt-observation" &&
      ["working", "waiting"].includes(active.state) &&
      stableJson(active.identity) === stableJson(identity) && active.requestSha256 === expected.requestSha256 &&
      active.session === runtime?.session && typeof active.session === "string" && active.session.length > 0 &&
      active.session !== expected.request.authority.orchestrator &&
      (identity.role === "implementer" || (runtime.readOnly === true && active.session !== identity.implementerSession &&
        active.session !== expected.request.authority.authorSession)), "Active observation identity or provenance mismatch");
    return { request: expected.request, active, deliveryAccepted: false };
  }
  need(input.kind === "portable-role", "Unknown handover route");
  return { ...await readHandoff({ expected, runtime }), request: expected.request };
}

function nativeGroups(input, evaluation, workspace) {
  const record = input.taskGuidance;
  if (evaluation.policy.mode !== "task-guided" || !record) return undefined;
  need(record.verified === true && typeof record.reference === "string" && record.reference &&
    record.planDigest === evaluation.context.planDigest && Array.isArray(record.groups), "Unverified frozen task guidance");
  const { plan, change } = evaluation.context;
  const { taskStates } = planning(input.repo, plan, change, Boolean(evaluation.context.lowTouch));
  const head = workspace?.head ?? plan;
  const current = planning(workspace?.workspace ?? input.repo, head, change, Boolean(evaluation.context.lowTouch));
  need(current.digest === record.planDigest && stableJson(taskStates.map((task) => task.id)) ===
    stableJson(record.groups.flatMap((group) => group.taskIds)) && taskStates.every((task) => task.id) &&
    new Set(taskStates.map((task) => task.id)).size === taskStates.length, "Frozen task guidance does not cover native tasks in order");
  const states = new Map(current.taskStates.map(({ id, checked }) => [id, checked]));
  return record.groups.map((group) => {
    const { taskIds } = group;
    need(Array.isArray(taskIds) && taskIds.length > 0 && Array.isArray(group.gates) && group.gates.length > 0, "Incomplete frozen group gates or tasks");
    const acceptance = record.acceptedGroups?.find((entry) => entry.id === group.id);
    let accepted = false;
    if (acceptance) {
      const repo = workspace?.workspace ?? input.repo;
      need(acceptance.verified === true && acceptance.planDigest === record.planDigest &&
        typeof acceptance.reviewReference === "string" && !!acceptance.reviewReference && digest(acceptance.gateReference),
      "Missing exact accepted group provenance");
      const reviewed = commit(repo, acceptance.candidateSha);
      ancestor(repo, plan, reviewed);
      ancestor(repo, reviewed, head);
      const verified = planning(repo, reviewed, change, Boolean(evaluation.context.lowTouch));
      accepted = verified.digest === record.planDigest && taskIds.every((task) => verified.taskStates.some(({ id, checked }) => id === task && checked));
      need(accepted, "Accepted group evidence lacks reviewed native task progress");
    }
    return { ...group, completed: accepted && taskIds.every((task) => states.get(task) === true) };
  });
}

function checkedPreflight(input, policy, delegation) {
  const observations = input.preflight ?? {};
  const { branch, remote } = observations.live ?? {};
  if (!policy && !input.plan && observed(observations.live) && observed(observations.checkpoint)) {
    try {
      const checkpoint = integratedPolicyContext(input.repo, observations.checkpoint.policyRevision, observations.live.head);
      policy = { policyRevision: checkpoint.parent, directReviewer: checkpoint.directReviewer, proofLevel: checkpoint.proofLevel };
    } catch { /* P7 reports blocked. */ }
  }
  let source;
  if (typeof branch === "string" && typeof remote === "string") {
    try { source = sourceObservation({ repo: input.repo, targetBranch: branch, remote }); } catch { /* P3 reports blocked. */ }
  }
  return preflight(observations, source, policy, delegation ? {
    repository: delegation.repository, configuration: delegation.roles.pair.reviewer.configuration.sha256,
    inventory: delegation.reviewerInventorySha256,
  } : null);
}

async function inspectPredecessor(input, delegation, implementation, taskGroups, options) {
  const { continuation: control, id, owner, directory, state, grant, request } = delegation;
  if (id.predecessor === null) return;
  need(control.schemaVersion === 1 && control.kind === "exclusive-runtime-continuation" &&
    control.change === id.change && control.plan === id.plan && control.planDigest === id.planDigest &&
    control.orchestrator === request.authority.orchestrator && control.previousAttempt === id.predecessor &&
    control.attempt === id.attempt && control.task === id.task, "Delegated continuation identity differs");
  const pin = input.delegation.predecessor;
  need([input.repo, id.workspace, directory, ...request.evidenceRoots].every((root) => separate(root, pin?.path)),
    "Predecessor observations must be independently retained");
  const prior = await state.trustedJson(pin);
  const cap = control.reason === "native-turn-cap";
  const timeout = control.reason === "supervisor-timeout";
  need(prior.deliveryPhase === (cap || timeout ? "boundary" : "result") && prior.repo === input.repo && prior.plan === id.plan &&
    prior.target === input.target && prior.change === id.change && prior.workspace === id.workspace &&
    prior.delegation?.runtimeSha256 === input.delegation.runtimeSha256 &&
    prior.delegation?.verifier === input.delegation.verifier &&
    stableJson(prior.taskGuidance?.groups) === stableJson(input.taskGuidance?.groups) &&
    (!prior.restrictions?.noCommits || input.restrictions?.noCommits) &&
    (prior.restrictions?.group === null || prior.restrictions?.group === input.restrictions?.group) &&
    (cap || prior.head === implementation.head),
  "Predecessor request differs from the retained delivery boundary");
  const evaluated = await deliveryEvaluation(prior, options);
  const previous = evaluated.delegation;
  need(previous?.result && previous.verifiedApproval.reference === delegation.verifiedApproval.reference &&
    previous.id.attempt === id.predecessor && previous.owner.claimId === owner.claimId &&
    previous.resultSha256 === control.priorResultSha256 && previous.settlementSha256 === control.priorSettlementSha256,
  "Predecessor has no exact verified settlement and result");
  need(previous.release?.settlementSha256 === previous.settlementSha256 && digest(previous.release?.releaseSha256),
    "Original role slot has no verified release");
  const previousReviewer = previous.roles.pair.reviewer;
  const newReviewer = delegation.roles.pair.reviewer;
  const { session: originalSession, ...originalReviewer } = previousReviewer;
  const { session: nextSession, ...nextReviewer } = newReviewer;
  need(originalSession !== nextSession && stableJson(originalReviewer) === stableJson(nextReviewer) &&
    stableJson(previous.roles.pair.implementer) === stableJson(delegation.roles.pair.implementer) &&
    Object.entries(grant.limits).every(([key, value]) =>
      value <= (previous.grant.limits[key] ?? (key === "timeoutMs" ? Infinity : -1))) &&
    (!Object.hasOwn(previous.grant.limits, "timeoutMs") || Object.hasOwn(grant.limits, "timeoutMs")) &&
    grant.expiresAt <= previous.grant.expiresAt &&
    evaluated.policy.mode === grant.mode &&
    ["minutesUsed", "correctionsUsed"].every((key) => input.observed?.[key] >= prior.observed?.[key]) &&
    (previous.id.task !== id.task || input.observed?.groupMinutesUsed >= prior.observed?.groupMinutesUsed) &&
    (!previous.verifiedGrant.commits ? !delegation.verifiedGrant.commits : true) &&
    (previous.noCommits !== true || delegation.noCommits === true), "Successor widened its retained role, limits or restrictions");
  if (timeout) {
    const observed = input.observed;
    need(delegation.timeoutContinuation && evaluated.decision.reason === "SUPERVISOR_TIMEOUT" &&
      previous.id.task === id.task && observed?.onTrack === true && observed.failedGate === false &&
      observed.stopReached === false && observed.correctionsUsed < grant.limits.corrections &&
      observed.minutesUsed * 60000 < grant.limits.totalMs && observed.groupMinutesUsed * 60000 < grant.limits.groupMs,
    "Verified timeout progress or retained execution authority is unavailable");
  } else if (control.reason === "ordered-successor") {
    const predecessor = taskGroups?.find((group) => group.taskIds.includes(previous.id.task));
    const acceptance = input.taskGuidance?.acceptedGroups?.find((entry) => entry.id === predecessor?.id);
    need(predecessor?.completed && evaluated.decision.action === "accept-result" && previous.id.task !== id.task &&
      evaluated.decision.head === control.acceptedCandidate && acceptance?.candidateSha === control.acceptedCandidate &&
      acceptance.gateReference === evaluated.decision.gateReference &&
      acceptance.reviewReference === evaluated.handoff?.result.report.sha256 &&
      grant.accepted.some((entry) => entry.task === previous.id.task && entry.candidate === control.acceptedCandidate),
    "Accepted predecessor gates and exact independent review are required");
  } else if (control.reason === "review-correction") {
    const original = previous.request;
    need(evaluated.decision.action === "correct" && previous.id.task === id.task &&
      control.rejectedCandidate === implementation.head && control.reviewSha256 === evaluated.decision.retain &&
      delegation.history.filter((launch) => launch.task === id.task && launch.transition === "review-correction").length < grant.limits.corrections &&
      ["outcome", "scope", "acceptance", "stop"].every((key) => stableJson(request[key]) === stableJson(original[key])) &&
      request.mutablePaths.every((file) => original.mutablePaths.includes(file)) &&
      ["nonGoals", "restrictions"].every((key) => original[key].every((value) => request[key].includes(value))) &&
      request.budget.unit === original.budget.unit && request.budget.limit <= original.budget.limit &&
      control.inScopeFinding === true, "Exact in-scope correction evidence is missing");
  } else {
    need(cap && evaluated.decision.reason === "NATIVE_TURN_CAP" && previous.id.task === id.task &&
      control.verifiedProgress === true && control.progressSha256 === previous.progressSha256 &&
      digest(previous.progressSha256), "Original native cap and progress are unverified");
    verifyCapContinuation(input, delegation, previous, implementation);
  }
}

function verifyCapContinuation(input, delegated, prior, implementation) {
  const boundary = ({ request }) => ({
    change: request.identity.change, group: request.identity.group, task: request.identity.task,
    action: request.identity.action, workspace: request.identity.workspace, plan: request.identity.plan,
    planDigest: request.identity.planDigest, role: request.identity.role, outcome: request.outcome,
    stop: request.stop, authorityReference: request.authority.approvalReference, acceptance: request.acceptance,
    scope: request.scope, restrictions: request.restrictions, budget: request.budget,
    mutablePaths: request.mutablePaths, nonGoals: request.nonGoals,
  });
  const before = boundary(prior);
  const process = { pid: prior.process.pid, startIdentity: `${prior.process.boot}/${prior.process.namespace}/${prior.process.start}`,
    treeIdentity: prior.launch.nonce, session: prior.result.runtime.session };
  const quiescence = { process, reference: prior.settlementSha256, method: "terminated", terminationVerified: true,
    identityReadback: { verified: true, immediate: true, process, reference: prior.settlementSha256 } };
  const { observed } = input;
  const alreadyContinued = delegated.history.some((launch) => launch.task === delegated.id.task && launch.transition === "native-turn-cap");
  need(!alreadyContinued, "Native action continuation already consumed");
  const decision = workerContinuationDecision({
    actor: delegated.request.authority.orchestrator, orchestrator: prior.request.authority.orchestrator,
    before, after: boundary(delegated),
    nativeTasks: planning(implementation.workspace, implementation.head, delegated.id.change).taskStates
      .map(({ id, checked }) => ({ id, group: id?.split(".")[0], completed: checked })),
    history: [], historyVerified: true,
    previousSession: process.session, nextAttempt: delegated.id.attempt, cappedProcess: process,
    observed: { status: "capped", identityVerified: true, session: process.session,
      onTrack: observed?.onTrack, unfinishedAction: delegated.id.task, nativePrompt: false, failedGate: observed?.failedGate,
      drift: false, contradictory: false, stopReached: observed?.stopReached, progressReference: prior.progressSha256,
      acceptance: delegated.request.acceptance, qualifiedRoute: prior.roles.pair.implementer.route,
      nextQualifiedRoute: delegated.roles.pair.implementer.route, readOnly: false, quiescence,
      groupBudgetRemaining: delegated.grant.limits.groupMs / 60000 - observed?.groupMinutesUsed,
      authorityBudgetRemaining: delegated.grant.limits.totalMs / 60000 - observed?.minutesUsed },
  });
  need(decision.action === "continue-worker", decision.reason);
}

async function readDeliveryHandover(input, { context, policy, identity, snapshot, current, delegation }) {
  const delegated = Boolean(delegation);
  if (context.lowTouch && input.deliveryPhase !== "correction") {
    need(input.handover.kind === "review-candidate" && digest(input.handover.expectFileSha256),
      "Adopted result review requires an independently sealed contained review");
  }
  if (delegated) need(input.handover.kind === "review-candidate" && digest(input.handover.expectFileSha256) &&
    input.handover.verifier === path.join(delegation.scripts, "review-candidate.mjs") &&
    input.handover.verifierSha256 === delegation.reviewVerifierSha256 && input.handover.reviewSessionBinding,
  "Delegated delivery requires its pinned contained reviewer");
  const handoff = await verifyHandover(input.handover, delegation?.reviewCommand);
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
      const harness = verifyReviewHostHarness(context, { hostConfiguration: input.hostConfiguration, harness: input.harness,
        candidate: snapshot.head, excluded: [input.repo, identity.workspace, id.workspace, input.handover.request,
          input.handover.expect, input.handover.exportDirectory, input.handover.output, ...handoff.request.evidenceRoots,
          delegation?.directory, ...(delegation?.request.evidenceRoots ?? [])].filter(Boolean) });
      need(harness ? digest(input.handover.expectFileSha256) &&
        sha256(stableJson(input.harness)) === handoff.reviewHarnessReferenceSha256 &&
        handoff.reviewAttachments[review.harness] === harness.sha256 :
        !review.harness && handoff.reviewHarnessReferenceSha256 === undefined,
        "Contained review omitted the exact host candidate harness result");
    }
    if (delegated || context.lowTouch) {
      need([input.handover.request, input.handover.expect, input.handover.exportDirectory, input.handover.output]
        .every((location) => [input.repo, identity.workspace, id.workspace, delegation?.directory,
          ...(delegation?.request.evidenceRoots ?? [])].filter(Boolean).every((root) => separate(root, location))),
      "Reviewer evidence overlaps mutable or protected assignment state");
      if (delegated) await verifyPairedReview(delegation, handoff, input);
      if (policy.mode === "goal-first") {
        need(handoff.request.acceptance.includes(`goal-contract:${identity.planDigest}`),
          "Contained review is missing the exact Goal Contract binding");
        handoff.goalContractDigest = identity.planDigest;
      }
    }
  } else {
    need(id.workspace === identity.workspace &&
      (id.role === "reviewer" ? snapshot && id.candidate === snapshot.head && stableJson(id.inputs) === stableJson(current.inputs) :
        id.role === "implementer" && id.candidate === null && stableJson(id.inputs) === stableJson(context.inputs)),
    "Portable handover does not match the active checkout or inputs");
  }
  return handoff;
}

async function deliveryEvaluation(input, options) {
  const evaluation = inspectPolicy({ ...input, phase: "execute" });
  const { policy, context, goal, planDigest } = evaluation;
  const workspace = reconcileWorkspace({ ...input, base: context.parent });
  const implementation = workspace.implementation;
  if (implementation) ancestor(implementation.workspace, context.plan, implementation.head);
  const identity = { change: context.change, plan: context.plan, planDigest, workspace: implementation?.workspace ?? null };
  let shortFailure;
  let shortAuthority;
  let authorityEvidence;
  if (input.shortDecision) {
    try {
      need(policy.proposeToFreeze, "Integrated plan parent has not selected short approval cards");
      const bound = operatorIdentity(input, evaluation, implementation);
      if (input.deliveryPhase === "dispatch" && !input.shortDecision.resumeCheckpoint) {
        need(same(planningWorktree(implementation.workspace, bound.change, Boolean(context.lowTouch)).inputs, bound.inputs),
          "Working planning inputs differ from the complete frozen bytes");
      }
      const authority = readShortAuthority(input.shortDecision, bound, implementation.head,
        input.deliveryPhase, !options?.observationsOnly && input.restrictions?.inspect !== true);
      authorityEvidence = authority.replyFile;
      if (!authority.grant && input.shortDecision.localGrant) {
        authority.grant = readSeparateGrant(input.shortDecision.localGrant, authority, bound);
        authority.roles = authority.grant.roles;
      }
      const pair = authority.grant ? verifyShortRoles(authority.roles, input.roleBindings) : null;
      let restrictions = narrowRestrictions(authority.restrictions, input.restrictions);
      if (input.shortDecision.resumeCheckpoint) {
        const checkpoint = resumeCheckpoint(input, identity, implementation, authority.grant);
        restrictions = narrowRestrictions(checkpoint.restrictions, restrictions);
      }
      if (input.delegation && authority.grant) {
        // The exclusive runtime consumes its own pinned file-backed authority
        // format. It must retain the short transaction and stay within it.
        need(input.runtimeAuthority?.approvalReference === authority.approval.reference &&
          input.runtimeAuthority?.grantReference === authority.grant.reference &&
          observed(input.runtimeAuthority), "Runtime authority is not bound to the short operator transaction");
        input = { ...input, restrictions };
      } else input = { ...input, approval: authority.approval, grant: authority.grant, restrictions };
      shortAuthority = { ...authority, roles: pair };
    } catch (error) {
      shortFailure = { action: "stop", reason: "SHORT_AUTHORITY_UNVERIFIED", detail: error.message };
    }
  } else if ([input.approval, input.grant].some((item) => item?.reference?.startsWith("operator:"))) {
    shortFailure = { action: "stop", reason: "SHORT_AUTHORITY_UNVERIFIED", detail: "Load the original short decision journal" };
  }
  const candidateRequest = implementation && input.head ? { repo: implementation.workspace, base: context.parent,
    head: input.head, plan: context.plan, change: context.change, mode: policy.mode, target: context.target, "expect-plan": planDigest } : null;
  let snapshot = null;
  let current = null;
  let candidateFailure = null;
  try {
    if (candidateRequest) {
      const reviewedParent = options?.reviewedParent;
      if (reviewedParent) checkoutObservation(candidateRequest.repo, candidateRequest.head);
      const verified = reviewedParent ? candidate({ ...candidateRequest, head: reviewedParent }, false) : candidate(candidateRequest);
      current = planning(implementation.workspace, verified.head, context.change, Boolean(context.lowTouch));
      snapshot = { ...verified, change: context.change, workspace: implementation.workspace, taskIds: current.taskStates.map(({ id }) => id) };
    }
  } catch (error) { candidateFailure = error.message; }
  let handoff = null;
  let invalidHandover = false;
  let delegation = null;
  let delegationFailure = null;
  const delegated = context.delegatedRuntime || input.selection?.delegatedRuntime === true ||
    input.grant?.delegatedRuntime === true || input.delegation !== undefined;
  const awaitingApproval = policy.proposeToFreeze && !input.approval && !input.shortDecision && !input.attempt?.id;
  const groups = implementation && nativeGroups(input, evaluation, implementation);
  if (delegated && implementation && !shortFailure && !awaitingApproval &&
      input.restrictions?.inspect !== true && (!input.shortDecision || shortAuthority?.grant)) {
    try {
      delegation = await readDelegation(input, { context, policy, identity, implementation, goal, shortAuthority }, options?.registry);
      if (shortAuthority) {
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
        input = { ...input, approval: delegation.verifiedApproval, grant: delegation.verifiedGrant };
      }
      if (input.deliveryPhase === "dispatch") await inspectPredecessor(input, delegation, implementation, groups, options);
    } catch (error) {
      delegation = null;
      delegationFailure = { action: "stop", reason: "DELEGATED_RUNTIME_UNVERIFIED", detail: error.message };
    }
    if (delegation && !delegationFailure && input.deliveryPhase !== "dispatch") {
      if (!delegation.result) {
        const reasons = { "operator-input": "HUMAN_INPUT_PENDING", running: "ORIGINAL_ATTEMPT_ACTIVE",
          settling: "ORIGINAL_SETTLEMENT_PENDING", "recovery-pending": "ORIGINAL_RECOVERY_PENDING" };
        delegationFailure = { action: "stop", reason: reasons[delegation.phase] ?? "OWNERSHIP_UNVERIFIED" };
      } else {
        try {
          await verifyWorkerScope(delegation, snapshot, implementation, options?.reviewedParent);
        } catch (error) { delegationFailure = { action: "stop", reason: "POST_WORKER_SCOPE_UNVERIFIED", detail: error.message }; }
        if (!delegationFailure && delegation.result.status !== "completed") delegationFailure = { action: "stop",
          reason: delegation.reason === "native-turn-cap" ? "NATIVE_TURN_CAP" :
            delegation.timeoutProgress ? "SUPERVISOR_TIMEOUT" : "DELEGATED_WORKER_STOPPED", detail: delegation.reason,
          ...(delegation.timeoutProgress ?
            { progressSha256: sha256(stableJson(delegation.timeoutProgress) + "\n") } : {}) };
      }
    }
  }
  const reviewContext = { context, policy, identity, snapshot, current, delegation };
  if (!delegated && input.handover && input.restrictions?.inspect !== true) {
    try { handoff = await readDeliveryHandover(input, reviewContext); }
    catch { invalidHandover = true; }
  }
  let decision;
  if (input.restrictions?.inspect === true) decision = { action: "inspect", reason: null };
  else if (shortFailure) decision = shortFailure;
  else if (awaitingApproval) decision = { action: "queue", reason: "EXACT_APPROVAL_PENDING" };
  else if (input.shortDecision && !shortAuthority?.grant) decision = { action: "queue", reason: "LOCAL_AUTHORITY_PENDING" };
  else if (!implementation) decision = { action: "queue", reason: "DEDICATED_WORKSPACE_PENDING" };
  else if (input.deliveryPhase === "dispatch" && implementation.dirty && !delegation?.timeoutContinuation)
    decision = { action: "stop", reason: "WORKSPACE_DIRTY" };
  else if (candidateFailure) {
    decision = /Goal Contract|Approved plan digest|Planning content|Native outcome task/.test(candidateFailure) ?
      { action: "stop", reason: "DIRECTION_DRIFT_CHOICE", clause: /scope/.test(candidateFailure) ? "scope" :
        policy.mode === "goal-first" ? "goal-contract" : "frozen-plan", detail: candidateFailure } :
      { action: "stop", reason: "CANDIDATE_IDENTITY_UNVERIFIED", detail: candidateFailure };
  } else if (delegationFailure) decision = { ...delegationFailure, commits: false, remoteWrites: false, tasksComplete: false };
  else if (invalidHandover || (input.attempt?.id && !handoff && !(delegated && input.handover) && input.attempt.id !== delegation?.id.attempt)) {
    decision = { action: "stop", reason: "HANDOVER_UNVERIFIED" };
  } else {
    const checked = input.deliveryPhase === "dispatch" ? checkedPreflight(input, policy, delegation) : null;
    let correctionAncestryVerified = false;
    try {
      const history = input.observed?.correctionHistory;
      if (Array.isArray(history) && history.length <= 200) {
        let previous = context.plan;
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
    const active = delegation?.result?.runtime;
    const observations = { ...input.observed, preflightReady: checked?.ready, correctionAncestryVerified,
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
    let gateRun;
    try { gateRun = input.gateRun ? retainedJson(input.gateRun) : null; }
    catch (error) { if (!delegated) throw error; }
    const grant = delegation ? { ...delegation.verifiedGrant,
      eligibleGroups: groups?.filter(({ taskIds }) => taskIds.some((task) => delegation.grant.eligibleTasks.includes(task)))
        .map(({ id }) => id) } : input.grant;
    const decisionInput = { phase: input.deliveryPhase, policy, identity, contract: goal,
      approval: delegation?.verifiedApproval ?? input.approval, grant,
      restrictions: input.restrictions, observed: observations, taskGroups: groups, candidate: snapshot,
      gateRun, handoff, delegated: delegation };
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
  if (bundle) need(same(bundle.ancestorReview, input.handover) && same(bundle.ancestorGate, input.gateRun),
    "PR-fix lineage must replay the original accepted review and gate evidence");
  if (completion) {
    need(typeof completion.reviewedParent === "string" &&
      completion.childGate && completion.reviewedParent !== input.head && input.handover?.kind === "review-candidate" &&
      input.handover.waivers === undefined && digest(input.handover.expectFileSha256),
      "A task-completion request requires an independently sealed parent review and exact child gate");
  }
  const e = await deliveryEvaluation(input, { ...options, observationsOnly: true, reviewedParent: completion?.reviewedParent ?? bundle?.reviewedAncestor });
  if (!e.candidateRequest) return { e, readiness: null };
  const request = completion ? { ...e.candidateRequest, "gate-run": completion.childGate.file,
    "gate-run-sha256": completion.childGate.sha256 } : e.candidateRequest;
  if (completion && e.decision.action === "accept-result") {
    need(e.decision.commits === true, "The accepted local grant did not authorize the task completion commit");
    const gateArgv = run => run.kind === "exact-gate-bundle" ? run.gates.map(({ argv }) => argv) :
      run.commands.slice(run.bootstrapCount).map(({ argv }) => argv);
    const parentArgv = gateArgv(retainedJson(input.gateRun));
    const childArgv = gateArgv(retainedJson(completion.childGate));
    if (completion.gateInheritance === "checkbox-child") {
      // This prospective exception is controlled by the integrated parent, never
      // by a spec changed in the candidate currently being checked.
      const policySpec = committedDocument(input.repo, e.context.parent, "openspec/specs/openspec-integration/spec.md");
      verifyChildGatePolicy({ integratedSpec: policySpec, childArgv });
      // finishReadiness independently proves the direct checkbox-only edge and
      // verifies the child's exact-SHA evidence after the parent result passed.
    } else {
      need(completion.gateInheritance === undefined &&
        same(parentArgv, childArgv),
      "The exact child gates differ from the accepted parent's declared gates");
    }
  }
  const reviewReference = e.handoff?.result?.report?.sha256;
  const checked = fix ? await finishPrFixReadiness(request, e.decision, fix, verifyHandover,
    { hostConfigurationSha256: input.hostConfiguration?.sha256, reviewReference, workspace: request.repo }) :
    finishReadiness(request, e.decision, completion);
  return { e, readiness: { ...checked, plan: e.context.plan, planDigest: e.identity.planDigest,
    mode: e.policy.mode, policyRevision: e.policy.policyRevision, workspace: e.implementation?.workspace,
    branch: e.implementation?.branch, targetRevision: e.context.target, keepWorktree: e.restrictions?.keepWorktree,
    gateReference: checked.prFixLineage?.finalGate ?? (completion && checked.ready ? retainedJson(completion.childGate).wrapperSha256 : e.decision.gateReference),
    reviewReference,
    ...(checked.taskCompletion ? { reviewedGateReference: e.decision.gateReference, acceptedTaskIds: e.decision.acceptedTaskIds,
      ...(completion.gateInheritance === "checkbox-child" ? { gateInheritance: "checkbox-child" } : {}) } : {}) } };
}

function decorateStatus(base, input, evaluation, extras = {}) {
  const e = evaluation ?? {};
  return operatorStatus(base, { policy: e.policy, workspace: e.implementation, identity: e.identity,
    preflight: checkedPreflight(input, e.policy, e.delegation), restrictions: e.restrictions ?? input.restrictions,
    alignment: input.observed?.alignment, pullRequest: input.pullRequest, detail: e.decision?.detail,
    evidence: e.authorityEvidence, ...extras });
}

export async function deliveryCommand(command, input, options) {
  if (command === "gate-capture") return captureGateBundle(input);
  if (command === "verify-checkbox-inheritance") return verifyCheckboxInheritance(input);
  if (command === "finish-preflight") return deliveryCommand("finish-readiness", input, options);
  switch (command) {
    case "pr-watch": return watchPullRequest(input);
    case "finish":
    case "reserve-finish-trigger":
    case "settle-finish-trigger":
    case "sync-skills":
    case "continue": {
      let closeout;
      try {
        let readiness;
        if (["finish", "reserve-finish-trigger"].includes(command) && input.plan) {
          ({ readiness } = await evaluateFinishReadiness(input, options));
        }
        closeout = await protectedFinish({ ...input, resume: command === "continue" ? "continue" : null },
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
      const next = !["closed", "sync-assessment"].includes(closeout.action) || closeout.sync && closeout.sync.action !== "sync-verified";
      const base = { ...deliveryStatus({ change: input.change }), state: closeout.archiveAccepted ?
        ((closeout.cleanupAction ?? closeout.action) === "closed" ? "closed" : "cleanup-pending") : "protected-closeout",
      mode: id?.mode ?? null, candidateSha: id?.candidate ?? null, planDigest: id?.planDigest ?? null,
      ...(closeout.proofLevel ? { proofLevel: closeout.proofLevel, reviewProof: closeout.reviewProof,
        closureReviewProof: closeout.closureReviewProof ?? null } : {}),
      stopPredicate: closeout.reason ?? closeout.sync?.reason ?? null,
      recommendedNextAction: next ? { code: "PROTECTED_CLOSEOUT_NEXT", subject: input.change } : null };
      return { ...closeout, status: decorateStatus(base, input, { policy: id, identity: id,
        implementation: id ? { workspace: id.workspace, branch: id.branch, head: id.candidate } : null },
      { closeout, evidence: closeout.readback, detail: closeout.detail,
        restrictions: { ...input.restrictions, keepWorktree: closeout.keepWorktree === true || input.restrictions?.keepWorktree === true } }) };
    }
    case "proposal": {
      try {
        const result = await assessProposal(input);
        const base = deliveryStatus({ change: input.change });
        if (result.policy) base.mode = result.policy.mode;
        if (result.policy?.proofLevel) {
          base.proofLevel = result.policy.proofLevel;
          base.reviewProof = result.charter?.reviewProof ?? result.reviewProof ?? null;
        }
        if (result.reason) base.stopPredicate = /^[A-Z_]+$/.test(result.reason) ? result.reason : "PLANNING_CONVERGENCE_STOPPED";
        return { ...result, status: decorateStatus(base, input, { policy: result.policy, implementation: result.workspace },
          { proposal: result, detail: result.reason }) };
      } catch (error) {
        return { action: "stop", reason: "PLANNING_OBSERVATIONS_UNVERIFIED", detail: error.message,
          status: decorateStatus(deliveryStatus({ change: input.change, failure: true }), input, null, { detail: error.message }) };
      }
    }
    case "approval-card":
    case "record-approval-card":
    case "approval-reply": {
      try { return approvalCardCommand(command, input); }
      catch (error) {
        const status = decorateStatus(deliveryStatus({ change: input.change, failure: true }), input, null, { detail: error.message });
        return { schemaVersion: 1, ok: false, error: error.message, status };
      }
    }
    case "policy": {
      const { context, policy, planDigest, goal } = inspectPolicy(input);
      return { schemaVersion: 1, context, policy, planDigest, goalContractDigest: goal?.digest ?? null };
    }
    case "workspace": return reconcileWorkspace(input);
    case "pr-fix-range": {
      const range = prFixRange(input.repo, input.reviewedAncestor, input.head, input.acceptanceChild);
      return { range, postimages: committedPostimages(input.repo, input.head, [...range.files, ...(input.impacted ?? [])].sort()) };
    }
    case "preflight": {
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
      const policy = policyContext({ repo: input.repo, change: input.change, plan: input.plan, target: input.target });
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
      if (statusCommand && input.finishCheckpoint) {
        return (await deliveryCommand("finish", input, options)).status;
      }
      if (statusCommand && !input.plan) {
        if (input.proposal) return (await deliveryCommand("proposal", input, options)).status;
        return decorateStatus(deliveryStatus({ change: input.change }), input);
      }
      if (command === "finish-readiness" && (input.taskCompletion || input.prFixLineage)) {
        const { readiness } = await evaluateFinishReadiness(input, options);
        return readiness ?? { schemaVersion: 1, change: input.change, head: input.head, ready: false,
          predicate: "CANDIDATE_IDENTITY_UNVERIFIED", issue: null, promoted: [] };
      }
      let e;
      let completionReadiness;
      try {
        if (statusCommand && (input.taskCompletion || input.prFixLineage)) {
          ({ e, readiness: completionReadiness } = await evaluateFinishReadiness(input,
            { ...options, observationsOnly: true }));
        } else e = await deliveryEvaluation((statusCommand || command === "checkpoint-relay") && input.restrictions?.inspect === true ?
          { ...input, restrictions: { ...input.restrictions, inspect: false } } : input,
        { ...options, observationsOnly: statusCommand || command === "checkpoint-relay" });
      } catch (error) {
        if (statusCommand) return decorateStatus(deliveryStatus({ change: input.change, failure: true }), input, null, { detail: error.message });
        throw error;
      }
      if (command === "decision" && !e.policy.proposeToFreeze) return { schemaVersion: 1, identity: e.identity, ...e.decision };
      const finish = completionReadiness ?? (e.candidateRequest &&
        (command === "finish-readiness" || e.decision.action === "accept-result") ?
        finishReadiness(e.candidateRequest, e.decision) : null);
      if (command === "finish-readiness") return finish ?? { schemaVersion: 1, change: e.identity.change, head: null,
        ready: false, predicate: "CANDIDATE_IDENTITY_UNVERIFIED", issue: null, promoted: [] };
      let closure;
      let snapshot = completionReadiness?.ready && (completionReadiness.taskCompletion || completionReadiness.prFixLineage) ?
        { ...e.snapshot, head: completionReadiness.head, tasksComplete: true } : e.snapshot;
      const closeout = input.closeout;
      if (closeout && closeout.expectedHead === input.head &&
          closeout.closureExpected?.archive?.endsWith(`-${e.identity.change}`)) {
        try {
          const checked = await evidenceCommand("assert-closeout", closeout);
          if (checked.ok && checked.assertions.some(({ predicate }) => predicate === "CLOSURE_PREDICATES_MET")) {
            const { context, policy } = e;
            // After retirement the immutable candidate can still be read by ID
            // from the primary checkout's shared object history.
            snapshot ??= { ...candidate({ repo: input.repo, base: context.parent, plan: context.plan, mode: policy.mode,
              target: context.target, head: input.head, change: context.change, "expect-plan": e.identity.planDigest }, false), change: context.change };
            if (snapshot.tasksComplete && !context.proofLevel) closure = { verified: true, change: e.identity.change, candidateSha: snapshot.head };
          }
        } catch { /* Incomplete retained readback cannot prove closure. */ }
      }
      const context = input.phaseBoundary?.verified === true && input.phaseBoundary.attempt === input.attempt?.id ?
        input.phaseBoundary.contextHint : null;
      const attempt = input.attempt ?? (e.delegation?.id ? { id: e.delegation.id.attempt } : null);
      let base = deliveryStatus({ ...e, change: e.identity.change, candidate: snapshot, finish, closure, context,
        handoff: e.handoff ?? e.delegation, attempt: { ...attempt, invalid: e.invalidHandover } });
      let checkpoint;
      let shortCard;
      let detail = e.decision.detail;
      try {
        const pending = ["ORIGINAL_ATTEMPT_ACTIVE", "ORIGINAL_SETTLEMENT_PENDING", "ORIGINAL_RECOVERY_PENDING",
          "HUMAN_INPUT_PENDING", "OWNERSHIP_UNVERIFIED", "HANDOVER_UNVERIFIED", "DELEGATED_RUNTIME_UNVERIFIED",
          "SHORT_AUTHORITY_UNVERIFIED", "CANDIDATE_IDENTITY_UNVERIFIED", "DIRECTION_DRIFT_CHOICE"].includes(e.decision.reason);
        if (input.checkpointFile) {
          need(!pending && (!attempt?.id || base.activeAttemptId === attempt.id && !e.handoff?.active && !e.delegation?.active) &&
            e.implementation && !e.implementation.dirty, "Checkpoint ownership or original settlement is unresolved");
          checkpoint = checkpointObservation(input, e.identity, e.implementation, attempt?.id, e.grant);
        }
        if (e.policy.proposeToFreeze && input.operator && base.state === "approval-pending" && !e.implementation?.dirty) {
          need(e.implementation && same(planningWorktree(e.implementation.workspace, e.identity.change, Boolean(e.context.lowTouch)).inputs, e.context.inputs),
            "Working planning inputs differ from the complete frozen bytes");
          shortCard = currentCard(input.operator, operatorIdentity(input, e, e.implementation), e.implementation.head);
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
      return command === "decision" ? { schemaVersion: 1, identity: e.identity, ...e.decision, status } : status;
    }
    default: throw new Error("Unknown delivery command");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...args] = process.argv.slice(2);
    const { values } = parseArgs({ args, options: { input: { type: "string", multiple: true }, json: { type: "boolean" } } });
    need(values.input?.length === 1, "Expected one --input JSON file");
    const result = await deliveryCommand(command, readJson(values.input[0]));
    writeFileSync(1, `${JSON.stringify(result)}\n`);
    if (result.ok === false) process.exitCode = 1;
  } catch (error) {
    writeFileSync(1, `${JSON.stringify({ schemaVersion: 1, ok: false, error: error.message })}\n`);
    process.exitCode = 1;
  }
}
