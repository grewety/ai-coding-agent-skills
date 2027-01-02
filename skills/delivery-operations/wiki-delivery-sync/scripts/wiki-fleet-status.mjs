import { createHash, createPublicKey, verify } from "node:crypto";
import fs from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { assertUnlinkedPath, parseFrontmatter, lanes, nativePathKey, slugPattern, validCalendarDate } from "./lib.mjs";
import { parseRecordJson, readBytes, sameNode } from "./record-io.mjs";
import { credentialPrefix, fleetObservations, localSections, parseProjects, selfRecords } from "./local-config.mjs";
import { fleetRecordsBinding, recordIdentifier, validRecordsRoot } from "./wiki-runtime.mjs";
import { subcommandHelp } from "./wiki-help.mjs";

const join = path.join;
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });
const exists = file => Boolean(stat(file));

function directoryAt(dir) {
  assertUnlinkedPath(dir);
  requireValid(stat(dir)?.isDirectory(), "Expected a directory");
  return dir;
}

function list(dir) {
  return fs.readdirSync(directoryAt(dir), { withFileTypes: true });
}

const decode = bytes => new TextDecoder("utf-8", { fatal: true }).decode(bytes);
const json = (file, limit = 65536) => parseRecordJson(readBytes(file, limit));

// Portable mirrors of Supervisor validation. Keep signatures, canonical field
// order and receipt bytes aligned without invoking recovery or private writers.
const millisecondsPerHour = 3_600_000;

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

const digest = /^[a-f0-9]{64}$/;
const identifier = /^[a-z][a-z0-9-]{0,99}$/;
const adapters = new Set(["herdr", "orca", "antigravity"]);
const waveProjectKey = identifier;
const hash = (value) => createHash("sha256").update(value).digest("hex");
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

const missingDecisionPin = "decision-records-root-required: pin grant.decisionRecordsRoot";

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
  if (grant.requirePinnedDecisionRoot && grant.decisionRecordsRoot === undefined) {
    throw new Error(missingDecisionPin);
  }
  return {
    schema_version: grant.schema_version, grant_id: grant.grant_id, project: grant.project,
    issued_at_ms: grant.issued_at_ms, expires_at_ms: grant.expires_at_ms, max_waves: grant.max_waves,
    max_wall_hours: grant.max_wall_hours, pause_file: grant.pause_file,
    auto_promote_loop_improvements: grant.auto_promote_loop_improvements,
    ...(grant.store_id !== undefined && { store_id: grant.store_id }),
    ...(grant.recovery_public_key && {recovery_public_key: grant.recovery_public_key}),
    ...(grant.decisionRecordsRoot !== undefined && { decisionRecordsRoot: path.normalize(grant.decisionRecordsRoot) }),
    ...(grant.requirePinnedDecisionRoot !== undefined && { requirePinnedDecisionRoot: grant.requirePinnedDecisionRoot }),
  };
}

function verifiedClaim(file, grantSha, wave, read) {
  const claim = parseRecordJson(read(file, 65536));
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

function waveSettlementBytes(claim, settlement) {
  const { schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key } = claim;
  return Buffer.from(JSON.stringify([settlement.recap_sha256 ? "wave-settlement-v3" : "wave-settlement-v2",
    {schema_version, claim_id, wave, grant_sha256, handover_sha256, adapter, settlement_public_key},
    settlementFields(settlement)]));
}

function verifiesSignature(key, claim, settlement, signature) {
  return Boolean(key && typeof signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    verify(null, waveSettlementBytes(claim, settlement), key, Buffer.from(signature, "base64")));
}

function verifiedRecordedSettlement(record, claim, grant) {
  if (!verifiedSettlement(record, claim)) return false;
  if (claim.schema_version === 1 && record.authority === undefined) return false;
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
  for (const name of fs.readdirSync(directory)) {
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

const wavePath = (directory, grant, wave) => path.join(directory, grant.grant_id + "-wave-" + wave);
const text = value => typeof value === "string" && value.trim().length >= 12 &&
  !/^(?:todo|tbd|placeholder|n\/a|unknown|pending)\b/i.test(value.trim());
const isDigest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
function requireProof(ok) {
  if (!ok) throw new Error("Missing or invalid wave recap evidence");
}

function fields(value, names) {
  const keys = names.split(" ");
  requireProof(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length && keys.every(name => Object.hasOwn(value, name)));
}

function roiProof(roi, evidence, shipped) {
  if (roi?.status === "not-applicable") {
    fields(roi, "status rationale evidence_sha256");
    requireProof(text(roi.rationale) && roi.evidence_sha256 === evidence);
    return;
  }
  fields(roi, "status metric unit baseline target observed conditions direction gates_passed evidence_sha256");
  requireProof(shipped && [roi.metric, roi.unit].every(x => typeof x === "string" && x.trim()) &&
    [roi.baseline, roi.target, roi.observed].every(Number.isFinite) && text(roi.conditions) &&
    ["lower", "higher"].includes(roi.direction) && typeof roi.gates_passed === "boolean" && isDigest(roi.evidence_sha256));
  const met = roi.direction === "lower" ? roi.observed <= roi.target : roi.observed >= roi.target;
  requireProof(roi.status === (met && roi.gates_passed ? "keep" : "revert"));
}

function validateRecap(value, grant, claim, settlement) {
  fields(value, "schema_version grant_sha256 wave claim_id handover_sha256 outcome evidence_sha256 " +
    "shipment_count shipped_ids shipment_receipts answers friction_miner pitfalls next governance drift roi " +
    "framework_relay_status relay_evidence");
  requireProof(value.schema_version === 1 && value.grant_sha256 === claim.grant_sha256 &&
    value.wave === claim.wave && value.claim_id === claim.claim_id && value.handover_sha256 === claim.handover_sha256 &&
    value.outcome === settlement.outcome && value.evidence_sha256 === settlement.evidence_sha256);
  const answers = value.answers;
  fields(answers, "1 2 3 4 5 6 7");
  requireProof(Object.values(answers).every(text) && new Set(Object.values(answers).map(x => x.trim())).size === 7);
  fields(value.pitfalls, "active_count changes");
  requireProof(Number.isInteger(value.pitfalls.active_count) && value.pitfalls.active_count >= 0 &&
    value.pitfalls.active_count <= 15 && text(value.pitfalls.changes) && text(value.next) && text(value.friction_miner));
  fields(value.governance, "hard auto_promote disposition");
  const policy = value.governance;
  requireProof(typeof policy.hard === "boolean" && typeof policy.auto_promote === "boolean" &&
    (!policy.auto_promote || (!policy.hard && grant.auto_promote_loop_improvements)) && text(policy.disposition));
  requireProof(["relayed", "none", "held"].includes(value.framework_relay_status) &&
    (value.framework_relay_status === "relayed" ? isDigest(value.relay_evidence) : text(value.relay_evidence)));
  const count = value.shipment_count;
  requireProof(Array.isArray(value.shipped_ids) && Array.isArray(value.shipment_receipts) &&
    count === value.shipped_ids.length && count === value.shipment_receipts.length &&
    value.shipment_receipts.every(isDigest) && new Set(value.shipped_ids).size === count &&
    value.shipped_ids.every(id => typeof id === "string" && /^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(id)));
  fields(value.drift, "status rationale evidence_sha256");
  requireProof(text(value.drift.rationale) && isDigest(value.drift.evidence_sha256));
  if (count) requireProof(settlement.outcome === "launched" && value.drift.status === "complete");
  else requireProof(value.drift.status === "no-scope" && value.drift.evidence_sha256 === value.evidence_sha256);
  roiProof(value.roi, value.evidence_sha256, count);
}

const ledger = "wave-train-extensions.json";
const prefix = "wave-train-extension-receipt-";
const limit = 4 * 1024 * 1024;

const bytes = value => Buffer.from(JSON.stringify(value) + "\n");
const encode = entries => bytes({ schema_version: 1, entries });
const positive = value => Number.isSafeInteger(value) && value > 0;
function day(time) {
  requireValid(Number.isSafeInteger(time) && time >= 0 && time <= 8.64e15, "Invalid extension timestamp");
  return new Date(time).toISOString().split("T")[0];
}
const fullId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;

function requireValid(value, message = "Invalid extension history") {
  if (!value) throw new Error(message);
}

function validateCredit(entry) {
  const id = entry.change_id;
  requireValid(typeof entry.authority === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(entry.authority) &&
    typeof id === "string" && fullId.test(id) &&
    typeof entry.friction_key === "string" && /^[a-z][a-z0-9-]{0,119}$/.test(entry.friction_key) &&
    id.slice(0, -27) === "feedback-" + entry.friction_key && entry.waves === 3 && entry.hours === 3 &&
    [entry.daily_waves, entry.daily_hours].every(value => positive(value) && value <= 12),
  "Invalid feedback credit");
}

function account(entries, grant, digest) {
  const ids = new Map();
  const totals = new Map();
  const credited = new Set();
  let deadline = wallDeadline(grant);
  let waves = grant.max_waves;
  let previous = 0;
  for (const entry of entries) {
    const { change_id: id, at, daily_waves, daily_hours, hours, project, grant_id, grant_sha256, authority } = entry;
    requireValid(typeof id === "string" && id.length <= 200 && fullId.test(id) && !ids.has(id) &&
      Number.isSafeInteger(at) && at >= previous && [daily_waves, daily_hours, entry.waves, hours].every(positive) &&
      typeof project === "string" && typeof grant_id === "string" && /^[a-f0-9]{64}$/.test(grant_sha256) &&
      typeof authority === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(authority));
    if (entry.friction_key !== undefined) {
      validateCredit(entry);
      requireValid(!credited.has(entry.friction_key), "Invalid feedback credit");
      credited.add(entry.friction_key);
    }
    previous = at;
    ids.set(id, entry);
    const date = day(at);
    const total = totals.get(date) ?? { daily_waves, daily_hours, waves: 0, hours: 0 };
    total.waves += entry.waves;
    total.hours += hours;
    requireValid(daily_waves === total.daily_waves && daily_hours === total.daily_hours &&
      Number.isSafeInteger(total.waves) && Number.isSafeInteger(total.hours) &&
      total.waves <= daily_waves && total.hours <= daily_hours, "Daily extension cap exceeded or changed");
    totals.set(date, total);
    if (grant_id !== grant.grant_id) continue;
    requireValid(project === grant.project && grant_sha256 === digest, "Extension grant mismatch");
    requireValid(at >= grant.issued_at_ms && at < deadline, "Extension outside grant time bounds");
    deadline += hours * 3600000;
    waves += entry.waves;
    requireValid(Number.isSafeInteger(waves) && Number.isSafeInteger(deadline) && deadline <= grant.expires_at_ms,
      "Extension exceeds absolute expiry or safe bounds");
  }
  return { ids, deadline, max_waves: waves, previous };
}

function history(directory, read) {
  const raw = read(path.join(directory, ledger), limit, { missing: true });
  const names = new Set(fs.readdirSync(directory).filter(name => name.startsWith(prefix)));
  if (!raw && !names.size) return [];
  requireValid(raw, "Missing extension ledger");
  const { entries } = JSON.parse(raw.toString("utf8"));
  requireValid(Array.isArray(entries) && entries.length && raw.equals(encode(entries)) &&
    names.size === entries.length, "Extension ledger rollback or invalid count");

  // Hash each canonical prefix without serializing the entire history for every receipt.
  const running = createHash("sha256").update('{"schema_version":1,"entries":[');
  const directoryHash = hash(directory);
  entries.forEach((entry, index) => {
    const count = index + 1;
    const name = prefix + count + ".json";
    requireValid(names.has(name), "Missing extension receipt");
    if (index) running.update(",");
    running.update(JSON.stringify(entry));
    const sha256 = running.copy().update("]}\n").digest("hex");
    const actual = read(path.join(directory, name), 1024);
    requireValid(actual.equals(bytes({ directory_sha256: directoryHash, count, sha256 })), "Extension receipt mismatch");
  });
  return entries;
}

function verifyClaims(root, grant, grantSha, maximum, read) {
  const { claims, settlements } = waveInventory(root, { ...grant, max_waves: maximum });
  const handovers = new Set();
  const ids = new Set();
  let open = false;
  for (const [wave, file] of claims) {
    const claim = verifiedClaim(file, grantSha, wave, read);
    requireValid(!handovers.has(claim.handover_sha256) && !ids.has(claim.claim_id), "Duplicate wave claim");
    handovers.add(claim.handover_sha256);
    ids.add(claim.claim_id);
    if (!settlements.has(wave)) {
      requireValid(wave === claims.size, "Unsettled earlier wave");
      open = true;
      continue;
    }
    const record = parseRecordJson(read(settlements.get(wave), 65536));
    requireValid(verifiedRecordedSettlement(record, claim, grant), "Invalid settlement");
    const recap = read(join(wavePath(root, grant, wave), "recap.json"), 65536);
    requireProof(hash(recap) === record.recap_sha256);
    validateRecap(parseRecordJson(recap), grant, claim, record);
  }
  return { wave: claims.size, open };
}

function observeBounds(root, raw, project, now, read) {
  const grant = validatedGrant(raw);
  requireValid(grant.project === project && Object.keys(raw).every(key => Object.hasOwn(grant, key)),
    "Grant project mismatch or unknown controls");
  requireValid(now >= grant.issued_at_ms, "Grant not yet issued");
  const grantSha = hash(JSON.stringify(grant));
  const guard = join(root, ledger + ".update");
  requireValid(!exists(guard), "Extension writer busy");
  const entries = history(root, read);
  const { deadline, max_waves, previous } = account(entries, grant, grantSha);
  requireValid(previous <= now, "Extension in the future");
  const { wave, open } = verifyClaims(root, grant, grantSha, max_waves, read);
  requireValid(!exists(guard), "Extension writer busy");
  return { open, wave, max_waves, waves_remaining: max_waves - wave,
    deadline_ms: Math.min(deadline, grant.expires_at_ms) };
}

function stableBounds(root, raw, project, now, read = readBytes) {
  const first = observeBounds(root, raw, project, now, read);
  const second = parseRecordJson(read(join(root, "grant.json"), 65536));
  requireValid(JSON.stringify(raw) === JSON.stringify(second) &&
    JSON.stringify(first) === JSON.stringify(observeBounds(root, second, project, now, read)), "Train evidence changed");
  return first;
}

export function rotationBounds(root, project, wikiRoot, midWave, now = Date.now()) {
  root = path.resolve(root);
  const file = join(root, "grant.json");
  if (!exists(file)) return null;
  directoryAt(root);
  if (project === "all") {
    const names = projectDirectories(wikiRoot).filter(name => name !== "wiki");
    requireValid(names.length === 1, "Grant requires a single --project");
    project = names[0];
  }
  const grant = json(file);
  const bounds = stableBounds(root, grant, project, now);
  requireValid(!midWave || bounds.open, "Mid-wave rotation requires an open claim");
  return {
    grantDigest: hash(JSON.stringify(grant)),
    wave: bounds.wave,
    deadline: new Date(bounds.deadline_ms).toISOString(),
    wavesRemaining: midWave ? Math.max(1, bounds.waves_remaining) : bounds.waves_remaining,
    pauseFile: join(root, grant.pause_file),
  };
}

function lockState(root) {
  const lock = join(root, "runner.lock");
  const owner = probe(lock, true, true, present => !present ? undefined :
    parseRecordJson(recordBytes(join(lock, "owner.json"), 65536)));
  if (owner === undefined) return null;
  const { pid, machine } = owner;
  requireValid(machine === hash(hostname()) && positive(pid) && pid <= 2147483647, "Unverified lock owner");
  try {
    process.kill(pid, 0);
    return "running";
  } catch (error) {
    if (error.code === "EPERM") return "running";
    if (error.code === "ESRCH") return "crashed";
    throw error;
  }
}

const handoverReason = "handover-without-grant";

function handoverWithoutGrant(root) {
  for (const entry of list(root)) {
    const name = entry.name;
    if (slotName.test(name) || name === ledger || name === ledger + ".update" || name.startsWith(prefix)) {
      probe(join(root, name), entry.isDirectory(), true, Boolean);
      throw new Error("Runner evidence without grant");
    }
    if (name === "waves" || name === "inbox" || entry.isFile() || !/^[a-z0-9][a-z0-9-]{0,199}$/.test(name)) continue;
    const dir = join(root, name);
    probe(dir, true, true, present => {
      requireValid(present && !probe(join(dir, "runner-slot.json"), false, true, Boolean), "Runner slot without grant");
    });
  }
  const waves = join(root, "waves");
  return probe(waves, true, true, present => {
    if (!present) return false;
    let found = false;
    for (const entry of list(waves)) {
      if (entry.name.endsWith(".json")) {
        probe(join(waves, entry.name), false, true, Boolean);
        throw new Error("Wave checkpoint without grant");
      }
      if (!entry.name.startsWith("wave-") || entry.isFile()) continue;
      const dir = join(waves, entry.name);
      probe(dir, true, true, info => {
        requireValid(info && !probe(join(dir, "state.json"), false, true, Boolean), "Wave state without grant");
        if (probe(join(dir, "handover.md"), false, true, Boolean)) found = true;
        for (const name of ["rotation-prompt.md", "rotation.json"]) probe(join(dir, name), false, true, Boolean);
      });
    }
    requireValid(!found || !probe(join(root, "runner.lock"), true, true, Boolean), "Conflicting runner lock");
    return found;
  });
}

function trainStatus(root, project, now, observe) {
  const grant = observe("grant", () => {
    const bytes = recordBytes(join(root, "grant.json"), 65536, { missing: true });
    if (bytes === null) return undefined;
    const raw = parseRecordJson(bytes);
    requireValid(validatedGrant(raw).project === project, "Grant project mismatch");
    return raw;
  });
  const pause = name => probe(join(root, name), false, true, Boolean);
  const paused = observe("paused", () => pause("wave-train.pause") ||
    (grant === null ? null : Boolean(grant && pause(grant.pause_file))));
  const unknown = { wave: null, max_waves: null, waves_remaining: null, deadline_ms: null };
  let handover = false;
  const bounds = observe("train", () => {
    if (grant) return stableBounds(root, grant, project, now, recordBytes);
    requireValid(grant !== null, "Invalid grant");
    handover = handoverWithoutGrant(root);
    requireValid(!handover, handoverReason);
    return unknown;
  });
  const { open, ...fields } = bounds ?? unknown;
  const lock = bounds && observe("runner.lock", () => lockState(root) ?? "absent");
  let state, reason;
  if (!bounds) [state, reason] = ["unverified", handover ? handoverReason : "invalid-evidence"];
  else if (!lock) [state, reason] = ["unverified", "unknown-owner"];
  else if (lock !== "absent") [state, reason] = [lock, "runner.lock"];
  else if (!grant) [state, reason] = ["idle", "no-grant"];
  else if (open) [state, reason] = ["held", "open-claim"];
  else if (now >= fields.deadline_ms) [state, reason] = ["ended", "expired"];
  else if (!fields.waves_remaining) [state, reason] = ["ended", "exhausted"];
  else [state, reason] = ["ready", "unspent-grant"];
  return { state, reason, paused, ...fields };
}

// Portfolio ledger units are millionths of a dollar. Missing ledgers have no defaults.
const dayMs = 86_400_000;
const usdScale = 1_000_000;
const windows = { daily: dayMs, weekly: 7 * dayMs };
const budgetDefaults = { daily_usd: null, weekly_usd: null, daily_runs: null, weekly_runs: null, warn_pct: 80, pause_pct: 100 };
const unsigned = (value) => Number.isSafeInteger(value) && value >= 0;
const eventId = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(value);
const object = (value) => value && typeof value === "object" && !Array.isArray(value);
const keys = (value, names) => object(value) && Object.keys(value).length === names.length &&
  names.every((name) => Object.hasOwn(value, name));

function portfolioClock(value = new Date().toISOString()) {
  requireValid(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    validCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value)), "Expected an ISO-8601 --now timestamp");
  return Date.parse(value);
}

function validateBudget(limits, entries) {
  const validLimits = keys(limits, Object.keys(budgetDefaults)) &&
    Object.keys(budgetDefaults).filter((key) => key.endsWith("_usd") || key.endsWith("_runs"))
      .every((key) => limits[key] === null || positive(limits[key])) &&
    positive(limits.warn_pct) && positive(limits.pause_pct) && limits.warn_pct <= limits.pause_pct && limits.pause_pct <= 100;
  requireValid(validLimits, "Invalid budget limits");
  requireValid(entries.every((entry) => keys(entry, ["at", "id", "usd", "runs", "dispatch"]) &&
    eventId(entry.id) && unsigned(entry.usd) && unsigned(entry.runs) && typeof entry.dispatch === "boolean" &&
    (entry.dispatch || entry.runs || entry.usd)), "Invalid run or dispatch entry");
}

function validateLedger(record, project, latestAllowed) {
  requireValid(keys(record, ["schema_version", "project", "limits", "entries"]) &&
    record.schema_version === 1 && record.project === project && Array.isArray(record.entries),
  "Invalid portfolio ledger schema or identity");
  const ids = new Set();
  let last = -Infinity;
  for (const entry of record.entries) {
    requireValid(object(entry) && unsigned(entry.at) && entry.at <= 8.64e15 && entry.at >= last, "Invalid ledger event sequence");
    requireValid(entry.at <= latestAllowed, "Future event");
    last = entry.at;
    if (Object.hasOwn(entry, "id")) {
      requireValid(!ids.has(entry.id), "Duplicate ledger event");
      ids.add(entry.id);
    }
  }
  validateBudget(record.limits, record.entries);
  return record;
}

function budgetStatus(record, now, through = now) {
  const { limits } = record;
  const usage = {};
  const signals = [];
  let lastDispatch = null;
  const entries = record.entries.filter(({ at }) => at <= through);
  for (const { at, dispatch } of entries) if (dispatch) lastDispatch = at;
  for (const [window, duration] of Object.entries(windows)) {
    const active = entries.filter(({ at }) => at > now - duration);
    const used = { usd: 0, runs: 0 };
    for (const entry of active) {
      used.usd += entry.usd;
      used.runs += entry.runs;
    }
    requireValid(Object.values(used).every(unsigned), "Budget usage exceeds the supported range");
    usage[window] = { usd: used.usd / usdScale, runs: used.runs };
    for (const [metric, amount] of Object.entries(used)) {
      const cap = limits[`${window}_${metric}`];
      if (cap === null) continue;
      const scaled = BigInt(amount) * 100n;
      const level = scaled >= BigInt(cap) * BigInt(limits.pause_pct) ? "paused" :
        scaled >= BigInt(cap) * BigInt(limits.warn_pct) ? "warning" : null;
      if (level) signals.push({ window, metric, level, used: usage[window][metric],
        cap: metric === "usd" ? cap / usdScale : cap, percentage: amount / cap * 100 });
    }
  }
  return { project: record.project, limits: { ...limits,
    daily_usd: limits.daily_usd === null ? null : limits.daily_usd / usdScale,
    weekly_usd: limits.weekly_usd === null ? null : limits.weekly_usd / usdScale,
  }, usage, signals, paused: signals.some(({ level }) => level === "paused"),
  last_dispatch: lastDispatch === null ? null : new Date(lastDispatch).toISOString() };
}

function budgetAt(root, project, now) {
  const raw = recordBytes(join(root, `portfolio-${project}-budget.json`), 1024 * 1024, { missing: true });
  if (raw === null) return null;
  const ledger = parseRecordJson(raw);
  const { usage, limits, signals, paused } = budgetStatus(validateLedger(ledger, project, now + 60000), now);
  return { paused, signals,
    daily_usd: { used: usage.daily.usd, cap: limits.daily_usd },
    weekly_usd: { used: usage.weekly.usd, cap: limits.weekly_usd } };
}

function matchesRealPath(file) {
  const actual = nativePathKey(fs.realpathSync.native(file));
  const expected = nativePathKey(file);
  return process.platform === "win32" ? actual.toLowerCase() === expected.toLowerCase() : actual === expected;
}

// A missing leaf is conclusive only under the same accessible parent.
// Never convert a failure during a nested operation into optional absence.
export function identity(file, directory, privateEntry, optional = false) {
  const info = fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
  if (!info && optional) return null;
  requireValid(info && !info.isSymbolicLink() && (directory ? info.isDirectory() :
    info.isFile() && info.nlink === 1n) &&
    matchesRealPath(file) &&
    sameNode(info, fs.statSync(file, { bigint: true })), "Unsafe evidence path");
  if (process.platform !== "win32") {
    requireValid((info.mode & 0o444n) !== 0n && (!directory || (info.mode & 0o111n) !== 0n),
      "Unreadable evidence");
    if (privateEntry && (info.uid !== BigInt(process.geteuid()) || (info.mode & 0o077n) !== 0n)) {
      throw Object.assign(new Error("Unsafe record permissions"), { unsafeRecord: file });
    }
  }
  fs.accessSync(file, fs.constants.R_OK | (directory ? fs.constants.X_OK : 0));
  return info;
}

export function checkedDirectory(dir, privateEntry = false) {
  assertUnlinkedPath(dir, path, component => {
    const info = fs.lstatSync(component, { bigint: true });
    requireValid(info.isDirectory() && sameNode(info, fs.statSync(component, { bigint: true })) &&
      matchesRealPath(component), "Redirected directory");
    return info;
  });
  return identity(dir, true, privateEntry);
}

function probe(file, directory, privateEntry, operation) {
  const parent = path.dirname(file);
  const before = checkedDirectory(parent, privateEntry);
  const initial = identity(file, directory, privateEntry, true);
  const result = operation(initial);
  const after = identity(file, directory, privateEntry, true);
  requireValid((initial ? sameNode(initial, after) : !after) &&
    sameNode(before, checkedDirectory(parent, privateEntry)), "Evidence changed");
  return result;
}

function recordBytes(file, limit, options) {
  return probe(file, false, true, initial => {
    const bytes = readBytes(file, limit, options);
    requireValid(Boolean(initial) === (bytes !== null), "Record changed");
    return bytes;
  });
}

function busTarget(vault, projects) {
  const id = hash(nativePathKey(vault));
  const fallback = join(path.dirname(vault), ".vault-state-" + id);
  const state = process.env.VAULT_STATE ?? fallback;
  const relative = path.relative(vault, state);
  const host = { host: hostname(), platform: process.platform };
  requireValid(path.resolve(state) === state && (relative.startsWith(".." + path.sep) || path.isAbsolute(relative)),
    "Invalid state path");
  return probe(fallback, true, false, locator => {
    if (!locator) {
      requireValid(state === fallback || !probe(state, true, false, Boolean), "Unbound vault state");
      return null;
    }
    requireValid(readBytes(join(fallback, "state.json"), 8192).equals(Buffer.from(JSON.stringify({ state, ...host }))) &&
      readBytes(join(state, "vault.json"), 1024).equals(Buffer.from(JSON.stringify({ id, ...host }))),
    "Conflicting vault state");
    const bus = join(state, "bus");
    return probe(bus, true, false, present => {
      if (!present) return null;
      const target = join(bus, "target.json");
      return probe(target, false, false, found => {
        if (!found) return null;
        const { project } = json(target);
        requireValid(projects.includes(project) && slugPattern.test(project), "Unknown bus target");
        return { project, inbox: join(bus, "inbox") };
      });
    });
  });
}

function eligibleFiles(dir, pattern, { optional = false, privateEntry = false } = {}) {
  return probe(dir, true, privateEntry, present => {
    if (!present && optional) return [];
    requireValid(present, "Missing intake directory");
    const files = [];
    for (const entry of list(dir)) {
      if (!pattern.test(entry.name)) continue;
      requireValid(!entry.isSymbolicLink(), "Linked entry");
      if (entry.isDirectory()) continue;
      requireValid(entry.isFile(), "Invalid entry");
      if (privateEntry) probe(join(dir, entry.name), false, true, info => requireValid(info, "Missing note"));
      files.push(entry.name);
    }
    return files;
  });
}

function inboxAt(bus, project, observe) {
  const counts = { incoming: null, pending: null, held: null };
  if (bus?.project !== project) {
    if (bus) observe("bus", () => { throw new Error("Other bus target"); });
    return counts;
  }
  counts.incoming = observe("incoming", () => eligibleFiles(join(bus.inbox, "incoming"), /\.json$/).length);
  const staged = observe("pending", () => eligibleFiles(join(bus.inbox, "pending"), /\.json$/)
    .map(name => {
      requireValid(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}-.+\.json$/i.test(name), "Invalid staged name");
      return name.slice(37);
    }));
  const receipts = observe("held", () => new Set(eligibleFiles(join(bus.inbox, "held"), /\.receipt$/)));
  if (staged && receipts) {
    counts.held = staged.filter(name => receipts.has(name + ".receipt")).length;
    counts.pending = staged.length - counts.held;
  }
  return counts;
}

function projectDirectories(vault) {
  return list(join(vault, "projects")).filter(entry => entry.isDirectory() && !entry.name.startsWith(".")).map(entry => entry.name).sort();
}

function recordsDirectory(binding, counts) {
  requireValid(validRecordsRoot(binding.root), binding.reason ?? "Unavailable records root");
  const root = path.resolve(binding.root);
  if (binding.provenance === "default" && counts.now === 0 && Object.values(counts).every(Number.isInteger)) {
    const parent = path.dirname(root);
    const before = checkedDirectory(parent);
    if (!identity(root, true, true, true)) {
      requireValid(!identity(root, true, true, true) && sameNode(before, checkedDirectory(parent)), "Evidence changed");
      throw Object.assign(new Error("ENOENT"), { uninitialized: true });
    }
  }
  return { root, initial: checkedDirectory(root, true) };
}

function observer(diagnostics, vault, project = null, binding) {
  return (field, operation) => {
    try { return operation(); }
    catch (error) {
      // Do not echo record contents or private binding paths in diagnostics.
      const reason = error.code ?? (error instanceof SyntaxError ? "invalid-json" :
        error.constructor === Error ? error.message : "invalid-evidence");
      const diagnostic = { vault, project, field, reason };
      if (field === "records_root") {
        diagnostic.provenance = error.uninitialized ? "default-uninitialized" : binding.provenance;
        diagnostic.severity = error.uninitialized ? "advisory" : "error";
      }
      if (field === "train" || field === "grant") {
        diagnostic.severity = reason === handoverReason ? "advisory" : "error";
      }
      if (error.unsafeRecord) {
        diagnostic.severity = "error";
        diagnostic.record = recordIdentifier(binding.root, error.unsafeRecord, credentialPrefix);
        diagnostic.remediation = "Check ownership and restore 0700 directories and 0600 files.";
      }
      diagnostics.push(diagnostic);
      return null;
    }
  };
}

function snapshot(vault, alias, now, diagnostics, observations) {
  const read = observer(diagnostics, vault);
  const names = projectDirectories(vault);
  const bus = read("bus", () => busTarget(vault, names));
  let settings = {};
  const bindings = read("bindings", () => {
    const meta = join(vault, "_meta");
    if (!exists(meta)) return [];
    checkedDirectory(meta);
    const bytes = readBytes(join(meta, "local.md"), 1024 * 1024, { missing: true });
    if (!bytes) return [];
    const sections = localSections(decode(bytes));
    settings = sections.settings;
    if (Object.keys(settings).length) identity(join(meta, "local.md"), false, true);
    return parseProjects(sections.projects);
  });
  const projects = [];
  for (const project of names) {
    if (!slugPattern.test(project)) {
      diagnostics.push({ vault, project, field: "project", reason: "invalid-name" });
      continue;
    }
    let binding;
    if (project === "wiki") {
      try {
        const file = join(vault, "projects/wiki/PROJECT.md");
        const profile = probe(file, false, false, () => parseFrontmatter(decode(readBytes(file, 1024 * 1024))).data);
        binding = selfRecords(vault, profile, bindings, settings);
      } catch (error) {
        binding = { provenance: "unknown", reason: "Unavailable wiki records binding", canonicalRoot: error.canonicalRoot };
      }
    } else binding = fleetRecordsBinding(bindings, project);
    const observe = observer(diagnostics, vault, project, binding);
    const briefs = join(vault, "projects", project, "briefs");
    const counts = Object.fromEntries(lanes.map(lane => [lane, observe(lane, () =>
      eligibleFiles(join(briefs, lane), /\.md$/, { optional: true }).length)]));
    const inbox = inboxAt(bus, project, observe);
    inbox.pending_notes = null;
    const row = { project, lanes: counts, inbox, train: null, budget: null };
    projects.push(row);
    const collect = () => observe("records_root", () => {
      const { root, initial } = recordsDirectory(binding, counts);
      const pending_notes = observe("pending_notes", () =>
        eligibleFiles(join(root, "inbox"), /\.(json|md)$/, { optional: true, privateEntry: true }).length);
      const train = trainStatus(root, project, now, observe);
      const budget = observe("budget", () => budgetAt(root, project, now));
      requireValid(sameNode(initial, checkedDirectory(root, true)), "Records root changed");
      Object.assign(row, { train, budget });
      inbox.pending_notes = pending_notes;
    });
    if (project === "wiki") observations.add(binding, alias, observe, collect);
    else collect();
  }
  return { vault, alias, projects };
}

const pruned = new Set([".git", "node_modules", ".worktrees", ".cache", "cache", "caches", "__pycache__", ".npm"]);

// Match only * and ? as wildcards. Compare all other characters literally
// and retry only the last star, avoiding exponential regex backtracking.
function basenameMatcher(filter) {
  const fold = value => process.platform === "win32" ? value.toLowerCase() : value;
  const pattern = Array.from(fold(filter));
  return basename => {
    const name = Array.from(fold(basename));
    let i = 0, j = 0, star = -1, retry = 0;
    while (i < name.length) {
      if (pattern[j] === "*") {
        star = j++;
        retry = i;
      } else if (pattern[j] === "?" || pattern[j] === name[i]) {
        i++;
        j++;
      } else if (star >= 0) {
        j = star + 1;
        i = ++retry;
      } else return false;
    }
    while (pattern[j] === "*") j++;
    return j === pattern.length;
  };
}

export function fleetStatus(args) {
  const many = { type: "string", multiple: true };
  const { values } = parseArgs({ args, options: {
    root: many, vault: many, filter: { type: "string", default: "*-delivery-wiki" },
    "max-depth": { type: "string", default: "3" }, now: { type: "string" }, json: { type: "boolean" },
  } });
  const depth = Number(values["max-depth"]);
  requireValid(/^\d+$/.test(values["max-depth"]) && depth <= 64, "Expected --max-depth from 0 to 64");
  requireValid(values.filter && values.filter.length <= 256 && !/[\\/]/.test(values.filter), "Expected a basename filter");
  const matches = basenameMatcher(values.filter);
  const observed_at_ms = portfolioClock(values.now);
  const diagnostics = [];
  const wikis = [];
  const observations = fleetObservations();
  const seen = new Set();
  const roots = values.root ?? (values.vault ? [] : [process.cwd()]);
  function visit(alias) {
    observer(diagnostics, alias)("vault", () => {
      const vault = fs.realpathSync.native(alias);
      const key = process.platform === "win32" ? vault.toLowerCase() : vault;
      if (seen.has(key)) return;
      seen.add(key);
      directoryAt(join(vault, "projects"));
      directoryAt(join(vault, "scripts"));
      requireValid(stat(join(vault, "scripts", "wiki.mjs"))?.isFile(), "Unsupported vault");
      wikis.push(snapshot(vault, alias, observed_at_ms, diagnostics, observations));
    });
  }
  function walk(dir, remaining) {
    const read = observer(diagnostics, dir);
    if (matches(path.basename(dir))) return visit(dir);
    if (!remaining) {
      read("root", () => directoryAt(dir));
      return;
    }
    const entries = read("root", () => list(dir));
    if (!entries) return;
    for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : 1)) {
      if (pruned.has(entry.name.toLowerCase()) || entry.name.startsWith(".vault-state-")) continue;
      const child = join(dir, entry.name);
      if (entry.isDirectory()) walk(child, remaining - 1);
      else if (entry.isSymbolicLink() && matches(entry.name)) visit(child);
    }
  }
  for (const vault of values.vault ?? []) visit(path.resolve(vault));
  for (const root of roots) walk(path.resolve(root), depth);
  observations.finish(diagnostics);
  return { schema_version: 1, observed_at_ms, wikis, diagnostics };
}

export function runFleet(args) {
  try {
    if (args.includes("--help") || args.includes("-h")) return console.log(subcommandHelp["fleet-status"]);
    console.log(JSON.stringify(fleetStatus(args)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
