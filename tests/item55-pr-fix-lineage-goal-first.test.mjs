import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fixtureTest } from "./test-shards.mjs";
import { change, current, currentSpec, fixture, own } from "./delivery-runtime-setup.mjs";
import { gateFixture } from "./delivery-runtime-fixtures.mjs";
import { withPrivateFixtureParent } from "./helpers/private-temp.mjs";
import { jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { goalContractContentDigest, goalSnapshot, policyContext } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { directEditReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { verifyRebaseReview } from "../skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs";
import { exerciseLineage } from "./item55-pr-fix-lineage-fixture.mjs";

async function checkPlanningIdentity(t) {
  const f = await fixture(t, { lowTouch: { maxPackets: 10 }, proposeToFinishReady: true, planningExtra: true });
  const original = goalContractContentDigest(f.repo, f.plan, change, f.base, f.base);
  await f.write(f.workspace, `${own}/notes.md`, "changed\n");
  const changed = f.commit(f.workspace, "Change covered custom planning input");
  assert.notEqual(goalContractContentDigest(f.repo, changed, change, f.base, f.base), original);
}

async function prepareRebase(t) {
  const skill = 'skills/software-development/example-skill';
  const testGate = ["node", "-e", "if(!['new','bad'].includes(require('node:fs').readFileSync('widget.txt','utf8')))process.exit(8)"];
  const f = await fixture(t, { lowTouch: true, proposeToFinishReady: true, mechanicalFixture: true, extraScope: [skill], testGate });
  const records = path.join(f.root, 'rebase-records'); await mkdir(records, { mode: 0o700 });
  const save = async (name, value) => { const file = path.join(records, name), bytes = jsonBytes(value);
    await writeFile(file, bytes, { mode: 0o600 }); return { file, sha256: sha256(bytes) }; };
  await f.write(f.workspace, 'widget.txt', 'new');
  await f.write(f.workspace, `${skill}/SKILL.md`, '---\nversion: 1.1.0\n---\n');
  await f.write(f.workspace, 'README.md', '# example-skill\nVersion 1.1.0\nalpha\nbeta\ngamma\ndelta\nepsilon\n');
  await f.write(f.workspace, current, currentSpec);
  await f.write(f.workspace, `${own}/tasks.md`, '# Tasks\n\n## 1. Widget\n- [x] 1.1 Pass the widget gate\n');
  const oldHead = f.commit(f.workspace, 'Reviewed outcome');
  const oldGate = await gateFixture({ ...f, root: records }, oldHead, 'rebase-old', [testGate]);
  const contentDigest = goalContractContentDigest(f.repo, f.plan, change, f.base, f.base);
  const authority = await save('authority.json', { approval: { ...f.request.approval, contentDigest }, grant: { ...f.request.grant, contentDigest } });
  const oldContext = policyContext({ repo: f.repo, change, plan: f.plan, target: f.base });
  const host = sha256('fixture host'), session = 'independent-reviewer', reference = sha256('fixture report');
  const detached = path.join(f.root, 'independent'); await mkdir(detached);
  const proof = { zeroWaiver: true, reviewedHead: oldHead, reviewedPlan: f.plan, reviewedPlanDigest: oldContext.planDigest, session, reference };
  const handoff = { phase: 'complete', sessions: [session, 'other-ancestor-packet'], reviewConfigurationSha256: host, reviewPolicyBinding: { parent: f.base, target: f.base },
    reviewSnapshot: { base: f.plan, target: oldHead, plan: f.plan, planDigest: oldContext.planDigest }, reviewProof: proof,
    request: { authority: { authorSession: 'author', orchestrator: 'driver', writer: 'driver' },
      acceptance: [`gate-run:${oldGate.captured.value.wrapperSha256}`, `goal-contract:${f.planDigest}`] },
    result: { status: 'completed', verdict: 'no_findings', nativeVerdict: 'Verdict: No findings', findings: [], coverageLimitations: [],
      identity: { change, candidate: oldHead, workspace: detached, implementerSession: 'author', inputs: oldContext.inputs },
      runtime: { session, readOnly: true }, report: { sha256: reference } } };
  for (const name of ['request', 'expect', 'export', 'output']) await writeFile(path.join(records, name), 'fixture');
  const review = { kind: 'review-candidate', request: path.join(records, 'request'), expect: path.join(records, 'expect'),
    exportDirectory: path.join(records, 'export'), output: path.join(records, 'output'), requestFileSha256: host, expectFileSha256: host };
  const bundle = { schemaVersion: 1, kind: 'clean-rebase-review', workspace: f.workspace, oldPlan: f.plan, oldBase: f.base,
    oldTarget: f.base, reviewedHead: oldHead, acceptedHead: oldHead, oldGate: oldGate.gateRun,
    authority, review, completion: null };
  const request = { repo: f.repo, workspace: f.workspace, change, mode: 'goal-first' };
  return { f, records, save, testGate, oldHead, host, session, handoff, review, bundle, request };
}

async function prepareExactRebase(t) {
  const { f, records, save, testGate, oldHead, host, session, handoff, bundle, request } = await prepareRebase(t);
  const newBase = f.git(f.repo, 'commit-tree', `${f.base}^{tree}`, '-p', f.base, '-m', 'Integrated unrelated revision');
  const newPlan = f.git(f.repo, 'commit-tree', `${f.plan}^{tree}`, '-p', newBase, '-m', 'Freeze plan');
  const newHead = f.git(f.repo, 'commit-tree', `${oldHead}^{tree}`, '-p', newPlan, '-m', 'Reviewed outcome');
  f.git(f.workspace, 'checkout', '-b', 'rebased-fixture', newHead);
  const newDigest = goalSnapshot(f.repo, newPlan, change, newBase).digest;
  const newGate = await gateFixture({ ...f, root: records, base: newBase, plan: newPlan, planDigest: newDigest }, newHead, 'rebase-new', [testGate]);
  assert.equal(newGate.captured.status, 0, JSON.stringify(newGate.captured.value));
  const exactBundle = { ...bundle, successorGate: newGate.gateRun };
  const ref = await save('rebase.json', exactBundle);
  const input = { ...request, plan: newPlan, head: newHead, base: newBase, target: newBase, 'expect-plan': newDigest };
  return { f, records, save, testGate, oldHead, host, session, handoff, newBase, newPlan, newHead, newDigest,
    newGate, exactBundle, ref, input };
}

async function checkExactRebase(t) {
  const { f, records, oldHead, host, handoff, newGate, ref, input } = await prepareExactRebase(t);
  const ready = await directEditReadiness({ ...input, records, rebaseLineage: ref,
    childGate: newGate.gateRun, hostConfigurationSha256: host }, async () => handoff);
  assert.equal(ready.ready, true, JSON.stringify(ready));
  assert.equal(ready.rebaseLineage.reviewedHead, oldHead);
}

async function checkExactRebaseControls(t) {
  const { f, records, save, testGate, oldHead, host, session, handoff, newBase, newPlan, newHead, newDigest,
    newGate, exactBundle, ref, input } = await prepareExactRebase(t);
  const result = await verifyRebaseReview(input, ref, async () => handoff, { records, workspace: f.workspace, hostConfigurationSha256: host });
  assert.equal(result.reviewedHead, oldHead);
  assert.equal(result.review.session, session);
  assert.equal(result.successorGate, newGate.captured.value.wrapperSha256);
  await f.write(f.workspace, 'widget.txt', 'bad');
  f.git(f.workspace, 'add', 'widget.txt'); f.git(f.workspace, 'commit', '--amend', '-m', 'Reviewed outcome');
  const changedHead = f.git(f.workspace, 'rev-parse', 'HEAD');
  const changedGate = await gateFixture({ ...f, root: records, base: newBase, plan: newPlan, planDigest: newDigest }, changedHead, 'rebase-changed', [testGate]);
  assert.equal(changedGate.captured.status, 0, JSON.stringify(changedGate.captured.value));
  const changedRef = await save('rebase-changed.json', { ...exactBundle, successorGate: changedGate.gateRun });
  await assert.rejects(verifyRebaseReview({ ...input, head: changedHead }, changedRef, async () => handoff,
    { records, workspace: f.workspace, hostConfigurationSha256: host }), /patch differs|range-diff/);
  f.git(f.workspace, 'reset', '--hard', newHead);
  await assert.rejects(verifyRebaseReview({ ...input, head: newPlan }, ref, async () => handoff, { records, workspace: f.workspace }), /gates|outcome|head/i);
  await assert.rejects(verifyRebaseReview(input, ref, async () => ({ ...handoff, result: { ...handoff.result, findings: [{}] } }),
    { records, workspace: f.workspace }), /zero-waiver/);
}

async function checkMechanicalUnion(t) {
  const { f, records, save, testGate, oldHead, host, handoff, review, bundle, request } = await prepareRebase(t);
  const upstream = path.join(f.root, 'upstream');
  f.git(f.repo, 'worktree', 'add', '-b', 'upstream-fixture', upstream, f.base);
  await f.write(upstream, 'README.md', '# example-skill\nVersion 1.0.0\nalpha\nbeta\ngamma\ndelta\nepsilon\nupstream note\n');
  const unionBase = f.commit(upstream, 'Upstream companion');
  f.git(upstream, 'cherry-pick', f.plan); const unionPlan = f.git(upstream, 'rev-parse', 'HEAD');
  f.git(upstream, 'cherry-pick', oldHead); const unionHead = f.git(upstream, 'rev-parse', 'HEAD');
  f.git(f.workspace, 'checkout', '-b', 'union-fixture', unionHead);
  const unionDigest = goalSnapshot(f.repo, unionPlan, change, unionBase).digest;
  const unionGate = await gateFixture({ ...f, root: records, base: unionBase, plan: unionPlan, planDigest: unionDigest }, unionHead, 'rebase-union', [testGate]);
  assert.equal(unionGate.captured.status, 0, JSON.stringify(unionGate.captured.value));
  const unionContext = policyContext({ repo: f.repo, change, plan: unionPlan, target: unionBase });
  const deltaSession = 'delta-reviewer', deltaReference = sha256('delta report');
  const deltaProof = { zeroWaiver: true, reviewedHead: unionHead, reviewedPlan: unionPlan,
    reviewedPlanDigest: unionContext.planDigest, session: deltaSession, reference: deltaReference };
  const deltaHandoff = { ...handoff, sessions: [deltaSession], reviewPolicyBinding: { parent: unionBase, target: unionBase },
    reviewSnapshot: { base: unionPlan, target: unionHead, plan: unionPlan, planDigest: unionContext.planDigest }, reviewProof: deltaProof,
    request: { ...handoff.request, scope: ['README.md'], acceptance: [`gate-run:${unionGate.captured.value.wrapperSha256}`, `goal-contract:${unionDigest}`] },
    result: { ...handoff.result, identity: { ...handoff.result.identity, candidate: unionHead, inputs: unionContext.inputs },
      runtime: { session: deltaSession, readOnly: true }, report: { sha256: deltaReference } } };
  const deltaReview = { ...review, output: path.join(records, 'delta-output') };
  await writeFile(deltaReview.output, 'fixture');
  const unionBundle = { ...bundle, schemaVersion: 2, successorGate: unionGate.gateRun, deltaReview };
  const unionRef = await save('rebase-union.json', unionBundle);
  const unionInput = { ...request, plan: unionPlan, head: unionHead, base: unionBase, target: unionBase, 'expect-plan': unionDigest };
  const verify = async (item) => item.output === deltaReview.output ? deltaHandoff : handoff;
  const union = await verifyRebaseReview(unionInput, unionRef, verify, { records, workspace: f.workspace, hostConfigurationSha256: host });
  assert.deepEqual(union.mechanicalUnion, ['README.md']);
  assert.equal(union.deltaReview.session, deltaSession);
  await assert.rejects(verifyRebaseReview(unionInput, unionRef, async (item) => item.output === deltaReview.output ?
    { ...deltaHandoff, sessions: ['other-ancestor-packet'], reviewProof: { ...deltaProof, session: 'other-ancestor-packet' },
      result: { ...deltaHandoff.result, runtime: { session: 'other-ancestor-packet', readOnly: true } } } : handoff,
    { records, workspace: f.workspace, hostConfigurationSha256: host }), /fresh|review/i);
  await assert.rejects(verifyRebaseReview(unionInput, unionRef, async (item) => item.output === deltaReview.output ?
    { ...deltaHandoff, sessions: [deltaSession, 'another'] } : handoff, { records, workspace: f.workspace }), /one fresh/);
}

fixtureTest("clean rebase retains independent review and binds frozen planning content", (t) =>
  withPrivateFixtureParent(t, async () => {
    await checkPlanningIdentity(t);
    await checkExactRebase(t);
  }));
fixtureTest("clean rebase rejects changed patches, incomplete outcomes, and nonzero-waiver review", (t) =>
  withPrivateFixtureParent(t, () => checkExactRebaseControls(t)));
fixtureTest("clean rebase requires a fresh delta review for the mechanical union", (t) =>
  withPrivateFixtureParent(t, () => checkMechanicalUnion(t)));
fixtureTest("sealed Goal-First PR-fix lineage reaches finish readiness", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, true, "readiness")));
fixtureTest("sealed Goal-First PR-fix lineage rejects stale evidence", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, true, "stale-controls")));
fixtureTest("sealed Goal-First PR-fix lineage replays the committed archive", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, true, "receipt")));
fixtureTest("bounded PR remediation verifies regression and independent exact-head delta review", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, true, "remediation")));
fixtureTest("bounded PR remediation rejects changed gate commands, safeguards, and source scope", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, true, "remediation-controls")));
