import { createHash, randomUUID } from "node:crypto";
import { closeSync, existsSync, fsyncSync, linkSync, lstatSync, openSync, readFileSync, readdirSync,
  realpathSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

const digest = /^[a-f0-9]{64}$/;
const identifier = /^[a-z][a-z0-9-]{0,99}$/;
const adapters = new Set(["herdr", "orca", "antigravity"]);
const blockers = ["goal_drift", "scope_drift", "invariant_drift", "ci_failure", "security_finding"];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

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
      !Number.isSafeInteger(grant.issued_at_ms + grant.max_wall_hours * 3_600_000) ||
      typeof grant.pause_file !== "string" || !/^pause-[a-z0-9-]{1,100}$/.test(grant.pause_file) ||
      typeof grant.auto_promote_loop_improvements !== "boolean") throw new Error("Missing or invalid Wave-Train grant");
  return {
    schema_version: grant.schema_version, grant_id: grant.grant_id, project: grant.project,
    issued_at_ms: grant.issued_at_ms, expires_at_ms: grant.expires_at_ms, max_waves: grant.max_waves,
    max_wall_hours: grant.max_wall_hours, pause_file: grant.pause_file,
    auto_promote_loop_improvements: grant.auto_promote_loop_improvements,
  };
}

function privateDirectory(directory) {
  const stat = path.isAbsolute(directory ?? "") && lstatSync(directory);
  if (!stat || !stat.isDirectory() || realpathSync(directory) !== directory ||
      (typeof process.getuid === "function" && (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))) {
    throw new Error("Expected a canonical private Wave-Train directory");
  }
}

function readRecord(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 4096) throw new Error("Invalid wave claim or settlement file");
  return JSON.parse(readFileSync(file, "utf8"));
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
  const dir = openSync(directory, "r");
  try { fsyncSync(dir); }
  finally { closeSync(dir); }
}

function verifyTimeAndPause(directory, grant, clock) {
  const now = clock();
  if (!Number.isSafeInteger(now) || now < grant.issued_at_ms ||
      now >= Math.min(grant.expires_at_ms, grant.issued_at_ms + grant.max_wall_hours * 3_600_000)) {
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
  const claim = readRecord(file);
  if (claim?.schema_version !== 1 || claim.wave !== wave || claim.grant_sha256 !== grantSha ||
      typeof claim.claim_id !== "string" || !/^[a-f0-9-]{36}$/.test(claim.claim_id) ||
      !adapters.has(claim.adapter) || !digest.test(claim.handover_sha256 ?? "")) throw new Error("Wave claim binding differs");
  return claim;
}

function verifiedSettlement(settlement, claim) {
  return settlement?.claim_id === claim.claim_id && digest.test(settlement.evidence_sha256 ?? "") &&
    ((settlement.outcome === "launched" && settlement.native_session_verified === true &&
      settlement.fresh_session_verified === true) ||
      (settlement.outcome === "never_launched" && settlement.no_pending_launch_verified === true));
}

export function claimWave({ directory, grant, handoverSha256, readLive, clock = Date.now }) {
  privateDirectory(directory);
  const verified = validatedGrant(grant);
  const grantSha = grantDigest(verified);
  if (typeof handoverSha256 !== "string" || !digest.test(handoverSha256)) throw new Error("Invalid handover digest");
  const adapter = verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive);
  const names = readdirSync(directory);
  const prefix = `${verified.grant_id}-wave-`;
  const claims = names.filter((name) => name.startsWith(prefix) && name.endsWith(".claim.json")).length;
  if (claims > verified.max_waves) throw new Error("Wave claim inventory exceeds the grant");
  for (let wave = 1; wave <= claims; wave += 1) {
    const stem = path.join(directory, `${prefix}${wave}`);
    const claim = verifiedClaim(`${stem}.claim.json`, grantSha, wave);
    if (!existsSync(`${stem}.settled.json`) || !verifiedSettlement(readRecord(`${stem}.settled.json`), claim)) {
      throw new Error("Unresolved wave claim. Reconcile the original dispatch before continuing");
    }
    if (claim.handover_sha256 === handoverSha256) throw new Error("Wave handover already claimed");
  }
  if (claims === verified.max_waves) throw new Error("Wave-Train grant exhausted");
  if (verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive) !== adapter) {
    throw new Error("Wave-Train adapter changed during claim");
  }
  const wave = claims + 1;
  const claim = { schema_version: 1, claim_id: randomUUID(), wave, grant_sha256: grantSha,
    handover_sha256: handoverSha256, adapter };
  publishOnce(directory, `${prefix}${wave}.claim.json`, claim);
  // A pause, expiry or revocation at the claim boundary leaves an unresolved claim.
  if (verifySafety(directory, verified, grantSha, handoverSha256, clock, readLive) !== adapter) {
    throw new Error("Wave-Train adapter changed after claim");
  }
  return claim;
}

export function settleWave({ directory, grant, wave, settlement }) {
  privateDirectory(directory);
  const verified = validatedGrant(grant);
  if (!Number.isSafeInteger(wave) || wave < 1 || wave > verified.max_waves) throw new Error("Invalid wave number");
  const stem = `${verified.grant_id}-wave-${wave}`;
  const claim = verifiedClaim(path.join(directory, `${stem}.claim.json`), grantDigest(verified), wave);
  if (!verifiedSettlement(settlement, claim)) throw new Error("Wave settlement lacks verified launch evidence");
  const { claim_id, outcome, evidence_sha256, native_session_verified, fresh_session_verified,
    no_pending_launch_verified } = settlement;
  const record = { claim_id, outcome, evidence_sha256,
    native_session_verified, fresh_session_verified, no_pending_launch_verified };
  const name = `${stem}.settled.json`;
  try {
    publishOnce(directory, name, record);
  } catch (error) {
    if (error.code !== "EEXIST" ||
        JSON.stringify(readRecord(path.join(directory, name))) !== JSON.stringify(record)) throw error;
  }
}

export function promotionDisposition(grant, candidate) {
  const { auto_promote_loop_improvements: auto } = validatedGrant(grant);
  if (candidate?.status !== "brief" || candidate.gate !== "full-delivery") return "human-required";
  return auto ? "eligible-for-gated-promotion" : "later";
}
