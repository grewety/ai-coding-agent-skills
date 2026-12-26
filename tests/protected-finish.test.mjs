import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { registerDirectEditTests } from "./direct-edit-custody-fixtures.mjs";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, chmodSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fixtureTest as test } from "./test-shards.mjs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { parseGuardArguments, guardReceiptOptions } from "../skills/software-development/openspec-delivery/scripts/change-workspace.mjs";
import * as preflight from "../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs";
import { matchesRemediationHold, prFixDeclaration } from "../skills/software-development/openspec-delivery/scripts/delivery-control.mjs";
import { skillSyncOffer } from "../skills/software-development/openspec-delivery/scripts/operator-status.mjs";
import { deliveryCommand } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";
import { committedPostimages, goalSnapshot, planning, prFixRange, verifyArchive } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { createRepresentation, sha256, stableJson } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { protectedFinish, replayFinishReviewProvenance, skillSyncDecision } from "../skills/software-development/openspec-delivery/scripts/protected-finish.mjs";

const next = fileURLToPath(new URL("../skills/software-development/openspec-next/scripts/next.mjs", import.meta.url));
const run = promisify(execFile);
const git = (cwd, ...argv) => execFileSync("git", ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...argv],
  { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const verified = (reference, fields = {}) => ({ verified: true, reference, ...fields });
const iso = (time) => new Date(time).toISOString();

import { finishPrFixReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";

function fixture(t, standingTriggers, localHarness, proofLevel, taskChild = false, targeted = false, reduced = false, goalFirst = false, remediation = false, finishReadyPolicy = false) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "protected-finish-")));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const repo = path.join(root, "repo");
  const workspace = path.join(root, "implementation");
  const records = path.join(root, "records");
  mkdirSync(repo);
  mkdirSync(records, { mode: 0o700 });
  let inventoryCount = 0;
  const save = (name, value) => {
    const file = path.join(records, (inventoryCount++) + "-" + name + ".json");
    const bytes = JSON.stringify(value);
    writeFileSync(file, bytes, { flag: "wx", mode: 0o600 });
    return { file, sha256: sha256(bytes) };
  };
  git(repo, "init", "-b", "main");
  configureFixtureGit(repo);
  writeFileSync(path.join(repo, "AGENTS.md"), "# Fixture\n" +
    (goalFirst ? "<!-- openspec-delivery-mode: goal-first -->\n" : "") +
    (finishReadyPolicy ? "<!-- openspec-proposal: propose-to-finish-ready -->\n" : "") +
    (standingTriggers ? `<!-- openspec-low-touch: ${JSON.stringify({ standingTriggers })} -->\n` : "") +
    (proofLevel ? `<!-- openspec-reviewer: direct-cli-v1 -->\n<!-- openspec-review-proof: ${proofLevel} -->\n` : ""));
  writeFileSync(path.join(repo, ".gitignore"), "*.ignored\n");
  mkdirSync(path.join(repo, "openspec"));
  writeFileSync(path.join(repo, "openspec", "config.yaml"), "schema: spec-driven\n");
  if (reduced) {
    mkdirSync(path.join(repo, "openspec/specs/openspec-integration"), { recursive: true });
    writeFileSync(path.join(repo, "openspec/specs/openspec-integration/spec.md"), "### Requirement: Verified checkbox-only gate inheritance\n");
  }
  git(repo, "add", ".");
  git(repo, "commit", "-m", "base");
  const base = git(repo, "rev-parse", "HEAD");
  const change = "sample";
  const branch = "change/sample";
  git(repo, "worktree", "add", "-b", branch, workspace, base);
  const active = "openspec/changes/sample";
  const changeDir = path.join(workspace, active);
  mkdirSync(path.join(changeDir, "specs", "fixture"), { recursive: true });
  writeFileSync(path.join(changeDir, ".openspec.yaml"), "schema: spec-driven\n");
  const requirement = "### Requirement: Synthetic behavior\n\nThe fixture SHALL pass.\n\n#### Scenario: Review\n- **WHEN** reviewed\n- **THEN** it passes\n";
  writeFileSync(path.join(changeDir, "specs", "fixture", "spec.md"), targeted ? "## ADDED Requirements\n\n" + requirement : "# Delta\n");
  const goal = { schemaVersion: 1, outcome: "Fixture outcome", scope: ["accepted.txt", ...(targeted ? ["openspec/specs"] : []), ...(remediation ? ["tests"] : [])], invariants: ["No drift"],
    nonGoals: ["External writes"], adaptableAssumptions: [], acceptance: ["Verified outcome"], gates: [["npm", "test"]],
    localAuthority: { commits: true, stop: "Stop on drift" }, budgets: { minutes: 30, corrections: 3 } };
  writeFileSync(path.join(changeDir, "proposal.md"), "---\ngithub_issue: https://github.com/example/sample/issues/9\n---\n# Proposal\n" +
    (goalFirst ? "\n```openspec-goal-contract\n" + JSON.stringify(goal) + "\n```\n" : ""));
  writeFileSync(path.join(changeDir, "design.md"), "# Design\n");
  const tasks = path.join(changeDir, "tasks.md");
  writeFileSync(tasks, "## 1. Test\n\n- [ ] 1.1 Prove behavior\n");
  git(workspace, "add", ".");
  git(workspace, "commit", "-m", "plan");
  const plan = git(workspace, "rev-parse", "HEAD");
  if (taskChild) {
    writeFileSync(path.join(workspace, "accepted.txt"), "synthetic implementation\n");
    if (targeted) {
      const spec = path.join(workspace, "openspec/specs/fixture");
      mkdirSync(spec, { recursive: true });
      writeFileSync(path.join(spec, "spec.md"), "---\nmetadata_version: 1\nartifact: spec\ncapability: fixture\n---\n\n" + requirement);
    }
    git(workspace, "add", ".");
    git(workspace, "commit", "-m", "reviewed source");
  }
  const reviewedParent = git(workspace, "rev-parse", "HEAD");
  writeFileSync(tasks, "## 1. Test\n\n- [x] 1.1 Prove behavior\n");
  git(workspace, "commit", "-am", "candidate");
  const acceptanceChild = git(workspace, "rev-parse", "HEAD");
  if (targeted) {
    writeFileSync(path.join(workspace, "accepted.txt"), "synthetic security fix\n");
    git(workspace, "commit", "-am", "fix review finding");
  }
  const head = git(workspace, "rev-parse", "HEAD");
  const repository = "example/sample";
  const url = "https://github.com/" + repository + "/pull/";
  const issue = "https://github.com/" + repository + "/issues/9";
  let reviewPlan;
  const readReviewPlan = () => reviewPlan ??= planning(repo, plan, change, true);
  const identity = { repo, workspace, repository, branch, change, candidate: head, policyRevision: base,
    mode: goalFirst ? "goal-first" : "task-guided", plan,
    planDigest: goalFirst ? goalSnapshot(repo, plan, change, base).digest : (proofLevel ? readReviewPlan() : planning(repo, plan, change, false)).digest,
    target: "main", targetRevision: base, issue };
  const now = Date.now();
  const startedAt = iso(now - 20_000);
  const observedAt = iso(now - 100);
  const grant = verified("finish-1", { schemaVersion: 1, kind: "protected-finish", identity, keepWorktree: false, startedAt,
    deadline: iso(now + 50_000), integratedGates: [["npm", "test"]], closureGates: [["npm", "test"]], uiDeclaration: null });
  const bound = (reference, fields) => verified(reference, { identity, grantReference: grant.reference, observedAt, ...fields });
  const representation = (source, scope, revision, value, at = observedAt, readbackType = "original-response") =>
    createRepresentation({ original: Buffer.from(JSON.stringify(value)), provenance: { source, revision, scope,
      command: ["synthetic", "read"], environmentScope: "fixture", exitStatus: 0, pagination: "complete", observedAt: at, readbackType },
    labels: { representation: readbackType, completeness: "complete", confidentiality: "publishable" } });
  const trees = new Map();
  const gate = (revision, label, exitStatus = 0, vectors = [["npm", "test"]]) => {
    const checkout = path.join(root, "isolated-gate");
    if (!trees.has(revision)) trees.set(revision, git(repo, "rev-parse", revision + "^{tree}"));
    const tree = trees.get(revision);
    const observedAt = iso(now - 1_000);
    const stream = (name, argv) => createRepresentation({ original: Buffer.from("synthetic output"),
      provenance: { source: "command-" + name, revision, scope: "gate", environmentScope: "disposable-checkout",
        command: argv, exitStatus, pagination: "complete", observedAt, readbackType: "lossless-representation" },
      labels: { representation: "lossless-representation", completeness: "complete", confidentiality: "restricted" } });
    const observation = { head: revision, tree, ignoredGenerated: [] };
    const payload = { schemaVersion: 1, kind: "disposable-gate-run", implementation: workspace, checkout,
      head: revision, tree, plan, planDigest: identity.planDigest, mode: identity.mode, change, generated: [],
      initial: observation, final: observation, bootstrapCount: 0, commands: vectors.map(argv => ({ schemaVersion: 1, kind: "command-capture",
        complete: true, interruption: null, cwd: checkout, argv, revision, exitStatus, observedAt, stdout: stream("stdout", argv), stderr: stream("stderr", argv) })) };
    const wrapperSha256 = sha256(stableJson(payload));
    return { ref: save(label, { ...payload, wrapperSha256 }), wrapperSha256 };
  };
  const hostConfiguration = proofLevel ? save("host", { schemaVersion: 3, reviewer: { client: "grok", model: "fixture" },
    maxBudgetUsd: 1, proofLevel }) :
    localHarness === undefined ? undefined : save("host", { schemaVersion: 1, localHarness });
  const makeReview = (target, baseRevision, gateSha, label, finishReference, special, requiredAcceptance) => {
    const session = label + "-reviewer";
    const reference = sha256(label + "-report");
    const coverage = proofLevel === "receipt-only" ? "receipt-only" : "whole-file";
    const snapshot = readReviewPlan();
    const planDigest = goalFirst ? snapshot.digest : identity.planDigest;
    const proof = { proofLevel, coverage, reviewedHead: target, reviewedPlan: plan, reviewedPlanDigest: planDigest,
      statusSha256: sha256(label + "-sealed"), reference, session, zeroWaiver: true };
    const id = { candidate: target, change, workspace: path.join(root, label + "-review-checkout"),
      inputs: snapshot.inputs, group: "1", task: "1.1", action: "1.1",
      implementerSession: label + "-implementer" };
    const replay = { phase: "complete", transport: "direct-cli", coverage, proofLevel, proofComplete: true, reviewProof: proof,
      reviewTransport: "direct-cli", reviewCoverage: coverage, reviewConfigurationSha256: hostConfiguration.sha256,
      reviewSnapshot: { target, base: baseRevision, plan, planDigest, ...(special ? { prFix: special.scope } : {}) },
      sessions: [session], ...(special ? { reviewAttachments: special.attachments } : {}),
      reviewPolicyBinding: { parent: base, target: base, finishReference },
      request: { identity: id, acceptance: [`gate-run:${gateSha}`, ...(goalFirst ? [`goal-contract:${identity.planDigest}`] : []), ...(requiredAcceptance ? [requiredAcceptance] : [])], scope: ["accepted.txt"],
        authority: { approvalReference: "approved-plan", executionReference: "local-grant", authorSession: "author",
          orchestrator: "orchestrator", writer: "orchestrator" } },
      result: { identity: id, runtime: { session, readOnly: true }, report: { sha256: reference }, status: "completed",
        verdict: "no_findings", nativeVerdict: "Verdict: No findings", findings: [], coverageLimitations: [] } };
    const ref = save(label + "-review-replay", replay);
    return { proof, session, reference, handover: { kind: "review-candidate", verifier: "fixture-review-verifier",
      verifierSha256: sha256("fixture-review-verifier"), requestFileSha256: ref.sha256, expectFileSha256: ref.sha256,
      request: ref.file, expect: ref.file, output: ref.file, exportDirectory: ref.file } };
  };
  const verifyHandover = async (handover) => {
    const bytes = readFileSync(handover.request);
    assert.equal(sha256(bytes), handover.expectFileSha256);
    return JSON.parse(bytes);
  };
  const implementationGate = gate(head, "implementation-gate", 0, reduced ? [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"]] : undefined);
  const parentGate = taskChild ? gate(reviewedParent, "reviewed-parent-gate") : implementationGate;
  const opened = proofLevel && makeReview(taskChild ? reviewedParent : head, plan, parentGate.wrapperSha256, "implementation");
  const lineage = !targeted ? null : (() => {
    const range = prFixRange(repo, reviewedParent, head, acceptanceChild);
    const sourceRef = (revision) => save("original-checks", representation("github-check-runs", url + "1", revision,
      { pullRequest: url + "1", head: revision, checks: [{ id: "fixture-check", head: revision, conclusion: "failure" }] }));
    const source = sourceRef(acceptanceChild);
    const impacted = ["AGENTS.md"];
    const declaration = save("declaration", { schemaVersion: 2, change, plan, planDigest: identity.planDigest, range,
      sourceSha256: source.sha256, pullRequest: url + "1", impacted,
      postimages: committedPostimages(repo, head, [...range.files, ...impacted]),
      findings: [{ id: "fixture-check", kind: "ci", reason: "The synthetic check failed", disposition: "fixed", files: range.files }] });
    const special = { scope: { declaration: "fix.json", source: "source.json", impacted,
      acceptance: { reviewedParent, acceptanceChild, taskIds: ["1.1"] } },
      attachments: { "fix.json": declaration.sha256, "source.json": source.sha256 } };
    const delta = makeReview(head, acceptanceChild, implementationGate.wrapperSha256, "delta", undefined, special);
    const acceptanceGate = gate(acceptanceChild, "acceptance-gate");
    const bundle = { schemaVersion: 2, workspace, reviewedAncestor: reviewedParent, acceptanceChild, acceptedTaskIds: ["1.1"],
      ancestorGate: parentGate.ref, acceptanceGate: acceptanceGate.ref, finalGate: implementationGate.ref,
      ancestorReview: opened.handover, deltaReview: delta.handover, declaration, source };
    const gateAuthority = { schemaVersion: 1, kind: "task-guided-pr-fix-gates", change, plan, planDigest: identity.planDigest,
      policyTarget: base, policyRevision: base, workspace, reviewedAncestor: reviewedParent,
      ancestorGate: parentGate.wrapperSha256, gates: [["npm", "test"]] };
    return { bundle, ref: save("fix-lineage", bundle), gateAuthority, parentGate, acceptanceGate, implementationGate,
      sourceRef, delta, impacted };
  })();
  const anchor = save("anchor", bound("ready", { kind: "finish-readiness-readback", ready: true, keepWorktree: false,
    implementationReview: opened ? verified(opened.reference, { session: opened.session,
      head: opened.proof.reviewedHead, reviewProof: opened.proof }) :
      verified("review-1", { session: "implementation-reviewer", head }),
    ...(lineage ? { prFixLineage: lineage.ref, gateAuthority: lineage.gateAuthority } :
      opened ? taskChild ? { taskCompletion: { reviewedParent, acceptanceChild: head, taskIds: ["1.1"],
      acceptedTaskIds: ["1.1"], ...(reduced ? { gateInheritance: "checkbox-child", reviewedGateCommands: [["npm", "test"]] } : {}), reviewedGate: parentGate.ref, reviewedGateReference: parentGate.wrapperSha256,
      handover: opened.handover } } : { implementationHandover: opened.handover } : {}),
    ...(hostConfiguration ? { hostConfigurationSha256: hostConfiguration.sha256 } : {}),
    implementationGate: implementationGate.ref, implementationGateSha256: implementationGate.wrapperSha256 }));
  const protection = (pullRequest, revision) => {
    const observation = (reference, fields) => verified(reference, { pullRequest, head: revision, observedAt, complete: true, ...fields });
    return { protection: observation("protection", { target: "main", routeVerified: true,
      branchProtection: observation("branch-protection", { required: ["ci@github"] }),
      rulesets: observation("rulesets", { required: ["contract@github"] }) }),
    review: observation("review", { state: "passed" }), checks: observation("checks", { entries: [
      { id: "ci@github", head: revision, state: "passed" },
      { id: "contract@github", head: revision, state: "passed" },
      { id: "optional-app", head: revision, state: "pending" },
    ] }) };
  };
  const pr = (number, revision, state, mergeCommit) => {
    const pullRequest = url + number;
    const isMerged = state === "MERGED";
    const mergedAt = isMerged ? iso(now - 3_000) : null;
    const readbackAt = isMerged ? iso(now - 4_000) : observedAt;
    const requiredCheckIds = ["ci@github", "contract@github"];
    const seal = (source, payload, at) => save(source, representation(source, pullRequest, revision,
      { pullRequest, head: revision, ...payload }, at));
    const checks = requiredCheckIds.map((id) => ({ id, head: revision, conclusion: "success", completedAt: iso(now - 5_000) }));
    return bound("pr-" + number, { url: pullRequest, head: revision, state, mergeCommit, mergedAt,
      requiredCheckIds, complete: true, target: "main", mergeability: "ready", protectionReadback: protection(pullRequest, revision),
      assertion: { pullRequest, expectedHead: revision, applicableCheckIds: requiredCheckIds,
        ...(isMerged ? { mergedAt } : {}), observedNotBefore: startedAt, readbacks: {
          pr: seal("github-pull-request", { state, mergedAt, mergeCommit }, observedAt),
          checks: seal("github-applicable-checks", { checks }, readbackAt),
          checkRuns: seal("github-check-runs", { checks }, readbackAt),
          threads: seal("github-review-threads", { threads: [] }, readbackAt),
        } } });
  };
  function request({ remote, prs = { implementation: url + "1", closure: null }, closureHead, grantChanges,
    reply = url + "1", skillSync, phase = {} }) {
    const finishCheckpoint = save("checkpoint", verified("checkpoint", { schemaVersion: 1, kind: "protected-finish-checkpoint",
      identity, records, grant: save("grant", { ...grant, ...grantChanges }), anchor, prs, closureHead,
      keepWorktree: grantChanges?.keepWorktree ?? grant.keepWorktree, deadline: grantChanges?.deadline ?? grant.deadline,
      observedAt: iso(now - 10_000), ...phase }));
    const finishRemote = save("remote", bound("remote", {
      ...(lineage ? { checkpointSha256: finishCheckpoint.sha256 } : {}), ...remote,
    }));
    const finishReply = save("reply", bound("continue", { kind: "finish-reply", reply: "continue",
      checkpointSha256: finishCheckpoint.sha256, pullRequest: reply, observedAt: iso(now - 500) }));
    return { repo, change, head, finishCheckpoint, finishRemote, finishReply, skillSync, hostConfiguration };
  }
  const call = (verb, args) => deliveryCommand(verb === "inspect" ? "status" : verb, request(args));
  return { root, repo, workspace, records, change, active, head, identity, request, call, pr, gate, save, bound, url, issue, now, hostConfiguration,
    opened, makeReview, verifyHandover, reviewedParent, acceptanceChild, lineage };
}

test("protected publication reserves the paid PR trigger after both event inventories pass", async (t) => {
  await t.test("foreign custody cannot authorize operator publication", async () => {
    await assert.rejects(protectedFinish({ integrationMode: "external-upstream" }), /external store/);
    await assert.rejects(protectedFinish({ integrationMode: "operator", submission: {} }), /explicit integration mode/);
    await assert.rejects(protectedFinish({ integrationMode: "external-upstream", openspecStore: "store",
      directEditCustody: {} }), /Mixed foreign/);
  });
  const f = fixture(t);
  const { repository, target } = f.identity;
  const sourceRef = "refs/heads/" + f.identity.branch;
  const scope = { chapter: "implementation", id: "aikido:7:deep-review", target,
    configurationSha256: "d".repeat(64), exposure: "source", costUsd: 4 };
  const triggerGrant = f.save("trigger-grant", verified("named-paid-grant", {
    schemaVersion: 1, kind: "protected-finish-trigger-grant", identity: f.identity, finishReference: "finish-1",
    startedAt: iso(f.now - 20_000), deadline: iso(f.now + 50_000),
    maxDeepReviewCredits: 1, maxZeroCostCiRetries: 0, deepReview: [scope], retry: null,
  }));
  const { chapter, ...entry } = scope;
  const trigger = { ...entry, kind: "app-trigger", event: "pull_request", repository, installation: "7", verified: true,
    providerProof: verified("provider-record", { observedAt: iso(f.now - 100), source: "provider-installation-and-billing",
      provider: "aikido", product: "deep-review", installation: "7", credits: 1, unit: "credits",
      scope: { ...scope, event: "pull_request", kind: "app-trigger", repository, candidate: f.head } }) };
  const inventory = (event, target, triggers) => ({
    pushGrant: verified("event-grant-" + event, { candidate: f.head, event, target: repository,
      targetRef: target, finishReference: "finish-1" }),
    observed: verified("event-inventory-" + event, { candidate: f.head, event, repository, target,
      triggers, complete: true, observedAt: iso(f.now - 100) }),
  });
  const implementation = f.bound("absent", { target, state: "ABSENT", head: f.head, url: null, complete: true, sourceRef,
    beforePublication: f.bound("target-read", { sourceRef, target, head: f.head, targetRevision: f.identity.targetRevision,
      complete: true, routeVerified: true, specsReconciled: true }),
    eventInventories: { push: inventory("push", sourceRef, []), pull_request: inventory("pull_request", target, [trigger]) },
  });
  const request = () => f.request({ prs: { implementation: null, closure: null }, remote: { implementation }, phase: { triggerGrant } });
  const readiness = { ...f.identity, ready: true, head: f.head };
  implementation.eventInventories.push.observed.complete = false;
  assert.equal((await protectedFinish(request(), readiness, f.now)).reason, "TRIGGER_INVENTORY_UNVERIFIED");
  implementation.eventInventories.push.observed.complete = true;
  const input = request();
  const preview = await protectedFinish(input, readiness, f.now);
  assert.equal(preview.reason, "FINISH_TRIGGER_RESERVATION_REQUIRED");
  const selected = { ...input, finishTriggerSelection: preview.finishTriggerSelection };
  const ready = await protectedFinish(selected, readiness, f.now, undefined, "reserve");
  assert.equal(ready.action, "publish-ready");
  assert.equal(ready.finishTriggerReservation.chapter, chapter);
  assert.equal(ready.finishTriggerReservation.triggers[0].credits, 1);
  assert.equal((await protectedFinish(selected, readiness, f.now, undefined, "reserve")).reason, "FINISH_TRIGGER_OUTCOME_PENDING");
});

test("protected finish reserves at most one scoped remediation under held spend", async (t) => {
  await t.test("PR-fix declarations and remediation holds bind schema, candidate and attempt", () => {
    const change = "delivery-fixture";
    const digest = "d".repeat(64);
    const identity = { change, candidate: "a".repeat(40) };
    const declaration = { schemaVersion: 2, change, plan: "b".repeat(40), planDigest: digest, sourceSha256: digest,
      pullRequest: 12, range: { head: identity.candidate }, findings: [{ id: "check" }], impacted: ["src/a"], postimages: { "src/a": digest } };
    assert.strictEqual(prFixDeclaration(declaration, 2), declaration);
    assert.throws(() => prFixDeclaration(declaration, 1), /Invalid PR-fix declaration/);
    assert.throws(() => prFixDeclaration({ ...declaration, extra: true }, 2), /Invalid PR-fix declaration/);
    const held = { mode: "auto-approved", change, phase: "finish", purpose: "candidate", target: identity.candidate,
      requestSha256: digest, exportSha256: digest, configurationSha256: digest, scopeSha256: digest,
      invocations: 1, reservedAt: "2026-12-12T12:00:00Z", attempt: "first" };
    const name = sha256(stableJson([change, "first"]) + "\n") + ".json";
    assert.equal(matchesRemediationHold(held, identity, digest, name), true);
    assert.equal(matchesRemediationHold({ ...held, attempt: "second" }, identity, digest, name), false);
    assert.equal(matchesRemediationHold({ ...held, target: declaration.plan }, identity, digest, name), false);
  });
  const f = fixture(t, [], undefined, "receipt-only", false, false, false, true, true);
  const pr = f.pr(1, f.head, "OPEN");
  pr.protectionReadback.checks.entries[0].state = "failed";
  const request = f.request({ remote: { implementation: pr }, grantChanges: {
    remediationBudget: { maxCycles: 1, maxUsdMicros: 5_000_000, maxMinutes: 10 } } });
  const finding = { ...f.bound("finding", { head: f.head, change: f.change, remoteSha256: request.finishRemote.sha256,
    pullRequest: pr.url, kind: "logic", classification: "genuine", disposition: "fix", safeguardWeakening: false,
    checkId: "ci@github", files: ["accepted.txt", "tests/regression.test.mjs"], regressionPaths: ["tests/regression.test.mjs"],
    regressionArgv: ["node", "--test", "tests/regression.test.mjs"] }) };
  const ledger = path.join(f.root, "review-ledger");
  mkdirSync(ledger, { mode: 0o700 });
  const held = { schemaVersion: 1, mode: "auto-approved", change: f.change, phase: "finish", purpose: "candidate",
    target: f.head, upperUsdMicros: 2_000_000, attempt: "held-attempt", invocations: 1,
    reservedAt: new Date(f.now - 1000).toISOString(), requestSha256: "a".repeat(64), exportSha256: "b".repeat(64),
    configurationSha256: f.hostConfiguration.sha256, scopeSha256: "d".repeat(64) };
  const holdBytes = stableJson(held) + "\n";
  const holdFile = path.join(ledger, sha256(stableJson([f.change, held.attempt]) + "\n") + ".json");
  writeFileSync(holdFile, holdBytes, { mode: 0o400 });
  const spend = f.bound("spend", { head: f.head, change: f.change, ledgerReference: ledger, holdFile,
    processesSettled: true, holdVerified: true, holdSha256: sha256(holdBytes), heldUsdMicros: 2_000_000,
    maxUsdMicros: 5_000_000, usedUsdMicros: 1_000_000, upperUsdMicros: 2_000_000, usedMinutes: 1, upperMinutes: 2 });
  const control = { action: "reserve", finding: f.save("finding", finding), spend: f.save("spend", spend) };
  const invalid = await protectedFinish({ ...request, remediation: { ...control,
    finding: f.save("false-positive", { ...finding, disposition: "false-positive" }) } }, undefined, f.now, f.verifyHandover);
  assert.equal(invalid.reason, "REMEDIATION_FINDING_UNVERIFIED");
  const settledFile = path.join(ledger, "settlement-" + path.basename(holdFile));
  writeFileSync(settledFile, "{}", { mode: 0o400 });
  await assert.rejects(protectedFinish({ ...request, remediation: control }, undefined, f.now, f.verifyHandover), /hold is untrusted, settled/);
  rmSync(settledFile);
  const lock = path.join(ledger, "lock");
  mkdirSync(lock);
  await assert.rejects(protectedFinish({ ...request, remediation: control }, undefined, f.now, f.verifyHandover), /ledger is busy/);
  rmSync(lock, { recursive: true, maxRetries: 6, retryDelay: 50 });
  const accepted = await protectedFinish({ ...request, remediation: control }, undefined, f.now, f.verifyHandover);
  assert.equal(accepted.action, "remediation-ready");
  await assert.rejects(protectedFinish({ ...request, remediation: control }, undefined, f.now, f.verifyHandover), /already consumed/);
});

test("protected finish reserves and settles one retry before requiring a fresh exact rerun", async (t) => {
  const f = fixture(t);
  const { repository, target } = f.identity;
  const pr = f.pr(1, f.head, "OPEN");
  const { checks } = pr.protectionReadback;
  const configurationSha256 = "c".repeat(64);
  const retry = { chapter: "implementation", id: "ci@github", target, configurationSha256, exposure: "repository-ci", costUsd: 0 };
  const triggerGrant = f.save("trigger-grant", verified("named-credit-grant", {
    schemaVersion: 1, kind: "protected-finish-trigger-grant", identity: f.identity, finishReference: "finish-1",
    startedAt: iso(f.now - 20_000), deadline: iso(f.now + 50_000),
    maxDeepReviewCredits: 0, maxZeroCostCiRetries: 1, deepReview: [], retry,
  }));
  const request = (phase = { triggerGrant }) => f.request({ remote: { implementation: pr }, phase });
  const checkEntry = checks.entries[0];
  Object.assign(checkEntry, { state: "failed", runId: "41", attempt: 1 });
  const { chapter, ...trigger } = retry;
  const normalized = { candidate: f.head, repository, target, event: "retry", observedAt: pr.observedAt };
  const scope = { ...trigger, ...normalized, kind: "repository-check" };
  delete scope.observedAt;
  const eventInventory = (event, triggers) => ({
    pushGrant: verified("event-grant-" + event, { event, candidate: f.head, target: repository, targetRef: target, finishReference: "finish-1" }),
    observed: verified("event-inventory-" + event, { ...normalized, event, complete: true, observedAt: pr.observedAt, triggers }),
  });
  pr.eventInventories = { retry: eventInventory("retry", [verified("ci-trigger", { ...scope, installation: "7",
    providerProof: verified("ci-installation", { observedAt: pr.observedAt, source: "provider-workflow-and-billing",
      provider: "github-actions", product: "repository-ci", installation: "7", scope: { ...scope, chapter } }),
  })]) };
  const detail = { observedAt: pr.observedAt, source: "github-actions", repository, head: f.head, id: retry.id,
    configurationSha256, workflow: "ci", executionSha256: "a".repeat(64) };
  pr.retryEvidence = {
    failure: verified("run-failure", { ...detail, event: "pull_request", pullRequest: pr.url, state: "failed", runId: "41",
      attempt: 1, classification: "runner-lost", testFailure: false }),
    push: verified("passing-push", { ...detail, event: "push", runId: "40", state: "passed", equivalent: true }),
  };
  const options = request();
  const preview = await deliveryCommand("finish", options);
  assert.equal(preview.reason, "FINISH_TRIGGER_RESERVATION_REQUIRED");
  const reserved = await deliveryCommand("reserve-finish-trigger", { ...options, finishTriggerSelection: preview.finishTriggerSelection });
  assert.equal(reserved.action, "retry-check-ready");
  assert.equal(reserved.finishTriggerReservation.triggers[0].runId, "41");
  assert.equal((await deliveryCommand("finish", request())).reason, "FINISH_TRIGGER_OUTCOME_PENDING");
  assert.equal((await deliveryCommand("finish", request({}))).reason, "FINISH_OBSERVATIONS_UNVERIFIED");
  const { sha256: reservationSha256, reference, operation, readbackSha256 } = reserved.finishTriggerReservation;
  const observedAt = iso(Date.now());
  const finishTriggerOutcome = f.save("outcome", verified("provider-retry-accepted", {
    kind: "finish-trigger-outcome", observedAt, state: "consumed", grantReference: reference, reservationSha256,
    scope: { chapter, operation, head: f.head, readbackSha256 },
  }));
  assert.equal((await deliveryCommand("settle-finish-trigger", { ...options, finishTriggerOutcome })).action, "finish-trigger-settled");
  assert.equal((await deliveryCommand("finish", request())).reason, "FINISH_TRIGGER_RETRY_READBACK_REQUIRED");
  const fresh = iso(Date.now());
  const freshRequest = () => f.request({ remote: { implementation: pr, observedAt: fresh }, phase: { triggerGrant } });
  pr.observedAt = fresh;
  for (const item of [checks, pr.protectionReadback.protection, pr.protectionReadback.protection.branchProtection,
    pr.protectionReadback.protection.rulesets, pr.protectionReadback.review]) item.observedAt = fresh;
  Object.assign(checkEntry, { state: "pending", attempt: 2 });
  assert.equal((await deliveryCommand("finish", freshRequest())).action, "watch");
  checkEntry.state = "failed";
  assert.equal((await deliveryCommand("finish", freshRequest())).reason, "REQUIRED_CHECK_FAILED");
  checkEntry.state = "passed";
  pr.eventInventories.merge = eventInventory("merge", []);
  pr.eventInventories.push = eventInventory("push", []);
  assert.equal((await deliveryCommand("finish", freshRequest())).action, "merge-ready");
});

test("protected finish checks adoption, exact current per-event inventory and standing cost before merge", async (t) => {
  const repository = "example/sample";
  const target = "main";
  const policy = { id: "app:42:main-check", repository, event: "push", target, kind: "repository-check",
    configurationSha256: "b".repeat(64), exposure: "existing public diff", costUsd: 0 };
  const f = fixture(t, [policy]);
  const pr = f.pr(1, f.head, "OPEN");
  const decision = () => f.call("finish", { remote: { implementation: pr } });
  assert.equal((await decision()).reason, "PUSH_AUTHORITY_PENDING");
  const inventory = (event, triggers) => ({
    pushGrant: verified("event-" + event, { target: repository, candidate: f.head, event,
      targetRef: target, finishReference: "finish-1" }),
    observed: verified("inventory-" + event, { complete: true, candidate: f.head, repository, event, target,
      observedAt: pr.observedAt, triggers }),
  });
  pr.eventInventories = { merge: inventory("merge", []),
    push: inventory("push", [{ ...policy, verified: true }]) };
  const result = await decision();
  assert.equal(result.action, "merge-ready", JSON.stringify(result));
  assert.deepEqual(result.triggerInventories[1].standing, [policy.id]);
  pr.eventInventories.push.observed.triggers[0].costUsd = 1;
  assert.equal((await decision()).reason, "PUSH_TRIGGER_AUTHORITY_PENDING");
  pr.eventInventories.push.observed.triggers[0].costUsd = 0;
  pr.eventInventories.push.observed.observedAt = iso(f.now - 61_000);
  assert.equal((await decision()).reason, "TRIGGER_INVENTORY_UNVERIFIED");
});

test("packaged finish status distinguishes optional suites and contextual continue preserves the exact head", async (t) => {
  const f = fixture(t);
  const implementation = f.pr(1, f.head, "OPEN");
  const remote = { implementation };
  const before = git(f.repo, "worktree", "list", "--porcelain");
  assert.equal((await f.call("finish", { remote })).action, "merge-ready");
  const status = await f.call("inspect", { remote });
  assert.equal(status.pullRequest.checks.length, 2);
  assert.deepEqual(status.pullRequest.optional, [{ id: "optional-app", state: "pending" }]);
  assert.match(status.footer, /checkpoint|Checkpoint/);
  assert.equal((await f.call("continue", { remote })).action, "merge-ready");
  assert.equal((await f.call("continue", { remote, reply: f.url + "8" })).reason, "FINISH_OBSERVATIONS_UNVERIFIED");
  assert.equal((await f.call("continue", { remote: { implementation: { ...implementation, head: "a".repeat(40) } } })).reason, "PR_HEAD_CHANGED");
  const checks = implementation.protectionReadback.checks;
  checks.entries[0].state = "pending";
  assert.equal((await f.call("finish", { remote })).action, "watch");
  assert.equal((await f.call("finish", { remote, grantChanges: { deadline: iso(f.now - 1) } })).reason, "PROTECTED_WAIT_EXPIRED");
  checks.entries[0].state = "failed";
  assert.equal((await f.call("continue", { remote })).reason, "REQUIRED_CHECK_FAILED");
  checks.entries[0].state = "passed";
  checks.entries[2].state = "stalled";
  assert.equal((await f.call("continue", { remote })).reason, "OPTIONAL_CHECK_DISPOSITION_PENDING");
  implementation.protectionReadback.optionalDisposition = verified("disposition", { pullRequest: implementation.url,
    head: f.head, observedAt: implementation.observedAt, decision: "proceed-without", ids: ["optional-app"] });
  assert.equal((await f.call("continue", { remote })).action, "merge-ready");
  implementation.protectionReadback.protection.rulesets.complete = false;
  assert.equal((await f.call("finish", { remote })).reason, "REQUIRED_PROTECTION_OR_CHECKS_UNVERIFIED");
  assert.equal(git(f.repo, "worktree", "list", "--porcelain"), before);
});

test("next CLI routes contextual resume, and a declared preview pauses for review or failed deployment", async (t) => {
  const f = fixture(t);
  const implementation = f.pr(1, f.head, "OPEN");
  const grantChanges = { uiDeclaration: { localTryOut: false, interactions: [], deployPreview: true } };
  const artifact = { root: path.join(f.root, "artifact"), sha256: sha256("synthetic build") };
  mkdirSync(artifact.root);
  const card = { kind: "deploy-preview", candidate: f.head, target: "synthetic release preview", scope: "review packaged artifact",
    data: ["built-artifact"], expectedCost: { amount: 0, unit: "credits" }, runs: 1, artifact, trigger: null, retryOf: null };
  const grant = { reference: "external-preview", kind: "external-single-run", localOnly: false, verified: true, schemaVersion: 1,
    card, reservation: path.join(f.records, sha256("external-preview") + ".json") };
  const preview = verified("preview-run", { candidate: f.head, authorityReference: "external-preview", separateGrant: true,
    artifactOnly: true, url: "https://preview.example.invalid/build", deployment: "passed" });
  assert.equal((await f.call("finish", { remote: { implementation, preview }, grantChanges })).reason, "PREVIEW_AUTHORITY_PENDING");
  preview.reservation = await deliveryCommand("reserve-external", { card, grant, history: [], observed: {
    artifact: { ...artifact, candidate: f.head, isolated: true, approvedDataOnly: true, accountActions: false, cleanupReady: true },
  } });
  const pending = await f.call("finish", { remote: { implementation, preview }, grantChanges });
  assert.equal(pending.reason, "PREVIEW_REVIEW_PENDING");
  assert.match(pending.status.footer, /https:\/\/preview\.example\.invalid\/build/);
  const reviewed = { ...preview, reviewed: true, reviewedUrl: preview.url, reviewReference: "human-preview-review" };
  const input = f.save("route", f.request({ remote: { implementation, preview: reviewed }, grantChanges }));
  const { stdout } = await run(process.execPath, [next, "continue", "--input", input.file], { encoding: "utf8" });
  assert.equal(JSON.parse(stdout).action, "merge-ready");
  assert.equal((await f.call("finish", { remote: { implementation, preview: { ...reviewed, deployment: "failed" } }, grantChanges })).reason, "PREVIEW_FAILED");
});

test("finish advances verified closure in order through issue closeout", (t) => closureFixture(t));

test("adopted finish requires a fresh current harness for an OPEN closure PR", (t) => closureFixture(t, true));
test("prospective protected finish accepts a verified record-only closure without another review", (t) => closureFixture(t, false, true));
test("record-only closure still requires the pinned exact-head harness", (t) => closureFixture(t, true, true));

function setupClosureFixture(t, adopted = false, deterministic = false) {
  const adapterDir = realpathSync(mkdtempSync(path.join(os.tmpdir(), "finish-adapter-")));
  t.after(() => rmSync(adapterDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const windows = process.platform === "win32";
  const executable = path.join(adapterDir, windows ? "adapter.exe" : "adapter");
  const adapter = windows ? readFileSync(path.join(process.env.SystemRoot, "System32", "whoami.exe")) : "#!/bin/sh\nexit 1\n";
  writeFileSync(executable, adapter, { mode: 0o700 });
  const binding = { id: "fixture", kind: "cli", executable, executableSha256: sha256(adapter), args: [],
    timeoutMs: 1000, maxAgeMs: 60000, exposure: "local-only" };
  const f = deterministic ? fixture(t, [], adopted ? binding : undefined, undefined, false, false, false, true, false, true) : adopted ? fixture(t, [], binding) : fixture(t);
  const { repo, head, change, workspace, url } = f;
  const closureWorkspace = path.join(f.root, "closure");
  const detached = path.join(f.root, "old-verification");
  const ambiguous = path.join(f.root, "unassigned-detached");
  const unrelated = path.join(f.root, "unrelated");
  git(repo, "merge", "--ff-only", head);
  git(repo, "worktree", "add", "-b", "closure/sample", closureWorkspace, head);
  git(repo, "worktree", "add", "--detach", detached, head);
  git(repo, "worktree", "add", "--detach", ambiguous, head);
  git(repo, "worktree", "add", "-b", "other-work", unrelated, head);
  const archive = "openspec/changes/archive/2026-11-25-sample";
  mkdirSync(path.join(closureWorkspace, "openspec/changes/archive"));
  git(closureWorkspace, "mv", f.active, archive);
  const gates = [{ command: "npm test", commit: head, exitCode: 0, evidence: "synthetic gate" }];
  const receiptRecord = { schemaVersion: 1, change, issueUrl: f.issue, ...(deterministic ? { mode: f.identity.mode } : {}), head, plan: f.identity.plan,
    planDigest: f.identity.planDigest, base: f.identity.policyRevision, integrated: head, verified: head,
    integrationReference: url + "1", gates,
    review: { schemaVersion: 1, change, issueUrl: f.issue, head, planDigest: f.identity.planDigest,
      verdict: "pass", findings: [], reviewer: "fixture", reference: "review-1", gates } };
  const receipt = JSON.stringify(receiptRecord);
  mkdirSync(path.join(closureWorkspace, archive, "evidence"));
  writeFileSync(path.join(closureWorkspace, archive, "evidence/receipt.json"), receipt);
  git(closureWorkspace, "add", ".");
  git(closureWorkspace, "commit", "-m", "archive");
  const closureHead = git(closureWorkspace, "rev-parse", "HEAD");
  const receiptSha256 = sha256(receipt);
  const acceptance = { archive, closureMerge: closureHead, receiptSha256 };
  const implementation = f.pr(1, head, "MERGED", head);
  const closureAbsent = f.bound("closure-absent", { state: "ABSENT", complete: true, url: null, target: "main" });
  const integrated = f.bound("integrated", { head, mergeCommit: head, gate: f.gate(head, "integrated-gates").ref });
  const closureCandidate = f.bound("closure-candidate", { head: closureHead, archive, integrated: head,
    receiptSha256, receipt: f.save("closure-receipt", receiptRecord), receiptPath: archive + "/evidence/receipt.json" });
  const call = async (remote, args, verb = "finish") => {
    // This fixture replays a single observation window across several decisions.
    const clock = t.mock.method(Date, "now", () => f.now);
    try { return await f.call(verb, { remote: { implementation, ...remote }, ...args }); }
    finally { clock.mock.restore(); }
  };
  return { f, binding, closureWorkspace, detached, ambiguous, unrelated, closureHead, acceptance, closureAbsent,
    integrated, closureCandidate, call };
}

function reviewedClosure(f, closureHead, closureCandidate) {
  return f.bound("closure-review", { kind: "independent-closure-review", head: closureHead,
    gateSha256: closureCandidate.gate.sha256, session: "closure-reviewer", verdict: "pass", factual: true, findings: [] });
}

function mergeClosure(f, closureHead, acceptance) {
  const closure = f.pr(2, closureHead, "MERGED", closureHead);
  git(f.repo, "merge", "--ff-only", closureHead);
  return {
    closure,
    issue: f.bound("issue", { url: f.issue, state: "OPEN", acceptance }),
    pinned: { prs: { implementation: f.url + "1", closure: f.url + "2" }, closureHead },
  };
}

async function closureFixture(t, adopted = false, deterministic = false) {
  const { f, binding, closureHead, acceptance, closureAbsent, integrated, closureCandidate, call } =
    setupClosureFixture(t, adopted, deterministic);
  const { head, url } = f;
  assert.equal((await call({})).action, "verify-integrated");
  assert.equal((await call({ integrated, closure: closureAbsent })).action, "prepare-closure");
  assert.equal((await call({ integrated, closureCandidate })).action, "verify-closure");
  closureCandidate.gate = f.gate(closureHead, "failed-closure-gates", 1).ref;
  assert.equal((await call({ integrated, closureCandidate })).reason, "CLOSURE_GATE_FAILED");
  closureCandidate.gate = f.gate(closureHead, "closure-gates").ref;
  if (deterministic) {
    closureCandidate.recordOnlyProof = { schemaVersion: 2 };
    if (adopted) {
      const closure = f.pr(2, closureHead, "OPEN", null);
      const pinned = { prs: { implementation: url + "1", closure: url + "2" }, closureHead };
      const check = () => call({ integrated, closureCandidate, closure }, pinned);
      assert.match((await check()).detail, /Missing independent host-retained harness seal/);
      const seal = (candidate, observedAt) => {
        const result = { schemaVersion: 1, harnessId: binding.id, candidate, verdict: "pass", findings: [], observedAt };
        const ref = f.save("record-only-harness", { schemaVersion: 2, harnessId: binding.id, candidate,
          configurationSha256: f.hostConfiguration.sha256, executableSha256: binding.executableSha256,
          resultSha256: sha256(JSON.stringify(result)), result });
        chmodSync(ref.file, 0o400); closureCandidate.harness = ref;
      };
      seal(head, iso(f.now - 500));
      assert.match((await check()).detail, /candidate SHA mismatch/);
      seal(closureHead, iso(f.now - 61000));
      assert.match((await check()).detail, /timestamp/);
      seal(closureHead, iso(f.now - 500));
      assert.doesNotMatch((await check()).detail ?? "", /harness|host/i);
      return;
    }
    const result = await call({ integrated, closureCandidate });
    assert.equal(result.action, 'pause', JSON.stringify(result));
    assert.equal(result.reason, 'REMOTE_INVENTORY_UNVERIFIED', JSON.stringify(result));
    return;
  }
  assert.equal((await call({ integrated, closureCandidate })).action, "review-closure");
  const closureReview = reviewedClosure(f, closureHead, closureCandidate);
  if (adopted) {
    const closure = f.pr(2, closureHead, "OPEN", null);
    closure.eventInventories = Object.fromEntries(["merge", "push"].map((event) => [event, {
      pushGrant: verified("event-" + event, { target: f.identity.repository, candidate: closureHead, event,
        targetRef: "main", finishReference: "finish-1" }),
      observed: verified("inventory-" + event, { candidate: closureHead, repository: f.identity.repository,
        event, target: "main", observedAt: closure.observedAt, complete: true, triggers: [] }),
    }]));
    const pinned = { prs: { implementation: url + "1", closure: url + "2" }, closureHead };
    const check = () => call({ integrated, closureCandidate, closureReview, closure }, pinned);
    assert.match((await check()).detail, /Missing independent host-retained harness seal/);
    const harnessFor = (candidate, observedAt) => {
      const result = { schemaVersion: 1, harnessId: binding.id, candidate, verdict: "pass", findings: [], observedAt };
      const ref = f.save("harness", { schemaVersion: 2, harnessId: binding.id, candidate,
        configurationSha256: f.hostConfiguration.sha256, executableSha256: binding.executableSha256,
        resultSha256: sha256(JSON.stringify(result)), result });
      chmodSync(ref.file, 0o400);
      closureCandidate.harness = ref;
      closureReview.harnessSha256 = ref.sha256;
    };
    harnessFor(head, iso(f.now - 500));
    assert.match((await check()).detail, /candidate SHA mismatch/);
    harnessFor(closureHead, iso(f.now - 61000));
    assert.match((await check()).detail, /timestamp/);
    harnessFor(closureHead, iso(f.now - 500));
    const accepted = await check();
    assert.equal(accepted.action, "merge-ready", JSON.stringify(accepted));
    return;
  }
  const unpublished = { ...closureAbsent, head: closureHead };
  assert.equal((await call({ integrated, closureCandidate, closureReview, closure: unpublished })).reason, "PUBLICATION_TARGET_UNVERIFIED");
  unpublished.beforePublication = f.bound("target", { head: closureHead, target: "main", targetRevision: head,
    complete: true, routeVerified: true, specsReconciled: true });
  assert.equal((await call({ integrated, closureCandidate, closureReview, closure: unpublished })).reason, "PUSH_AUTHORITY_PENDING");
  unpublished.triggers = { pushGrant: verified("push", { candidate: closureHead, target: f.identity.repository, finishReference: "finish-1" }),
    observed: verified("inventory", { candidate: closureHead, triggers: [] }) };
  assert.equal((await call({ integrated, closureCandidate, closureReview, closure: unpublished })).action, "publish-ready");
  const { closure, issue, pinned } = mergeClosure(f, closureHead, acceptance);
  const remote = { integrated, closureCandidate, closureReview, closure, issue };
  assert.equal((await call({ ...remote, closureReview: { ...closureReview, session: "implementation-reviewer" } }, pinned)).action, "review-closure");
  assert.equal((await call({ ...remote, issue: { ...issue, acceptance: { ...acceptance, closureMerge: head } } }, pinned)).reason, "ISSUE_ACCEPTANCE_READBACK_PENDING");
  assert.equal((await call(remote, pinned)).action, "close-issue");
}

test("finish reconciles partial multi-worktree retirement and assesses post-release sync", async (t) => {
  const { f, closureWorkspace, detached, ambiguous, unrelated, closureHead, acceptance, integrated, closureCandidate, call } =
    setupClosureFixture(t);
  const { repo, workspace, change, head } = f;
  closureCandidate.gate = f.gate(closureHead, "closure-gates").ref;
  const closureReview = reviewedClosure(f, closureHead, closureCandidate);
  const { closure, issue, pinned } = mergeClosure(f, closureHead, acceptance);
  issue.state = "CLOSED";
  const remote = { integrated, closureCandidate, closureReview, closure, issue };
  const commonDirectory = realpathSync(git(repo, "rev-parse", "--path-format=absolute", "--git-common-dir"));
  const proof = (workspace, role, ref, head) => verified("creation:" + role,
    { change, repository: f.identity.repository, commonDirectory, workspace, role, ref, head });
  remote.worktrees = f.bound("worktrees", { complete: true,
    entries: [proof(workspace, "implementation", "refs/heads/change/sample", head),
      proof(closureWorkspace, "closure", "refs/heads/closure/sample", closureHead),
      proof(detached, "verification", null, head)],
    writers: verified("idle", { idle: [workspace, closureWorkspace, detached] }) });
  writeFileSync(path.join(detached, "retain.ignored"), "keep me");
  git(repo, "worktree", "lock", closureWorkspace);
  const first = await call(remote, pinned);
  assert.equal(first.action, "retire-worktrees", JSON.stringify(first));
  assert.equal(first.archiveAccepted, true);
  const state = (decision, workspace) => decision.worktrees.find((entry) => entry.workspace === workspace).state;
  assert.equal(state(first, workspace), "eligible");
  assert.equal(state(first, detached), "blocked");
  assert.equal(state(first, closureWorkspace), "blocked");
  assert.equal(state(first, unrelated), "retained");
  assert.equal(state(first, ambiguous), "blocked");
  const eligible = first.worktrees.find((entry) => entry.workspace === workspace);
  assert.deepEqual(eligible.argv, ["git", "-C", repo, "worktree", "remove", "--", workspace]);
  git(repo, "worktree", "remove", "--", workspace);
  const partial = await call(remote, pinned);
  assert.equal(partial.reason, "WORKTREE_CLEANUP_BLOCKED");
  assert.equal(partial.archiveAccepted, true);
  assert.equal(state(partial, workspace), "removed");
  assert.equal(state(partial, ambiguous), "blocked");
  git(repo, "worktree", "remove", "--", ambiguous);
  assert.equal(git(repo, "rev-parse", "refs/heads/change/sample"), head);
  const kept = await call(remote, { ...pinned, grantChanges: { keepWorktree: true } });
  assert.equal(kept.action, "closed");
  assert.equal(state(kept, closureWorkspace), "retained");
  assert.equal(state(kept, detached), "retained");
  git(repo, "worktree", "unlock", closureWorkspace);
  rmSync(path.join(detached, "retain.ignored"));
  const pending = await call(remote, pinned);
  assert.equal(state(pending, closureWorkspace), "eligible");
  assert.equal(state(pending, detached), "eligible");
  git(repo, "worktree", "remove", "--", closureWorkspace);
  git(repo, "worktree", "remove", "--", detached);
  const complete = await call(remote, pinned);
  assert.equal(complete.action, "closed");
  assert.equal(state(complete, closureWorkspace), "removed");
  assert.equal(state(complete, detached), "removed");
  assert.equal(state(complete, unrelated), "retained");
  const source = { revision: closureHead, route: "reviewed-native-copy" };
  const packages = [{ name: "openspec-delivery", sha256: sha256("complete package"), version: "1.6.0", metadataVersion: null }];
  remote.release = verified("accepted-release", { identity: f.identity, acceptance, source, packages,
    state: "deployment-inapplicable", reviewed: true, nativeUpdatePackages: packages });
  assert.equal((await call(remote, pinned)).sync.action, "select-sync");
  const selected = await call(remote, { ...pinned,
    skillSync: { client: "codex", profile: path.join(f.root, "fixture-codex-home"), source, packages } }, "sync-skills");
  assert.equal(selected.action, "sync-assessment");
  assert.equal(selected.sync.action, "offer-sync");
  assert.equal(selected.profileWrites, false);
});

test("protected finish replays a prospective reduced checkbox child against its reviewed parent", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", true, false, true);
  const implementation = f.pr(1, f.head, "MERGED", f.head);
  const integrated = f.bound("integrated", { head: f.head, mergeCommit: f.head, gate: f.gate(f.head, "integrated-gates").ref });
  const closure = f.bound("closure-absent", { state: "ABSENT", complete: true, url: null, target: "main" });
  const ready = await protectedFinish(f.request({ remote: { implementation, integrated, closure } }), undefined, f.now, f.verifyHandover);
  assert.equal(ready.action, "prepare-closure");
  assert.equal(ready.reviewProof.reviewedHead, f.reviewedParent);
});

test("resumed checkbox-child finish rejects a mismatched reviewed parent gate inventory", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", true, false, true);
  const implementation = f.pr(1, f.head, "OPEN");
  const input = f.request({ remote: { implementation } });
  const checkpoint = JSON.parse(readFileSync(input.finishCheckpoint.file));
  const anchor = JSON.parse(readFileSync(checkpoint.anchor.file));
  const wrong = f.gate(f.reviewedParent, "wrong-parent-gate", 0, [["npm", "run", "build"]]);
  anchor.taskCompletion.reviewedGate = wrong.ref;
  anchor.taskCompletion.reviewedGateReference = wrong.wrapperSha256;
  checkpoint.anchor = f.save("wrong-anchor", anchor);
  input.finishCheckpoint = f.save("wrong-checkpoint", checkpoint);
  await assert.rejects(protectedFinish(input, undefined, f.now, f.verifyHandover), /gate|command/i);
});

test("protected finish preserves exact-head review proof through committed archive replay", (t) => reviewProofArchiveFixture(t, false));
test("protected finish preserves task-child review proof through committed archive replay", (t) => reviewProofArchiveFixture(t, true));

async function reviewProofArchiveFixture(t, taskChild) {
  const f = fixture(t, [], undefined, "receipt-only", taskChild);
  const { repo, workspace, head, opened, change, identity, url } = f;
  const reviewedHead = opened.proof.reviewedHead;
  const implementation = f.pr(1, head, "MERGED", head);
  const integrated = f.bound("integrated", { head, mergeCommit: head, gate: f.gate(head, "integrated-gates").ref });
  const closureAbsent = f.bound("closure-absent", { state: "ABSENT", complete: true, url: null, target: "main" });
  let args = { remote: { implementation, integrated, closure: closureAbsent } };
  const call = () => protectedFinish(f.request(args), undefined, f.now, f.verifyHandover);
  const ready = await call();
  assert.equal(ready.action, "prepare-closure");
  assert.deepEqual(ready.reviewProof, opened.proof);
  assert.equal(ready.reviewProof.reviewedHead, taskChild ? f.reviewedParent : head);
  assert.equal(ready.reviewProof.coverage, "receipt-only");
  assert.equal(ready.reviewProof.zeroWaiver, true);
  await assert.rejects(protectedFinish(f.request(args), undefined, f.now, async (handover) => {
    const replay = await f.verifyHandover(handover);
    return { ...replay, proofComplete: false, reviewCoverage: null };
  }), /proof|zero-waiver/i);

  git(repo, "merge", "--ff-only", head);
  const archiveWorkspace = path.join(f.root, "archive");
  git(repo, "worktree", "add", "-b", "closure/sample", archiveWorkspace, head);
  const archive = "openspec/changes/archive/2026-11-25-sample";
  mkdirSync(path.join(archiveWorkspace, "openspec/changes/archive"));
  git(archiveWorkspace, "mv", f.active, archive);
  const gates = (commit) => [{ command: "npm test", commit, exitCode: 0, evidence: "synthetic gate" }];
  const receipt = { schemaVersion: 1, change, issueUrl: f.issue, head, plan: identity.plan, planDigest: identity.planDigest,
    base: identity.policyRevision, integrated: head, verified: head, integrationReference: url + "1",
    reviewProof: ready.reviewProof, ...(taskChild ? { taskCompletion: { reviewedParent: reviewedHead, acceptanceChild: head, taskIds: ["1.1"] } } : {}),
    gates: gates(head), review: { schemaVersion: 1, change, issueUrl: f.issue, head: reviewedHead, planDigest: identity.planDigest,
      verdict: "pass", findings: [], reviewer: opened.session, reference: opened.reference, gates: gates(reviewedHead) } };
  const receiptPath = archive + "/evidence/receipt.json";
  mkdirSync(path.join(archiveWorkspace, archive, "evidence"));
  const makeClosure = (record) => {
    writeFileSync(path.join(archiveWorkspace, receiptPath), JSON.stringify(record));
    git(archiveWorkspace, "add", ".");
    git(archiveWorkspace, "commit", "-m", "archive");
    const closureHead = git(archiveWorkspace, "rev-parse", "HEAD");
    const gate = f.gate(closureHead, "closure-gate");
    const retained = f.save("receipt", record);
    const closureCandidate = f.bound("closure-candidate", { head: closureHead, archive, integrated: head,
      receiptSha256: retained.sha256, receiptPath, receipt: retained, gate: gate.ref });
    return { closureHead, gate, closureCandidate };
  };
  const forged = makeClosure({ ...receipt, reviewProof: { ...ready.reviewProof, proofLevel: "whole-file-read" } });
  args = { remote: { implementation, integrated, closureCandidate: forged.closureCandidate } };
  await assert.rejects(call(), /Receipt review proof differs/);
  git(archiveWorkspace, "reset", "--hard", head);
  mkdirSync(path.join(archiveWorkspace, "openspec/changes/archive"), { recursive: true });
  git(archiveWorkspace, "mv", f.active, archive);
  mkdirSync(path.join(archiveWorkspace, archive, "evidence"));
  const { closureHead, gate, closureCandidate } = makeClosure(receipt);
  const closure = f.pr(2, closureHead, "MERGED", closureHead);
  const closed = f.makeReview(closureHead, head, gate.wrapperSha256, "closure", "finish-1");
  const closureReview = f.bound(closed.reference, { kind: "independent-closure-review", head: closureHead,
    gateSha256: gate.ref.sha256, session: closed.session, verdict: "pass", factual: true, findings: [],
    reviewProof: closed.proof, handover: closed.handover });
  const pinned = { prs: { implementation: url + "1", closure: url + "2" }, closureHead };
  args = { ...pinned, remote: { implementation, integrated, closureCandidate, closure, closureReview } };
  await assert.rejects(protectedFinish(f.request({ ...args, remote: { ...args.remote,
    closureReview: { ...closureReview, reviewProof: { ...closed.proof, statusSha256: "f".repeat(64) } } } }),
    undefined, f.now, f.verifyHandover), /review lacks matching proof/);
  const closeout = await call();
  assert.equal(closeout.archiveAccepted, true);
  assert.deepEqual(closeout.closureReviewProof, closed.proof);
  const { finishCheckpoint, finishRemote } = f.request(args);
  const replay = await verifyArchive({ repo, change, verified: head, head: closureHead, archive, receiptSha256: closureCandidate.receiptSha256,
    receiptFile: closureCandidate.receipt.file, committedReceiptPath: receiptPath, issue: f.issue, policyTarget: identity.policyRevision,
    integrationReference: url + "1", finishCheckpoint, finishRemote, verifyHandover: f.verifyHandover });
  assert.deepEqual(replay.reviewProof, opened.proof);
  assert.deepEqual(replay.closureReviewProof, closed.proof);
  assert.equal(replay.taskCompletion?.reviewedParent, taskChild ? reviewedHead : undefined);
}

test("post-release sync is advisory and strictly matches profile, installer scope, provenance and fresh session", async (t) => {
  await t.test("sync offers require matching published packages and a scanner-managed Hermes source", () => {
    const change = "delivery-fixture";
    const source = { revision: "a".repeat(40), route: "scanner-managed" };
    const packages = [{ name: "delivery", version: "1.0.0", sha256: "b".repeat(64), metadataVersion: null }];
    const identity = { change }, acceptance = { reference: "accepted" };
    const release = { verified: true, reference: "release", identity, acceptance, state: "published", source, packages };
    const proposal = { client: "hermes", profile: "primary", source, packages };
    const offer = (patch) => skillSyncOffer({ proposal: { ...proposal, ...patch }, release, identity, acceptance });
    assert.deepEqual(offer().selection, proposal);
    assert.equal(offer().offer.execution, "operator-controlled-outside-project-session");
    assert.equal(offer({ packages: [...packages, ...packages] }).reason, "SYNC_PROVENANCE_UNVERIFIED");
    assert.equal(offer({ profile: "../other" }).reason, "SYNC_PROVENANCE_UNVERIFIED");
  });
  const f = fixture(t);
  const identity = f.identity;
  const acceptance = { archive: "opaque archive", closureMerge: f.head, receiptSha256: "a".repeat(64) };
  const packages = [{ name: "openspec-delivery", version: "1.6.0", metadataVersion: null, sha256: "b".repeat(64) }];
  const source = { revision: f.head, route: "reviewed-native-copy" };
  const release = verified("release", { identity, acceptance, source, packages, state: "deployment-inapplicable",
    reviewed: true, nativeUpdatePackages: packages });
  const scratchProfile = path.join(f.root, "selected-codex-home");
  const selection = { client: "codex", profile: scratchProfile, source, packages };
  mkdirSync(scratchProfile);
  const scratchSkill = path.join(scratchProfile, "SKILL.md");
  writeFileSync(scratchSkill, "prior complete fixture package");
  const assess = (proposal, publication = release) =>
    skillSyncDecision({ proposal, release: publication, identity, acceptance, records: f.records, finishReference: "finish-1" });
  assert.equal(assess(undefined).action, "select-sync");
  assert.equal(assess(selection).action, "offer-sync");
  assert.equal(assess(selection, { ...release, nativeUpdatePackages: [] }).reason, "NATIVE_INSTALLER_SCOPE_MISMATCH");
  const authority = f.save("sync-authority", verified("sync-grant", { identity, acceptance, selection, kind: "post-release-skill-sync" }));
  assert.equal(assess({ ...selection, profile: path.join(f.root, "another-home"), authority }).reason, "SEPARATE_SYNC_AUTHORITY_PENDING");
  const ready = assess({ ...selection, authority });
  assert.equal(ready.action, "operator-sync-ready");
  assert.equal(ready.profileWrites, false);
  assert.deepEqual(ready.command, ["npm", "run", "install:local", "--", "--update", "--client", "codex", "--user-home", scratchProfile]);
  const result = verified("readback", { selection, authorityReference: "sync-grant", backupOutsideDiscovery: true,
    collisionFree: true, provenance: "reviewed-native-copy", installedPackages: packages, freshSession: true });
  assert.equal(assess({ ...selection, authority, observation: f.save("readback", result) }).action, "sync-verified");
  assert.equal(assess({ ...selection, authority, observation: f.save("wrong-home", { ...result, freshSession: false }) }).reason, "SYNC_VERIFICATION_BLOCKED");
  for (const invalid of [{ sha256: "c".repeat(64) }, { version: "1.5.0" }, { metadataVersion: "inapplicable" }]) {
    const wrong = { ...result, installedPackages: [{ ...packages[0], ...invalid }] };
    assert.equal(assess({ ...selection, authority, observation: f.save("package-drift", wrong) }).reason, "SYNC_VERIFICATION_BLOCKED");
  }
  const hermes = { ...selection, client: "hermes", profile: "selected-hermes", source: { ...source, route: "scanner-managed" } };
  const hub = { ...release, source: hermes.source, state: "published" };
  const hubAuthority = f.save("hub-authority", verified("hub-grant", { identity, acceptance, selection: hermes, kind: "post-release-skill-sync" }));
  const scan = { ...result, selection: hermes, authorityReference: "hub-grant", scanner: "blocked" };
  assert.equal(assess({ ...hermes, authority: hubAuthority, observation: f.save("blocked-scan", scan) }, hub).reason, "SYNC_VERIFICATION_BLOCKED");
  assert.equal(readFileSync(scratchSkill, "utf8"), "prior complete fixture package");
});

function setupTargetedFinish(t) {
  const f = fixture(t, [], undefined, "receipt-only", true, true);
  const { ref, bundle, delta, impacted, gateAuthority, parentGate, acceptanceGate, implementationGate } = f.lineage;
  const { plan, planDigest, policyRevision, targetRevision, mode } = f.identity;
  const review = ({ session, reference, proof }) => ({ session, reference, reviewProof: proof });
  const expectedLineage = { schemaVersion: 2, bundleSha256: ref.sha256, reviewedAncestor: f.reviewedParent,
    head: f.head, pullRequest: f.url + "1", policyTarget: policyRevision, acceptanceChild: f.acceptanceChild,
    taskIds: ["1.1"], acceptanceGate: acceptanceGate.wrapperSha256, revisions: [f.acceptanceChild, f.head], impacted,
    declarationSha256: bundle.declaration.sha256, ancestorReview: review(f.opened), deltaReview: review(delta),
    ancestorGate: parentGate.wrapperSha256, finalGate: implementationGate.wrapperSha256 };
  const input = { repo: f.workspace, change: f.change, head: f.head, base: policyRevision, plan, mode,
    target: targetRevision, "expect-plan": planDigest };
  const result = { action: "accept-result", head: f.reviewedParent, independentZeroWaiver: true,
    gateReference: parentGate.wrapperSha256, acceptedTaskIds: ["1.1"], approvedTaskGates: gateAuthority.gates };
  const options = { reviewReference: f.opened.reference, hostConfigurationSha256: f.hostConfiguration.sha256 };
  const check = (lineage, overrides) => finishPrFixReadiness(input, { ...result, ...overrides }, lineage, f.verifyHandover, options);
  const remote = { implementation: f.pr("1", f.head, "MERGED", f.head),
    integrated: f.bound("integrated", { head: f.head, mergeCommit: f.head, gate: f.gate(f.head, "verified-integrated").ref }),
    closure: f.bound("absent", { state: "ABSENT", complete: true, target: "main", url: null }) };
  const finish = f.request({ remote });
  return { f, input, check, remote, finish, expectedLineage };
}

test("protected finish and receipt provenance verify the checkbox child before a targeted PR fix", async (t) => {
  const { f, input, check, remote, finish, expectedLineage } = setupTargetedFinish(t);
  const { bundle, ref, sourceRef } = f.lineage;
  const readiness = await check(ref);
  assert.equal(readiness.ready, true, JSON.stringify(readiness));
  assert.deepEqual(readiness.prFixLineage, expectedLineage);
  assert.deepEqual(readiness.prFixLineage.revisions, [f.acceptanceChild, f.head]);
  assert.equal(readiness.prFixLineage.acceptanceGate, f.lineage.acceptanceGate.wrapperSha256);
  assert.equal(readiness.prFixLineage.finalGate, f.lineage.implementationGate.wrapperSha256);
  assert.equal((await check(ref, { acceptedTaskIds: ["1.2"] })).predicate, "FULL_EXACT_HEAD_REVIEW_REQUIRED");
  const swapped = f.save("swapped-gate", { ...bundle, acceptanceGate: bundle.finalGate });
  assert.match((await check(swapped)).issue, /gate|identity/i);
  const wrongSource = f.save("wrong-source", { ...bundle, source: sourceRef(f.reviewedParent) });
  assert.match((await check(wrongSource)).issue, /original check evidence/);

  const protectedResult = await protectedFinish(finish, null, f.now, f.verifyHandover);
  assert.equal(protectedResult.action, "prepare-closure", JSON.stringify(protectedResult));
  assert.deepEqual(protectedResult.prFixLineage, readiness.prFixLineage);
  const replay = await replayFinishReviewProvenance({ ...input, repo: f.repo }, { ...finish,
    prFixLineage: ref, verifyHandover: f.verifyHandover, issue: f.issue, pullRequest: f.url + "1",
    integrated: f.head, verified: f.head, archiveHead: f.head });
  assert.deepEqual(replay.prFix.proof, readiness.prFixLineage);
  assert.equal(replay.reviewProof.reviewedHead, f.reviewedParent);

  const changedTasks = path.join(f.workspace, f.active, "tasks.md");
  writeFileSync(changedTasks, readFileSync(changedTasks, "utf8").replace("[x]", "[X]"));
  git(f.workspace, "commit", "-am", "Change an accepted task postimage");
  const substituted = git(f.workspace, "rev-parse", "HEAD");
  const altered = f.request({ remote: { ...remote, implementation: f.pr("1", f.head, "MERGED", substituted),
    integrated: f.bound("substituted", { head: substituted, mergeCommit: substituted, gate: f.gate(substituted, "substituted-integrated").ref }) } });
  await assert.rejects(protectedFinish(altered, null, f.now, f.verifyHandover), /changed a reviewed PR-fix postimage/);
});

test("committed archive replays the checkbox child and targeted PR-fix lineage", async (t) => {
  await t.test("guard options retain preflight identity and require paired receipt seals", () => {
    const change = "delivery-fixture";
    assert.strictEqual(preflight.parseGuardArguments, parseGuardArguments);
    assert.strictEqual(preflight.guardReceiptOptions, guardReceiptOptions);
    const seal = "a".repeat(64);
    const args = ["receipt", "--repo", "repo", "--change", change, "--receipt", "receipt.json", "--issue", "863",
      "--finish-checkpoint", "checkpoint.json", "--finish-checkpoint-sha256", seal, "--max-closure-commits=3"];
    const { command, options } = parseGuardArguments(args);
    assert.equal(command, "receipt");
    assert.equal(options.change, change);
    assert.throws(() => parseGuardArguments([...args, "--issue=864"]), /Duplicate option --issue/);
    const receipt = guardReceiptOptions(options, 10);
    assert.equal(receipt.limit, 3);
    assert.deepEqual(receipt.finishCheckpoint, { file: "checkpoint.json", sha256: seal });
    assert.throws(() => guardReceiptOptions(options, 2), /integer from 1 to 2/);
    assert.throws(() => guardReceiptOptions({ "finish-checkpoint": "unsealed" }, 10), /Supply both/);
  });
  const { f, finish, expectedLineage } = setupTargetedFinish(t);
  const { ref } = f.lineage;
  const { plan, planDigest, policyRevision } = f.identity;
  const archive = "openspec/changes/archive/2026-11-25-sample";
  const receiptPath = archive + "/evidence/receipt.json";
  const archived = path.join(f.root, "targeted-archive");
  git(f.repo, "worktree", "add", "-b", "closure/targeted", archived, f.head);
  mkdirSync(path.join(archived, "openspec/changes/archive"));
  git(archived, "mv", f.active, archive);
  const gateRows = (commit) => [{ argv: ["npm", "test"], command: "npm test", commit, exitCode: 0, evidence: "synthetic gate" }];
  const receipt = f.save("targeted-receipt", { schemaVersion: 1, change: f.change, issueUrl: f.issue, head: f.head,
    plan, planDigest, base: policyRevision, integrated: f.head, verified: f.head, integrationReference: f.url + "1",
    reviewProof: f.opened.proof, prFixLineage: expectedLineage, gates: gateRows(f.head),
    review: { schemaVersion: 1, change: f.change, issueUrl: f.issue, head: f.reviewedParent, planDigest, verdict: "pass",
      findings: [], reviewer: f.opened.session, reference: f.opened.reference, gates: gateRows(f.reviewedParent) } });
  mkdirSync(path.join(archived, archive, "evidence"));
  writeFileSync(path.join(archived, receiptPath), readFileSync(receipt.file));
  git(archived, "add", ".");
  git(archived, "commit", "-m", "Archive targeted receipt");
  const archivedProof = await verifyArchive({ ...finish, repo: f.repo, head: git(archived, "rev-parse", "HEAD"), archive,
    verified: f.head, receiptSha256: receipt.sha256, receiptFile: receipt.file, committedReceiptPath: receiptPath,
    issue: f.issue, policyTarget: policyRevision, integrationReference: f.url + "1", prFixLineage: ref, verifyHandover: f.verifyHandover });
  assert.deepEqual(archivedProof.prFixLineage, expectedLineage);
});

registerDirectEditTests({ test, fixture, git });
