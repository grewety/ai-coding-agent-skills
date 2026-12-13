#!/usr/bin/env node
// Read-only OpenSpec evidence checks.
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { foreignMode, foreignPlan } from "./delivery-evaluation.mjs";
import { foreignSnapshot, foreignDraft } from "./external-verification.mjs";
import { childEnv, fullOid, git, immutableReads, inspectAttributeFree, inspectImmutableStore,
  rememberImmutable, repositoryTopology, runGit, scopedGit, verifyCommit as commit } from "./git-environment.mjs";
import { planningBudget, planningLayout, planningLimits, safePlanningPath } from "./planning-inventory.mjs";
import { readBounded, sha256, stableJson, verifyGateRun } from "./evidence-retention.mjs";
import { createPrFixRange } from "./pr-fix-lineage.mjs";
import { createPlanningInventory, guardReceiptOptions, parseExternalGuardArguments, verifyMechanicalCompanions } from "./delivery-preflight.mjs";
import { integratedContractPolicy, goalContentPaths, goalContentDigest, goalContractIdentity, readGoalContract, withinScope } from "./delivery-control.mjs";

import { checkoutObservation, ignoredOutputs } from "./change-workspace.mjs";
import { externalSelection, externalRoots, externalStoreId } from "./delivery-preflight.mjs";
import { externalStorePolicy } from "./delivery-policy.mjs";
import { draftGoal } from "./delivery-control.mjs";

import { archivePattern, archivesIn, isRegular, verifyArchiveEdge, checkPromotion } from "./adr-guard.mjs";
import { capabilitySpec } from "./planning-inventory.mjs";
import { confineAdrDraft, createAdrGuard } from "./adr-guard.mjs";

import { need as requireThat, text, parseGuardTree, verifyTaskEdits,
  verifyEvidenceIdentity, verifyEvidenceReview, verifyReceiptCustody, verifyReceiptReview, verifyReceiptGates } from "./delivery-evaluation.mjs";

export { goalContentPaths, goalContentDigest } from "./delivery-control.mjs";
export { checkoutObservation, standaloneCheckoutObservation } from "./change-workspace.mjs";

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const decode = (bytes, message) => {
  try { return decoder.decode(bytes); } catch { throw new Error(message); }
};
const { committedDocument, customPlanningTree, taskLines, planningWorktree, planningObjects, contributorContracts } = createPlanningInventory({ repository, decode, runGit, ignoredOutputs, entries });
const { verifyPlan, verifyHead, checkCandidateParent, verifyCandidate: verifyCandidateAdrs, verifyIntegrated } = createAdrGuard({ entries, committedDocument });
export { committedDocument, planningWorktree, verifyCandidateAdrs, verifyIntegrated as verifyIntegratedAdrs };

const MAX_EVIDENCE_BYTES = 1024 * 1024;
const MAX_CLOSURE_COMMITS = 200;

export { commit };
export function ancestor(repo, older, newer) {
  try { git(repo, "merge-base", "--is-ancestor", older, newer); }
  catch { throw new Error("Required commit ancestry is absent; preserve work"); }
}
function entries(repo, ref, paths, shallow = false) {
  let output;
  try {
    output = paths ? decode(runGit(repo, planningLimits.outputBytes,
      ["ls-tree", ...(shallow ? [] : ["-r", "-t"]), "-z", "--full-tree", ref, "--", ...paths]), "Git output is not valid UTF-8")
      : git(repo, "ls-tree", "-r", "-z", "--full-tree", ref);
  } catch (error) {
    if (paths && error.code === "ENOBUFS") throw new Error("Planning inventory output limit exceeded");
    throw error;
  }
  return parseGuardTree(output);
}
function root(change) {
  return `${planningLayout(change).directory}/`;
}
export const planning = scopedGit(planningImpl);
function planningImpl(repo, ref, change, custom = false) {
  const checkpoint = repository(repo);
  const layout = planningLayout(change, custom);
  const taskPath = `${layout.directory}/tasks.md`;
  const budget = planningBudget(custom);
  const tree = custom ? customPlanningTree(repo, ref, layout, budget) :
    entries(repo, ref, [...layout.required, layout.design, layout.specs]);
  for (const file of layout.required) requireThat(tree.has(file), `Missing planning file: ${file}`);
  const { sizes, read, batched } = planningObjects(repo, ref, tree, layout, budget, custom, checkpoint);
  const hash = createHash("sha256");
  const inputs = {};
  const modes = {};
  let tasks;
  for (const file of [...sizes.keys()].sort()) {
    const entry = tree.get(file);
    let bytes = read(file);
    modes[file] = entry.mode;
    inputs[file] = sha256(bytes);
    const source = !custom || file === taskPath ? decode(bytes, `Planning input is not valid UTF-8: ${file}`) : null;
    if (file === taskPath) {
      tasks = taskLines(source);
      bytes = Buffer.from(tasks.normalized, "utf8");
    }
    hash.update(JSON.stringify([file, entry.mode, bytes.length]));
    hash.update(Buffer.from([0]));
    hash.update(bytes);
    hash.update(Buffer.from([0]));
  }
  if (!batched) checkpoint.recheck();
  const { complete, count: taskCount, states, normalized } = tasks;
  return { digest: hash.digest("hex"), complete, taskCount, taskStates: states.map(({ id, checked }) => ({ id, checked })),
    normalizedTasksSha256: sha256(normalized), inputs, inventory: budget.totals(), ...(custom ? { customPlanning: true, modes } : {}) };
}

export function repository(repo) {
  return repositoryTopology(repo);
}
function clean(repo, head, requireBranch = true) {
  const detached = !requireBranch && git(repo, "rev-parse", "--symbolic-full-name", "HEAD").trim() === "HEAD";
  checkoutObservation(repo, head, { detached: !requireBranch && detached });
}
export const goalSnapshot = scopedGit(goalSnapshotImpl);
function goalSnapshotImpl(repo, ref, change, policyRevision, snapshot = planning(repo, ref, change, Boolean(integratedPolicyContext(repo, policyRevision, policyRevision).lowTouch))) {
  const proposal = `${root(change)}proposal.md`;
  const contract = readGoalContract(committedDocument(repo, ref, proposal));
  const { inputs: hashes, taskCount, customPlanning, modes, normalizedTasksSha256 } = snapshot;
  const inputs = { contract, inputs: hashes, taskCount, ...(customPlanning ? { customPlanning, modes, normalizedTasksSha256 } : {}) };
  return { ...inputs, digest: goalContractIdentity({ change, policyRevision, ...inputs }) };
}

export const goalContractContentDigest = scopedGit(goalContractContentDigestImpl);
function goalContractContentDigestImpl(repo, ref, change, policyRevision, target) {
  const policy = integratedPolicyContext(repo, policyRevision, target);
  requireThat(policy.ok && policy.goalFirstOptIn, "Content identity requires verified integrated Goal-First policy");
  ancestor(repo, policyRevision, ref);
  const snapshot = planning(repo, ref, change, Boolean(policy.lowTouch));
  const goal = goalSnapshot(repo, ref, change, policyRevision, snapshot);
  const paths = goalContentPaths(change, snapshot, policy);
  return goalContentDigest(change, snapshot, policy, goal.contract, paths, entries(repo, ref, paths));
}
export function changedFiles(repo, before, after) {
  return git(repo, "diff-tree", "--no-commit-id", "--no-renames", "--name-only", "-r", "-z", before, after).split("\0").filter(Boolean).sort();
}

export const prFixRange = scopedGit(createPrFixRange({ repository, commit, ancestor, git, commitParents, changedFiles, fullOid, inspectImmutableStore, childEnv, entries, inspectAttributeFree, immutableReads, runGit, rememberImmutable, decode, committedPostimages: committedPostimagesImpl }));

export const committedPostimages = scopedGit(committedPostimagesImpl);
function committedPostimagesImpl(repo, head, paths) {
  requireThat(paths.length <= 512 && paths.every(safePlanningPath), "Unsafe postimage inventory");
  if (!paths.length) return {};
  const tree = entries(repo, head, paths.map((file) => `:(literal)${file}`));
  return Object.fromEntries(paths.map((file) => {
    const entry = tree.get(file);
    requireThat(!entry || entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Non-regular postimage");
    return [file, entry ? { mode: entry.mode, oid: entry.oid } : null];
  }));
}

export const committedOutputHashes = scopedGit(committedOutputHashesImpl);
function committedOutputHashesImpl(repo, ref, paths, maxBytes) {
  if (!paths.length) return {};
  requireThat(paths.every(safePlanningPath), "Unsafe committed output path");
  const tree = entries(repo, ref, paths);
  return Object.fromEntries(paths.map((file) => {
    const entry = tree.get(file);
    if (!entry) return [file, null];
    requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Non-regular committed worker output");
    return [file, sha256(runGit(repo, maxBytes, ["cat-file", "blob", entry.oid]))];
  }));
}

function externalParent(o, storeHead, draft) {
  const { repo, openspecStore: store, change, storePlan, storeParentSha } = o;
  const codeParentSha = commit(repo, o.base ?? o.codeParentSha);
  const parent = commit(store, storeParentSha ?? o.parent);
  requireThat((o.parent === undefined || parent === o.parent) && (o.codeParentSha === undefined || codeParentSha === o.codeParentSha) &&
    (!draft || storeHead === parent && storePlan === undefined && o.storeArchiveSha === undefined && o.plan === undefined),
    "External store parent mismatch");
  const target = o.storeTarget;
  requireThat(text(target), "Explicit --store-target is required");
  let storeTarget = target;
  if (!/^[a-f0-9]{40}$/.test(target)) {
    const ref = target.startsWith("refs/") ? target : "refs/heads/" + target;
    requireThat(/^refs\/(?:heads|remotes)\//.test(ref), "Expected a store branch ref");
    git(store, "check-ref-format", ref);
    storeTarget = git(store, "show-ref", "--verify", "--hash", ref).trim();
  }
  const integrated = integratedPolicyContext(store, parent, storeTarget);
  const policy = externalStorePolicy(integrated, committedDocument(store, parent, "openspec/config.yaml"));
  const storeId = externalStoreId(store, parent, committedDocument);
  requireThat(o.storeId === undefined || o.storeId === storeId, "External store ID mismatch");
  const original = foreignMode(o) ? commit(repo, o.originalCodeParentSha ?? codeParentSha) : codeParentSha;
  const identity = { codeParentSha: original, storeId, storeParentSha: parent, change };
  const roots = { codeRepo: repo, openspecStore: store };
  const prefix = root(change);
  const parentTree = entries(store, parent);
  requireThat(![...parentTree.keys()].some(file => file.startsWith(prefix)) && !archivesIn(parentTree, change).length,
    "External change already exists at the store parent");
  if (draft) {
    clean(repo, codeParentSha, false);
    const inventory = {};
    const draft = draftPolicyContextImpl({ repo: store, change, parent, target: storeTarget }, inventory);
    requireThat(draft.changedPaths.every(file => file.startsWith(prefix) && Object.hasOwn(draft.inputs, file)),
      "Draft exceeds external planning scope");
    const proposal = prefix + "proposal.md";
    requireThat(inventory.proposal, "Missing external draft proposal");
    const goal = draftGoal(change, proposal, inventory.proposal, draft, { policyRevision: parent });
    if (foreignMode(o)) foreignPlan(o, decode(inventory.proposal, "Invalid proposal"), original);
    return { ...draft, ...policy, ...roots, ...identity, goal };
  }
  const plan = commit(store, storePlan);
  requireThat((o.plan === undefined || o.plan === plan) && stableJson(commitParents(store, plan)) === stableJson([parent]),
    "External plan requires the exact single store parent");
  const approved = planning(store, plan, change, true);
  requireThat(!approved.complete && changedFiles(store, parent, plan).every(file =>
    file.startsWith(prefix) && Object.hasOwn(approved.inputs, file)), "Expected a planning-only external commit with open tasks");
  const specs = planningLayout(change).specs;
  const deltas = Object.keys(approved.inputs).filter(file => file.startsWith(specs + "/") && file.endsWith("/spec.md"));
  requireThat(deltas.length && deltas.every(file => capabilitySpec(specs, file)), "Expected canonical external delta specs");
  const goal = goalSnapshot(store, plan, change, parent, approved);
  let planDigest = sha256(stableJson({ ...identity, storePlanSha: plan, goal: goal.digest, inventory: approved.digest }));
  if (foreignMode(o)) {
    planDigest = foreignPlan(o, committedDocument(store, plan, prefix + "proposal.md"), original, planDigest);
    ancestor(repo, original, codeParentSha);
  }
  return { ...policy, ...roots, ...identity, codeParentSha, plan, storePlanSha: plan, planDigest, goal, approved, inputs: approved.inputs,
    modes: approved.modes, inventory: approved.inventory };
}

export const externalDraft = scopedGit(o => foreignDraft(o, () => externalParent(o, externalRoots(o), true)));

function checkCodeRange(repo, base, head, scope) {
  ancestor(repo, base, head);
  const history = git(repo, "rev-list", "--parents", base + ".." + head).trim().split("\n").filter(Boolean);
  for (const edge of history) {
    const [sha, parent] = edge.split(" ");
    requireThat(parent && changedFiles(repo, parent, sha).every(file => safePlanningPath(file) &&
      !/(?:^|\/)(?:openspec|\.openspec\.yaml|_meta|AGENTS\.md)(?:\/|$)/i.test(file) && withinScope(file, scope)),
    "Product commit outside external Goal Contract scope");
  }
}

export const externalSnapshot = scopedGit((o, phase = "candidate") =>
  foreignSnapshot(o, phase, () => snapshotImpl(o, phase)));

function snapshotImpl(o, phase) {
  const { repo, change, openspecStore: store, storePlan: plan } = o;
  const storeHead = externalRoots(o);
  clean(store, storeHead, false);
  const context = externalParent(o, storeHead, false);
  const { codeParentSha: base, storeParentSha, storeId, goal, planDigest, approved } = context;
  const head = commit(repo, o.head ?? o.codeHeadSha ?? (phase === "freeze" ? base : undefined));
  const closing = phase === "archive" || phase === "receipt";
  const integrated = closing || phase === "integrated";
  const target = integrated ? commit(repo, o.target) : head;
  clean(repo, target, false);
  requireThat((o.codeParentSha === undefined || o.codeParentSha === base) && (o.codeHeadSha === undefined || o.codeHeadSha === head) &&
    (o.mode === undefined || o.mode === "goal-first") && (closing || o.storeArchiveSha === undefined),
  "Conflicting external lineage selectors");
  if (!integrated && o.target !== undefined) ancestor(repo, base, commit(repo, o.target));
  if (phase === "freeze") requireThat(head === base && storeHead === plan, "Freeze requires unchanged code and exact store plan");
  if (phase !== "freeze" || o["expect-plan"] !== undefined || o.planDigest !== undefined) {
    requireThat((o["expect-plan"] ?? o.planDigest) === planDigest && (o.planDigest === undefined || o.planDigest === planDigest),
      "Approved plan digest mismatch");
  }
  checkCodeRange(repo, base, head, goal.contract.scope);
  const tree = exactTree(repo, head);
  let progress = storeHead;
  let archive;
  if (integrated && !foreignMode(o)) {
    ancestor(repo, head, target);
    checkCodeRange(repo, head, target, goal.contract.scope);
    requireThat(exactTree(repo, target) === tree, "Verified product tree differs from reviewed candidate");
  }
  if (closing) {
    const archiveSha = commit(store, o.storeArchiveSha);
    ancestor(store, archiveSha, context.target);
    if (phase === "receipt") ancestor(store, storeHead, context.target);
    const parents = commitParents(store, archiveSha);
    requireThat(parents.length === 1, "Expected single-parent external archive");
    progress = parents[0];
    const after = entries(store, archiveSha);
    const archives = archivesIn(after, change);
    requireThat(archives.length === 1 && ![...after.keys()].some(file => file.startsWith(root(change))),
      "Expected one external archive and no active change");
    archive = archives[0].slice(0, -1);
    const before = entries(store, progress);
    const remaining = new Map(after);
    const specs = planningLayout(change).specs;
    for (const file of Object.keys(approved.inputs)) {
      const capability = capabilitySpec(specs, file);
      if (!capability) continue;
      const promoted = "openspec/specs/" + capability + "/spec.md";
      checkPromotion({ capability, delta: committedDocument(store, plan, file),
        current: committedDocument(store, archiveSha, promoted),
        previous: before.has(promoted) ? committedDocument(store, progress, promoted) : undefined });
      requireThat(after.get(promoted).mode === (before.get(promoted)?.mode ?? "100644"), "Unexpected promoted spec mode");
      if (before.has(promoted)) remaining.set(promoted, before.get(promoted));
      else remaining.delete(promoted);
    }
    verifyArchiveEdge(before, remaining, change, archiveSha);
    if (phase === "archive") requireThat(storeHead === archiveSha, "Unexpected external archive head");
    else {
      const file = archive + "/evidence/receipt.json";
      requireThat(stableJson(commitParents(store, storeHead)) === stableJson([archiveSha]) &&
        stableJson(changedFiles(store, archiveSha, storeHead)) === stableJson([file]) &&
        !after.has(file) && isRegular(entries(store, storeHead, [file]).get(file)) &&
        o["receipt-path"] === file && o.receiptBytes.equals(runGit(store, MAX_EVIDENCE_BYTES, ["cat-file", "blob", storeHead + ":" + file])),
      "External receipt commit or published bytes mismatch");
    }
  }
  let current = approved;
  if (progress !== plan) {
    const tasks = root(change) + "tasks.md";
    requireThat(stableJson(commitParents(store, progress)) === stableJson([plan]) &&
      stableJson(changedFiles(store, plan, progress)) === stableJson([tasks]), "Expected only external native task progress");
    current = planning(store, progress, change, true);
    requireThat(current.complete && current.digest === approved.digest, "External planning inputs or tasks changed");
    const before = committedDocument(store, plan, tasks);
    verifyTaskEdits(before, committedDocument(store, progress, tasks), taskLines(before).states,
      approved.taskStates.map(task => task.id));
  }
  if (integrated) requireThat(current.complete, "Incomplete external tasks");
  const gates = goal.contract.gates;
  requireThat(Boolean(o["gate-run"]) === Boolean(o["gate-run-sha256"]), "Provide both --gate-run and --gate-run-sha256");
  if (o["gate-run"]) {
    const bytes = readBounded(o["gate-run"]);
    requireThat(sha256(bytes) === o["gate-run-sha256"] && verifyGateRun(JSON.parse(decode(bytes, "Invalid gate evidence")),
      { implementation: repo, head, tree, mode: "goal-first", plan, planDigest, change, gates }).passed, "Invalid external gate run");
  }
  clean(store, storeHead, false);
  clean(repo, target, false);
  const binding = { storeId, storeParentSha, storePlanSha: plan, storeArchiveSha: o.storeArchiveSha ?? null, planDigest };
  return { ok: true, change, mode: "goal-first", base, head, plan, planDigest, tree, gates, codeRepo: repo, codeParentSha: base,
    codeHeadSha: head, openspecStore: store, store: binding, storeHead, progress, tasksComplete: current.complete,
    ...(foreignMode(o) ? { scope: goal.contract.scope, integrationMode: o.integrationMode } : {}),
    ...(closing ? { archive } : {}), ...(phase === "freeze" ? { context } : {}) };
}

export const candidate = scopedGit(candidateImpl);
function candidateImpl(o, requireCheckout = true) {
  foreignMode(o);
  if (externalSelection(o)) return externalSnapshot(o);
  const { repo, change, target } = o;
  repository(repo);
  const base = commit(repo, o.base);
  const head = commit(repo, o.head);
  const plan = commit(repo, o.plan);
  const mode = o.mode ?? "task-guided";
  requireThat(["goal-first", "task-guided"].includes(mode), "Unknown candidate mode");
  root(change);
  ancestor(repo, base, head);
  ancestor(repo, plan, head);
  if (requireCheckout) clean(repo, head);
  const parents = commitParents(repo, plan);
  checkCandidateParent({ ...o, base, plan }, parents);
  const context = mode === "goal-first" || target && parents.length === 1
    ? policyContext({ repo, change, plan, target }) : null;
  const custom = Boolean(context?.lowTouch);
  if (custom) {
    requireThat(context.parent === base, "Candidate base differs from the adopting plan parent");
    const prefix = root(change);
    requireThat(changedFiles(repo, plan, head).every((file) => !file.startsWith(prefix) || file === prefix + "tasks.md"),
      "Candidate changed the frozen planning package outside native task progress");
  }
  const approved = planning(repo, plan, change, custom);
  const current = planning(repo, head, change, custom);
  if (context?.intentDriven) verifyCandidateAdrs({ ...o, base, plan, head });
  let planDigest = current.digest;
  let gates;
  if (mode === "goal-first") {
    requireThat(context?.goalFirstOptIn && context.parent === base, "Candidate lacks integrated Goal-First policy");
    const goal = goalSnapshot(repo, head, change, context.parent, current);
    const frozen = goalSnapshot(repo, plan, change, context.parent, approved);
    requireThat(goal.digest === frozen.digest, "Goal Contract changed after approval");
    requireThat(current.normalizedTasksSha256 === approved.normalizedTasksSha256, "Native outcome task changed after approval");
    const allowed = [...frozen.contract.scope, `${root(change)}tasks.md`];
    const outside = changedFiles(repo, plan, head).filter((file) => !safePlanningPath(file) || !withinScope(file, allowed));
    if (outside.length) verifyMechanicalCompanions({ repo, parent: context.parent,
      plan, head, scope: frozen.contract.scope, paths: outside });
    requireThat(o["expect-plan"] !== undefined, "Goal-First requires an expected contract digest");
    planDigest = goal.digest;
    gates = frozen.contract.gates;
  } else requireThat(current.digest === approved.digest, "Planning content changed after approval");
  requireThat(Boolean(o["gate-run"]) === Boolean(o["gate-run-sha256"]), "Provide both --gate-run and --gate-run-sha256");
  if (o["expect-plan"] !== undefined) requireThat(o["expect-plan"] === planDigest, "Approved plan digest mismatch");
  const tree = git(repo, "rev-parse", `${head}^{tree}`).trim();
  if (o["gate-run"]) {
    const options = { implementation: repo, head, tree, mode, plan, planDigest, change, gates };
    const bytes = readBounded(o["gate-run"]);
    requireThat(sha256(bytes) === o["gate-run-sha256"], "Retained gate evidence file identity mismatch");
    const attested = verifyGateRun(JSON.parse(decode(bytes, "Gate evidence is not valid UTF-8")), options);
    requireThat(attested.passed, "Failed exact-SHA disposable gate evidence");
  }
  if (requireCheckout) clean(repo, head);
  return { base, head, plan, planDigest, tree, ...(context?.intentDriven ? { intentAdr: true } : {}), tasksComplete: current.complete, ...(custom ? { customPlanning: true } : {}) };
}
export const proveTaskCompletion = scopedGit(proveTaskCompletionImpl);
function proveTaskCompletionImpl(input, reviewedParent, acceptedTaskIds) {
  const { repo, head, change } = input;
  const child = candidate(input, false);
  const parent = candidate({ ...input, head: reviewedParent, "gate-run": undefined, "gate-run-sha256": undefined }, false);
  requireThat(child.customPlanning && parent.planDigest === child.planDigest, "Task completion exception lacks integrated authority or matching plan");
  const parents = commitParents(repo, head);
  requireThat(parents.length === 1 && parents[0] === reviewedParent, "Task completion requires the exact reviewed direct parent");
  const file = root(change) + "tasks.md";
  requireThat(JSON.stringify(changedFiles(repo, reviewedParent, head)) === JSON.stringify([file]),
    "Task completion may change only the native tasks.md");
  requireThat(entries(repo, reviewedParent, [file]).get(file).mode === entries(repo, head, [file]).get(file).mode,
    "Task completion changed the task file mode");
  requireThat(Array.isArray(acceptedTaskIds) && acceptedTaskIds.length && new Set(acceptedTaskIds).size === acceptedTaskIds.length &&
    acceptedTaskIds.every((id) => /^\d+\.\d+$/.test(id)), "Missing or ambiguous accepted native task IDs");
  const before = committedDocument(repo, reviewedParent, file);
  const after = committedDocument(repo, head, file);
  const { states } = taskLines(before);
  const taskIds = verifyTaskEdits(before, after, states, acceptedTaskIds);
  return { reviewedParent, acceptanceChild: head, taskIds };
}

function evidence(file, versions = [1]) {
  const absolute = path.resolve(file);
  const before = lstatSync(absolute);
  requireThat(before.isFile() && !before.isSymbolicLink() && before.size <= MAX_EVIDENCE_BYTES, "Expected a regular bounded evidence JSON file");
  let descriptor;
  try { descriptor = openSync(absolute, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0)); }
  catch { throw new Error("Expected a regular bounded evidence JSON file"); }
  try {
    const info = fstatSync(descriptor);
    requireThat(info.isFile() && info.size <= MAX_EVIDENCE_BYTES && info.dev === before.dev && info.ino === before.ino, "Evidence file changed while it was opened");
    const buffer = Buffer.alloc(info.size + 1);
    let total = 0;
    while (total < buffer.length) {
      const read = readSync(descriptor, buffer, total, buffer.length - total, null);
      if (read === 0) break;
      total += read;
    }
    requireThat(total === info.size, "Evidence file changed while it was read");
    const bytes = buffer.subarray(0, total);
    const source = decode(bytes, "Evidence file is not valid UTF-8");
    let value;
    try { value = JSON.parse(source); } catch { throw new Error("Evidence file is not valid JSON"); }
    requireThat(value && typeof value === "object" && !Array.isArray(value) && versions.includes(value.schemaVersion), "Unsupported evidence schema");
    return { value, bytes, sha256: sha256(bytes) };
  } finally { closeSync(descriptor); }
}
// Check every in-range closure edge.
function fresh(repo, verified, target, change, limit) {
  const commits = git(repo, "rev-list", `${verified}..${target}`).trim().split("\n").filter(Boolean);
  requireThat(commits.length <= limit, `Closure history is too large to verify (${commits.length} commits > ${limit})`);
  const known = new Set([verified, ...commits]);
  const trees = new Map([[verified, entries(repo, verified)]]);
  const tree = (ref) => {
    if (!trees.has(ref)) trees.set(ref, entries(repo, ref));
    return trees.get(ref);
  };
  for (const sha of commits) {
    const [current, ...parents] = git(repo, "rev-list", "--parents", "-n", "1", sha).trim().split(/\s+/);
    requireThat(current === sha && parents.length > 0, "Closure history contains an unrelated root commit");
    for (const parent of parents.filter((value) => known.has(value))) verifyArchiveEdge(tree(parent), tree(sha), change, `commit ${sha}`);
  }
  verifyArchiveEdge(tree(verified), tree(target), change, `verified..target ${target}`);
  const after = tree(target);
  const archives = archivesIn(after, change);
  requireThat(archives.length <= 1, "Duplicate canonical change archives");
  if (archives.length) requireThat(![...after.keys()].some((file) => file.startsWith(root(change))), "Both active and archived canonical change exist");
}
export const verifyArchive = scopedGit(async options => {
  foreignMode(options);
  if (!externalSelection(options)) return verifyArchiveImpl(options);
  const { target = options.verified, storeTarget, storeArchiveSha, receiptFile, committedReceiptPath } = options;
  const result = await receipt({ ...options, target, storeTarget, storeArchiveSha,
    receipt: receiptFile, "receipt-path": committedReceiptPath });
  requireThat(result.receiptSha256 === options.receiptSha256 && result.archive === options.archive &&
    result.verified === options.verified, "External archive reference mismatch");
  return result;
});
async function verifyArchiveImpl({ repo, change, verified, head, archive, receiptSha256, receiptFile, committedReceiptPath,
  issue, policyTarget, integrationReference, prFixLineage, verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }) {
  repository(repo);
  root(change);
  requireThat(archivePattern(change).test(archive + "/"), "Archive identity mismatch");
  ancestor(repo, commit(repo, verified), commit(repo, head));
  const tree = entries(repo, head);
  requireThat(archivesIn(tree, change)[0] === archive + "/", "Expected the exact containing archive");
  requireThat(typeof committedReceiptPath === "string" && committedReceiptPath.startsWith(archive + "/evidence/"),
    "Committed archive receipt path mismatch");
  const entry = tree.get(receiptPath(committedReceiptPath, change));
  requireThat(isRegular(entry) && sha256(runGit(repo, MAX_EVIDENCE_BYTES + 1, ["cat-file", "blob", entry.oid])) === receiptSha256,
    "Committed archive receipt identity mismatch");
  return receipt({ repo, change, target: head, receipt: receiptFile, issue, allowIssueAbsent: true,
    "receipt-path": committedReceiptPath, limit: MAX_CLOSURE_COMMITS, policyTarget, integrationReference, prFixLineage,
    verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }, false);
}
export const exactTree = scopedGit(exactTreeImpl);
function exactTreeImpl(repo, head) {
  repository(repo);
  return git(repo, "rev-parse", `${commit(repo, head)}^{tree}`).trim();
}
function receiptPath(value, change) {
  requireThat(text(value), "Receipt path must name a committed evidence JSON file");
  requireThat(!path.isAbsolute(value) && !value.includes("\\"), "Receipt path must be a repository-relative POSIX path");
  requireThat(value.split("/").every((segment) => segment && segment !== "." && segment !== ".."), "Receipt path must not contain empty, '.' or '..' segments");
  const active = root(change);
  const owner = value.startsWith(active) ? active : (value.match(archivePattern(change)) ?? [null])[0];
  requireThat(owner, "Receipt path must be inside the selected change or its archive");
  const relative = value.slice(owner.length);
  requireThat(relative.startsWith("evidence/") && relative.endsWith(".json"), "Receipt path must name a committed evidence JSON file");
  return value;
}
async function receipt(o, requireCheckout = true) {
  if (externalSelection(o)) {
    const { externalFinish } = await import("./protected-finish.mjs");
    return externalFinish(o, true);
  }
  foreignMode(o);
  const { repo, change, "receipt-path": publishedPath, directEditCustody, finishCheckpoint, finishRemote,
    prFixLineage, verifyHandover } = o;
  const record = evidence(o.receipt, [1, 2, 3]);
  const { value, sha256: receiptSha256 } = record;
  requireThat(value.integrationMode !== "external-upstream", "Foreign receipt requires explicit external-upstream custody");
  const { historicalWaivedReceipt, replayHistoricalWaivedReceipt, waivedReceiptKind, waivedReceiptProvenance } = await import("./waived-receipt.mjs");
  if (historicalWaivedReceipt(value, receiptSha256)) {
    const archived = replayHistoricalWaivedReceipt(record, o);
    if (requireCheckout) clean(repo, archived.target, false);
    return archived;
  }
  const waived = value.schemaVersion === 3 || value.recordKind === waivedReceiptKind
    ? waivedReceiptProvenance(value) : undefined;
  verifyEvidenceIdentity(value, o);
  const mode = value.mode ?? "task-guided";
  const { prFixLineage: lineage, taskCompletion: completion, directEditCustody: direct,
    review: sealedReview } = value;
  const isArchive = () => archivePattern(change).test(publishedPath ?? "");
  const policyTarget = o.policyTarget ?? o["policy-target"] ?? lineage?.policyTarget ?? o.target;
  if (lineage) {
    requireThat(value.directEditCustody && publishedPath === undefined || isArchive(), "PR-fix receipt requires archive custody");
    ancestor(repo, commit(repo, policyTarget), commit(repo, o.target));
  }
  const snapshot = candidate({ ...o, target: policyTarget, mode, base: value.base, head: value.head, plan: value.plan,
    "expect-plan": value.planDigest }, false);
  requireThat(snapshot.tasksComplete, "Incomplete implementation tasks cannot complete a change");
  verifyReceiptCustody(value, o, waived);
  const [integrated, verified, target] = [value.integrated, value.verified, o.target].map((ref) => commit(repo, ref));
  ancestor(repo, snapshot.head, integrated);
  ancestor(repo, integrated, verified);
  ancestor(repo, verified, target);
  const policy = commitParents(repo, snapshot.plan).length === 1 ?
    policyContext({ repo, change, plan: snapshot.plan, target: policyTarget }) : null;
  const replayRequest = { repo, change, head: snapshot.head, base: snapshot.base,
    plan: snapshot.plan, mode, target: policyTarget, "expect-plan": snapshot.planDigest };
  const pullRequest = value.integrationReference;
  let replay;
  if (policy?.proofLevel) {
    if (direct) {
      requireThat(direct.schemaVersion === 1 && direct.kind === "direct-edit" &&
        Object.keys(direct).sort().join(",") === "custodySha256,integratedGateSha256,kind,schemaVersion" &&
        direct.custodySha256 === directEditCustody.sha256, "Invalid direct-edit receipt disposition");
      const { replayDirectEditCustody } = await import("./protected-finish.mjs");
      replay = await replayDirectEditCustody(replayRequest, { ...o, pullRequest, integrated, verified, waived,
        archiveHead: isArchive() ? target : null, receiptSha256 });
      requireThat(direct.integratedGateSha256 === replay.integratedGateSha256, "Direct-edit integrated gate hash differs");
    } else {
      requireThat(finishCheckpoint && finishRemote, "Receipt is missing independently retained review proof custody");
      const { replayFinishReviewProvenance } = await import("./protected-finish.mjs");
      replay = await replayFinishReviewProvenance(replayRequest,
        { ...o, pullRequest, integrated, verified, archiveHead: target });
    }
  } else requireThat(!direct, "Direct-edit custody requires an adopting review policy");
  let fix;
  let gateAuthority;
  if (lineage) {
    const verifier = await import("./pr-fix-lineage.mjs");
    if (replay?.prFix) {
      ({ proof: fix, gateAuthority } = replay.prFix);
    } else if (mode === "task-guided" || lineage.schemaVersion === 2) {
      const { replayPrFixFinish } = await import("./protected-finish.mjs");
      ({ proof: fix, gateAuthority } = await replayPrFixFinish(replayRequest, { ...o, pullRequest, integrated, verified }));
    } else {
      ({ proof: fix } = await verifier.verifyPrFixLineage(replayRequest, prFixLineage, verifyHandover, { pullRequest }));
    }
    requireThat(stableJson(fix) === stableJson(lineage), "Receipt PR-fix lineage differs from replay");
    const { reference, session } = fix.ancestorReview;
    requireThat(sealedReview?.reference === reference && sealedReview?.reviewer === session,
      "Receipt review does not identify the independently reviewed ancestor");
    verifier.verifyPrFixIntegration(replayRequest, fix, integrated, verified);
  }
  if (completion) {
    const proof = proveTaskCompletion({ ...replayRequest, head: direct && lineage ? completion.acceptanceChild : snapshot.head,
      target: o.policyTarget ?? o.target }, completion.reviewedParent, completion.taskIds);
    requireThat(proof.acceptanceChild === completion.acceptanceChild && JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds),
      "Receipt task completion differs from Git proof");
  }
  const { reviewProof, closureReviewProof } = verifyReceiptReview(value, snapshot, o, replay, fix, waived);
  if (snapshot.intentAdr) verifyIntegrated({ ...snapshot, repo, change }, [integrated, verified]);
  for (const ref of [integrated, verified]) {
    const current = planning(repo, ref, change, snapshot.customPlanning);
    const digest = mode === "goal-first" ? goalSnapshot(repo, ref, change, snapshot.base, current).digest : current.digest;
    requireThat(digest === snapshot.planDigest && current.complete, "Integrated planning content changed or tasks incomplete");
  }
  if (direct) (await import("./finish-readiness.mjs")).verifyDirectReceiptRows(value, directEditCustody, replayRequest, replay);
  verifyReceiptGates(value, snapshot, verified, replay, gateAuthority);
  fresh(repo, verified, target, change, o.limit);
  if (publishedPath !== undefined) {
    const published = receiptPath(publishedPath, change);
    const entry = entries(repo, target).get(published);
    requireThat(entry && isRegular(entry), "Published receipt must be a committed regular file");
    const bytes = runGit(repo, MAX_EVIDENCE_BYTES + 1, ["cat-file", "blob", entry.oid]);
    requireThat(bytes.equals(record.bytes), "Published receipt bytes differ from the supplied evidence file");
  }
  if (requireCheckout) clean(repo, target, false);
  else repository(repo);
  return { ...snapshot, integrated, verified, target, receiptSha256, ...(reviewProof ? { reviewProof } : {}),
    ...(waived ? { ...waived, deterministicClosureEligible: false } : {}),
    ...(closureReviewProof ? { closureReviewProof } : {}), ...(completion ? { taskCompletion: completion } : {}), ...(fix ? { prFixLineage: fix } : {}) };
}
export const verifyReceiptEvidence = scopedGit(receipt);

export const integratedPolicyContext = scopedGit(integratedPolicyContextImpl);
function integratedPolicyContextImpl(repo, parent, target, allowUnintegratedParent = false) {
  repository(repo);
  commit(repo, parent);
  commit(repo, target);
  let integrated = true;
  try { ancestor(repo, parent, target); }
  catch (error) {
    if (!allowUnintegratedParent) throw error;
    integrated = false;
  }
  const contractInputs = {};
  let rootContractSource = "";
  for (const [file, bytes] of contributorContracts(repo, parent, entries(repo, parent))) {
    contractInputs[file] = sha256(bytes);
    if (file === "AGENTS.md" || (file === "CLAUDE.md" && !contractInputs["AGENTS.md"])) {
      rootContractSource = decode(bytes, `Invalid contributor contract UTF-8: ${file}`);
    }
  }
  return integratedContractPolicy(rootContractSource, integrated, parent, target, contractInputs);
}

function commitParents(repo, ref) {
  return git(repo, "rev-list", "--parents", "-n", "1", ref).trim().split(/\s+/).slice(1);
}

export const policyContext = scopedGit(policyContextImpl);
function policyContextImpl(o, { allowUnintegratedParent = false } = {}) {
  foreignMode(o);
  if (externalSelection(o)) return externalSnapshot(o, "freeze").context;
  const { repo, target, change } = o;
  repository(repo);
  const plan = commit(repo, o.plan);
  const parents = commitParents(repo, plan);
  requireThat(parents.length === 1, "Plan must have one integrated parent");
  const context = integratedPolicyContext(repo, parents[0], target, allowUnintegratedParent);
  const result = planning(repo, plan, change, Boolean(context.lowTouch));
  const changedPaths = changedFiles(repo, context.parent, plan);
  const intentDriven = context.intentAdr && verifyPlan(repo, context.parent, plan, change, changedPaths, result.inputs);
  return { ...context, ...(intentDriven ? { intentDriven } : {}), change, plan, planDigest: result.digest, inputs: result.inputs, ...(context.lowTouch ? { modes: result.modes } : {}),
    inventory: result.inventory, changedPaths };
}
export const draftPolicyContext = scopedGit(o => draftPolicyContextImpl(o));
function draftPolicyContextImpl(o, externalInventory) {
  foreignMode(o);
  if (externalSelection(o)) return externalDraft(o);
  const { repo, target, change } = o;
  const context = integratedPolicyContext(repo, o.parent, target);
  const { parent } = context;
  const draftHead = o.draftHead ?? parent;
  requireThat(git(repo, "rev-parse", "HEAD").trim() === draftHead, "Draft checkout is not at the declared integrated parent or predecessor");
  if (o.draftHead) requireThat(policyContext({ ...o, plan: draftHead }).parent === parent,
    "Superseded plan does not share the integrated draft parent");
  const draft = planningWorktree(repo, change, Boolean(context.lowTouch || externalInventory),
    context.intentAdr && parent, o.unattended, externalInventory);
  const changes = git(repo, "diff", "--name-only", "-z", "--no-renames", "--ignore-submodules=none", parent, "--");
  const untracked = git(repo, "ls-files", "--others", "--exclude-standard", "-z");
  const staged = git(repo, "diff", "--cached", "--name-only", "-z", "--no-renames", parent, "--");
  const changedPaths = [...new Set([changes, untracked, staged].flatMap((list) => list.split("\0").filter(Boolean)))].sort();
  if (draft.intentDriven) confineAdrDraft(change, changedPaths, draft.inputs);
  return { ...context, ...draft, plan: null, planDigest: null, changedPaths };
}

const print = (value) => writeFileSync(1, `${JSON.stringify(value)}\n`);
async function main() {
  childEnv();
  const { command, options: o } = parseExternalGuardArguments(process.argv.slice(2));
  const { repo, change, parent, target, plan } = o;
  const success = (value) => print({ ok: true, ...value });
  repository(repo);
  if (externalSelection(o)) {
    if (command === "planning-worktree") return print(externalDraft(o));
    if (command === "planning") return success(externalSnapshot(o, "freeze"));
    if (command === "review") {
      const snapshot = candidate(o);
      const review = evidence(o.review).value;
      verifyEvidenceReview(review, snapshot, { ...o, allowIssueAbsent: foreignMode(o) && o.issue === null });
      verifyReceiptGates({ review, gates: review.gates }, snapshot, snapshot.head, undefined, snapshot);
      return success(snapshot);
    }
  }
  if (command === "planning-worktree") {
    requireThat(Boolean(parent) === Boolean(target), "Provide both draft parent and integrated target");
    const policy = parent && integratedPolicyContext(repo, parent, target);
    return print(planningWorktree(repo, change, Boolean(policy?.lowTouch), policy?.intentAdr && policy.parent));
  }
  if (command === "policy-context") return print(policyContext(o));
  if (command === "planning") {
    const head = commit(repo, o.head);
    requireThat(Boolean(plan) === Boolean(target), "Provide both exact plan and integrated target");
    const context = plan && policyContext(o);
    if (context) ancestor(repo, context.plan, head);
    const result = planning(repo, head, change, Boolean(context?.lowTouch));
    if (context?.intentDriven) verifyHead(o, head, result.inputs);
    const { digest: planDigest, inputs, inventory } = result;
    return success({ head, change, planDigest, inputs, inventory });
  }
  if (command === "candidate") return success(candidate(o));
  if (command === "review") {
    requireThat(o.mode !== "goal-first", "Use the packaged delivery result decision for Goal-First review");
    const snapshot = candidate(o);
    if (target && commitParents(repo, snapshot.plan).length === 1) {
      const context = policyContext({ repo, change, plan: snapshot.plan, target });
      requireThat(!context.proofLevel, "Use sealed Direct-CLI handover for governed review admission");
    }
    verifyEvidenceReview(evidence(o.review).value, snapshot, o);
    return success(snapshot);
  }
  const { limit, prFixLineage, finishCheckpoint, finishRemote, directEditCustody, directClosure } = guardReceiptOptions(o, MAX_CLOSURE_COMMITS);
  const verifyHandover = prFixLineage || finishCheckpoint || directEditCustody ? (await import("./delivery-cli.mjs")).verifyHandover : undefined;
  success(await receipt({ ...o, limit, prFixLineage, verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }));
}
function isMain() {
  try { return realpathSync(process.argv[1]) === realpathSync(new URL(import.meta.url)); }
  catch { return false; }
}
if (isMain()) {
  scopedGit(main)().catch((error) => { print({ ok: false, error: error.message }); process.exitCode = 1; });
}
