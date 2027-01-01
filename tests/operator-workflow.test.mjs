import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { chmod, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-cli.mjs";
import { stableJson } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { planningWorktree } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { cardDisplay, readShortAuthority, recordCard, recordReply, rebindContentAuthority } from "../skills/software-development/openspec-delivery/scripts/operator-records.mjs";
import { operatorStatus } from "../skills/software-development/openspec-delivery/scripts/operator-status.mjs";
import { startConvergenceReview, convergencePacket, acceptConvergenceReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs";
import { boundary, change, fixture, own, twoGroupGuidance } from "./delivery-runtime-setup.mjs";
import { buildExclusiveFixture, containedHandover, gateFixture, workerRequest } from "./delivery-runtime-fixtures.mjs";
import { roleQualificationBinding } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-bindings.mjs";
import { integratedContractPolicy, verifyDelegatedAssignment, delegatedRestrictions, delegatedAuthority } from "../skills/software-development/openspec-delivery/scripts/delivery-control.mjs";

const cardEpoch = Date.now() - 30 * 60_000;
const cardTime = (minutes) => new Date(cardEpoch + minutes * 60_000).toISOString();

async function sealedFixture(root, name, record) {
  const file = path.join(root, name + ".json");
  const source = JSON.stringify(record);
  await writeFile(file, source);
  return { file, sha256: sha256(source) };
}

async function operatorFixture(t, optedIn = true, inspectDraft, staged = false, exclusive = false) {
  let freeze;
  let proposalRequest;
  const f = await fixture(t, { proposeToFreeze: optedIn, staged, exclusive, beforeFreeze: async ({ root, repo, workspace, base, run, draft }) => {
    const verified = { verified: true, reference: "retained:operator-fixture" };
    const proposal = { ...verified, kind: "short-proposal", phase: "assess", goal: "Deliver the widget" };
    const validation = await sealedFixture(root, "validation", { ...verified, change, policyRevision: base,
      inputs: draft.context.inputs, nativeReady: true, strictExitCode: 0, metadataExitCode: 0,
      issueReference: verified.reference });
    const request = { repo, workspace, change, parent: base, target: base, proposal, validation,
      selection: { revision: base, reference: verified.reference, preExecutionReview: false, continuousGoal: false },
      deliveryBoundary: { ...boundary, stagedAuthority: staged },
      baseline: { ...verified, head: base, upstreamVerified: true },
      issue: { ...verified, change, bound: true },
      planningGrant: { ...verified, workspace, change, policyRevision: base, commits: true, stopReached: false,
        write: true, validate: true, minutes: 20, minutesUsed: 1, corrections: 1, stop: "Frozen plan" } };
    proposalRequest = request;
    const decision = (await run("proposal", request)).value;
    assert.equal(decision.action, optedIn ? "freeze-ready" : "stop", JSON.stringify(decision));
    if (!optedIn) assert.equal(decision.reason, "UNCOMMITTED_DRAFT_BOUNDARY");
    assert.equal((await run("proposal", { ...request, restrictions: { noCommits: true } })).value.reason, "UNCOMMITTED_DRAFT_BOUNDARY");
    if (optedIn) assert.equal((await run("proposal", { ...request, planningGrant: undefined })).value.reason, "PLAN_COMMIT_AUTHORITY_PENDING");
    assert.equal((await run("proposal", { ...request, proposal: { ...proposal, kind: "goal-draft" } })).value.reason, "APPROACH_REVIEW_PENDING");
    assert.equal((await run("proposal", { ...request, validation: { ...validation, sha256: "0".repeat(64) } })).value.reason, "PLANNING_OBSERVATIONS_UNVERIFIED");
    const note = path.join(root, "goal.md");
    await writeFile(note, proposal.goal);
    const prepared = await run("proposal", { ...request, proposal: { ...proposal, phase: "prepare", note, goal: undefined } });
    assert.equal(prepared.value.workspace.action, "reuse", prepared.stdout);
    await inspectDraft?.({ root, workspace, draft, request, run });
    freeze = await sealedFixture(root, "freeze", decision);
  } });
  const records = path.join(f.root, "operator-records");
  await mkdir(records, { mode: 0o700 });
  const roleBindings = {};
  const roles = {};
  for (const role of ["implementer", "reviewer"]) {
    const binding = { role, verified: true, reference: `qualified:${role}`, route: "terminal-adapter",
      readOnly: role === "reviewer" };
    roleBindings[role] = await sealedFixture(f.root, role, binding);
    roles[role] = { ...binding, bindingSha256: roleBindings[role].sha256 };
  }
  const repositoryObservation = { verified: true, reference: "retained:repository", repo: f.repo, repository: "example/fixture" };
  const operator = { records, thread: "fixture-thread", operator: "operator", card: "first-card",
    displayedAt: cardTime(0), expiresAt: cardTime(60) };
  const cardSummary = { outcome: f.contract.outcome, gates: f.contract.gates, exclusions: f.contract.nonGoals,
    restrictions: { ...f.request.restrictions, noCommits: true, keepWorktree: true }, local: {
      budgets: f.contract.budgets, stop: f.contract.localAuthority.stop, commits: true, roles } };
  if (staged) {
    cardSummary.restrictions.group = "1";
    cardSummary.local.eligibleGroups = ["1"];
    cardSummary.local.budget = { limit: 15, unit: "minutes" };
  }
  const request = { ...f.request, approval: undefined, grant: undefined, freeze, roleBindings,
    repositoryObservation, cardSummary, operator,
    ...(staged && { cardScope: { verified: true, reference: "retained:task-guidance", planDigest: f.planDigest, summary: cardSummary } }) };
  const runtime = exclusive ? await buildExclusiveFixture(f, { workerRequest, containedHandover }) : null;
  return { ...f, records, request, operator, proposalRequest, runtime };
}

async function displayCard(f, turnId = "display-turn") {
  const preview = await f.run("approval-card", f.request);
  assert.equal(preview.status, 0, preview.stdout);
  const turn = { verified: true, reference: "conversation:display", id: turnId, kind: "display",
    operator: f.operator.operator, thread: f.operator.thread, card: f.operator.card,
    at: f.operator.displayedAt, displaySha256: preview.value.displaySha256 };
  const displayed = await f.run("record-approval-card", { ...f.request, operator: { ...f.operator, turn } });
  assert.equal(displayed.status, 0, displayed.stdout);
  return displayed.value;
}

function shortReply(f, card, text = "approve and run", update = {}) {
  const at = cardTime(3);
  return { ...f.request, operator: { ...f.operator, cardSha256: card.sha256, turn: {
    verified: true, reference: "conversation:reply", id: "reply-turn", kind: "reply", text, at,
    operator: f.operator.operator, thread: f.operator.thread, immediate: true,
    inReplyTo: "display-turn", ...update,
  } } };
}

test("prospective policy leaves inherited changes at the uncommitted boundary", async (t) => {
  await t.test("integrated contract selects exclusive workers only from unambiguous active markers", () => {
    const marker = "<!-- openspec-worker-runtime: exclusive -->";
    const source = ["<!-- openspec-delivery-mode: goal-first -->", marker, "~~~", marker, "~~~"].join("\n");
    const policy = integratedContractPolicy(source, true, "base", "main", { "AGENTS.md": sha256(source) });
    assert.equal(policy.goalFirstOptIn, true);
    assert.equal(policy.delegatedRuntime, true);
    assert.equal(policy.contractMarkers.length, 2);
    assert.equal(integratedContractPolicy(source, false, "base", "main", {}).delegatedRuntime, false);
    assert.throws(() => integratedContractPolicy(source + "\n" + marker, true, "base", "main", {}), /Ambiguous/);
  });
  const f = await operatorFixture(t, false, async ({ request, workspace, run }) => {
    const file = path.join(workspace, "AGENTS.md");
    const original = await readFile(file, "utf8");
    await writeFile(file, original + "\n<!-- openspec-proposal: propose-to-freeze -->\n");
    const selfAdoption = await run("proposal", { ...request, declaredContractPaths: ["AGENTS.md"] });
    assert.equal(selfAdoption.value.reason, "UNCOMMITTED_DRAFT_BOUNDARY", selfAdoption.stdout);
    await writeFile(file, original);
  });
  assert.equal(f.policy.proposeToFreeze, false);
  assert.match((await f.run("approval-card", f.request)).value.error, /Integrated plan parent/);
});

test("current operator guides name the packaged routes and the exact workspace-scoped Codex launcher", async () => {
  const guide = await readFile(new URL("../docs/openspec-workflow.md", import.meta.url), "utf8");
  const operator = await readFile(new URL("../skills/software-development/openspec-delivery/references/operator-workflow.md", import.meta.url), "utf8");
  const launch = 'codex --approve-for-me -C "$change_worktree" --add-dir "$change_records"';
  for (const source of [guide, operator]) {
    assert.ok(source.includes(launch));
    assert.match(source, /workspace-write with automatic approval review/);
    assert.match(source, /\$openspec-next inspect <full-name>/);
    assert.match(source, /HANDOFF_ACK/);
  }
  for (const command of ["proposal", "approval-card", "record-approval-card", "approval-reply", "status", "checkpoint-relay"]) {
    assert.ok(operator.includes(`node "$delivery_runtime" ${command} --input "$request" --json`));
  }
  assert.match(operator, /handover-write\.mjs/);
  assert.match(operator, /--read-decision/);
  assert.match(operator, /under 900 characters, or at most\s+650/);
  assert.match(operator, /separate approval, local grant or finish\s+authority/);
});

test("short proposal replays pinned charter convergence with grounded corrections and a finite ledger", async (t) => {
  await operatorFixture(t, true, async ({ root, workspace, draft, request, run }) => {
    const verifier = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs", import.meta.url));
    const verifierSha256 = sha256(await readFile(verifier));
    const verified = { verified: true, reference: "retained:charter" };
    const binding = { route: "terminal-adapter", qualified: true, independent: true, readOnly: true,
      client: "codex", model: "fixture-reviewer", permissions: ["read"] };
    const record = startConvergenceReview({ change, goal: request.proposal.goal, charter: {
      clauses: ["goal"], boundaries: ["execution"], tasks: ["1.1"], gates: ["widget"],
    }, binding, passRule: "charter-v1", budget: 1 });
    const inputs = draft.context.inputs;
    const packetHashes = { fixture: "a".repeat(64) };
    const packet = convergencePacket({ record, inputs, packetHashes, authorSession: "author", reviewerSession: "review-1" });
    const finding = { id: "F1", severity: "Medium", path: `${own}/proposal.md`, line: 1,
      impact: "Missing detail", trigger: "Local load", remedy: "Clarify input", clause: "goal" };
    const review = { identity: packet.identity, readOnly: true, reference: "retained:review-1",
      verdict: "Verdict: Findings", findings: [finding], observations: [], coverageLimitations: [], ledgerChecks: [] };
    const first = { record, packet, review, currentInputs: inputs, currentPacketHashes: packetHashes, recordIntegrityVerified: true };
    const entry = { ...request, selection: { ...request.selection, preExecutionReview: true, approachConvergence: true },
      orchestrationAvailable: true, planningGrant: { ...request.planningGrant, review: true, reviewBinding: binding,
        paths: [`${own}/proposal.md`, `${own}/design.md`] },
      charter: { verifier, verifierSha256, inventory: { ...verified, match: true, verifierSha256 },
        observation: await sealedFixture(root, "blocked-charter", first) } };
    assert.equal((await run("proposal", entry)).value.reason, "APPROACH_REVIEW_PENDING");
    const correction = { preflight: true, launchFailures: 0, repeated: false, contradictory: false,
      drift: false, validation: "pass", finding: { id: finding.id, classification: "routine", inputs,
        paths: [finding.path], evidence: review.reference, remedy: finding.remedy } };
    const retry = { ...entry, proposal: { ...entry.proposal, phase: "correct" }, correction };
    const admitted = await run("proposal", retry);
    assert.equal(admitted.value.action, "apply-validate-review", admitted.stdout);
    assert.equal(admitted.value.cumulativeCycles, 1);
    assert.equal((await run("proposal", { ...retry, correction: { ...correction, launchFailures: 2 } })).value.action, "stop");
    const crossed = await run("proposal", { ...retry,
      planningGrant: { ...entry.planningGrant, reviewBinding: { ...binding, model: "crossed" } } });
    assert.match(crossed.value.detail, /fixed grant, goal or qualified reviewer/);
    await writeFile(path.join(workspace, own, "design.md"), "# Design\n\nUse local data.\n");
    assert.match((await run("proposal", entry)).value.detail, /input drift/);
    const amendedInputs = planningWorktree(workspace, change).inputs;
    const latest = acceptConvergenceReview(first).record;
    const revised = convergencePacket({ record: latest, inputs: amendedInputs, packetHashes, authorSession: "author",
      reviewerSession: "review-2", correction: { ...verified, beforeInputs: inputs, amendedInputs, strictExitCode: 0, metadataExitCode: 0 } });
    const second = { ...first, record: latest, packet: revised, currentInputs: amendedInputs,
      review: { ...review, identity: revised.identity, reference: "retained:review-2",
        ledgerChecks: [{ id: "F1", status: "persistent" }] } };
    const validation = await sealedFixture(root, "charter-validation", { ...verified, change,
      policyRevision: request.parent, inputs: amendedInputs, nativeReady: true, strictExitCode: 0,
      metadataExitCode: 0, issueReference: request.issue.reference });
    const exhausted = await run("proposal", { ...retry, validation,
      correction: { ...correction, finding: { ...correction.finding, inputs: amendedInputs } },
      charter: { ...entry.charter, observation: await sealedFixture(root, "exhausted-charter", second) } });
    assert.equal(exhausted.value.reason, "Correction budget exhausted", exhausted.stdout);
    const accepted = await run("proposal", { ...entry, validation, charter: { ...entry.charter,
      observation: await sealedFixture(root, "accepted-charter", { ...second, review: {
        ...second.review, verdict: "Verdict: No findings", findings: [], ledgerChecks: [
          { id: "F1", status: "resolved", disposition: "applied", evidence: validation.file, reReviewReference: "retained:review-2" },
        ],
      } }) } });
    assert.equal(accepted.value.action, "freeze-ready", accepted.stdout);
    await rm(path.join(workspace, own, "design.md"));
  });
});

test("brief-bound proposal seals before planning and continues only its reviewed frozen bytes", async (t) => {
  let sealed;
  let freezeRef;
  let reviewed;
  let records;
  const f = await fixture(t, { proposeToFinishReady: true, defaultWorkspace: true, beforeFreeze: async ({ root, repo, workspace, base, run, draft, contract }) => {
    records = path.join(root, "brief-records");
    await mkdir(records, { mode: 0o700 });
    const verified = { verified: true, reference: "retained:proposal" };
    const brief = { scope: ["openspec/specs", "widget.txt"], invariants: contract.invariants,
      nonGoals: contract.nonGoals, maxMinutes: 45, maxTotalUsd: 5 };
    const proposal = { ...verified, kind: "short-proposal", phase: "prepare", goal: contract.outcome, brief };
    const baseRequest = { repo, workspace, change, parent: base, target: base, proposal, briefRecords: records,
      selection: { revision: base, reference: "retained:policy", preExecutionReview: true, approachConvergence: true, continuousGoal: false },
      deliveryBoundary: boundary, declaredContractPaths: [], orchestrationAvailable: true,
      baseline: { ...verified, head: base, upstreamVerified: true }, issue: { ...verified, change, bound: true } };
    const prepared = (await run("proposal", { ...baseRequest, workspace: undefined })).value;
    assert.equal(prepared.workspace.workspace, workspace);
    assert.equal(prepared.action, "prepare-native-draft", JSON.stringify(prepared));
    sealed = prepared.briefSeal;
    const verifier = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs", import.meta.url));
    const verifierSha256 = sha256(await readFile(verifier));
    const binding = { route: "terminal-adapter", qualified: true, independent: true, readOnly: true,
      client: "codex", model: "fixture-reviewer", permissions: ["read"] };
    const record = startConvergenceReview({ change, goal: proposal.goal, charter: {
      clauses: ["goal"], boundaries: ["execution"], tasks: ["1.1"], gates: ["widget"],
    }, binding, passRule: "charter-v1", budget: 1 });
    const packetHashes = { fixture: "a".repeat(64) };
    const packet = convergencePacket({ record, inputs: draft.context.inputs, packetHashes,
      authorSession: "author", reviewerSession: "reviewer" });
    const review = { identity: packet.identity, readOnly: true, reference: "retained:review", verdict: "Verdict: No findings",
      findings: [], observations: [], coverageLimitations: [], ledgerChecks: [] };
    const observation = await sealedFixture(records, "charter", { record, packet, review, currentInputs: draft.context.inputs,
      currentPacketHashes: packetHashes, recordIntegrityVerified: true });
    const validation = await sealedFixture(records, "validation", { ...verified, change, policyRevision: base,
      inputs: draft.context.inputs, nativeReady: true, strictExitCode: 0, metadataExitCode: 0, issueReference: verified.reference });
    const assessment = { ...baseRequest, briefSeal: sealed, validation, proposal: { ...proposal, phase: "assess" },
      planningGrant: { ...verified, workspace, change, policyRevision: base, commits: true, stopReached: false,
        write: true, validate: true, review: true, reviewBinding: binding, paths: [`${own}/proposal.md`],
        minutes: 20, minutesUsed: 1, corrections: 1, stop: "Frozen plan" },
      charter: { verifier, verifierSha256, inventory: { ...verified, match: true, verifierSha256 }, observation } };
    const freeze = (await run("proposal", assessment)).value;
    assert.equal(freeze.action, "freeze-ready", JSON.stringify(freeze));
    reviewed = { action: "freeze-ready", reference: freeze.reviewReference, inputs: freeze.inputs, policy: "charter-v1" };
    freezeRef = await sealedFixture(records, "freeze", freeze);
  } });
  const briefBudget = await sealedFixture(records, "budget", { verified: true, reference: "retained:ledger", change,
    plan: f.plan, briefSha256: sealed.sha256, totalUsd: 1, minutesUsed: 2 });
  const request = { ...f.request, selection: { ...f.request.selection, preExecutionReview: true, approachConvergence: true },
    orchestrationAvailable: true, reviewAcceptance: reviewed, briefRecords: records, briefSeal: sealed, freeze: freezeRef, briefBudget };
  const continued = await f.run("brief-continue", request);
  assert.equal(continued.value.executionAuthorized, true, continued.stdout);
  assert.equal(continued.value.finishAuthorized, false);
  assert.match(continued.value.approval.contentDigest, /^[a-f0-9]{64}$/);
  const dispatch = await f.run("decision", { ...request, approval: continued.value.approval, grant: continued.value.grant });
  assert.equal(dispatch.value.action, "dispatch", dispatch.stdout);
  for (const command of ["approval-card", "record-approval-card", "approval-reply"]) {
    const rejected = await f.run(command, request);
    assert.notEqual(rejected.value.action, "dispatch", rejected.stdout);
    assert.match(JSON.stringify(rejected.value), /short approval cards/i);
  }
  const short = await f.run("decision", { ...request, shortDecision: {} });
  assert.equal(short.value.reason, "SHORT_AUTHORITY_UNVERIFIED", short.stdout);
  for (const changes of [{ briefSeal: undefined }, { approval: { ...continued.value.approval, reference: "forged" } },
    { grant: { ...continued.value.grant, maxTotalUsd: 999 } }]) {
    const rejected = await f.run("decision", { ...request, approval: continued.value.approval, grant: continued.value.grant, ...changes });
    assert.equal(rejected.value.reason, "BRIEF_AUTHORITY_UNVERIFIED", rejected.stdout);
  }
  const failedBudget = await sealedFixture(records, "exhausted-budget", { verified: true, reference: "retained:ledger", change,
    plan: f.plan, briefSha256: sealed.sha256, totalUsd: 5, minutesUsed: 2 });
  const stopped = await f.run("brief-continue", { ...request, briefBudget: failedBudget });
  assert.notEqual(stopped.value.executionAuthorized, true);
  f.git(f.repo, "commit", "--allow-empty", "-m", "New integrated parent");
  const parent = f.git(f.repo, "rev-parse", "HEAD");
  f.git(f.repo, "update-ref", "refs/remotes/origin/main", parent);
  f.git(f.workspace, "rebase", parent);
  const plan = f.git(f.workspace, "rev-parse", "HEAD");
  const base = { ...request, plan, parent, target: parent, selection: { ...request.selection, revision: parent },
    preflight: { ...request.preflight, live: { ...request.preflight.live, head: parent },
      checkpoint: { ...request.preflight.checkpoint, head: parent, policyRevision: parent } } };
  const current = (await f.run("policy", base)).value;
  const rebased = { ...base, observed: { ...base.observed, plan, planDigest: current.planDigest } };
  const identity = { change, workspace: f.workspace, plan, planDigest: current.planDigest };
  const rebound = rebindContentAuthority({ repo: f.repo, target: parent, identity, policyRevision: parent,
    approval: continued.value.approval, grant: continued.value.grant });
  for (const authority of [{ approval: continued.value.approval, grant: continued.value.grant }, rebound]) {
    const decision = await f.run("decision", { ...rebased, ...authority });
    assert.equal(decision.value.action, "dispatch", decision.stdout);
  }
});

test("strict proposal review accepts matching evidence and rejects a crossed approach policy", async (t) => {
  await operatorFixture(t, true, async ({ draft, request, run }) => {
    const reviewed = { ...request, proposal: { ...request.proposal, review: true } };
    const review = { action: "freeze-ready", inputs: draft.context.inputs, reference: "retained:complete-review" };
    for (const policy of [undefined, "strict", "charter-v1"]) {
      const result = await run("proposal", { ...reviewed, reviewAcceptance: { ...review, policy } });
      if (policy === "charter-v1") assert.equal(result.value.reason, "APPROACH_REVIEW_PENDING", result.stdout);
      else assert.equal(result.value.action, "freeze-ready", result.stdout);
    }
  });
});

test("combined approval displays and replays the tighter token budget", async (t) => {
  const ceiling = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 10, maxRunTokens: 20, maxChangeTokens: 30 };
  const tight = { ...ceiling, maxChangeTokens: 25, maxRounds: 2 };
  const f = await fixture(t, { lowTouch: { budget: ceiling } });
  const { plan } = f;
  const identity = { repo: f.workspace, repository: "fixture", workspace: f.workspace, change, mode: "goal-first", plan,
    policyRevision: f.base, planDigest: f.planDigest, inputs: f.evaluated.context.inputs, branch: "change/" + change };
  const journal = path.join(f.root, "journal");
  await mkdir(journal, { mode: 0o700 });
  const at = Date.now();
  const control = { records: journal, card: "card", thread: "thread", operator: "operator",
    displayedAt: new Date(at - 1000).toISOString(), expiresAt: new Date(at + 60_000).toISOString() };
  const role = (hash, readOnly) => ({ verified: true, reference: hash, route: "fixture", bindingSha256: hash.repeat(64), readOnly });
  const summary = { outcome: "Deliver result", gates: [["npm", "test"]], exclusions: ["Publish"],
    restrictions: { inspect: false, noCommits: false, group: null, keepWorktree: true },
    local: { budgets: { minutes: 45, corrections: 1 }, commits: true, stop: "Done",
      roles: { implementer: role("a", false), reviewer: role("b", true) }, reviewBudget: tight } };
  assert.throws(() => cardDisplay(control, identity, { ...summary,
    local: { ...summary.local, reviewBudget: { ...tight, maxChangeTokens: 31 } } }), /ceilings/);
  const display = cardDisplay(control, identity, summary);
  assert.deepEqual(display.summary.local.reviewBudget, tight);
  assert.match(display.markdown, /"maxChangeTokens":25/);
  const turn = { verified: true, reference: "conversation", operator: control.operator, thread: control.thread };
  const card = recordCard({ ...control, turn: { ...turn, id: "display", kind: "display", card: control.card,
    at: control.displayedAt, displaySha256: display.displaySha256 } }, identity, summary, plan);
  const reply = recordReply({ ...control, cardSha256: card.sha256, turn: { ...turn, id: "reply", kind: "reply",
    immediate: true, inReplyTo: "display", at: new Date(at).toISOString(), text: "approve and run" } }, identity, plan);
  assert.deepEqual(reply.entry.grant.reviewBudget, tight);
  const replay = readShortAuthority({ ...control, replySha256: reply.sha256, at: new Date(at).toISOString() },
    identity, plan, "dispatch", false);
  assert.deepEqual(replay.grant.reviewBudget, tight);

  const other = await fixture(t, { lowTouch: { budget: ceiling } });
  const next = { ...identity, repo: other.workspace, workspace: other.workspace, plan: other.plan,
    policyRevision: other.base, planDigest: other.planDigest, inputs: other.evaluated.context.inputs };
  const nextControl = { ...control, card: "unrelated-card" };
  const moved = path.join(f.root, "unavailable-historical-workspace");
  await rename(f.workspace, moved);
  try {
    const nextDisplay = cardDisplay(nextControl, next, summary);
    const recorded = recordCard({ ...nextControl, turn: { ...turn, id: "display-next", kind: "display", card: nextControl.card,
      at: nextControl.displayedAt, displaySha256: nextDisplay.displaySha256 } }, next, summary, next.plan);
    const nextReply = recordReply({ ...nextControl, cardSha256: recorded.sha256,
      turn: { ...turn, id: "reply-next", kind: "reply", immediate: true, inReplyTo: "display-next",
        at: new Date(at).toISOString(), text: "approve and run" } }, next, next.plan);
    assert.deepEqual(nextReply.entry.grant.reviewBudget, tight);
  } finally { await rename(moved, f.workspace); }
});

test("unique displayed approval yields separately retained approval and bounded execution through next", async (t) => {
  await t.test("delegated assignment binds the plan, retained group and explicit commit permission", () => {
    const identity = { change, workspace: "work", plan: "a".repeat(40), planDigest: "b".repeat(64), inputs: ["tasks.md"] };
    const request = { identity, restrictions: ["group:1"], mutablePaths: ["src/index.js"] };
    const assignment = { request, approval: { path: "approval" }, grant: { path: "grant" } };
    const input = { runtimeAuthority: assignment, restrictions: { group: "1" } };
    assert.strictEqual(verifyDelegatedAssignment(assignment, input, identity, identity, true), identity);
    assert.throws(() => verifyDelegatedAssignment(assignment, input, identity, { inputs: [] }, true), /active plan/);
    const policy = { mode: "goal-first", policyRevision: "c".repeat(40) };
    const grant = { ...policy, branch: "refs/heads/work", commits: true, limits: { totalMs: 90000, corrections: 2 } };
    const restrictions = (scope) => delegatedRestrictions(input, request, grant, policy, { branch: "work" }, { contract: { scope } });
    assert.deepEqual(restrictions(["src"]), { noCommits: false });
    assert.throws(() => restrictions(["docs"]), /scope/);
    const approval = { ...policy, approved: true };
    const { verifiedApproval, verifiedGrant } = delegatedAuthority(identity, assignment, approval, grant);
    assert.equal(verifiedApproval.reference, "approval");
    assert.equal(verifiedGrant.approvalReference, verifiedApproval.reference);
    assert.deepEqual(verifiedGrant.budgets, { minutes: 1.5, corrections: 2 });
    assert.deepEqual(verifiedGrant.budget, { limit: 2, unit: "minutes" });
    assert.equal(verifiedGrant.commits, true);
    assert.equal(delegatedAuthority(identity, assignment, approval, { ...grant, commits: "true" }).verifiedGrant.commits, false);
  });
  const f = await operatorFixture(t);
  const card = await displayCard(f);
  const replayDisplay = await f.run("record-approval-card", { ...f.request, operator: { ...f.operator, turn: card.entry.display } });
  assert.equal(replayDisplay.status, 1);
  const read = { ...f.request, operator: { ...f.operator, at: cardTime(2) } };
  const retainedBefore = await readFile(card.file);
  const inspect = await f.route("inspect", read);
  assert.deepEqual(inspect.value.nextInput, ["approve", "approve and run", "changes: <planning feedback>"]);
  assert.equal(inspect.value.head, f.plan);
  assert.equal(inspect.value.preflight.items.length, 8);
  assert.equal((await f.route("init", read)).stdout, inspect.stdout);
  assert.deepEqual(await readdir(f.records), [path.basename(card.file)]);
  assert.deepEqual(await readFile(card.file), retainedBefore);
  for (const update of [
    { at: cardTime(61) }, { thread: "different-thread" },
    { inReplyTo: "other-display" }, { verified: false }, { immediate: false },
  ]) assert.equal((await f.run("approval-reply", shortReply(f, card, "approve and run", update))).status, 1);
  await writeFile(path.join(f.workspace, own, "design.md"), "Uncommitted planning change");
  assert.match((await f.run("approval-reply", shortReply(f, card))).value.error, /exact plan SHA/);
  await rm(path.join(f.workspace, own, "design.md"));
  const recorded = await f.run("approval-reply", shortReply(f, card));
  assert.equal(recorded.status, 0, recorded.stdout);
  const { approval, grant } = recorded.value.entry;
  assert.equal(grant.approvalReference, approval.reference);
  assert.notEqual(grant.reference, approval.reference);
  assert.equal((await f.run("approval-reply", shortReply(f, card))).status, 1);
  const request = { ...f.request, shortDecision: { ...f.operator, replySha256: recorded.value.sha256, at: cardTime(4) } };
  const dispatch = await f.route("next", request);
  assert.equal(dispatch.value.action, "dispatch", dispatch.stdout);
  assert.equal(dispatch.value.commits, false);
  assert.equal(dispatch.value.remoteWrites, false);
  assert.equal(dispatch.value.status.restrictions.keepWorktree, true);
  const crossed = await f.route("next", { ...request, roleBindings: { ...request.roleBindings, reviewer: request.roleBindings.implementer } });
  assert.equal(crossed.value.reason, "SHORT_AUTHORITY_UNVERIFIED");
  assert.match(crossed.value.detail, /reviewer binding/);
  assert.equal((await f.route("next", { ...request, shortDecision: undefined, approval, grant })).value.reason, "SHORT_AUTHORITY_UNVERIFIED");
  const incomplete = JSON.stringify({ ...recorded.value.entry, grant: null });
  await writeFile(recorded.value.file, incomplete);
  assert.equal((await f.route("next", request)).value.reason, "SHORT_AUTHORITY_UNVERIFIED");
});

test("content-bound short approval replays its original journal after a clean rebase", async (t) => {
  const f = await operatorFixture(t);
  f.request.contentApproval = true;
  const card = await displayCard(f);
  const reply = await f.run("approval-reply", shortReply(f, card));
  assert.match(reply.value.entry.approval.contentDigest, /^[a-f0-9]{64}$/);
  await t.test("source recovery preserves an existing content-bound short approval", async () => {
    const { createPlanningHelpers } = await import("../skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs");
    const { operatorIdentity } = createPlanningHelpers();
    const approval = reply.value.entry.approval;
    const identity = (phase, conditions) => operatorIdentity({ ...f.request, operatorRecovery: { held: { phase } } },
      { ...f.evaluated, policy: { ...f.policy, conditions } }, { workspace: f.workspace, branch: "change/" + change });
    for (const phase of ["implementation", "review"]) {
      const replay = readShortAuthority({ ...f.operator, replySha256: reply.value.sha256, at: cardTime(4) },
        identity(phase), f.plan, "dispatch", false);
      assert.deepEqual(replay.approval, approval);
    }
    assert.equal(identity("planning").contentDigest, undefined);
    assert.equal(identity("review", { open: ["F4"] }).contentDigest, undefined);
  });
  f.git(f.repo, "commit", "--allow-empty", "-m", "New integrated parent");
  const parent = f.git(f.repo, "rev-parse", "HEAD");
  f.git(f.repo, "update-ref", "refs/remotes/origin/main", parent);
  f.git(f.workspace, "rebase", parent);
  const plan = f.git(f.workspace, "rev-parse", "HEAD");
  const base = { ...f.request, plan, target: parent, selection: { ...f.request.selection, revision: parent },
    preflight: { ...f.request.preflight, live: { ...f.request.preflight.live, head: parent },
      checkpoint: { ...f.request.preflight.checkpoint, head: parent, policyRevision: parent } },
    shortDecision: { ...f.operator, replySha256: reply.value.sha256, at: cardTime(4) } };
  const current = (await f.run("policy", base)).value;
  const request = { ...base, observed: { ...base.observed, plan, planDigest: current.planDigest } };
  const result = await f.route("next", request);
  assert.equal(result.value.action, "dispatch", result.stdout);
  assert.equal(result.value.commits, false);
  const legacy = await f.route("next", { ...request, contentApproval: false });
  assert.equal(legacy.value.reason, "SHORT_AUTHORITY_UNVERIFIED");
});

test("content-bound short approval retains a separately sealed execution grant across rebase", async (t) => {
  const f = await operatorFixture(t);
  f.request.contentApproval = true;
  const card = await displayCard(f);
  const reply = await f.run("approval-reply", shortReply(f, card, "approve"));
  const approval = reply.value.entry.approval;
  const localGrant = await sealedFixture(f.records, "rebase-separate-grant", { ...approval, ...f.request.cardSummary.local,
    kind: "local-execution-grant", reference: "retained:separate-grant", approvalReference: approval.reference, localOnly: true });
  f.git(f.repo, "commit", "--allow-empty", "-m", "New integrated parent");
  const parent = f.git(f.repo, "rev-parse", "HEAD");
  f.git(f.repo, "update-ref", "refs/remotes/origin/main", parent);
  f.git(f.workspace, "rebase", parent);
  const plan = f.git(f.workspace, "rev-parse", "HEAD");
  const base = { ...f.request, plan, target: parent, selection: { ...f.request.selection, revision: parent },
    preflight: { ...f.request.preflight, live: { ...f.request.preflight.live, head: parent },
      checkpoint: { ...f.request.preflight.checkpoint, head: parent, policyRevision: parent } },
    shortDecision: { ...f.operator, replySha256: reply.value.sha256, at: cardTime(4), localGrant } };
  const current = (await f.run("policy", base)).value;
  const result = await f.route("next", { ...base, observed: { ...base.observed, plan, planDigest: current.planDigest } });
  assert.equal(result.value.action, "dispatch", result.stdout);
});

test("Task-Guided short approval retains its ordered group and leaves unqualified or external routes pending", async (t) => {
  const f = await operatorFixture(t, true, undefined, true);
  const card = await displayCard(f);
  assert.equal(card.entry.identity.mode, "task-guided");
  const reply = await f.run("approval-reply", shortReply(f, card));
  assert.equal(reply.value.entry.approval.kind, "exact-plan-approval");
  const request = { ...f.request, taskGuidance: twoGroupGuidance(f.planDigest),
    shortDecision: { ...f.operator, replySha256: reply.value.sha256, at: cardTime(4) } };
  const first = await f.route("next", request);
  assert.equal(first.value.action, "dispatch", first.stdout);
  assert.equal(first.value.group, "1");
  assert.equal(first.value.commits, false);
  assert.equal((await f.route("next", { ...request, restrictions: { ...request.restrictions, group: "2" } })).value.reason,
    "SHORT_AUTHORITY_UNVERIFIED");
  const companions = { ...request.preflight.companions, actual: { reviewer: "f".repeat(64) } };
  const drift = await f.route("inspect", { ...request, preflight: { ...request.preflight, companions } });
  assert.equal(drift.value.stopPredicate, "PREFLIGHT_PENDING");
  assert.equal(drift.value.preflight.followUp, "P8");
  assert.match(drift.value.footer, /P8 blocked/);
});

test("settled short dispatch checks live expiry without requiring frozen HEAD on resume", async (t) => {
  const f = await operatorFixture(t);
  const operator = { ...f.operator, displayedAt: cardTime(-60), expiresAt: cardTime(-10) };
  const at = cardTime(-58);
  const pastArgs = ["--import", `data:text/javascript,Date.now%3D()%3D%3E${Date.parse(at)}`];
  const runAtReply = (command, input) => f.run(command, input, undefined, pastArgs);
  const historical = { ...f, operator, run: runAtReply, request: { ...f.request, operator } };
  const card = await displayCard(historical);
  const reply = await runAtReply("approval-reply", shortReply(historical, card, "approve and run", { at: cardTime(-59) }));
  assert.equal(reply.status, 0, reply.stdout);
  const { grant } = reply.value.entry;
  await f.write(f.workspace, "widget.txt", "new");
  const head = f.commit(f.workspace, "Settled fixture output");
  const identity = { change, plan: f.plan, planDigest: f.planDigest, workspace: f.workspace,
    branch: `change/${change}`, head };
  const attempt = "settled-fixture";
  const evidence = await sealedFixture(f.records, "settled-proof", { attempt, settled: true });
  const resumeCheckpoint = await sealedFixture(f.records, "settled-checkpoint", {
    schemaVersion: 1, kind: "delivery-checkpoint", verified: true, reference: "checkpoint:settled",
    records: f.records, identity, attempt, grantReference: grant.reference, grantSha256: sha256(stableJson(grant)),
    evidence, safeBoundary: true, originalSettlement: { verified: true, reference: evidence.file, attempt },
    restrictions: card.entry.restrictions, budgets: { minutesUsed: 1, groupMinutesUsed: 1, correctionsUsed: 0, correctionHistory: [] },
  });
  const request = { ...historical.request, head,
    shortDecision: { ...operator, at, replySha256: reply.value.sha256, resumeCheckpoint, resumeAttempt: attempt } };
  const valid = await runAtReply("decision", request);
  assert.equal(valid.value.action, "dispatch", valid.stdout);
  const premature = await runAtReply("decision", { ...request, shortDecision: { ...request.shortDecision, at: cardTime(-60) } });
  assert.equal(premature.value.reason, "SHORT_AUTHORITY_UNVERIFIED", premature.stdout);
  assert.match(premature.value.detail, /precedes the approval reply/);
  const expired = await f.run("decision", request);
  assert.equal(expired.value.reason, "SHORT_AUTHORITY_UNVERIFIED", expired.stdout);
  assert.match(expired.value.detail, /current display window/);
  const observed = await f.run("status", { ...request, shortDecision: { ...request.shortDecision, at: new Date().toISOString() } });
  assert.equal(observed.value.state, "local-ready", observed.stdout);
});

async function pinShortRuntime(f, { input, entry }, variant, field, value, route) {
  const records = path.join(f.root, variant);
  await mkdir(records, { mode: 0o700 });
  const operator = { ...f.operator, records };
  const roleBindings = {};
  const roles = {};
  for (const role of ["implementer", "reviewer"]) {
    const runtimeRole = f.runtime.pair[role];
    const observation = { verified: true, reference: runtimeRole.qualification.path, role, readOnly: role === "reviewer",
      route: role === "reviewer" && route ? route : runtimeRole.route };
    if (role === "implementer") observation.runtimeBindingSha256 = roleQualificationBinding(runtimeRole);
    else if (field) observation[field] = value;
    roleBindings[role] = await sealedFixture(records, role, observation);
    roles[role] = { ...observation, bindingSha256: roleBindings[role].sha256 };
  }
  const cardSummary = { ...f.request.cardSummary, local: { ...f.request.cardSummary.local, roles } };
  const request = { ...f.request, operator, roleBindings, cardSummary,
    ...(f.request.cardScope && { cardScope: { ...f.request.cardScope, summary: cardSummary } }) };
  const scoped = { ...f, operator, request };
  const card = await displayCard(scoped);
  const reply = await f.run("approval-reply", shortReply(scoped, card));
  assert.equal(reply.status, 0, reply.stdout);
  return { ...request, preflight: input.preflight, delegation: input.delegation,
    shortDecision: { ...operator, at: cardTime(4), replySha256: reply.value.sha256 },
    runtimeAuthority: { verified: true, reference: "retained:runtime-authority-link",
      approvalReference: reply.value.entry.approval.reference, grantReference: reply.value.entry.grant.reference,
      approval: entry.approval, grant: entry.grant } };
}

test("exclusive short dispatch binds the sealed runtime authority and independent qualification pair", { skip: process.platform !== "linux" }, async (t) => {
  const f = await operatorFixture(t, true, undefined, false, true);
  const runtime = f.runtime;
  const assignment = await runtime.assignment("short-dispatch", { noCommits: true });
  const widening = await runtime.assignment("widening-dispatch");
  const pin = (...args) => pinShortRuntime(f, assignment, ...args);
  const reviewerBinding = roleQualificationBinding(runtime.pair.reviewer);
  const request = await pin("matching-pair", "bindingSha256", reviewerBinding);
  const dispatched = await runtime.decide(request);
  assert.equal(dispatched.action, "dispatch", JSON.stringify(dispatched));
  assert.equal(dispatched.requiresExclusiveAdmission, true);
  assert.equal(dispatched.commits, false);
  const deny = async (candidate, reason, detail) => {
    const decision = await runtime.decide(candidate);
    assert.equal(decision.reason, reason, JSON.stringify(decision));
    assert.match(decision.detail, detail);
  };
  const link = request.runtimeAuthority;
  await deny({ ...request, runtimeAuthority: { ...link, grantReference: link.approvalReference } },
    "SHORT_AUTHORITY_UNVERIFIED", /short operator transaction/);
  for (const mismatch of [
    { approval: { ...link.approval, sha256: "a".repeat(64) } },
    { grant: widening.entry.grant },
    { approval: undefined, grant: undefined },
  ]) await deny({ ...request, runtimeAuthority: { ...link, ...mismatch } },
    "DELEGATED_RUNTIME_UNVERIFIED", /pinned assignment approval or grant/);
  await deny({ ...request, delegation: widening.input.delegation,
    runtimeAuthority: { ...link, grant: widening.entry.grant } },
  "DELEGATED_RUNTIME_UNVERIFIED", /expands the short-approved local grant/);
  for (const variant of [
    await pin("mismatched-pair", "bindingSha256", "b".repeat(64)),
    await pin("missing-runtime-pin"),
    await pin("crossed-route", "bindingSha256", reviewerBinding, runtime.pair.implementer.route),
  ]) await deny(variant, "DELEGATED_RUNTIME_UNVERIFIED", /different pair/);
});

test("exclusive short result accepts a sealed reviewer handover without top-level authority", { skip: process.platform !== "linux" }, async (t) => {
  const f = await operatorFixture(t, true, undefined, true, true);
  const { runtime } = f;
  const assignment = await runtime.assignment("short-result", { noCommits: true });
  const reviewerBinding = roleQualificationBinding(runtime.pair.reviewer);
  const { approval, grant, ...request } = await pinShortRuntime(f, assignment, "result-pair", "bindingSha256", reviewerBinding);
  const taskGuidance = twoGroupGuidance(f.planDigest);
  const settled = await runtime.settled(assignment);
  assert.equal(settled.phase, "completed", settled.reason);
  const head = f.commit(f.workspace, "Synthetic short-delegated candidate");
  const gates = await gateFixture(f, head, "short-result");
  assert.equal(gates.captured.status, 0, gates.captured.stdout);
  const review = "short-result-review";
  const handover = await runtime.review(assignment, settled, head, gates, review);
  const result = await runtime.decide({ ...request, taskGuidance, deliveryPhase: "result", head, gateRun: gates.gateRun,
    handover, attempt: { id: review } });
  assert.equal(result.action, "accept-result", JSON.stringify(result));
});

test("approval-only waits for independent local authority and checkpoint fresh-session is file-backed", async (t) => {
  const f = await operatorFixture(t);
  const card = await displayCard(f);
  const reply = await f.run("approval-reply", shortReply(f, card, "approve"));
  assert.equal(reply.status, 0, reply.stdout);
  assert.equal(reply.value.entry.grant, null);
  const request = { ...f.request, shortDecision: { ...f.operator, replySha256: reply.value.sha256, at: cardTime(4) } };
  const decision = await f.route("next", request);
  assert.equal(decision.value.reason, "LOCAL_AUTHORITY_PENDING", decision.stdout);
  const approval = reply.value.entry.approval;
  const localGrant = await sealedFixture(f.records, "separate-grant", { ...approval, ...f.request.cardSummary.local,
    kind: "local-execution-grant", reference: "retained:separate-grant", approvalReference: approval.reference, localOnly: true });
  assert.equal((await f.route("next", { ...request, shortDecision: { ...request.shortDecision, localGrant } })).value.action, "dispatch");
  const proof = await sealedFixture(f.records, "checkpoint-proof", { local: true });
  const identity = { ...decision.value.identity, branch: `change/${change}`, head: f.plan };
  const checkpointFile = await sealedFixture(f.records, "checkpoint", {
    kind: "delivery-checkpoint", schemaVersion: 1, verified: true, reference: "checkpoint:readback",
    identity, records: f.records, attempt: null, grantReference: null, grantSha256: null, evidence: proof, safeBoundary: true,
  });
  const inspected = await f.route("inspect", { ...request, checkpointFile });
  assert.equal(inspected.value.session.kind, "fresh-session", inspected.stdout);
  assert.match(inspected.value.session.starter, /checkpoint\.json.*verify HEAD/);
  assert.equal(inspected.value.session.launch, 'codex --approve-for-me -C "$change_worktree" --add-dir "$change_records"');
  if (process.getuid !== undefined) {
    await chmod(f.records, 0o755);
    try {
      const exposed = await f.route("inspect", { ...request, checkpointFile, shortDecision: undefined });
      assert.equal(exposed.value.stopPredicate, "OPERATOR_EVIDENCE_UNVERIFIED", exposed.stdout);
      assert.match(exposed.value.footer, /owner-private/);
    } finally {
      await chmod(f.records, 0o700);
    }
  }
  assert.equal((await f.route("inspect", { ...request, checkpointFile: { ...checkpointFile, sha256: "a".repeat(64) } })).value.stopPredicate,
    "OPERATOR_EVIDENCE_UNVERIFIED");
  assert.equal((await f.route("checkpoint-relay", { ...request, checkpointFile })).value.action, "preserve-predecessor");
});

test("a grounded changes reply refreezes the corrected native bytes and supersedes the earlier card", async (t) => {
  const f = await operatorFixture(t);
  f.request.cardSummary.restrictions.noCommits = false;
  const first = await displayCard(f);
  const feedback = await f.run("approval-reply", shortReply(f, first, "changes: Clarify the widget design", { scope: "routine-in-scope" }));
  assert.equal(feedback.status, 0, feedback.stdout);
  assert.equal(feedback.value.entry.approval, null);
  await f.write(f.workspace, `${own}/design.md`, "# Design\n\nThe widget loads from local data.\n");
  const validation = await sealedFixture(f.root, "revised-validation", {
    verified: true, reference: "retained:revised-validation", change, policyRevision: f.base,
    inputs: planningWorktree(f.workspace, change).inputs, nativeReady: true, strictExitCode: 0, metadataExitCode: 0,
    issueReference: f.proposalRequest.issue.reference,
  });
  const revision = { plan: f.plan, operator: { ...f.operator, replySha256: feedback.value.sha256 } };
  const request = { ...f.proposalRequest, validation, revision, repositoryObservation: f.request.repositoryObservation };
  assert.equal((await f.run("proposal", request)).value.reason, "PLAN_COMMIT_AUTHORITY_PENDING");
  assert.equal((await f.run("proposal", { ...request, restrictions: { noCommits: true } })).value.reason, "UNCOMMITTED_DRAFT_BOUNDARY");
  const ready = await f.run("proposal", { ...request,
    planningGrant: { ...request.planningGrant, refreezeFrom: f.plan, predecessorUnpublished: true } });
  assert.equal(ready.value.action, "freeze-ready", ready.stdout);
  const freeze = await sealedFixture(f.root, "revised-freeze", ready.value);
  f.git(f.workspace, "add", `${own}/design.md`);
  f.git(f.workspace, "commit", "--amend", "--no-edit");
  const plan = f.git(f.workspace, "rev-parse", "HEAD");
  const operator = { ...f.operator, card: "second-card", displayedAt: cardTime(10) };
  const successor = { ...f, operator, request: { ...f.request, plan, operator, freeze } };
  const second = await displayCard(successor, "second-display");
  assert.notEqual(second.entry.identity.plan, first.entry.identity.plan);
  assert.notDeepEqual(second.entry.identity.inputs, first.entry.identity.inputs);
  assert.equal(second.entry.identity.planDigest, first.entry.identity.planDigest);
  assert.equal((await f.run("approval-reply", shortReply(successor, first, "approve"))).status, 1);
  const accepted = await f.run("approval-reply", shortReply(successor, second, "approve", {
    inReplyTo: "second-display", id: "second-reply", at: cardTime(12),
  }));
  assert.equal(accepted.status, 0, accepted.stdout);
});

test("operator status keeps the next step when a safe checkpoint lacks a usable workspace", () => {
  const base = { change, recommendedNextAction: { code: "RESUME_BOUNDED_ATTEMPT" } };
  const checkpoint = { safeBoundary: true, file: "/records/checkpoint.json", sha256: "a".repeat(64),
    records: "/records", evidence: { file: "/records/proof.json" } };
  const nextInput = `$openspec-next ${change}`;
  for (const workspace of [undefined, { workspace: null }, { workspace: "" }, { workspace: " " }]) {
    const status = operatorStatus(base, { checkpoint, workspace });
    assert.deepEqual(status.nextInput, [nextInput]);
    assert.deepEqual(status.session, { kind: "same-session" });
    assert.ok(status.footer.includes(`- ${nextInput}`));
    assert.doesNotMatch(status.footer, /Fresh session:|change_worktree=|codex --approve-for-me/);
  }
  const status = operatorStatus(base, { checkpoint, workspace: { workspace: "/work/change" } });
  assert.equal(status.session.kind, "fresh-session");
  assert.match(status.session.setup, /^change_worktree='\/work\/change'/);
  assert.ok(status.footer.includes(status.session.launch));
});

test("qualified checkpoint relay checks timer cancellation, exact successor and retained HANDOFF_ACK", async (t) => {
  const f = await operatorFixture(t);
  const card = await displayCard(f);
  const reply = await f.run("approval-reply", shortReply(f, card));
  const grant = reply.value.entry.grant;
  const request = { ...f.request, shortDecision: { ...f.operator, replySha256: reply.value.sha256, at: cardTime(4) } };
  const initial = await f.route("next", request);
  const identity = { ...initial.value.identity, branch: `change/${change}`, head: f.plan };
  const verified = { verified: true, reference: "retained:relay-observation" };
  const grantSha256 = sha256(stableJson(grant));
  const checkpointFile = await sealedFixture(f.records, "handoff-checkpoint", { ...verified,
    schemaVersion: 1, kind: "delivery-checkpoint", records: f.records, identity, attempt: null,
    grantReference: grant.reference, grantSha256, safeBoundary: true, originalSettlement: verified, evidence: {
      ...await sealedFixture(f.records, "continuation-proof", { settlement: "verified" }),
    } });
  const qualification = { ...verified, route: "herdr", checkpointRotation: true };
  const authority = { ...verified, reference: "retained:separate-relay-grant", kind: "checkpoint-only-rotation", oneRotation: true,
    qualificationReference: qualification.reference, checkpointSha256: checkpointFile.sha256, predecessor: "pane-old" };
  const predecessor = { ...verified, pane: "pane-old", checkpointSha256: checkpointFile.sha256, claimPreserved: true, processPreserved: true };
  const read = async (checkpointRelay) => (await f.route("checkpoint-relay", { ...request, checkpointFile, checkpointRelay })).value;
  assert.equal((await read({ predecessor, qualification })).reason, "CHECKPOINT_RELAY_AUTHORITY_PENDING");
  assert.equal((await read({ predecessor, qualification, authority })).action, "cancel-predecessor-timer");
  predecessor.timerCancelled = true;
  predecessor.timerReference = "retained:cancelled-timer";
  assert.equal((await read({ predecessor, qualification, authority })).action, "preserve-predecessor");
  const successorInventory = { ...verified, absent: true, authorityReference: authority.reference };
  assert.equal((await read({ predecessor, qualification, authority, successorInventory })).action, "open-checkpoint-successor");
  const successor = { ...verified, pane: "pane-new", identity, grantReference: grant.reference, ownership: { ...verified, workspace: f.workspace } };
  assert.equal((await read({ predecessor, qualification, authority, successor: { ...successor, pane: "pane-old" } })).reason, "RELAY_SUCCESSOR_UNVERIFIED");
  assert.equal((await read({ predecessor, qualification, authority, successor })).reason, "HANDOFF_ACK_PENDING");
  const ackRecord = { ...verified, kind: "HANDOFF_ACK", pane: successor.pane, predecessor: predecessor.pane, identity,
    checkpointSha256: checkpointFile.sha256, authorityReference: authority.reference, ownershipReference: successor.ownership.reference,
    grantReference: grant.reference, grantSha256 };
  const wrong = await sealedFixture(f.records, "wrong-ack", { ...ackRecord, grantSha256: "a".repeat(64) });
  assert.equal((await read({ predecessor, qualification, authority, successor, ack: wrong })).reason, "HANDOFF_ACK_UNVERIFIED");
  const ack = await sealedFixture(f.records, "ack", ackRecord);
  assert.equal((await read({ predecessor, qualification, authority, successor, ack })).action, "predecessor-close-ready");
  const closure = { ...verified, absent: true, predecessor: predecessor.pane, successor: successor.pane,
    ackSha256: ack.sha256, authorityReference: authority.reference };
  assert.equal((await read({ predecessor, qualification, authority, successor, ack, closure })).action, "rotation-complete");
});
