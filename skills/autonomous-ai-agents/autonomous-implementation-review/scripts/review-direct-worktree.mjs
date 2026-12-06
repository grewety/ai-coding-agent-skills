import { constants } from "node:fs";
import { createHash } from "node:crypto";
import { lstat, open, readlink, realpath } from "node:fs/promises";
import path from "node:path";
import { absolute, checkExport, digest, equal, git, hash, jsonBytes, need, parseStrictJson, relative, separate, totalLimit, utf8, validateReviewRequest, verifiedGitRoot } from "./review-inputs.mjs";
import { readClosed, safePath } from "./worker-handoff.mjs";

const maximumBytes = 512 * 1024 * 1024;
const maximumFiles = 32768;

function zeroRecords(bytes) {
  const source = utf8(bytes);
  need(!source || source.endsWith("\0"), "Incomplete Git inventory");
  return source ? source.slice(0, -1).split("\0") : [];
}

async function fileState(file, budget, allowMissing) {
  let before;
  try {
    before = await lstat(file, { bigint: true });
  } catch (error) {
    if (allowMissing && ["ENOENT", "ENOTDIR"].includes(error.code)) return null;
    throw error;
  }
  const metadata = [String(before.mode), String(before.ino), String(before.dev),
    String(before.mtimeNs), String(before.ctimeNs)];
  if (before.isSymbolicLink()) return [...metadata, hash(await readlink(file, { encoding: "buffer" }))];
  need(before.isFile() && before.size <= BigInt(budget.remaining), "Worktree snapshot exceeds its file or byte bound");
  budget.remaining -= Number(before.size);
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const confirmed = await handle.stat({ bigint: true });
    need(confirmed.ino === before.ino && confirmed.dev === before.dev && confirmed.ctimeNs === before.ctimeNs,
      "Worktree file changed while opening");
    const sha256 = createHash("sha256");
    let bytes = 0;
    for await (const chunk of handle.createReadStream({ autoClose: false, end: Number(before.size) })) {
      bytes += chunk.length;
      need(bytes <= Number(before.size), "Worktree file grew during observation");
      sha256.update(chunk);
    }
    const after = await lstat(file, { bigint: true });
    need(bytes === Number(before.size) && after.ino === before.ino && after.dev === before.dev &&
      after.size === before.size && after.ctimeNs === before.ctimeNs && after.mtimeNs === before.mtimeNs,
      "Worktree file changed during observation");
    return [...metadata, sha256.digest("hex")];
  } finally {
    await handle.close();
  }
}

export async function observeWorktree(workspace) {
  await verifiedGitRoot(workspace);
  const controls = () => {
    const head = utf8(git(workspace, "rev-parse", "--verify", "HEAD")).trim();
    const symbolic = git(workspace, "rev-parse", "--symbolic-full-name", "HEAD");
    const status = git(workspace, "--no-optional-locks", "status", "--porcelain=v2", "-z", "--untracked-files=all", "--no-renames", "--ignore-submodules=all");
    const stage = zeroRecords(git(workspace, "ls-files", "--stage", "-z"));
    need(stage.every((entry) => !entry.startsWith("160000 ")), "Submodule worktree identity is unsupported");
    const untracked = zeroRecords(git(workspace, "ls-files", "--others", "--exclude-standard", "-z"));
    const tracked = zeroRecords(git(workspace, "ls-tree", "-r", "--name-only", "-z", head));
    const index = path.normalize(utf8(git(workspace, "rev-parse", "--path-format=absolute", "--git-path", "index")).trimEnd());
    need(absolute(index), "Invalid Git index location");
    return { head, symbolic: hash(symbolic), status: hash(status), stage, untracked, tracked, index };
  };
  const before = controls();
  const filenames = [...new Set([...before.stage.map((entry) => entry.slice(entry.indexOf("\t") + 1)),
    ...before.untracked, ...before.tracked])].sort();
  need(filenames.length <= maximumFiles && filenames.every(relative), "Unsafe or oversized worktree inventory");
  const budget = { remaining: maximumBytes };
  await safePath(path.dirname(before.index));
  const index = await fileState(before.index, budget, true);
  const files = [];
  for (const name of filenames) {
    const file = path.join(workspace, name);
    // A tracked file may have been replaced by a directory. Inventory every
    // untracked child separately and never follow an intermediate symlink.
    try {
      const parent = await realpath(path.dirname(file));
      need(parent === path.dirname(file), "Noncanonical worktree ancestor");
      const stat = await lstat(file).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
      files.push([name, stat?.isDirectory() ? "directory" : await fileState(file, budget, true)]);
    } catch (error) {
      if (!["ENOENT", "ENOTDIR"].includes(error.code)) throw error;
      files.push([name, null]);
    }
  }
  need(hash(jsonBytes(before)) === hash(jsonBytes(controls())) &&
    hash(jsonBytes(index)) === hash(jsonBytes(await fileState(before.index, { remaining: maximumBytes }, true))),
  "Git identity changed during worktree observation");
  return { head: before.head, statusSha256: before.status,
    contentSha256: hash(jsonBytes({ symbolic: before.symbolic, stage: before.stage, index, files })) };
}

export async function retainedPacketRetry(request, expect, exportDirectory, verifyDirect) {
  const binding = request.packetRetry;
  need(binding && expect.proofLevel && digest(expect.exportSha256), "Packet retry requires pinned proof and export");
  const priorBytes = await readClosed(binding.priorRequestPath, totalLimit);
  const prior = parseStrictJson(priorBytes);
  need(priorBytes.equals(jsonBytes(prior)) && hash(priorBytes) === binding.priorRequestSha256,
    "Prior request changed after its independent pin");
  validateReviewRequest(prior);
  const strip = (value) => {
    const copy = structuredClone(value);
    delete copy.packetRetry;
    delete copy.session;
    delete copy.worker.identity.attempt;
    delete copy.worker.identity.predecessor;
    delete copy.worker.evidenceRoots;
    return copy;
  };
  need(!prior.packetRetry && prior.reviewProtocol === "incremental-v1" &&
    equal(strip(prior), strip(request)) && prior.worker.evidenceRoots.includes(binding.priorDirectory) &&
    request.worker.identity.predecessor === prior.worker.identity.attempt && request.session !== prior.session,
  "Packet retry differs from its original review identity");
  const priorExpect = { ...expect, requestSha256: binding.priorRequestSha256, statusSha256: binding.priorStatusSha256 };
  delete priorExpect.packetRetry;
  const prepared = await checkExport(exportDirectory, expect.exportSha256, prior);
  const verified = await verifyDirect(binding.priorDirectory, prior, priorExpect, prepared, true);
  const observations = verified.replay.observations;
  const nativeSessions = observations.flatMap((item) => item.nativeSession ? [item.nativeSession] : []);
  need(verified.phase === "receipt-invalid" && observations.length === prepared.manifest.packets.length &&
    !verified.sessions.includes(request.session) && !nativeSessions.includes(request.session) &&
    new Set(nativeSessions).size === nativeSessions.length &&
    equal(observations.flatMap((item, index) => item.failure ? [index + 1] : []), binding.packets) &&
    observations.every((item) => item.failure ? item.failure === "receipt-invalid" && item.reason === "receipt-framing" :
      item.receipt?.findings?.length === 0 && item.receipt?.coverageLimitations?.length === 0 &&
      (expect.proofLevel === "receipt-only" || item.coverage === "whole-file")),
  "Prior packets are incomplete, unclean, or failed for a reason other than framing");
  return { prior, priorExpect, prepared, verified };
}

export async function retainedLocalFix(request, expect, prepared, verifyDirect) {
  const fix = request.snapshot.localFix;
  need(fix && expect.runtime && expect.proofLevel && [fix.parentDirectory, fix.parentRequestPath, fix.parentExport]
    .every((item) => separate(item, request.worker.identity.workspace)), "Local fix requires separate pinned parent review and proof level");
  const bytes = await readClosed(fix.parentRequestPath, totalLimit);
  const prior = parseStrictJson(bytes);
  need(bytes.equals(jsonBytes(prior)) && hash(bytes) === fix.parentRequestSha256, "Local fix parent request pin differs");
  validateReviewRequest(prior);
  const w = request.worker;
  const p = prior.worker;
  need(prior.mode === "candidate" && prior.reviewProtocol === "incremental-v1" && !prior.packetRetry &&
    !prior.snapshot.localFix && prior.snapshot.target === fix.parent && prior.snapshot.plan === request.snapshot.plan &&
    prior.snapshot.planDigest === request.snapshot.planDigest && equal(prior.policy, request.policy) &&
    p.identity.workspace === w.identity.workspace && p.identity.change === w.identity.change &&
    p.identity.group === w.identity.group && p.identity.task === w.identity.task && p.identity.action === w.identity.action &&
    equal(p.identity.inputs, w.identity.inputs) && equal(p.authority, w.authority) &&
    equal(p.scope, w.scope) && equal(p.acceptance, w.acceptance) && equal(p.outcome, w.outcome) && equal(p.nonGoals, w.nonGoals) &&
    equal(prior.fileAcceptance, request.fileAcceptance) &&
    p.evidenceRoots.includes(fix.parentDirectory), "Local fix parent review binding differs");
  const parentExpect = { ...expect, requestSha256: fix.parentRequestSha256, exportSha256: fix.parentExportSha256,
    statusSha256: fix.parentStatusSha256 };
  delete parentExpect.packetRetry;
  const parentExport = await checkExport(fix.parentExport, fix.parentExportSha256, prior);
  const verified = await verifyDirect(fix.parentDirectory, prior, parentExpect, parentExport, true);
  const findings = verified.result?.findings;
  const declaration = parseStrictJson(prepared.files.get("context/" + fix.declaration));
  need(verified.phase === "complete" && verified.proofComplete === true && verified.result?.verdict === "findings" &&
    Array.isArray(findings) && findings.length >= 1 && findings.length <= 2 && findings.every((finding) => finding.severity === "low") &&
    verified.result.coverageLimitations.length === 0 &&
    equal(declaration.dispositions.map(({ finding }) => finding), findings) &&
    !verified.sessions.includes(request.session) &&
    !verified.replay.observations.some((item) => item.nativeSession === request.session),
  "Local fix parent findings, disposition or zero-waiver coverage are unproved");
  return verified;
}


// Replay sealed predecessors and preserve the original target of each open warning.
export async function citationReview(request, expect, prepared, observations, sessions, verifyDirect, depth = 0, complete = false) {
  const prior = request.snapshot.citationPrior;
  const target = request.snapshot.target;
  const workspace = request.worker.identity.workspace;
  const currentSessions = [...sessions, ...observations.map((item) => item.nativeSession).filter(Boolean)];
  let history = currentSessions;
  let outstanding = [];
  if (prior) {
    need(depth < 64 && expect.maxBudgetUsd === undefined, "Citation replay exceeds its chain bound or lacks versioned authority");
    need([prior.directory, prior.request, prior.export].every((item) => separate(item, workspace)),
      "Citation evidence overlaps the review workspace");
    const bytes = await readClosed(prior.request, totalLimit);
    const old = parseStrictJson(bytes);
    validateReviewRequest(old);
    const identity = request.worker.identity;
    const policyScope = ({ finishReference, ...policy } = {}) => policy;
    need(bytes.equals(jsonBytes(old)) && hash(bytes) === prior.requestSha256 && old.mode === "candidate" &&
      old.worker.identity.change === identity.change && old.snapshot.plan === request.snapshot.plan &&
      old.snapshot.planDigest === request.snapshot.planDigest && old.snapshot.base === request.snapshot.base &&
      equal(policyScope(old.policy), policyScope(request.policy)) && old.standalone === request.standalone &&
      !old.packetRetry && !old.snapshot.localFix, "Citation predecessor differs from the original review scope");
    if (old.snapshot.target !== target) git(workspace, "merge-base", "--is-ancestor", old.snapshot.target, target);
    const oldPrepared = await checkExport(prior.export, prior.exportSha256, old);
    const verified = await verifyDirect(prior.directory, old, { ...expect, requestSha256: prior.requestSha256,
      exportSha256: prior.exportSha256, statusSha256: prior.statusSha256 }, oldPrepared, true, null, null, depth + 1);
    const { pending, sessions: priorSessions } = verified.replay.citations ?? {};
    const declaration = parseStrictJson(prepared.files.get("context/" + prior.declaration));
    need(pending?.length > 0 &&
      equal(declaration, { priorStatusSha256: prior.statusSha256, warnings: pending.map(({ warning }) => warning) }) &&
      currentSessions.every((session) => !priorSessions.includes(session)),
    "Citation predecessor or independent disposition session is unproved");
    history = [...priorSessions, ...currentSessions];
    outstanding = complete ? checkCitationCoverage(pending, prepared, observations, (origin, finding, check, image, deletion) =>
      citationDispositionMatches(workspace, origin, target, finding, check, image, deletion)) : pending;
  }
  const limitations = outstanding.map(({ warning: { finding } }) =>
    `Unresolved prior out-of-packet citation: ${finding.path}:${finding.line}`);
  const pending = new Map(outstanding.map((entry) => [entry.warning.id, entry]));
  for (const item of observations) {
    for (const warning of item.receipt?.warnings ?? []) {
      if (!pending.has(warning.id)) pending.set(warning.id, { warning, origin: target });
    }
  }
  return { pending: [...pending.values()], sessions: history, limitations };
}

export function citationDispositionMatches(workspace, origin, target, finding, check, image, deletion) {
  const { line, disposition, evidence } = check;
  const preimage = git(workspace, "show", `${origin}:${finding.path}`);
  const original = utf8(preimage).replace(/\n$/, "").split("\n")[finding.line - 1];
  if (!preimage.length || original === undefined) return false;
  if (deletion) {
    const status = utf8(git(workspace, "--literal-pathspecs", "diff", "--name-status", "-z",
      "--no-renames", origin, target, "--", finding.path));
    return status === `D\0${finding.path}\0` && finding.line === line &&
      image.equals(preimage);
  }
  const patch = utf8(git(workspace, "--literal-pathspecs", "diff", "--no-ext-diff", "--no-textconv",
    "--no-renames", "--no-color", "--text", "--diff-algorithm=myers", "--no-indent-heuristic",
    "--unified=0", "--inter-hunk-context=0", origin, target, "--", finding.path));
  let mapped = finding.line;
  for (const [, oldAt, oldLength = "1", newAt, newLength = "1"] of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const oldCount = Number(oldLength), newCount = Number(newLength);
    const oldStart = Number(oldAt) + (oldCount === 0 ? 1 : 0), newStart = Number(newAt);
    if (finding.line < oldStart) break;
    if (finding.line >= oldStart + oldCount) {
      mapped += newCount - oldCount;
      continue;
    }
    if (disposition !== "fixed") return false;
    if (newCount === 0) return line === newStart || line === newStart + 1;
    const replacement = utf8(image).split("\n").slice(newStart - 1, newStart - 1 + newCount);
    return line >= newStart && line < newStart + newCount &&
      !replacement.includes(original);
  }
  return disposition === "unfounded" && line === mapped && evidence === original.trim() &&
    utf8(image).split("\n")[mapped - 1] === original;
}

export function citationPacket(packets, name) {
  return packets.findIndex((packet) => packet.paths.includes(name));
}

export function citationPostimage(prepared, file) {
  const target = "target/" + file;
  return prepared.files.has(target) ? target : "base/" + file;
}

export function checkCitationCoverage(pending, prepared, observations, dispositionMatches) {
  const warnings = new Map(pending.map((entry) => [entry.warning.id, entry]));
  const checked = new Set();
  for (const [index, item] of observations.entries()) {
    for (const check of item.receipt?.citationChecks ?? []) {
      const entry = warnings.get(check.id);
      const finding = entry?.warning.finding;
      const original = finding?.path;
      const canonical = original?.startsWith("/review/target/") ? original.slice("/review/target/".length) : original;
      const name = citationPostimage(prepared, check.path);
      const image = prepared.files.get(name);
      const deletion = name.startsWith("base/");
      need(canonical === check.path && !checked.has(check.id) && image &&
        (!deletion || check.disposition === "fixed") &&
        citationPacket(prepared.manifest.packets, name) === index, "Citation check is not backed by its assigned postimage or deletion preimage");
      checked.add(check.id);
      const excerpt = utf8(image).split("\n")[check.line - 1]?.trim();
      if (excerpt === check.evidence &&
          dispositionMatches(entry.origin, { ...finding, path: canonical }, check, image, deletion)) warnings.delete(check.id);
    }
  }
  return [...warnings.values()];
}
