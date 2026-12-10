import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { change, current, currentSpec, exec, fixture, gateArgv, own, twoGroupGuidance } from "./delivery-runtime-setup.mjs";
import { containedHandover, gateFixture, workerRequest } from "./delivery-runtime-fixtures.mjs";
import { jsonBytes, prepareExport } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { runReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs";
import { createRepresentation, sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { committedPostimages, prFixRange, verifyArchive, verifyReceiptEvidence } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { finishPrFixReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { protectedRemediation, verifyPrFixIntegration, verifyPrFixLineage, verifyRemediationCompletion, verifyRemediationEvidence } from "../skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs";
import { verifyHandover } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";

const bubblewrapVersion = "0.9.0";
const claudeVersion = "2.1.330";

function replaySealedReviews(...references) {
  const pinned = new Set(references.map((ref) => JSON.stringify(ref)));
  const verified = new Map();
  return async (ref) => {
    const key = JSON.stringify(ref);
    if (!pinned.has(key)) return verifyHandover(ref);
    // These records stay immutable within the case. Each consumer gets its own copy.
    if (!verified.has(key)) verified.set(key, await verifyHandover(ref));
    return structuredClone(verified.get(key));
  };
}

export async function lineageRecords(f) {
  const records = path.join(f.root, "records");
  await mkdir(records, { mode: 0o700 });
  const save = async (name, value) => {
    const file = path.join(records, name + ".json");
    const bytes = jsonBytes(value);
    await writeFile(file, bytes, { mode: 0o600 });
    return { file, sha256: sha256(bytes) };
  };
  return { records, save };
}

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

export async function exerciseLineage(t, goalFirst, part) {
  const remediation = part === "remediation" || part === "remediation-controls";
  const forged = part === "forged";
  const receiptControls = part === "receipt-controls";
  const f = await fixture(t, { lowTouch: true, integratedOptIn: goalFirst, extraScope: remediation ? ["tests"] : [] });
  const { records, save } = await lineageRecords(f);
  const retained = { ...f, root: records };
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
  const forgedAncestor = forged ? await gateFixture(retained, reviewedAncestor, "forged-ancestor", unrelated) : null;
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
  const forgedFinal = forged ? await gateFixture(retained, head, "forged-final", unrelated) : null;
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
  const pinnedReview = replaySealedReviews(ancestorReview, deltaReview);
  if (remediation) {
    const identity = { repo: f.repo, workspace: f.workspace, change, mode: "goal-first", candidate: reviewedAncestor,
      plan: f.plan, planDigest: f.planDigest, policyRevision: f.base, targetRevision: f.base };
    const reservation = { kind: "pr-remediation-reservation", identity, records, hostConfigurationSha256: configurationSha256,
      finding: { checkId: "fixture-ci", kind: "logic", regressionArgv }, decision: { action: "reserve-remediation",
        files: range.files, regressionPaths: ["tests/widget.test.mjs"] } };
    const request = { repo: f.repo, change, head, base: f.base, plan: f.plan, mode: "goal-first", target: f.base, "expect-plan": f.planDigest };
    if (part === "remediation-controls") {
      await assert.rejects(verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
        regressionGate: finalGate.gateRun, verifyHandover: pinnedReview }), /Gate commands differ/);
      const missingSafeguard = async (ref) => {
        const handoff = await pinnedReview(ref);
        if (ref.request === deltaReview.request) handoff.request.acceptance = handoff.request.acceptance.filter((item) => item !== "remediation:safeguards-preserved");
        return handoff;
      };
      await assert.rejects(verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
        regressionGate: regression.gateRun, verifyHandover: missingSafeguard }), /safeguard coverage/);
      await assert.rejects(verifyRemediationCompletion({ input: request, reservation: { ...reservation,
        decision: { ...reservation.decision, files: ["widget.txt"] } }, lineage: prFixLineage,
      regressionGate: regression.gateRun, verifyHandover: pinnedReview }), /bounded source/);
      return;
    }
    const verified = await verifyRemediationCompletion({ input: request, reservation, lineage: prFixLineage,
      regressionGate: regression.gateRun, verifyHandover: pinnedReview });
    assert.equal(verified.proof.head, head);
    assert.equal(verified.regressionGate, regression.captured.value.wrapperSha256);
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
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover: pinnedReview }), /hold is untrusted, settled/);
    await rm(earlySettlement);
    const completed = await protectedRemediation({ input: { ...baseInput, remediation: control }, state,
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover: pinnedReview });
    assert.equal(completed.action, "remediation-complete");
    const evidence = { reservation: admitted.reservation, completion: completed.completion, regressionGate: regression.gateRun };
    const replay = await verifyRemediationEvidence(request, evidence, prFixLineage, pinnedReview, { finishReference: grant.reference });
    assert.equal(replay.proof.head, head);
    await assert.rejects(verifyRemediationEvidence(request, evidence, prFixLineage, pinnedReview, { finishReference: "other" }), /finish reservation/);
    const successor = { ...grant, identity: { ...identity, candidate: head } };
    await verifyRemediationEvidence(request, evidence, prFixLineage, pinnedReview,
      { finishReference: grant.reference, finishGrant: successor });
    await assert.rejects(verifyRemediationEvidence(request, evidence, prFixLineage, pinnedReview,
      { finishReference: grant.reference, finishGrant: { ...successor, deadline: new Date(remediationNow + 120000).toISOString() } }), /expands/);
    const ready = await finishPrFixReadiness({ ...request, repo: f.workspace }, { action: "accept-result", head: reviewedAncestor,
      independentZeroWaiver: true, gateReference: verified.proof.ancestorGate }, prFixLineage, pinnedReview,
    { remediationEvidence: evidence, reviewReference: verified.proof.ancestorReview.reference });
    assert.equal(ready.ready, true, JSON.stringify(ready));
    await assert.rejects(protectedRemediation({ input: { ...baseInput, remediation: control }, state,
      policy: { lowTouch: {} }, remote, now: remediationNow, hostConfigurationSha256: configurationSha256, verifyHandover: pinnedReview }), /already has a completion/);
    return;
  }
  const input = { ...f.request, head, hostConfiguration, taskGuidance, deliveryPhase: "result", handover: ancestorReview,
    gateRun: ancestorGate.gateRun, attempt: { id: "ancestor-review" }, prFixLineage };
  const rejectStaleLineage = async (label, replacement) => {
    const bad = (await f.run("finish-readiness", { ...input, prFixLineage: await save(label, { ...bundle, ...replacement }) })).value;
    assert.equal(bad.predicate, "FULL_EXACT_HEAD_REVIEW_REQUIRED", JSON.stringify(bad));
  };
  if (part === "readiness-controls" || (goalFirst && part === "readiness")) {
    await rejectStaleLineage("waiver", { declaration: await save("waived", { ...declarationValue,
      findings: [{ ...declarationValue.findings[0], disposition: "waived" }] }) });
  }
  if (part === "readiness-controls" || (goalFirst && part === "receipt")) {
    for (const [label, replacement] of [
      ["wrong-gate", { finalGate: ancestorGate.gateRun }],
      ["postimage", { declaration: await save("missing-image", { ...declarationValue, postimages: {} }) }],
      ["unrelated", { declaration: await save("incomplete-range", { ...declarationValue, range: { ...range,
        edges: [{ ...range.edges[0], patch: "" }] } }) }],
      ["tampered-review", { deltaReview: { ...deltaReview, expectFileSha256: "0".repeat(64) } }],
    ]) {
      await rejectStaleLineage(label, replacement);
    }
    if (part === "readiness-controls") return;
  }
  const readiness = (await f.run("finish-readiness", input)).value;
  assert.equal(readiness.ready, true, JSON.stringify(readiness));
  const proof = readiness.prFixLineage;
  assert.equal(proof.reviewedAncestor, reviewedAncestor);
  assert.equal(readiness.reviewReference, proof.ancestorReview.reference);
  assert.equal(readiness.gateReference, finalGate.captured.value.wrapperSha256);
  const lineageRequest = { repo: f.repo, change, head, base: f.base, plan: f.plan, mode: f.policy.mode,
    target: f.base, "expect-plan": f.planDigest };
  if (part === "readiness") {
    assert.equal((await f.run("status", input)).value.state, "finish-ready");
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
    return;
  }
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
  if (part === "checkpoint" || (goalFirst && part === "receipt")) {
    const finish = (await runFinish({ repo: f.repo, change, head, finishCheckpoint, finishRemote })).value;
    assert.equal(finish.reason, "PR_HEAD_CHANGED", JSON.stringify(finish));
    assert.deepEqual(finish.prFixLineage, proof);
  }
  if (part === "checkpoint") return;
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
  if (!goalFirst && part === "receipt") assert.equal(exec(process.execPath, args).status, 1);
  const referenceArgs = (key, ref) => [`--${key}`, ref.file, `--${key}-sha256`, ref.sha256];
  const lineageArgs = referenceArgs("pr-fix-lineage", prFixLineage);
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
    const refused = async (pending, reason) => {
      const replay = await pending;
      assert.equal(replay.status, 1, replay.stdout);
      assert.match(JSON.parse(replay.stdout).error, reason);
    };
    const withGate = (gate) => ({ ...postMergeValue, integrated: { ...postMergeValue.integrated, gate } });
    const checkReadback = (ref) => replayReceipt(args, ...checkpointArgs, ...referenceArgs("finish-readback", ref));
    if (part === "receipt") {
      const closeout = (await runFinish({ repo: f.repo, change, head, finishCheckpoint, finishRemote: postMergeRemote })).value;
      assert.equal(closeout.action, "verify-closure", JSON.stringify(closeout));
      await refused(checkReadback(await save("wrong-revision", withGate(finalGate.gateRun))), /different revision\/tree/);
      const unretained = { ...verifiedGate.gateRun, file: path.join(f.root, "unretained-gate.json") };
      await writeFile(unretained.file, await readFile(verifiedGate.gateRun.file));
      await refused(checkReadback(await save("unretained-readback", withGate(unretained))), /outside retained records/);
    }
    if (receiptControls || forged) {
      const wrongVerified = await gateFixture(retained, verified, "unrelated-verified", unrelated);
      assert.equal(wrongVerified.captured.value.ok, true, wrongVerified.captured.stdout);
      if (receiptControls) {
        const unpinnedAnchor = await save("unpinned-anchor", { ...anchorValue, gateAuthority: undefined });
        const unpinnedCheckpoint = await save("unpinned-checkpoint", { ...checkpointValue, anchor: unpinnedAnchor });
        const unpinned = (await runFinish({ repo: f.repo, change, head,
          finishCheckpoint: unpinnedCheckpoint, finishRemote: postMergeRemote })).value;
        assert.equal(unpinned.reason, "FINISH_OBSERVATIONS_UNVERIFIED", JSON.stringify(unpinned));
        assert.equal(unpinned.detail, "Missing approved Task-Guided PR-fix gate authority");

        await refused(replayReceipt(args, ...readbackArgs), /Missing independently retained/);
        await refused(replayReceipt(args, ...checkpointArgs), /Missing independently retained/);
        await refused(replayReceipt(args, ...checkpointArgs, ...referenceArgs("finish-readback", finishRemote)), /does not establish a protected merge/);

        await refused(checkReadback(await save("wrong-argv", withGate(wrongVerified.gateRun))), /differ from approved acceptance/);
        const copiedGate = { ...verifiedGate.gateRun, file: path.join(records, "copied-gate.json") };
        const exactGateBytes = await readFile(verifiedGate.gateRun.file);
        await writeFile(copiedGate.file, exactGateBytes);
        const copyReadback = await save("copy-readback", withGate(copiedGate));
        await refused(checkReadback({ ...copyReadback, sha256: postMergeRemote.sha256 }), /observation file identity mismatch/);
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
        return;
      }

      for (const gate of [forgedAncestor, forgedFinal]) {
        assert.equal(gate.captured.value.ok, true, gate.captured.stdout);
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
      return;
    }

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
  const replay = await replayReceipt(args, ...evidenceArgs);
  assert.equal(replay.status, 0, replay.stdout);
  assert.deepEqual(JSON.parse(replay.stdout).prFixLineage, proof);
  const archiveProof = await verifyArchive({ repo: path.join(f.root, "archive-receipt"), change, verified, head: archived, archive, receiptSha256: receiptRef.sha256, receiptFile: receiptRef.file, committedReceiptPath: receiptPath, issue, prFixLineage, verifyHandover, ...(goalFirst ? {} : { finishCheckpoint, finishRemote: { file: evidenceArgs[5], sha256: evidenceArgs[7] } }) });
  assert.deepEqual(archiveProof.prFixLineage, proof);
  if (!goalFirst) assert.equal(exec(process.execPath, [...args, ...lineageArgs, ...evidenceArgs]).status, 0);
  assert.throws(() => verifyPrFixIntegration({ repo: f.repo, plan: f.plan, head }, proof, head, reviewedAncestor), /ancestry/);
}
