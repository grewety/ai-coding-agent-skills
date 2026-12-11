#!/usr/bin/env node
// Read-only OpenSpec evidence checks.
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { childEnv, fullOid, git, immutableReads, inspectAttributeFree, inspectImmutableStore,
  rememberImmutable, repositoryTopology, runGit, scopedGit, verifyCommit as commit } from "./git-environment.mjs";
import { directReviewAdopted, readLowTouchPolicy, readReviewProofLevel } from "./low-touch-policy.mjs";
import { planningBudget, planningLayout, planningLimits, safePlanningPath, intentAdrAdopted } from "./planning-inventory.mjs";
import { readBounded, sha256, stableJson, verifyGateRun } from "./evidence-retention.mjs";
import { createPrFixRange } from "./pr-fix-lineage.mjs";
import { createPlanningInventory, guardReceiptOptions, parseGuardArguments, verifyMechanicalCompanions } from "./delivery-preflight.mjs";
import { goalContractIdentity, readGoalContract, withinScope } from "./delivery-control.mjs";

import { checkoutObservation, ignoredOutputs } from "./change-workspace.mjs";
export { checkoutObservation, standaloneCheckoutObservation } from "./change-workspace.mjs";

import { archivePattern, archivesIn, isRegular, verifyArchiveEdge } from "./records-maintenance.mjs";
import { confineAdrDraft, createAdrGuard } from "./adr-guard.mjs";

const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const decode = (bytes, message) => {
  try { return decoder.decode(bytes); } catch { throw new Error(message); }
};
const text = (value) => typeof value === "string" && value.trim().length > 0;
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
  const tree = new Map();
  requireThat(!output || output.endsWith("\0"), "Incomplete Git tree inventory");
  for (const line of output.split("\0").slice(0, -1)) {
    const separator = line.indexOf("\t");
    requireThat(separator > 0, "Malformed tree entry");
    const [mode, type, oid] = line.slice(0, separator).split(" ");
    requireThat(/^[0-7]{6}$/.test(mode ?? "") && /^[a-f0-9]{40,64}$/.test(oid ?? ""), "Malformed tree entry");
    const file = line.slice(separator + 1);
    requireThat(!tree.has(file), "Duplicate Git planning path");
    tree.set(file, { mode, type, oid });
  }
  return tree;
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
  const layout = planningLayout(change);
  const proposal = `${layout.directory}/proposal.md`;
  const task = `${layout.directory}/tasks.md`;
  // Preserve legacy content identity before packet-cap adoption.
  const isDelta = (file) => file.startsWith(`${layout.specs}/`);
  const paths = Object.keys(snapshot.inputs).filter((file) => policy.intentAdr || policy.lowTouch?.maxPackets !== undefined ||
    file === proposal || file === task || isDelta(file)).sort();
  requireThat(paths.includes(proposal) && paths.includes(task) && paths.some(isDelta),
    "Incomplete Goal Contract content inventory");
  const tree = entries(repo, ref, paths);
  const files = paths.map((file) => {
    const entry = tree.get(file);
    requireThat(entry?.type === "blob" && ["100644", "100755"].includes(entry.mode), "Invalid Goal Contract content file");
    return { path: file, mode: entry.mode, sha256: file === task ? snapshot.normalizedTasksSha256 : snapshot.inputs[file] };
  });
  const { contract } = goal;
  return sha256(stableJson({ domain: "openspec-goal-contract-content-v1", change, files, contract,
    policy: { goalFirstOptIn: policy.goalFirstOptIn, delegatedRuntime: policy.delegatedRuntime,
      proposeToFreeze: policy.proposeToFreeze, lowTouch: policy.lowTouch ?? null,
      directReviewer: policy.directReviewer ?? false, proofLevel: policy.proofLevel ?? null, markers: policy.contractMarkers } }));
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

export const candidate = scopedGit(candidateImpl);
function candidateImpl(o, requireCheckout = true) {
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
  requireThat(states.every(({ id }) => id) && new Set(states.map(({ id }) => id)).size === states.length &&
    acceptedTaskIds.every((id) => states.some((task) => task.id === id)), "Ambiguous or unknown native task ID");
  const expected = before.split("");
  const taskIds = [];
  for (const { id, state, offset } of states) {
    if (before[offset] === after[offset]) continue;
    requireThat(state === " " && after[offset] === "x" && acceptedTaskIds.includes(id),
      "Task completion requires a lowercase unchecked-to-checked edit on an accepted native task");
    expected[offset] = "x";
    taskIds.push(id);
  }
  requireThat(taskIds.length && expected.join("") === after, "Task completion contains other byte changes");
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
function identity(value, o) {
  requireThat(o.allowIssueAbsent === true && o.issue === null ||
    /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/issues\/[1-9][0-9]*$/.test(o.issue ?? ""), "Expected a canonical GitHub issue URL");
  requireThat(value.change === o.change && value.issueUrl === o.issue, "Evidence change/issue identity mismatch");
}
function gates(value, ref) {
  requireThat(Array.isArray(value) && value.length > 0, "Missing executed gate evidence");
  for (const gate of value) requireThat(gate && text(gate.command) && gate.commit === ref && gate.exitCode === 0 && text(gate.evidence), "Failed, missing or wrong-revision gate evidence");
}
function review(value, snapshot, o) {
  requireThat(value && typeof value === "object", "Missing review evidence");
  requireThat(value.schemaVersion === 1, "Unsupported review schema");
  identity(value, o);
  requireThat(value.head === snapshot.head && value.planDigest === snapshot.planDigest, "Review names a stale candidate or plan");
  requireThat(value.verdict === "pass" && Array.isArray(value.findings) && value.findings.length === 0, "Unresolved review findings");
  requireThat(text(value.reviewer) && text(value.reference), "Missing independent review references");
  if (!o.directGates) gates(value.gates, snapshot.head);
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
export const verifyArchive = scopedGit(verifyArchiveImpl);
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
  const { repo, change, "receipt-path": publishedPath, directEditCustody, finishCheckpoint, finishRemote,
    prFixLineage, verifyHandover, integrationReference } = o;
  const record = evidence(o.receipt, [1, 2, 3]);
  const { value, sha256: receiptSha256 } = record;
  const { historicalWaivedReceipt, replayHistoricalWaivedReceipt, waivedReceiptKind, waivedReceiptProvenance } = await import("./waived-receipt.mjs");
  if (historicalWaivedReceipt(value, receiptSha256)) {
    const archived = replayHistoricalWaivedReceipt(record, o);
    if (requireCheckout) clean(repo, archived.target, false);
    return archived;
  }
  const waived = value.schemaVersion === 3 || value.recordKind === waivedReceiptKind
    ? waivedReceiptProvenance(value) : undefined;
  identity(value, o);
  const mode = value.mode ?? "task-guided";
  const { prFixLineage: lineage, taskCompletion: completion, directEditCustody: direct,
    review: sealedReview, schemaVersion } = value;
  const isArchive = () => archivePattern(change).test(publishedPath ?? "");
  const policyTarget = o.policyTarget ?? o["policy-target"] ?? lineage?.policyTarget ?? o.target;
  if (lineage) {
    requireThat(value.directEditCustody && publishedPath === undefined || isArchive(), "PR-fix receipt requires archive custody");
    ancestor(repo, commit(repo, policyTarget), commit(repo, o.target));
  }
  const snapshot = candidate({ ...o, target: policyTarget, mode, base: value.base, head: value.head, plan: value.plan,
    "expect-plan": value.planDigest }, false);
  requireThat(snapshot.tasksComplete, "Incomplete implementation tasks cannot complete a change");
  requireThat(schemaVersion === 1 || direct && value.bootstrapDisposition === undefined, "Receipt schema requires direct-edit custody");
  requireThat(!waived || direct && !completion && !lineage, "Waived receipt requires exact-head custody");
  requireThat(!(direct && (finishCheckpoint || finishRemote)) &&
    Boolean(direct) === Boolean(directEditCustody) && (!o.directClosure || direct), "Direct-edit custody conflicts or is missing");
  requireThat((direct || !(completion && lineage)) && Boolean(lineage) === Boolean(prFixLineage), "Receipt PR-fix custody is missing or conflicts with task completion");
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
  const reviewedHead = replay?.rebase?.reviewedHead ?? completion?.reviewedParent ?? fix?.reviewedAncestor ?? snapshot.head;
  let reviewRecord = sealedReview;
  if (waived) {
    requireThat(replay?.waivedFindings && reviewRecord?.verdict === "findings" &&
      stableJson(reviewRecord.findings) === stableJson(replay.waivedFindings), "Waived receipt differs from sealed findings");
    reviewRecord = { ...reviewRecord, verdict: "pass", findings: [] };
  }
  review(reviewRecord, { ...snapshot, head: reviewedHead, planDigest: replay?.rebase?.originalPlanDigest ?? snapshot.planDigest }, { ...o, directGates: Boolean(direct) });
  const { reviewProof, closureReviewProof, completion: anchoredCompletion } = replay ?? {};
  if (replay) {
    requireThat(Boolean(completion) === Boolean(anchoredCompletion) &&
      (!completion || completion.reviewedParent === anchoredCompletion.reviewedParent &&
        completion.acceptanceChild === anchoredCompletion.acceptanceChild && stableJson(completion.taskIds) === stableJson(anchoredCompletion.taskIds)) &&
      stableJson(reviewProof) === stableJson(value.reviewProof) && reviewProof.reviewedHead === reviewedHead &&
      sealedReview.reference === reviewProof.reference && sealedReview.reviewer === reviewProof.session,
    "Receipt review proof differs from the independently sealed review");
  } else requireThat(value.reviewProof === undefined, "Unexpected review proof for an earlier parent");
  const { issue } = o;
  const prPrefix = issue === null ? null : issue.split("/issues/")[0] + "/pull/";
  requireThat((integrationReference === undefined || pullRequest === integrationReference) &&
    (prPrefix === null ? text(integrationReference) : typeof pullRequest === "string" &&
      pullRequest.startsWith(prPrefix) && /^[1-9][0-9]*$/.test(pullRequest.slice(prPrefix.length))),
  "Missing canonical integration PR reference");
  if (snapshot.intentAdr) verifyIntegrated({ ...snapshot, repo, change }, [integrated, verified]);
  for (const ref of [integrated, verified]) {
    const current = planning(repo, ref, change, snapshot.customPlanning);
    const digest = mode === "goal-first" ? goalSnapshot(repo, ref, change, snapshot.base, current).digest : current.digest;
    requireThat(digest === snapshot.planDigest && current.complete, "Integrated planning content changed or tasks incomplete");
  }
  if (direct) (await import("./finish-readiness.mjs")).verifyDirectReceiptRows(value, directEditCustody, replayRequest, replay);
  else gates(value.gates, verified);
  const { hermes } = value;
  if (replay?.hermes) requireThat(hermes?.command === "npm run test:security" &&
    hermes.commit === verified && hermes.exitCode === 1 && hermes.baselineDisposition?.baselineSha === snapshot.base &&
    stableJson(hermes.baselineDisposition) === stableJson(replay.hermes), "Receipt Hermes disposition differs from independently verified gates");
  else if (direct) requireThat(hermes === undefined, "Unexpected Hermes baseline disposition");
  if (gateAuthority) {
    const { gates: approved } = gateAuthority;
    for (const rows of [sealedReview.gates, value.gates]) {
      requireThat(stableJson(rows.map(({ argv }) => argv)) === stableJson(approved) &&
        rows.every(({ command }, index) => command === approved[index].join(" ")), "Receipt gate commands differ from approved acceptance");
    }
  }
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
  const source = rootContractSource.replace(/^ {0,3}(`{3,}|~{3,}).*\r?\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm, "");
  const contractMarkers = source.split(/\r?\n/).filter((line) => /^<!-- openspec-[^\r\n]* -->$/.test(line));
  const markers = [...source.matchAll(/^<!-- openspec-delivery-mode: ([a-z-]+) -->\r?$/gm)];
  const goalFirstOptIn = markers.length === 1 && markers[0][1] === "goal-first";
  const workers = [...source.matchAll(/^<!-- openspec-worker-runtime: ([^\r\n]*?) -->\r?$/gm)];
  requireThat(!integrated || !workers.length || workers.length === 1 && workers[0][1] === "exclusive",
    "Ambiguous or unsupported exclusive worker runtime selection");
  const delegatedRuntime = integrated && workers.length === 1;
  const proposals = [...source.matchAll(/^<!-- openspec-proposal: ([^\r\n]*?) -->\r?$/gm)];
  const proposeToFinishReady = integrated && proposals.length === 1 && proposals[0][1] === "propose-to-finish-ready";
  const proposeToFreeze = integrated && proposals.length === 1 && ["propose-to-freeze", "propose-to-finish-ready"].includes(proposals[0][1]);
  const lowTouch = integrated ? readLowTouchPolicy(rootContractSource) : null;
  const intentAdr = integrated && intentAdrAdopted(rootContractSource);
  requireThat(!intentAdr || lowTouch, "Intent-Driven ADR custody requires bounded custom planning inventory");
  const directReviewer = Boolean(lowTouch && directReviewAdopted(rootContractSource));
  const proofLevel = integrated ? readReviewProofLevel(rootContractSource, directReviewer) : undefined;
  return { ok: integrated, parent, target, contractInputs, contractMarkers, ...(intentAdr ? { intentAdr } : {}), ...(lowTouch ? { lowTouch } : {}), ...(proofLevel ? { proofLevel } : {}),
    ...(directReviewer ? { directReviewer } : {}), goalFirstOptIn: integrated && goalFirstOptIn, delegatedRuntime, proposeToFreeze,
    ...(proposeToFinishReady ? { proposeToFinishReady: true } : {}) };
}

function commitParents(repo, ref) {
  return git(repo, "rev-list", "--parents", "-n", "1", ref).trim().split(/\s+/).slice(1);
}

export const policyContext = scopedGit(policyContextImpl);
function policyContextImpl(o, { allowUnintegratedParent = false } = {}) {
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
export const draftPolicyContext = scopedGit(draftPolicyContextImpl);
function draftPolicyContextImpl(o) {
  const { repo, target, change } = o;
  const context = integratedPolicyContext(repo, o.parent, target);
  const { parent } = context;
  const draftHead = o.draftHead ?? parent;
  requireThat(git(repo, "rev-parse", "HEAD").trim() === draftHead, "Draft checkout is not at the declared integrated parent or predecessor");
  if (o.draftHead) requireThat(policyContext({ ...o, plan: draftHead }).parent === parent,
    "Superseded plan does not share the integrated draft parent");
  const draft = planningWorktree(repo, change, Boolean(context.lowTouch), context.intentAdr && parent, o.unattended);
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
  const { command, options: o } = parseGuardArguments(process.argv.slice(2));
  const { repo, change, parent, target, plan } = o;
  const success = (value) => print({ ok: true, ...value });
  repository(repo);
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
    review(evidence(o.review).value, snapshot, o);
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
