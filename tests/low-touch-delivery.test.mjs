import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fixtureTest as test } from "./test-shards.mjs";
import { makePrivateTempDir, withPrivateFixtureParent } from "./helpers/private-temp.mjs";
import { buildWindowsReviewFixture, fixturePythonPath } from "./review-direct-fixture.mjs";
import { candidate, draftPolicyContext, goalContractContentDigest, goalSnapshot, integratedPolicyContext, planning, policyContext, proveTaskCompletion } from
  "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { charterObservation, proposalFreeze, verifyBriefContinuation } from "../skills/software-development/openspec-delivery/scripts/operator-planning.mjs";
import { finishReadiness } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";
import { evidenceCommand } from "../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs";
import { deliveryCommand } from "../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs";
import { harnessConfiguration, verifyLocalHarness } from "../skills/software-development/openspec-delivery/scripts/local-harness.mjs";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { standingTriggerDecision } from "../skills/software-development/openspec-delivery/scripts/external-verification.mjs";
import { claimPrRemediation, completePrRemediation, rebindContentAuthority, sealBrief } from "../skills/software-development/openspec-delivery/scripts/operator-records.mjs";
import { readLowTouchPolicy, reviewAuthority } from "../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs";
import { prRemediationAdmission, resolveDeliveryPolicy } from "../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs";
import { buildExport, changedEntries, git as reviewGit, jsonBytes, tree } from
  "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

import { verifyReviewHostHarness } from "../skills/software-development/openspec-delivery/scripts/protected-finish.mjs";
import { claimReviewRun, ledgerIdentity, withDirectReviewSettlement } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { reviewCommand } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs";
const change = "sample-low-touch";
const dir = `openspec/changes/${change}`;
const delta = "## ADDED Requirements\n\n### Requirement: Result\nThe result SHALL pass.\n\n#### Scenario: Pass\n- **WHEN** the result is read\n- **THEN** it passes\n";
const current = "---\nmetadata_version: 1\nartifact: spec\ncapability: result\n---\n# Result\n\n## Requirements\n\n" + delta.slice(delta.indexOf("### "));
const tasks = "# Tasks\r\n\r\n- [ ] 1.1 Réal outcome\r\n\r\n```md\r\n- [ ] 1.2 example\r\n```\r\n";

test("delivery policy preserves the integrated accounting mode for brief continuation", () => {
  const parent = "a".repeat(40);
  const inputs = Object.fromEntries(["openspec/config.yaml", dir + "/.openspec.yaml", dir + "/proposal.md",
    dir + "/tasks.md"].map((file) => [file, "b".repeat(64)]));
  const selection = { revision: parent, reference: "verified-parent", preExecutionReview: false, continuousGoal: false };
  const token = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 10, maxRunTokens: 20, maxChangeTokens: 50 };
  for (const payload of [{ budget: token }, { maxTotalUsd: 5 }]) {
    const lowTouch = readLowTouchPolicy(`<!-- openspec-low-touch: ${JSON.stringify(payload)} -->`);
    const context = { ok: true, change, inputs, parent, target: parent, lowTouch };
    const policy = resolveDeliveryPolicy({ phase: "draft", context, selection, contractPaths: [] });
    assert.deepEqual(policy.lowTouch, lowTouch);
    assert.equal(policy.lowTouch.budget?.mode, payload.budget?.mode);
  }
});
const gateArgv = process.platform === "win32" ? ["node", "-e", "process.exit(0)"] : ["/usr/bin/true"];
const baselineTemplates = new Map();
const templateRoots = new Set();
function templatePermissions(dir, writable) {
  if (writable) chmodSync(dir, 0o700);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) templatePermissions(file, writable);
    else if (entry.isFile()) { const mode = statSync(file).mode & 0o777; chmodSync(file, writable ? mode | 0o200 : mode & ~0o222); }
  }
  if (!writable) chmodSync(dir, 0o500);
}
process.once("exit", () => { for (const root of templateRoots) { templatePermissions(root, true); rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }); } });

function fixture(t, adopt = true, direct = false, proofLevel, goalFirst = false) {
  const root = makePrivateTempDir("lt-");
  t.after(() => {
    const entries = (dir) => {
      chmodSync(dir, 0o700);
      for (const entry of readdirSync(dir, { withFileTypes: true })) if (entry.isDirectory()) entries(path.join(dir, entry.name));
    };
    entries(root);
    rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  });
  const repo = path.join(root, "repo");
  const key = JSON.stringify([adopt, direct, proofLevel ?? null, goalFirst]);
  if (!baselineTemplates.has(key)) {
    const template = makePrivateTempDir("lt-tpl-");
    templateRoots.add(template);
    const templateGit = (...args) => execFileSync((process.platform === "win32" ? "git" : "/usr/bin/git"), ["-C", template, ...args], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null" },
    }).trim();
    templateGit("init", "-b", "main");
    configureFixtureGit(template);
    if (process.platform === "win32") templateGit("config", "core.longpaths", "true");
    // Under the isolated POSIX test environment Git's built-in default is
    // already false; retain the explicit override for ambient or Windows runs.
    if (process.platform === "win32" || process.env.GIT_CONFIG_NOSYSTEM !== "1" || process.env.GIT_CONFIG_GLOBAL !== "/dev/null") {
      templateGit("config", "core.autocrlf", "false");
    }
    templateGit("config", "user.name", "Synthetic Fixture");
    templateGit("config", "user.email", "fixture@example.invalid");
    writeFileSync(path.join(template, "AGENTS.md"), adopt ? (goalFirst ? "<!-- openspec-delivery-mode: goal-first -->\n" : "") + "<!-- openspec-low-touch: {} -->\n" +
      (direct ? "<!-- openspec-reviewer: direct-cli-v1 -->\n" : "") +
      (proofLevel ? `<!-- openspec-review-proof: ${proofLevel} -->\n` : "") : "# Legacy baseline\n");
    mkdirSync(path.join(template, "openspec"));
    writeFileSync(path.join(template, "openspec/config.yaml"), "schema: spec-driven\n");
    templateGit("add", "--all");
    templateGit("commit", "-m", "Integrated baseline");
    const parent = templateGit("rev-parse", "HEAD");
    templateGit("switch", "-c", "change/sample-low-touch");
    templatePermissions(template, false);
    baselineTemplates.set(key, { template, parent });
  }
  const baseline = baselineTemplates.get(key);
  cpSync(baseline.template, repo, { recursive: true });
  templatePermissions(repo, true);
  const git = (...args) => execFileSync((process.platform === "win32" ? "git" : "/usr/bin/git"), ["-C", repo, ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null" } }).trim();
  const write = (file, value) => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), value);
  };
  const head = () => git("rev-parse", "HEAD");
  const save = (title) => { git("add", "--all"); git("commit", "-m", title); return head(); };
  const parent = baseline.parent;
  write(dir + "/.openspec.yaml", "schema: spec-driven\n");
  write(dir + "/proposal.md", "# Proposal\n");
  write(dir + "/tasks.md", tasks);
  write(dir + "/specs/result/spec.md", delta);
  write(dir + "/adr/0001-decision.md", "Intent-driven decision\n");
  write(dir + "/schema/data.json", '{"reviewed":true}\n');
  write(dir + "/evidence/private.md", "External readback vault\n");
  write(dir + "/vault/.private", "Reserved planning file\n");
  return { root, repo, git, write, head, save, parent, target: parent, change };
}

test("Goal Contract content identity survives equivalent parent commits and binds content and policy", (t) => {
  const f = fixture(t, true, false, undefined, true);
  for (const name of ["evidence", "vault"]) rmSync(path.join(f.repo, dir, name), { recursive: true, maxRetries: 6, retryDelay: 50 });
  const contract = { schemaVersion: 1, outcome: "Deliver result", scope: ["src"], invariants: ["Preserve safety"],
    nonGoals: ["Publish"], adaptableAssumptions: [], acceptance: ["Works"], gates: [["npm", "test"]],
    localAuthority: { commits: true, stop: "Scope conflict" }, budgets: { minutes: 30, corrections: 1 } };
  f.write(dir + "/proposal.md", "# Proposal\n\n```openspec-goal-contract\n" + JSON.stringify(contract) + "\n```\n");
  const plan = f.save("Freeze goal");
  assert.deepEqual(integratedPolicyContext(f.repo, f.parent, f.parent).contractMarkers,
    ["<!-- openspec-delivery-mode: goal-first -->", "<!-- openspec-low-touch: {} -->"]);
  const identity = goalContractContentDigest(f.repo, plan, change, f.parent, f.parent);
  const newerParent = f.git("commit-tree", `${f.parent}^{tree}`, "-p", f.parent, "-m", "Unrelated integration");
  const rebased = f.git("commit-tree", `${plan}^{tree}`, "-p", newerParent, "-m", "Rebased goal");
  assert.equal(goalContractContentDigest(f.repo, rebased, change, newerParent, newerParent), identity);
  const originalDigest = goalSnapshot(f.repo, plan, change, f.parent).digest;
  const nextDigest = goalSnapshot(f.repo, rebased, change, newerParent).digest;
  const binding = { change, workspace: f.repo, mode: "goal-first", plan, planDigest: originalDigest, policyRevision: f.parent, contentDigest: identity };
  const approval = { ...binding, schemaVersion: 1, kind: "exact-goal-approval", verified: true, approved: true, reference: "approval" };
  const grant = { ...binding, schemaVersion: 1, kind: "local-execution-grant", verified: true, localOnly: true,
    reference: "grant", approvalReference: "approval" };
  const request = { repo: f.repo, target: newerParent, identity: { change, workspace: f.repo, plan: rebased, planDigest: nextDigest },
    policyRevision: newerParent, approval, grant };
  const rebound = rebindContentAuthority(request);
  assert.equal(rebound.approval.plan, rebased);
  assert.equal(rebound.grant.planDigest, nextDigest);
  f.write("unrelated.txt", "unreviewed source\n");
  const extraTreeCommit = f.save("Add unrelated file");
  const extraRebase = f.git("commit-tree", `${extraTreeCommit}^{tree}`, "-p", newerParent, "-m", "Rebased goal with extra file");
  assert.throws(() => rebindContentAuthority({ ...request, identity: { ...request.identity, plan: extraRebase,
    planDigest: goalSnapshot(f.repo, extraRebase, change, newerParent).digest } }), /outside the planning inventory/);

  assert.throws(() => rebindContentAuthority({ ...request, approval: { ...approval, contentDigest: undefined } }), /content-bound/);
  assert.throws(() => rebindContentAuthority({ ...request, grant: { ...grant, approvalReference: "different" } }), /original approval/);
  f.write(dir + "/tasks.md", tasks.replace("[ ] 1.1", "[x] 1.1"));
  const checked = f.save("Record progress");
  assert.equal(goalContractContentDigest(f.repo, checked, change, f.parent, f.parent), identity);
  f.write(dir + "/specs/result/spec.md", delta + "\nAdditional requirement.\n");
  const changed = f.save("Change spec");
  assert.notEqual(goalContractContentDigest(f.repo, changed, change, f.parent, f.parent), identity);
  f.git("switch", "main");
  f.write("AGENTS.md", "<!-- openspec-delivery-mode: goal-first -->\n<!-- openspec-low-touch: {} -->\n```md\n<!-- openspec-example: ignored -->\n```\n");
  const fencedPolicy = f.save("Document an example marker");
  const fencedPlan = f.git("commit-tree", `${plan}^{tree}`, "-p", fencedPolicy, "-m", "Rebased goal");
  assert.equal(goalContractContentDigest(f.repo, fencedPlan, change, fencedPolicy, fencedPolicy), identity);
  f.write("AGENTS.md", "<!-- openspec-delivery-mode: goal-first -->\n<!-- openspec-low-touch: {\"maxReviews\":2} -->\n");
  const changedPolicy = f.save("Change policy");
  const policyPlan = f.git("commit-tree", `${plan}^{tree}`, "-p", changedPolicy, "-m", "Rebased goal");
  assert.notEqual(goalContractContentDigest(f.repo, policyPlan, change, changedPolicy, changedPolicy), identity);
  assert.throws(() => rebindContentAuthority({ ...request, target: changedPolicy, policyRevision: changedPolicy,
    identity: { ...request.identity, plan: policyPlan, planDigest: goalSnapshot(f.repo, policyPlan, change, changedPolicy).digest } }), /content or policy/);
  assert.throws(() => goalContractContentDigest(f.repo, plan, change, changedPolicy, changedPolicy), /ancestry/i);
});

test("sealed brief continues only a reviewed exact freeze within its scope and budget", async (t) => {
  const f = fixture(t, true, false, undefined, true);
  for (const name of ["evidence", "vault"]) rmSync(path.join(f.repo, dir, name), { recursive: true, maxRetries: 6, retryDelay: 50 });
  const records = path.join(f.root, "records");
  mkdirSync(records, { mode: 0o700 });
  const proposal = { verified: true, reference: "proposal-authority", goal: "Deliver result" };
  const limits = { scope: ["src"], invariants: ["Preserve safety"], nonGoals: ["Publish"], maxMinutes: 45, maxTotalUsd: 5 };
  const options = { records, repo: f.repo, workspace: f.repo, change, policyRevision: f.parent, proposal, brief: limits };
  const sealed = sealBrief(options);
  assert.deepEqual(sealBrief(options), sealed);
  assert.throws(() => sealBrief({ ...options, brief: { ...limits, maxTotalUsd: 6 } }), /different proposal brief/);
  const brief = JSON.parse(readFileSync(sealed.file));
  const contract = { schemaVersion: 1, outcome: "Deliver result", scope: ["src/module"], invariants: ["Preserve safety"],
    nonGoals: ["Publish"], adaptableAssumptions: [], acceptance: ["Works"], gates: [["npm", "test"]],
    localAuthority: { commits: true, stop: "Scope conflict" }, budgets: { minutes: 30, corrections: 1 } };
  f.write(dir + "/proposal.md", "# Proposal\n\n```openspec-goal-contract\n" + JSON.stringify(contract) + "\n```\n");
  const plan = f.save("Freeze goal");
  const context = policyContext({ ...f, plan });
  const goal = goalSnapshot(f.repo, plan, change, f.parent);
  const policy = { proposeToFinishReady: true, mode: "goal-first", approachPolicy: "charter-v1", requireApproachReview: true };
  const workspace = { workspace: f.repo, branch: "change/sample-low-touch", head: plan, dirty: false };
  const freeze = { action: "freeze-ready", change, policyRevision: f.parent, inputs: context.inputs, modes: context.modes,
    proposal: { briefSha256: sealed.sha256, goal: proposal.goal, draftOnly: false }, policy,
    workspace: { ...workspace, head: f.parent }, validationReference: "strict-validation", reviewReference: "charter-review" };
  const spend = { verified: true, reference: "ledger", change, plan, briefSha256: sealed.sha256, totalUsd: 1, minutesUsed: 3 };
  const args = { brief, briefSha256: sealed.sha256, freeze, freezeSha256: "f".repeat(64), context, policy, goal, workspace, spend };
  const result = verifyBriefContinuation(args);
  assert.equal(result.executionAuthorized, true);
  assert.equal(result.finishAuthorized, false);
  assert.equal(result.grant.approvalReference, result.approval.reference);
  assert.equal(result.grant.maxTotalUsd, 4);
  for (const altered of [
    { goal: { ...goal, contract: { ...contract, outcome: "Different outcome" } } },
    { goal: { ...goal, contract: { ...contract, scope: ["other"] } } },
    { goal: { ...goal, contract: { ...contract, invariants: ["Changed"] } } },
    { goal: { ...goal, contract: { ...contract, nonGoals: ["Changed"] } } },
    { goal: { ...goal, contract: { ...contract, budgets: { ...contract.budgets, minutes: 46 } } } },
    { freeze: { ...freeze, reviewReference: null } },
    { freeze: { ...freeze, inputs: {} } },
    { spend: { ...spend, totalUsd: 5 } },
    { workspace: { ...workspace, dirty: true } },
  ]) assert.throws(() => verifyBriefContinuation({ ...args, ...altered }));

  const { maxTotalUsd, ...briefFields } = brief;
  const { totalUsd, ...spendFields } = spend;
  const reviewBudget = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 100, maxRunTokens: 1000, maxChangeTokens: 1000 };
  const lowTouch = readLowTouchPolicy("<!-- openspec-low-touch: " + JSON.stringify({ budget: reviewBudget }) + " -->");
  const ledger = path.join(f.root, "review-ledger");
  mkdirSync(ledger, { mode: 0o700 });
  const held = reviewAuthority(lowTouch, { phase: "planning" });
  const tokenScope = { change, phase: "planning", purpose: "approach", attempt: "charter-review", target: plan,
    requestSha256: "a".repeat(64), exportSha256: "b".repeat(64), configurationSha256: "c".repeat(64), scopeSha256: "d".repeat(64),
    citationPriorStatus: null, budget: held.budget };
  const planning = { root: ledger, excluded: [], policy: held, identityPin: await ledgerIdentity(ledger, []),
    paid: { maxBudgetUsd: 1, maxRunUsd: 1, maxChangeUsd: 2 }, prior: null,
    scope: { ...tokenScope, invocations: 9, upperTokens: 900,
      tokenInvocations: { packets: [1, 2, 3, 4, 5, 6, 7, 8, 9], fallback: false } } };
  await withDirectReviewSettlement(planning, async payments => {
    await payments.reserve(1, "e".repeat(64));
    await payments.settle(1, { state: "present", usdMicros: 125000 });
    return { settled: true, statusSha256: "f".repeat(64) };
  });
  const pin = await ledgerIdentity(path.join(ledger, change), []);
  const tokenArgs = { ...args, brief: { ...briefFields, reviewBudget }, policy: { ...policy, lowTouch },
    spend: { ...spendFields, ledger, ledgerIdentity: pin, tokensUsed: 900 } };
  const continued = verifyBriefContinuation(tokenArgs);
  assert.match(continued.grant.reference, /:tokens:900:1000:1000$/);
  assert.throws(() => verifyBriefContinuation({ ...tokenArgs, spend: { ...tokenArgs.spend, tokensUsed: 0 } }), /planning charges/i);
  const scope = { ...tokenScope, phase: "execution", purpose: "candidate", attempt: "first-candidate", invocations: 1,
    upperTokens: 100, tokenInvocations: { packets: [1], fallback: false } };
  const candidateClaim = { root: ledger, excluded: [], policy: reviewAuthority(lowTouch, { phase: "execution" }), scope,
    briefLedger: { identity: pin, tokens: 900, maxChangeTokens: 1000 } };
  await assert.rejects(claimReviewRun({ ...candidateClaim, scope: { ...scope, invocations: 2, upperTokens: 200,
    tokenInvocations: { packets: [1, 2], fallback: false } } }), /change token cap/);
  await assert.rejects(claimReviewRun({ ...candidateClaim, scope: { ...scope, invocations: 2, upperTokens: 200,
    tokenInvocations: { packets: [1], fallback: false, secondOpinion: true } } }), /change token cap/);
  await claimReviewRun(candidateClaim);
  assert.deepEqual(verifyBriefContinuation(tokenArgs), continued);
  await assert.rejects(claimReviewRun({ ...candidateClaim, scope: { ...scope, attempt: "another", target: "e".repeat(40) } }), /change token cap/);
});

test("finish-ready proposal mode is selected only by the integrated parent", (t) => {
  const f = fixture(t, true, false, undefined, true);
  f.git("switch", "main");
  f.write("AGENTS.md", "<!-- openspec-delivery-mode: goal-first -->\n<!-- openspec-proposal: propose-to-finish-ready -->\n<!-- openspec-low-touch: {} -->\n");
  const parent = f.save("Adopt proposal mode");
  const selected = integratedPolicyContext(f.repo, parent, parent);
  assert.equal(selected.proposeToFinishReady, true);
  assert.equal(selected.proposeToFreeze, true);
  assert.equal(integratedPolicyContext(f.repo, f.parent, parent).proposeToFinishReady, undefined);
});

test("versioned brief rejects incompatible budgets before sealing", (t) => {
  const f = fixture(t, true, false, undefined, true);
  for (const name of ["evidence", "vault"]) rmSync(path.join(f.repo, dir, name), { recursive: true, maxRetries: 6, retryDelay: 50 });
  const ceiling = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 10, maxRunTokens: 20, maxChangeTokens: 30 };
  f.write("AGENTS.md", `<!-- openspec-delivery-mode: goal-first -->\n<!-- openspec-low-touch: ${JSON.stringify({ budget: ceiling })} -->\n`);
  f.git("add", "AGENTS.md");
  f.git("commit", "-m", "Adopt token review");
  const parent = f.head();
  const records = path.join(f.root, "brief-records");
  mkdirSync(records, { mode: 0o700 });
  const brief = { scope: ["src"], invariants: ["Preserve safety"], nonGoals: ["Publish"], maxMinutes: 45 };
  const proposal = { verified: true, reference: "brief-authority", goal: "Deliver result" };
  const options = { records, repo: f.repo, workspace: f.repo, change, policyRevision: parent, proposal };
  const tight = { ...ceiling, maxChangeTokens: 25, maxRounds: 2 };
  for (const reviewBudget of [{ schemaVersion: 2, mode: "unlimited" }, { ...tight, maxChangeTokens: 31 }]) {
    assert.throws(() => sealBrief({ ...options, brief: { ...brief, reviewBudget } }), /ceilings or changes mode/);
    assert.deepEqual(readdirSync(records), []);
  }
  assert.ok(sealBrief({ ...options, brief: { ...brief, reviewBudget: tight } }).sha256);
});

test("one PR remediation requires verified scope, a genuine finding and held spend", (t) => {
  const root = makePrivateTempDir("pr-remediation-");
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const records = path.join(root, "records");
  mkdirSync(records, { mode: 0o700 });
  const head = "a".repeat(40);
  const hash = "a".repeat(64);
  const identity = { repo: path.join(root, "repo"), workspace: path.join(root, "workspace"), change, mode: "goal-first", candidate: head };
  const grant = { kind: "protected-finish", verified: true, reference: "finish", deadline: "2030-01-01T00:10:00.000Z",
    remediationBudget: { maxCycles: 1, maxUsdMicros: 5_000_000, maxMinutes: 10 } };
  const url = "https://github.com/example/repo/pull/1";
  const checks = { verified: true, complete: true, pullRequest: url, head, entries: [{ id: "verify", head, state: "failed" }] };
  const remote = { implementation: { url, state: "OPEN", head, protectionReadback: { checks } } };
  const finding = { verified: true, reference: "finding", grantReference: "finish", change, head, remoteSha256: hash,
    pullRequest: url, kind: "logic", classification: "genuine", disposition: "fix", safeguardWeakening: false,
    checkId: "verify", files: ["src/fix.mjs", "tests/fix.test.mjs"], regressionPaths: ["tests/fix.test.mjs"],
    regressionArgv: ["node", "--test", "tests/fix.test.mjs"] };
  const spend = { verified: true, reference: "budget", ledgerReference: "ledger", grantReference: "finish", change, head,
    processesSettled: true, holdVerified: true, holdSha256: hash, heldUsdMicros: 2_000_000,
    maxUsdMicros: 5_000_000, usedUsdMicros: 1_000_000, upperUsdMicros: 2_000_000, usedMinutes: 1, upperMinutes: 2 };
  const args = { policy: { lowTouch: {} }, identity, grant, finding, spend, remote, remoteSha256: hash,
    goal: { contract: { scope: ["src", "tests"] } }, now: Date.parse("2030-01-01T00:00:00.000Z") };
  const decision = prRemediationAdmission(args);
  assert.equal(decision.action, "reserve-remediation");
  const { maxUsdMicros, ...timeBudget } = grant.remediationBudget;
  const { heldUsdMicros, maxUsdMicros: spendMax, usedUsdMicros, upperUsdMicros, ...timeSpend } = spend;
  const upperFields = (value) => Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(value)))
    .filter(([key]) => key.startsWith("upper")));
  assert.deepEqual(upperFields(decision), { upperUsdMicros });
  for (const mode of ["tokens", "unlimited"]) {
    const tokens = mode === "tokens";
    const budget = { schemaVersion: 2, mode, ...(tokens ? { maxInvocationTokens: 30, maxRunTokens: 60, maxChangeTokens: 100 } : {}) };
    const lowTouch = readLowTouchPolicy("<!-- openspec-low-touch: " + JSON.stringify({ budget }) + " -->");
    const next = prRemediationAdmission({ ...args, policy: { lowTouch },
      grant: { ...grant, remediationBudget: { ...timeBudget, ...(tokens ? { maxTokens: 90 } : {}) } },
      spend: { ...timeSpend, ...(tokens ? { heldTokens: 30, maxTokens: 90, usedTokens: 10, upperTokens: 30 } : {}) } });
    assert.equal(next.action, "reserve-remediation");
    assert.deepEqual(upperFields(next), tokens ? { upperTokens: 30 } : {});
  }
  for (const update of [
    { finding: { ...finding, kind: "unknown" } }, { finding: { ...finding, disposition: "false-positive" } },
    { finding: { ...finding, safeguardWeakening: true } }, { finding: { ...finding, files: ["other/file"] } },
    { finding: { ...finding, files: ["openspec/changes/other/tasks.md"] } },
    { finding: { ...finding, regressionPaths: [] } }, { spend: { ...spend, holdVerified: false } },
    { spend: { ...spend, upperUsdMicros: 5_000_000 } }, { spend: { ...spend, upperMinutes: 10 } },
    { grant: { ...grant, remediationBudget: { ...grant.remediationBudget, maxCycles: 2 } } },
  ]) assert.equal(prRemediationAdmission({ ...args, ...update }).action, "pause");
  const claim = { records, identity, grant, finding, spend, remoteSha256: hash, decision, hostConfigurationSha256: hash };
  const reserved = claimPrRemediation(claim);
  const retained = JSON.parse(readFileSync(reserved.file));
  assert.equal(retained.decision.upperUsdMicros, 2_000_000);
  assert.throws(() => claimPrRemediation(claim), /already consumed/);
  const head2 = "b".repeat(40);
  const completion = { reservationRef: reserved, reservation: retained, head: head2, proof: { head: head2 } };
  completePrRemediation(completion);
  assert.throws(() => completePrRemediation({ ...completion, head: "c".repeat(40), proof: { head: "c".repeat(40) } }), /already has a completion/);
});

function candidateInput(f, plan, head) {
  const context = policyContext({ repo: f.repo, plan, target: f.target, change });
  return { repo: f.repo, change, head, base: f.parent, plan, target: f.target, "expect-plan": context.planDigest };
}

test("draft and committed inventories share custom coverage and exclusions under verified integrated policy", (t) => {
  const f = fixture(t);
  const draft = draftPolicyContext(f);
  const plan = f.save("Freeze exact plan");
  const committed = policyContext({ ...f, plan });
  assert.deepEqual(committed.inputs, draft.inputs);
  assert.deepEqual(committed.modes, draft.modes);
  assert.deepEqual(committed.inventory, draft.inventory);
  assert.ok(Object.hasOwn(committed.inputs, dir + "/adr/0001-decision.md"));
  assert.ok(Object.hasOwn(committed.inputs, dir + "/schema/data.json"));
  assert.ok(!Object.hasOwn(committed.inputs, dir + "/evidence/private.md"));
  assert.ok(!Object.hasOwn(committed.inputs, dir + "/vault/.private"));
  f.write(dir + "/adr/0001-decision.md", "Changed after freeze\n");
  const changed = f.save("Planning drift");
  assert.throws(() => candidate(candidateInput(f, plan, changed)), /frozen planning package/);
});

test("native freeze requires the observed custom schema artifact closure and exact file modes", async (t) => {
  const proofLevel = "receipt-only";
  const f = fixture(t, true, true, proofLevel);
  for (const excluded of ["evidence", "vault"]) rmSync(path.join(f.repo, dir, excluded), { recursive: true, maxRetries: 6, retryDelay: 50 });
  const context = draftPolicyContext(f);
  const root = path.join(f.repo, dir);
  const outputs = { proposal: ["proposal.md"], tasks: ["tasks.md"], specs: ["specs/result/spec.md"],
    architecture: ["adr/0001-decision.md", "schema/data.json"] };
  const absolute = Object.fromEntries(Object.entries(outputs).map(([id, files]) => [id, files.map((file) => path.join(root, file))]));
  const status = { changeName: change, changeRoot: root, isPlanningComplete: true,
    artifacts: Object.keys(outputs).map((id) => ({ id, status: "done" })),
    artifactPaths: Object.fromEntries(Object.entries(absolute).map(([id, files]) => [id, { existingOutputPaths: files }])) };
  const instructions = { changeName: change, changeDir: root, state: "ready", contextFiles: absolute };
  const validation = { verified: true, reference: "native-checks", change, policyRevision: f.parent, nativeReady: true,
    strictExitCode: 0, metadataExitCode: 0, issueReference: null, inputs: context.inputs, modes: context.modes, status, instructions };
  const workspace = { workspace: f.repo };
  const policy = { proposeToFreeze: true, requireApproachReview: false };
  const proposal = { proposeToFreeze: true, draftOnly: false };
  const input = { planningGrant: { verified: true, reference: "planning", change, policyRevision: f.parent,
    workspace: f.repo, write: true, validate: true, minutes: 10, minutesUsed: 1, corrections: 1,
    stop: "Freeze", stopReached: false, commits: true },
    baseline: { verified: true, reference: "baseline", head: f.parent, upstreamVerified: true },
    issue: { verified: true, reference: "issue", change, required: false, bound: false } };
  let check = 0;
  const assess = (value, reviewAcceptance, approachPolicy, charter) => {
    const file = path.join(f.root, `native-check-${++check}.json`);
    const bytes = JSON.stringify(value);
    writeFileSync(file, bytes, { mode: 0o600 });
    return proposalFreeze({ input: { ...input, reviewAcceptance, validation: { file, sha256: sha256(bytes) } },
      context, workspace, policy: { ...policy, approachPolicy, requireApproachReview: Boolean(approachPolicy) }, proposal, charter });
  };
  assert.equal(assess(validation).action, "freeze-ready");
  const missing = structuredClone(validation);
  missing.status.artifactPaths.architecture.existingOutputPaths.push(path.join(root, "adr", "missing.md"));
  assert.equal(assess(missing).reason, "NATIVE_VALIDATION_PENDING");
  const drift = structuredClone(validation);
  drift.modes[dir + "/adr/0001-decision.md"] = "100755";
  assert.equal(assess(drift).reason, "NATIVE_VALIDATION_PENDING");

  const review = { action: "freeze-ready", policy: "strict", reference: "direct-cli:fixture",
    inputs: context.inputs, planningModes: context.modes };
  const reviewProof = { proofLevel, coverage: "receipt-only", zeroWaiver: true, statusSha256: "a".repeat(64),
    reviewedPlan: { change, inputs: context.inputs }, reference: review.reference, session: "fixture-reviewer" };
  const strict = assess(validation, { ...review, reviewProof }, "strict");
  assert.equal(strict.action, "freeze-ready");
  assert.deepEqual(strict.reviewProof, reviewProof);
  for (const invalid of [undefined, { ...reviewProof, zeroWaiver: "true" }, { ...reviewProof, statusSha256: ["a".repeat(64)] },
    { ...reviewProof, coverage: "whole-file" }, { ...reviewProof, proofLevel: "whole-file-read" },
    { ...reviewProof, reference: "direct-cli:stale" }, { ...reviewProof, session: "" },
    { ...reviewProof, reviewedPlan: { inputs: {} } }]) {
    assert.equal(assess(validation, { ...review, reviewProof: invalid }, "strict").reason, "APPROACH_REVIEW_PENDING");
  }
  const charter = { ...review, policy: "charter-v1", reviewProof };
  const acceptedCharter = assess(validation, undefined, "charter-v1", charter);
  assert.equal(acceptedCharter.action, "freeze-ready");
  assert.deepEqual(acceptedCharter.reviewProof, reviewProof);
  // Exercise charterObservation's proof calculation through the freeze boundary.
  // The independent replay is a sealed synthetic verifier; its framing is covered by review-direct tests.
  for (const level of ["whole-file-read", "receipt-only"]) {
    for (const scenario of ["declared", "compact", "gap", "open", "finding"]) {
      const root = path.join(f.root, `${level}-${scenario}`);
      mkdirSync(root);
      const file = (name, value) => { const p = path.join(root, name); writeFileSync(p, value); return p; };
      const ctx = { ...context, proofLevel: level };
      const limitations = scenario === "declared" ? [{ class: "declared-deferral" }, { class: "containment-boundary" }] :
        scenario === "gap" ? [{ class: "packet-gap" }] : [];
      const native = { identity: { change, inputs: ctx.inputs, reviewerSession: "fixture-reviewer" }, reference: "direct-cli:fixture",
        findings: scenario === "finding" ? [{ id: "F1" }] : [], coverageLimitations: limitations };
      const record = { change, goal: "fixture goal", budget: 1, binding: "binding" };
      const correction = { prior: "fixture" };
      const packet = scenario === "compact" ? { identity: { ...native.identity, correction } } : undefined;
      if (packet) Object.assign(native.identity, { receiptSchemaVersion: 2, correctionSha256: sha256(`${JSON.stringify(correction)}\n`) });
      const retained = { record, review: native, packet, planningModes: ctx.modes };
      const ledger = scenario === "open" ? [{ scope: "in-scope", status: "open" }] : [];
      const replay = { phase: "complete", transport: "direct-cli", proofComplete: true, proofLevel: level,
        coverage: level === "receipt-only" ? "receipt-only" : "whole-file", sessions: ["fixture-reviewer"],
        result: { native }, approach: { action: "freeze-ready", record: { ledger } } };
      const verifier = file("orchestration-core.mjs", `export function acceptConvergenceReview(x) { if (x.packet && x.review.identity.correction?.prior !== "fixture") throw new Error("compact identity not expanded"); return { action: "freeze-ready", policy: "charter-v1", reference: x.review.reference, inputs: x.currentInputs }; }`);
      const reviewVerifier = file("review-candidate.mjs", `export async function reviewCommand() { return ${JSON.stringify(replay)}; }`);
      const request = file("request.json", JSON.stringify({ mode: "approach", policy: { parent: ctx.parent, target: ctx.target, planningModes: ctx.modes },
        worker: { identity: { change, inputs: ctx.inputs } }, snapshot: { record } }));
      const expect = file("expect.json", JSON.stringify({ proofLevel: level, statusSha256: "a".repeat(64) }));
      const observationBytes = JSON.stringify(retained);
      const observation = file("observation.json", observationBytes);
      const digest = (p) => sha256(readFileSync(p));
      const charterInput = { repo: f.repo, workspace: f.repo, proposal: {}, planningGrant: { ...input.planningGrant,
        review: true, reviewBinding: "binding" }, charter: { verifier, verifierSha256: digest(verifier),
        inventory: { verified: true, reference: "inventory", match: true, verifierSha256: digest(verifier) },
        observation: { file: observation, sha256: sha256(observationBytes) }, reviewEvidence: { request, expect,
          requestSha256: digest(request), expectSha256: digest(expect), verifier: reviewVerifier, verifierSha256: digest(reviewVerifier),
          exportDirectory: path.join(root, "export"), output: path.join(root, "output") } } };
      const observed = await charterObservation(charterInput, ctx, { goal: "fixture goal" }, workspace);
      if (scenario === "compact") {
        const tampered = JSON.stringify({ ...retained, packet: { identity: { ...packet.identity, correction: { prior: "tampered" } } } });
        writeFileSync(observation, tampered);
        await assert.rejects(charterObservation({ ...charterInput, charter: { ...charterInput.charter,
          observation: { file: observation, sha256: sha256(tampered) } } }, ctx, { goal: "fixture goal" }, workspace),
        /Compact correction binding differs/);
      }
      const bytes = JSON.stringify(validation);
      const validationPath = file("validation.json", bytes);
      const result = proposalFreeze({ input: { ...input, validation: { file: validationPath, sha256: sha256(bytes) } },
        context: ctx, workspace, policy: { ...policy, approachPolicy: "charter-v1", requireApproachReview: true }, proposal, charter: observed });
      assert.equal(observed.reviewProof.zeroWaiver, ["declared", "compact"].includes(scenario), `${level}/${scenario}`);
      assert.equal(result.action, ["declared", "compact"].includes(scenario) ? "freeze-ready" : "stop", `${level}/${scenario}`);
    }
  }
  const adverse = { ...reviewProof, zeroWaiver: false };
  const blockedCharter = assess(validation, undefined, "charter-v1", { ...charter, reviewProof: adverse });
  assert.equal(blockedCharter.reason, "APPROACH_REVIEW_PENDING");
  assert.deepEqual(blockedCharter.reviewProof, adverse);
});

test("a pre-adoption parent preserves plan identity even when the candidate selects the policy", (t) => {
  const f = fixture(t, false);
  const plan = f.save("Freeze old plan");
  const old = planning(f.repo, plan, change);
  f.write("AGENTS.md", "<!-- openspec-low-touch: {} -->\n");
  f.write(dir + "/adr/0001-decision.md", "Not an input to the original schema\n");
  const head = f.save("Implement prospective policy");
  const context = policyContext({ ...f, plan });
  assert.equal(context.lowTouch, undefined);
  assert.equal(context.planDigest, old.digest);
  assert.equal(candidate(candidateInput(f, plan, head)).planDigest, old.digest);
});

test("unsafe, aliased and over-budget planning entries refuse complete inventory", (t) => {
  const f = fixture(t);
  const alias = dir + "/ADR/0001-decision.md";
  if (!existsSync(path.join(f.repo, alias))) {
    f.write(alias, "Alias\n");
    assert.throws(() => draftPolicyContext(f), /alias|duplicate/);
    rmSync(path.join(f.repo, dir, "ADR"), { recursive: true, maxRetries: 6, retryDelay: 50 });
  }
  // The committed tree can contain both spellings even on a case-insensitive disk.
  f.git("add", "--all");
  const blob = f.git("rev-parse", ":" + dir + "/adr/0001-decision.md");
  f.git("-c", "core.ignorecase=false", "update-index", "--add", "--cacheinfo", "100644", blob, alias);
  const aliased = f.git("commit-tree", f.git("write-tree"), "-p", f.parent, "-m", "Case-aliased plan");
  assert.throws(() => policyContext({ ...f, plan: aliased }), /alias|duplicate/);
  f.git("-c", "core.ignorecase=false", "update-index", "--force-remove", "--", alias);
  const link = path.join(f.repo, dir, "adr/alias.md");
  symlinkSync("0001-decision.md", link);
  assert.throws(() => draftPolicyContext(f), /symlink/);
  const unsafe = f.save("Commit unsafe planning input");
  assert.throws(() => policyContext({ ...f, plan: unsafe }), /regular/);
  rmSync(link);
  for (let i = 0; i < 257; i++) f.write(dir + "/fixture/" + i, "x");
  assert.throws(() => draftPolicyContext({ ...f, draftHead: unsafe }), /regular/);
  f.git("reset", "--soft", f.parent);
  assert.throws(() => draftPolicyContext(f), /file limit/);
});

test("exact task child proves only lowercase accepted changes and requires different disposable evidence", async (t) => {
  const f = fixture(t);
  const plan = f.save("Freeze plan");
  f.write("openspec/specs/result/spec.md", current);
  const reviewedParent = f.save("Promote capability");
  f.write(dir + "/tasks.md", tasks.replace("[ ] 1.1", "[x] 1.1"));
  const head = f.save("Record accepted checkbox");
  const input = candidateInput(f, plan, head);
  const capture = async (revision, label) => {
    const checkout = path.join(f.root, `gate-${label}`);
    const output = path.join(f.root, `gate-${label}.json`);
    f.git("worktree", "add", "--detach", checkout, revision);
    const captured = await evidenceCommand("gate-capture", {
      output, checkout, implementation: f.repo, head: revision, base: f.parent, plan, change,
      target: f.target, mode: "task-guided", planDigest: input["expect-plan"], generated: [],
      bootstrap: [], gates: [{ argv: gateArgv, timeoutMs: 2000 }],
    });
    return { "gate-run": output, "gate-run-sha256": captured.fileSha256 };
  };
  f.git("reset", "--hard", reviewedParent);
  const parentGate = await capture(reviewedParent, "parent");
  f.git("reset", "--hard", head);
  const childGate = await capture(head, "child");
  const result = { action: "accept-result", head: reviewedParent, acceptedTaskIds: ["1.1"], independentZeroWaiver: true };
  assert.equal(finishReadiness(input, result).ready, false);
  assert.equal(finishReadiness({ ...input, ...parentGate }, result, { reviewedParent }).ready, false);
  assert.equal(finishReadiness({ ...input, ...childGate }, { ...result, independentZeroWaiver: false }, { reviewedParent }).ready, false);
  assert.deepEqual(finishReadiness({ ...input, ...childGate }, result, { reviewedParent }).taskCompletion,
    { reviewedParent, acceptanceChild: head, taskIds: ["1.1"] });
  assert.throws(() => proveTaskCompletion(input, reviewedParent, ["1.2"]), /unknown native task/);
  for (const [extra, expected] of [
    [() => f.write(dir + "/tasks.md", tasks.replace("[ ] 1.1", "[X] 1.1")), /lowercase/],
    [() => f.write(dir + "/tasks.md", tasks.replaceAll("[ ]", "[x]")), /other byte|Planning content/],
    [() => { f.git("add", "--", dir + "/tasks.md"); f.git("update-index", "--chmod=+x", dir + "/tasks.md"); if (process.platform !== "win32") chmodSync(path.join(f.repo, dir, "tasks.md"), 0o755); }, /Planning content|file mode/],
    [() => f.write("extra.txt", "Extra source change"), /only the native/],
  ]) {
    f.git("reset", "--hard", reviewedParent);
    f.write(dir + "/tasks.md", tasks.replace("[ ] 1.1", "[x] 1.1"));
    extra();
    const bad = f.save("Invalid task completion");
    assert.throws(() => proveTaskCompletion(candidateInput(f, plan, bad), reviewedParent, ["1.1"]), expected);
  }
  assert.throws(() => proveTaskCompletion(input, plan, ["1.1"]), /reviewed direct parent/);
});

test("standing authority matches exact repository event, target, cost, configuration and exposure", () => {
  const now = Date.now();
  const candidate = "a".repeat(40);
  const repository = "owner/project";
  const event = "pull_request";
  const target = "main";
  const live = { id: "app:42:checks:pr", kind: "repository-check", configurationSha256: "b".repeat(64), repository,
    event, target, exposure: "existing-public-pr-diff", costUsd: 0 };
  const request = { candidate, repository, event, target, now, notBefore: now - 1000, finishReference: "finish",
    pushGrant: { verified: true, candidate, target: repository, reference: "push", finishReference: "finish", event, targetRef: target },
    observed: { verified: true, complete: true, candidate, repository, event, target, reference: "inventory",
      observedAt: new Date(now).toISOString(), triggers: [{ ...live, verified: true }] }, policy: { standingTriggers: [live] } };
  assert.deepEqual(standingTriggerDecision(request).standing, [live.id]);
  for (const fields of [{ costUsd: null }, { costUsd: 2 }, { configurationSha256: "c".repeat(64) },
    { kind: "deploy-preview" }, { kind: "tunnel" }, { exposure: "new-private-data" }]) {
    assert.equal(standingTriggerDecision({ ...request, observed: { ...request.observed, triggers: [{ ...live, verified: true, ...fields }] } }).action, "queue");
  }
  assert.equal(standingTriggerDecision({ ...request, now: now + 61000 }).reason, "TRIGGER_INVENTORY_UNVERIFIED");
  assert.equal(standingTriggerDecision({ ...request, observed: { ...request.observed, complete: false } }).action, "stop");
  const visibility = { verified: true, repository, private: false, reference: "repository-api", observedAt: new Date(now).toISOString() };
  const publicRequest = { ...request, policy: { standingTriggers: [], publicZeroCost: true }, observed: { ...request.observed, visibility } };
  assert.deepEqual(standingTriggerDecision(publicRequest).standing, [live.id]);
  for (const changed of [{ private: true }, { verified: false }, { repository: "other/repo" }, { observedAt: new Date(now - 61000).toISOString() }]) {
    assert.equal(standingTriggerDecision({ ...publicRequest, observed: { ...publicRequest.observed, visibility: { ...visibility, ...changed } } }).action, "queue");
  }
  for (const changed of [{ costUsd: null }, { costUsd: 1 }, { exposure: "new-private-data" }, { kind: "deploy-preview" }]) {
    assert.notEqual(standingTriggerDecision({ ...publicRequest, observed: { ...publicRequest.observed, triggers: [{ ...live, verified: true, ...changed }] } }).action, "proceed");
  }
});

function harnessBinding(root) {
  const windows = process.platform === "win32";
  const executable = path.join(root, windows ? "adapter.exe" : "adapter");
  const bytes = windows ? readFileSync(path.join(process.env.SystemRoot, "System32", "whoami.exe")) : "#!/bin/sh\nexit 1\n";
  writeFileSync(executable, bytes, { mode: 0o700 });
  return { id: "fixture", kind: "cli", executable, executableSha256: sha256(bytes), args: [],
    timeoutMs: 1000, maxAgeMs: 60000, exposure: "local-only" };
}

function harnessSeal(root, binding, configurationSha256, candidate, overrides = {}) {
  const file = path.join(root, "retained-harness.json");
  const result = { schemaVersion: 1, harnessId: binding.id, candidate, verdict: "pass", findings: [],
    observedAt: new Date(Date.now()).toISOString() };
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 2, harnessId: binding.id, candidate, configurationSha256,
    executableSha256: binding.executableSha256, resultSha256: sha256(JSON.stringify(result)), result, ...overrides }) + "\n");
  writeFileSync(file, bytes, { mode: 0o400 });
  return { file, sha256: sha256(bytes) };
}

test("local harness admits only the legacy schema 1 and validated Direct-CLI schema 3 hosts", (t) => {
  const f = fixture(t);
  const reviewer = { client: "claude", model: "claude-fixture" };
  const readHost = (name, settings) => {
    const file = path.join(f.root, name + ".json");
    const bytes = jsonBytes(settings);
    writeFileSync(file, bytes, { mode: 0o600 });
    const hostConfiguration = { file, sha256: sha256(bytes) };
    const binding = harnessConfiguration(hostConfiguration, [f.repo]);
    if (settings.apiKeyFailover) {
      assert.equal(verifyReviewHostHarness({ directReviewer: true, proofLevel: settings.proofLevel },
        { hostConfiguration, excluded: [f.repo] }), binding);
    }
    return binding;
  };
  assert.equal(readHost("legacy", { schemaVersion: 1 }), null);
  assert.equal(readHost("direct", { schemaVersion: 3, reviewer, maxBudgetUsd: 0.25 }), null);
  assert.throws(() => readHost("invalid-direct", { schemaVersion: 3, reviewer, maxBudgetUsd: 0 }), /per-session reviewer cost/);
  assert.throws(() => readHost("retired-pilot", { schemaVersion: 2 }), /Invalid Direct-CLI host configuration fields/);
  assert.equal(readHost("versioned-direct", { schemaVersion: 4, reviewer }), null);
  const apiKeyFailover = { client: "claude", model: "claude-paid", maxBudgetUsd: 1, maxRunUsd: 2, maxChangeUsd: 3,
    authentication: { mode: "api-key", envFile: path.join(f.root, "absent") } };
  assert.equal(readHost("paid", { schemaVersion: 4, proofLevel: "receipt-only", reviewer, apiKeyFailover }), null);
  if (process.platform !== "win32") {
    for (const name of ["direct", "paid"]) {
      const file = path.join(f.root, name + ".json");
      const hostConfiguration = { file, sha256: sha256(readFileSync(file)) };
      const finish = () => verifyReviewHostHarness({ directReviewer: true, proofLevel: "receipt-only" },
        { hostConfiguration, excluded: [f.repo] });
      chmodSync(file, 0o644);
      assert.equal(finish(), null);
      chmodSync(file, 0o620);
      assert.throws(finish, /untrusted/);
    }
  }
  assert.throws(() => readHost("invalid-paid", { schemaVersion: 4, reviewer, apiKeyFailover: { ...apiKeyFailover, maxRunUsd: 0 } }));
  assert.throws(() => readHost("mixed-accounting", { schemaVersion: 4, reviewer, maxBudgetUsd: 0.25 }), /Direct-CLI host configuration/);
});

test("host-owned CLI and MCP harnesses both seal the committed SHA and fail closed on mismatch", async (t) => {
  const f = fixture(t);
  const plan = f.save("Freeze plan");
  const checkout = path.join(f.root, "harness-checkout");
  const linked = path.join(f.root, "linked-checkout");
  f.git("worktree", "add", "--detach", linked, plan);
  f.git("clone", "--no-local", "--no-checkout", f.repo, checkout);
  configureFixtureGit(checkout);
  const cloneGit = (...args) => execFileSync((process.platform === "win32" ? "git" : "/usr/bin/git"), ["-C", checkout, ...args], { stdio: "ignore" });
  cloneGit("checkout", "--detach", plan);
  if (process.platform === 'win32') {
    await assert.rejects(deliveryCommand('run-harness', { ...f, plan, checkout, candidate: plan }), /requires a POSIX host/);
    return;
  }
  const directHost = { schemaVersion: 3, reviewer: { client: "claude", model: "claude-fixture" }, maxBudgetUsd: 0.25 };
  for (const [name, kind, hostSettings] of [
    ["cli", "cli", { schemaVersion: 1 }],
    ["mcp", "mcp", { schemaVersion: 1 }],
    ["direct-cli", "cli", directHost],
  ]) {
    const adapter = path.join(f.root, name + "-adapter");
    const output = path.join(f.root, name + "-result.json");
    const id = "fixture-" + name;
    writeFileSync(adapter, `#!/usr/bin/python3
import json
import os
import sys
from datetime import datetime, timezone
def result(candidate):
    assert os.getcwd() == os.environ["HARNESS_CHECKOUT"]
    assert os.path.isdir(".git")
    if "--fixture-mutate" in sys.argv:
        with open("unexpected.txt", "w") as file:
            file.write("synthetic checkout change")
    return {"schemaVersion": 1, "harnessId": ${JSON.stringify(id)}, "candidate": candidate,
        "verdict": "pass", "findings": [], "observedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")}
def send(value):
    print(json.dumps(value), flush=True)
` + (kind === "cli" ?
      "send(result(sys.argv[-1]))\n" :
      `for line in sys.stdin:
    request = json.loads(line)
    if request.get("id") == 1:
        send({"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{}}}})
    if request.get("id") == 2:
        assert request["params"]["arguments"]["checkout"] == os.getcwd()
        send({"jsonrpc":"2.0","id":2,"result":{"structuredContent":result(request["params"]["arguments"]["candidate"])}})
`), { mode: 0o700 });
    const binding = { id, kind, executable: adapter, executableSha256: sha256(readFileSync(adapter)), args: [],
      timeoutMs: 3000, maxAgeMs: 60000, exposure: "local-only", ...(kind === "mcp" ? { tool: "fixture_review" } : {}) };
    const host = JSON.stringify({ ...hostSettings, localHarness: binding });
    const file = path.join(f.root, name + "-host.json");
    writeFileSync(file, host, { mode: 0o600 });
    const hostConfiguration = { file, sha256: sha256(host) };
    const grant = { verified: true, reference: "grant", kind: "local-candidate-harness", policyRevision: f.parent,
      change, candidate: plan, harnessId: id, checkout, exposure: "local-only", exposureVerified: true, configurationSha256: hostConfiguration.sha256 };
    const params = { ...f, plan, checkout, candidate: plan, hostConfiguration, output, grant };
    await assert.rejects(deliveryCommand("run-harness", { ...params, checkout: linked, grant: { ...grant, checkout: linked } }),
      /standalone detached clone/);
    cloneGit("checkout", "-b", "attached-" + name, plan);
    await assert.rejects(deliveryCommand("run-harness", params), /detached gate checkout/);
    cloneGit("checkout", "--detach", f.parent);
    await assert.rejects(deliveryCommand("run-harness", params), /HEAD changed/);
    cloneGit("checkout", "--detach", plan);
    const aiOutput = path.join(f.root, name + "-ai-result.json");
    const aiHost = JSON.stringify({ ...hostSettings, localHarness: { ...binding,
      aiRole: { client: "codex", provider: "openai", model: "fixture-model", reasoningEffort: "high",
        executable: { path: adapter, sha256: binding.executableSha256 } } } });
    const aiPin = { file, sha256: sha256(aiHost) };
    writeFileSync(file, aiHost);
    await assert.rejects(deliveryCommand("run-harness", { ...params, hostConfiguration: aiPin,
      grant: { ...grant, configurationSha256: aiPin.sha256 }, output: aiOutput }), /effective binding adapter/);
    assert.equal(existsSync(aiOutput), false);
    writeFileSync(file, host);
    const dirty = path.join(checkout, "dirty.txt");
    writeFileSync(dirty, "synthetic local change");
    await assert.rejects(deliveryCommand("run-harness", params), /Dirty checkout/);
    rmSync(dirty);
    assert.equal(existsSync(output), false);
    const dirtyHost = JSON.stringify({ ...hostSettings, localHarness: { ...binding, args: ["--fixture-mutate"] } });
    const dirtyPin = { file, sha256: sha256(dirtyHost) };
    const dirtyOutput = path.join(f.root, name + "-dirty-result.json");
    writeFileSync(file, dirtyHost);
    await assert.rejects(deliveryCommand("run-harness", { ...params, hostConfiguration: dirtyPin,
      grant: { ...grant, configurationSha256: dirtyPin.sha256 }, output: dirtyOutput }), /Dirty checkout/);
    assert.equal(readFileSync(dirtyOutput).length, 0);
    rmSync(path.join(checkout, "unexpected.txt"));
    if (hostSettings.schemaVersion === 3) {
      const invalidHost = JSON.stringify({ ...hostSettings, localHarness: binding, maxBudgetUsd: 0 });
      const invalidPin = { file, sha256: sha256(invalidHost) };
      writeFileSync(file, invalidHost);
      await assert.rejects(deliveryCommand("run-harness", { ...params, hostConfiguration: invalidPin,
        grant: { ...grant, configurationSha256: invalidPin.sha256 } }), /bounded per-session reviewer cost/);
      assert.equal(existsSync(output), false);
    }
    writeFileSync(file, host);
    const retained = await deliveryCommand("run-harness", params);
    assert.equal(retained.verdict, "pass");
    const sealed = JSON.parse(readFileSync(retained.harness.file));
    assert.deepEqual([sealed.schemaVersion, sealed.harnessId, sealed.candidate, sealed.configurationSha256, sealed.executableSha256],
      [2, id, plan, hostConfiguration.sha256, binding.executableSha256]);
    const readback = { hostConfiguration, harness: retained.harness, candidate: plan, excluded: [f.repo, checkout] };
    assert.equal(verifyLocalHarness(readback).sha256, retained.harness.sha256);
    assert.throws(() => verifyLocalHarness({ ...readback, candidate: f.parent }), /SHA mismatch/);
    assert.throws(() => verifyLocalHarness({ ...readback, harness: { ...retained.harness, sha256: "0".repeat(64) } }), /SHA-256 mismatch/);
    assert.throws(() => verifyLocalHarness({ ...readback, now: Date.now() + 61000 }), /timestamp/);
    await assert.rejects(deliveryCommand("run-harness", params), /EEXIST/);
    writeFileSync(adapter, "#!/bin/sh\nexit 0\n");
    assert.throws(() => verifyLocalHarness(readback), /executable pin drift/);
    await assert.rejects(deliveryCommand("run-harness", params), /executable pin drift/);
  }
});

function candidateExportFixture(t) {
  const f = fixture(t, true, true);
  const plan = f.save("Freeze plan");
  f.write("source.txt", "Candidate\n");
  const target = f.save("Source");
  f.write("gate.json", '{"passed":true}\n');
  const context = policyContext({ ...f, plan });
  const receipt = path.join(f.root, "output");
  const worker = { schemaVersion: 1,
    identity: { attempt: "attempt-1", predecessor: null, role: "reviewer", change, group: "1", task: "1.1", action: "1.1",
      workspace: f.repo, plan, planDigest: context.planDigest, candidate: target, inputs: context.inputs, implementerSession: "implementer" },
    outcome: "Review the candidate", acceptance: ["All gates passed"], scope: ["source.txt"], nonGoals: ["Publish"],
    authority: { orchestrator: "owner", writer: "owner", authorSession: "owner", approvalReference: "plan", executionReference: "execution" },
    restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers", "read-only"],
    budget: { limit: 20, unit: "minutes" }, stop: "Out of scope", evidenceRoots: [receipt],
    requiredEvidence: ["native.txt", "lifecycle.jsonl"], mutablePaths: [] };
  const diff = changedEntries(f.repo, f.parent, target, tree(f.repo, f.parent), tree(f.repo, target), change).diff;
  const request = { schemaVersion: 1, mode: "candidate", session: "10000000-2000-4000-8000-000000000000", worker,
    policy: { parent: f.parent, target: f.parent },
    snapshot: { base: f.parent, target, plan, planDigest: context.planDigest, diffSha256: sha256(diff),
      gates: [{ command: "gate", commit: target, exitCode: 0, evidence: "gate.json" }] },
    attachments: { "gate.json": sha256(readFileSync(path.join(f.repo, "gate.json"))) }, limits: { diffBytes: 16384 } };
  return { f, plan, target, context, worker, diff, request };
}

async function candidateReviewerFixture(t, root) {
  const paths = Object.fromEntries(["request", "expect", "host", "export", "output", "admission.json"]
    .map((name) => [name, path.join(root, name)]));
  const bin = path.join(root, "bin");
  mkdirSync(bin, { mode: 0o700 });
  if (process.platform === "win32") {
    writeFileSync(path.join(root, "fixture.cjs"), "if (process.argv.includes('--help')) console.log('--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools'); else process.exitCode = 91;\n");
    await buildWindowsReviewFixture(bin, "claude");
  } else {
    const fake = path.join(bin, "claude");
    const python = fixturePythonPath();
    writeFileSync(fake, `#!${python} -I
import sys
if '--version' in sys.argv: print('2.1.330 (Claude Code)')
elif '--help' in sys.argv: print('--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools')
else: sys.exit(91)
`, { mode: 0o700 });
  }
  const originalPath = process.env.PATH;
  process.env.PATH = bin + path.delimiter + originalPath;
  t.after(() => { process.env.PATH = originalPath; });
  const config = { schemaVersion: 3, reviewer: { client: "claude", model: "claude-fixture",
    timeoutMs: process.platform === "win32" ? 15000 : 4000 }, maxBudgetUsd: 0.25 };
  const admissionFile = paths["admission.json"];
  const writeAdmission = (value) => writeFileSync(admissionFile, jsonBytes(value), { mode: 0o600 });
  return { paths, config, admissionFile, writeAdmission };
}

function candidateAdmission(f, ledger, configurationSha256, requestSha256) {
  return { schemaVersion: 1, phase: "execution", ledger, configurationSha256,
    phaseGrant: { kind: "contained-review-phase", verified: true, reference: "phase-grant", change,
      policyRevision: f.parent, phase: "execution", requestSha256, authorityReference: "execution" } };
}

const neverRuntime = () => assert.fail("Offline command reached the reviewer runtime");

test("candidate export includes custom artifacts and omits reserved vault preimages and postimages", async (t) => {
  const { f, plan, target, context, worker, diff, request } = candidateExportFixture(t);
  assert.doesNotMatch(diff, /External readback vault|Reserved planning file/);
  const prepared = await buildExport(request);
  assert.ok(prepared.files.has("plan/" + dir + "/adr/0001-decision.md"));
  assert.ok([...prepared.files.keys()].every((name) => !name.includes("/evidence/") && !name.endsWith("/.private")));
  const approved = { ...request, fileAcceptance: [{ packet: 1, path: "source.txt", criterion: "Candidate text is checked" }] };
  await buildExport(approved);
  await assert.rejects(buildExport({ ...approved, fileAcceptance: [{ ...approved.fileAcceptance[0], packet: 2 }] }), /outside its packet/);
  await assert.rejects(buildExport({ ...request, policy: undefined }), /inventory|binding/i);
  assert.equal(reviewGit(f.repo, "rev-parse", "HEAD").toString().trim(), target);
  const { paths, config, admissionFile, writeAdmission } = await candidateReviewerFixture(t, f.root);
  const bytes = jsonBytes(request);
  writeFileSync(paths.request, bytes);
  const checkArguments = ["--request", paths.request, "--expect", paths.expect, "--export", paths.export, "--host-config", paths.host];
  const data = jsonBytes(config);
  writeFileSync(paths.host, data, { mode: 0o600 });
  const binding = { schemaVersion: 2, requestSha256: sha256(bytes), exportSha256: null,
    configurationSha256: sha256(data), model: config.reviewer.model };
  writeFileSync(paths.expect, jsonBytes(binding), { mode: 0o600 });
  const preflight = await reviewCommand(["--prepare", ...checkArguments], neverRuntime);
  Object.assign(binding, preflight);
  writeFileSync(paths.expect, jsonBytes(binding));
  assert.equal((await reviewCommand(["--check", ...checkArguments], neverRuntime)).runtime.client, "claude");
  const ledger = path.join(f.root, "ledger");
  mkdirSync(ledger, { mode: 0o700 });
  const admission = candidateAdmission(f, ledger, binding.configurationSha256, binding.requestSha256);
  const admissionArgs = [...checkArguments, "--admission", admissionFile];
  const liveArgs = ["--mode", "candidate", ...admissionArgs, "--output", paths.output];
  writeAdmission({ ...admission, configurationSha256: "0".repeat(64) });
  await assert.rejects(reviewCommand(liveArgs, neverRuntime), /Trusted host.json configuration pin/);
  writeAdmission(admission);
  const offline = await reviewCommand(["--check", ...admissionArgs], neverRuntime);
  assert.equal(offline.admission, "auto-approved");
  assert.equal(offline.scope.upperUsdMicros, offline.packets * 250_000);
  assert.equal(readdirSync(ledger).length, 0);
  writeAdmission({ ...admission, caps: { maxTotalUsd: 0.000001 } });
  await assert.rejects(reviewCommand(liveArgs, neverRuntime), /cost cap/);
  writeAdmission(admission);
  const failed = await reviewCommand(liveArgs);
  assert.equal(failed.phase, "client-failed");
  assert.match(readdirSync(path.join(ledger, change))[0], /^[a-f0-9]{64}\.json$/);
  await assert.rejects(reviewCommand([...liveArgs.slice(0,-1), path.join(f.root,"missing-output")]), /Output|output/);
  binding.configurationSha256 = "0".repeat(64);
  writeFileSync(paths.expect, jsonBytes(binding));
  await assert.rejects(reviewCommand(["--check", ...checkArguments], neverRuntime), /configuration pin differs/);

  const archive = `openspec/changes/archive/2026-11-25-${change}`;
  mkdirSync(path.join(f.repo, "openspec/changes/archive"));
  renameSync(path.join(f.repo, dir), path.join(f.repo, archive));
  const archiveReceipt = archive + "/evidence/record.json";
  const receiptBytes = '{"verified":"synthetic retained receipt"}\n';
  f.write(archiveReceipt, receiptBytes);
  rmSync(path.join(f.repo, "gate.json"));
  const closure = f.save("Record-only archive");
  f.write("gate.json", '{"passed":true}\n');
  const closureDiff = changedEntries(f.repo, target, closure, tree(f.repo, target), tree(f.repo, closure), change).diff;
  const closureRequest = { ...request, worker: { ...worker, identity: { ...worker.identity, candidate: closure } },
    snapshot: { base: target, target: closure, plan, planDigest: context.planDigest, diffSha256: sha256(closureDiff),
      archiveEvidence: { [archiveReceipt]: sha256(receiptBytes) },
      gates: [{ command: "archive gate", commit: closure, exitCode: 0, evidence: "gate.json" }] } };
  const archived = await buildExport(closureRequest);
  assert.ok(archived.files.has("target/" + archive + "/adr/0001-decision.md"));
  assert.ok(!archived.files.has("target/" + archiveReceipt));
  await assert.rejects(buildExport({ ...closureRequest, snapshot: { ...closureRequest.snapshot, archiveEvidence: {} } }),
    /Unexpected archive addition/);
});

test("configured reviewer requires an independent seal before offline or live admission", async (t) => {
  const { f, target, request } = candidateExportFixture(t);
  const { paths, config, admissionFile, writeAdmission } = await candidateReviewerFixture(t, f.root);
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  const adapter = harnessBinding(f.root);
  const hostBytes = jsonBytes({ ...config, localHarness: adapter });
  const configurationSha256 = sha256(hostBytes);
  writeFileSync(paths.host, hostBytes, { mode: 0o600 });
  const seal = harnessSeal(f.root, adapter, configurationSha256, target);
  const attached = readFileSync(seal.file);
  const name = "fixture-harness.json";
  const reviewed = { ...request, worker: { ...request.worker, identity: { ...request.worker.identity, attempt: "harness-attempt" },
    evidenceRoots: [path.join(f.root, "harness-output")] }, snapshot: { ...request.snapshot, harness: name },
    attachments: { ...request.attachments, [name]: sha256(attached) } };
  const exportPath = path.join(f.root, "harness-export");
  const args = ["--request", paths.request, "--expect", paths.expect, "--export", exportPath, "--host-config", paths.host];
  const nextOutput = path.join(f.root, "harness-output");
  const live = ["--mode", "candidate", ...args, "--output", nextOutput, "--admission", admissionFile];
  const expect = { schemaVersion: 2, model: config.reviewer.model, configurationSha256, requestSha256: sha256(jsonBytes(reviewed)), exportSha256: null };
  const retain = (harness) => writeFileSync(paths.expect, jsonBytes({ ...expect, harness }), { mode: 0o600 });
  writeFileSync(paths.request, jsonBytes(reviewed));
  f.write(name, attached);
  retain(undefined);
  await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /Missing independent host-retained/);

  const copied = { file: path.join(f.repo, name), sha256: seal.sha256 };
  retain(copied);
  await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /private host-retained seal outside/);
  retain(seal);
  const setExpectationAccess = (publicRead) => {
    if (process.platform !== "win32") return chmodSync(paths.expect, publicRead ? 0o644 : 0o600);
    const icacls = path.join(process.env.SystemRoot, "System32", "icacls.exe");
    const permissions = publicRead ? ["/grant", "*S-1-1-0:(RX)"] : ["/remove:g", "*S-1-1-0"];
    execFileSync(icacls, [path.toNamespacedPath(paths.expect), ...permissions]);
  };
  setExpectationAccess(true);
  try {
    await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /Untrusted configuration ownership/);
  } finally {
    setExpectationAccess(false);
  }

  retain({ ...seal, sha256: "0".repeat(64) });
  await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /seal SHA-256 mismatch/);

  const wrongSealRoot = path.join(f.root, "wrong-seal");
  mkdirSync(wrongSealRoot, { mode: 0o700 });
  const mismatched = harnessSeal(wrongSealRoot, adapter, configurationSha256, target, { executableSha256: "0".repeat(64) });
  retain(mismatched);
  await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /attachment differs/);
  const wrongBytes = readFileSync(mismatched.file);
  const wrongRequest = { ...reviewed, attachments: { ...reviewed.attachments, [name]: sha256(wrongBytes) } };
  f.write(name, wrongBytes);
  writeFileSync(paths.request, jsonBytes(wrongRequest));
  expect.requestSha256 = sha256(jsonBytes(wrongRequest));
  retain(mismatched);
  await assert.rejects(reviewCommand(["--prepare", ...args], neverRuntime), /seal provenance/);

  f.write(name, attached);
  writeFileSync(paths.request, jsonBytes(reviewed));
  expect.requestSha256 = sha256(jsonBytes(reviewed));
  retain(seal);
  const prepared = await reviewCommand(["--prepare", ...args], neverRuntime);
  Object.assign(expect, prepared);
  retain(seal);
  assert.equal((await reviewCommand(["--check", ...args], neverRuntime)).exportSha256, prepared.exportSha256);
  assert.ok(!readFileSync(path.join(exportPath, "files/context", name)).includes(seal.file));
  retain(undefined);
  await assert.rejects(reviewCommand(live, neverRuntime), /Missing independent host-retained/);
  retain(seal);
  const executableBytes = readFileSync(adapter.executable);
  writeFileSync(adapter.executable, "#!/bin/sh\nexit 0\n");
  await assert.rejects(reviewCommand(live, neverRuntime), /executable pin drift/);
  writeFileSync(adapter.executable, executableBytes);
  const configuredLedger = path.join(f.root, "configured-ledger");
  mkdirSync(configuredLedger, { mode: 0o700 });
  writeAdmission(candidateAdmission(f, configuredLedger, configurationSha256, expect.requestSha256));
  assert.equal((await reviewCommand(live)).phase, "client-failed");
});

test("normal finish-readiness replays the original contained result and gates the change child", (t) => finishReadinessFixture(t));

test("delivery admission requires the independent expectation to match the configured harness", (t) => finishReadinessFixture(t, true));

async function finishReadinessFixture(t, configured = false) {
  const { fixture, own, current, currentSpec } = await import("./delivery-runtime-setup.mjs");
  const { gateFixture, containedHandover } = await import("./delivery-runtime-fixtures.mjs");
  const f = await withPrivateFixtureParent(t, () => fixture(t, { lowTouch: true }));
  await f.write(f.workspace, "widget.txt", "new");
  await f.write(f.workspace, current, currentSpec);
  const reviewedParent = f.commit(f.workspace, "Implement and promote specs");
  const parentGates = await gateFixture(f, reviewedParent, "reviewed-parent");
  const reviewer = path.join(f.root, "isolated-review");
  f.git(f.repo, "worktree", "add", "--detach", reviewer, reviewedParent);
  const file = path.join(f.root, "host.json");
  const localHarness = configured ? harnessBinding(f.root) : null;
  const config = JSON.stringify({ schemaVersion: 1, localHarness });
  writeFileSync(file, config, { mode: 0o600 });
  const hostConfiguration = { file, sha256: sha256(config) };
  const harness = configured ? harnessSeal(f.root, localHarness, hostConfiguration.sha256, reviewedParent) : undefined;
  const handover = await containedHandover(f, reviewer, reviewedParent, parentGates, "parent-review", {
    configurationSha256: hostConfiguration.sha256, goalDigest: f.planDigest, harness,
  });
  const tasksFile = path.join(f.workspace, own, "tasks.md");
  writeFileSync(tasksFile, readFileSync(tasksFile, "utf8").replace("[ ] 1.1", "[x] 1.1"));
  const head = f.commit(f.workspace, "Record accepted native task");
  const childGates = await gateFixture(f, head, "acceptance-child");
  const run = { ...f.request, deliveryPhase: "result", head, handover, hostConfiguration, harness,
    gateRun: parentGates.gateRun, attempt: { id: "parent-review" },
    taskCompletion: { reviewedParent, childGate: childGates.gateRun } };
  const accepted = (await f.run("finish-readiness", run)).value;
  assert.equal(accepted.ready, true, JSON.stringify(accepted));
  assert.deepEqual(accepted.taskCompletion, { reviewedParent, acceptanceChild: head, taskIds: ["1.1"] });
  assert.equal(accepted.gateReference, childGates.captured.value.wrapperSha256);
  assert.equal(accepted.reviewedGateReference, parentGates.captured.value.wrapperSha256);
  const status = (await f.run("status", run)).value;
  assert.equal(status.state, "finish-ready", JSON.stringify(status));
  assert.equal(status.candidateSha, head);
  const wrong = (await f.run("finish-readiness", { ...run, taskCompletion: { ...run.taskCompletion, childGate: parentGates.gateRun } })).value;
  assert.equal(wrong.ready, false);
  const stale = (await f.run("finish-readiness", { ...run, taskCompletion: undefined })).value;
  assert.equal(stale.ready, false);
  if (configured) {
    const missing = (await f.run("finish-readiness", { ...run, harness: undefined })).value;
    assert.equal(missing.ready, false);
    const expect = JSON.parse(readFileSync(handover.expect));
    delete expect.harness;
    const bytes = jsonBytes(expect);
    chmodSync(handover.expect, 0o600);
    writeFileSync(handover.expect, bytes);
    const unbound = (await f.run("finish-readiness", { ...run, handover: { ...handover, expectFileSha256: sha256(bytes) } })).value;
    assert.equal(unbound.ready, false);
  }
}
