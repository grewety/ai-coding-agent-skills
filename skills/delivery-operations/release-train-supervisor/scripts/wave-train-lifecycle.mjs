import { createHash, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { assertDecisionAllowsWave, wallDeadline, waveProjectKey } from "./decision-gate-bridge.mjs";
import { withPrivateRecordUpdate, privateRecordsRoot, publishBytes, readBytes, recoverPublishedStage, verifyPrivateDirectory } from "./record-io.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { verifyRecap } from "./wave-recap-proof.mjs";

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

export const missingDecisionPin = "decision-records-root-required: pin grant.decisionRecordsRoot";

export function validatedGrant(grant) {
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
      (grant.store_id !== undefined && (typeof grant.store_id !== "string" ||
        grant.store_id.length > 128 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(grant.store_id))) ||
      (grant.requirePinnedDecisionRoot !== undefined && typeof grant.requirePinnedDecisionRoot !== "boolean") ||
      (grant.decisionRecordsRoot !== undefined &&
        (typeof grant.decisionRecordsRoot !== "string" || !path.isAbsolute(grant.decisionRecordsRoot))) ||
      (grant.recovery_public_key !== undefined && !wavePublicKey(grant.recovery_public_key))) throw new Error("Missing or invalid Wave-Train grant");
  if (grant.closeout_public_key !== undefined &&
      (!wavePublicKey(grant.closeout_public_key) || grant.closeout_public_key === grant.recovery_public_key)) {
    throw new Error("Closeout requires a distinct Ed25519 public key");
  }
  if (grant.host_sha256 !== undefined || grant.pipeline_sha256 !== undefined) {
    for (const pin of [grant.host_sha256, grant.pipeline_sha256]) {
      if (typeof pin !== "string" || !digest.test(pin)) throw new Error("Missing host or pipeline pin");
    }
  }
  if (grant.requirePinnedDecisionRoot && grant.decisionRecordsRoot === undefined) {
    throw new Error(missingDecisionPin);
  }
  return {
    schema_version: grant.schema_version, grant_id: grant.grant_id, project: grant.project,
    issued_at_ms: grant.issued_at_ms, expires_at_ms: grant.expires_at_ms, max_waves: grant.max_waves,
    max_wall_hours: grant.max_wall_hours, pause_file: grant.pause_file,
    auto_promote_loop_improvements: grant.auto_promote_loop_improvements,
    ...(grant.host_sha256 && { host_sha256: grant.host_sha256, pipeline_sha256: grant.pipeline_sha256 }),
    ...(grant.store_id !== undefined && { store_id: grant.store_id }),
    ...(grant.closeout_public_key && { closeout_public_key: grant.closeout_public_key }),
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

export function syncDirectory(directory) {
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

function publishOnce(directory, name, value, exclusive = publish => publish()) {
  const file = path.join(directory, name);
  if (recoverPublishedStage(file)) syncDirectory(directory);
  exclusive(() => publishBytes(file, Buffer.from(JSON.stringify(value) + "\n")));
  syncDirectory(directory);
}

export function verifySafety(directory, grant, grantSha, handoverSha256, clock, readLive, expected) {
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

export function verifiedClaim(file, grantSha, wave) {
  const claim = JSON.parse(readRecordBytes(file));
  if (![1, 2].includes(claim?.schema_version) || claim.wave !== wave || claim.grant_sha256 !== grantSha ||
      (claim.schema_version === 2 && !wavePublicKey(claim.settlement_public_key)) ||
      typeof claim.claim_id !== "string" || !/^[a-f0-9-]{36}$/.test(claim.claim_id) ||
      !adapters.has(claim.adapter) || !digest.test(claim.handover_sha256 ?? "")) throw new Error("Wave claim binding differs");
  return claim;
}

function settlementFields(settlement) {
  const { claim_id, outcome, evidence_sha256, recap_sha256, native_session_verified, fresh_session_verified,
    no_pending_launch_verified, prior_session, successor_session, handover_sha256 } = settlement;
  return { claim_id, outcome, evidence_sha256, recap_sha256, ...(outcome === "launched" ?
    { native_session_verified, fresh_session_verified, prior_session, successor_session, handover_sha256 } :
    { no_pending_launch_verified }) };
}

export function waveSettlementBytes(claim, settlement) {
  const { schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key } = claim;
  return Buffer.from(JSON.stringify([settlement.recap_sha256 ? "wave-settlement-v3" : "wave-settlement-v2",
    {schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key},
    settlementFields(settlement)]));
}

function verifiesSignature(key, claim, settlement, signature) {
  return Boolean(key && typeof signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    verify(null, waveSettlementBytes(claim, settlement), key, Buffer.from(signature, "base64")));
}

export function verifiedRecordedSettlement(record, claim, grant) {
  if (!verifiedSettlement(record, claim)) return false;
  if (claim.schema_version === 1 && record.authority === undefined) return false;
  const key = record.authority === "claimant" ? wavePublicKey(claim.settlement_public_key) :
    record.authority === "recovery" ? wavePublicKey(grant.recovery_public_key) : null;
  return verifiesSignature(key, claim, record, record.signature);
}

export function verifiedSettlement(settlement, claim) {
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

export function decisionDirectory(directory, verified, env, decisionRecordsRoot, recordsRoot) {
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
  directory, grant, handoverSha256, readLive, settlementKey, expectedReceipt, clock = Date.now, beforePublication,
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
  const checkSafety = claim => verifySafety(directory, verified, grantSha, handoverSha256, clock, () => readLive(claim), bounds.receipt);
  const adapter = checkSafety();
  const prefix = `${verified.grant_id}-wave-`;
  const { claims, settlements } = waveInventory(directory, { ...verified, max_waves: bounds.max_waves });
  for (const [wave, file] of claims) {
    const claim = verifiedClaim(file, grantSha, wave);
    const settlementFile = settlements.get(wave);
    const record = settlementFile && JSON.parse(readRecordBytes(settlementFile));
    if (!record || !verifiedRecordedSettlement(record, claim, verified)) {
      throw new Error("Unresolved wave claim. Reconcile the original dispatch before continuing");
    }
    verifyRecap(directory, verified, claim, record);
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
  beforePublication?.();
  const engine = path.join(directory, "engine-" + verified.grant_id);
  const exclusive = publish => withPrivateRecordUpdate(engine, () => {
    const waves = path.join(directory, "waves");
    if (nodeInfo(waves)) {
      privateDirectory(waves);
      if (readdirSync(waves).some(name => name.startsWith(prefix) && /^\d+\.json$/.test(name.slice(prefix.length)))) {
        throw new Error("Grant belongs to the tick engine");
      }
    }
    checkGate();
    publish();
  });
  publishOnce(directory, `${prefix}${wave}.claim.json`, claim, exclusive);
  syncDirectory(directory);
  // A pause, expiry or revocation at the claim boundary leaves an unresolved claim.
  if (checkSafety(claim) !== adapter) {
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
  verifyRecap(directory, verified, claim, record);
  const name = `${stem}.settled.json`;
  try {
    publishOnce(directory, name, record);
  } catch (error) {
    if (error.code !== "EEXIST" || !readRecordBytes(path.join(directory, name))
      .equals(Buffer.from(`${JSON.stringify(record)}\n`))) throw error;
  }
  syncDirectory(directory);
}
