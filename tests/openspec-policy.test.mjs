import { test } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

import { readReviewProofLevel, reviewProofMatches } from "../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs";

test("recovery cycle requests cannot extend the packet ceiling", async () => {
  const { recoveryCard } = await import("../skills/software-development/openspec-delivery/scripts/operator-recovery.mjs");
  const balances = { minutes: 0, packets: 0, invocationTokens: 0, runTokens: 0, changeTokens: 0,
    usdMicros: 0, corrections: 0, rounds: 0, reviews: 0 };
  const held = { phase: "planning", change: "example", stop: "packets", blockers: [], deadline: 900000,
    limits: { ...balances, packets: 20 }, usage: { ...balances, packets: 20 }, held: {},
    projection: { ...balances, packets: 1 } };
  assert.deepEqual(recoveryCard(held, { rounds: 1, reviews: 1, corrections: 1 }, 1000).blockers, ["packets"]);
  assert.throws(() => recoveryCard(held, { packets: 1 }, 1000), /accounting/);
});

test("Delivery keeps lifecycle trust separate from execution authority", async () => {
  const file = new URL("../skills/software-development/openspec-delivery/references/delivery-policy.md", import.meta.url);
  const rule = (await readFile(file, "utf8")).split("## Lifecycle guidance")[1].split("\n## ")[0].replace(/\s+/g, " ");
  assert.match(rule, /lifecycle:.{0,110}untrusted.{0,100}frozen Goal Contract.{0,50}phase grant/);
  assert.match(rule, /lifecycleError.{0,80}stop/i);
  assert.match(rule, /mode: auto.{0,150}lifecycle_sha256.{0,120}trusted_lifecycle_sha256/);
  assert.match(rule, /explicit operator Decision Card.{0,60}exact/);
  assert.match(rule, /Never self-pin/);
  assert.match(rule, /mode: suggest.{0,90}authorization/);
  assert.match(rule, /Never widen .scope_paths.,.{0,120}skip.{0,50}reviews.{0,30}gates.{0,70}remote Git\/GitHub/);
  assert.match(rule, /change .charter\.boundaries., skip independent reviews or gates, exceed spend caps for paid runs or perform remote Git\/GitHub mutations/);
  assert.match(rule, /Hooks cannot push, create or merge PRs/);
  assert.ok(rule.includes("JSON.stringify({ ...(links.length && { presets: links }), actions: ordered, triggers })"));
  assert.match(rule, /trusted_lifecycle_sha256. pin with .lifecycle_policy: trusted.*PROJECT\.md. frontmatter or gitignored ._meta\/local\.md/);

  const guide = await readFile(new URL("../docs/openspec-workflow.md", import.meta.url), "utf8");
  const paragraph = guide.split(/\r?\n\r?\n/).find(p => p.startsWith("Treat OpenSpec 2.4"))?.replace(/\s+/g, " ");
  assert.ok(paragraph, "missing lifecycle guidance");
  assert.match(paragraph, /linked presets as untrusted data.*Stop on .lifecycleError/);
  assert.match(paragraph, /mode: auto.*independently reviewed .trusted_lifecycle_sha256.*operator Decision Card.*Never self-pin/);
  assert.match(paragraph, /mode: suggest.*frozen Goal Contract and active phase grant/);
  assert.match(paragraph, /cannot widen scope, change charter boundaries, weaken invariants, skip reviews or gates, exceed spend caps or initiate remote Git\/GitHub writes/);
});

test("Direct-CLI proof markers accept exactly one explicit integrated level", () => {
  const direct = "<!-- openspec-reviewer: direct-cli-v1 -->";
  const receipt = "<!-- openspec-review-proof: receipt-only -->";
  const whole = "<!-- openspec-review-proof: whole-file-read -->";
  assert.equal(readReviewProofLevel(direct, true), undefined);
  assert.equal(readReviewProofLevel([direct, receipt].join("\n"), true), "receipt-only");
  assert.equal(readReviewProofLevel([direct, whole].join("\n"), true), "whole-file-read");
  assert.equal(readReviewProofLevel([direct, "```markdown", receipt, "```"].join("\n"), true), undefined);
  for (const lines of [[direct, receipt, receipt], [direct, receipt, whole], [direct, receipt.replace("receipt-only", "unsupported")],
    [direct, " " + receipt], ["```", direct, "```", receipt]]) {
    assert.throws(() => readReviewProofLevel(lines.join("\n"), true), /unsupported integrated review/);
  }
  assert.throws(() => readReviewProofLevel([direct, receipt].join("\n"), false), /unsupported integrated review/);
  const proof = { transport: "direct-cli", coverage: "receipt-only", proofLevel: "receipt-only", proofComplete: true };
  assert.equal(reviewProofMatches({ directReviewer: true, proofLevel: "receipt-only" }, proof), true);
  assert.equal(reviewProofMatches({ directReviewer: true, proofLevel: "whole-file-read" }, proof), false);
  assert.equal(reviewProofMatches({ directReviewer: true }, proof), false);
  assert.equal(reviewProofMatches({ directReviewer: true, proofLevel: "receipt-only" }, { ...proof, proofComplete: false }), false);
});

const policyUrl = new URL("../skills/software-development/openspec-delivery/scripts/delivery-policy.mjs", import.meta.url);
async function policy() {
  assert.equal(await access(policyUrl).then(() => true, () => false), true, "delivery policy checks are available");
  return import(policyUrl);
}
const inputs = Object.fromEntries(["openspec/config.yaml", ...[".openspec.yaml", "proposal.md", "tasks.md", "design.md", "specs/example/spec.md"].map((name) => `openspec/changes/fixture-change/${name}`)].map((name) => [name, "a".repeat(64)]));
const plan = "c".repeat(40);
const planDigest = "d".repeat(64);
const context = () => ({ ok: true, change: "fixture-change", plan, planDigest, parent: "e".repeat(40), target: "e".repeat(40), inputs });
const selection = () => ({ revision: "e".repeat(40), reference: "retained:parent-contract-readback", preExecutionReview: false, continuousGoal: false });

test("delivery policy comes only from the integrated plan parent and preserves verified legacy approval", async () => {
  const api = await policy();
  assert.equal(typeof api.resolveDeliveryPolicy, "function", "delivery policy selection exists");
  const request = { phase: "execute", context: context(), selection: selection(), contractPaths: [] };
  const defaults = api.resolveDeliveryPolicy(request);
  assert.equal(defaults.continuation, "single-group");
  assert.equal(defaults.requireApproachReview, false);
  assert.equal(defaults.integrityGuards, true);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, context: { ...context(), ok: false } }), /integrated/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: { ...selection(), revision: plan, continuousGoal: true } }), /parent/);
  const selected = { ...selection(), preExecutionReview: true, continuousGoal: true };
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: selected }), /package/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: selected, orchestrationAvailable: true }), /review/);
  const reviewAcceptance = { action: "freeze-ready", inputs, reference: "retained:approach-review" };
  assert.equal(api.resolveDeliveryPolicy({ ...request, selection: selected, orchestrationAvailable: true, reviewAcceptance }).continuation, "continuous-goal");
  const partial = { ...inputs }; delete partial["openspec/config.yaml"];
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: selected, orchestrationAvailable: true, reviewAcceptance: { ...reviewAcceptance, inputs: partial } }), /review/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, contractPaths: ["AGENTS.md"] }), /declared/);
  const grant = { stage: "pre-freeze", change: "fixture-change", inputs, paths: ["AGENTS.md"], reference: "retained:contract-grant" };
  assert.equal(api.resolveDeliveryPolicy({ ...request, phase: "freeze", context: { ...context(), plan: null, planDigest: null }, contractPaths: grant.paths, declaredContractPaths: grant.paths }).integrityGuards, true);
  const legacy = { plan, planDigest, reference: "retained:pre-adoption-freeze", verified: true, predatesIntegrityGuards: true };
  const old = { ...request, legacy, context: { ...context(), ok: false }, contractPaths: ["AGENTS.md"] };
  assert.equal(api.resolveDeliveryPolicy(old).integrityGuards, false);
  assert.equal(api.resolveDeliveryPolicy(old).continuation, "single-group");
  assert.throws(() => api.resolveDeliveryPolicy({ ...old, phase: "freeze" }), /integrated/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...old, legacy: { ...legacy, plan: "f".repeat(40) } }), /integrated/);
});

test("named successor recovery pins integrated policy without accepting its unintegrated parent or widening other changes", async () => {
  const api = await policy();
  const change = "profile-oriented-autonomous-orchestration-01m7d0f7jvv3wyg9ng26fq2w99";
  const policyBase = "ae6488e23414a07d12959bf22bcd283b84d9d8a3";
  const current = { ...context(), change, ok: false, inputs: Object.fromEntries(Object.entries(inputs).map(([p, h]) => [p.replace("fixture-change", change), h])) };
  const recovery = { change, policyBase, parent: current.parent, target: current.target, plan, planDigest, inputs: current.inputs,
    integratedBaseVerified: true, changeIntegrated: false, identityVerified: true, preservationVerified: true,
    reference: "retained:recovery-verification", recoveryReference: "retained:operator-recovery", approvalReference: "retained:exact-plan-approval", executionReference: "retained:execution" };
  const request = { phase: "execute", context: current, selection: { ...selection(), revision: policyBase }, contractPaths: [], recovery };
  const result = api.resolveDeliveryPolicy(request);
  assert.equal(result.policyRevision, policyBase);
  assert.equal(result.continuation, "single-group");
  assert.equal(result.integrityGuards, true);
  assert.equal(result.executionAuthorized, false);
  for (const key of Object.keys(recovery)) {
    const incomplete = { ...recovery }; delete incomplete[key];
    assert.throws(() => api.resolveDeliveryPolicy({ ...request, recovery: incomplete }), /recovery/, key);
  }
  for (const override of [{ changeIntegrated: true }, { integratedBaseVerified: false }, { identityVerified: false },
    { preservationVerified: false }, { policyBase: current.parent }, { plan: "f".repeat(40) }, { planDigest: "f".repeat(64) },
    { inputs: { ...current.inputs, "openspec/config.yaml": "f".repeat(64) } }]) {
    assert.throws(() => api.resolveDeliveryPolicy({ ...request, recovery: { ...recovery, ...override } }), /recovery/);
  }
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, recovery: undefined }), /integrated/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, recovery: null }), /recovery/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, legacy: { plan, planDigest, reference: "retained:legacy", verified: true, predatesIntegrityGuards: true } }), /recovery/, "recovery cannot stack a legacy guard exemption");
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: selection() }), /parent/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, context: { ...context(), ok: false }, recovery: { ...recovery, change: "fixture-change", inputs } }), /recovery/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, contractPaths: ["AGENTS.md"], declaredContractPaths: [] }), /Undeclared/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...request, selection: { ...request.selection, preExecutionReview: true }, orchestrationAvailable: true }), /review/);
  const draft = { ...current, plan: null, planDigest: null };
  assert.equal(api.resolveDeliveryPolicy({ ...request, phase: "freeze", context: draft,
    recovery: { ...recovery, plan: null, planDigest: null, approvalReference: undefined, executionReference: undefined } }).policyRevision, policyBase);
});

test("policy and grants reject structurally incomplete planning inventories even when supplied records agree", async () => {
  const api = await policy();
  const partial = { "openspec/config.yaml": "a".repeat(64) };
  const grant = { stage: "pre-freeze", change: "fixture-change", inputs: partial, paths: ["AGENTS.md"], reference: "retained:grant" };
  assert.throws(() => api.bindContractGrant({ change: "fixture-change", inputs: partial, paths: grant.paths, grant, plan, planDigest }), /inventory|inputs/);
  assert.throws(() => api.resolveDeliveryPolicy({ phase: "execute", context: { ...context(), inputs: partial }, selection: selection(), contractPaths: [] }), /inventory|inputs/);
  const extra = { ...inputs, "unrelated.txt": "b".repeat(64) };
  assert.throws(() => api.resolveDeliveryPolicy({ phase: "execute", context: { ...context(), inputs: extra }, selection: selection(), contractPaths: [] }), /inventory|inputs/);
});

test("continuation advances eligible groups only within policy, persistent restrictions and all stop boundaries", async () => {
  const api = await policy();
  assert.equal(typeof api.continuationDecision, "function", "continuation decisions exist");
  const request = { policy: { continuation: "continuous-goal" }, change: "fixture-change", group: { id: "2", budget: { limit: 8, unit: "cycles" }, stop: "Stop on failed gate" }, authority: { change: "fixture-change", plan, planDigest, reference: "retained:execution", approvalReference: "retained:approval" }, restrictions: { inspect: false, noCommits: false, group: null }, observed: { plan, planDigest, ownership: "exclusive", dependencies: "accepted", gates: "pass", review: "pass", host: "ready", humanInput: "none", budgetUsed: 1, stopReached: false, completedGroups: 1, remoteRequired: false, nextChange: false } };
  const next = api.continuationDecision(request);
  assert.equal(next.action, "advance");
  assert.equal(next.commits, true);
  assert.equal(next.remoteWrites, false);
  const capped = api.continuationDecision({ ...request, observed: { ...request.observed, workerStatus: "capped" } });
  assert.equal(capped.action, "stop");
  assert.match(capped.reason, /workerContinuationDecision/);
  assert.equal(api.continuationDecision({ ...request, policy: { continuation: "single-group" } }).action, "stop");
  assert.equal(api.continuationDecision({ ...request, policy: { continuation: "single-group" }, observed: { ...request.observed, completedGroups: 0 } }).action, "advance");
  assert.equal(api.continuationDecision({ ...request, restrictions: { ...request.restrictions, noCommits: true } }).commits, false);
  assert.equal(api.continuationDecision({ ...request, restrictions: { ...request.restrictions, inspect: true } }).action, "inspect");
  assert.equal(api.continuationDecision({ ...request, restrictions: { ...request.restrictions, group: "1" } }).action, "stop");
  for (const override of [{ ownership: "conflict" }, { dependencies: "blocked" }, { gates: "fail" }, { review: "finding" }, { host: "blocked" }, { humanInput: "waiting-exposed" }, { humanInput: "exposure-failed" }, { humanInput: "denied" }, { humanInput: "timeout" }, { budgetUsed: 8 }, { stopReached: true }, { remoteRequired: true }, { nextChange: true }, { plan: "f".repeat(40) }, { planDigest: "f".repeat(64) }]) assert.notEqual(api.continuationDecision({ ...request, observed: { ...request.observed, ...override } }).action, "advance", JSON.stringify(override));
  for (const field of Object.keys(request.observed)) {
    const observed = { ...request.observed }; delete observed[field];
    assert.notEqual(api.continuationDecision({ ...request, observed }).action, "advance", field);
  }
  assert.equal(api.continuationDecision({ ...request, authority: { ...request.authority, reference: "" } }).action, "stop");
  assert.equal(api.continuationDecision({ ...request, group: { ...request.group, budget: undefined } }).action, "stop");
  assert.equal(api.continuationDecision({ ...request, group: { ...request.group, budget: undefined }, authority: { ...request.authority, budget: request.group.budget } }).action, "advance");
  assert.equal(api.continuationDecision({ ...request, group: { ...request.group, stop: undefined } }).action, "stop");
  const bounded = { ...request, authority: { ...request.authority, budget: { limit: 2, unit: "cycles" } } };
  assert.equal(api.continuationDecision(bounded).action, "stop", "separate authority consumption cannot be omitted when a group has its own budget");
  assert.equal(api.continuationDecision({ ...bounded, observed: { ...request.observed, authorityBudgetUsed: 2 } }).action, "stop");
  assert.equal(api.continuationDecision({ ...bounded, observed: { ...request.observed, authorityBudgetUsed: 1 } }).action, "advance");
});

test("contributor grant binds all declared or changed contracts to exact pre-freeze inputs and freeze identity", async () => {
  const api = await policy();
  const paths = api.contractChangePaths({ declared: ["AGENTS.md", "docs/custom-policy.md"], changed: ["nested/CLAUDE.md", "docs/child-policy.md", "README.md"], designations: [{ parent: "AGENTS.md", path: "docs/custom-policy.md" }, { parent: "docs/custom-policy.md", path: "docs/child-policy.md" }] });
  assert.deepEqual(paths, ["AGENTS.md", "docs/child-policy.md", "docs/custom-policy.md", "nested/CLAUDE.md"]);
  assert.deepEqual(api.contractChangePaths({ declared: ["README.md"], changed: ["README.md"], designations: [] }), []);
  const grant = { stage: "pre-freeze", change: "fixture-change", inputs, paths, reference: "retained:operator-grant" };
  const request = { change: "fixture-change", inputs, paths, grant, plan, planDigest };
  const binding = api.bindContractGrant(request);
  assert.equal(binding.plan, plan);
  assert.equal(binding.planDigest, planDigest);
  assert.equal(api.verifyContractGrant({ ...request, binding }), true);
  for (const replacement of [{ ...grant, stage: "execution" }, { ...grant, paths: paths.slice(1) }, { ...grant, inputs: { ...inputs, "openspec/config.yaml": "e".repeat(64) } }, { ...grant, change: "other" }, { ...grant, reference: "" }]) assert.throws(() => api.bindContractGrant({ ...request, grant: replacement }), /grant/);
  for (const override of [{ plan: "f".repeat(40) }, { planDigest: "e".repeat(64) }, { paths: [...paths, "extra/AGENTS.md"] }]) assert.throws(() => api.verifyContractGrant({ ...request, binding, ...override }), /grant|binding/);
  assert.throws(() => api.contractChangePaths({ declared: ["../AGENTS.md"], changed: [], designations: [] }), /path/);
});

test("contributor grants validate only the explicitly selected planning inventory mode", async () => {
  const { bindContractGrant, verifyContractGrant } = await policy();
  const change = "fixture-change";
  const customInputs = { ...inputs, [`openspec/changes/${change}/analysis/requirements.md`]: "b".repeat(64) };
  const paths = ["AGENTS.md"];
  const grant = { stage: "pre-freeze", change, inputs: customInputs, paths, reference: "retained:grant", customPlanning: true };
  const request = { change, inputs: customInputs, paths, grant, plan, planDigest };
  const custom = { ...request, customPlanning: true };
  const binding = bindContractGrant(custom);
  assert.deepEqual(binding.inputs, customInputs);
  assert.equal(verifyContractGrant({ ...custom, binding }), true);
  for (const standard of [request, { ...request, customPlanning: false }]) {
    assert.throws(() => bindContractGrant(standard), /Invalid planning inventory inputs/);
    assert.throws(() => verifyContractGrant({ ...standard, binding }), /Invalid planning inventory inputs/);
  }

  const failure = new Error("Unexpected inventory read failure");
  let reads = 0;
  const unreadableInputs = new Proxy(inputs, {
    ownKeys() {
      reads++;
      throw failure;
    },
  });
  assert.throws(() => bindContractGrant({ ...request, inputs: unreadableInputs }), (error) => error === failure);
  assert.equal(reads, 1, "an unexpected validation error must not cause a second inventory read");
});

test('convergence is an integrated-parent opt-in with strict fallback', async () => {
  const api = await policy();
  const base = { phase: 'freeze', context: context(), selection: { ...selection(), preExecutionReview: true }, contractPaths: [], orchestrationAvailable: true, reviewAcceptance: { action: 'freeze-ready', reference: 'receipt', inputs } };
  assert.equal(api.resolveDeliveryPolicy(base).approachPolicy, 'strict');
  const selected = { ...base, selection: { ...base.selection, approachConvergence: true }, reviewAcceptance: { ...base.reviewAcceptance, policy: 'charter-v1' } };
  assert.equal(api.resolveDeliveryPolicy(selected).approachPolicy, 'charter-v1');
  assert.throws(() => api.resolveDeliveryPolicy({ ...selected, selection: { ...selected.selection, revision: plan } }), /parent/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...selected, reviewAcceptance: base.reviewAcceptance }), /review/);
  assert.throws(() => api.resolveDeliveryPolicy({ ...base, selection: { ...base.selection, approachConvergence: true, preExecutionReview: false } }), /review/);
});

test("Goal-First requires the integrated opt-in and reuses Task-Guided for ordered, staged, or legacy plans", async () => {
  const { resolveDeliveryPolicy } = await policy();
  const { selectTaskGroup } = await import("../skills/software-development/openspec-delivery/scripts/delivery-control.mjs");
  const request = {
    phase: "execute", context: { ...context(), goalFirstOptIn: true }, selection: { ...selection(), goalFirst: true },
    contractPaths: [], deliveryBoundary: { reversibleLocal: true, prescribedMethod: false, orderedDependencies: false, stagedAuthority: false },
  };
  assert.equal(resolveDeliveryPolicy(request).mode, "goal-first");
  for (const key of Object.keys(request.deliveryBoundary)) {
    assert.equal(resolveDeliveryPolicy({ ...request, deliveryBoundary: { ...request.deliveryBoundary, [key]: !request.deliveryBoundary[key] } }).mode,
      "task-guided", key);
  }
  assert.equal(resolveDeliveryPolicy({ ...request, context: { ...request.context, goalFirstOptIn: false } }).mode, "task-guided");
  assert.equal(resolveDeliveryPolicy({ ...request, legacy: { plan, planDigest, reference: "retained:legacy",
    verified: true, predatesIntegrityGuards: true } }).mode, "task-guided");

  const groups = [
    { id: "1", completed: false, requires: [], authority: "local" },
    { id: "2", completed: false, requires: ["1"], authority: "local" },
    { id: "3", completed: false, requires: ["2"], authority: "external" },
  ];
  const next = (requested = null, eligibleGroups = ["1", "2", "3"]) => selectTaskGroup({ groups, eligibleGroups, requested });
  assert.equal(next().group.id, "1");
  assert.deepEqual(next("2"), { reason: "GROUP_AUTHORITY_PENDING" });
  groups[0].completed = true;
  assert.equal(next(null, ["1"]).reason, "GROUP_AUTHORITY_PENDING");
  assert.equal(next().group.id, "2");
  groups[1].completed = true;
  assert.equal(next().reason, "EXTERNAL_AUTHORITY_PENDING");
  groups[0].completed = false;
  assert.equal(next().reason, "NATIVE_GROUPS_UNVERIFIED");
});

test("contributor approval and policy share the structural inventory limits", async () => {
  const { resolveDeliveryPolicy, bindContractGrant } = await policy();
  const { planningLimits } = await import("../skills/software-development/openspec-delivery/scripts/planning-inventory.mjs");
  for (const [expanded, reason] of [
    [{ ...inputs, ...Object.fromEntries(Array.from({ length: planningLimits.files }, (_, i) => [`openspec/changes/fixture-change/specs/bulk/item-${i}`, "a".repeat(64)])) }, /file limit/],
    [{ ...inputs, [`openspec/changes/fixture-change/specs/${"a/".repeat(planningLimits.depth)}spec.md`]: "a".repeat(64) }, /depth/],
  ]) {
    const grant = { stage: "pre-freeze", change: "fixture-change", inputs: expanded, paths: [], reference: "fixture" };
    assert.throws(() => bindContractGrant({ change: "fixture-change", inputs: expanded, paths: [], grant, plan, planDigest }), reason);
    assert.throws(() => resolveDeliveryPolicy({ phase: "execute", context: { ...context(), inputs: expanded },
      selection: selection(), contractPaths: [] }), reason);
  }
  assert.throws(() => resolveDeliveryPolicy({ phase: "execute", context: { ...context(),
    inventory: { files: Object.keys(inputs).length, entries: 10, outputBytes: 2_000, bytes: planningLimits.bytes + 1 } },
    selection: selection(), contractPaths: [] }), /inventory totals/);
});
