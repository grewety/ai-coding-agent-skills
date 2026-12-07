import { candidate, commit, committedDocument, exactTree, goalSnapshot, planning, proveTaskCompletion, repository, verifyCandidateAdrs } from "./change-guard.mjs";
import { verifyPrFixLineage, verifyRebaseReview, verifyRemediationEvidence } from "./pr-fix-lineage.mjs";
import { capabilitySpec, planningLayout, validCapabilityPath } from "./planning-inventory.mjs";
import { readBounded, scopedPath, separate, sha256, stableJson, verifyGateRun, verifyRepresentation } from "./evidence-retention.mjs";
import { privateRecords, sealedObservation } from "./operator-records.mjs";
import { closeSync, constants, fstatSync, linkSync, lstatSync, openSync, readdirSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import { renameRecordsFileSync } from "./agent-configuration.mjs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { git, gitEnvironment } from "./git-environment.mjs";
import { verifyWaivedReceiptAuthority, waivedReceiptKind, waivedReceiptProvenance, verifyWaivedFindings } from "./waived-receipt.mjs";
import { captureCommand } from "./evidence-cli.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const requirementMark = /^### Requirement: (\S.*)$/;
const operationMark = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/;

// Compare the entire committed trees, not a path-limited diff. Only an exact
// relocation and the one independently pinned receipt can be record-only.
export function verifyRecordOnlyClosure({ repo, change, verified, head, archive, receiptPath, receiptSha256 }) {
  need(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(verified) && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head) &&
    /^[a-z0-9][a-z0-9-]*$/.test(change) && /^[a-f0-9]{64}$/.test(receiptSha256), "Invalid closure identity");
  const active = `openspec/changes/${change}/`;
  const prefix = 'openspec/changes/archive/';
  const date = archive?.slice(prefix.length, prefix.length + 10);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  need(archive === `${prefix}${date}-${change}` && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === date &&
    receiptPath?.startsWith(`${archive}/evidence/`) && /^evidence\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.json$/.test(receiptPath.slice(archive.length + 1)),
  "Invalid archive or receipt path");
  const git = (...args) => execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', repo, ...args],
    { env: gitEnvironment(process.env), maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  git('merge-base', '--is-ancestor', verified, head);
  const tree = (revision) => {
    const records = new TextDecoder('utf-8', { fatal: true }).decode(git('ls-tree', '-r', '-z', '--full-tree', revision)).split('\0').filter(Boolean);
    const result = new Map(records.map((record) => {
      const match = /^(100644|100755|120000|160000) (?:blob|commit) ([a-f0-9]{40,64})\t([^\0]+)$/.exec(record);
      need(match, 'Invalid committed tree entry');
      return [match[3], { mode: match[1], oid: match[2] }];
    }));
    need(result.size === records.length, 'Duplicate tree paths');
    return result;
  };
  const before = tree(verified), after = tree(head), archivePrefix = `${archive}/`;
  const moved = [...before.keys()].filter((name) => name.startsWith(active));
  need(moved.length > 0 && ![...before.keys()].some((name) => name.startsWith(archivePrefix)) &&
    ![...after.keys()].some((name) => name.startsWith(active)), 'Missing or ambiguous archive relocation');
  const equalEntry = (a, b) => a && b && a.mode === b.mode && a.oid === b.oid;
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    if (name.startsWith(active)) {
      const entry = before.get(name);
      need(['100644', '100755'].includes(entry?.mode) && !after.has(name) &&
        equalEntry(entry, after.get(archivePrefix + name.slice(active.length))), 'Relocated bytes or mode changed');
    } else if (name.startsWith(archivePrefix)) {
      const original = before.get(active + name.slice(archivePrefix.length));
      if (name === receiptPath && !original) {
        const entry = after.get(name);
        need(entry?.mode === '100644', 'Receipt bytes differ');
        const bytes = git('cat-file', 'blob', entry.oid);
        need(sha256(bytes) === receiptSha256, 'Receipt bytes differ');
        let receipt;
        try { receipt = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { /* Older proof validates bytes only. */ }
        need(receipt?.schemaVersion !== 3 && receipt?.recordKind !== waivedReceiptKind,
          'An operator waiver requires fresh factual closure review');
      } else need(equalEntry(original, after.get(name)), 'Unexpected archive content');
    } else need(equalEntry(before.get(name), after.get(name)), 'Non-archive content changed');
  }
  need(!before.has(active + receiptPath.slice(archivePrefix.length)) && after.has(receiptPath), 'Receipt is not a new archive record');
  return true;
}

// Match only real headings. Fenced examples may contain OpenSpec-like headings.
function headings(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const found = [];
  let fence = null;
  let comment = false;
  for (const [index, line] of lines.entries()) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (line.trimStart().startsWith("<!--")) { comment = !line.includes("-->"); continue; }
    if (mark) { fence = mark[1]; continue; }
    if (/^#{1,3} /.test(line)) found.push({ index, heading: line.trimEnd() });
  }
  need(!fence && !comment, "Unclosed Markdown block");
  return found.map(({ index, heading }, i) => ({ heading, body: lines.slice(index + 1, found[i + 1]?.index)
    .join("\n").replace(/^\n+|\n+$/g, "").trimEnd() }));
}

function specIdentity(source, capability) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  need(match, "Missing current-spec identity frontmatter");
  const entries = new Map();
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([a-z_]+):[ \t]+([a-z0-9/-]+)(?:[ \t]+#.*)?[ \t]*$/.exec(line.trimEnd());
    need(field && !entries.has(field[1]), "Invalid or duplicate current-spec metadata field");
    entries.set(field[1], field[2]);
  }
  need(entries.size === 3 && entries.get("metadata_version") === "1" && entries.get("artifact") === "spec" &&
    entries.get("capability") === capability, "Current-spec identity metadata does not match the capability");
  return match[0].length;
}

function currentSpec(source, capability) {
  const requirements = new Map();
  for (const section of headings(source.slice(specIdentity(source, capability)))) {
    const req = requirementMark.exec(section.heading);
    if (!req) continue;
    need(section.body && !requirements.has(req[1]), `Empty or duplicate current requirement: ${req[1]}`);
    requirements.set(req[1], section.body);
  }
  // A valid capability may have its last requirement removed.
  return requirements;
}

// Run after native promotion, while the pre-promotion HEAD still identifies
// the authoritative delta inventory and which current specs already existed.
export function stampPromotedSpecs({ repo, change, base }) {
  repository(scopedPath(repo));
  const { specs } = planningLayout(change);
  const verifyHead = () => need(git(repo, "rev-parse", "HEAD").trim() === base, "Promotion base differs from HEAD");
  commit(repo, base);
  verifyHead();
  const tracked = (root) => git(repo, "ls-tree", "-r", "--name-only", "-z", "--full-tree", base, "--", root)
    .split("\0").filter(Boolean);
  const existing = new Set(tracked("openspec/specs"));
  const deltas = tracked(specs).filter((file) => file.endsWith("/spec.md"));
  need(deltas.length > 0, "No committed delta specs to promote");
  const staged = [];
  const limit = 45_000;
  for (const delta of deltas) {
    const capability = capabilitySpec(specs, delta);
    need(capability, "Invalid promoted capability path");
    const relative = `openspec/specs/${capability}/spec.md`;
    const file = scopedPath(path.join(repo, relative));
    need(lstatSync(file).nlink === 1, "Promoted spec is not an exclusive regular file");
    const bytes = readBounded(file, limit);
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (existing.has(relative) || /^(?:\s*\uFEFF)?\s*---/.test(source)) {
      specIdentity(source, capability);
      continue;
    }
    need(/^# \S/.test(source), "Expected a promoted spec with a Markdown title");
    const header = Buffer.from(`---\nmetadata_version: 1\nartifact: spec\ncapability: ${capability}\n---\n`);
    const content = Buffer.concat([header, bytes]);
    need(content.length <= limit, "Promoted spec exceeds its byte limit");
    checkPromotion({ capability, delta: committedDocument(repo, base, delta), current: header.toString() + source });
    staged.push({ file, relative, bytes, content });
  }
  for (const { file, bytes, content } of staged) {
    const temporary = path.join(path.dirname(file), `.spec-${randomUUID()}.tmp`);
    scopedPath(temporary, true);
    const fd = openSync(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL |
      (constants.O_NOFOLLOW ?? 0), 0o600);
    try {
      try {
        const info = fstatSync(fd);
        need(info.isFile() && info.nlink === 1, "Promoted spec staging requires an exclusive regular file");
        for (let offset = 0; offset < content.length;) {
          const written = writeSync(fd, content, offset, content.length - offset);
          need(written > 0, "Promoted spec staging write did not progress");
          offset += written;
        }
      } finally { closeSync(fd); }
      renameRecordsFileSync(temporary, file, () => {
        verifyHead();
        need(lstatSync(file).nlink === 1 && readBounded(file, limit).equals(bytes), "Promoted spec changed during stamping");
      });
    } finally {
      try { unlinkSync(temporary); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
  return { stamped: staged.map(({ relative }) => relative) };
}

function operations(source) {
  const results = [];
  let action = null;
  for (const section of headings(source)) {
    const operation = operationMark.exec(section.heading);
    if (operation) {
      action = operation[1];
      if (action === "RENAMED") {
        const lines = section.body.split("\n").filter((line) => line.trim());
        need(lines.length > 0 && lines.length % 2 === 0, "Incomplete requirement rename");
        for (let i = 0; i < lines.length; i += 2) {
          const from = /^[-*] FROM: `?### Requirement: ([^`]+)`?$/.exec(lines[i])?.[1]?.trim();
          const to = /^[-*] TO: `?### Requirement: ([^`]+)`?$/.exec(lines[i + 1])?.[1]?.trim();
          need(from && to && from !== to, "Invalid FROM/TO requirement rename");
          results.push({ action, name: from, to });
        }
      } else need(!section.body.trim(), `Unexpected text in ${action} Requirements section`);
    } else {
      const req = requirementMark.exec(section.heading);
      if (req) {
        need(action && action !== "RENAMED" && (action === "REMOVED" || section.body), `Invalid delta requirement: ${req[1]}`);
        results.push({ action, name: req[1], body: section.body });
      } else if (section.heading.startsWith("## ")) action = null;
    }
  }
  need(results.length > 0 && new Set(results.map(({ name, action }) => `${action}:${name}`)).size === results.length,
    "Empty or duplicate delta requirements");
  return results;
}

export function checkPromotion({ capability, delta, current, previous }) {
  need(validCapabilityPath(capability), "Invalid capability path");
  const actual = currentSpec(current, capability);
  const changes = operations(delta);
  const renamedTo = new Map(changes.filter(({ action }) => action === "RENAMED").map((entry) => [entry.to, entry.name]));
  const renamedFrom = new Set(renamedTo.values());
  const replaced = new Set(changes.filter(({ action }) => action === "MODIFIED").map(({ name }) => name));
  const parent = renamedTo.size ? currentSpec(previous, capability) : null;
  need(renamedTo.size === renamedFrom.size && changes.filter(({ action }) => action === "RENAMED").length === renamedTo.size,
    "Ambiguous requirement rename");
  for (const { action, name, body, to } of changes) {
    if (action === "ADDED" || action === "MODIFIED") {
      need(actual.get(name) === body, `Requirement ${name} is missing or differs from the delta`);
    } else {
      need(!actual.has(name), `Requirement ${name} still exists`);
      if (action === "RENAMED") need(parent.has(name) && actual.has(to) &&
        (replaced.has(to) || actual.get(to) === parent.get(name)), `Renamed requirement ${to} differs from its source`);
    }
  }
  return changes.length;
}

export function archivePromotionState({ capability, delta, current, previous }) {
  const changes = operations(delta);
  if (current === undefined) {
    need(changes.every(({ action }) => action === "ADDED"), "A missing current spec can only receive added requirements");
    return "pending";
  }
  const actual = currentSpec(current, capability);
  const prior = previous === undefined ? null : currentSpec(previous, capability);
  try {
    checkPromotion({ capability, delta, current, previous });
    return "promoted";
  } catch {
    // Proceed only when the entire delta can still be applied to its expected preimages.
    const pending = changes.every(({ action, name, to }) => {
      if (action === "ADDED") return !actual.has(name);
      if (action === "RENAMED" && actual.has(to)) return false;
      return actual.has(name) && prior?.get(name) === actual.get(name);
    });
    need(pending, `Partially promoted, conflicting or unpinned delta: ${capability}`);
    return "pending";
  }
}

export async function archiveChange({ repo, change, base, promotionBase }, run = captureCommand) {
  repository(scopedPath(repo));
  const { directory, specs } = planningLayout(change);
  const assertClean = () => {
    need(git(repo, "rev-parse", "HEAD").trim() === base &&
      !git(repo, "status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none") &&
      !git(repo, "status", "--porcelain", "--ignored=matching", "--untracked-files=all", "--", "openspec"),
    "Archive requires a clean checkout at the pinned HEAD");
  };
  commit(repo, base);
  assertClean();
  if (promotionBase !== undefined) {
    commit(repo, promotionBase);
    git(repo, "merge-base", "--is-ancestor", promotionBase, base);
  }
  need(lstatSync(scopedPath(path.join(repo, directory))).isDirectory(), "Missing active change");
  const archiveRoot = path.join(repo, "openspec", "changes", "archive");
  const archives = () => {
    if (!lstatSync(archiveRoot, { throwIfNoEntry: false })) return [];
    scopedPath(archiveRoot);
    return readdirSync(archiveRoot).filter((entry) => entry.endsWith(`-${change}`));
  };
  need(archives().length === 0, "Change already has an archive");
  const tracked = (root, revision = base) => git(repo, "ls-tree", "-r", "--name-only", "-z", revision, "--", root)
    .split("\0").filter(Boolean);
  const currentFiles = new Set(tracked("openspec/specs"));
  const priorFiles = new Set(promotionBase === undefined ? [] : tracked("openspec/specs", promotionBase));
  const states = tracked(specs).filter((file) => file.endsWith("/spec.md")).map((file) => {
    const capability = capabilitySpec(specs, file);
    need(capability, "Invalid archive capability path");
    const current = `openspec/specs/${capability}/spec.md`;
    const destination = path.join(repo, current);
    if (lstatSync(destination, { throwIfNoEntry: false })) {
      const info = lstatSync(scopedPath(destination));
      need(info.isFile() && info.nlink === 1, "Archive destination must be an exclusive regular spec");
    }
    let parent = path.dirname(destination);
    while (!lstatSync(parent, { throwIfNoEntry: false })) parent = path.dirname(parent);
    need(lstatSync(scopedPath(parent)).isDirectory(), "Archive spec parent is not a canonical directory");
    return archivePromotionState({ capability, delta: committedDocument(repo, base, file),
      current: currentFiles.has(current) ? committedDocument(repo, base, current) : undefined,
      previous: priorFiles.has(current) ? committedDocument(repo, promotionBase, current) : undefined });
  });
  const skipSpecs = states.every((state) => state === "promoted");
  need(skipSpecs || states.every((state) => state === "pending"), "Reconcile partially promoted capabilities before archive");
  const execute = async (argv) => {
    const result = await run({ argv, cwd: repo, revision: base, scope: "archive", environmentScope: "local", timeoutMs: 120000 });
    need(result.exitStatus === 0, `Archive command failed: ${argv.join(" ")}`);
    return result;
  };
  const { stdout } = await execute(["openspec", "context", "--json"]);
  const { root } = JSON.parse(verifyRepresentation(stdout));
  need(root?.source === "nearest" && root.role === "openspec_root" && scopedPath(path.normalize(root.path)) === repo,
    "OpenSpec archive must resolve to the pinned local checkout");
  const strict = ["openspec", "validate", "--all", "--strict"];
  const metadata = ["npm", "run", "validate:openspec", "--", "--require-issue"];
  await execute(strict);
  await execute(metadata);
  assertClean();
  await execute(["openspec", "archive", change, "--yes", ...(skipSpecs ? ["--skip-specs"] : [])]);
  const [archived, duplicate] = archives();
  need(!lstatSync(path.join(repo, directory), { throwIfNoEntry: false }) && archived && !duplicate &&
    /^\d{4}-\d{2}-\d{2}-/.test(archived) && lstatSync(scopedPath(path.join(archiveRoot, archived))).isDirectory(),
  "Native archive did not produce the expected canonical relocation");
  const { stamped } = skipSpecs ? { stamped: [] } : stampPromotedSpecs({ repo, change, base });
  await execute(strict);
  await execute(metadata);
  return { ok: true, change, base, skipSpecs, stamped, archive: `openspec/changes/archive/${archived}` };
}

export function finishReadiness(input, result, completion, requireCheckout = true) {
  const { repo, change, head } = input;
  const report = (predicate, issue, promoted = []) => ({ schemaVersion: 1, change, head, ready: false, predicate, issue, promoted });
  if (result?.action !== "accept-result" || result.head !== (completion?.reviewedParent ?? head))
    return report("EXACT_RESULT_UNVERIFIED", null);
  let snapshot;
  let taskCompletion;
  try {
    snapshot = candidate(input, requireCheckout);
    if (completion) {
      need(result.independentZeroWaiver === true && input["gate-run"] && input["gate-run-sha256"],
        "Task completion requires sealed independent review and fresh exact child gates");
      taskCompletion = proveTaskCompletion(input, result.head, result.acceptedTaskIds);
    }
  }
  catch (error) { return report("CANDIDATE_UNVERIFIED", error.message); }
  if (!snapshot.tasksComplete) return report("NATIVE_OUTCOME_PENDING", null);
  if (snapshot.intentAdr) {
    try { verifyCandidateAdrs({ ...snapshot, repo, change }, true); }
    catch (error) { return report("ADR_MATERIALIZATION_UNVERIFIED", error.message); }
  }
  const layout = planningLayout(change);
  const { inputs } = planning(repo, head, change, snapshot.customPlanning);
  const promoted = [];
  for (const file of Object.keys(inputs).filter((name) => name.startsWith(`${layout.specs}/`) && name.endsWith("/spec.md"))) {
    const capability = capabilitySpec(layout.specs, file);
    if (!capability) return report("CURRENT_SPEC_PROMOTION_UNVERIFIED", { path: file, reason: "Invalid capability path" }, promoted);
    const currentFile = `openspec/specs/${capability}/spec.md`;
    try {
      const delta = committedDocument(repo, head, file);
      const current = committedDocument(repo, head, currentFile);
      const previous = /^## RENAMED Requirements\r?$/m.test(delta) ? committedDocument(repo, snapshot.base, currentFile) : undefined;
      promoted.push({ capability, requirements: checkPromotion({ capability, delta, current, previous }) });
    } catch (error) {
      return report("CURRENT_SPEC_PROMOTION_UNVERIFIED", { capability, path: currentFile, reason: error.message }, promoted);
    }
  }
  return { schemaVersion: 1, change, head, ready: true, predicate: null, issue: null, promoted,
    ...(taskCompletion ? { taskCompletion } : {}), ...(result.reviewProof ? { reviewProof: result.reviewProof } : {}), authority: "separate-finish-grant-required" };
}

export async function finishPrFixReadiness(input, result, ref, verifyHandover, options) {
  const readiness = finishReadiness(input, { action: "accept-result", head: input.head });
  if (!readiness.ready) return readiness;
  try {
    need(result?.action === "accept-result" && result.independentZeroWaiver === true,
      "Accepted ancestor review or gates differ");
    const { proof, gateAuthority } = options.remediationEvidence ?
      await verifyRemediationEvidence(input, options.remediationEvidence, ref, verifyHandover) :
      await verifyPrFixLineage(input, ref, verifyHandover,
        { ...options, acceptedAncestorGate: result.gateReference, approvedTaskGates: result.approvedTaskGates,
          requireAcceptedTaskIds: true, acceptedTaskIds: result.acceptedTaskIds });
    need(result.head === proof.reviewedAncestor && result.gateReference === proof.ancestorGate &&
      options.reviewReference === proof.ancestorReview.reference, "Accepted ancestor review or gates differ");
    return { ...readiness, prFixLineage: proof, ...(proof.ancestorReview.reviewProof ? { reviewProof: proof.ancestorReview.reviewProof } : {}), ...(gateAuthority ? { gateAuthority } : {}) };
  } catch (error) {
    return { ...readiness, ready: false, predicate: "FULL_EXACT_HEAD_REVIEW_REQUIRED", issue: error.message };
  }
}

// Compose existing exact-edge verifiers without allowing the direct-edit route
// to substitute a worker checkpoint or weaken either review or gate proof.
export async function directEditReview({ request, custody, identity, records, policy, gate, approvedGates,
  pullRequest, integrated, verified, verifyHandover, gatePass, verifyReview, verifyIntegration, waived }) {
  need(!waived || !custody.rebaseLineage && !custody.taskCompletion && !custody.prFixLineage,
    'Operator waiver requires independent review at the exact implementation head');
  if (custody.rebaseLineage) {
    need(!custody.taskCompletion && !custody.prFixLineage, 'Rebase review conflicts with other lineage');
    const rebase = await verifyRebaseReview(request, custody.rebaseLineage, verifyHandover, { records,
      workspace: identity.workspace, hostConfigurationSha256: custody.hostConfigurationSha256,
      review: custody.handover, successorGate: custody.implementationGate });
    need(rebase.successorGate === gate.reference && rebase.review.reviewProof?.zeroWaiver === true &&
      rebase.review.session === custody.implementationReview.session &&
      rebase.review.reference === custody.implementationReview.reference, 'Rebase review custody differs');
    return { reviewProof: rebase.review.reviewProof, rebase };
  }
  const completion = custody.taskCompletion;
  if (completion) {
    need(completion.acceptanceChild === request.head || custody.prFixLineage, 'Direct-edit completion child is not the candidate');
    const proof = proveTaskCompletion({ ...request, head: completion.acceptanceChild }, completion.reviewedParent, completion.taskIds);
    need(proof.acceptanceChild === completion.acceptanceChild &&
      JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds), 'Direct-edit task completion differs');
  }
  if (custody.prFixLineage) {
    const lineage = await verifyPrFixLineage(request, custody.prFixLineage, verifyHandover, {
      workspace: identity.workspace, records, hostConfigurationSha256: custody.hostConfigurationSha256, pullRequest,
      ...(request.mode === 'task-guided' ? { acceptedAncestorGate: custody.ancestorGate,
        approvedTaskGates: approvedGates } : {}),
      ...(completion ? { requireAcceptedTaskIds: true, acceptedTaskIds: completion.taskIds } : {}),
    });
    const proof = lineage.proof;
    need(proof.finalGate === gate.reference && (!completion || proof.reviewedAncestor === completion.reviewedParent &&
      proof.acceptanceChild === completion.acceptanceChild && JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds)),
    'Direct-edit PR-fix lineage differs from completion or final gates');
    verifyIntegration(request, proof, integrated, verified);
    need(proof.ancestorReview.session === custody.implementationReview.session &&
      proof.ancestorReview.reference === custody.implementationReview.reference &&
      stableJson(proof.ancestorReview.reviewProof) === stableJson(custody.implementationReview.reviewProof),
      'Direct-edit ancestor review differs from the retained review');
    return { reviewProof: proof.ancestorReview.reviewProof, completion, prFix: lineage };
  }
  const head = completion?.reviewedParent ?? request.head;
  const reviewedGate = completion ? gatePass(completion.reviewedGate, records, identity, head, approvedGates) : gate;
  need(reviewedGate.passed, 'Direct-edit reviewed parent gates failed');
  const reviewProof = await verifyReview({ policy, identity, records, readback: custody.implementationReview,
    handover: custody.handover, head, base: request.plan, gate: reviewedGate,
    host: custody.hostConfigurationSha256, verifyHandover, waived });
  if (waived) return { reviewProof: reviewProof.proof, waivedFindings: reviewProof.findings };
  return { reviewProof, completion };
}

// Local readiness is not a merge receipt: it binds the reviewed parent and
// exact child gates, and leaves protected finish under separate authority.
export async function directEditReadiness(input, verifyHandover) {
  try {
    if (input.rebaseLineage) {
      const rebase = await verifyRebaseReview(input, input.rebaseLineage, verifyHandover, { records: input.records,
        workspace: input.workspace, hostConfigurationSha256: input.hostConfigurationSha256, successorGate: input.childGate });
      need(rebase.review.reviewProof?.zeroWaiver === true, 'Rebase lacks original independent zero-waiver review');
      const readiness = finishReadiness(input, { action: 'accept-result', head: input.head, reviewProof: rebase.review.reviewProof }, null, false);
      return readiness.ready ? { ...readiness, rebaseLineage: rebase, gateReference: rebase.successorGate } : readiness;
    }
    const { repo, head, plan, change, base, review, parentGate, childGate, acceptedTaskIds } = input;
    need(input.mode === 'goal-first' && repo === input.workspace && typeof verifyHandover === 'function' && Array.isArray(acceptedTaskIds) &&
      acceptedTaskIds.length > 0 && review && parentGate && childGate, 'Missing direct-edit local evidence');
    need(['verifier', 'request', 'expect', 'exportDirectory', 'output'].every((key) =>
      typeof review[key] === 'string' && separate(repo, review[key])), 'Direct-edit review evidence overlaps the implementation');
    const snapshot = candidate(input, false), goal = goalSnapshot(repo, plan, change, base);
    need(goal.digest === input['expect-plan'] && snapshot.tasksComplete, 'Direct-edit candidate identity differs');
    const frozen = planning(repo, plan, change, snapshot.customPlanning);
    const replay = await verifyHandover(review);
    const proof = replay.reviewProof, parent = proof?.reviewedHead;
    need(replay.phase === 'complete' && replay.deliveryAccepted === false && proof?.zeroWaiver === true &&
      proof.reviewedPlan === plan && proof.reviewedPlanDigest === frozen.digest &&
      replay.result?.identity?.change === change && replay.reviewSnapshot?.target === parent &&
      replay.reviewSnapshot?.base === plan && replay.reviewSnapshot?.plan === plan && replay.reviewSnapshot?.planDigest === frozen.digest &&
      stableJson(replay.result.identity.inputs) === stableJson(frozen.inputs) &&
      replay.reviewPolicyBinding?.parent === base && replay.reviewPolicyBinding?.target === input.target &&
      /^[a-f0-9]{64}$/.test(input.hostConfigurationSha256 ?? '') && replay.reviewConfigurationSha256 === input.hostConfigurationSha256 &&
      replay.result?.runtime?.readOnly === true && replay.result.runtime.session !== replay.request?.authority?.authorSession &&
      replay.result.runtime.session !== replay.request?.authority?.orchestrator &&
      replay.result?.findings?.length === 0 && replay.result?.coverageLimitations?.length === 0 &&
      replay.request?.acceptance?.includes(`goal-contract:${goal.digest}`) &&
      [repo, input.workspace].every((root) => root && separate(root, replay.result.identity.workspace)),
    'Direct-edit review identity or zero-waiver proof differs');
    const gate = (ref, revision) => {
      need(ref && typeof ref.file === 'string' && separate(repo, ref.file) && separate(input.workspace, ref.file), 'Gate overlaps checkout');
      const bytes = readBounded(ref.file); need(sha256(bytes) === ref.sha256, 'Gate file pin differs');
      const run = JSON.parse(bytes);
      const result = verifyGateRun(run, { implementation: input.workspace, head: revision, tree: exactTree(repo, revision),
        mode: input.mode, change, plan, planDigest: goal.digest, gates: goal.contract.gates });
      need(result.passed, 'Direct-edit gates failed'); return result;
    };
    const reviewedGate = gate(parentGate, parent);
    need(replay.request.acceptance.includes(`gate-run:${reviewedGate.reference}`), 'Review does not bind the parent gate');
    gate(childGate, head);
    return finishReadiness({ ...input, 'gate-run': childGate.file, 'gate-run-sha256': childGate.sha256 },
      { action: 'accept-result', head: parent, acceptedTaskIds, independentZeroWaiver: true, reviewProof: proof },
      { reviewedParent: parent }, false);
  } catch (error) {
    return { schemaVersion: 1, change: input.change, head: input.head, ready: false,
      predicate: 'DIRECT_EDIT_EVIDENCE_UNVERIFIED', issue: error.message };
  }
}

function directGateRows(records, ref, revision) {
  need(ref?.file?.startsWith(records + path.sep), 'Direct-edit gate is outside records');
  const bytes = readBounded(ref.file); need(sha256(bytes) === ref.sha256, 'Direct-edit gate pin differs');
  const run = JSON.parse(bytes);
  const commands = run.kind === 'exact-gate-bundle' ? run.results.map(({ record }) => record) :
    run.kind === 'disposable-gate-run' ? run.commands.slice(run.bootstrapCount) : null;
  need(Array.isArray(commands) && commands.length && commands.every((record) => record?.complete && record.revision === revision &&
    Array.isArray(record.argv) && Number.isInteger(record.exitStatus)), 'Direct-edit gate records are incomplete');
  return commands.map((record) => ({ command: record.argv.join(' '), argv: record.argv,
    commit: revision, exitCode: record.exitStatus, evidence: ref.file }));
}

// Called only after the direct custody replay has verified each gate bundle.
export function verifyDirectReceiptRows(record, custodyRef, request, replay) {
  const custody = sealedObservation(custodyRef), records = custody.records;
  const lineage = custody.prFixLineage ? sealedObservation(custody.prFixLineage) : null;
  const parent = replay.rebase?.reviewedHead ?? replay.completion?.reviewedParent ?? replay.prFix?.proof.reviewedAncestor ?? request.head;
  const parentRef = replay.rebase?.oldGate ?? lineage?.ancestorGate ?? custody.taskCompletion?.reviewedGate ?? custody.implementationGate;
  const expected = [directGateRows(records, parentRef, parent), directGateRows(records, custody.integratedGate, record.verified)];
  for (const [actual, rows] of [[record.review?.gates, expected[0]], [record.gates, expected[1]]]) {
    need(Array.isArray(actual) && actual.length === rows.length && actual.every((item, i) =>
      item?.command === rows[i].command && item.commit === rows[i].commit && item.exitCode === rows[i].exitCode &&
      typeof item.evidence === 'string' && item.evidence.trim() &&
      (item.argv === undefined || stableJson(item.argv) === stableJson(rows[i].argv))), 'Direct-edit receipt gates differ from retained captures');
  }
  return { reviewGates: expected[0], integratedGates: expected[1] };
}

// Package retained operator facts, then replay the same verification used by
// closeout before publishing a no-overwrite record. Authority is authenticated
// independently by the caller; this function does not grant remote actions.
export async function sealDirectEdit(input, verifyHandover) {
  const { kind, request, output, payload = {}, verification = {} } = input;
  need(['authority', 'custody', 'closure', 'receipt'].includes(kind) && request && typeof verifyHandover === 'function',
    'Invalid direct-edit seal request');
  const workspace = payload.identity?.workspace ?? input.workspace;
  const records = privateRecords(input.records, [request.repo, workspace]);
  const waived = verification.waived && waivedReceiptProvenance({
    schemaVersion: 3, recordKind: waivedReceiptKind, ...verification.waived,
  });
  need(path.isAbsolute(output) && path.dirname(output) === records, 'Direct-edit seal output must be a direct child of private records');
  let value;
  if (kind === 'authority') {
    need(typeof input.authoritySource?.file === 'string' && input.authoritySource.file.startsWith(records + path.sep),
      'Authority source must be retained in private records');
    value = sealedObservation(input.authoritySource);
    need(value.schemaVersion === 1 && value.kind === 'direct-edit-authority' && value.authorized === true &&
      value.identity?.repo === request.repo && value.identity.workspace === workspace && value.identity.change === request.change &&
      value.identity.plan === request.plan && value.identity.planDigest === request['expect-plan'] &&
      value.identity.candidate === request.head && value.identity.policyRevision === request.base && value.identity.targetRevision === request.target &&
      typeof value.reference === 'string' && value.reference.trim() && typeof value.orchestrator === 'string' && value.orchestrator.trim() &&
      /^[a-f0-9]{64}$/.test(value.hostConfigurationSha256 ?? '') && /^[a-f0-9]{64}$/.test(value.verifierSha256 ?? '') &&
      Array.isArray(value.closureGates) && value.closureGates.length > 0,
    'Retained direct-edit authority differs from request');
  } else if (kind === 'closure' && payload.schemaVersion === 2) {
    value = { schemaVersion: 2, kind: 'direct-edit-closure', integrated: payload.integrated, head: payload.head,
      merge: payload.merge, receiptSha256: payload.receiptSha256, receiptPath: payload.receiptPath, archive: payload.archive,
      pullRequest: payload.pullRequest, gate: payload.gate, mergeReadbacks: payload.mergeReadbacks };
  } else if (kind === 'custody' || kind === 'closure') {
    const handover = payload.handover;
    const replay = await verifyHandover(handover), proof = replay.reviewProof;
    need(replay.phase === 'complete' && replay.deliveryAccepted === false, 'Direct-edit seal needs a complete independent review');
    if (kind === 'custody' && waived) verifyWaivedFindings(waived, proof, replay.result);
    else need(proof?.zeroWaiver === true && replay.result?.findings?.length === 0 &&
      replay.result?.coverageLimitations?.length === 0, 'Direct-edit seal needs an independent zero-waiver review');
    const review = { session: proof.session, reference: proof.reference, reviewProof: proof };
    if (kind === 'custody') {
      value = { schemaVersion: 1, kind: 'direct-edit-custody', records, identity: payload.identity,
        authority: payload.authority, implementationGate: payload.implementationGate, integratedGate: payload.integratedGate,
        implementationReview: review, handover, mergeReadbacks: payload.mergeReadbacks,
        hostConfigurationSha256: payload.hostConfigurationSha256,
        ...(payload.taskCompletion ? { taskCompletion: payload.taskCompletion } : {}),
        ...(payload.prFixLineage ? { prFixLineage: payload.prFixLineage } : {}),
        ...(payload.rebaseLineage ? { rebaseLineage: payload.rebaseLineage } : {}),
        ...(payload.ancestorGate ? { ancestorGate: payload.ancestorGate } : {}) };
    } else {
      value = { schemaVersion: 1, kind: 'direct-edit-closure', integrated: payload.integrated, head: payload.head,
        merge: payload.merge, receiptSha256: payload.receiptSha256, pullRequest: payload.pullRequest, gate: payload.gate,
        handover, mergeReadbacks: payload.mergeReadbacks,
        review: { factual: true, head: payload.head, verdict: 'pass', findings: [], ...review } };
    }
  } else {
    const { replayDirectEditCustody } = await import('./protected-finish.mjs');
    const custodyRef = verification.directEditCustody, custody = sealedObservation(custodyRef);
    const replay = await replayDirectEditCustody(request, { ...verification, verifyHandover });
    const parent = replay.rebase?.reviewedHead ?? replay.completion?.reviewedParent ?? replay.prFix?.proof.reviewedAncestor ?? request.head;
    const lineage = custody.prFixLineage ? sealedObservation(custody.prFixLineage) : null;
    const parentRef = replay.rebase?.oldGate ?? lineage?.ancestorGate ?? custody.taskCompletion?.reviewedGate ?? custody.implementationGate;
    const reviewGates = directGateRows(records, parentRef, parent), gates = directGateRows(records, custody.integratedGate, verification.verified);
    const completion = replay.completion && { reviewedParent: replay.completion.reviewedParent,
      acceptanceChild: replay.completion.acceptanceChild, taskIds: replay.completion.taskIds };
    value = { schemaVersion: waived ? 3 : 2, ...(waived ? { recordKind: waivedReceiptKind, ...waived } : {}),
      change: request.change, issueUrl: verification.issue, mode: request.mode,
      base: request.base, head: request.head, plan: request.plan, planDigest: request['expect-plan'],
      integrated: verification.integrated, verified: verification.verified, integrationReference: verification.pullRequest, gates,
      review: { schemaVersion: 1, change: request.change, issueUrl: verification.issue, head: parent, planDigest: replay.rebase?.originalPlanDigest ?? request['expect-plan'],
        verdict: waived ? 'findings' : 'pass', findings: replay.waivedFindings ?? [],
        reviewer: replay.reviewProof.session, reference: replay.reviewProof.reference, gates: reviewGates },
      reviewProof: replay.reviewProof, directEditCustody: { schemaVersion: 1, kind: 'direct-edit',
        custodySha256: custodyRef.sha256, integratedGateSha256: replay.integratedGateSha256 },
      ...(completion ? { taskCompletion: completion } : {}), ...(replay.prFix ? { prFixLineage: replay.prFix.proof } : {}),
      ...(replay.hermes ? { hermes: { command: 'npm run test:security', commit: verification.verified,
        exitCode: 1, baselineDisposition: replay.hermes } } : {}) };
  }
  const bytes = Buffer.from(stableJson(value) + '\n');
  const temporary = path.join(records, `.direct-edit-seal-${randomUUID()}.json`);
  writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 });
  const ref = { file: temporary, sha256: sha256(bytes) };
  if (kind === 'custody' || kind === 'closure') {
    const { replayDirectEditCustody } = await import('./protected-finish.mjs');
    await replayDirectEditCustody(request, { ...verification, verifyHandover,
      ...(kind === 'custody' ? { directEditCustody: ref } : { directClosure: ref }) });
  } else if (kind === 'receipt') {
    const { verifyReceiptEvidence } = await import('./change-guard.mjs');
    const checked = await verifyReceiptEvidence({ ...verification, repo: request.repo, change: request.change, receipt: temporary, verifyHandover,
      integrationReference: verification.pullRequest }, false);
    need(checked.head === request.head && checked.plan === request.plan && checked.base === request.base &&
      checked.planDigest === request['expect-plan'], 'Receipt differs from the direct-edit request');
  }
  linkSync(temporary, output); unlinkSync(temporary);
  return { ok: true, kind, output, sha256: ref.sha256, remoteAuthorized: false };
}

export function createFinishReplay({ need, same, policyContext, readFinishCheckpoint, readFinishAnchor, readFinishRemote, publication, time, protectedEvidence, gatePass, verifyFinishPrFix, verifyPrFixIntegration, integratedFinishGate, verifyGovernedImplementation, bound, sha, ancestor, closureReviewPass, verifyGovernedReview, digest, sealedObservation, path, privateRecords, retainedPath, retainedFile, text, separate, goalSnapshot, evidenceCommand, verifyRepresentation, directEditReview }) {
async function replayFinishReviewProvenance(request, { finishCheckpoint, finishRemote, prFixLineage,
  verifyHandover, issue, pullRequest, integrated, verified, archiveHead }) {
  const now = Date.now();
  const state = readFinishCheckpoint({ ...request, finishCheckpoint }, now, true);
  const { checkpoint, identity, grant, records } = state;
  need(identity.candidate === request.head && identity.plan === request.plan &&
    identity.planDigest === request["expect-plan"] && identity.mode === request.mode &&
    identity.policyRevision === request.base && identity.targetRevision === request.target &&
    identity.issue === issue && checkpoint.prs.implementation === pullRequest,
  "Receipt differs from its protected finish identity");
  const policy = policyContext({ repo: request.repo, change: identity.change, plan: identity.plan, target: identity.targetRevision });
  const anchor = readFinishAnchor(state);
  need(policy.proofLevel && same(anchor.prFixLineage, prFixLineage), "Receipt review lineage differs from the held checkpoint");
  const remote = readFinishRemote(state, finishRemote, now, true);
  const { merged } = publication(identity, grant, remote, "implementation", identity.candidate, checkpoint, time(remote.observedAt));
  need(merged && merged.mergeCommit === integrated && remote.integrated?.head === verified &&
    await protectedEvidence(merged, records), "Receipt does not match the protected implementation merge");
  const replayIdentity = { ...identity, repo: request.repo };
  const gate = gatePass(anchor.implementationGate, records, replayIdentity, identity.candidate);
  need(gate.passed && gate.reference === anchor.implementationGateSha256, "Receipt implementation gates differ");
  const stateForReplay = { ...state, identity: replayIdentity };
  const lineage = prFixLineage ? await verifyFinishPrFix(request, stateForReplay, anchor, gate, verifyHandover) : null;
  const fix = lineage?.proof;
  if (fix) verifyPrFixIntegration(request, fix, integrated, verified);
  const integratedGate = integratedFinishGate(request.repo, state, remote, merged, lineage?.gateAuthority, finishCheckpoint.sha256);
  need(integratedGate?.passed, "Receipt lacks exact integrated gate evidence");
  const reviewProof = await verifyGovernedImplementation(stateForReplay, policy, anchor, gate, fix, verifyHandover);
  let closureReviewProof;
  if (remote.closure?.state === "MERGED") {
    const closure = remote.closureCandidate;
    need(bound(closure, identity, grant) && closure.integrated === verified && closure.head === checkpoint.closureHead &&
      Array.isArray(grant.closureGates) && grant.closureGates.some((argv) => same(argv, ["npm", "test"])),
    "Archived closure lacks exact candidate and declared gates");
    const { merged: closed } = publication(identity, grant, remote, "closure", closure.head, checkpoint, time(remote.observedAt));
    need(closed && await protectedEvidence(closed, records), "Archived closure lacks protected merge readback");
    ancestor(request.repo, closure.head, closed.mergeCommit);
    // A readback can verify the closure candidate while the closeout guard
    // separately compares the eventual archive at or after the merge.
    if (archiveHead !== closure.head) ancestor(request.repo, closed.mergeCommit, archiveHead);
    const closureGate = gatePass(closure.gate, records, replayIdentity, closure.head, grant.closureGates);
    need(closureGate.passed, "Archived closure gates differ");
    let recordOnly = false;
    if (policy.proposeToFinishReady && closure.recordOnlyProof?.schemaVersion === 2) {
      try { recordOnly = verifyRecordOnlyClosure({ repo: request.repo, change: identity.change, verified, head: closure.head,
        archive: closure.archive, receiptPath: closure.receiptPath, receiptSha256: closure.receiptSha256 }); } catch { /* Require independent review. */ }
    }
    if (!recordOnly || remote.closureReview) {
      need(closureReviewPass(remote.closureReview, identity, grant,
        { ...closure, gateObservedAt: closureGate.observedAt }, anchor.implementationReview) &&
        time(remote.closureReview.observedAt) <= time(remote.observedAt), "Archived closure review differs");
      closureReviewProof = await verifyGovernedReview({ policy, identity: replayIdentity, records, readback: remote.closureReview,
        handover: remote.closureReview.handover, head: closure.head, base: verified, gate: closureGate,
        host: anchor.hostConfigurationSha256, finishReference: grant.reference, verifyHandover });
      need(closureReviewProof.session !== reviewProof.session && closureReviewProof.reference !== reviewProof.reference &&
        closureReviewProof.statusSha256 !== reviewProof.statusSha256,
      "Archived factual closure review must use independent implementation review evidence");
      need(!fix || closureReviewProof.session !== fix.deltaReview.session && closureReviewProof.reference !== fix.deltaReview.reference,
        "Archived closure review must use independent evidence from the PR-fix review");
    }
  }
  return { reviewProof, closureReviewProof, completion: anchor.taskCompletion,
    ...(lineage ? { prFix: lineage } : {}) };
}

// A direct-edit disposition replays independently retained evidence. It does not
// create or imply a protected-finish checkpoint or grant remote authority.
async function replayDirectEditCustody(request, { directEditCustody, directClosure, verifyHandover,
  issue, pullRequest, integrated, verified, archiveHead, receiptSha256, waived }) {
  need(directEditCustody && digest(directEditCustody.sha256) && verifyHandover,
    "Missing independently pinned direct-edit custody");
  const custody = sealedObservation(directEditCustody);
  need(custody.schemaVersion === 1 && custody.kind === "direct-edit-custody" && custody.records && custody.identity &&
    custody.authority && custody.implementationGate && custody.integratedGate && custody.implementationReview &&
    custody.handover && custody.mergeReadbacks && digest(custody.hostConfigurationSha256), "Incomplete direct-edit custody");
  const identity = custody.identity;
  need(identity.repo === request.repo && identity.change === request.change && identity.plan === request.plan &&
    identity.planDigest === request["expect-plan"] && identity.mode === request.mode && identity.candidate === request.head &&
    identity.policyRevision === request.base && identity.targetRevision === request.target && identity.issue === issue &&
    path.isAbsolute(identity.workspace) && separate(identity.repo, identity.workspace), "Direct-edit identity differs");
  const records = privateRecords(custody.records, [identity.repo, identity.workspace]);
  retainedPath(records, directEditCustody);
  const authority = retainedFile(records, custody.authority);
  need(authority.schemaVersion === 1 && authority.kind === "direct-edit-authority" && authority.authorized === true &&
    text(authority.reference) && text(authority.orchestrator) && same(authority.identity, identity) && authority.integrated === integrated &&
    authority.verified === verified && authority.pullRequest === pullRequest &&
    authority.hostConfigurationSha256 === custody.hostConfigurationSha256 &&
    digest(authority.verifierSha256) && authority.verifierSha256 === custody.handover.verifierSha256 &&
    [identity.repo, identity.workspace, records].every((root) => separate(root, custody.handover.verifier)) &&
    Array.isArray(authority.closureGates) && authority.closureGates.some((argv) => same(argv, ["npm", "test"])),
  "Direct-edit authority or exact integration identity differs");
  if (waived || authority.waivedReceipt) verifyWaivedReceiptAuthority(waived, authority.waivedReceipt);
  ancestor(request.repo, request.head, integrated); ancestor(request.repo, integrated, verified);
  const policy = policyContext({ repo: request.repo, change: request.change, plan: request.plan, target: request.target });
  need(policy.proofLevel && ["goal-first", "task-guided"].includes(request.mode), "Unsupported direct-edit policy or mode");
  const goal = request.mode === "goal-first" ? goalSnapshot(request.repo, request.plan, request.change, request.base) : null;
  need(goal ? goal.digest === identity.planDigest : policy.planDigest === identity.planDigest,
    "Direct-edit approved planning identity differs");
  const approvedGates = goal ? goal.contract.gates : authority.approvedGates;
  need(Array.isArray(approvedGates) && approvedGates.length > 0 && approvedGates.every((argv) =>
    Array.isArray(argv) && argv.length > 0 && argv.every(text)), "Missing approved direct-edit gate inventory");
  const gate = gatePass(custody.implementationGate, records, identity, request.head, approvedGates);
  need(gate.passed, "Direct-edit candidate gates failed");
  const integratedGate = gatePass(custody.integratedGate, records, identity, verified, approvedGates);
  need(integratedGate.passed, "Direct-edit integrated gates failed");
  async function merged(readbacks, head, merge, url) {
    need(readbacks && readbacks.pullRequest === url && readbacks.expectedHead === head,
      "Direct-edit merge readback identity differs");
    for (const ref of Object.values(readbacks.readbacks ?? {})) retainedPath(records, ref);
    const checked = await evidenceCommand("assert-closeout", readbacks);
    need(checked.ok && !checked.pending.includes("PROTECTED_MERGE_PENDING"), "Direct-edit merge readbacks incomplete");
    const prWrapper = retainedFile(records, readbacks.readbacks.pr);
    const pr = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(verifyRepresentation(prWrapper)));
    need(pr.state === "MERGED" && pr.mergeCommit === merge, "Direct-edit merge commit differs");
    ancestor(request.repo, head, merge);
  }
  await merged(custody.mergeReadbacks, request.head, integrated, pullRequest);
  const reviewed = await directEditReview({ request, custody, identity, records, policy, gate, approvedGates, pullRequest,
    integrated, verified, verifyHandover, gatePass, verifyReview: verifyGovernedReview, verifyIntegration: verifyPrFixIntegration, waived });
  const { reviewProof } = reviewed;
  need(reviewProof.session !== authority.orchestrator && digest(reviewProof.reference), "Direct-edit review is not independent");
  let closureReviewProof;
  if (archiveHead) {
    need(directClosure && digest(directClosure.sha256), "Missing independently pinned direct-edit closure");
    retainedPath(records, directClosure);
    const closure = sealedObservation(directClosure);
    need(digest(receiptSha256) && closure.receiptSha256 === receiptSha256 &&
      [1, 2].includes(closure.schemaVersion) && closure.kind === "direct-edit-closure" && closure.integrated === verified &&
      sha(closure.head) && sha(closure.merge) && text(closure.pullRequest) &&
      closure.pullRequest !== pullRequest && closure.pullRequest.replace(/\/pull\/[1-9][0-9]*$/, "") ===
        pullRequest.replace(/\/pull\/[1-9][0-9]*$/, ""), "Direct-edit closure evidence differs");
    ancestor(request.repo, verified, closure.head); ancestor(request.repo, closure.merge, archiveHead);
    await merged(closure.mergeReadbacks, closure.head, closure.merge, closure.pullRequest);
    const closureGate = gatePass(closure.gate, records, identity, closure.head, authority.closureGates);
    need(closureGate.passed, "Direct-edit closure gates failed");
    if (closure.schemaVersion === 2) {
      need(!waived && policy.proposeToFinishReady && verifyRecordOnlyClosure({ repo: request.repo, change: identity.change,
        verified, head: closure.head, archive: closure.archive, receiptPath: closure.receiptPath, receiptSha256 }),
      "Direct-edit record-only closure is unverified");
    } else {
      need(closure.review?.factual === true && closure.review.head === closure.head && closure.review.verdict === "pass" &&
        closure.handover?.verifierSha256 === authority.verifierSha256 &&
        [identity.repo, identity.workspace, records].every((root) => separate(root, closure.handover.verifier)) &&
        Array.isArray(closure.review.findings) && closure.review.findings.length === 0, "Direct-edit closure evidence differs");
      closureReviewProof = await verifyGovernedReview({ policy, identity, records, readback: closure.review,
        handover: closure.handover, head: closure.head, base: verified, gate: closureGate,
        host: custody.hostConfigurationSha256, verifyHandover, requiredAcceptance: `factual-closure:${receiptSha256}` });
      need(closureReviewProof.session !== reviewProof.session && closureReviewProof.reference !== reviewProof.reference &&
        closureReviewProof.statusSha256 !== reviewProof.statusSha256 &&
        closure.handover.requestFileSha256 !== custody.handover.requestFileSha256 &&
        closure.handover.exportDirectory !== custody.handover.exportDirectory,
        "Direct-edit closure review is not independent of implementation review");
    }
  }
  else need(!directClosure, "Unexpected direct-edit closure evidence");
  return { ...reviewed, closureReviewProof, integratedGateSha256: custody.integratedGate.sha256,
    ...(integratedGate.securityBaselineDisposition ? { hermes: integratedGate.securityBaselineDisposition } : {}) };
}

return { replayFinishReviewProvenance, replayDirectEditCustody };
}
