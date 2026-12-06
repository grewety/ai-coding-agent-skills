import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fixtureTest as test } from "./test-shards.mjs";
import { change, current, currentSpec, exec, fixture, gateArgv, own, twoGroupGuidance } from "./delivery-runtime-setup.mjs";
import { containedHandover, gateFixture, workerRequest } from "./delivery-runtime-fixtures.mjs";
import { jsonBytes, prepareExport } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
const bubblewrapVersion = "0.9.0";
const claudeVersion = "2.1.330";
import { runReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs";
import { createRepresentation, sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { candidate, committedPostimages, goalContractContentDigest, goalSnapshot, policyContext, prFixRange, proveTaskCompletion, verifyArchive, verifyReceiptEvidence } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { directEditReadiness, finishPrFixReadiness, finishReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { protectedRemediation, verifyPrFixIntegration, verifyPrFixLineage, verifyRebaseReview, verifyRemediationCompletion, verifyRemediationEvidence } from "../skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs";
import { verifyHandover } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";

test("prospective content identity binds custom frozen planning files", async (t) => {
  const f = await fixture(t, { lowTouch: { maxPackets: 10 }, proposeToFinishReady: true, planningExtra: true });
  const original = goalContractContentDigest(f.repo, f.plan, change, f.base, f.base);
  await f.write(f.workspace, `${own}/notes.md`, "changed\n");
  const changed = f.commit(f.workspace, "Change covered custom planning input");
  assert.notEqual(goalContractContentDigest(f.repo, changed, change, f.base, f.base), original);
});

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

test("clean rebase retains original independent review and requires exact successor gates", async (t) => {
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
  const newBase = f.git(f.repo, 'commit-tree', `${f.base}^{tree}`, '-p', f.base, '-m', 'Integrated unrelated revision');
  const newPlan = f.git(f.repo, 'commit-tree', `${f.plan}^{tree}`, '-p', newBase, '-m', 'Freeze plan');
  const newHead = f.git(f.repo, 'commit-tree', `${oldHead}^{tree}`, '-p', newPlan, '-m', 'Reviewed outcome');
  f.git(f.workspace, 'checkout', '-b', 'rebased-fixture', newHead);
  const newDigest = goalSnapshot(f.repo, newPlan, change, newBase).digest;
  const newGate = await gateFixture({ ...f, root: records, base: newBase, plan: newPlan, planDigest: newDigest }, newHead, 'rebase-new', [testGate]);
  assert.equal(newGate.captured.status, 0, JSON.stringify(newGate.captured.value));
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
    oldTarget: f.base, reviewedHead: oldHead, acceptedHead: oldHead, oldGate: oldGate.gateRun, successorGate: newGate.gateRun,
    authority, review, completion: null };
  const ref = await save('rebase.json', bundle);
  const input = { repo: f.repo, workspace: f.workspace, change, plan: newPlan, head: newHead, base: newBase,
    target: newBase, mode: 'goal-first', 'expect-plan': newDigest };
  const result = await verifyRebaseReview(input, ref, async () => handoff, { records, workspace: f.workspace, hostConfigurationSha256: host });
  assert.equal(result.reviewedHead, oldHead);
  assert.equal(result.review.session, session);
  assert.equal(result.successorGate, newGate.captured.value.wrapperSha256);
  const ready = await directEditReadiness({ ...input, records, rebaseLineage: ref,
    childGate: newGate.gateRun, hostConfigurationSha256: host }, async () => handoff);
  assert.equal(ready.ready, true, JSON.stringify(ready));
  assert.equal(ready.rebaseLineage.reviewedHead, oldHead);
  await f.write(f.workspace, 'widget.txt', 'bad');
  f.git(f.workspace, 'add', 'widget.txt'); f.git(f.workspace, 'commit', '--amend', '-m', 'Reviewed outcome');
  const changedHead = f.git(f.workspace, 'rev-parse', 'HEAD');
  const changedGate = await gateFixture({ ...f, root: records, base: newBase, plan: newPlan, planDigest: newDigest }, changedHead, 'rebase-changed', [testGate]);
  assert.equal(changedGate.captured.status, 0, JSON.stringify(changedGate.captured.value));
  const changedRef = await save('rebase-changed.json', { ...bundle, successorGate: changedGate.gateRun });
  await assert.rejects(verifyRebaseReview({ ...input, head: changedHead }, changedRef, async () => handoff,
    { records, workspace: f.workspace, hostConfigurationSha256: host }), /patch differs|range-diff/);
  f.git(f.workspace, 'reset', '--hard', newHead);
  await assert.rejects(verifyRebaseReview({ ...input, head: newPlan }, ref, async () => handoff, { records, workspace: f.workspace }), /gates|outcome|head/i);
  await assert.rejects(verifyRebaseReview(input, ref, async () => ({ ...handoff, result: { ...handoff.result, findings: [{}] } }),
    { records, workspace: f.workspace }), /zero-waiver/);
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
  const unionInput = { ...input, plan: unionPlan, head: unionHead, base: unionBase, target: unionBase, 'expect-plan': unionDigest };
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
});

async function scopedHandover(f, workspace, head, gates, attempt, {
  base, declaration, source, configurationSha256, determination = "verified", remediationGate,
} = {}) {
  const session = randomUUID();
  const root = path.join(f.root, attempt);
  await mkdir(root, { mode: 0o700 });
  const output = path.join(root, "output");
  const exportDirectory = path.join(root, "export");
  const request = path.join(root, "request.json");
  const expect = path.join(root, "expect.json");
  const evidence = "fixture-gate-evidence.json";
  const evidenceBytes = await readFile(gates.gateRun.file);
  await writeFile(path.join(workspace, evidence), evidenceBytes);
  const diff = exec("git", ["-C", workspace, "diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative",
    "--find-renames=50%", "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", base, head, "--"]);
  assert.equal(diff.status, 0, diff.stderr);
  const worker = workerRequest(f, head, gates.captured.value.wrapperSha256, attempt, output);
  if (remediationGate) {
    worker.scope = f.contract.scope;
    worker.acceptance.push(`regression-gate:${remediationGate}`, "remediation:regression-covered", "remediation:safeguards-preserved");
  }
  if (f.policy.mode === "goal-first") worker.acceptance.push(`goal-contract:${f.planDigest}`);
  const planDigest = f.evaluated.context.planDigest;
  Object.assign(worker.identity, { workspace, planDigest });
  const prFix = { declaration: "fix.json", source: "check-source.json", impacted: [current] };
  await writeFile(path.join(workspace, prFix.declaration), await readFile(declaration.file));
  await writeFile(path.join(workspace, prFix.source), await readFile(source.file));
  const record = { schemaVersion: 1, mode: "candidate", session, worker, policy: { parent: f.base, target: f.base },
    snapshot: { base, target: head, plan: f.plan, planDigest, diffSha256: sha256(diff.stdout), prFix,
      gates: [{ command: "Check widget", commit: head, exitCode: 0, evidence }] },
    attachments: { [evidence]: sha256(evidenceBytes), [prFix.declaration]: declaration.sha256, [prFix.source]: source.sha256 },
    limits: { diffBytes: 65536 } };
  const bytes = jsonBytes(record);
  await writeFile(request, bytes, { mode: 0o400 });
  let prepared;
  const exportSha256 = await prepareExport(exportDirectory, record, null, (value) => { prepared = value; });
  const binding = { schemaVersion: 1, requestSha256: sha256(bytes), exportSha256,
    configurationSha256, model: "claude-fixture" };
  const replay = await runReview({ request: record, expect: binding, prepared, directory: output, excluded: [exportDirectory],
    run: async ({ files, prompt, session }) => {
      const events = [];
      const emit = (event) => events.push({ ...event, session_id: session });
      const runtime = { session, model: binding.model, version: claudeVersion, bubblewrapVersion, maxTurns: f.evaluated.context.lowTouch ? 64 : 4, maxBudgetUsd: 1,
        configurationSha256: binding.configurationSha256, route: "same-uid-key" };
      emit({ type: "system", subtype: "init", model: runtime.model, claude_code_version: runtime.version, cwd: "/review",
        tools: ["Read"], permissionMode: "dontAsk", mcp_servers: [], skills: [], slash_commands: [], plugins: [] });
      for (const [name, data] of files) {
        const id = `read-${events.length}`;
        const file_path = `/review/${name}`;
        const content = data.toString("utf8");
        const numLines = content ? content.split("\n").length : 0;
        emit({ type: "assistant", message: { content: [{ type: "tool_use", id, name: "Read", input: { file_path } }] } });
        emit({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content }] },
          tool_use_result: { type: "text", file: { filePath: file_path, content, startLine: 1, numLines, totalLines: numLines } } });
      }
      const packet = Number(/^Packet: (\d+) of/m.exec(prompt)?.[1]);
      const report = files.size ? ["Verdict: No findings", `Target: ${head}`, JSON.stringify({ target: head, packet,
        findings: [], coverageLimitations: determination === "verified" ? [] : ["Impact unknown"],
        prFix: { declarationSha256: declaration.sha256, determination } })].join("\n") : "REVIEW_PROBE_OK";
      emit({ type: "assistant", message: { content: [{ type: "text", text: report }] } });
      emit({ type: "result", subtype: "success", is_error: false, num_turns: 1, total_cost_usd: 0, permission_denials: [], result: report });
      return { runtime, proc: { code: 0, signal: null, outcome: "exit", quiescent: true,
        stdout: Buffer.from(events.map(JSON.stringify).join("\n") + "\n"), stderr: Buffer.alloc(0) } };
    },
  });
  assert.equal(replay.phase, "complete");
  const containedVerifier = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", import.meta.url));
  const expectationBytes = jsonBytes({ ...binding, statusSha256: replay.statusSha256 });
  await writeFile(expect, expectationBytes, { mode: 0o400 });
  return { kind: "review-candidate", verifier: containedVerifier, verifierSha256: sha256(await readFile(containedVerifier)),
    request, requestFileSha256: sha256(bytes), expect, expectFileSha256: sha256(expectationBytes), exportDirectory, output };
}

async function exerciseLineage(t, goalFirst, remediation = false, part = "all") {
  const f = await fixture(t, { lowTouch: true, integratedOptIn: goalFirst, extraScope: remediation ? ["tests"] : [] });
  const records = path.join(f.root, "records");
  await mkdir(records, { mode: 0o700 });
  const retained = { ...f, root: records };
  const save = async (name, value) => {
    const file = path.join(records, name + ".json");
    const bytes = jsonBytes(value);
    await writeFile(file, bytes, { mode: 0o600 });
    return { file, sha256: sha256(bytes) };
  };
  const hostConfiguration = await save("host", { schemaVersion: 1, localHarness: null });
  const approvedGates = goalFirst ? [gateArgv] : [gateArgv, ["node", "--version"]];
  const unrelated = [process.platform === "win32" ? ["node", "-e", "process.exit(0)"] : ["/bin/echo", "ok"]];
  const guidance = twoGroupGuidance(f.planDigest);
  const taskGuidance = goalFirst ? undefined : { ...guidance, groups: [{ ...guidance.groups[0], gates: approvedGates }] };
  await f.write(f.workspace, "widget.txt", "new");
  await f.write(f.workspace, current, currentSpec);
  await f.write(f.workspace, own + "/tasks.md", "# Tasks\n\n## 1. Widget\n- [x] 1.1 Pass the widget gate\n");
  const reviewedAncestor = f.commit(f.workspace, "Reviewed outcome");
  const ancestorGate = await gateFixture(retained, reviewedAncestor, "ancestor", approvedGates);
  const forgedAncestor = goalFirst || !["all", "forged", "receipt-and-forged"].includes(part) ? null : await gateFixture(retained, reviewedAncestor, "forged-ancestor", unrelated);
  const reviewer = path.join(f.root, "ancestor-checkout");
  f.git(f.repo, "worktree", "add", "--detach", reviewer, reviewedAncestor);
  const configurationSha256 = hostConfiguration.sha256;
  const ancestorReview = await containedHandover(retained, reviewer, reviewedAncestor, ancestorGate, "ancestor-review",
    { configurationSha256, goalDigest: goalFirst ? f.planDigest : undefined,
      ...(remediation ? { work: { outcome: "Review the widget", scope: f.contract.scope, nonGoals: ["Publish"], acceptance: [] } } : {}) });
  if (process.platform === "win32") f.git(f.workspace, "update-index", "--chmod=+x", "--", "widget.txt");
  else await chmod(path.join(f.workspace, "widget.txt"), 0o755);
  if (remediation) {
    const executable = process.platform === "win32"
      ? "import { execFileSync } from 'node:child_process'; test('Git records the executable mode', () => assert.match(execFileSync('git', ['ls-files', '--stage', '--', 'widget.txt'], { encoding: 'utf8' }), /^100755 /));"
      : "import { statSync } from 'node:fs'; test('widget is executable', () => assert.ok(statSync('widget.txt').mode & 0o111));";
    await f.write(f.workspace, "tests/widget.test.mjs",
      "import { test } from 'node:test'; import { strict as assert } from 'node:assert'; " + executable + "\n");
    f.git(f.workspace, "add", "tests/widget.test.mjs");
  }
  const head = f.commit(f.workspace, "Fix CI executable mode");
  const finalGate = await gateFixture(retained, head, "final", approvedGates);
  const regressionArgv = ["node", "--test", "tests/widget.test.mjs"];
  const regression = remediation ? await gateFixture(retained, head, "regression", [regressionArgv]) : null;
  const forgedFinal = goalFirst || !["all", "forged", "receipt-and-forged"].includes(part) ? null : await gateFixture(retained, head, "forged-final", unrelated);
  const pullRequest = "https://github.com/Example/Fixture/pull/1";
  const issue = "https://github.com/Example/Fixture/issues/2";
  const observedAt = new Date().toISOString();
  const source = await save("source", createRepresentation({
    original: jsonBytes({ pullRequest, head: reviewedAncestor,
      checks: [{ id: "fixture-ci", head: reviewedAncestor, conclusion: "failure" }] }),
    provenance: { source: "github-check-runs", revision: reviewedAncestor, scope: pullRequest,
      command: ["synthetic", "read"], environmentScope: "fixture", exitStatus: 0, pagination: "complete",
      observedAt, readbackType: "original-response" },
    labels: { representation: "original-response", completeness: "complete", confidentiality: "publishable" },
  }));
  const range = prFixRange(f.repo, reviewedAncestor, head);
  const declarationValue = { schemaVersion: 1, change, plan: f.plan, planDigest: f.planDigest, pullRequest,
    sourceSha256: source.sha256, range, impacted: [current],
    postimages: committedPostimages(f.repo, head, [...range.files, current]),
    findings: [{ id: "fixture-ci", kind: remediation ? "logic" : "ci", reason: "The check could not execute the widget.",
      disposition: "fixed", files: remediation ? range.files : ["widget.txt"] }] };
  const declaration = await save("declaration", declarationValue);
  const deltaCheckout = path.join(f.root, "delta-checkout");
  f.git(f.repo, "worktree", "add", "--detach", deltaCheckout, head);
  const deltaReview = await scopedHandover(retained, deltaCheckout, head, finalGate, "delta-review",
    { base: reviewedAncestor, declaration, source, configurationSha256,
      ...(remediation ? { remediationGate: regression.captured.value.wrapperSha256 } : {}) });
  const bundle = { schemaVersion: 1, workspace: f.workspace, reviewedAncestor, declaration, source,
    ancestorReview, deltaReview, ancestorGate: ancestorGate.gateRun, finalGate: finalGate.gateRun };
  const prFixLineage = await save("bundle", bundle);
  if (remediation) {
    const identity = { repo: f.repo, workspace: f.workspace, change, mode: "goal-first", candidate: reviewedAncestor,
      plan: f.plan, planDigest: f.planDigest, policyRevision: f.base, targetRevision: f.base };
    const reservation = { kind: "pr-remediation-reservation", identity, records, hostConfigurationSha256: configurationSha256,
      finding: { checkId: "fixture-ci", kind: "logic", regressionArgv }, decision: { action: "reserve-remediation",
        files: range.files, regressionPaths: ["tests/widget.test.mjs"] } };
    const request = { repo: f.repo, change, head, base: f.base, plan: f.plan, mode: "goal-first", target: f.base, "expect-plan": f.planDigest };
    const verified = await verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
      regressionGate: regression.gateRun, verifyHandover });
    assert.equal(verified.proof.head, head);
    assert.equal(verified.regressionGate, regression.captured.value.wrapperSha256);
    await assert.rejects(verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
      regressionGate: finalGate.gateRun, verifyHandover }), /Gate commands differ/);
    const missingSafeguard = async (ref) => {
      const handoff = await verifyHandover(ref);
      if (ref.request === deltaReview.request) handoff.request.acceptance = handoff.request.acceptance.filter((item) => item !== "remediation:safeguards-preserved");
      return handoff;
    };
    await assert.rejects(verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
      regressionGate: regression.gateRun, verifyHandover: missingSafeguard }), /safeguard coverage/);
    await assert.rejects(verifyRemediationCompletion({ input: request, reservation: { ...reservation,
      decision: { ...reservation.decision, files: ["widget.txt"] } }, lineage: prFixLineage,
    regressionGate: regression.gateRun, verifyHandover }), /bounded source/);
    const remediationNow = Date.now();
    const grant = { schemaVersion: 1, kind: "protected-finish", verified: true, reference: "finish-grant", identity,
      deadline: new Date(remediationNow + 60000).toISOString(), remediationBudget: { maxCycles: 1, maxUsdMicros: 5_000_000, maxMinutes: 10 } };
    const ledger = path.join(f.root, "remediation-ledger");
    await mkdir(ledger, { mode: 0o700 });
    const hold = { schemaVersion: 1, mode: "auto-approved", change, phase: "finish", purpose: "candidate", target: reviewedAncestor,
      upperUsdMicros: 2_000_000, attempt: "reserved", invocations: 1, reservedAt: new Date(remediationNow).toISOString(),
      requestSha256: "a".repeat(64), exportSha256: "b".repeat(64), configurationSha256, scopeSha256: "d".repeat(64) };
    const holdBytes = jsonBytes(hold);
    const holdFile = path.join(ledger, sha256(jsonBytes([change, hold.attempt])) + ".json");
    await writeFile(holdFile, holdBytes, { mode: 0o400 });
    const remote = { verified: true, reference: "remote", identity, grantReference: grant.reference,
      implementation: { url: pullRequest, state: "OPEN", head: reviewedAncestor, protectionReadback: {
        checks: { verified: true, complete: true, head: reviewedAncestor, pullRequest,
          entries: [{ id: "fixture-ci", head: reviewedAncestor, state: "failed" }] } } } };
    const finishRemote = await save("remediation-remote", remote);
    const remoteSha256 = finishRemote.sha256;
    const finishGrant = await save("remediation-finish-grant", grant);
    const finishAnchor = await save("remediation-anchor", { kind: "finish-readiness-readback", verified: true,
      reference: "anchor", ready: true, identity, grantReference: grant.reference, hostConfigurationSha256: configurationSha256 });
    const finishCheckpoint = await save("remediation-checkpoint", { schemaVersion: 1, kind: "protected-finish-checkpoint", verified: true,
      reference: "checkpoint", identity, records, grant: finishGrant, anchor: finishAnchor, deadline: grant.deadline,
      prs: { implementation: pullRequest, closure: null } });
    const finding = await save("remediation-finding", { verified: true, reference: "finding", grantReference: grant.reference,
      change, head: reviewedAncestor, remoteSha256, pullRequest, kind: "logic", classification: "genuine", disposition: "fix",
      safeguardWeakening: false, checkId: "fixture-ci", files: range.files, regressionPaths: ["tests/widget.test.mjs"], regressionArgv });
    const spend = await save("remediation-spend", { verified: true, reference: "spend", ledgerReference: ledger, holdFile,
      grantReference: grant.reference, change, head: reviewedAncestor, processesSettled: true, holdVerified: true,
      holdSha256: sha256(holdBytes), heldUsdMicros: 2_000_000, maxUsdMicros: 5_000_000,
      usedUsdMicros: 1_000_000, upperUsdMicros: 2_000_000, usedMinutes: 1, upperMinutes: 2 });
    const state = { identity, records, grant, read: (ref) => { const data = readFileSync(ref.file); assert.equal(sha256(data), ref.sha256); return JSON.parse(data); } };
    const baseInput = { finishRemote, finishCheckpoint };
    const { upperUsdMicros, ...commonHold } = hold;
    const { maxUsdMicros, ...commonGrant } = grant.remediationBudget;
    const spendFields = state.read(spend);
    const { heldUsdMicros, maxUsdMicros: spendMax, usedUsdMicros, upperUsdMicros: spendUpper, ...commonSpend } = spendFields;
    for (const mode of ["tokens", "unlimited"]) {
      const tokens = mode === "tokens";
      const tokenBounds = tokens ? { maxInvocationTokens: 10, maxRunTokens: 20, maxChangeTokens: 30 } : {};
      const budget = { schemaVersion: 2, mode, maxPackets: 1, maxRounds: 2, ...tokenBounds };
      const attempt = "fallback-" + mode;
      const fallbackHold = { ...commonHold, schemaVersion: 2, attempt, invocations: 2, budget,
        ...(tokens ? { upperTokens: 20 } : {}) };
      const fallbackBytes = jsonBytes(fallbackHold);
      const fallbackFile = path.join(ledger, sha256(jsonBytes([change, attempt])) + ".json");
      await writeFile(fallbackFile, fallbackBytes, { mode: 0o400 });
      const fallbackSpend = await save(attempt, { ...commonSpend, holdFile: fallbackFile,
        holdSha256: sha256(fallbackBytes), ...(tokens ? { heldTokens: 20, maxTokens: 25, usedTokens: 0, upperTokens: 20 } : {}) });
      const localGrant = { ...grant, remediationBudget: { ...commonGrant, ...(tokens ? { maxTokens: 25 } : {}) } };
      const lowTouch = { budget, phases: ["finish"], maxReviews: 10, maxAutoRecoveries: 3 };
      await assert.rejects(protectedRemediation({ input: { ...baseInput, remediation: { action: "reserve", finding, spend: fallbackSpend } },
        state: { ...state, grant: localGrant }, policy: { lowTouch }, remote, now: remediationNow,
        hostConfigurationSha256: configurationSha256, verifyHandover }), /versioned packet bound/);
      const pinnedAttempt = attempt + "-pinned";
      const inventoryFile = path.join(ledger, sha256(jsonBytes([change, pinnedAttempt])) + ".json");
      const inventoryHold = jsonBytes({ ...fallbackHold, attempt: pinnedAttempt, tokenInvocations: { packets: [1], fallback: true } });
      await writeFile(inventoryFile, inventoryHold, { mode: 0o400 });
      const pinnedSpend = await save(pinnedAttempt, { ...state.read(fallbackSpend),
        holdFile: inventoryFile, holdSha256: sha256(inventoryHold) });
      const pinned = await protectedRemediation({ input: { ...baseInput, remediation: { action: "reserve", finding, spend: pinnedSpend } },
        state: { ...state, grant: localGrant }, policy: { lowTouch }, remote, now: remediationNow,
        hostConfigurationSha256: configurationSha256, verifyHandover });
      assert.equal(pinned.action, "remediation-ready");
      await rm(pinned.reservation.file);
    }
    const admitted = await protectedRemediation({ input: { ...baseInput, remediation: { action: "reserve", finding, spend } },
      state, policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover });
    assert.equal(admitted.action, "remediation-ready");
    const settlement = await save("remediation-settlement", { verified: true, reference: "settlement", grantReference: grant.reference,
      reservationSha256: admitted.reservation.sha256, processesSettled: true, usedUsdMicros: 1_000_000, usedMinutes: 1,
      head, reviewReference: verified.proof.deltaReview.reference, regressionGate: verified.regressionGate });
    const control = { action: "verify", reservation: admitted.reservation, settlement, head, lineage: prFixLineage, regressionGate: regression.gateRun };
    const earlySettlement = path.join(ledger, "settlement-" + path.basename(holdFile));
    await writeFile(earlySettlement, "{}", { mode: 0o400 });
    await assert.rejects(protectedRemediation({ input: { ...baseInput, remediation: control }, state,
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover }), /hold is untrusted, settled/);
    await rm(earlySettlement);
    const completed = await protectedRemediation({ input: { ...baseInput, remediation: control }, state,
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover });
    assert.equal(completed.action, "remediation-complete");
    const evidence = { reservation: admitted.reservation, completion: completed.completion, regressionGate: regression.gateRun };
    const replay = await verifyRemediationEvidence(request, evidence, prFixLineage, verifyHandover, { finishReference: grant.reference });
    assert.equal(replay.proof.head, head);
    await assert.rejects(verifyRemediationEvidence(request, evidence, prFixLineage, verifyHandover, { finishReference: "other" }), /finish reservation/);
    const successor = { ...grant, identity: { ...identity, candidate: head } };
    await verifyRemediationEvidence(request, evidence, prFixLineage, verifyHandover,
      { finishReference: grant.reference, finishGrant: successor });
    await assert.rejects(verifyRemediationEvidence(request, evidence, prFixLineage, verifyHandover,
      { finishReference: grant.reference, finishGrant: { ...successor, deadline: new Date(remediationNow + 120000).toISOString() } }), /expands/);
    const ready = await finishPrFixReadiness({ ...request, repo: f.workspace }, { action: "accept-result", head: reviewedAncestor,
      independentZeroWaiver: true, gateReference: verified.proof.ancestorGate }, prFixLineage, verifyHandover,
    { remediationEvidence: evidence, reviewReference: verified.proof.ancestorReview.reference });
    assert.equal(ready.ready, true, JSON.stringify(ready));
    await assert.rejects(protectedRemediation({ input: { ...baseInput, remediation: control }, state,
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover }), /already has a completion/);
    return;
  }
  const input = { ...f.request, head, hostConfiguration, taskGuidance, deliveryPhase: "result", handover: ancestorReview,
    gateRun: ancestorGate.gateRun, attempt: { id: "ancestor-review" }, prFixLineage };
  const readiness = (await f.run("finish-readiness", input)).value;
  assert.equal(readiness.ready, true, JSON.stringify(readiness));
  const proof = readiness.prFixLineage;
  assert.equal(proof.reviewedAncestor, reviewedAncestor);
  assert.equal(readiness.reviewReference, proof.ancestorReview.reference);
  assert.equal(readiness.gateReference, finalGate.captured.value.wrapperSha256);
  const lineageRequest = { repo: f.repo, change, head, base: f.base, plan: f.plan, mode: f.policy.mode,
    target: f.base, "expect-plan": f.planDigest };
  if (part === "all" || part === "readiness") {
  assert.equal((await f.run("status", input)).value.state, "finish-ready");
  for (const [label, replacement] of [
    ["wrong-gate", { finalGate: ancestorGate.gateRun }],
    ["waiver", { declaration: await save("waived", { ...declarationValue,
      findings: [{ ...declarationValue.findings[0], disposition: "waived" }] }) }],
    ["postimage", { declaration: await save("missing-image", { ...declarationValue, postimages: {} }) }],
    ["unrelated", { declaration: await save("incomplete-range", { ...declarationValue, range: { ...range,
      edges: [{ ...range.edges[0], patch: "" }] } }) }],
    ["tampered-review", { deltaReview: { ...deltaReview, expectFileSha256: "0".repeat(64) } }],
  ]) {
    const bad = (await f.run("finish-readiness", { ...input, prFixLineage: await save(label, { ...bundle, ...replacement }) })).value;
    assert.equal(bad.predicate, "FULL_EXACT_HEAD_REVIEW_REQUIRED", JSON.stringify(bad));
  }
  const fullCheckout = path.join(f.root, "full-checkout");
  f.git(f.repo, "worktree", "add", "--detach", fullCheckout, head);
  const full = await containedHandover(retained, fullCheckout, head, finalGate, "full-review",
    { configurationSha256, goalDigest: goalFirst ? f.planDigest : undefined });
  assert.equal((await f.run("finish-readiness", { ...input, prFixLineage: undefined, gateRun: finalGate.gateRun,
    handover: full, attempt: { id: "full-review" } })).value.ready, true);
  if (!goalFirst) {
    await assert.rejects(verifyPrFixLineage(lineageRequest, prFixLineage, verifyHandover,
      { acceptedAncestorGate: proof.ancestorGate }), /Missing approved Task-Guided PR-fix gate authority/);
    await assert.rejects(verifyPrFixLineage(lineageRequest, prFixLineage, verifyHandover,
      { acceptedAncestorGate: proof.ancestorGate, approvedTaskGates: unrelated }), /differ from approved acceptance/);
    await assert.rejects(verifyPrFixLineage(lineageRequest, prFixLineage, verifyHandover,
      { acceptedAncestorGate: proof.finalGate, approvedTaskGates: approvedGates }), /differs from the accepted ancestor/);
    const wrongFinal = await gateFixture(retained, head, "unrelated-final", unrelated);
    assert.equal(wrongFinal.captured.value.ok, true, wrongFinal.captured.stdout);
    const rejected = (await f.run("finish-readiness", { ...input,
      prFixLineage: await save("unrelated-final-bundle", { ...bundle, finalGate: wrongFinal.gateRun }) })).value;
    assert.equal(rejected.issue, "Gate commands differ from approved acceptance", JSON.stringify(rejected));
  }
  }
  if (part === "readiness") return;
  const identity = { repo: f.repo, workspace: f.workspace, repository: "Example/Fixture", branch: "change/" + change,
    change, candidate: head, policyRevision: f.base, targetRevision: f.base, target: "main", mode: f.policy.mode,
    plan: f.plan, planDigest: f.planDigest, issue };
  const now = Date.now();
  const deadline = new Date(now + 50000).toISOString();
  const grantReference = "fixture-finish";
  const bound = (fields) => ({ verified: true, reference: "synthetic", observedAt: new Date(now).toISOString(), identity, grantReference, ...fields });
  const startedAt = new Date(now - 40000).toISOString();
  const runFinish = async (input) => {
    const clock = t.mock.method(Date, "now", () => now);
    try { return await f.run("finish", input); }
    finally { clock.mock.restore(); }
  };
  const grant = await save("finish-grant", bound({ schemaVersion: 1, kind: "protected-finish", reference: grantReference,
    startedAt, deadline, keepWorktree: false, uiDeclaration: null, integratedGates: approvedGates }));
  const anchorValue = bound({ kind: "finish-readiness-readback", ready: true, keepWorktree: false,
    implementationReview: { verified: true, ...proof.ancestorReview, head: reviewedAncestor },
    implementationGate: finalGate.gateRun, implementationGateSha256: proof.finalGate, prFixLineage,
    hostConfigurationSha256: configurationSha256, gateAuthority: readiness.gateAuthority });
  const anchor = await save("finish-anchor", anchorValue);
  const checkpointValue = bound({ schemaVersion: 1, kind: "protected-finish-checkpoint",
    records, grant, anchor, deadline, keepWorktree: false, prs: { implementation: pullRequest, closure: null } });
  const finishCheckpoint = await save("finish-checkpoint", checkpointValue);
  const finishRemote = await save("finish-remote", bound({ implementation: bound({
    state: "OPEN", url: pullRequest, head: reviewedAncestor, complete: true, target: "main",
  }) }));
  const finish = (await runFinish({ repo: f.repo, change, head, finishCheckpoint, finishRemote })).value;
  assert.equal(finish.reason, "PR_HEAD_CHANGED", JSON.stringify(finish));
  assert.deepEqual(finish.prFixLineage, proof);
  const archive = "openspec/changes/archive/2026-11-26-" + change;
  const receiptPath = archive + "/evidence/receipt.json";
  const rows = (revision, commands = approvedGates) => commands.map((argv) => ({ command: argv.join(" "), argv,
    commit: revision, exitCode: 0, evidence: "retained fixture gate" }));
  const gates = goalFirst ? (revision) => [{ command: "fixture gate", commit: revision, exitCode: 0, evidence: "retained fixture gate" }] : rows;
  if (!goalFirst) f.git(f.workspace, "commit", "--allow-empty", "-m", "Integrate the fixed candidate");
  const integrated = f.git(f.workspace, "rev-parse", "HEAD");
  if (!goalFirst) f.git(f.workspace, "commit", "--allow-empty", "-m", "Advance the verification target");
  const verified = f.git(f.workspace, "rev-parse", "HEAD");
  const receipt = { schemaVersion: 1, change, issueUrl: issue, base: f.base, plan: f.plan, mode: f.policy.mode,
    planDigest: f.planDigest, head, integrated, verified, integrationReference: pullRequest, gates: gates(verified),
    prFixLineage: proof, review: { schemaVersion: 1, change, issueUrl: issue, head: reviewedAncestor, planDigest: f.planDigest,
      verdict: "pass", findings: [], reviewer: proof.ancestorReview.session, reference: proof.ancestorReview.reference,
      gates: gates(reviewedAncestor) } };
  const guard = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/change-guard.mjs", import.meta.url));
  const archiveReceipt = async (label, value) => {
    const checkout = path.join(f.root, `archive-${label}`);
    const ref = await save(label, value);
    f.git(f.repo, "worktree", "add", "--detach", checkout, verified);
    await mkdir(path.dirname(path.join(checkout, archive)));
    await rename(path.join(checkout, own), path.join(checkout, archive));
    await f.write(checkout, receiptPath, await readFile(ref.file));
    const archived = f.commit(checkout, "Archive exact change and receipt");
    const args = [guard, "receipt", "--repo", checkout, "--change", change, "--target", archived,
      "--receipt", ref.file, "--issue", issue, "--receipt-path", receiptPath];
    return { args, archived, ref };
  };
  const { args, archived, ref: receiptRef } = await archiveReceipt("receipt", receipt);
  if (!goalFirst) assert.equal(exec(process.execPath, args).status, 1);
  const referenceArgs = (key, ref) => [`--${key}`, ref.file, `--${key}-sha256`, ref.sha256];
  const lineageArgs = referenceArgs("pr-fix-lineage", prFixLineage);
  const pinnedKeys = new Set([ancestorReview, deltaReview].map(JSON.stringify));
  const verifiedReviews = new Map();
  const pinnedReview = async (ref) => {
    const key = JSON.stringify(ref);
    if (!pinnedKeys.has(key)) return verifyHandover(ref);
    if (!verifiedReviews.has(key)) verifiedReviews.set(key, await verifyHandover(ref));
    return structuredClone(verifiedReviews.get(key));
  };
  const replayRaw = async (receiptArgs, evidenceArgs) => {
    const pairs = [...receiptArgs.slice(2), ...evidenceArgs];
    const options = Object.fromEntries(Array.from({ length: pairs.length / 2 }, (_, index) => [pairs[index * 2].slice(2), pairs[index * 2 + 1]]));
    for (const [key, field] of [["pr-fix-lineage", "prFixLineage"], ["finish-checkpoint", "finishCheckpoint"], ["finish-readback", "finishRemote"]]) {
      if (options[key]) options[field] = { file: options[key], sha256: options[`${key}-sha256`] };
    }
    try {
      const value = await verifyReceiptEvidence({ ...options, limit: 200, verifyHandover: pinnedReview });
      return { status: 0, stdout: JSON.stringify({ ok: true, ...value }) };
    } catch (error) {
      return { status: 1, stdout: JSON.stringify({ ok: false, error: error.message }) };
    }
  };
  const replayReceipt = (receiptArgs, ...evidenceArgs) => replayRaw(receiptArgs, [...lineageArgs, ...evidenceArgs]);
  if (goalFirst) assert.equal((await replayRaw(args, [])).status, 1);
  let evidenceArgs = [];
  if (!goalFirst) {
    const authority = readiness.gateAuthority;
    assert.deepEqual(authority.gates, approvedGates);
    const verifiedGate = await gateFixture(retained, verified, "verified", approvedGates);
    assert.equal(verifiedGate.captured.value.ok, true, verifiedGate.captured.stdout);
    const mergedAt = new Date(now - 3000).toISOString();
    const preMerge = new Date(now - 5000).toISOString();
    const checks = [{ id: "fixture-ci", head, conclusion: "success", completedAt: preMerge }];
    const seal = (name, payload, at) => save(`merged-${name}`, createRepresentation({
      original: jsonBytes({ pullRequest, head, ...payload }),
      provenance: { source: name, revision: head, scope: pullRequest, command: ["synthetic", "read"],
        environmentScope: "fixture", exitStatus: 0, pagination: "complete", observedAt: at, readbackType: "original-response" },
      labels: { representation: "original-response", completeness: "complete", confidentiality: "publishable" },
    }));
    const merge = { state: "MERGED", mergedAt, mergeCommit: integrated };
    const requiredCheckIds = ["fixture-ci"];
    const postMergeValue = bound({ checkpointSha256: finishCheckpoint.sha256, implementation: bound({ ...merge, url: pullRequest, head,
      complete: true, target: "main", requiredCheckIds, assertion: { pullRequest, expectedHead: head,
        applicableCheckIds: requiredCheckIds, mergedAt, observedNotBefore: startedAt, readbacks: {
          pr: await seal("github-pull-request", merge, mergedAt),
          checks: await seal("github-applicable-checks", { checks }, preMerge),
          checkRuns: await seal("github-check-runs", { checks }, preMerge),
          threads: await seal("github-review-threads", { threads: [] }, preMerge),
        } } }), integrated: bound({ head: verified, mergeCommit: integrated, gate: verifiedGate.gateRun }),
    closureCandidate: bound({ head: archived, integrated: verified, archive, receipt: receiptRef, receiptPath,
      receiptSha256: receiptRef.sha256 }) });
    const postMergeRemote = await save("post-merge", postMergeValue);
    const checkpointArgs = referenceArgs("finish-checkpoint", finishCheckpoint);
    const readbackArgs = referenceArgs("finish-readback", postMergeRemote);
    evidenceArgs = [...checkpointArgs, ...readbackArgs];
    const closeout = (await runFinish({ repo: f.repo, change, head, finishCheckpoint, finishRemote: postMergeRemote })).value;
    assert.equal(closeout.action, "verify-closure", JSON.stringify(closeout));
    const unpinnedAnchor = await save("unpinned-anchor", { ...anchorValue, gateAuthority: undefined });
    const unpinnedCheckpoint = await save("unpinned-checkpoint", { ...checkpointValue, anchor: unpinnedAnchor });
    const unpinned = (await runFinish({ repo: f.repo, change, head,
      finishCheckpoint: unpinnedCheckpoint, finishRemote: postMergeRemote })).value;
    assert.equal(unpinned.reason, "FINISH_OBSERVATIONS_UNVERIFIED", JSON.stringify(unpinned));
    assert.equal(unpinned.detail, "Missing approved Task-Guided PR-fix gate authority");

    const refused = async (pending, reason) => {
      const replay = await pending;
      assert.equal(replay.status, 1, replay.stdout);
      assert.match(JSON.parse(replay.stdout).error, reason);
    };
    const wrongVerified = await gateFixture(retained, verified, "unrelated-verified", unrelated);
    assert.equal(wrongVerified.captured.value.ok, true, wrongVerified.captured.stdout);
    if (part !== "forged") {
    await refused(replayReceipt(args, ...readbackArgs), /Missing independently retained/);
    await refused(replayReceipt(args, ...checkpointArgs), /Missing independently retained/);
    await refused(replayReceipt(args, ...checkpointArgs, ...referenceArgs("finish-readback", finishRemote)), /does not establish a protected merge/);

    const withGate = (gate) => ({ ...postMergeValue, integrated: { ...postMergeValue.integrated, gate } });
    const checkReadback = (ref) => replayReceipt(args, ...checkpointArgs, ...referenceArgs("finish-readback", ref));
    await refused(checkReadback(await save("wrong-revision", withGate(finalGate.gateRun))), /different revision\/tree/);
    await refused(checkReadback(await save("wrong-argv", withGate(wrongVerified.gateRun))), /differ from approved acceptance/);
    const copiedGate = { ...verifiedGate.gateRun, file: path.join(records, "copied-gate.json") };
    const exactGateBytes = await readFile(verifiedGate.gateRun.file);
    await writeFile(copiedGate.file, exactGateBytes);
    const copyReadback = await save("copy-readback", withGate(copiedGate));
    await refused(checkReadback({ ...copyReadback, sha256: postMergeRemote.sha256 }), /observation file identity mismatch/);
    const unretained = { ...copiedGate, file: path.join(f.root, "unretained-gate.json") };
    await writeFile(unretained.file, exactGateBytes);
    await refused(checkReadback(await save("unretained-readback", withGate(unretained))), /outside retained records/);
    await refused(checkReadback(await save("wrong-checkpoint-readback", { ...postMergeValue, checkpointSha256: unpinnedCheckpoint.sha256 })),
      /does not bind the held checkpoint/);
    const setRecordAccess = async (publicRead) => {
      if (process.platform !== "win32") return chmod(records, publicRead ? 0o755 : 0o700);
      const icacls = path.join(process.env.SystemRoot, "System32", "icacls.exe");
      const args = publicRead ? ["/grant", "*S-1-1-0:(RX)"] : ["/remove:g", "*S-1-1-0"];
      const result = exec(icacls, [path.toNamespacedPath(records), ...args]);
      assert.equal(result.status, 0, result.stdout + result.stderr);
    };
    await setRecordAccess(true);
    try {
      await refused(replayReceipt(args, ...evidenceArgs), /owner-private/);
    } finally {
      await setRecordAccess(false);
    }
    }

    if (["all", "forged", "receipt-and-forged"].includes(part)) {
    for (const forged of [forgedAncestor, forgedFinal]) {
      assert.equal(forged.captured.value.ok, true, forged.captured.stdout);
    }
    const forgedAncestorCheckout = path.join(f.root, "forged-ancestor-checkout");
    const forgedDeltaCheckout = path.join(f.root, "forged-delta-checkout");
    f.git(f.repo, "worktree", "add", "--detach", forgedAncestorCheckout, reviewedAncestor);
    f.git(f.repo, "worktree", "add", "--detach", forgedDeltaCheckout, head);
    const forgedAncestorReview = await containedHandover(retained, forgedAncestorCheckout, reviewedAncestor, forgedAncestor, "forged-ancestor-review",
      { configurationSha256 });
    const forgedDeltaReview = await scopedHandover(retained, forgedDeltaCheckout, head, forgedFinal, "forged-delta-review",
      { base: reviewedAncestor, declaration, source, configurationSha256 });
    const forgedBundle = await save("forged-bundle", { ...bundle, ancestorGate: forgedAncestor.gateRun, finalGate: forgedFinal.gateRun,
      ancestorReview: forgedAncestorReview, deltaReview: forgedDeltaReview });
    const forgedAuthority = { ...authority, gates: unrelated, ancestorGate: forgedAncestor.captured.value.wrapperSha256 };
    const { proof: forgedProof } = await verifyPrFixLineage(lineageRequest, forgedBundle, verifyHandover, { gateAuthority: forgedAuthority });
    const { args: forgedArgs } = await archiveReceipt("forged-receipt", { ...receipt, prFixLineage: forgedProof, gates: rows(verified, unrelated),
      review: { ...receipt.review, reviewer: forgedProof.ancestorReview.session, reference: forgedProof.ancestorReview.reference,
        gates: rows(reviewedAncestor, unrelated) } });
    const forgedLineageArgs = referenceArgs("pr-fix-lineage", forgedBundle);
    await refused(replayRaw(forgedArgs, [...forgedLineageArgs, ...evidenceArgs]), /lineage differs from the held checkpoint/);
    await refused(replayRaw(forgedArgs, forgedLineageArgs), /Missing independently retained/);
    const forgedAuthorityRef = await save("forged-authority", forgedAuthority);
    await refused(exec(process.execPath, [...forgedArgs, ...forgedLineageArgs, ...referenceArgs("gate-authority", forgedAuthorityRef),
      ...referenceArgs("verified-gate-run", wrongVerified.gateRun)]), /Unknown option.*gate-authority/);
    }

    if (part !== "forged") {
    const { args: wrongMerge } = await archiveReceipt("wrong-merge", { ...receipt, integrated: head });
    await refused(replayReceipt(wrongMerge, ...evidenceArgs), /merge or verified SHA differs/);
    const { args: wrongVerifiedSha } = await archiveReceipt("wrong-verified", { ...receipt, verified: integrated, gates: rows(integrated) });
    await refused(replayReceipt(wrongVerifiedSha, ...evidenceArgs), /merge or verified SHA differs/);

    const { args: wrongRows } = await archiveReceipt("unrelated-rows", { ...receipt, gates: rows(verified, unrelated) });
    await refused(replayReceipt(wrongRows, ...evidenceArgs), /Receipt gate commands differ from approved acceptance/);
    const { args: wrongReview } = await archiveReceipt("unrelated-review", { ...receipt, review: { ...receipt.review, gates: rows(reviewedAncestor, unrelated) } });
    await refused(replayReceipt(wrongReview, ...evidenceArgs), /Receipt gate commands differ from approved acceptance/);

    const { prFixLineage: omitted, ...ordinary } = receipt;
    const legacyRows = (revision) => [{ command: "fixture gate", commit: revision, exitCode: 0, evidence: "retained fixture gate" }];
    const { args: ordinaryArgs } = await archiveReceipt("ordinary", { ...ordinary, gates: legacyRows(verified),
      review: { ...ordinary.review, head, gates: legacyRows(head) } });
    const ordinaryReplay = await replayRaw(ordinaryArgs, []);
    assert.equal(ordinaryReplay.status, 0, ordinaryReplay.stdout);
    }
  }
  const replay = await replayReceipt(args, ...evidenceArgs);
  assert.equal(replay.status, 0, replay.stdout);
  assert.deepEqual(JSON.parse(replay.stdout).prFixLineage, proof);
  const archiveProof = await verifyArchive({ repo: path.join(f.root, "archive-receipt"), change, verified, head: archived, archive, receiptSha256: receiptRef.sha256, receiptFile: receiptRef.file, committedReceiptPath: receiptPath, issue, prFixLineage, verifyHandover, ...(goalFirst ? {} : { finishCheckpoint, finishRemote: { file: evidenceArgs[5], sha256: evidenceArgs[7] } }) });
  assert.deepEqual(archiveProof.prFixLineage, proof);
  if (!goalFirst) assert.equal(exec(process.execPath, [...args, ...lineageArgs, ...evidenceArgs]).status, 0);
  assert.throws(() => verifyPrFixIntegration({ repo: f.repo, plan: f.plan, head }, proof, head, reviewedAncestor), /ancestry/);
}

test("sealed Goal-First PR-fix lineage reaches finish, rejects stale evidence and replays from committed archive", (t) => exerciseLineage(t, true));
test("bounded PR remediation verifies regression and independent exact-head delta review", (t) => exerciseLineage(t, true, true));
test("Task-Guided PR-fix readiness preserves ordered gates and verified evidence", (t) => exerciseLineage(t, false, false, "readiness"));
test("Task-Guided PR-fix receipt and forged-gate controls preserve ordered gates and verified evidence", (t) => exerciseLineage(t, false, false, "receipt-and-forged"));

test("targeted Task-Guided finish accepts lowercase progress and binds only newly checked tasks to the packet", async (t) => {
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
});
