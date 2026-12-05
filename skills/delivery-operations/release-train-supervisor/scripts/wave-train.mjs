import { createHash, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { closeSync, fsyncSync, linkSync, lstatSync, openSync, readFileSync, readdirSync,
  realpathSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const digest = /^[a-f0-9]{64}$/;
const identifier = /^[a-z][a-z0-9-]{0,99}$/;
const adapters = new Set(["herdr", "orca", "antigravity"]);
const blockers = ["goal_drift", "scope_drift", "invariant_drift", "ci_failure", "security_finding"];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const slotName = /^([a-z][a-z0-9-]{0,99})-wave-(.*)\.(claim|settled)\.json$/;
const millisecondsPerHour = 3_600_000;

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

function decimalMilliseconds(value) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const digits = fraction.replace(/0+$/, "");
  // A finite decimal number of hours with whole-millisecond precision has at
  // most seven significant fractional places (for example 0.0000025 = 9 ms).
  if (digits.length > 7) return null;
  const fractionMs = Number(digits) * millisecondsPerHour / 10 ** digits.length;
  const durationMs = Number(whole) * millisecondsPerHour + fractionMs;
  return Number.isInteger(fractionMs) && Number.isSafeInteger(durationMs) && durationMs > 0 ? durationMs : null;
}

function wallDeadline(grant) {
  const durationMs = decimalMilliseconds(String(grant.max_wall_hours));
  if (durationMs !== null) return grant.issued_at_ms + durationMs;
  // Legacy grants may express a whole-millisecond duration as a numeric
  // fraction of an hour whose decimal representation has more than seven places.
  if (grant.pause_file !== "wave-train.pause") return grant.issued_at_ms + grant.max_wall_hours * millisecondsPerHour;
  return NaN;
}

export function parseWaveTrainRequest(args) {
  if (args[0] !== "wave-train") throw new Error("Expected the explicit wave-train subcommand");
  const request = { project: null, max_waves: 3, max_wall_hours: 6, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: true };
  const seen = new Set();
  for (const [index, token] of args.slice(1).entries()) {
    if (typeof token !== "string" || /\s/.test(token)) throw new Error("Invalid Wave-Train argument");
    if (index === 0 && identifier.test(token)) {
      request.project = token;
      continue;
    }
    const [key, value, extra] = token.split("=");
    if (extra !== undefined || !value) throw new Error("Expected a Wave-Train override in key=value form");
    if (seen.has(key)) throw new Error(`Duplicate Wave-Train override: ${key}`);
    seen.add(key);
    switch (key) {
      case "max-waves": {
        const waves = Number(value);
        if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(waves)) throw new Error("Invalid max-waves");
        request.max_waves = waves;
        break;
      }
      case "max-wall-hours": {
        const durationMs = decimalMilliseconds(value);
        const hours = Number(value);
        if (durationMs === null || decimalMilliseconds(String(hours)) !== durationMs) throw new Error("Invalid max-wall-hours");
        request.max_wall_hours = hours;
        break;
      }
      case "auto-promote":
        if (value !== "true" && value !== "false") throw new Error("Invalid auto-promote");
        request.auto_promote_loop_improvements = value === "true";
        break;
      default:
        throw new Error(`Unknown Wave-Train override: ${key}`);
    }
  }
  return request;
}

function nodeInfo(file) {
  try { return lstatSync(file); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

function validatedGrant(grant) {
  if (!grant || grant.schema_version !== 1 || typeof grant.grant_id !== "string" ||
      typeof grant.project !== "string" || !identifier.test(grant.grant_id) || !identifier.test(grant.project) ||
      !Number.isSafeInteger(grant.issued_at_ms) || grant.issued_at_ms < 0 ||
      !Number.isSafeInteger(grant.expires_at_ms) || grant.expires_at_ms <= grant.issued_at_ms ||
      !Number.isSafeInteger(grant.max_waves) || grant.max_waves <= 0 ||
      !Number.isFinite(grant.max_wall_hours) || grant.max_wall_hours <= 0 ||
      typeof grant.pause_file !== "string" ||
      (grant.pause_file !== "wave-train.pause" && !/^pause-[a-z0-9-]{1,100}$/.test(grant.pause_file)) ||
      !Number.isSafeInteger(wallDeadline(grant)) ||
      typeof grant.auto_promote_loop_improvements !== "boolean" ||
      (grant.recovery_public_key !== undefined && !wavePublicKey(grant.recovery_public_key))) throw new Error("Missing or invalid Wave-Train grant");
  return {
    schema_version: grant.schema_version, grant_id: grant.grant_id, project: grant.project,
    issued_at_ms: grant.issued_at_ms, expires_at_ms: grant.expires_at_ms, max_waves: grant.max_waves,
    max_wall_hours: grant.max_wall_hours, pause_file: grant.pause_file,
    auto_promote_loop_improvements: grant.auto_promote_loop_improvements,
    ...(grant.recovery_public_key && {recovery_public_key: grant.recovery_public_key}),
  };
}

function privateDirectory(directory) {
  const stat = path.isAbsolute(directory ?? "") && lstatSync(directory);
  if (!stat || !stat.isDirectory() || realpathSync(directory) !== directory ||
      (typeof process.getuid === "function" && (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))) {
    throw new Error("Expected a canonical private Wave-Train directory");
  }
}

function readRecordBytes(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 4096) throw new Error("Invalid wave claim or settlement file");
  return readFileSync(file);
}

function syncDirectory(directory) {
  // Windows supports atomic file links but cannot open directories for POSIX fsync.
  if (process.platform === "win32") return;
  const dir = openSync(directory, "r");
  try { fsyncSync(dir); }
  finally { closeSync(dir); }
}

function publishOnce(directory, name, value) {
  const temp = path.join(directory, `.${randomUUID()}.tmp`);
  const fd = openSync(temp, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, `${JSON.stringify(value)}\n`);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    linkSync(temp, path.join(directory, name));
  } finally {
    unlinkSync(temp);
  }
}

function verifyTimeAndPause(directory, grant, clock) {
  const now = clock();
  if (!Number.isSafeInteger(now) || now < grant.issued_at_ms ||
      now >= Math.min(grant.expires_at_ms, wallDeadline(grant))) {
    throw new Error("Wave-Train grant is outside its time bounds");
  }
  if (nodeInfo(path.join(directory, grant.pause_file))) throw new Error("Wave-Train paused");
}

function verifySafety(directory, grant, grantSha, handoverSha256, clock, readLive) {
  verifyTimeAndPause(directory, grant, clock);
  const value = readLive();
  if (value?.grant_sha256 !== grantSha || value.revoked !== false || value.phase_authority !== true ||
      value.live_scope_verified !== true || value.handover_sha256 !== handoverSha256 ||
      !adapters.has(value.adapter) || value.adapter_qualified !== true ||
      blockers.some((key) => value[key] !== false)) throw new Error("Wave-Train live authority or safety checks failed");
  verifyTimeAndPause(directory, grant, clock);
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

export function claimWave({ directory, grant, handoverSha256, readLive, settlementKey, clock = Date.now }) {
  privateDirectory(directory);
  const verified = validatedGrant(grant);
  const grantSha = grantDigest(verified);
  if (typeof handoverSha256 !== "string" || !digest.test(handoverSha256)) throw new Error("Invalid handover digest");
  const adapter = verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive);
  const prefix = `${verified.grant_id}-wave-`;
  const { claims, settlements } = waveInventory(directory, verified);
  for (const [wave, file] of claims) {
    const claim = verifiedClaim(file, grantSha, wave);
    const settlementFile = settlements.get(wave);
    if (!settlementFile || !verifiedRecordedSettlement(JSON.parse(readRecordBytes(settlementFile)), claim, verified)) {
      throw new Error("Unresolved wave claim. Reconcile the original dispatch before continuing");
    }
    if (claim.handover_sha256 === handoverSha256) throw new Error("Wave handover already claimed");
  }
  if (claims.size === verified.max_waves) throw new Error("Wave-Train grant exhausted");
  if (verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive) !== adapter) {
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
  publishOnce(directory, `${prefix}${wave}.claim.json`, claim);
  syncDirectory(directory);
  // A pause, expiry or revocation at the claim boundary leaves an unresolved claim.
  if (verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive) !== adapter) {
    throw new Error("Wave-Train adapter changed after claim");
  }
  if (nodeInfo(settlementFile)) throw new Error("New wave settlement slot is already occupied");
  return Object.defineProperty(claim, "settlementKey", { value: claimant });
}

export function settleWave({ directory, grant, wave, settlement, settlementKey, recoverySignature }) {
  privateDirectory(directory);
  const verified = validatedGrant(grant);
  if (!Number.isSafeInteger(wave) || wave < 1 || wave > verified.max_waves) throw new Error("Invalid wave number");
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

function canonicalEntry(file) {
  const absolute = path.resolve(file);
  try { return realpathSync(absolute); }
  catch { return absolute; }
}

if (process.argv[1] && canonicalEntry(process.argv[1]) === canonicalEntry(fileURLToPath(import.meta.url))) {
  try {
    console.log(JSON.stringify(parseWaveTrainRequest(process.argv.slice(2))));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
