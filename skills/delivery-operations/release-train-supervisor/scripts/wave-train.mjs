import { createHash, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { spawnSync } from "node:child_process";
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import {
  assertDecisionAllowsWave, parseSupervisorRequest, parseWaveTrainRequest, printDecisionGateResult, wallDeadline, waveProjectKey,
} from "./decision-gate-bridge.mjs";
import { assertContainedPath, privateRecordsRoot, publishBytes, readBytes, readPrivateJson, recoverPublishedStage,
  verifyPrivateDirectory, withPrivateRecordUpdate } from "./record-io.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";

export { parseSupervisorRequest, parseWaveTrainRequest };

const digest = /^[a-f0-9]{64}$/;
const identifier = /^[a-z][a-z0-9-]{0,99}$/;
const adapters = new Set(["herdr", "orca", "antigravity"]);
const blockers = ["goal_drift", "scope_drift", "invariant_drift", "ci_failure", "security_finding"];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const slotName = /^([a-z][a-z0-9-]{0,99})-wave-(.*)\.(claim|settled)\.json$/;

function wavePublicKey(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]{59}=$/.test(value)) return null;
  try {
    const key = createPublicKey({key: Buffer.from(value, "base64"), type: "spki", format: "der"});
    return key.asymmetricKeyType === "ed25519" && publicKeyBytes(key) === value ? key : null;
  } catch {
    return null;
  }
}

const publicKeyBytes = (key) => key.export({ type: "spki", format: "der" }).toString("base64");

function nodeInfo(file) {
  try { return lstatSync(file); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

const missingDecisionPin = "decision-records-root-required: pin grant.decisionRecordsRoot";

function validatedGrant(grant) {
  if (!grant || grant.schema_version !== 1 || typeof grant.grant_id !== "string" ||
      typeof grant.project !== "string" || !identifier.test(grant.grant_id) || !waveProjectKey.test(grant.project) ||
      !Number.isSafeInteger(grant.issued_at_ms) || grant.issued_at_ms < 0 ||
      !Number.isSafeInteger(grant.expires_at_ms) || grant.expires_at_ms <= grant.issued_at_ms ||
      !Number.isSafeInteger(grant.max_waves) || grant.max_waves <= 0 ||
      !Number.isFinite(grant.max_wall_hours) || grant.max_wall_hours <= 0 ||
      typeof grant.pause_file !== "string" ||
      (grant.pause_file !== "wave-train.pause" && !/^pause-[a-z0-9-]{1,100}$/.test(grant.pause_file)) ||
      !Number.isSafeInteger(wallDeadline(grant)) ||
      typeof grant.auto_promote_loop_improvements !== "boolean" ||
      (grant.requirePinnedDecisionRoot !== undefined && typeof grant.requirePinnedDecisionRoot !== "boolean") ||
      (grant.decisionRecordsRoot !== undefined &&
        (typeof grant.decisionRecordsRoot !== "string" || !path.isAbsolute(grant.decisionRecordsRoot))) ||
      (grant.recovery_public_key !== undefined && !wavePublicKey(grant.recovery_public_key))) throw new Error("Missing or invalid Wave-Train grant");
  if (grant.requirePinnedDecisionRoot && grant.decisionRecordsRoot === undefined) {
    throw new Error(missingDecisionPin);
  }
  return {
    schema_version: grant.schema_version, grant_id: grant.grant_id, project: grant.project,
    issued_at_ms: grant.issued_at_ms, expires_at_ms: grant.expires_at_ms, max_waves: grant.max_waves,
    max_wall_hours: grant.max_wall_hours, pause_file: grant.pause_file,
    auto_promote_loop_improvements: grant.auto_promote_loop_improvements,
    ...(grant.recovery_public_key && {recovery_public_key: grant.recovery_public_key}),
    ...(grant.decisionRecordsRoot !== undefined && { decisionRecordsRoot: path.normalize(grant.decisionRecordsRoot) }),
    ...(grant.requirePinnedDecisionRoot !== undefined && { requirePinnedDecisionRoot: grant.requirePinnedDecisionRoot }),
  };
}

function privateDirectory(directory) {
  verifyPrivateDirectory(directory);
}

function readRecordBytes(file) {
  if (recoverPublishedStage(file)) syncDirectory(path.dirname(file));
  return readBytes(file, 64 * 1024);
}

function syncDirectory(directory) {
  // Windows supports atomic file links but cannot open directories for POSIX fsync.
  if (process.platform === "win32") return;
  const before = lstatSync(directory);
  if (!before.isDirectory() || realpathSync(directory) !== directory) {
    throw new Error("Expected a canonical wave directory");
  }
  const dir = openSync(directory, constants.O_RDONLY | (constants.O_DIRECTORY || 0) | (constants.O_NOFOLLOW || 0));
  try {
    const opened = fstatSync(dir);
    if (!opened.isDirectory() || opened.dev !== before.dev || opened.ino !== before.ino) {
      throw new Error("Wave directory changed before sync");
    }
    fsyncSync(dir);
  } finally {
    closeSync(dir);
  }
}

function publishOnce(directory, name, value) {
  const file = path.join(directory, name);
  if (recoverPublishedStage(file)) syncDirectory(directory);
  publishBytes(file, Buffer.from(JSON.stringify(value) + "\n"));
  syncDirectory(directory);
}

function verifySafety(directory, grant, grantSha, handoverSha256, clock, readLive, expected) {
  verifyTimeAndPause(directory, grant, grantSha, clock, expected);
  const value = readLive();
  if (value?.grant_sha256 !== grantSha || value.revoked !== false || value.phase_authority !== true ||
      value.live_scope_verified !== true || value.handover_sha256 !== handoverSha256 ||
      !adapters.has(value.adapter) || value.adapter_qualified !== true ||
      blockers.some((key) => value[key] !== false)) throw new Error("Wave-Train live authority or safety checks failed");
  verifyTimeAndPause(directory, grant, grantSha, clock, expected);
  return value.adapter;
}

export function grantDigest(grant) {
  return sha256(JSON.stringify(validatedGrant(grant)));
}

function verifiedClaim(file, grantSha, wave) {
  const claim = JSON.parse(readRecordBytes(file));
  if (![1, 2].includes(claim?.schema_version) || claim.wave !== wave || claim.grant_sha256 !== grantSha ||
      (claim.schema_version === 2 && !wavePublicKey(claim.settlement_public_key)) ||
      typeof claim.claim_id !== "string" || !/^[a-f0-9-]{36}$/.test(claim.claim_id) ||
      !adapters.has(claim.adapter) || !digest.test(claim.handover_sha256 ?? "")) throw new Error("Wave claim binding differs");
  return claim;
}

function settlementFields(settlement) {
  const { claim_id, outcome, evidence_sha256, native_session_verified, fresh_session_verified,
    no_pending_launch_verified, prior_session, successor_session, handover_sha256 } = settlement;
  return { claim_id, outcome, evidence_sha256, ...(outcome === "launched" ?
    { native_session_verified, fresh_session_verified, prior_session, successor_session, handover_sha256 } :
    { no_pending_launch_verified }) };
}

export function waveSettlementBytes(claim, settlement) {
  const { schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key } = claim;
  return Buffer.from(JSON.stringify(["wave-settlement-v2",
    {schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key},
    settlementFields(settlement)]));
}

function verifiesSignature(key, claim, settlement, signature) {
  return Boolean(key && typeof signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    verify(null, waveSettlementBytes(claim, settlement), key, Buffer.from(signature, "base64")));
}

function verifiedRecordedSettlement(record, claim, grant) {
  if (!verifiedSettlement(record, claim)) return false;
  if (claim.schema_version === 1 && record.authority === undefined) return true;
  const key = record.authority === "claimant" ? wavePublicKey(claim.settlement_public_key) :
    record.authority === "recovery" ? wavePublicKey(grant.recovery_public_key) : null;
  return verifiesSignature(key, claim, record, record.signature);
}

function verifiedSettlement(settlement, claim) {
  const sessionId = (id) => typeof id === "string" && id.length <= 256 && id.trim() === id && id !== "" && !/\p{Cc}/u.test(id);
  return settlement?.claim_id === claim.claim_id && digest.test(settlement.evidence_sha256 ?? "") &&
    ((settlement.outcome === "launched" && settlement.native_session_verified === true &&
      settlement.fresh_session_verified === true && sessionId(settlement.prior_session) &&
      sessionId(settlement.successor_session) && settlement.prior_session !== settlement.successor_session &&
      settlement.handover_sha256 === claim.handover_sha256) ||
      (settlement.outcome === "never_launched" && settlement.no_pending_launch_verified === true));
}

function waveInventory(directory, grant) {
  const claims = new Map();
  const settlements = new Map();
  for (const name of readdirSync(directory)) {
    const match = slotName.exec(name);
    if (match?.[1] !== grant.grant_id) continue;
    const [, , number, kind] = match;
    const wave = Number(number);
    if (!/^[1-9]\d*$/.test(number) || !Number.isSafeInteger(wave) || wave > grant.max_waves) {
      throw new Error("Wave claim or settlement slot is outside the grant");
    }
    (kind === "claim" ? claims : settlements).set(wave, path.join(directory, name));
  }
  for (const wave of settlements.keys()) {
    if (!claims.has(wave)) throw new Error("Wave settlement has no matching claim");
  }
  for (let wave = 1; wave <= claims.size; wave += 1) {
    if (!claims.has(wave)) throw new Error("Wave claim slots are not contiguous");
  }
  return { claims, settlements };
}

function matchesRecordsRoot(selected, supplied) {
  return typeof selected === "string" && path.isAbsolute(selected) &&
    typeof supplied === "string" && path.isAbsolute(supplied) && path.relative(selected, supplied) === "";
}

function decisionDirectory(directory, verified, env, decisionRecordsRoot, recordsRoot) {
  const selectedRoot = verified.decisionRecordsRoot ?? directory;
  if (verified.decisionRecordsRoot === undefined && env.RECORDS_ROOT !== undefined &&
      !matchesRecordsRoot(directory, env.RECORDS_ROOT)) {
    throw new Error("decision-records-root-ambiguous: pin grant.decisionRecordsRoot or match claimDir");
  }
  for (const supplied of [decisionRecordsRoot, recordsRoot]) {
    if (supplied !== undefined && !matchesRecordsRoot(selectedRoot, supplied)) {
      throw new Error("Wave-Train decision records root mismatch");
    }
  }
  return privateRecordsRoot(selectedRoot);
}

export function claimWave({
  directory, grant, handoverSha256, readLive, settlementKey, expectedReceipt, clock = Date.now,
  decisionRecordsRoot, recordsRoot, changeId, requirePinnedDecisionRoot = false, requireChangeId = false, env = process.env,
}) {
  const verified = validatedGrant(grant);
  if (requirePinnedDecisionRoot && verified.decisionRecordsRoot === undefined) {
    throw new Error(missingDecisionPin);
  }
  const grantSha = grantDigest(verified);
  if (typeof handoverSha256 !== "string" || !digest.test(handoverSha256)) throw new Error("Invalid handover digest");
  const decisionRoot = decisionDirectory(directory, verified, env, decisionRecordsRoot, recordsRoot);
  if (decisionRoot !== directory) privateDirectory(directory);
  const checkGate = () => assertDecisionAllowsWave(decisionRoot, verified.project, clock(), changeId, {
    requireChangeId: verified.requirePinnedDecisionRoot || requireChangeId,
  });
  checkGate();
  const bounds = effectiveBounds(directory, verified, grantSha, expectedReceipt);
  const checkSafety = () => verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive, bounds.receipt);
  const adapter = checkSafety();
  const prefix = `${verified.grant_id}-wave-`;
  const { claims, settlements } = waveInventory(directory, { ...verified, max_waves: bounds.max_waves });
  for (const [wave, file] of claims) {
    const claim = verifiedClaim(file, grantSha, wave);
    const settlementFile = settlements.get(wave);
    if (!settlementFile || !verifiedRecordedSettlement(JSON.parse(readRecordBytes(settlementFile)), claim, verified)) {
      throw new Error("Unresolved wave claim. Reconcile the original dispatch before continuing");
    }
    if (claim.handover_sha256 === handoverSha256) throw new Error("Wave handover already claimed");
  }
  if (claims.size === bounds.max_waves) throw new Error("Wave-Train grant exhausted");
  if (checkSafety() !== adapter) {
    throw new Error("Wave-Train adapter changed during claim");
  }
  const wave = claims.size + 1;
  const settlementFile = path.join(directory, `${prefix}${wave}.settled.json`);
  if (!settlementKey && !verified.recovery_public_key) {
    throw new Error("Wave claim requires a retained claimant key or a prebound operator recovery key");
  }
  const claimant = settlementKey ?? generateKeyPairSync("ed25519").privateKey;
  if (claimant.type !== "private" || claimant.asymmetricKeyType !== "ed25519") throw new Error("Expected an Ed25519 claimant private key");
  const claim = { schema_version: 2, claim_id: randomUUID(), wave, grant_sha256: grantSha,
    handover_sha256: handoverSha256, adapter, settlement_public_key: publicKeyBytes(createPublicKey(claimant)) };
  if (nodeInfo(settlementFile)) throw new Error("New wave settlement slot is already occupied");
  checkGate();
  publishOnce(directory, `${prefix}${wave}.claim.json`, claim);
  syncDirectory(directory);
  // A pause, expiry or revocation at the claim boundary leaves an unresolved claim.
  if (checkSafety() !== adapter) {
    throw new Error("Wave-Train adapter changed after claim");
  }
  checkGate();
  if (nodeInfo(settlementFile)) throw new Error("New wave settlement slot is already occupied");
  return Object.defineProperty(claim, "settlementKey", { value: claimant });
}

export function settleWave({ directory, grant, wave, settlement, settlementKey, recoverySignature, expectedReceipt }) {
  privateDirectory(directory);
  const verified = validatedGrant(grant);
  const bounds = effectiveBounds(directory, verified, grantDigest(verified), expectedReceipt);
  if (!Number.isSafeInteger(wave) || wave < 1 || wave > bounds.max_waves) throw new Error("Invalid wave number");
  const stem = `${verified.grant_id}-wave-${wave}`;
  const claim = verifiedClaim(path.join(directory, `${stem}.claim.json`), grantDigest(verified), wave);
  if (!verifiedSettlement(settlement, claim)) throw new Error("Wave settlement lacks verified launch evidence");
  if (settlementKey && recoverySignature) throw new Error("Select claimant or operator recovery authority");
  const authority = recoverySignature ? "recovery" : "claimant";
  let signature = recoverySignature;
  if (settlementKey) {
    try { signature = sign(null, waveSettlementBytes(claim, settlement), settlementKey).toString("base64"); }
    catch { throw new Error("Wave settlement requires the winning claimant credential"); }
  }
  const record = { ...settlementFields(settlement), authority, signature };
  if (!verifiedRecordedSettlement(record, claim, verified)) throw new Error("Wave settlement requires the winning claimant credential or signed operator recovery");
  const name = `${stem}.settled.json`;
  try {
    publishOnce(directory, name, record);
  } catch (error) {
    if (error.code !== "EEXIST" || !readRecordBytes(path.join(directory, name))
      .equals(Buffer.from(`${JSON.stringify(record)}\n`))) throw error;
  }
  syncDirectory(directory);
}

export function promotionDisposition(grant, candidate) {
  const { auto_promote_loop_improvements: auto } = validatedGrant(grant);
  if (candidate?.status !== "brief" || candidate.gate !== "full-delivery") return "human-required";
  return auto ? "eligible-for-gated-promotion" : "later";
}

const refineryStages = ["rebased", "verified", "merged", "green"];
const objectId = (value) => typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const hexDigest = (value) => typeof value === "string" && digest.test(value);
const claimToken = (value) => typeof value === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const evidenceRef = (value) => typeof value === "string" && value.trim().length > 0 &&
  value.length <= 512 && !/[\x00-\x1f\x7f]/.test(value);
const exactKeys = (value, names) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every((name) => Object.hasOwn(value, name));
const uniqueList = (values, predicate) => Array.isArray(values) && values.every(predicate) &&
  new Set(values).size === values.length;
const repoPath = (value) => typeof value === "string" && !path.posix.isAbsolute(value) &&
  !/[\\:\x00-\x1f\x7f]/.test(value) && value.split("/").every((part) => part && !/^\.{1,2}$|^\.git$/i.test(part));
const refineryReadLimit = 64 * 1024;

function requireRefinery(ok, message) {
  if (!ok) throw new Error(message);
}

function refineryGit(root, args, { allowFailure = false, raw = false } = {}) {
  const local = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const result = spawnSync("git", ["--no-optional-locks", "--no-replace-objects", "-C", root, ...args], {
    env: { ...local, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "", LC_ALL: "C" },
    encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !(allowFailure && result.status === 1)) {
    throw new Error(`Refinery Git observation failed (${args[0]})`);
  }
  return raw ? result.stdout : result.stdout.trim();
}

function originIdentity(root, remote) {
  // Coalesce HTTPS, SSH and SCP forms of the same network origin.
  const scp = /^(?:[^/@:\s]+@)?([a-zA-Z0-9.-]+):([^:/][^\r\n]*)$/.exec(remote);
  let url;
  if (/^(?:https?|ssh|git|file):\/\//i.test(remote)) url = new URL(remote);
  if ((url && url.protocol !== "file:") || (scp && !/^[a-z]:[\\/]/i.test(remote))) {
    const host = (url?.hostname ?? scp[1]).toLowerCase();
    const port = url?.port ? ":" + url.port : "";
    const repo = decodeURIComponent(url?.pathname ?? scp[2]).replace(/^\/+|\/+$/g, "").replace(/\.git$/, "");
    requireRefinery(host && !url?.search && !url?.hash && repoPath(repo), "Invalid Git origin identity");
    const foldCase = /^(?:github\.com|[a-z0-9-]+\.ghe\.com)$/.test(host);
    return `network:${host}${port}/${foldCase ? repo.toLowerCase() : repo}`;
  }
  const local = realpathSync.native(url ? fileURLToPath(url) : path.resolve(root, remote));
  return "local:" + (process.platform === "win32" ? local.toLowerCase() : local);
}

function refineryCheckout(repo) {
  requireRefinery(path.isAbsolute(repo ?? ""), "Supply an absolute --repo checkout root");
  const root = path.normalize(repo);
  const canonical = realpathSync.native(root);
  requireRefinery(root === canonical && canonical === path.normalize(refineryGit(root, ["rev-parse", "--show-toplevel"])),
    "Supply the exact canonical Git checkout root");
  const remote = refineryGit(root, ["remote", "get-url", "--all", "origin"]);
  requireRefinery(remote && !/[\r\n]/.test(remote), "Supply a repository with one Git origin");
  return { root, repository: sha256(originIdentity(root, remote)), worktree: sha256(root) };
}

function refHead(root, ref) {
  const head = refineryGit(root, ["rev-parse", "--verify", ref + "^{commit}"]);
  requireRefinery(objectId(head), "Expected an exact Git commit");
  return head;
}

function cleanCandidate(root) {
  const inFlight = ["rebase-merge", "rebase-apply", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD"].some((name) =>
    nodeInfo(refineryGit(root, ["rev-parse", "--path-format=absolute", "--git-path", name])));
  requireRefinery(!inFlight && !refineryGit(root, ["status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none"]),
    "Refinery requires a clean candidate checkout with no Git operation in progress");
  return refHead(root, "HEAD");
}

function mainHead(root) {
  return refHead(root, "refs/remotes/origin/main");
}

function fetchedMain(root, after) {
  const main = mainHead(root);
  const fetchHead = refineryGit(root, ["rev-parse", "--path-format=absolute", "--git-path", "FETCH_HEAD"]);
  const info = nodeInfo(fetchHead);
  requireRefinery(info?.isFile() && Math.ceil(info.mtimeMs) >= after && refHead(root, "FETCH_HEAD") === main,
    "Refresh origin/main with an authorized fetch after the preceding Refinery checkpoint");
  return main;
}

function ancestor(root, base, head) {
  return refineryGit(root, ["merge-base", base, head], { allowFailure: true }) === base;
}

function verifyEvidence(stage, proof, state) {
  const evidenceKeys = {
    rebased: ["head", "base", "reference", "companions"],
    verified: ["head", "gates"],
    merged: ["head", "candidate", "reference"],
    green: ["head", "status", "reference"],
  };
  requireRefinery(exactKeys(proof, evidenceKeys[stage]) && objectId(proof.head), `Invalid ${stage} evidence`);
  const [rebase, , merge] = state.checklist;
  switch (stage) {
    case "rebased":
      requireRefinery(objectId(proof.base) && proof.base !== proof.head && evidenceRef(proof.reference) &&
        uniqueList(proof.companions, repoPath) &&
        proof.companions.length === state.companions.length && proof.companions.every((file) => state.companions.includes(file)),
      "Rebase evidence must bind the exact base, head and approved companion paths");
      break;
    case "verified":
      requireRefinery(proof.head === rebase?.proof.head && exactKeys(proof.gates, state.gates) &&
        Object.values(proof.gates).every((check) => exactKeys(check, ["status", "reference"]) &&
          check.status === "passed" && evidenceRef(check.reference)),
      "Every required gate must pass on the exact rebased head with retained evidence");
      break;
    case "merged":
      requireRefinery(proof.candidate === rebase?.proof.head && proof.head !== rebase.proof.base && evidenceRef(proof.reference),
        "Merge evidence must bind the verified candidate to the integrated head");
      break;
    case "green":
      requireRefinery(proof.head === merge?.proof.head && proof.status === "green" && evidenceRef(proof.reference),
        "Green main CI evidence must bind the exact integrated head");
      break;
  }
}

function validateRefinery(record, repository) {
  const stamp = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
  const abandoned = record?.outcome === "abandoned";
  const abandonmentKeys = abandoned ? ["outcome", "abandon_reason"] : [];
  if (abandoned && Object.hasOwn(record, "abandon_operator")) abandonmentKeys.push("abandon_operator");
  requireRefinery(exactKeys(record, ["schema_version", "repository", "worktree", "candidate", "claim", "initial_head",
    "gates", "companions", "acquired_at", "merge_admitted_at", "released_at", "checklist",
    ...abandonmentKeys]) && record.schema_version === 1 &&
    record.repository === repository && hexDigest(record.worktree) && typeof record.candidate === "string" &&
    identifier.test(record.candidate) && claimToken(record.claim) && objectId(record.initial_head) &&
    uniqueList(record.gates, (name) => typeof name === "string" && identifier.test(name)) && record.gates.length &&
    uniqueList(record.companions, repoPath) && stamp(record.acquired_at) &&
    Array.isArray(record.checklist) && record.checklist.length <= refineryStages.length,
  "Invalid Refinery record or repository identity");
  let time = record.acquired_at;
  for (const [index, item] of record.checklist.entries()) {
    requireRefinery(exactKeys(item, ["stage", "at", "proof"]) && item.stage === refineryStages[index] &&
      stamp(item.at) && item.at >= time, "Invalid Refinery checklist sequence");
    verifyEvidence(item.stage, item.proof, record);
    time = item.at;
  }
  const [, verified, merged] = record.checklist;
  requireRefinery(record.merge_admitted_at === null ? !merged :
    verified && stamp(record.merge_admitted_at) && record.merge_admitted_at >= verified.at &&
      (!merged || record.merge_admitted_at <= merged.at),
  "Missing or invalid exact-head merge admission");
  if (abandoned) {
    requireRefinery(stamp(record.released_at) &&
      record.released_at >= Math.max(time, record.merge_admitted_at ?? 0) && evidenceRef(record.abandon_reason) &&
      (!Object.hasOwn(record, "abandon_operator") || evidenceRef(record.abandon_operator)), "Invalid Refinery abandonment");
  } else {
    requireRefinery(record.released_at === null || (stamp(record.released_at) && record.released_at >= time &&
      record.checklist.length === refineryStages.length), "Refinery claim was released without a complete checklist");
  }
  return record;
}

function verifyMergeAdmission(root, state) {
  const [rebase] = state.checklist;
  requireRefinery(state.checklist.length === 2 && state.released_at === null &&
    cleanCandidate(root) === rebase.proof.head && fetchedMain(root, state.checklist[1].at) === rebase.proof.base,
  "Merge admission requires the verified candidate and its unchanged origin/main base");
}

function verifyLiveStage(root, stage, proof, state) {
  if (stage === "rebased") {
    const { initial_head: initial } = state;
    const after = Math.max(state.checklist.at(-1)?.at ?? state.acquired_at, state.merge_admitted_at ?? 0);
    requireRefinery(proof.base === fetchedMain(root, after) && proof.head === cleanCandidate(root) &&
      ancestor(root, proof.base, proof.head), "Candidate must be clean and rebased onto freshly fetched origin/main");
    const changed = (base, head) => refineryGit(root, ["diff", "--no-renames", "--name-only", "-z", base, head], { raw: true }).split("\0");
    const originalBase = refineryGit(root, ["merge-base", initial, proof.base]);
    requireRefinery(objectId(originalBase), "Original candidate has no verified common Git base");
    const scope = new Set([...changed(originalBase, initial), ...state.companions]);
    requireRefinery(changed(proof.base, proof.head).every((file) => scope.has(file)), "Rebase introduced a path outside the candidate and approved companions");
  } else if (stage === "verified") {
    const { proof: rebase } = state.checklist[0];
    requireRefinery(cleanCandidate(root) === proof.head && mainHead(root) === rebase.base,
      "Candidate or origin/main changed after rebase");
  } else if (stage === "merged") {
    const { proof: rebase } = state.checklist[0];
    requireRefinery(state.merge_admitted_at !== null && fetchedMain(root, state.merge_admitted_at) === proof.head,
      "Merged head must match refreshed origin/main");
    if (proof.head === proof.candidate) return;
    const parents = refineryGit(root, ["rev-list", "--parents", "-n", "1", proof.head]).split(" ").slice(1);
    const tree = (head) => refineryGit(root, ["rev-parse", head + "^{tree}"]);
    requireRefinery(parents[0] === rebase.base &&
      (parents.length === 2 && parents[1] === proof.candidate ||
        parents.length === 1 && tree(proof.head) === tree(proof.candidate)),
    "Git history does not corroborate the exact candidate merge");
  } else {
    requireRefinery(mainHead(root) === proof.head, "Main moved before integrated CI could be verified");
  }
}

const pendingChecks = new Set(["EXPECTED", "IN_PROGRESS", "PENDING", "QUEUED", "REQUESTED", "WAITING"]);
const passingChecks = new Set(["SUCCESS", "SKIPPED", "NEUTRAL"]);

function handoffReady(snapshot) {
  if (!Array.isArray(snapshot.requiredChecks)) return false;
  if (snapshot.state === "CLEAN") return snapshot.requiredChecks.every(({ status }) => passingChecks.has(status));
  if (snapshot.state !== "RUNNING" || !snapshot.requiredChecks.every(({ status }) =>
    passingChecks.has(status) || pendingChecks.has(status) || status === "ACTION_REQUIRED")) return false;
  return snapshot.maintainerWait === true || [snapshot.requiredChecks, snapshot.activeChecks, snapshot.jobs]
    .some(items => Array.isArray(items) && items.some(item => pendingChecks.has(item?.status)));
}

// The Supervisor supplies freshly verified evidence and the two authorized adapters.
// A failed writer readback leaves monitoring intact for reconciliation.
export async function handoffContribution({ project, branch, changeId, head, gateHead, reviewHead, snapshot,
  moveBrief, retireTimers }, { now = Date.now(), maxSnapshotAgeMs = 15 * 60 * 1000 } = {}) {
  const stamp = snapshot?.observedAt;
  const observed = typeof stamp === "string" ? Date.parse(stamp) : NaN;
  requireRefinery(Number.isFinite(observed) && new Date(observed).toISOString() === stamp.replace(/(\d\d:\d\d:\d\d)Z$/, "$1.000Z") &&
    Number.isSafeInteger(now) && Number.isSafeInteger(maxSnapshotAgeMs) && maxSnapshotAgeMs > 0 &&
    observed <= now && now - observed <= maxSnapshotAgeMs, "A fresh external PR snapshot is required");
  const repository = project.upstream_repository;
  const target = project.upstream_branch ?? branch;
  const fork = project.repo ?? project.repository;
  requireRefinery(project.merge_authority === "external" && typeof repository === "string" && target && fork &&
    typeof project.project_key === "string" && waveProjectKey.test(project.project_key) &&
    typeof head === "string" && /^[0-9a-f]{40}$/.test(head) && gateHead === head && reviewHead === head &&
    /^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(changeId), "Missing reviewed contribution evidence");
  requireRefinery(snapshot.isCrossFork === true && snapshot.baseRepository?.toLowerCase() === repository.toLowerCase() &&
    snapshot.headRepository?.toLowerCase() === fork.toLowerCase() && snapshot.baseRefName === target &&
    snapshot.reviewDecision !== "CHANGES_REQUESTED" && snapshot.head === head && Number.isSafeInteger(snapshot.pr) && snapshot.pr > 0 &&
    handoffReady(snapshot),
  "External submission is unverified or required checks failed");
  const url = "https://github.com/" + repository + "/pull/" + snapshot.pr;
  const date = new Date(now).toISOString().slice(0, 10);
  const note = await moveBrief({ project: project.project_key, "change-id": changeId, lane: "contributed",
    "upstream-pr": url, "contributed-date": date, "contributed-commit": head });
  requireRefinery(note?.change_id === changeId && note.project === project.project_key && note.lane === "contributed" &&
    note.status === "contributed" && note.contributed_date === date && note.contributed_commit === head && note.upstream_pr === url,
  "Reconcile the contribution before retiring Driver timers");
  await retireTimers(changeId);
  return { lane: "contributed", merge_ready: false };
}

export function refinery({
  action, repo, recordsRoot, mergeAuthority = "operator", candidate, claim, stage, evidence, gates = [], companions = [], reason, operator, force = false,
}) {
  requireRefinery(["acquire", "inspect", "advance", "check-merge", "release", "abandon"].includes(action), "Unknown Refinery action");
  requireRefinery(["operator", "external"].includes(mergeAuthority), "Invalid merge authority");
  if (mergeAuthority === "external") {
    requireRefinery(action === "acquire" || action === "inspect", "External merge authority forbids Refinery integration");
    return { skipped: true, merge_ready: false, reason: "external merge authority", record: null };
  }
  requireRefinery(operator === undefined || (action === "abandon" && evidenceRef(operator)),
    "Refinery --operator must be a non-empty identity and is only supported on abandon");
  const { root, repository, worktree } = refineryCheckout(repo);
  const directory = privateRecordsRoot(recordsRoot);
  const file = assertContainedPath(directory, `refinery-${repository}.json`);
  const read = () => {
    try {
      const state = readPrivateJson(file, refineryReadLimit);
      return state === undefined ? null : validateRefinery(state, repository);
    }
    catch (error) { throw new Error(`Refinery record is corrupt: ${error.message}`); }
  };
  if (action === "inspect") return { repository, record: read() };
  const requireClaim = (state) => requireRefinery(state && state.released_at === null && state.claim === claim &&
    state.worktree === worktree, "An active Refinery claim for this candidate checkout is required");
  return withPrivateRecordUpdate(file, () => {
    let state = read();
    const now = Date.now();
    if (action === "acquire") {
      requireRefinery(!state || state.released_at !== null, "Another candidate holds the active repository Refinery claim");
      state = { schema_version: 1, repository, worktree, candidate, claim: randomUUID(), initial_head: cleanCandidate(root),
        gates, companions, acquired_at: now, merge_admitted_at: null, released_at: null, checklist: [] };
    } else if (action === "abandon") {
      requireRefinery(state && state.released_at === null, "Refinery abandonment requires an active claim");
      if (state.checklist.some((item) => item.stage === "merged")) {
        requireRefinery(force === true && operator !== undefined,
          "Refinery abandonment after merge is recorded requires --force and --operator <id>");
      }
      requireRefinery(evidenceRef(reason), "Refinery abandonment requires a non-empty --reason");
      if (force !== true) requireClaim(state);
      state = { ...state, released_at: now, outcome: "abandoned", abandon_reason: reason.trim(),
        ...(operator !== undefined && { abandon_operator: operator.trim() }) };
    } else {
      requireClaim(state);
      if (action === "advance") {
        const rebaseAgain = stage === "rebased" && state.checklist.length > 0 && state.checklist.length < 3;
        requireRefinery(stage && (rebaseAgain || refineryStages[state.checklist.length] === stage),
          "Refinery stages must advance in order");
        verifyEvidence(stage, evidence, state);
        verifyLiveStage(root, stage, evidence, state);
        if (rebaseAgain) {
          state.checklist = [];
          state.merge_admitted_at = null;
        }
        state.checklist.push({ stage, at: now, proof: evidence });
      } else if (action === "check-merge") {
        verifyMergeAdmission(root, state);
        state.merge_admitted_at = now;
      } else {
        const last = state.checklist.at(-1);
        requireRefinery(last?.stage === "green" && mainHead(root) === last.proof.head,
          "Release requires green CI on the current integrated origin/main head");
        state.released_at = now;
      }
    }
    validateRefinery(state, repository);
    const bytes = Buffer.from(JSON.stringify(state) + "\n");
    requireRefinery(bytes.length <= refineryReadLimit, "Refinery record exceeds its supported size");
    publishBytes(file, bytes, { replace: true });
    return { repository, record: state, ...(action === "check-merge" && { merge_ready: true }) };
  });
}

function refineryRequest(args) {
  const [action, ...rest] = args;
  const shared = ["repo", "records-root", "merge-authority"];
  const allowed = {
    acquire: [...shared, "candidate", "gate", "companion"],
    inspect: shared,
    advance: [...shared, "claim", "stage", "evidence"],
    "check-merge": [...shared, "claim"],
    release: [...shared, "claim"],
    abandon: [...shared, "claim", "reason", "force", "operator"],
  };
  const accepted = Object.hasOwn(allowed, action) && allowed[action];
  requireRefinery(accepted, "Expected refinery acquire, inspect, advance, check-merge, release or abandon");
  const { values, tokens } = parseArgs({ args: rest, tokens: true,
    options: Object.fromEntries(accepted.map((name) => [name, {
      type: name === "force" ? "boolean" : "string", multiple: ["gate", "companion"].includes(name),
    }])) });
  for (const { name } of tokens) {
    requireRefinery(["gate", "companion"].includes(name) || tokens.filter((token) => token.name === name).length === 1,
      `Duplicate Refinery option: ${name}`);
  }
  return { action, mergeAuthority: values["merge-authority"], repo: values.repo, recordsRoot: values["records-root"] ?? process.env.RECORDS_ROOT,
    candidate: values.candidate, claim: values.claim, stage: values.stage,
    evidence: values.evidence === undefined ? undefined : JSON.parse(values.evidence),
    gates: values.gate, companions: values.companion, reason: values.reason, operator: values.operator, force: values.force };
}

function canonicalDirectory(directory) {
  const info = lstatSync(directory);
  if (info.isSymbolicLink() || !info.isDirectory() || realpathSync.native(directory) !== directory) {
    throw new Error("Unsafe directory");
  }
  return info;
}

function directoryChain(directory) {
  const chain = [directory];
  while (path.dirname(chain.at(-1)) !== chain.at(-1)) chain.push(path.dirname(chain.at(-1)));
  return chain.reverse();
}

async function installedWiki(vault) {
  const self = fileURLToPath(import.meta.url);
  // Node can resolve a linked launcher before constructing import.meta.url.
  if (process.argv[1] && canonicalEntry(process.argv[1]) === self && path.resolve(process.argv[1]) !== self) {
    throw new Error("Linked Supervisor entrypoint");
  }
  const supervisor = path.dirname(path.dirname(self));
  const parent = path.dirname(supervisor);
  const sibling = path.join(parent, "wiki-delivery-sync");
  const scripts = path.join(sibling, "scripts");
  if (path.basename(supervisor) !== "release-train-supervisor" ||
      self !== path.join(supervisor, "scripts", "wave-train.mjs") ||
      realpathSync.native(self) !== self) throw new Error("Unexpected package layout");
  for (const directory of directoryChain(parent)) canonicalDirectory(directory);
  for (const directory of [supervisor, path.dirname(self), sibling, scripts]) canonicalDirectory(directory);
  const relative = path.relative(vault, realpathSync.native(sibling));
  if (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep)) {
    throw new Error("Refusing vault helpers");
  }
  for (const directory of [supervisor, sibling]) {
    const skill = readBytes(path.join(directory, "SKILL.md"), 64 * 1024).toString("utf8");
    const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill)?.[1];
    if (header?.split(/\r?\n/).filter(line => line.startsWith("name:")).join() !== "name: " + path.basename(directory)) {
      throw new Error("Unexpected installed skill");
    }
  }
  const modules = ["lib.mjs", "wiki.mjs", "scaffold-paths.mjs"];
  // Check the whole local module directory before evaluating any transitive import.
  const files = readdirSync(scripts);
  for (const file of files) {
    if (file.endsWith(".mjs")) readBytes(path.join(scripts, file), 1024 * 1024);
  }
  if (!modules.every(file => files.includes(file))) throw new Error("Missing wiki modules");
  return Promise.all(modules.map(file => import(pathToFileURL(path.join(scripts, file)).href)));
}

function requirePrivateMode(directory) {
  if (process.platform !== "win32" && (lstatSync(directory).mode & 0o7777) !== 0o700) {
    throw new Error("Expected mode 0700");
  }
}

function checkBootstrapGrant(directory, project, recordsRoot, ambient) {
  const failure = (reason, remedy) => ({ id: "grant", status: "fail", reason, remedy });
  let grant;
  try {
    const record = readPrivateJson(path.join(directory, "grant.json"), 64 * 1024);
    if (record === undefined) {
      return failure("Missing grant.json", "Obtain an authorized v1 grant.json for the claim directory.");
    }
    grant = validatedGrant(record);
  } catch (error) {
    if (error.message === missingDecisionPin) {
      return failure("decision-records-root-required", "Ask the operator to pin grant.decisionRecordsRoot to a private absolute directory.");
    }
    return failure("Invalid grant.json", "Verify readable v1 JSON and required fields with the issuing operator.");
  }
  if (grant.project !== project) {
    return failure("Grant project mismatch", "Select the claim directory authorized for this project.");
  }
  try {
    const decisionRoot = decisionDirectory(directory, grant, { RECORDS_ROOT: ambient }, undefined, recordsRoot);
    requirePrivateMode(decisionRoot);
  } catch {
    return failure("Invalid or conflicting decision root",
      "Match the claim directory or pin a private decisionRecordsRoot (POSIX 0700) and omit conflicting overrides.");
  }
  try {
    verifyTimeAndPause(directory, grant, grantDigest(grant), Date.now);
  } catch (error) {
    if (error.code === "EXTENSION_LEDGER") {
      return failure("Extension ledger reconciliation required", "Verify the ledger, receipts and outstanding writer with the operator.");
    }
    return failure("Grant outside its time bounds or paused", "Check the clock and pause file with the operator.");
  }
  return { id: "grant", status: "pass", reason: "Valid grant file only" };
}

// A mode failure can precede the shared guard's Git check. Verify the location
// independently before suggesting any command that changes permissions.
function outsideGit(directory) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const result = spawnSync("git", ["-C", directory, "rev-parse", "--git-dir"], {
    env: { ...env, LC_ALL: "C", LANGUAGE: "" }, encoding: "utf8", timeout: 10000, windowsHide: true,
  });
  return !result.error && result.status === 128 && /not a git repository/i.test(result.stderr);
}

function storageFailure(recordsRoot, ambient) {
  const directory = recordsRoot ?? ambient;
  const explicit = recordsRoot !== undefined;
  const selection = explicit ? "--records-root <dir>" : "RECORDS_ROOT";
  const target = explicit ? '"<dir>"' : '"$RECORDS_ROOT"';
  const create = process.platform === "win32"
    ? 'New-Item -ItemType Directory -Path ' + (explicit ? target : "$env:RECORDS_ROOT") + " and verify owner-only ACLs."
    : "mkdir -p " + target + " && chmod 700 " + target;
  const missing = {
    reason: "Missing " + selection + " directory",
    remedy: "Set " + selection + " to a fresh absolute path outside Git. Run " + create,
  };
  const unsafe = {
    reason: "Unsafe or unverifiable records path",
    remedy: "Use " + selection + " to select an absolute, unlinked private directory you own outside Git.",
  };
  if (!directory) return missing;
  if (!path.isAbsolute(directory) || directory.split(path.sep).includes("..")) return unsafe;
  try {
    let parent, info;
    for (const current of directoryChain(path.resolve(directory))) {
      try {
        info = canonicalDirectory(current);
      } catch (error) {
        return error.code === "ENOENT" && parent && outsideGit(parent) ? missing : unsafe;
      }
      parent = current;
    }
    if (process.platform !== "win32" && info.uid === process.getuid() &&
        (info.mode & 0o7777) !== 0o700 && outsideGit(parent)) {
      const prefix = explicit ? "For --records-root <dir>, substitute the selected directory in " : "";
      return { reason: "Records directory permissions must be 0700", remedy: prefix + "chmod 700 " + target };
    }
  } catch {
    return unsafe;
  }
  return unsafe;
}

export async function trainPreflight({ project, root, recordsRoot, ambient }) {
  const blocked = (id, reason, remedy) => ({ id, status: "blocked", reason, remedy });
  const restore = "Restore the installed wiki-delivery-sync sibling package and retry.";
  const checks = [
    blocked("merge_authority", "Unverified wiki helpers", restore),
    { id: "records_root", status: "fail", reason: "Missing RECORDS_ROOT" },
    blocked("grant", "Storage unverified", "Obtain an authorized grant.json in the verified claim directory."),
    blocked("binding", "Unverified wiki helpers", restore),
  ];
  const [authority, storage, , binding] = checks;
  const directory = recordsRoot ?? ambient;
  try {
    const verified = privateRecordsRoot(directory);
    requirePrivateMode(verified);
    checks[1] = { id: storage.id, status: "pass", reason: "Verified private storage" };
    checks[2] = checkBootstrapGrant(verified, project, recordsRoot, ambient);
  } catch {
    Object.assign(storage, storageFailure(recordsRoot, ambient));
  }
  function invalidVault() {
    const reason = "Missing or invalid delivery-wiki root";
    const remedy = "Supply an existing delivery-wiki root via --root <vault>";
    checks[0] = blocked(authority.id, reason, remedy);
    checks[3] = blocked(binding.id, reason, remedy);
    return { ok: false, authority: "none", checks };
  }
  let canonicalVault;
  try {
    if (!lstatSync(root).isDirectory()) return invalidVault();
    canonicalVault = realpathSync.native(root);
  } catch {
    return invalidVault();
  }
  const helpers = await installedWiki(canonicalVault).catch(() => null);
  if (helpers) {
    const [lib, wiki, paths] = helpers;
    let vault, repository;
    try {
      vault = paths.verifyRoot(root);
    } catch {
      return invalidVault();
    }
    binding.reason = "Project identity unavailable";
    binding.remedy = "Restore one private checkout binding. Verify git check-ignore -q -- _meta/local.md in the vault.";
    try {
      const file = wiki.projectFile(vault, project, "PROJECT.md");
      const { data } = lib.parseFrontmatter(readBytes(file, 1024 * 1024).toString("utf8"));
      const expected = lib.projectRepository(data, project);
      paths.validateProject(project, expected, vault);
      repository = expected;
      lib.mergeTarget(data);
      checks[0] = { id: authority.id, status: "pass", reason: data.merge_authority ?? "operator (default)" };
    } catch {
      authority.status = "fail";
      authority.reason = "Invalid project or merge_authority";
      authority.remedy = "Check PROJECT.md repository and merge_authority. External authority requires a distinct upstream_repository.";
    }
    if (repository) {
      try {
        const rows = paths.readBindings(wiki.localWikiBindings(vault), vault).filter(row => row.project_key === project);
        const [row] = rows;
        if (rows.length !== 1 || row.repository !== repository ||
            paths.boundRepositoryState(row.repository_root, repository, row.repository_host) !== "verified") {
          throw new Error("Invalid checkout");
        }
        checks[3] = { id: binding.id, status: "pass", reason: "Verified private checkout binding" };
      } catch {
        binding.status = "fail";
        binding.reason = "Missing, ambiguous or invalid _meta/local.md binding";
      }
    }
  }
  return { ok: checks.every(check => check.status === "pass"), authority: "none", checks };
}

async function printTrainPreflight(args) {
  let parsed;
  try {
    parsed = parseArgs({ args, tokens: true, options: {
      project: { type: "string" }, root: { type: "string" }, "records-root": { type: "string" }, json: { type: "boolean" },
    } });
  } catch {
    throw new Error("Invalid --preflight arguments");
  }
  const { values, tokens } = parsed;
  if (!values.project || !waveProjectKey.test(values.project) || /--|-$/.test(values.project) ||
      values.project === "wiki" || tokens.length !== Object.keys(values).length) {
    throw new Error("Use --preflight --project <key> --root <vault> [--records-root <dir>] [--json]");
  }
  const report = await trainPreflight({ project: values.project, root: values.root && path.resolve(values.root),
    recordsRoot: values["records-root"], ambient: process.env.RECORDS_ROOT });
  console.log(values.json ? JSON.stringify(report) : report.checks.map(({ id, status, reason, remedy }) =>
    [id, status, reason, remedy].filter(Boolean).join(" ")).join("\n"));
  if (!report.ok) process.exitCode = 1;
}

function canonicalEntry(file) {
  const absolute = path.resolve(file);
  try { return realpathSync(absolute); }
  catch { return absolute; }
}

if (process.argv[1] && canonicalEntry(process.argv[1]) === canonicalEntry(fileURLToPath(import.meta.url))) {
  try {
    const args = process.argv.slice(2);
    if (args[0] === "--preflight") await printTrainPreflight(args.slice(1));
    else if (args[0] === "decision-gate") await printDecisionGateResult(args.slice(1));
    else if (args[0] === "refinery") console.log(JSON.stringify(refinery(refineryRequest(args.slice(1)))));
    else console.log(JSON.stringify(parseSupervisorRequest(args)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
