import assert from "node:assert/strict";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fixtureTest as test } from "./test-shards.mjs";
import { change, current, currentSpec, fixture, gateArgv, own } from "./delivery-runtime-setup.mjs";
import { gateFixture } from "./delivery-runtime-fixtures.mjs";
import { withPrivateFixtureParent } from "./helpers/private-temp.mjs";
import { jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { createRepresentation, sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { candidate, committedPostimages, policyContext, prFixRange, proveTaskCompletion } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { finishPrFixReadiness, finishReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { exerciseLineage } from "./item55-pr-fix-lineage-fixture.mjs";

test("propose-to-freeze admits declared mechanical companions and rejects undeclared edits", async (t) => {
  const skill = 'skills/software-development/example-skill';
  const f = await fixture(t, { lowTouch: true, proposeToFreeze: true, mechanicalFixture: true, extraScope: [skill] });
  await f.write(f.workspace, `${skill}/SKILL.md`, '---\nversion: 1.1.0\n---\n');
  await f.write(f.workspace, 'README.md', '# example-skill\nVersion 1.1.0\nalpha\nbeta\ngamma\ndelta\nepsilon\n');
  const head = f.commit(f.workspace, 'Scoped skill and declared companion');
  const input = { repo: f.workspace, base: f.base, head, plan: f.plan, change, mode: 'goal-first', target: f.base, 'expect-plan': f.planDigest };
  assert.equal(candidate(input).head, head);
  await f.write(f.workspace, 'unrelated.txt', 'not in scope');
  const bad = f.commit(f.workspace, 'Unrelated edit');
  assert.throws(() => candidate({ ...input, head: bad }), /scope drift/);
});

test("Task-Guided PR-fix readiness preserves ordered gates and verified evidence", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, false, "readiness")));
test("Task-Guided PR-fix readiness rejects stale lineage evidence", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, false, "readiness-controls")));
test("Task-Guided PR-fix receipt preserves ordered gates and verified evidence", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, false, "receipt")));
test("Task-Guided PR-fix receipt requires independently retained checkpoint and gate evidence", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, false, "receipt-controls")));
test("Task-Guided PR-fix lineage rejects forged gate authority at receipt replay", (t) =>
  withPrivateFixtureParent(t, () => exerciseLineage(t, false, "forged")));

test("targeted Task-Guided finish accepts lowercase progress and binds only newly checked tasks to the packet", (t) =>
  withPrivateFixtureParent(t, () => exerciseTargetedFinish(t)));

async function exerciseTargetedFinish(t) {
  const f = await fixture(t, { integratedOptIn: false, lowTouch: true });
  const { repo, workspace } = f;
  const git = (...args) => f.git(workspace, ...args);
  git("switch", "-c", "targeted-fixture", f.base);
  await f.write(workspace, "AGENTS.md", "<!-- openspec-low-touch: {} -->\n<!-- openspec-reviewer: direct-cli-v1 -->\n");
  const base = f.commit(workspace, "Adopt direct review");
  git("checkout", f.plan, "--", "openspec");
  const tasks = own + "/tasks.md";
  const unchecked = "# Tasks\n\n## 1. Widget\n- [ ] 1.1 Pass the widget gate\n- [ ] 1.2 Prepare the widget\n";
  await f.write(workspace, tasks, unchecked);
  const plan = f.commit(workspace, "Freeze both native tasks");
  const context = policyContext({ repo, change, plan, target: base });
  const { planDigest } = context;
  const input = { repo, change, base, target: base, plan, mode: "task-guided", "expect-plan": planDigest };
  const records = path.join(f.root, "records");
  await mkdir(records, { mode: 0o700 });
  const capture = async (head, label) => {
    const gate = await gateFixture({ ...f, root: records, base, plan, planDigest }, head, label);
    assert.equal(gate.captured.value.ok, true, gate.captured.stdout);
    return gate;
  };
  const save = async (name, value) => {
    const file = path.join(records, name + ".json");
    const bytes = jsonBytes(value);
    await writeFile(file, bytes, { mode: 0o600 });
    return { file, sha256: sha256(bytes) };
  };

  const partial = unchecked.replace("[ ] 1.2", "[X] 1.2");
  await f.write(workspace, tasks, partial);
  await f.write(workspace, "widget.txt", "new");
  await f.write(workspace, "widget-fix.txt", "Before CI correction\n");
  await f.write(workspace, current, currentSpec);
  const reviewedAncestor = f.commit(workspace, "Review remaining work");
  const ancestor = await capture(reviewedAncestor, "ancestor");
  const acceptedTaskIds = ["1.1", "1.2"];
  const result = { action: "accept-result", head: reviewedAncestor, independentZeroWaiver: true,
    gateReference: ancestor.captured.value.wrapperSha256, approvedTaskGates: [gateArgv], acceptedTaskIds };

  const completed = partial.replace("[ ] 1.1", "[x] 1.1");
  await f.write(workspace, tasks, completed);
  const acceptanceChild = f.commit(workspace, "Accept remaining native task");
  const child = await capture(acceptanceChild, "acceptance");
  const acceptance = { reviewedParent: reviewedAncestor, acceptanceChild, taskIds: ["1.1"] };
  const childReady = finishReadiness({ ...input, repo: workspace, head: acceptanceChild,
    "gate-run": child.gateRun.file, "gate-run-sha256": child.gateRun.sha256 }, result, acceptance);
  assert.equal(childReady.ready, true, JSON.stringify(childReady));
  assert.deepEqual(childReady.taskCompletion, acceptance);

  await f.write(workspace, "widget-fix.txt", "CI correction\n");
  const head = f.commit(workspace, "Fix CI issue");
  const final = await capture(head, "final");
  const range = prFixRange(repo, reviewedAncestor, head, acceptanceChild);
  const pullRequest = "https://github.com/Example/Fixture/pull/1";
  const source = await save("checks", createRepresentation({
    original: jsonBytes({ pullRequest, head: acceptanceChild,
      checks: [{ id: "ci", head: acceptanceChild, conclusion: "failure" }] }),
    provenance: { source: "github-check-runs", scope: pullRequest, revision: acceptanceChild, command: ["synthetic", "read"],
      environmentScope: "fixture", exitStatus: 0, pagination: "complete", observedAt: new Date().toISOString(),
      readbackType: "original-response" },
    labels: { representation: "original-response", completeness: "complete", confidentiality: "publishable" },
  }));
  const declaration = await save("declaration", { schemaVersion: 2, change, plan, planDigest, pullRequest,
    sourceSha256: source.sha256, range, impacted: [], postimages: committedPostimages(repo, head, range.files),
    findings: [{ id: "ci", kind: "ci", reason: "Missing fixture correction", disposition: "fixed", files: range.files }] });
  const reviewRef = async (attempt) => {
    const proof = await save(`${attempt}-review-readback`, { attempt });
    const exportDirectory = path.join(records, `${attempt}-export`);
    await mkdir(exportDirectory, { mode: 0o700 });
    return { kind: "review-candidate", attempt, request: proof.file, expect: proof.file, exportDirectory,
      output: proof.file, expectFileSha256: proof.sha256, requestFileSha256: proof.sha256 };
  };
  const bundle = { schemaVersion: 2, workspace, reviewedAncestor, acceptanceChild, acceptedTaskIds, declaration, source,
    ancestorGate: ancestor.gateRun, acceptanceGate: child.gateRun, finalGate: final.gateRun,
    ancestorReview: await reviewRef("ancestor"), deltaReview: await reviewRef("delta") };
  const bundleRef = await save("targeted-lineage", bundle);
  const reviewReference = sha256("ancestor");
  const replay = ({ attempt }, packetAcceptance = acceptance) => {
    const delta = attempt === "delta";
    const target = delta ? head : reviewedAncestor;
    return { phase: "complete", sessions: [attempt], reviewTransport: "direct-cli", reviewCoverage: "whole-file",
      reviewConfigurationSha256: sha256("synthetic host"), reviewPolicyBinding: { parent: base, target: base },
      result: { status: "completed", verdict: "no_findings", nativeVerdict: "Verdict: No findings", findings: [],
        coverageLimitations: [], runtime: { session: attempt, readOnly: true }, report: { sha256: sha256(attempt) },
        identity: { candidate: target, change, inputs: context.inputs, task: "1.1", implementerSession: "implementer",
          workspace: path.join(f.root, attempt) } },
      request: { scope: range.files, acceptance: [`gate-run:${(delta ? final : ancestor).captured.value.wrapperSha256}`],
        authority: { authorSession: "author", orchestrator: "owner", writer: "owner" } },
      reviewSnapshot: { base: delta ? acceptanceChild : plan, target, plan, planDigest,
        ...(delta ? { prFix: { impacted: [], declaration: "fix", source: "checks", acceptance: packetAcceptance } } : {}) },
      reviewAttachments: { fix: declaration.sha256, checks: source.sha256 } };
  };
  const finish = (ref = bundleRef, accepted = result, verifier = replay) =>
    finishPrFixReadiness({ ...input, repo: workspace, head }, accepted, ref, verifier, { reviewReference });
  const ready = await finish();
  assert.equal(ready.ready, true, JSON.stringify(ready));
  assert.deepEqual(ready.prFixLineage.taskIds, ["1.1"]);
  for (const taskIds of [["1.1"], ["1.2"]]) {
    assert.match((await finish(bundleRef, { ...result, acceptedTaskIds: taskIds })).issue, /differ from accepted native progress/);
  }
  assert.match((await finish(await save("unknown-task", { ...bundle, acceptedTaskIds: ["1.1", "9.9"] }))).issue,
    /unknown native task ID/);
  assert.match((await finish(bundleRef, result, (ref) => replay(ref, { ...acceptance, taskIds: acceptedTaskIds }))).issue,
    /matching accepted task authority/);

  git("switch", "--detach", reviewedAncestor);
  await f.write(workspace, tasks, completed.replace("[X] 1.2", "[x] 1.2"));
  const recased = f.commit(workspace, "Recase previously accepted task");
  assert.throws(() => proveTaskCompletion({ ...input, head: recased }, reviewedAncestor, acceptedTaskIds), /unchecked-to-checked/);
  git("switch", "--detach", reviewedAncestor);
  await f.write(workspace, tasks, completed);
  await f.write(workspace, "widget.txt", "unrelated edit");
  const extra = f.commit(workspace, "Check task and change unrelated bytes");
  assert.throws(() => proveTaskCompletion({ ...input, head: extra }, reviewedAncestor, acceptedTaskIds), /only the native tasks.md/);
  git("switch", "--detach", reviewedAncestor);
  await f.write(workspace, tasks, completed);
  git("add", "--", tasks);
  git("update-index", "--chmod=+x", "--", tasks);
  git("commit", "-m", "Check task and change its mode");
  const changedMode = git("rev-parse", "HEAD");
  assert.throws(() => proveTaskCompletion({ ...input, head: changedMode }, reviewedAncestor, acceptedTaskIds),
    /task file mode|Planning content changed/);
}
