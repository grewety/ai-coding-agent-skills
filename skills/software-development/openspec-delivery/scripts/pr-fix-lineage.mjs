import path from "node:path";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { ancestor, candidate, changedFiles, checkoutObservation, committedPostimages, exactTree, goalSnapshot, planning, policyContext, prFixRange, proveTaskCompletion } from "./change-guard.mjs";
import { withinScope } from "./delivery-control.mjs";
import { readBounded, scopedPath, separate, sha256, stableJson, verifyGateRun, verifyRepresentation } from "./evidence-retention.mjs";
import { claimPrRemediation, completePrRemediation, need, observed, privateRecords, rebindContentAuthority, same, text } from "./operator-records.mjs";
import { prRemediationAdmission } from "./delivery-policy.mjs";
import { safePlanningPath } from "./planning-inventory.mjs";
import { reviewAuthority, reviewPacketCount, reviewProofMatches, reviewTokenReservation } from "./low-touch-policy.mjs";
import { gitEnvironment } from "./git-environment.mjs";
import { verifyMechanicalCompanions } from "./delivery-preflight.mjs";
import { privatePath } from "./agent-configuration.mjs";

const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const decoder = new TextDecoder("utf-8", { fatal: true });
const canonicalPr = /^https:\/\/github\.com\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+\/pull\/[1-9][0-9]*$/;
const retained = (ref, limit) => {
  const bytes = readBounded(ref?.file, limit);
  need(digest(ref.sha256) && sha256(bytes) === ref.sha256, "PR-fix evidence seal mismatch");
  return JSON.parse(decoder.decode(bytes));
};
const fields = (value, keys) => value && same(Object.keys(value).sort(), [...keys].sort());

// Rebase comparison deliberately accepts only a complete one-to-one range
// mapping and byte-identical aggregate patches. A clean textual merge alone is
// insufficient, and an accepted result never substitutes old gate evidence.
export function compareRebasedPatches({ repo, oldPlan, oldHead, newPlan, newHead, union }) {
  const oid = (value) => /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value ?? '');
  need([oldPlan, oldHead, newPlan, newHead].every(oid) && oldPlan !== oldHead && newPlan !== newHead,
    'Invalid rebase comparison identity');
  ancestor(repo, oldPlan, oldHead); ancestor(repo, newPlan, newHead);
  const git = (...args) => execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', repo, ...args],
    { env: gitEnvironment(process.env), maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const [base, head] of [[oldPlan, oldHead], [newPlan, newHead]]) {
    need(!git('rev-list', '--merges', `${base}..${head}`).length, 'Merge commits are not a clean rebase');
    const commits = git('rev-list', '--count', `${base}..${head}`).toString('utf8').trim();
    need(/^[1-9]\d*$/.test(commits) && Number(commits) <= 64, 'Invalid rebase commit count');
  }
  const comparison = git('range-diff', '--no-color', '--no-dual-color', '--no-patch', `${oldPlan}..${oldHead}`, `${newPlan}..${newHead}`);
  const lines = new TextDecoder('utf-8', { fatal: true }).decode(comparison).split('\n').filter(Boolean);
  need(lines.length > 0 && lines.every((line) => /^\s*\d+:\s+[a-f0-9]+\s+[=!]\s+\d+:\s+[a-f0-9]+\s/.test(line)),
    'Rebase range-diff contains changed or unmatched commits');
  const patch = (base, head, file) => git('diff', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames',
    '--no-relative', '--binary', '--full-index', '--src-prefix=a/', '--dst-prefix=b/', base, head, '--', ...(file ? [`:(literal)${file}`] : []));
  const original = patch(oldPlan, oldHead), successor = patch(newPlan, newHead);
  need(original.length > 0, 'Rebase patch is empty');
  const exact = original.equals(successor) && lines.every((line) => /^\s*\d+:\s+[a-f0-9]+\s+(=)\s+\d+:/.test(line));
  if (exact) return { oldPlan, oldHead, newPlan, newHead, rangeDiffSha256: sha256(comparison), patchSha256: sha256(original) };
  need(union && Array.isArray(union.scope), 'Rebase patch differs from reviewed content');
  const files = [...new Set([...changedFiles(repo, oldPlan, oldHead), ...changedFiles(repo, newPlan, newHead)])].sort();
  const changed = files.filter((file) => !patch(oldPlan, oldHead, file).equals(patch(newPlan, newHead, file)));
  need(changed.length > 0 && changed.length <= 64, 'Invalid mechanical union inventory');
  const revisions = (base, head) => git('rev-list', '--reverse', `${base}..${head}`).toString('utf8').trim().split('\n');
  const oldCommits = revisions(oldPlan, oldHead), newCommits = revisions(newPlan, newHead);
  need(oldCommits.length === newCommits.length && lines.length === oldCommits.length,
    'Rebase commit mapping differs');
  for (const line of lines) {
    const mapping = /^\s*(\d+):\s+[a-f0-9]+\s+[=!]\s+(\d+):/.exec(line);
    need(mapping && Number(mapping[1]) === Number(mapping[2]), 'Rebase commit order differs');
    const index = Number(mapping[1]) - 1, oldCommit = oldCommits[index], newCommit = newCommits[index];
    need(oldCommit && newCommit, 'Rebase commit mapping is incomplete');
    const oldParent = git('rev-parse', `${oldCommit}^`).toString('utf8').trim();
    const newParent = git('rev-parse', `${newCommit}^`).toString('utf8').trim();
    const edgeFiles = [...new Set([...changedFiles(repo, oldParent, oldCommit), ...changedFiles(repo, newParent, newCommit)])];
    need(edgeFiles.filter((file) => !changed.includes(file)).every((file) =>
      patch(oldParent, oldCommit, file).equals(patch(newParent, newCommit, file))),
    'Non-companion rebase commit patch differs');
  }
  verifyMechanicalCompanions({ repo, parent: union.oldParent, plan: oldPlan, head: oldHead, scope: union.scope, paths: changed });
  verifyMechanicalCompanions({ repo, parent: union.newParent, plan: newPlan, head: newHead, scope: union.scope, paths: changed });
  for (const file of changed) {
    const scratch = mkdtempSync(path.join(tmpdir(), 'rebase-union-'));
    const names = ['current', 'base', 'other'].map((name) => path.join(scratch, name));
    try {
      [newPlan, oldPlan, oldHead].forEach((revision, index) => writeFileSync(names[index], git('show', `${revision}:${file}`), { mode: 0o600 }));
      const merged = git('merge-file', '--stdout', '--union', ...names);
      need(merged.equals(git('show', `${newHead}:${file}`)), `Unverified companion union merge: ${file}`);
    } finally { for (const name of names) { try { unlinkSync(name); } catch { /* Missing input after failure. */ } } rmdirSync(scratch); }
  }
  return { oldPlan, oldHead, newPlan, newHead, rangeDiffSha256: sha256(comparison), patchSha256: sha256(original),
    successorPatchSha256: sha256(successor), mechanicalUnion: changed };
}

export function readPrFixBundle(ref, repo, workspace, records) {
  const bundle = retained(ref, 1024 * 1024);
  const targeted = bundle?.schemaVersion === 2;
  need(fields(bundle, ["schemaVersion", "workspace", "reviewedAncestor", "ancestorGate", "finalGate",
    "ancestorReview", "deltaReview", "declaration", "source",
    ...(targeted ? ["acceptanceChild", "acceptanceGate", "acceptedTaskIds"] : [])]) &&
    (bundle.schemaVersion === 1 || targeted && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(bundle.acceptanceChild)) &&
    (workspace === undefined || bundle.workspace === workspace) && path.isAbsolute(bundle.workspace) &&
    path.normalize(bundle.workspace) === bundle.workspace, "Invalid PR-fix evidence bundle");
  const root = privateRecords(records ?? path.dirname(ref.file), [repo, bundle.workspace]);
  const paths = (review) => ["request", "expect", "exportDirectory", "output"].map((key) => review?.[key]);
  for (const file of [ref.file, bundle.declaration.file, bundle.source.file, bundle.ancestorGate.file, bundle.finalGate.file,
    ...(targeted ? [bundle.acceptanceGate.file] : []), ...paths(bundle.ancestorReview), ...paths(bundle.deltaReview)]) {
    need(scopedPath(file).startsWith(root + path.sep), "PR-fix evidence is outside retained records");
  }
  return bundle;
}

function verifySource(ref, input, range, declaration, expectedPr, remediation) {
  const source = retained(ref, 1024 * 1024);
  const record = JSON.parse(decoder.decode(verifyRepresentation(source)));
  const { provenance } = source;
  const { pullRequest, head, checks } = record;
  need(canonicalPr.test(pullRequest) && (expectedPr === undefined || pullRequest === expectedPr) &&
    provenance.scope === pullRequest && provenance.revision === head && head === (range.acceptanceChild ?? range.reviewedAncestor) &&
    provenance.source === "github-check-runs" && provenance.exitStatus === 0 && provenance.pagination === "complete" &&
    provenance.readbackType === "original-response" &&
    Array.isArray(checks) && checks.every((check) => check.head === head && text(check.id)) &&
    new Set(checks.map((check) => check.id)).size === checks.length,
  "PR-fix reasons lack exact original check evidence");
  need(declaration.pullRequest === pullRequest && declaration.change === input.change &&
    declaration.plan === input.plan && declaration.planDigest === input["expect-plan"] &&
    declaration.sourceSha256 === ref.sha256 && same(declaration.range, range),
  "PR-fix declaration differs from the approved plan or exact Git range");
  const findings = declaration.findings;
  need(Array.isArray(findings) && findings.length > 0 && new Set(findings.map(({ id }) => id)).size === findings.length &&
    findings.every((finding) => fields(finding, ["id", "kind", "reason", "disposition", "files"]) &&
      (remediation ? ["logic", "custody"].includes(finding.kind) : ["security", "ci"].includes(finding.kind)) && text(finding.reason) && finding.disposition === "fixed" &&
      checks.some((check) => check.id === finding.id && ["failure", "action_required"].includes(check.conclusion)) &&
      Array.isArray(finding.files) && finding.files.length && new Set(finding.files).size === finding.files.length &&
      finding.files.every((file) => range.files.includes(file))) &&
    same([...new Set(findings.flatMap(({ files }) => files))].sort(), range.files),
  "PR-fix findings are unresolved, waived or omit changed paths");
  return pullRequest;
}

function checkReview(handoff, snapshot, context, gate, base, host, kind) {
  const { result, request, reviewSnapshot: review } = handoff;
  const id = result.identity;
  const session = result.runtime.session;
  need(handoff.phase === "complete" && result.status === "completed" && result.verdict === "no_findings" &&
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
  if (context.proofLevel) need(handoff.reviewProof?.zeroWaiver && handoff.reviewProof.reviewedHead === snapshot.head &&
    handoff.reviewProof.reference === result.report.sha256 && handoff.reviewProof.session === session,
  "PR-fix review proof does not bind the actual reviewed SHA");
  return { session, reference: result.report.sha256, ...(handoff.reviewProof ? { reviewProof: handoff.reviewProof } : {}) };
}

export async function verifyRebaseReview(input, ref, verifyHandover, options = {}) {
  const { repo, change, plan, head, base, target, mode } = input;
  need(mode === 'goal-first' && typeof verifyHandover === 'function', 'Rebase review requires Goal-First evidence');
  const bundle = retained(ref, 1024 * 1024);
  const targeted = bundle?.schemaVersion === 2;
  need([1, 2].includes(bundle?.schemaVersion) && bundle.kind === 'clean-rebase-review' &&
    fields(bundle, ['schemaVersion', 'kind', 'workspace', 'oldPlan', 'oldBase', 'oldTarget', 'reviewedHead', 'acceptedHead',
      'oldGate', 'successorGate', 'authority', 'review', 'completion', ...(targeted ? ['deltaReview'] : [])]) && path.isAbsolute(bundle.workspace) &&
    (!options.workspace || options.workspace === bundle.workspace), 'Invalid rebase review bundle');
  const records = privateRecords(options.records ?? path.dirname(ref.file), [repo, bundle.workspace]);
  for (const file of [ref.file, bundle.oldGate?.file, bundle.successorGate?.file, bundle.authority?.file,
    ...[bundle.review, ...(targeted ? [bundle.deltaReview] : [])].flatMap((review) =>
      ['request', 'expect', 'exportDirectory', 'output'].map((key) => review?.[key]))]) {
    need(scopedPath(file).startsWith(records + path.sep), 'Rebase evidence is outside retained records');
  }
  need(bundle.review?.kind === 'review-candidate' && digest(bundle.review.requestFileSha256) &&
    digest(bundle.review.expectFileSha256) && bundle.review.waivers === undefined &&
    (!options.review || same(options.review, bundle.review)) &&
    (!options.successorGate || same(options.successorGate, bundle.successorGate)), 'Rebase review or gate pin differs');
  const oldContext = policyContext({ repo, change, plan: bundle.oldPlan, target: bundle.oldTarget });
  const context = policyContext({ repo, change, plan, target });
  need(oldContext.proposeToFinishReady && context.proposeToFinishReady && oldContext.parent === bundle.oldBase &&
    context.parent === base, 'Rebase policies are not adopted integrated parents');
  ancestor(repo, bundle.oldBase, base);
  const oldGoal = goalSnapshot(repo, bundle.oldPlan, change, bundle.oldBase);
  const goal = goalSnapshot(repo, plan, change, base);
  need(goal.digest === input['expect-plan'] && same(oldGoal.contract.gates, goal.contract.gates), 'Rebase goal or gates differ');
  const authority = retained(bundle.authority, 1024 * 1024);
  need(fields(authority, ['approval', 'grant']), 'Invalid retained rebase authority');
  rebindContentAuthority({ repo, target, identity: { change, workspace: bundle.workspace, plan, planDigest: goal.digest },
    policyRevision: base, approval: authority.approval, grant: authority.grant });
  need(authority.approval.plan === bundle.oldPlan && authority.approval.planDigest === oldGoal.digest && authority.grant,
    'Rebase authority does not bind the reviewed plan');
  const oldInput = { repo, change, plan: bundle.oldPlan, base: bundle.oldBase, target: bundle.oldTarget,
    mode, 'expect-plan': oldGoal.digest };
  const original = candidate({ ...oldInput, head: bundle.reviewedHead }, false);
  const accepted = candidate({ ...oldInput, head: bundle.acceptedHead }, false);
  const successor = candidate(input, false);
  need(accepted.tasksComplete && successor.tasksComplete, 'Rebase needs completed native outcomes');
  if (bundle.completion === null) need(bundle.acceptedHead === bundle.reviewedHead, 'Missing old task completion proof');
  else {
    need(Array.isArray(bundle.completion.taskIds) && bundle.completion.taskIds.length > 0 && bundle.completion.gate,
      'Invalid old task completion proof');
    const completion = proveTaskCompletion({ ...oldInput, head: bundle.acceptedHead }, bundle.reviewedHead, bundle.completion.taskIds);
    need(same(completion.taskIds, bundle.completion.taskIds), 'Old task completion differs');
    const childGate = verifyGateRun(retained(bundle.completion.gate), { implementation: bundle.workspace, head: accepted.head,
      tree: accepted.tree, mode, change, plan: bundle.oldPlan, planDigest: oldGoal.digest, gates: oldGoal.contract.gates });
    need(childGate.passed && scopedPath(bundle.completion.gate.file).startsWith(records + path.sep), 'Old task completion gates differ');
  }
  const originalGate = verifyGateRun(retained(bundle.oldGate), { implementation: bundle.workspace, head: original.head,
    tree: original.tree, mode, change, plan: bundle.oldPlan, planDigest: oldGoal.digest, gates: oldGoal.contract.gates });
  const finalGate = verifyGateRun(retained(bundle.successorGate), { implementation: bundle.workspace, head: successor.head,
    tree: successor.tree, mode, change, plan, planDigest: goal.digest, gates: goal.contract.gates });
  need(originalGate.passed && finalGate.passed, 'Rebase gates failed');
  const handoff = await verifyHandover(bundle.review);
  const host = options.hostConfigurationSha256 ?? handoff.reviewConfigurationSha256;
  need(digest(host) && [repo, bundle.workspace].every((root) => separate(root, handoff.result.identity.workspace)) &&
    handoff.request.acceptance.includes(`goal-contract:${oldGoal.digest}`), 'Rebase review scope or isolation differs');
  const reviewed = checkReview(handoff, original, oldContext, originalGate, bundle.oldPlan, host, 'rebase ancestor');
  const comparison = compareRebasedPatches({ repo, oldPlan: bundle.oldPlan, oldHead: bundle.acceptedHead, newPlan: plan, newHead: head,
    ...(targeted ? { union: { oldParent: bundle.oldBase, newParent: base, scope: goal.contract.scope } } : {}) });
  let delta;
  if (targeted) {
    need(comparison.mechanicalUnion?.length > 0 && bundle.deltaReview?.kind === 'review-candidate' &&
      digest(bundle.deltaReview.requestFileSha256) && digest(bundle.deltaReview.expectFileSha256) &&
      bundle.deltaReview.waivers === undefined, 'Mechanical rebase requires one independently pinned delta review');
    const rereview = await verifyHandover(bundle.deltaReview);
    need([repo, bundle.workspace].every((root) => separate(root, rereview.result.identity.workspace)) &&
      rereview.request.acceptance.includes(`goal-contract:${goal.digest}`) &&
      comparison.mechanicalUnion.every((file) => withinScope(file, rereview.request.scope)), 'Mechanical rebase delta scope differs');
    delta = checkReview(rereview, successor, context, finalGate, plan, host, 'rebase delta');
    need(Array.isArray(rereview.sessions) && rereview.sessions.length === 1 && rereview.sessions[0] === delta.session &&
      Array.isArray(handoff.sessions) && handoff.sessions.length > 0 && !handoff.sessions.includes(delta.session) &&
      reviewed.reference !== delta.reference && delta.reviewProof?.zeroWaiver === true,
    'Mechanical rebase needs one fresh zero-waiver packet');
  } else need(!comparison.mechanicalUnion, 'Mechanical rebase lacks independent delta review');
  return { schemaVersion: bundle.schemaVersion, bundleSha256: ref.sha256, ...comparison, reviewedHead: bundle.reviewedHead,
    originalPlanDigest: oldGoal.digest, review: reviewed, ...(delta ? { deltaReview: delta } : {}), originalGate: originalGate.reference,
    oldGate: bundle.oldGate, successorGate: finalGate.reference };
}

export async function verifyPrFixLineage(input, ref, verifyHandover, options = {}) {
  need(typeof verifyHandover === "function", "PR-fix lineage requires sealed review replay");
  const { repo, change, head, plan, mode, target } = input;
  const taskGuided = mode === "task-guided";
  const bundle = readPrFixBundle(ref, repo, options.workspace, options.records);
  const context = policyContext({ repo, change, plan, target });
  const { acceptanceChild, acceptedTaskIds } = bundle;
  const targeted = bundle.schemaVersion === 2;
  const range = prFixRange(repo, bundle.reviewedAncestor, head, acceptanceChild);
  const completion = targeted && proveTaskCompletion({ ...input, head: acceptanceChild }, bundle.reviewedAncestor, acceptedTaskIds);
  if (targeted) {
    need(context.directReviewer && (!options.requireAcceptedTaskIds || Array.isArray(options.acceptedTaskIds) &&
      acceptedTaskIds.every((id) => options.acceptedTaskIds.includes(id))) &&
      (taskGuided || acceptedTaskIds.length === completion.taskIds.length),
    "Targeted PR-fix task IDs differ from accepted native progress");
  }
  const active = `openspec/changes/${change}/`;
  need(range.files.every((file) => !file.startsWith(active) && file !== "openspec/config.yaml"),
    "PR-fix lineage cannot change frozen planning inputs or native task progress");
  const final = candidate(input, false);
  const original = candidate({ ...input, head: range.reviewedAncestor }, false);
  const child = targeted && candidate({ ...input, head: acceptanceChild }, false);
  need(context.lowTouch && (targeted ? child.tasksComplete : original.tasksComplete) &&
    final.tasksComplete && original.planDigest === final.planDigest,
    "PR-fix lineage needs an applicable integrated parent and completed native tasks");
  const declaration = retained(bundle.declaration, 65536);
  need(fields(declaration, ["schemaVersion", "change", "plan", "planDigest", "sourceSha256", "pullRequest",
    "range", "findings", "impacted", "postimages"]) && declaration.schemaVersion === bundle.schemaVersion, "Invalid PR-fix declaration");
  const pullRequest = verifySource(bundle.source, input, range, declaration, options.pullRequest, options.remediation === true);
  const impacted = declaration.impacted;
  need(Array.isArray(impacted) && impacted.length <= 256 && same(impacted, [...new Set(impacted)].sort()) &&
    impacted.every((file) => safePlanningPath(file) && !file.startsWith(active) && !range.files.includes(file)),
  "Invalid impacted postimage inventory");
  const coverage = [...range.files, ...impacted].sort();
  const postimages = committedPostimages(repo, head, coverage);
  need(same(postimages, declaration.postimages) && impacted.every((file) => postimages[file]),
    "PR-fix postimages are missing or changed");
  const gate = (ref, snapshot, gates) => {
    const run = verifyGateRun(retained(ref), { implementation: bundle.workspace, head: snapshot.head, tree: snapshot.tree,
      mode, change, plan, planDigest: snapshot.planDigest, gates });
    need(run.passed, "PR-fix disposable gates failed");
    return run;
  };
  const { gateAuthority, acceptedAncestorGate, approvedTaskGates } = options;
  const declaredGates = taskGuided ? (gateAuthority ? gateAuthority.gates : approvedTaskGates) :
    goalSnapshot(repo, head, change, context.parent, planning(repo, head, change, true)).contract.gates;
  if (taskGuided) {
    need(digest(gateAuthority ? gateAuthority.ancestorGate : acceptedAncestorGate) &&
      Array.isArray(declaredGates) && declaredGates.length > 0, "Missing approved Task-Guided PR-fix gate authority");
  }
  const originalGate = gate(bundle.ancestorGate, original, declaredGates);
  const authority = taskGuided ? { schemaVersion: 1, kind: "task-guided-pr-fix-gates", change, plan,
    planDigest: original.planDigest, policyTarget: target, policyRevision: context.parent,
    workspace: bundle.workspace, reviewedAncestor: original.head,
    ancestorGate: originalGate.reference, gates: declaredGates } : undefined;
  if (taskGuided) {
    need(gateAuthority ? same(gateAuthority, authority) : acceptedAncestorGate === originalGate.reference,
      "Task-Guided PR-fix gate authority differs from the accepted ancestor");
  }
  const acceptanceGate = targeted && gate(bundle.acceptanceGate, child, declaredGates);
  const finalGate = gate(bundle.finalGate, final, declaredGates);
  const { ancestorReview, deltaReview } = bundle;
  need([ancestorReview, deltaReview].every((review) => review.kind === "review-candidate" &&
    digest(review.expectFileSha256) && digest(review.requestFileSha256) && review.waivers === undefined) &&
    (targeted || ancestorReview.verifier === deltaReview.verifier && ancestorReview.verifierSha256 === deltaReview.verifierSha256),
  "PR-fix reviews need matching verifier pins and independent expectation seals");
  const parent = await verifyHandover(ancestorReview);
  const delta = await verifyHandover(deltaReview);
  if (options.remediation) need(Array.isArray(options.requiredAcceptance) && options.requiredAcceptance.length > 0 &&
    options.requiredAcceptance.every((item) => delta.request.acceptance.includes(item)),
  "PR remediation delta review lacks required regression or safeguard coverage");
  const host = options.hostConfigurationSha256 ?? parent.reviewConfigurationSha256;
  need(digest(host) && !parent.reviewSnapshot.prFix &&
    [parent, delta].every((review) => [repo, bundle.workspace].every((root) => separate(root, review.result.identity.workspace))) &&
    range.files.every((file) => withinScope(file, parent.request.scope) && (!targeted || withinScope(file, delta.request.scope))) &&
    ["approvalReference", "executionReference", "authorSession", "orchestrator", "writer"]
      .every((key) => parent.request.authority[key] === delta.request.authority[key]) &&
    ["group", "task", "action"].every((key) => parent.result.identity[key] === delta.result.identity[key]) &&
    (mode !== "goal-first" || [parent, delta].every((review) =>
      review.request.acceptance.includes(`goal-contract:${final.planDigest}`))),
  "PR-fix scope, review isolation or retained authority differs");
  const reviewed = checkReview(parent, original, context, originalGate, plan, host, "ancestor");
  const reReview = checkReview(delta, final, context, finalGate, acceptanceChild ?? original.head, host, "delta");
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
  const proof = { schemaVersion: bundle.schemaVersion, bundleSha256: ref.sha256, reviewedAncestor: original.head, head, pullRequest, policyTarget: target,
    ...(targeted ? { acceptanceChild, taskIds: completion.taskIds, acceptanceGate: acceptanceGate.reference } : {}),
    revisions: [...(targeted ? [acceptanceChild] : []), ...range.edges.map(({ revision }) => revision)],
    impacted, declarationSha256: bundle.declaration.sha256,
    ancestorReview: reviewed, deltaReview: reReview, ancestorGate: originalGate.reference, finalGate: finalGate.reference };
  return { proof, gateAuthority: authority };
}

export async function verifyRemediationCompletion({ input, reservation, lineage, regressionGate, verifyHandover, requireCheckout = true }) {
  const { identity, finding, decision } = reservation;
  need(reservation.kind === "pr-remediation-reservation" && decision?.action === "reserve-remediation" &&
    identity.mode === "goal-first" && input.head !== identity.candidate && input.change === identity.change &&
    input.plan === identity.plan && input["expect-plan"] === identity.planDigest, "Invalid remediation completion identity");
  const range = prFixRange(input.repo, identity.candidate, input.head);
  need(range.files.every((file) => decision.files.includes(file) && !file.startsWith("openspec/changes/") &&
    file !== "openspec/config.yaml") && decision.regressionPaths.every((file) => range.files.includes(file)),
  "Remediation differs from its bounded source and regression scope");
  if (requireCheckout) checkoutObservation(identity.workspace, input.head);
  const gate = verifyGateRun(retained(regressionGate), { implementation: identity.workspace, head: input.head,
    tree: exactTree(input.repo, input.head), mode: identity.mode, change: identity.change, plan: identity.plan,
    planDigest: identity.planDigest, gates: [finding.regressionArgv] });
  need(gate.passed, "Remediation regression gate failed");
  const bundle = readPrFixBundle(lineage, input.repo, identity.workspace, reservation.records);
  const declaration = retained(bundle.declaration, 65536);
  need(declaration.findings?.length === 1 && declaration.findings[0].id === finding.checkId &&
    declaration.findings[0].kind === finding.kind && declaration.findings[0].disposition === "fixed",
  "Remediation fix does not address the reserved finding");
  const verified = await verifyPrFixLineage(input, lineage, verifyHandover, { workspace: identity.workspace,
    records: reservation.records, pullRequest: decision.pullRequest, hostConfigurationSha256: reservation.hostConfigurationSha256,
    remediation: true, requiredAcceptance: [`regression-gate:${gate.reference}`, "remediation:regression-covered",
      "remediation:safeguards-preserved"] });
  need(verified.proof.reviewedAncestor === identity.candidate && verified.proof.head === input.head,
    "Remediation lineage differs from its reserved head");
  return { ...verified, regressionGate: gate.reference };
}

export async function verifyRemediationEvidence(input, evidence, lineage, verifyHandover, { finishReference, finishGrant, requireCheckout = true } = {}) {
  const reservation = retained(evidence?.reservation, 1024 * 1024);
  const completed = retained(evidence?.completion, 1024 * 1024);
  const root = privateRecords(reservation.records, [input.repo, reservation.identity.workspace]);
  need([evidence.reservation, evidence.completion, evidence.regressionGate, lineage].every((ref) =>
    typeof ref?.file === "string" && scopedPath(ref.file).startsWith(root + path.sep)) &&
    evidence.reservation.file === path.join(root, `pr-remediation-${sha256(stableJson(reservation.grantReference))}.json`) &&
    evidence.completion.file === evidence.reservation.file.replace(/\.json$/, "-completed.json") &&
    completed.schemaVersion === 1 && completed.kind === "pr-remediation-completed" &&
    completed.reservationSha256 === evidence.reservation.sha256 && completed.head === input.head &&
    (finishReference === undefined || reservation.grantReference === finishReference),
  "Remediation completion is not bound to the retained finish reservation");
  need([reservation.finishCheckpoint, reservation.finishRemote].every((ref) =>
    typeof ref?.file === "string" && scopedPath(ref.file).startsWith(root + path.sep)) &&
    reservation.finishRemote.sha256 === reservation.remoteSha256, "Missing original remediation finish evidence");
  const checkpoint = retained(reservation.finishCheckpoint, 1024 * 1024);
  need(checkpoint?.schemaVersion === 1 && checkpoint.kind === "protected-finish-checkpoint" && observed(checkpoint) && same(checkpoint.identity, reservation.identity) &&
    checkpoint.records === root && [checkpoint.grant, checkpoint.anchor].every((ref) =>
      typeof ref?.file === "string" && scopedPath(ref.file).startsWith(root + path.sep)), "Original remediation checkpoint differs");
  const grant = retained(checkpoint.grant, 1024 * 1024);
  const anchor = retained(checkpoint.anchor, 1024 * 1024);
  const remote = retained(reservation.finishRemote, 1024 * 1024);
  const identity = reservation.identity;
  need(grant.schemaVersion === 1 && grant.kind === "protected-finish" && observed(grant) && grant.reference === reservation.grantReference &&
    same(grant.identity, identity) && checkpoint.deadline === grant.deadline &&
    checkpoint.prs?.implementation === reservation.decision.pullRequest && observed(anchor) && anchor.kind === "finish-readiness-readback" &&
    anchor.ready === true && same(anchor.identity, identity) && anchor.grantReference === grant.reference && observed(remote) &&
    same(remote.identity, identity) && remote.grantReference === grant.reference &&
    anchor.hostConfigurationSha256 === reservation.hostConfigurationSha256, "Original remediation grant or readback differs");
  if (finishGrant) need(same({ ...finishGrant, identity: { ...finishGrant.identity, candidate: identity.candidate } }, grant),
    "Successor finish grant expands or differs from the original grant");
  const policy = policyContext({ repo: input.repo, change: identity.change, plan: identity.plan, target: identity.targetRevision });
  need(policy.parent === identity.policyRevision && policy.lowTouch, "Original remediation policy is not integrated");
  const goal = goalSnapshot(input.repo, identity.plan, identity.change, identity.policyRevision);
  const admitted = prRemediationAdmission({ policy, identity, grant, finding: reservation.finding, spend: reservation.spend,
    remote, remoteSha256: reservation.remoteSha256, goal, now: Date.parse(reservation.reservedAt) });
  need(same(admitted, reservation.decision) && admitted.action === "reserve-remediation",
    "Original remediation admission no longer verifies");
  const verified = await verifyRemediationCompletion({ input, reservation, lineage, regressionGate: evidence.regressionGate,
    verifyHandover, requireCheckout });
  need(same(completed.proof, { ...verified.proof, regressionGate: verified.regressionGate }),
    "Remediation completion differs from replayed exact-head evidence");
  return { ...verified, hostConfigurationSha256: reservation.hostConfigurationSha256 };
}

function verifyRemediationHold(spend, identity, records, hostConfigurationSha256, lowTouch) {
  const hold = spend.holdFile;
  need(typeof hold === "string" && path.dirname(hold) === spend.ledgerReference && digest(spend.holdSha256),
    "Missing retained review spend hold");
  privateRecords(spend.ledgerReference, [identity.repo, identity.workspace, records]);
  const heldBytes = readBounded(hold, 4096);
  const held = JSON.parse(decoder.decode(heldBytes));
  const stat = lstatSync(hold);
  const budget = lowTouch.budget && reviewAuthority(lowTouch, { phase: "finish", budget: held.budget }).budget;
  const upperTokens = budget && reviewTokenReservation(budget, held.invocations, reviewPacketCount(held));
  const accountingMatches = budget ? held.schemaVersion === 2 && same(budget, held.budget) &&
    (budget.mode === "unlimited" ? !Object.hasOwn(held, "upperTokens") :
      upperTokens === held.upperTokens &&
      held.upperTokens === spend.upperTokens && spend.heldTokens === held.upperTokens) :
    held.schemaVersion === 1 && held.upperUsdMicros === spend.upperUsdMicros && spend.heldUsdMicros === held.upperUsdMicros;
  const sealed = process.platform === "win32" ? (stat.mode & 0o200) === 0 && privatePath(hold, stat) :
    (stat.mode & 0o277) === 0 && stat.uid === process.getuid();
  need(stat.isFile() && stat.nlink === 1 && sealed && sha256(heldBytes) === spend.holdSha256 &&
    accountingMatches && held.mode === "auto-approved" && held.change === identity.change &&
    held.phase === "finish" && held.purpose === "candidate" && held.target === identity.candidate &&
    [held.requestSha256, held.exportSha256, held.configurationSha256, held.scopeSha256].every(digest) &&
    held.configurationSha256 === hostConfigurationSha256 &&
    Number.isSafeInteger(held.invocations) && held.invocations > 0 &&
    typeof held.reservedAt === "string" && Number.isFinite(Date.parse(held.reservedAt)) &&
    text(held.attempt) &&
    path.basename(hold) === sha256(stableJson([held.change, held.attempt]) + "\n") + ".json" &&
    !lstatSync(path.join(spend.ledgerReference, "settlement-" + path.basename(hold)), { throwIfNoEntry: false }) &&
    !lstatSync(path.join(path.dirname(spend.ledgerReference), ".direct-review-" + sha256(stableJson(held.change) + "\n")), { throwIfNoEntry: false }),
  "Review spend hold is untrusted, settled or differs from the finish scope");
}

function withRemediationHold(spend, identity, records, hostConfigurationSha256, lowTouch, action) {
  privateRecords(spend.ledgerReference, [identity.repo, identity.workspace, records]);
  const lock = path.join(spend.ledgerReference, "lock");
  try { mkdirSync(lock, { mode: 0o700 }); }
  catch { throw new Error("Review spend ledger is busy or unsettled"); }
  try { verifyRemediationHold(spend, identity, records, hostConfigurationSha256, lowTouch); return action(); }
  finally { rmdirSync(lock); }
}

export async function protectedRemediation({ input, state, policy, remote, now, hostConfigurationSha256, verifyHandover }) {
  const { identity, records, grant, read } = state;
  const request = input.remediation;
  need(request && ["reserve", "verify"].includes(request.action) && policy.lowTouch && identity.mode === "goal-first",
    "Remediation requires an adopting Goal-First finish grant");
  need(Number.isFinite(now) && now < Date.parse(grant.deadline), "Remediation finish grant has expired");
  if (request.action === "reserve") {
    const finding = read(request.finding);
    const spend = read(request.spend);
    const goal = goalSnapshot(identity.repo, identity.plan, identity.change, identity.policyRevision);
    const decision = prRemediationAdmission({ policy, identity, grant, finding, spend, remote,
      remoteSha256: input.finishRemote.sha256, goal, now });
    if (decision.action !== "reserve-remediation") return decision;
    const reservation = withRemediationHold(spend, identity, records, hostConfigurationSha256, policy.lowTouch, () => claimPrRemediation({ records, identity, grant, finding, spend,
      remoteSha256: input.finishRemote.sha256, decision, hostConfigurationSha256,
      finishCheckpoint: input.finishCheckpoint, finishRemote: input.finishRemote }));
    return { ...decision, action: "remediation-ready", reservation };
  }
  const reservation = read(request.reservation);
  need(same(reservation.identity, identity) && reservation.grantReference === grant.reference && reservation.records === records &&
    reservation.hostConfigurationSha256 === hostConfigurationSha256 &&
    request.reservation.file === path.join(records, `pr-remediation-${sha256(stableJson(grant.reference))}.json`),
  "Remediation reservation differs from this finish grant");
  need(remote.implementation?.state === "OPEN" && remote.implementation.head === identity.candidate &&
    remote.implementation.url === reservation.decision.pullRequest, "Remediation PR or head changed during the local cycle");
  verifyRemediationHold(reservation.spend, identity, records, hostConfigurationSha256, policy.lowTouch);
  const settlement = read(request.settlement);
  const budget = policy.lowTouch.budget;
  const unit = budget?.mode === "tokens" ? "Tokens" : "UsdMicros";
  const used = settlement["used" + unit];
  const amountSettled = budget?.mode === "unlimited" ? !Object.hasOwn(settlement, "usedTokens") :
    Number.isSafeInteger(used) && used >= 0 && used <= reservation.spend["upper" + unit];
  need(observed(settlement) && settlement.reservationSha256 === request.reservation.sha256 &&
    settlement.grantReference === grant.reference && settlement.processesSettled === true &&
    amountSettled && (!budget || !Object.hasOwn(settlement, "usedUsdMicros")) && Number.isFinite(settlement.usedMinutes) &&
    settlement.usedMinutes >= 0 && settlement.usedMinutes <= reservation.spend.upperMinutes &&
    ![grant.reference, reservation.finding.reference, reservation.spend.reference].includes(settlement.reference),
  "Remediation settlement or held spend is unverified");
  need([request.lineage, request.regressionGate].every((ref) => typeof ref?.file === "string" &&
    ref.file.startsWith(records + path.sep)), "Remediation evidence is outside retained records");
  const candidateInput = { repo: identity.repo, change: identity.change, head: request.head, base: identity.policyRevision,
    plan: identity.plan, target: identity.targetRevision, mode: identity.mode, "expect-plan": identity.planDigest };
  const verified = await verifyRemediationCompletion({ input: candidateInput, reservation, lineage: request.lineage,
    regressionGate: request.regressionGate, verifyHandover });
  need(settlement.head === request.head && settlement.reviewReference === verified.proof.deltaReview.reference &&
    settlement.regressionGate === verified.regressionGate, "Remediation settlement differs from the reviewed exact candidate");
  const completion = withRemediationHold(reservation.spend, identity, records, hostConfigurationSha256, policy.lowTouch, () => completePrRemediation({
    reservationRef: request.reservation, reservation, head: request.head,
    proof: { ...verified.proof, regressionGate: verified.regressionGate } }));
  return { action: "remediation-complete", reason: null, remoteWrites: false, head: request.head,
    lineage: request.lineage, completion, regressionGate: verified.regressionGate };
}

export function verifyPrFixIntegration(input, proof, integrated, verified) {
  const { repo, plan, head } = input;
  ancestor(repo, proof.reviewedAncestor, head);
  ancestor(repo, head, integrated);
  ancestor(repo, integrated, verified);
  // Carry forward the original full review only where integrated trees preserve its coverage.
  const reviewedPaths = [...new Set([...changedFiles(repo, plan, proof.reviewedAncestor),
    ...changedFiles(repo, proof.reviewedAncestor, head), ...proof.impacted])];
  const expected = committedPostimages(repo, head, reviewedPaths);
  for (const revision of new Set([integrated, verified])) {
    need(same(committedPostimages(repo, revision, reviewedPaths), expected),
      "Integrated history changed a reviewed PR-fix postimage");
  }
}

export function createPrFixRange({ repository, commit, ancestor, git, commitParents, changedFiles, fullOid, inspectImmutableStore, childEnv, entries, inspectAttributeFree, immutableReads, runGit, rememberImmutable, decode, committedPostimages }) {
function requireThat(condition, message) { if (!condition) throw new Error(message); }
// The review reads every edge patch, including changes invisible in the final net diff.
function prFixRange(repo, reviewedAncestor, head, acceptanceChild) {
  repository(repo);
  commit(repo, reviewedAncestor);
  commit(repo, head);
  ancestor(repo, reviewedAncestor, head);
  const fixBase = acceptanceChild ?? reviewedAncestor;
  if (acceptanceChild !== undefined) {
    commit(repo, acceptanceChild);
    requireThat(samePaths([reviewedAncestor], commitParents(repo, acceptanceChild)) &&
      samePaths([acceptanceChild], commitParents(repo, head)), "Targeted PR-fix requires exactly the acceptance child and one fix commit");
  }
  const revisions = git(repo, "rev-list", "--reverse", "--max-count=17", `${fixBase}..${head}`).trim().split(/\s+/);
  requireThat(revisions.length > 0 && revisions.length <= 16 && revisions.at(-1) === head, "Unbounded or empty PR-fix ancestry");
  let previous = fixBase;
  let bytes = 0;
  const edges = revisions.map((revision) => {
    const parents = commitParents(repo, revision);
    requireThat(parents.length === 1 && parents[0] === previous, "Ambiguous PR-fix ancestry");
    const files = changedFiles(repo, previous, revision);
    requireThat(files.length > 0 && files.length <= 256 && files.every(safePlanningPath), "Unsafe or empty PR-fix edge");
    const args = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
      "--no-relative", "--diff-algorithm=myers", "--no-indent-heuristic", "--full-index",
      "--src-prefix=a/", "--dst-prefix=b/", "--unified=3", previous, revision, "--"];
    let before, after, store;
    if (fullOid(previous) && fullOid(revision) && inspectImmutableStore(repo, childEnv())) {
      try { before = entries(repo, previous); after = entries(repo, revision); store = inspectAttributeFree(repo, childEnv(), before, after); }
      catch { /* Unusual inventories retain the original live Git diff path. */ }
    }
    const key = store && `${store.key}\0${JSON.stringify(args)}`;
    const output = key && immutableReads.has(key) ? Buffer.from(immutableReads.get(key)) : runGit(repo, 65536, args);
    if (store && inspectAttributeFree(repo, childEnv(), before, after)?.key === store.key) rememberImmutable(key, output);
    const patch = decode(output, "Invalid PR-fix patch encoding");
    bytes += Buffer.byteLength(patch);
    requireThat(bytes <= 65536 && !/^Binary files .* differ$/m.test(patch), "PR-fix patches exceed the review boundary");
    previous = revision;
    return { revision, files, patch };
  });
  const files = changedFiles(repo, fixBase, head);
  requireThat(files.length > 0 && samePaths(files, edges.flatMap((edge) => edge.files)), "PR-fix edges escape the final fix scope");
  if (acceptanceChild !== undefined) {
    requireThat(files.length <= 3, "Targeted PR-fix requires one to three modified files");
    const before = committedPostimages(repo, fixBase, files);
    const after = committedPostimages(repo, head, files);
    requireThat(files.every((file) => before[file] && after[file] && before[file].mode === after[file].mode &&
      before[file].oid !== after[file].oid), "Targeted PR-fix cannot change file mode or topology");
  }
  return { reviewedAncestor, ...(acceptanceChild === undefined ? {} : { acceptanceChild }), head, files, edges };
}
function samePaths(files, all) {
  return JSON.stringify(files) === JSON.stringify([...new Set(all)].sort());
}

return prFixRange;
}
