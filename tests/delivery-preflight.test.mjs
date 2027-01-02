import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import limits from "../scripts/limits.json" with { type: "json" };
import test from 'node:test';
import { packageFileMaximum } from '../scripts/check-candidate-contracts.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, mkdirSync, readFileSync, renameSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deliveryFeasibility, discoverMechanicalCompanions, pythonProbe, runPrePrHook, verifyMechanicalCompanions } from '../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs';
import { archivePromotionState, stampPromotedSpecs, verifyRecordOnlyClosure } from '../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs';
import { archiveChange } from '../skills/software-development/openspec-delivery/scripts/records-maintenance.mjs';
import { createRepresentation, sha256 } from '../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs';
import { observePullRequest, watchPullRequest } from '../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs';
import { compareRebasedPatches } from '../skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs';
import { approvalSummary, taskLines } from '../skills/software-development/openspec-delivery/scripts/operator-planning.mjs';
import * as preflight from '../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs';
import { taskCompletionMatches, workerStop } from '../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs';
import * as finish from '../skills/software-development/openspec-delivery/scripts/protected-finish.mjs';
import * as evaluate from '../skills/software-development/openspec-delivery/scripts/delivery-evaluation.mjs';
import * as policyChecks from '../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs';
import * as recordsApi from '../skills/software-development/openspec-delivery/scripts/operator-records.mjs';
import * as external from '../skills/software-development/openspec-delivery/scripts/external-verification.mjs';
import { withinScope } from '../skills/software-development/openspec-delivery/scripts/delivery-control.mjs';
import { companionChanges, verifyCompanionChanges } from '../skills/software-development/openspec-delivery/scripts/operator-planning.mjs';

const pin = 'a'.repeat(64), revision = 'b'.repeat(40);
const location = (name) => path.resolve('evaluation-fixture', name);
const subject = {
  repo: location('repo'), workspace: location('work'), repository: 'owner/project', change: 'example',
  branch: 'change/example', target: 'main', issue: 'https://github.com/owner/project/issues/1',
  candidate: revision, plan: 'c'.repeat(40), planDigest: pin, mode: 'goal-first',
  targetRevision: 'd'.repeat(40), policyRevision: 'e'.repeat(40),
};
const requestFor = (id) => ({ repo: id.repo, change: id.change, mode: id.mode, head: id.candidate,
  plan: id.plan, base: id.policyRevision, target: id.targetRevision, 'expect-plan': id.planDigest });

test('evaluation retains public helper identities and mechanical companion boundaries', () => {
  for (const key of ['need', 'observed', 'same', 'text']) assert.equal(recordsApi[key], evaluate[key]);
  assert.equal(external.finishTimestamp, evaluate.finishTimestamp);
  assert.equal(external.prUrl, evaluate.prUrl);
  assert.equal(withinScope, evaluate.withinScope);
  const file = 'README.md';
  const changes = companionChanges(file, '@@ -4 +4 @@\n-skill 1.0.0\n+skill 1.0.1');
  const assertions = [{ skill: 'demo', line: 4, text: 'skill 1.0.0' }];
  const verify = (next) => verifyCompanionChanges(file, changes, assertions,
    new Map([['demo', [['1.0.0', next]]]]), new Map());
  verify('1.0.1');
  assert.throws(() => verify('1.0.2'), /Non-mechanical/);
  assert.throws(() => companionChanges(file, '+new'), /Non-mechanical/);
});

test('portable delivery status thresholds match repository policy', async () => {
  const source = readFileSync(new URL('../skills/software-development/openspec-delivery/scripts/delivery-status.mjs', import.meta.url), 'utf8');
  assert.match(source, /const packageFileMax = 150;/);
  assert.match(source, /const packageFileWarn = 46;/);
  assert.match(source, /const coreScriptWarnBytes = 50_000;/);
  assert.match(source, /const coreScriptMaxBytes = 120_000;/);
  assert.match(source, /const scriptLineWarn = 900;/);
  assert.equal(limits.packageFileMax, 150);
  assert.equal(limits.scriptWarnBytes, 50_000);
  assert.equal(limits.scriptMaxBytes, 120_000);
  assert.equal(limits.scriptMaxLines, 900);
  assert.equal(limits.scriptInspectionMaxBytes, limits.scriptMaxBytes);
});

test('evaluation binds checkpoint paths, deadlines, proposals and publication to the candidate', () => {
  const identity = subject, records = location('records');
  const seal = { schemaVersion: 1, verified: true, reference: 'seal', identity, keepWorktree: true,
    deadline: '2026-01-01T01:00:00.000Z' };
  const checkpoint = { ...seal, records, kind: 'protected-finish-checkpoint',
    observedAt: '2026-01-01T00:01:00.000Z', prs: { implementation: null, closure: null } };
  const input = { ...requestFor(identity), finishCheckpoint: { file: path.join(records, 'state') } };
  evaluate.verifyCheckpointIdentity(input, checkpoint);
  assert.throws(() => evaluate.verifyCheckpointIdentity(input, { ...checkpoint, records: records + '2' }), /location/);
  const grant = { ...seal, kind: 'protected-finish', startedAt: '2026-01-01T00:00:00.000Z', uiDeclaration: null };
  const now = Date.parse(checkpoint.observedAt);
  assert.equal(evaluate.verifyCheckpointGrant(checkpoint, grant, now).observation, now);
  assert.throws(() => evaluate.verifyCheckpointGrant(checkpoint, grant, now - 1), /deadline/);
  const proposal = '---\ngithub_issue: ' + identity.issue + '\n---\n';
  evaluate.verifyFinishIssue(proposal, identity);
  assert.throws(() => evaluate.verifyFinishIssue(proposal, { issue: null }), /finish issue/);
  const ready = { ...identity, ready: true, head: revision, keepWorktree: true };
  evaluate.verifyPublicationReadiness(ready, checkpoint, {}, {});
  assert.throws(() => evaluate.verifyPublicationReadiness(ready, { identity, keepWorktree: false }, {}, {}), /readiness/);
});

function acceptedReview(head, base, session) {
  const { change, plan, planDigest, policyRevision, targetRevision } = subject;
  const identity = { change, candidate: head, inputs: {}, workspace: location(session), task: '1.1', implementerSession: 'worker' };
  const reviewProof = { reference: session, session, statusSha256: pin, reviewedHead: head, reviewedPlan: plan,
    reviewedPlanDigest: planDigest, zeroWaiver: true };
  return {
    phase: 'complete', deliveryAccepted: false, reviewProof, sessions: [session], reviewConfigurationSha256: pin,
    reviewSnapshot: { target: head, base, plan, planDigest },
    reviewPolicyBinding: { parent: policyRevision, target: targetRevision },
    request: { identity, acceptance: ['gate-run:gate', 'goal-contract:' + pin], authority: {}, scope: ['src'] },
    result: { identity, runtime: { readOnly: true, session }, report: { sha256: session }, status: 'completed',
      verdict: 'no_findings', nativeVerdict: 'Verdict: No findings', findings: [], coverageLimitations: [] },
  };
}

test('evaluation rejects stale review bindings, failed parent gates and non-independent local review', () => {
  const identity = subject, gate = { passed: true, reference: 'gate' };
  const review = acceptedReview(revision, identity.plan, 'reader');
  const policy = { planDigest: pin, inputs: {} };
  const readback = { session: 'reader', reference: 'reader', reviewProof: review.reviewProof };
  const binding = { policy, identity, readback, head: revision, base: identity.plan, gate, host: pin };
  assert.equal(evaluate.verifyReviewBinding(review, binding), review.reviewProof);
  assert.throws(() => evaluate.verifyReviewBinding(review, { ...binding, head: identity.plan }), /matching proof/);
  const anchor = { hostConfigurationSha256: pin, implementationReview: readback,
    taskCompletion: { acceptedTaskIds: ['1.1'], reviewedGateReference: gate.reference } };
  const complete = (g) => evaluate.verifyCompletionReview(review, g, { reviewedParent: revision }, policy, identity, anchor);
  complete(gate);
  assert.throws(() => complete({ ...gate, passed: false }), /original gates/);
  const local = () => evaluate.verifyLocalReview({ ...requestFor(identity), workspace: identity.workspace,
    hostConfigurationSha256: pin }, review, { digest: pin, inputs: {} }, { digest: pin });
  assert.equal(local().parent, revision);
  review.request.authority.authorSession = 'reader';
  assert.throws(local, /zero-waiver/);
});

test('evaluation confines handover evidence and delegation to sealed scope and budgets', () => {
  const handover = { kind: 'review-candidate', expectFileSha256: pin, request: location('req'),
    expect: location('expect'), exportDirectory: location('export'), output: location('output') };
  const context = { lowTouch: true, inputs: {} };
  const input = { ...requestFor(subject), handover, restrictions: { group: null } };
  evaluate.verifyHandoverRequest(input, { context });
  assert.throws(() => evaluate.verifyHandoverRequest({ handover: {} }, { context }), /sealed/);
  const id = { ...subject, role: 'implementer', candidate: null, inputs: {} };
  const handoff = { request: { identity: id, authority: {} } };
  const binding = { identity: subject, context };
  evaluate.verifyHandoverIdentity(input, handoff, binding);
  assert.throws(() => evaluate.verifyHandoverIdentity({ ...input, attempt: { id: 'later' } }, handoff, binding), /authority/);
  evaluate.verifyReviewLocations(input, handoff, binding);
  assert.throws(() => evaluate.verifyReviewLocations({ ...input, repo: handover.output }, handoff, binding), /overlaps/);
  const harness = { sha256: pin };
  const attached = { reviewSnapshot: { harness: 'run' }, reviewHarnessReferenceSha256: sha256(JSON.stringify(harness)),
    reviewAttachments: { run: pin } };
  evaluate.verifyHarnessAttachment({ ...input, harness }, attached, harness);
  assert.throws(() => evaluate.verifyHarnessAttachment({ ...input, harness }, attached, { sha256: 'other' }), /harness/);
  const grant = { budgets: { minutes: 5, corrections: 1 }, stop: 'local' };
  const delegate = (limit) => evaluate.delegatedAuthority(input, { verifiedGrant: grant,
    request: { scope: ['src/file'], budget: { unit: 'minutes', limit } } }, { grant }, { contract: { scope: ['src'] } });
  assert.equal(delegate(5).grant, grant);
  assert.throws(() => delegate(6), /expands/);
  const lineage = { ancestorReview: handover, ancestorGate: 'gate' };
  evaluate.verifyFinishLineage({ ...input, gateRun: 'gate' }, lineage);
  assert.throws(() => evaluate.verifyFinishLineage({ ...input, gateRun: 'other' }, lineage), /original/);
});

test('evaluation verifies receipt identity, custody, integration and gate rows', () => {
  const { change, issue, planDigest } = subject;
  const snapshot = { head: revision, planDigest };
  const options = { change, issue };
  const row = { command: 'test', commit: revision, exitCode: 0, evidence: 'log' };
  const review = { ...snapshot, schemaVersion: 1, change, issueUrl: issue, verdict: 'pass', reviewer: 'reader',
    reference: 'report', findings: [], gates: [row] };
  const value = { schemaVersion: 1, review, gates: [row], integrationReference: 'https://github.com/owner/project/pull/2' };
  evaluate.verifyEvidenceIdentity(review, options);
  assert.throws(() => evaluate.verifyEvidenceIdentity(review, { ...options, change: 'other' }), /identity/);
  evaluate.verifyEvidenceReview(review, snapshot, options);
  assert.throws(() => evaluate.verifyEvidenceReview({ ...review, findings: ['open'] }, snapshot, options), /Unresolved/);
  evaluate.verifyReceiptCustody(value, options);
  assert.throws(() => evaluate.verifyReceiptCustody(value, options, true), /Waived/);
  evaluate.verifyReceiptReview(value, snapshot, options);
  assert.throws(() => evaluate.verifyReceiptReview({ ...value, integrationReference: issue }, snapshot, options), /integration PR/);
  evaluate.verifyReceiptGates(value, snapshot, revision);
  assert.throws(() => evaluate.verifyReceiptGates(value, snapshot, 'other'), /wrong-revision/);
  evaluate.verifyDirectRows(value, [row], [row]);
  assert.throws(() => evaluate.verifyDirectRows(value, [row], []), /receipt gates/);
});

test('evaluation rejects duplicate tree paths, invalid archive dates and edits outside the checkbox', () => {
  const entry = '100644 blob ' + revision + '\tfile\0';
  assert.equal(evaluate.parseGuardTree(entry).get('file').oid, revision);
  assert.throws(() => evaluate.parseGuardTree(entry.repeat(2)), /Duplicate/);
  assert.equal(evaluate.parseClosureTree(Buffer.from(entry)).get('file').mode, '100644');
  assert.throws(() => evaluate.parseClosureTree(Buffer.from(entry.repeat(2))), /Duplicate/);
  const closure = (date) => {
    const archive = 'openspec/changes/archive/' + date + '-example';
    return evaluate.verifyClosurePaths({ archive, change: 'example', verified: revision, head: revision,
      receiptPath: archive + '/evidence/receipt.json', receiptSha256: pin });
  };
  assert.equal(closure('2026-02-28'), 'openspec/changes/example/');
  assert.throws(() => closure('2026-02-29'), /Invalid archive/);
  const before = '- [ ] 1.1 test\n';
  const edit = (after) => evaluate.verifyTaskEdits(before, after, taskLines(before).states, ['1.1']);
  const checked = before.replace('[ ]', '[x]');
  assert.deepEqual(edit(checked), ['1.1']);
  assert.throws(() => edit(checked + 'extra'), /other byte changes/);
});

test('evaluation binds direct custody and authority to the sealed identity and closure commands', () => {
  const identity = subject, request = requestFor(identity), records = location('records');
  const authority = { schemaVersion: 1, kind: 'direct-edit-authority', authorized: true, identity, reference: 'seal',
    orchestrator: 'driver', hostConfigurationSha256: pin, verifierSha256: pin, closureGates: [['npm', 'test']],
    integrated: 'merged', verified: 'verified', pullRequest: 'pr' };
  const custody = { schemaVersion: 1, kind: 'direct-edit-custody', identity, records, authority, implementationGate: {},
    integratedGate: {}, implementationReview: {}, mergeReadbacks: {}, hostConfigurationSha256: pin,
    handover: { verifier: location('verifier'), verifierSha256: pin } };
  assert.equal(evaluate.verifyDirectCustody(custody, request, identity.issue), identity);
  assert.throws(() => evaluate.verifyDirectCustody(custody, request, null), /identity/);
  evaluate.verifySealAuthority(authority, request, identity.workspace);
  assert.throws(() => evaluate.verifySealAuthority(authority, request, records), /authority/);
  const verify = (a) => evaluate.verifyDirectAuthority(a, custody, 'merged', 'verified', 'pr', records);
  verify(authority);
  assert.throws(() => verify({ ...authority, closureGates: [['npm', 'build']] }), /authority/);
});

test('evaluation requires independent PR-fix sessions, pinned attachments and bounded scope', () => {
  const { plan, change, policyRevision, targetRevision } = subject;
  const parent = acceptedReview('ancestor', plan, 'first'), delta = acceptedReview(revision, 'child', 'second');
  const completion = { taskIds: ['1.1'] };
  const bundle = { schemaVersion: 2, workspace: subject.workspace, acceptanceChild: 'child', acceptedTaskIds: ['1.1'],
    declaration: { sha256: pin }, source: { sha256: pin } };
  delta.reviewSnapshot.prFix = { impacted: [], declaration: 'decl', source: 'src', acceptance: completion };
  delta.reviewAttachments = { decl: pin, src: pin };
  const context = { change, inputs: {}, planDigest: pin, parent: policyRevision, target: targetRevision };
  const gate = { reference: 'gate' };
  const check = () => evaluate.verifyPrFixReviews({ input: requestFor(subject), parent, delta, bundle, context, completion,
    original: { plan, head: 'ancestor' }, final: { plan, head: revision, planDigest: pin }, range: { files: ['src/a'] },
    options: {}, originalGate: gate, finalGate: gate, impacted: [] });
  assert.equal(check().reReview.session, 'second');
  delta.sessions.push('first');
  assert.throws(check, /fresh packet/);
  delta.sessions.pop();
  delta.reviewAttachments.src = 'changed';
  assert.throws(check, /exact-delta/);
  const pins = { requestFileSha256: pin, expectFileSha256: pin };
  assert.equal(evaluate.reviewPins(pins), true);
  assert.equal(evaluate.reviewPins({ ...pins, waivers: [] }), false);
  assert.equal(evaluate.reviewOutside(parent, subject.repo, subject.workspace), true);
  assert.equal(evaluate.reviewOutside(parent, location('first'), subject.workspace), false);
  const scope = (file) => policyChecks.verifyPrFixScope(bundle, { directReviewer: true }, {}, completion, false, change, { files: [file] });
  assert.equal(scope('src/a'), 'openspec/changes/example/');
  assert.throws(() => scope('openspec/config.yaml'), /frozen planning/);
});

test('evaluation requires exact rebase fields and a fresh zero-waiver packet', () => {
  const bundle = { schemaVersion: 2, kind: 'clean-rebase-review', workspace: subject.workspace, oldPlan: 'plan',
    oldBase: 'base', oldTarget: 'target', reviewedHead: 'parent', acceptedHead: 'child', oldGate: {}, successorGate: {},
    authority: {}, review: {}, completion: null, deltaReview: {} };
  assert.equal(policyChecks.verifyRebaseBundle(bundle, {}), true);
  assert.throws(() => policyChecks.verifyRebaseBundle({ ...bundle, extra: true }, {}), /bundle/);
  const check = (session) => policyChecks.verifyRebaseSessions({ sessions: ['first'] }, { sessions: [session] },
    { reference: 'a' }, { session, reference: 'b', reviewProof: { zeroWaiver: true } });
  check('second');
  assert.throws(() => check('first'), /fresh/);
});

test('evaluation rejects remediation grant drift, unchanged heads and mismatched spend holds', () => {
  const identity = subject, grantReference = 'grant';
  const reservation = { kind: 'pr-remediation-reservation', identity, grantReference, hostConfigurationSha256: pin,
    decision: { action: 'reserve-remediation', pullRequest: 'pr' } };
  const input = requestFor(identity);
  policyChecks.verifyRemediationScope({ ...input, head: 'fixed' }, reservation);
  assert.throws(() => policyChecks.verifyRemediationScope(input, reservation), /completion identity/);
  const observation = { identity, verified: true, reference: grantReference, grantReference };
  const grant = { ...observation, schemaVersion: 1, kind: 'protected-finish', deadline: 'deadline' };
  const anchor = { ...observation, kind: 'finish-readiness-readback', ready: true, hostConfigurationSha256: pin };
  const check = (successor) => evaluate.verifyRemediationGrant(reservation,
    { deadline: grant.deadline, prs: { implementation: 'pr' } }, grant, anchor, observation, successor);
  check(grant);
  assert.throws(() => check({ ...grant, deadline: 'later' }), /Successor/);
  const matches = (heldUsdMicros) => evaluate.verifyHoldAccounting({ schemaVersion: 1, upperUsdMicros: 10 },
    { upperUsdMicros: 10, heldUsdMicros }, {});
  assert.equal(matches(10), true);
  assert.equal(matches(11), false);
});

test('finish matches only the exact completion edge and preserves unsettled worker stops', () => {
  assert.equal(finish.taskCompletionMatches, taskCompletionMatches);
  const edge = { reviewedParent: 'parent', acceptanceChild: 'child', taskIds: ['1.1'] };
  assert.equal(taskCompletionMatches(edge, { ...edge, reviewedGateReference: 'gate' }), true);
  assert.equal(taskCompletionMatches(edge, { ...edge, acceptanceChild: 'other' }), false);
  assert.equal(workerStop({ phase: 'settling' }).reason, 'ORIGINAL_SETTLEMENT_PENDING');
  assert.equal(workerStop({ result: { status: 'completed' } }), null);
});

test('planning exports preserve native checkboxes and reject a changed card summary', () => {
  assert.equal(preflight.taskLines, taskLines);
  assert.equal(preflight.approvalSummary, approvalSummary);
  assert.equal(taskLines('- [x] 1.1 Verify').normalized, '- [ ] 1.1 Verify');
  const context = { change: 'demo', parent: 'base', inputs: { plan: 'hash' }, changedPaths: ['plan'] };
  const workspace = { workspace: 'checkout', branch: 'demo', head: 'base' };
  const policy = { mode: 'task-guided' };
  const freeze = { action: 'freeze-ready', change: 'demo', policyRevision: 'base', workspace,
    policy, inputs: context.inputs, proposal: { draftOnly: false } };
  const summary = { gates: ['test'] };
  const cardScope = { verified: true, reference: 'scope', planDigest: 'digest', summary };
  const check = (cardSummary) => approvalSummary({ cardSummary, cardScope }, { context, policy },
    { planDigest: 'digest' }, workspace, freeze);
  assert.equal(check(summary), summary);
  assert.throws(() => check({ gates: [] }), /Task-Guided scope/);
});

const removeTempDirOptions = { recursive: true, force: true, maxRetries: 6, retryDelay: 50 };

test('core scripts, current specs and package inventories retain declared headroom', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const delivery = 'skills/software-development/openspec-delivery';
  const review = 'skills/autonomous-ai-agents/autonomous-implementation-review';
  for (const file of [`${delivery}/scripts/delivery-cli.mjs`, `${delivery}/scripts/change-guard.mjs`,
    `${delivery}/scripts/protected-finish.mjs`, `${review}/scripts/review-inputs.mjs`, `${review}/scripts/review-candidate.mjs`]) {
    assert.ok(statSync(path.join(root, file)).size <= limits.scriptMaxBytes, file);
  }
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ?
    files(path.join(dir, entry.name)) : entry.isFile() ? [path.join(dir, entry.name)] : []);
  for (const file of files(path.join(root, 'openspec/specs')).filter((name) => name.endsWith('.md'))) {
    assert.ok(statSync(file).size <= limits.specMaxBytes, file);
  }
  for (const skill of [delivery, review]) {
    const limit = packageFileMaximum(path.basename(skill));
    assert.ok(files(path.join(root, skill)).length <= limit, skill);
    for (const file of files(path.join(root, skill, 'scripts'))) assert.ok(statSync(file).size <= limits.scriptMaxBytes, file);
  }
  assert.ok(statSync(path.join(root, delivery, 'scripts/change-guard.mjs')).size <= limits.scriptMaxBytes);
  for (const file of ['low-touch-policy.mjs', 'planning-inventory.mjs', 'operator-recovery.mjs']) {
    assert.deepEqual(readFileSync(path.join(root, delivery, 'scripts', file)),
      readFileSync(path.join(root, review, 'scripts', file)));
  }
});

test('PR watch settles required checks by default and waits for optional Deep Review on request', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 2000, intervalMs: 1000, requiredChecks: ['verify'] };
  let time = 0;
  const threads = { totalUnresolved: 0, unresolvedThreads: [] };
  const observe = async () => {
    const optional = time ? 'success' : 'pending';
    return { head, prState: 'OPEN', checks: ['success', optional], mergeStateStatus: 'BLOCKED', reviewThreads: threads,
      namedChecks: [{ name: 'verify', state: 'success' }, { name: 'Aikido Security: Deep Review', state: optional }] };
  };
  const options = { observe, now: () => time, sleep: async (ms) => { time += ms; } };
  assert.equal((await watchPullRequest(input, options)).observations, 1);
  assert.equal(time, 0);
  const result = await watchPullRequest({ ...input, settleAll: true }, options);
  assert.equal(result.state, 'complete');
  assert.equal(result.observations, 2);
  assert.equal(result.mergeStateStatus, 'BLOCKED');
  assert.deepEqual(result.unresolvedThreads, []);
  assert.deepEqual(result.checks.map(({ state }) => state), ['success', 'success']);
  time = 0;
  const timedOut = await watchPullRequest({ ...input, settleAll: true, timeoutMs: 1000 }, options);
  assert.equal(timedOut.state, 'timeout');
  assert.equal(timedOut.checks[1].state, 'pending');
  const failedOptional = await watchPullRequest({ ...input, settleAll: true }, {
    ...options,
    observe: async () => ({ head, prState: 'OPEN', checks: ['success', 'failure'], mergeStateStatus: 'BLOCKED', reviewThreads: threads,
      namedChecks: [{ name: 'verify', state: 'success' }, { name: 'Aikido Security: Deep Review', state: 'failure' }] })
  });
  assert.equal(failedOptional.state, 'failure');
});

test('settle-all confirms every paginated run and rechecks the PR head', async () => {
  const head = 'a'.repeat(40);
  const replacement = 'b'.repeat(40);
  const name = 'Aikido Security: Deep Review';
  const rollup = [{ __typename: 'CheckRun', name, status: 'IN_PROGRESS' }];
  const run = (checkHead, finalHead) => {
    let prReads = 0;
    return async (_command, args) => {
      if (args[0] === 'pr') {
        assert.match(args.at(-1), /statusCheckRollup/);
        const final = prReads++ > 0;
        return { stdout: JSON.stringify({ headRefOid: final ? finalHead : head, state: 'OPEN', mergeStateStatus: 'CLEAN',
          statusCheckRollup: final ? [{ ...rollup[0], status: 'COMPLETED', conclusion: 'SUCCESS' }] : rollup }) };
      }
      if (args.includes('--paginate')) return { stdout: JSON.stringify({ total_count: 1, check_runs: [
        { name, head_sha: checkHead, id: 1, status: 'completed', conclusion: 'success' },
      ] }) };
      return emptyReviewThreads();
    };
  };
  const input = { repository: 'owner/repo', number: 42, timeoutMs: 5000, settleAll: true };
  assert.equal((await observePullRequest(input, run(head, head))).namedChecks[0].state, 'success');
  assert.equal((await observePullRequest(input, run(head, replacement))).head, replacement);
  await assert.rejects(observePullRequest(input, run(replacement, head)), /stale check-run/);
});

function emptyReviewThreads() {
  return { stdout: JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: {
    nodes: [], pageInfo: { hasNextPage: false },
  } } } } }) };
}

test('settle-all rejects a legacy-only rollup with a hidden pending check run', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 2000, intervalMs: 1000,
    requiredChecks: ['verify'], settleAll: true };
  let time = 0;
  let inventoryQueries = 0;
  const run = async (_command, args) => {
    if (args[0] === 'pr') return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', mergeStateStatus: 'BLOCKED',
      statusCheckRollup: [{ __typename: 'StatusContext', context: 'verify', state: 'SUCCESS' }] }) };
    assert.ok(args.includes('--paginate'));
    inventoryQueries++;
    return { stdout: JSON.stringify({ total_count: 1, check_runs: [
      { name: 'Aikido Security: Deep Review', head_sha: head, id: 2, status: 'in_progress', conclusion: null },
    ] }) };
  };
  const result = await watchPullRequest(input, {
    observe: (query) => observePullRequest(query, run),
    now: () => time,
    sleep: async (ms) => { time += ms; },
  });
  assert.equal(time, input.timeoutMs);
  assert.equal(result.observations, 2);
  assert.equal(inventoryQueries, 2);
  assert.equal(result.state, 'unverified');
  assert.match(result.detail, /Incomplete check-run rollup/);
});

test('settle-all repeats the bounded observation for a new or restarted check', async () => {
  const head = 'a'.repeat(40);
  const input = { repository: 'owner/repo', number: 42, head, timeoutMs: 4000, intervalMs: 1000,
    requiredChecks: ['verify'], settleAll: true };
  const makeRun = (name, id, pending = false) => ({ name, id, head_sha: head, details_url: 'https://example.test/' + name,
    status: pending ? 'in_progress' : 'completed', conclusion: pending ? null : 'success' });
  const verify = makeRun('verify', 1);
  const checkName = 'Aikido Security: Deep Review';
  const old = makeRun(checkName, 2);
  const restarted = makeRun(checkName, 3, true);
  const complete = makeRun(checkName, 3);
  const rollup = (runs) => runs.map((run) => ({ __typename: 'CheckRun', name: run.name, detailsUrl: run.details_url,
    status: run.status.toUpperCase(), conclusion: run.conclusion?.toUpperCase() }));
  for (const [initial, confirmation] of [
    [[verify], [verify, restarted]],
    [[verify, old], [verify, restarted]],
    // Same visible rollup on both reads, but a replacement run ID in REST.
    [[verify, old], [verify, complete]],
  ]) {
    let time = 0;
    let prReads = 0;
    let inventories = 0;
    const run = async (_command, args) => {
      const active = time === 0 ? initial : time === 1000 ? [verify, restarted] : [verify, complete];
      if (args[0] === 'pr') {
        assert.match(args.at(-1), /statusCheckRollup/);
        const runs = prReads++ === 1 ? confirmation : active;
        return { stdout: JSON.stringify({ headRefOid: head, state: 'OPEN', mergeStateStatus: 'BLOCKED', statusCheckRollup: rollup(runs) }) };
      }
      if (args.includes('--paginate')) {
        const runs = inventories++ === 1 && time === 0 ? confirmation : active;
        return { stdout: JSON.stringify({ total_count: runs.length, check_runs: runs }) };
      }
      return emptyReviewThreads();
    };
    const result = await watchPullRequest(input, { observe: (query) => observePullRequest(query, run), now: () => time,
      sleep: async (ms) => { time += ms; } });
    assert.equal(result.state, 'complete');
    assert.equal(result.observations, 3);
    assert.equal(result.checks.find(({ name }) => name === checkName).runId, '3');
  }
});

test('promotion stamps only new current specs and preserves invalid headers for diagnosis', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'promoted-spec-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const change = 'promote-fixture';
  const requirement = '### Requirement: Example\nThe system SHALL respond.\n\n#### Scenario: Example\n- **WHEN** called\n- **THEN** it responds\n';
  const delta = `openspec/changes/${change}/specs/example/spec.md`;
  const current = path.join(repo, 'openspec/specs/example/spec.md');
  git('init', '-q');
  configureFixtureGit(repo);
  mkdirSync(path.dirname(path.join(repo, delta)), { recursive: true });
  writeFileSync(path.join(repo, delta), '## ADDED Requirements\n\n' + requirement);
  git('add', '--', delta);
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'freeze delta');
  const input = { repo, change, base: git('rev-parse', 'HEAD') };
  const body = '# Example\n\n## Requirements\n\n' + requirement;
  const invalid = '---\nartifact: invalid\n---\n' + body;
  mkdirSync(path.dirname(current), { recursive: true });
  writeFileSync(current, invalid);
  assert.throws(() => stampPromotedSpecs(input), /metadata does not match/);
  assert.equal(readFileSync(current, 'utf8'), invalid);
  writeFileSync(current, body);
  assert.deepEqual(stampPromotedSpecs(input).stamped, ['openspec/specs/example/spec.md']);
  assert.equal(readFileSync(current, 'utf8'), '---\nmetadata_version: 1\nartifact: spec\ncapability: example\n---\n' + body);
  if (process.platform !== 'win32') assert.equal(statSync(current).mode & 0o777, 0o600);
  assert.deepEqual(stampPromotedSpecs(input).stamped, []);
  const withBom = Buffer.concat([Buffer.from('\uFEFF'), readFileSync(current)]);
  writeFileSync(current, withBom);
  assert.deepEqual(stampPromotedSpecs(input).stamped, []);
  assert.deepEqual(readFileSync(current), withBom);
  git('add', '--', current);
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'promote example');
  writeFileSync(current, body);
  assert.throws(() => stampPromotedSpecs({ ...input, base: git('rev-parse', 'HEAD') }), /frontmatter/);
  if (process.platform !== 'win32') {
    renameSync(current, current + '.original');
    symlinkSync(current + '.original', current);
    assert.throws(() => stampPromotedSpecs({ ...input, base: git('rev-parse', 'HEAD') }), /canonical/);
  }
});

test('archive verifies promotion, unchanged skipped specs and both validation gates', async (t) => {
  for (const mode of ['promoted', 'new', 'skip-mutated', 'promotion-omitted']) {
    const promoted = mode === 'promoted' || mode === 'skip-mutated';
    const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'archive-spec-'));
    t.after(() => rmSync(repo, removeTempDirOptions));
    const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
    const change = 'sample-change';
    const active = path.join(repo, 'openspec', 'changes', change);
    const archive = path.join(repo, 'openspec', 'changes', 'archive', '2026-12-07-sample-change');
    const current = path.join(repo, 'openspec', 'specs', 'sample', 'spec.md');
    const requirement = '### Requirement: Example\nThe system SHALL respond.\n\n#### Scenario: Example\n- **WHEN** called\n- **THEN** it responds\n';
    const body = '# Sample Specification\n\n## Purpose\n\nDocument an example.\n\n## Requirements\n\n' + requirement;
    const header = '---\nmetadata_version: 1\nartifact: spec\ncapability: sample\n---\n';
    const write = (file, value) => {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, value);
    };
    git('init', '-q');
    configureFixtureGit(repo);
    write(path.join(active, 'specs/sample/spec.md'), '## ADDED Requirements\n\n' + requirement);
    if (promoted) write(current, header + body);
    if (mode === 'promotion-omitted') write(current, header + body.replace('Requirement: Example', 'Requirement: Unrelated'));
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'prepare archive');
    const base = git('rev-parse', 'HEAD');
    const calls = [];
    const run = async ({ argv }) => {
      calls.push(argv);
      if (argv[1] === 'context') {
        const stdout = createRepresentation({
          original: Buffer.from(JSON.stringify({ root: { path: repo, source: 'nearest', role: 'openspec_root' } })),
          provenance: { source: 'stdout', command: argv, environmentScope: 'local', exitStatus: 0,
            observedAt: new Date().toISOString(), revision: base, scope: 'archive', pagination: 'complete',
            readbackType: 'lossless-representation' },
          labels: { representation: 'lossless-representation', completeness: 'complete', confidentiality: 'restricted' },
        });
        return { exitStatus: 0, stdout };
      }
      if (argv[1] === 'archive') {
        mkdirSync(path.dirname(archive), { recursive: true });
        renameSync(active, archive);
        if (mode === 'new') write(current, body);
        if (mode === 'skip-mutated') write(current, header + body + '\nChanged during archive.\n');
      }
      if (calls.length > 4 && ['promoted', 'new'].includes(mode)) assert.equal(readFileSync(current, 'utf8'), header + body);
      return { exitStatus: 0 };
    };
    if (mode === 'skip-mutated' || mode === 'promotion-omitted') {
      await assert.rejects(archiveChange({ repo, change, base }, run),
        mode === 'skip-mutated' ? /changed current spec bytes/ : /missing or differs/);
      continue;
    }
    const result = await archiveChange({ repo, change, base }, run);
    assert.equal(result.skipSpecs, promoted);
    assert.deepEqual(result.stamped, promoted ? [] : ['openspec/specs/sample/spec.md']);
    const strict = ['openspec', 'validate', '--all', '--strict'];
    const metadata = ['npm', 'run', 'validate:openspec', '--', '--require-issue'];
    assert.deepEqual(calls, [
      ['openspec', 'context', '--json'], strict, metadata,
      ['openspec', 'archive', change, '--yes', ...(promoted ? ['--skip-specs'] : [])], strict, metadata,
    ]);
  }
});

test('archive promotion classifies exact removals and renames without overwriting conflicting specs', () => {
  const capability = 'sample';
  const header = '---\nmetadata_version: 1\nartifact: spec\ncapability: sample\n---\n';
  const old = header + '### Requirement: Old\nThe system SHALL respond.\n';
  const renamed = old.replace('Requirement: Old', 'Requirement: New');
  const delta = '## RENAMED Requirements\n\n- FROM: `### Requirement: Old`\n- TO: `### Requirement: New`\n';
  assert.equal(archivePromotionState({ capability, delta, current: renamed, previous: old }), 'promoted');
  assert.equal(archivePromotionState({ capability, delta, current: old, previous: old }), 'pending');
  assert.throws(() => archivePromotionState({ capability, delta, current: renamed }), /unpinned/);
  const removal = '## REMOVED Requirements\n\n### Requirement: Old\n';
  assert.equal(archivePromotionState({ capability, delta: removal, current: renamed }), 'promoted');
  const conflicting = '## ADDED Requirements\n\n### Requirement: Old\nThe system SHALL wait.\n';
  assert.throws(() => archivePromotionState({ capability, delta: conflicting, current: old }), /conflicting/);
});

test('rebase comparison binds both ranges and refuses altered successor content', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-proof-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const commit = (name, contents, message) => { writeFileSync(path.join(repo, name), contents); git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const base = commit('base.txt', 'base\n', 'base');
  const oldPlan = commit('plan.txt', 'plan\n', 'plan');
  const oldHead = commit('code.txt', 'reviewed\n', 'implementation');
  git('checkout', '-qb', 'successor', base);
  commit('unrelated.txt', 'upstream\n', 'upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  git('cherry-pick', oldHead); const newHead = git('rev-parse', 'HEAD');
  const comparison = { repo, oldPlan, oldHead, newPlan, newHead };
  assert.match(compareRebasedPatches(comparison).rangeDiffSha256, /^[a-f0-9]{64}$/);
  const changed = commit('code.txt', 'unreviewed\n', 'changed');
  assert.throws(() => compareRebasedPatches({ ...comparison, newHead: changed }), /range-diff|patch/);
  assert.throws(() => compareRebasedPatches({ ...comparison, oldPlan: oldHead }), /identity/);
});

test('rebase exact-match parsing ignores equals signs in commit subjects', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-subject-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (file, value, subject) => { writeFileSync(path.join(repo, file), value); git('add', '.'); git('commit', '-qm', subject); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const base = save('base', 'base', 'base'); const oldPlan = save('plan', 'plan', 'plan');
  save('code', 'old intermediate', 'review = first'); const oldHead = save('code', 'final', 'review = second');
  git('checkout', '-qb', 'new', base); save('upstream', 'upstream', 'upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  save('code', 'new intermediate', 'review = first'); const newHead = save('code', 'final', 'review = second');
  assert.throws(() => compareRebasedPatches({ repo, oldPlan, oldHead, newPlan, newHead }), /patch differs|range-diff/);
});

test('rebase comparison accepts only a computed declared mechanical union', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-union-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (message) => { git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  const original = '# example-skill\nVersion 1.0.0\nalpha\nbeta\ngamma\ndelta\nepsilon\n';
  writeFileSync(path.join(repo, 'README.md'), original); const oldParent = save('parent');
  writeFileSync(path.join(repo, 'plan.txt'), 'plan\n'); const oldPlan = save('plan');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.1.0\n---\n');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0')); const oldHead = save('implementation');
  git('checkout', '-qb', 'upstream', oldParent);
  writeFileSync(path.join(repo, 'README.md'), original + 'upstream note\n'); const newParent = save('upstream');
  git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.1.0\n---\n');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'upstream note\n');
  const newHead = save('implementation');
  const input = { repo, oldPlan, oldHead, newPlan, newHead };
  assert.throws(() => compareRebasedPatches(input), /patch differs/);
  const proof = compareRebasedPatches({ ...input, union: { oldParent, newParent, scope: [skill] } });
  assert.deepEqual(proof.mechanicalUnion, ['README.md']);
  assert.throws(() => compareRebasedPatches({ ...input, union: { oldParent, newParent, scope: ['skills/software-development/other'] } }), /scope drift/);
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'unreviewed note\n');
  const changed = save('unreviewed');
  assert.throws(() => compareRebasedPatches({ ...input, newHead: changed, union: { oldParent, newParent, scope: [skill] } }));
});

test('mechanical union rejects a transient unreviewed non-companion edit', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'rebase-transient-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const save = (message) => { git('add', '.'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  const original = '# example-skill\nVersion 1.0.0\na\nb\nc\nd\ne\n';
  writeFileSync(path.join(repo, 'README.md'), original); writeFileSync(path.join(repo, 'code.txt'), 'old\n');
  const oldParent = save('parent'); writeFileSync(path.join(repo, 'plan.txt'), 'plan\n'); const oldPlan = save('plan');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0'));
  writeFileSync(path.join(repo, 'code.txt'), 'temporary reviewed\n'); save('first');
  writeFileSync(path.join(repo, 'code.txt'), 'old\n'); const oldHead = save('second');
  git('checkout', '-qb', 'upstream', oldParent); writeFileSync(path.join(repo, 'README.md'), original + 'upstream\n');
  const newParent = save('upstream'); git('cherry-pick', oldPlan); const newPlan = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, 'README.md'), original.replace('1.0.0', '1.1.0') + 'upstream\n');
  writeFileSync(path.join(repo, 'code.txt'), 'temporary unreviewed\n'); save('first');
  writeFileSync(path.join(repo, 'code.txt'), 'old\n'); const newHead = save('second');
  assert.throws(() => compareRebasedPatches({ repo, oldPlan, oldHead, newPlan, newHead,
    union: { oldParent, newParent, scope: [skill] } }), /range-diff|mapping|patch differs/);
});

test('live companion discovery selects the wiki scaffold only for its owner', () => {
  const repo = path.resolve(import.meta.dirname, '..');
  const parent = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const wiki = 'skills/delivery-operations/wiki-delivery-sync';
  const delivery = 'skills/software-development/openspec-delivery';
  const scaffold = `${wiki}/scripts/scaffold.mjs`;
  const selected = discoverMechanicalCompanions({ repo, parent, scope: [wiki] });
  assert.deepEqual(selected.packages.map(({ skill }) => skill), [wiki]);
  assert.ok(selected.packages[0].paths.includes(scaffold));
  assert.ok(!selected.assertions.some(({ path }) => path === scaffold));
  const other = discoverMechanicalCompanions({ repo, parent, scope: [delivery] });
  assert.deepEqual(other.packages.map(({ skill }) => skill), [delivery]);
  assert.ok(!other.packages[0].paths.includes(scaffold));
});

function companionFixture(t, skill = 'skills/software-development/example-skill') {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'package-companion-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  mkdirSync(path.join(repo, skill, 'scripts'), { recursive: true });
  const write = (file, body) => writeFileSync(path.join(repo, file), body);
  const declare = (...paths) => {
    const marker = JSON.stringify({ packages: { [skill]: paths } });
    write('AGENTS.md', `<!-- openspec-mechanical-companions: ${marker} -->\n`);
    git('add', 'AGENTS.md');
    git('commit', '-qm', 'declare companions');
    return git('rev-parse', 'HEAD');
  };
  return { repo, skill, git, write, declare };
}

test('invalid companion declarations fail before scope filtering', (t) => {
  const { repo, skill, declare } = companionFixture(t);
  for (const file of [
    `${skill}.md`, `${skill}-extra/file.md`, 'skills/delivery-operations/other/file.md',
    `${skill}/SKILL.md`, 'openspec/changes/example/tasks.md', `${skill}/../other/file.md`,
    `${skill}/scripts\\..\\..\\other\\file.md`,
  ]) {
    const parent = declare(file);
    assert.throws(() => discoverMechanicalCompanions({ repo, parent, scope: ['README.md'] }),
      /Invalid companion package declaration/, file);
  }
});

test('selected package companions require regular Git blobs', (t) => {
  const { repo, skill, git, write, declare } = companionFixture(t);
  const script = `${skill}/scripts/version.mjs`;
  const link = `${skill}/link`;
  write(script, 'export const version = "1.0.0";\n');
  git('add', script);
  // Construct a symlink entry without requiring Windows symlink privileges.
  git('update-index', '--add', '--cacheinfo', '120000', git('hash-object', script), link);
  for (const file of [`${skill}/missing.md`, `${skill}/scripts`, link]) {
    const parent = declare(file);
    assert.throws(() => discoverMechanicalCompanions({ repo, parent, scope: [skill] }),
      /Missing regular companion/, file);
  }
});

test('package companion verification requires an exact assertion even for a matching version bump', (t) => {
  const { repo, skill, git, write, declare } = companionFixture(t, 'skills/delivery-operations/wiki-delivery-sync');
  const file = `${skill}/scripts/version.mjs`;
  const scaffold = `${skill}/scripts/scaffold.mjs`;
  const update = (version) => {
    write(`${skill}/SKILL.md`, `---\nname: wiki-delivery-sync\nversion: ${version}\n---\n`);
    write(file, `// wiki-delivery-sync\nexport const version = "${version}";\n`);
    write(scaffold, `const skillVersion = "${version}";\n`);
    git('add', skill);
  };
  update('1.0.0');
  const parent = declare(file, scaffold);
  update('1.0.1');
  git('commit', '-qm', 'version');
  const proof = { repo, parent, plan: parent, head: git('rev-parse', 'HEAD'), scope: [skill] };
  assert.equal(verifyMechanicalCompanions({ ...proof, paths: [file] }), true);
  assert.throws(() => verifyMechanicalCompanions({ ...proof, paths: [scaffold] }), /Non-mechanical/);
  write(file, '// wiki-delivery-sync\nexport const version = computeVersion();\n');
  git('commit', '-qam', 'change logic');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD'), paths: [file] }),
    /Non-mechanical/);
});

test('declared companions discover exact assertions and admit only scoped mechanical edits', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'mechanical-companion-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  mkdirSync(path.join(repo, 'tests'), { recursive: true });
  mkdirSync(path.join(repo, '.claude-plugin'), { recursive: true });
  const skill = 'skills/software-development/example-skill', file = 'tests/inventory.test.mjs';
  const catalog = '.claude-plugin/marketplace.json';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.2.3\n---\n');
  const marker = `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: [file, catalog] } })} -->\n`;
  writeFileSync(path.join(repo, 'AGENTS.md'), marker);
  const manifest = { plugins: [{ name: 'example-plugin', version: '1.0.0', skills: ['./' + skill] },
    { name: 'other-plugin', version: '1.0.0', skills: ['./skills/software-development/other'] }] };
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 1); // skills\n');
  git('add', '.'); git('commit', '-qm', 'parent'); const parent = git('rev-parse', 'HEAD');
  const discovered = discoverMechanicalCompanions({ repo, parent, scope: [skill] });
  assert.ok(discovered.assertions.some((entry) => entry.path === file && entry.line === 2));
  const catalogAssertions = discovered.assertions.filter((entry) => entry.path === catalog);
  assert.equal(catalogAssertions.length, 1);
  assert.ok(catalogAssertions[0].text.includes('1.0.0'));
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.3.0\n---\n');
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.3.0";\nassert.equal(security.mode, 1); // skills\n');
  git('add', '.'); git('commit', '-qm', 'version'); const head = git('rev-parse', 'HEAD');
  const proof = { repo, parent, plan: parent, head, scope: [skill], paths: [file] };
  assert.equal(verifyMechanicalCompanions(proof), true);
  assert.throws(() => verifyMechanicalCompanions({ ...proof, scope: ['skills/software-development/other'] }), /scope drift/);
  const near = 'const skill = "example-skill";\n\n\n\n\nconst version = "1.2.3";\n';
  writeFileSync(path.join(repo, file), near);
  git('add', '.'); git('commit', '-qm', 'non-assertion version baseline');
  const outsideAssertion = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.4.0\n---\n');
  writeFileSync(path.join(repo, file), near.replace('1.2.3', '1.4.0'));
  git('add', '.'); git('commit', '-qm', 'unrelated version substitution');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, parent: outsideAssertion, plan: outsideAssertion,
    head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "2.0.0";\nassert.equal(security.mode, 1); // skills\nrunUnrelatedCode();\n');
  git('add', '.'); git('commit', '-qm', 'substantive');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 0); // skills\n');
  git('add', '.'); git('commit', '-qm', 'non-mechanical numeric edit');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-mechanical/);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\nconst version = "1.2.3";\nassert.equal(security.mode, 1); // skills\n');
  manifest.plugins[0].version = '1.1.0';
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  git('add', '.'); git('commit', '-qm', 'catalog version');
  assert.equal(verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD'), paths: [catalog] }), true);
  manifest.plugins[1].version = '1.1.0';
  writeFileSync(path.join(repo, catalog), JSON.stringify(manifest, null, 2));
  git('add', '.'); git('commit', '-qm', 'unrelated catalog version');
  assert.throws(() => verifyMechanicalCompanions({ ...proof, head: git('rev-parse', 'HEAD'), paths: [catalog] }), /Unrelated catalog/);
});

test('mechanical companion rejects moved assertions and unrelated numeric edits', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'companion-hardening-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill';
  mkdirSync(path.join(repo, skill), { recursive: true });
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: ['README.md'] } })} -->\n`);
  writeFileSync(path.join(repo, 'README.md'), 'example-skill has 49 files and budget 25 USD.\n');
  git('add', '.'); git('commit', '-qm', 'plan'); const parent = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, 'README.md'), 'example-skill has 50 files and budget 30 USD.\n');
  git('add', '.'); git('commit', '-qm', 'bad numeric edit'); const head = git('rev-parse', 'HEAD');
  assert.throws(() => verifyMechanicalCompanions({ repo, parent, plan: parent, head, scope: [skill], paths: ['README.md'] }), /Non-mechanical/);
});

test('mechanical companion rejects moving an assertion into a skipped test', (t) => {
  const repo = mkdtempSync(path.join(realpathSync(tmpdir()), 'companion-move-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const skill = 'skills/software-development/example-skill', file = 'tests/inventory.test.mjs';
  mkdirSync(path.join(repo, skill), { recursive: true }); mkdirSync(path.join(repo, 'tests'));
  writeFileSync(path.join(repo, skill, 'SKILL.md'), '---\nversion: 1.0.0\n---\n');
  writeFileSync(path.join(repo, 'AGENTS.md'), `<!-- openspec-mechanical-companions: ${JSON.stringify({ packages: { [skill]: [file] } })} -->\n`);
  const spacer = '// unrelated\n'.repeat(20);
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\ntest("active", () => {\nassert.equal(files.length, 2);\n});\n' + spacer + 'test.skip("inactive", () => {\n});\n');
  git('add', '.'); git('commit', '-qm', 'plan'); const parent = git('rev-parse', 'HEAD');
  writeFileSync(path.join(repo, file), 'const skill = "example-skill";\ntest("active", () => {\n});\n' + spacer + 'test.skip("inactive", () => {\nassert.equal(files.length, 1);\n});\n');
  git('add', '.'); git('commit', '-qm', 'moved'); const head = git('rev-parse', 'HEAD');
  assert.throws(() => verifyMechanicalCompanions({ repo, parent, plan: parent, head, scope: [skill], paths: [file] }), /Non-mechanical/);
});

test('local feasibility measures package and script bounds and refuses bad evidence', (t) => {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'feasibility-'));
  t.after(() => rmSync(root, removeTempDirOptions));
  execFileSync('git', ['init', '-q', root]);
  configureFixtureGit(root);
  for (const name of ['skills/software-development/openspec-delivery', 'skills/autonomous-ai-agents/autonomous-implementation-review']) {
    mkdirSync(path.join(root, name, 'scripts'), { recursive: true });
    writeFileSync(path.join(root, name, 'SKILL.md'), 'fixture');
    writeFileSync(path.join(root, name, 'scripts', 'x.mjs'), 'ok');
  }
  const source = path.join(root, 'hermes'); mkdirSync(path.join(source, 'tools'), { recursive: true });
  writeFileSync(path.join(source, 'tools', 'skills_guard.py'), '# fixture');
  const ref = (name, value) => { const file = path.join(root, name), bytes = Buffer.from(JSON.stringify(value)); writeFileSync(file, bytes); return { file, sha256: createHash('sha256').update(bytes).digest('hex') }; };
  const manifest = ref('manifest.json', { schemaVersion: 1, packets: [{ paths: ['plan/file.md'] }] });
  const host = ref('host.json', { schemaVersion: 3, reviewer: { client: 'claude', model: 'test' }, maxBudgetUsd: 2.5 });
  const env = { ...process.env, HERMES_SOURCE: source, PYTHONPATH: source };
  const input = { repo: root, feasibility: { manifest, host, maxPackets: 1, maxUsd: 2.5 } };
  const run = () => deliveryFeasibility(input, { env, probe: () => true });
  assert.equal(run().ok, true);
  const packageRoot = path.join(root, 'skills/software-development/openspec-delivery');
  mkdirSync(path.join(packageRoot, 'assets'));
  for (let index = 0; index < 43; index++) writeFileSync(path.join(packageRoot, 'assets', `asset-${index}.txt`), 'x');
  let packageCheck = run().checks.find(({ id }) => id === 'packages');
  assert.equal(packageCheck.measurements[0].files, 45);
  assert.deepEqual(packageCheck.warnings, []);
  writeFileSync(path.join(packageRoot, 'assets', 'asset-43.txt'), 'x');
  packageCheck = run().checks.find(({ id }) => id === 'packages');
  assert.deepEqual(packageCheck.warnings, [{ path: 'skills/software-development/openspec-delivery', files: 46,
    threshold: 46, kind: 'skill-files', recommendation: 'Consider splitting the skill by domain.' }]);
  for (let index = 44; index < 148; index++) writeFileSync(path.join(packageRoot, 'assets', `asset-${index}.txt`), 'x');
  packageCheck = run().checks.find(({ id }) => id === 'packages');
  assert.equal(packageCheck.measurements[0].files, 150);
  assert.equal(packageCheck.warnings[0].files, 150);
  assert.equal(packageCheck.packageFileWarn, limits.packageFileWarn);
  writeFileSync(path.join(packageRoot, 'assets', 'asset-148.txt'), 'x');
  assert.equal(run().checks.find(({ id }) => id === 'packages').ok, false);
  for (let index = 0; index <= 148; index++) rmSync(path.join(packageRoot, 'assets', `asset-${index}.txt`), { force: true });
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').costSettlement, 'reported');
  input.feasibility.maxUsd = 2.49;
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  input.feasibility.maxUsd = 2.5;
  input.feasibility.host = ref('bad-host.json', { schemaVersion: 3, reviewer: { client: 'claude', model: 'test' }, maxBudgetUsd: 10.1 });
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  for (const [name, client, proofLevel, authentication, expected] of [
    ['grok', 'grok', 'receipt-only', { mode: 'native-home', home: path.join(root, 'grok-home') }, true],
    ['claude', 'claude', undefined, { mode: 'native-home', home: path.join(root, 'claude-home') }, true],
    ['agy', 'agy', 'receipt-only', { mode: 'native-home', home: path.join(root, 'agy-home') }, true],
    ['agy-whole-file', 'agy', 'whole-file-read', { mode: 'native-home', home: path.join(root, 'agy-home') }, false],
    ['bad-proof', 'grok', 'invalid', { mode: 'native-home', home: path.join(root, 'grok-home') }, false],
    ['bad-auth', 'claude', 'receipt-only', { mode: 'xai-api-key' }, false],
  ]) {
    input.feasibility.host = ref(`${name}.json`, { schemaVersion: 3, reviewer: { client, model: 'test' }, maxBudgetUsd: 2.5,
      ...(proofLevel === undefined ? {} : { proofLevel }), authentication });
    assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, expected, name);
    if (name === 'grok') assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').costSettlement, 'retained-upper-bound');
  }
  const pairedHost = { schemaVersion: 3, proofLevel: 'receipt-only', maxBudgetUsd: 2.5,
    reviewer: { client: 'claude', model: 'claude-opus-5-5' },
    secondOpinionReviewer: { client: 'codex', model: 'gpt-5' } };
  input.feasibility.host = ref('pair.json', pairedHost);
  const estimate = () => run().checks.find(v => v.id === 'reviewEstimate');
  assert.equal(estimate().ok, false);
  input.feasibility.maxPackets = 2;
  input.feasibility.maxUsd = 5;
  assert.equal(estimate().invocations, 2);
  assert.equal(estimate().estimatedUsd, 5);
  input.feasibility.host = ref('bad-pair.json', { ...pairedHost, secondOpinionReviewer: { client: 'codex' } });
  assert.equal(estimate().ok, false);
  input.feasibility.maxPackets = 1;
  input.feasibility.maxUsd = 2.5;
  input.feasibility.host = ref('fallback.json', { schemaVersion: 3,
    reviewer: { client: 'agy', model: 'claude-opus-5-5-medium' }, maxBudgetUsd: 2.5, proofLevel: 'receipt-only',
    authentication: { mode: 'native-home', home: path.join(root, 'agy-home') },
    fallbackReviewer: { client: 'agy', model: 'gemini-4-carbon-medium' } });
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
  input.feasibility.maxPackets = 2; input.feasibility.maxUsd = 5;
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').estimatedUsd, 5);
  input.feasibility.maxPackets = 1; input.feasibility.maxUsd = 2.5;
  const legacy = input.feasibility;
  const paidHost = { schemaVersion: 4, proofLevel: 'receipt-only', reviewer: pairedHost.reviewer,
    apiKeyFailover: { client: 'claude', model: 'claude-paid', maxBudgetUsd: 1, maxRunUsd: 1.5, maxChangeUsd: 2,
      authentication: { mode: 'api-key', envFile: path.join(root, 'absent') } } };
  input.feasibility = { manifest: ref('two.json', { schemaVersion: 1, packets: [{ paths: ['a'] }, { paths: ['b'] }] }),
    host: ref('paid.json', paidHost), budget: { schemaVersion: 2, mode: 'tokens',
      maxInvocationTokens: 10, maxRunTokens: 40, maxChangeTokens: 50 } };
  assert.equal(estimate().invocations, 4);
  assert.equal(estimate().reservedTokens, 20);
  input.feasibility.host = ref('chain.json', { ...paidHost, fallbackReviewer: { client: 'agy', model: 'gemini-example',
    authentication: { mode: 'native-home', home: path.join(root, 'login') } } });
  assert.equal(estimate().invocations, 6);
  assert.equal(estimate().reservedTokens, 40);
  assert.equal(estimate().estimatedFailoverUsd, 1.5);
  input.feasibility = legacy;
  input.feasibility.host = host;
  const script = path.join(root, 'skills/software-development/openspec-delivery/scripts/x.mjs');
  const scripts = () => run().checks.find(check => check.id === 'scripts');
  const verifyPolicy = policy => {
    const actual = scripts();
    assert.equal(actual.warningBytes, policy.scriptWarnBytes);
    assert.equal(actual.capBytes, policy.scriptMaxBytes);
    assert.equal(actual.scriptLineWarn, policy.scriptMaxLines);
    assert.equal(packageCheck.packageFileWarn, policy.packageFileWarn);
    assert.ok(packageCheck.measurements.every(item => item.cap === policy.packageFileMax));
  };
  verifyPolicy(limits);
  const runner = path.join(packageRoot, 'scripts', 'runner');
  const beforeRunner = scripts().count;
  writeFileSync(runner, '\n'.repeat(50_000));
  const withRunner = scripts();
  assert.equal(withRunner.ok, true);
  assert.equal(withRunner.count, beforeRunner + 1);
  assert.deepEqual(withRunner.warnings.filter(row => row.path.endsWith('/scripts/runner'))
    .map(row => [row.kind, row.bytes, row.threshold]), [['script-bytes', 50_000, 50_000]]);
  writeFileSync(runner, Buffer.alloc(120_001));
  assert.match(scripts().error, /scripts\/runner.*120001/);
  rmSync(runner);
  const drift = ref('limits.json', { ...limits, scriptWarnBytes: 49_999 });
  assert.throws(() => verifyPolicy(JSON.parse(readFileSync(drift.file, 'utf8'))), assert.AssertionError);
  for (const size of [49_999, 50_000]) {
    writeFileSync(script, ' '.repeat(size));
    const result = scripts();
    assert.equal(result.ok, true);
    const warnings = result.warnings.filter(row => row.path.endsWith('/x.mjs') && row.kind === 'script-bytes');
    assert.deepEqual(warnings.map(row => [row.bytes, row.threshold]), size === 50_000 ? [[50_000, 50_000]] : []);
  }
  writeFileSync(script, '\0' + '\n'.repeat(901));
  assert.deepEqual(scripts().warnings.filter(row => row.kind === 'script-lines'), []);
  const fixture = path.join(root, 'fixture.js');
  writeFileSync(fixture, Buffer.alloc(60000));
  execFileSync('git', ['-C', root, 'add', 'fixture.js']);
  writeFileSync(script, Buffer.alloc(limits.scriptMaxBytes));
  const scriptsCheck = run().checks.find((v) => v.id === 'scripts');
  assert.equal(scriptsCheck.ok, true);
  assert.equal(scriptsCheck.coreCapBytes, limits.scriptMaxBytes);
  assert.ok(scriptsCheck.warnings.some(row => row.path.endsWith('/x.mjs') && row.bytes === limits.scriptMaxBytes));
  writeFileSync(script, '\n'.repeat(900));
  assert.equal(run().checks.find((v) => v.id === 'scripts').warnings.some(row => row.path.endsWith('/x.mjs')), false);
  writeFileSync(script, '\n'.repeat(901));
  assert.ok(run().checks.find((v) => v.id === 'scripts').warnings.some(row =>
    row.path.endsWith('/x.mjs') && row.lines === 901 && row.kind === 'script-lines'));
  assert.match(run().checks.find((v) => v.id === 'scripts').warnings.find(row => row.kind === 'script-lines').recommendation,
    /split.*domain/i);
  writeFileSync(script, Buffer.alloc(limits.scriptMaxBytes));
  writeFileSync(fixture, Buffer.alloc(limits.scriptMaxBytes + 1));
  assert.match(run().checks.find((v) => v.id === 'scripts').error, /fixture[.]js/);
  writeFileSync(fixture, Buffer.alloc(limits.scriptMaxBytes));
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, true);
  writeFileSync(script, Buffer.alloc(limits.scriptMaxBytes + 1));
  const reads = [];
  const bounded = deliveryFeasibility(input, { env, probe: () => true, readScript(file, limit) {
    assert.equal(limit, limits.scriptMaxBytes);
    reads.push(file);
    return readFileSync(file);
  } });
  assert.ok(reads.includes(fixture));
  assert.ok(!reads.includes(script));
  assert.match(bounded.checks.find(check => check.id === 'scripts').error, /x[.]mjs/);
  assert.equal(run().checks.find((v) => v.id === 'scripts').ok, false);
  const measurements = run().checks.find(v => v.id === 'packages').measurements;
  for (const entry of measurements) {
    assert.equal(entry.cap, packageFileMaximum(path.basename(entry.path)));
    const scripts = path.join(root, entry.path, 'scripts');
    for (let i = entry.files; i < entry.cap; i++) writeFileSync(path.join(scripts, `f${i}`), 'x');
    assert.equal(run().checks.find(v => v.id === 'packages').ok, true);
    const overflow = path.join(scripts, 'overflow');
    writeFileSync(overflow, 'x');
    assert.equal(run().checks.find(v => v.id === 'packages').ok, false);
    rmSync(overflow);
  }
  delete env.PYTHONPATH;
  assert.equal(run().checks.find((v) => v.id === 'hermes').ok, false);
  writeFileSync(manifest.file, '{}');
  assert.equal(run().checks.find((v) => v.id === 'reviewEstimate').ok, false);
});


test('scanner probe forwards only the required environment', () => {
  let observed;
  const ok = pythonProbe('/trusted', { PATH: '/bin', PYTHONPATH: '/trusted', SECRET_TOKEN: 'secret',
    NODE_OPTIONS: '--require malicious', PYTHONSTARTUP: '/bad' }, { spawn: (command, args, options) => {
    observed = { command, args, environment: options.env }; return { status: 0, stdout: 'skills-guard-v16\n' };
  } });
  assert.equal(ok, true);
  assert.equal(observed.command, 'python3');
  assert.deepEqual(Object.keys(observed.environment).sort(), ['HERMES_SOURCE', 'HOME', 'LC_ALL', 'PATH',
    'PYTHONDONTWRITEBYTECODE', 'PYTHONNOUSERSITE', 'PYTHONPATH'].sort());
  assert.equal(observed.environment.HOME, '/nonexistent');
});

test('pre-PR hook binds the exact command and reports a failed capture', async (t) => {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'hook-'));
  t.after(() => rmSync(root, removeTempDirOptions));
  const checkout = path.join(root, 'checkout'); mkdirSync(checkout);
  const head = 'a'.repeat(40), argv = ['scanner', '--local'], timeoutMs = 5000;
  const authority = { schemaVersion: 1, kind: 'pre-pr-local-hook', authorized: true, reference: 'grant', checkout, head, argv, timeoutMs };
  const file = path.join(root, 'authority.json'), bytes = Buffer.from(JSON.stringify(authority)); writeFileSync(file, bytes);
  const input = { checkout, head, argv, timeoutMs, output: path.join(root, 'capture.json'),
    authority: { file, sha256: createHash('sha256').update(bytes).digest('hex') } };
  const result = await runPrePrHook(input, async (command, capture) => {
    assert.equal(command, 'capture'); assert.equal(capture.revision, head); assert.equal(capture.detached, true);
    return { ok: false, exitStatus: 1 };
  });
  assert.equal(result.ok, false); assert.equal(result.authorityReference, 'grant');
  await assert.rejects(runPrePrHook({ ...input, argv: ['other'] }), /authority/);
});

test('record-only proof binds the complete trees, relocation and new receipt', (t) => {
  const repo = mkdtempSync(path.join(tmpdir(), 'record-only-'));
  t.after(() => rmSync(repo, removeTempDirOptions));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  const change = 'sample-change', active = `openspec/changes/${change}`;
  const archive = `openspec/changes/archive/2026-12-01-${change}`;
  mkdirSync(path.join(repo, active), { recursive: true });
  mkdirSync(path.join(repo, 'openspec/changes/archive'), { recursive: true });
  writeFileSync(path.join(repo, active, 'proposal.md'), 'approved bytes\n');
  writeFileSync(path.join(repo, 'product.txt'), 'product\n');
  git('add', '.'); git('commit', '-qm', 'integrated'); const verified = git('rev-parse', 'HEAD');
  renameSync(path.join(repo, active), path.join(repo, archive));
  mkdirSync(path.join(repo, archive, 'evidence'));
  const receiptPath = `${archive}/evidence/receipt.json`, bytes = Buffer.from('{"receipt":true}\n');
  writeFileSync(path.join(repo, receiptPath), bytes);
  git('add', '-A'); git('commit', '-qm', 'archive'); const head = git('rev-parse', 'HEAD');
  const proof = { repo, change, verified, head, archive, receiptPath, receiptSha256: sha256(bytes) };
  assert.equal(verifyRecordOnlyClosure(proof), true);
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, receiptSha256: '0'.repeat(64) }), /Receipt bytes/);
  const waived = Buffer.from('{"schemaVersion":3,"recordKind":"operator-waived-closure-receipt"}\n');
  writeFileSync(path.join(repo, receiptPath), waived);
  git('add', '.'); git('commit', '-qm', 'waived receipt');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD'), receiptSha256: sha256(waived) }), /fresh factual closure review/);
  writeFileSync(path.join(repo, receiptPath), bytes);
  writeFileSync(path.join(repo, 'product.txt'), 'hidden change\n');
  git('add', '.'); git('commit', '-qm', 'unrelated');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD') }), /Non-archive/);
  writeFileSync(path.join(repo, 'product.txt'), 'product\n');
  writeFileSync(path.join(repo, archive, 'proposal.md'), 'changed bytes\n');
  git('add', '.'); git('commit', '-qm', 'altered relocation');
  assert.throws(() => verifyRecordOnlyClosure({ ...proof, head: git('rev-parse', 'HEAD') }), /Relocated|archive content/);
});

test("foreign integration is explicit and bound to a separate store", async () => {
  const { deliveryCommand } = await import("../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs");
  for (const integrationMode of ["external-upstream", null, "", "upstream"]) {
    await assert.rejects(deliveryCommand("status", { integrationMode }), /integration mode|external store/i);
  }
  assert.throws(() => preflight.parseExternalGuardArguments(["planning", "--integration-mode", "external-upstream",
    "--integration-mode", "operator"]), /duplicate/i);
});

test('recovery CLI prints the same read-only projection in text and JSON', t => {
  const root = mkdtempSync(path.join(tmpdir(), 'recovery-report-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6 }));
  const cli = 'skills/software-development/openspec-delivery/scripts/delivery-cli.mjs';
  const file = path.join(root, 'query.json');
  const limits = { corrections: 3, rounds: 4, reviews: 12, packets: 20, minutes: 120,
    invocationTokens: 10, runTokens: 100, changeTokens: 200, usdMicros: 300 };
  const usage = Object.fromEntries(Object.keys(limits).map(key => [key, 0]));
  const held = { phase: 'planning', change: 'example', stop: 'rounds', blockers: [], deadline: Date.now() + 600000,
    limits, usage: { ...usage, rounds: 4 }, held: {}, projection: { ...usage, packets: 1, minutes: 1 } };
  writeFileSync(file, JSON.stringify({ held, additions: { rounds: 2 } }));
  const run = (...args) => execFileSync(process.execPath, [cli, 'recovery', '--input', file, ...args], { encoding: 'utf8' });
  const result = JSON.parse(run('--json'));
  assert.equal(result.authorized, false);
  assert.equal(run().trim(), result.report);
  assert.match(result.report, /4 \+ 2 = 6/);
  held.usage.packets = 19;
  held.held.packets = 1;
  held.pending = 'control';
  writeFileSync(file, JSON.stringify({ held, additions: { rounds: 2 } }));
  const pending = JSON.parse(run('--json'));
  assert.equal(pending.counters.packets.remaining, 0);
  assert.ok(pending.blockers.includes('packets'));
  assert.ok(pending.blockers.includes('assessment settlement pending'));
  assert.deepEqual(readdirSync(root), ['query.json']);
});

test('conditional decisions show open IDs with and without a short approval card', async () => {
  const { decisionOutput } = await import('../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs');
  const conditions = { open: ['F4'], digest: 'c'.repeat(64), clean: false };
  const evaluated = { identity: { change: 'fixture' }, decision: { action: 'dispatch' }, policy: { conditions } };
  for (const status of [undefined, { conditions }]) {
    const result = decisionOutput(evaluated, status);
    assert.deepEqual(result.conditions, conditions);
    assert.equal(result.status, status);
  }
  assert.equal(Object.hasOwn(decisionOutput({ ...evaluated, policy: {} }), 'conditions'), false);
});

test('each publication command derives the committed planning bytes even with a claimed acceptance', async t => {
  const { publicationInputs } = await import('../skills/software-development/openspec-delivery/scripts/recovery-custody.mjs');
  const repo = realpathSync(mkdtempSync(path.join(tmpdir(), 'publish-recovery-')));
  t.after(() => rmSync(repo, { recursive: true, force: true, maxRetries: 6 }));
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git('init', '-q');
  configureFixtureGit(repo);
  const change = 'sample';
  const prefix = 'openspec/changes/' + change + '/';
  mkdirSync(path.join(repo, prefix, 'specs/sample'), { recursive: true });
  const put = (file, content) => writeFileSync(path.join(repo, prefix, file), content);
  writeFileSync(path.join(repo, 'openspec/config.yaml'), 'schema: spec-driven\n');
  put('.openspec.yaml', 'schema: spec-driven\n');
  put('tasks.md', '- [ ] 1.1 Test\n');
  put('specs/sample/spec.md', '# Sample\n');
  const save = () => {
    git('add', 'openspec');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  put('proposal.md', 'original');
  const original = save();
  put('proposal.md', 'corrected');
  const plan = save();
  put('tasks.md', '- [x] 1.1 Test\n');
  const head = save();
  const request = { repo, change, plan, head, base: head, candidate: head };
  const actual = publicationInputs('finish', request, false);
  assert.equal(actual[prefix + 'proposal.md'], sha256('corrected'));
  for (const command of ['archive-change', 'stamp-promoted-specs', 'push-triggers', 'finish-readiness',
    'finish-preflight', 'finish', 'continue', 'reserve-finish-trigger', 'contribute', 'renew-contribution', 'sync-skills']) {
    assert.deepEqual(publicationInputs(command, request, false), actual);
    const stale = { repo, change, base: original, candidate: original, head: original, plan: original };
    assert.notDeepEqual(publicationInputs(command, stale, false), actual);
    assert.throws(() => publicationInputs(command, { ...stale, reviewAcceptance: { inputs: actual } }, false));
    assert.throws(() => publicationInputs(command, { repo, change, reviewAcceptance: { inputs: actual } }, false));
  }
  const checkpoint = path.join(repo, 'checkpoint.json');
  const bytes = JSON.stringify({ identity: { change, repo, plan, candidate: head } });
  writeFileSync(checkpoint, bytes);
  const finishCheckpoint = { file: checkpoint, sha256: sha256(bytes) };
  assert.deepEqual(publicationInputs('continue', { repo, change, head, finishCheckpoint }, false), actual);
  assert.throws(() => publicationInputs('finish', { ...request, plan: head, finishCheckpoint }, false));
  put('proposal.md', 'changed again');
  const drift = save();
  assert.throws(() => publicationInputs('archive-change', { ...request, base: drift }, false));
  assert.throws(() => publicationInputs('finish', { ...request, head: drift }, false));
});
