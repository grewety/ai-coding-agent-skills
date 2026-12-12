import { privatePath } from "./agent-configuration.mjs";
// Trusted host ledger. A successfully claimed entry is never released or reused.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, rmdir, readdir, link, unlink } from "node:fs/promises";
import { absolute, digest, equal, fields, hash, jsonBytes, need, parseStrictJson, protectedParent, readJson, separate, maxPackets, text } from "./review-inputs.mjs";
import { reviewAuthority, reviewBudget, reviewPacketCount, reviewPacketLimit, reviewRunTokenReservation, usdMicros, chargedTokens, reviewLedgerIdentity, reviewLedgerAnchor, briefLedgerBinding } from "./low-touch-policy.mjs";
import { checkConcurrencyQualification, qualifiedTokenLimits } from "./review-runtime.mjs";
export { checkConcurrencyQualification } from "./review-runtime.mjs";
import { verifyAgyCommandDenial } from "./review-direct-adapters.mjs";
import { extensionCaps, legacySettlement, plannedReviewCost, publishPreparedAdmission, timestamp, trustedJson, validateSettlement, verifyExtension } from "./review-preflight.mjs";
import { readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
export { tokenLaunchIdentity } from "./review-direct-adapters.mjs";

const maximumEntries = 1024;
const maximumInvocations = () => maxPackets * 2 + 1;
const settlementLimit = () => 4096 + maximumInvocations() * 512;
const ownedMarker = Symbol("owned review marker");
const unsettledReview = "Previous Direct-CLI process settlement is unverified";
const privateDirectory = (directory) => mkdir(directory, { mode: 0o700 });
const ensureDirectory = (directory) => privateDirectory(directory).catch((error) => {
  if (error.code !== "EEXIST") throw error;
});
const scopeFields = ["change", "phase", "purpose", "target", "requestSha256", "exportSha256", "configurationSha256",
  "attempt", "scopeSha256", "invocations"];
const accountingFields = (scope) => scope.budget
  ? ["budget", "citationPriorStatus", ...(scope.budget.mode === "tokens" ? ["upperTokens"] : []),
    ...(scope.tokenInvocations === undefined ? [] : ["tokenInvocations"])]
  : ["upperUsdMicros"];
const reservationFields = (scope) => [...scopeFields, ...accountingFields(scope)];
const sameScope = (left, right) => reservationFields(right).every((name) => equal(left[name], right[name]));
const positive = (value) => Number.isSafeInteger(value) && value > 0;
const jsonHash = (value) => hash(jsonBytes(value));
const runMarker = (root, change) => path.join(root, ".direct-review-" + jsonHash(change));
const recoveryFields = ["kind", "priorAttempt", "diagnostic", "statusSha256", "verified"];
const retryable = ({ kind, diagnostic }) => ["framing-retry", "transport-retry"].includes(kind) &&
  ["invalid-receipt", "invalid-native-output", "timeout", "upstream-rate-limited", "upstream-overloaded", "client-failed"].includes(diagnostic);
const unused = (records, reference) => !records.some(({ grantReference, retryReference }) =>
  grantReference === reference || retryReference === reference);
const tokenCharge = (entry, settlements) =>
  (entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens;
const samePhase = (a, b) => a.phase === b.phase && a.purpose === b.purpose;
const recoveryPrior = (records, recovery) => records.find(({ attempt }) => attempt === recovery.priorAttempt);
const validReservation = (record) => record.budget
  ? record.schemaVersion === 2 && (record.citationPriorStatus === null || digest(record.citationPriorStatus)) && equal(reviewBudget(record.budget), record.budget) &&
    reviewRunTokenReservation(record.budget, record.invocations, reviewPacketCount(record)) === record.upperTokens
  : record.schemaVersion === 1 && positive(record.upperUsdMicros);
const withinPacketAllowance = (policy, count) => {
  const cap = reviewPacketLimit(policy);
  return cap === undefined || count <= cap;
};

export function reviewSpendScope(request, expect, prepared, config, admission, budget, identityPin) {
  const { identity, authority, acceptance, scope, nonGoals } = request.worker;
  const { schemaVersion, requestSha256, exportSha256, configurationSha256, explicit, generator, runtime, proofLevel } = expect;
  const packets = (budget && request.packetRetry?.packets) || prepared.manifest.packets.map((_packet, index) => index + 1);
  const fallback = Boolean(config.fallbackReviewer);
  const invocations = packets.length * (fallback ? 2 : 1) + (schemaVersion === 2 ? 0 : 1);
  const target = request.mode === "candidate" ? request.snapshot.target :
    jsonHash({ inputs: identity.inputs, modes: request.policy?.planningModes });
  const reservation = budget ? {
    budget, citationPriorStatus: request.snapshot?.citationPrior?.statusSha256 ?? null,
    ...(budget.mode === "tokens" || fallback ? { tokenInvocations: { packets, fallback } } : {}),
    ...(budget.mode === "tokens" ? { upperTokens: reviewRunTokenReservation(budget, invocations, packets.length) } : {}),
  } : { upperUsdMicros: invocations * usdMicros(config.maxBudgetUsd) };
  need(budget || positive(reservation.upperUsdMicros), "Unproved full review cost");
  const qualifications = Object.fromEntries(["tokenQualification", "nativeQualification", "concurrencyQualification"]
    .filter((key) => admission[key]).map((key) => [key + "Sha256", jsonHash(admission[key])]));
  return { change: identity.change, phase: admission.phase, purpose: request.mode, target,
    requestSha256, exportSha256, configurationSha256,
    attempt: identity.attempt, scopeSha256: jsonHash({ authority, acceptance, scope, nonGoals, fileAcceptance: request.fileAcceptance,
      ...(identityPin ? { ledgerIdentity: identityPin, budget } : {}),
      ...qualifications, ...(explicit ? { explicit, generator } : {}),
      ...(schemaVersion === 2 ? { reviewer: runtime, ...(proofLevel ? { proofLevel } : {}) } : {}) }),
    ...reservation, invocations };
}

function verifyGrant(grant, kind, scope) {
  fields(grant, ["kind", "reference", "verified", "runs", ...reservationFields(scope)], "single-run review grant");
  need(grant.kind === kind && grant.verified === true && grant.runs === 1 && text(grant.reference) &&
    sameScope(grant, scope), "Missing distinct exact single-run review or retry authority");
}

async function protectedLedger(root, excluded) {
  need(absolute(root) && excluded.every((name) => separate(root, name)), "Review ledger overlaps protected inputs");
  await safePath(root);
  const st = await lstat(root);
  need(st.isDirectory() && privatePath(root, st), "Expected a private host-owned review ledger directory");
}

const extensionName = (reference) => "extension-" + jsonHash(reference) + ".json";
export async function ledgerIdentity(directory, excluded) {
  await protectedLedger(directory, excluded);
  return reviewLedgerIdentity(directory, await lstat(directory, { bigint: true }));
}

async function checkLedgerPin(root, excluded, pin) {
  await protectedLedger(root, excluded);
  need(!pin || await ledgerIdentity(root, excluded) === pin, "Review admission ledger identity changed");
}

async function changeLedger(root, change, excluded, { provision = false, pin } = {}) {
  const directory = path.join(root, change);
  const anchor = reviewLedgerAnchor(root, change);
  let retained;
  try { retained = await readJson(anchor, 1024, true); }
  catch (error) {
    if (error.code !== "ENOENT" || !provision) throw error;
    // Create the directory exactly once. An existing unanchored directory
    // needs operator recovery. A failed provision cannot reset history.
    await privateDirectory(directory);
    retained = { change, identity: await ledgerIdentity(directory, excluded) };
    await writeClosed(anchor, jsonBytes(retained), true);
    await syncDirectory(root);
  }
  const identity = await ledgerIdentity(directory, excluded);
  need(equal(retained, { change, identity }) && (!pin || identity === pin), "Review change ledger identity changed");
  return identity;
}

function validLedgerNames(names, extension) {
  need(names.length + Number(Boolean(extension)) < maximumEntries &&
    names.every((name) => /^(?:(?:extension|settlement)-)?[a-f0-9]{64}\.json$/.test(name)),
  "Incomplete or exhausted review ledger");
}

const extensionFile = (name) => name.startsWith("extension-");
const settlementFile = (name) => name.startsWith("settlement-");

async function retainedReservations(directory, names, change) {
  const records = [];
  for (const name of names.filter((file) => !extensionFile(file) && !settlementFile(file))) {
    const record = await readReservation(directory, name);
    need(reservationName(record) === name && record.change === change && validReservation(record) &&
      ["auto-approved", "explicit"].includes(record.mode) && positive(record.invocations), "Invalid retained review reservation");
    records.push(record);
  }
  return records;
}

async function readReservation(directory, name) {
  const record = await readJson(path.join(directory, name), 4096, true);
  fields(record, ["schemaVersion", "mode", ...reservationFields(record), "reservedAt", "grantReference",
    "retryReference"], "review reservation", ["recovery"]);
  return record;
}

async function retainedSettlements(directory, names, records) {
  const settlements = new Map();
  for (const name of names.filter(settlementFile)) {
    const bytes = await readClosed(path.join(directory, name), settlementLimit(), true);
    const entry = parseStrictJson(bytes);
    const record = records.find((item) => settlementName(item) === name);
    validateSettlement(entry, record);
    need(bytes.equals(jsonBytes(entry)) && !settlements.has(record.attempt), "Invalid retained review settlement");
    settlements.set(record.attempt, entry);
  }
  return settlements;
}

async function retainedExtensions(directory, names, records, change, identity) {
  const retained = [];
  for (const name of names.filter(extensionFile)) {
    const bytes = await readClosed(path.join(directory, name), 65536, true);
    const entry = parseStrictJson(bytes);
    fields(entry, ["envelope", "publicKey", "keySha256", "acceptedAt", "attempt"], "retained review extension");
    const grant = verifyExtension(entry.envelope, entry.publicKey);
    const acceptedAt = timestamp(entry.acceptedAt);
    need(bytes.equals(jsonBytes(entry)) && name === extensionName(grant.reference) &&
      grant.change === change && grant.ledgerIdentity === identity &&
      entry.keySha256 === jsonHash({ publicKey: entry.publicKey }) &&
      acceptedAt >= timestamp(grant.validFrom) && acceptedAt < timestamp(grant.expiresAt) &&
      records.some((record) => record.attempt === entry.attempt && record.reservedAt === entry.acceptedAt &&
        record.mode === "auto-approved" && record.phase === "execution"),
    "Invalid retained review extension or missing reservation");
    retained.push(entry);
  }
  return retained;
}

async function syncDirectory(location) {
  if (process.platform === "win32") return; // Close/flush each reservation file before linking it on NTFS.
  const handle = await open(location, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { await handle.sync(); } finally { await handle.close(); }
}

async function withLedgerLock(directory, update) {
  const lock = path.join(directory, "lock");
  try { await privateDirectory(lock); }
  catch { throw new Error("Review ledger reservation is busy or unsettled"); }
  try {
    return await update(lock);
  } finally {
    // A partial publication or crash can leave a nonempty lock for recovery.
    await rmdir(lock);
    await syncDirectory(directory);
  }
}

export async function checkProbeSpend({ file, configurationSha256, maxBudgetUsd, excluded, explicitRuntimeSha256, nativeCap = true }) {
  const { value: grant } = await trustedJson(file, excluded);
  fields(grant, ["schemaVersion", "kind", "reference", "verified", "runs", "configurationSha256", "upperUsdMicros", "ledger"],
    "standalone probe grant", [...(explicitRuntimeSha256 ? ["explicitRuntimeSha256"] : []),
      ...(nativeCap ? [] : ["costControl"])]);
  need(grant.schemaVersion === 1 && grant.kind === "standalone-review-probe" && grant.verified === true &&
    grant.runs === 1 && text(grant.reference) && grant.configurationSha256 === configurationSha256 &&
    grant.upperUsdMicros === usdMicros(maxBudgetUsd) && grant.explicitRuntimeSha256 === explicitRuntimeSha256,
  "Missing exact single-run standalone probe authority");
  if (!nativeCap) {
    const control = grant.costControl;
    fields(control, ["class", "reference", "verified", "explicitRuntimeSha256", "upperUsdMicros", "expiresAt"],
      "independently verified probe cost control");
    need(["bounded-entitlement", "provider-side-limit"].includes(control.class) &&
      text(control.reference) && control.reference !== grant.reference && control.verified === true &&
      control.explicitRuntimeSha256 === explicitRuntimeSha256 && Number.isSafeInteger(control.upperUsdMicros) &&
      control.upperUsdMicros >= 0 && control.upperUsdMicros <= grant.upperUsdMicros &&
      Date.parse(control.expiresAt) > Date.now() + 30_000,
    "Unverified, expired or excessive external probe cost control");
  }
  return { grant, excluded: [...excluded, file] };
}

export async function claimProbeRun({ grant, excluded }) {
  const { ledger: root, reference } = grant;
  await protectedLedger(root, excluded);
  // The leading dot keeps this namespace distinct from all per-change ledgers.
  const directory = path.join(root, ".standalone-probes");
  await ensureDirectory(directory);
  await protectedLedger(directory, excluded);
  await syncDirectory(root);
  const file = path.join(directory, jsonHash(reference) + ".json");
  try {
    await writeClosed(file, jsonBytes({ ...grant, reservedAt: new Date().toISOString() }), true);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("Standalone probe authority was already consumed");
    throw error;
  }
  await syncDirectory(directory);
}

export async function withProbeSettlement(spend, run) {
  const { grant: { ledger }, excluded } = spend;
  return withActiveMarker(ledger, excluded, () => path.join(ledger, ".standalone-probe-active"),
    "Previous standalone probe settlement is unverified", () => claimProbeRun(spend), run);
}

export async function withDirectReviewSettlement(spend, run) {
  const { root, scope, excluded } = spend;
  return withActiveMarker(root, excluded, () => runMarker(root, scope.change),
    unsettledReview, () => claimReviewRun({ ...spend, [ownedMarker]: true }),
    run, (result) => settleReviewRun(spend, result));
}

async function withActiveMarker(root, excluded, markerPath, duplicate, claim, run, settle) {
  await protectedLedger(root, excluded);
  const marker = markerPath();
  try { await privateDirectory(marker); }
  catch (error) {
    if (error.code === "EEXIST") throw new Error(duplicate);
    throw error;
  }
  let removable = true;
  try {
    await syncDirectory(root);
    await claim();
    removable = false;
    const result = await run();
    if (result.settled === true) {
      if (settle) await settle(result);
      removable = true;
    }
    return result;
  } finally {
    // Interrupted or unproved settlements leave the marker for operator disposition.
    if (removable) {
      await rmdir(marker);
      await syncDirectory(root);
    }
  }
}

export async function claimReviewRun({ root, excluded, scope, policy, explicitGrant, retryGrant, extension, recovery, identityPin, correctionCleared = false, briefLedger, [ownedMarker]: markerHeld = false }) {
  await checkLedgerPin(root, excluded, identityPin);
  const { change, budget, purpose, phase, target, attempt, invocations } = scope;
  const { mode } = policy;
  const schemaVersion = budget ? 2 : 1;
  need(positive(invocations) && (!budget || invocations <= maximumInvocations()), "Invalid review reservation packet count");
  need(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(change) && change.length <= 200, "Invalid review ledger change");
  const directory = path.join(root, change);
  const changePin = budget ? await changeLedger(root, change, excluded, {
    provision: !extension?.envelope && !briefLedger, pin: briefLedger?.identity,
  }) : undefined;
  if (!budget && !extension?.envelope) await ensureDirectory(directory);
  await protectedLedger(directory, excluded);
  await syncDirectory(root);
  return withLedgerLock(directory, async (lock) => {
    if (changePin) await changeLedger(root, change, excluded, { pin: changePin });
    const names = (await readdir(directory)).filter((name) => name !== "lock");
    validLedgerNames(names, extension?.envelope);
    const records = await retainedReservations(directory, names, change);
    need(records.every((entry) => entry.schemaVersion === schemaVersion && entry.budget?.mode === budget?.mode),
      "Ledger accounting mode differs from the authorized budget");
    const settlements = await retainedSettlements(directory, names, records);
    for (const record of records.filter((entry) => entry.recovery)) {
      const recovery = record.recovery;
      fields(recovery, recoveryFields, "retained automatic recovery");
      const prior = recoveryPrior(records, recovery);
      need(record.mode === "auto-approved" && recovery.verified === true && prior && prior.attempt !== record.attempt &&
        prior.change === record.change && samePhase(prior, record) &&
        timestamp(prior.reservedAt) <= timestamp(record.reservedAt) &&
        settlements.get(prior.attempt)?.statusSha256 === recovery.statusSha256 &&
        (retryable(recovery) ||
         recovery.kind === "cycle1-baseline-reset" && record.purpose === "approach" && prior.target === record.target),
      "Invalid retained automatic recovery");
    }
    if (briefLedger) {
      const accounted = records.filter((entry) => entry.phase === "planning").reduce((total, entry) =>
        total + tokenCharge(entry, settlements), 0);
      need(Number.isSafeInteger(accounted) && accounted === briefLedger.tokens, "Brief planning charges or holds differ from the bound ledger");
    }
    const extensionNames = names.filter(extensionFile);
    const identity = extensionNames.length || extension?.envelope ? await ledgerIdentity(directory, excluded) : null;
    const retained = await retainedExtensions(directory, extensionNames, records, change, identity);
    need(!extension?.envelope || (mode === "auto-approved" && phase === "execution" &&
      purpose === "candidate" && records.length > 0), "Review extension requires an existing ledger and automatic candidate execution");
    if (extension?.envelope) {
      verifyExtension(extension.envelope, extension.publicKey);
      need(extension.keySha256 === jsonHash({ publicKey: extension.publicKey }), "Operator verification key pin mismatch");
    }
    const extensionReference = extension?.envelope?.grant.reference;
    need(!extensionReference || unused(records, extensionReference),
      "Review extension reference was already consumed as run authority");
    const runReferences = [explicitGrant?.reference, retryGrant?.reference];
    need(!retained.some(({ envelope }) => runReferences.includes(envelope.grant.reference)),
      "Run authority cannot reuse a retained review extension reference");
    need(!records.some((entry) => entry.attempt === attempt), "Review reservation already redeemed");
    const repeated = records.some((entry) => entry.purpose === purpose && entry.target === target);
    if (recovery !== undefined) {
      fields(recovery, recoveryFields, "automatic recovery");
      const prior = recoveryPrior(records, recovery);
      const settlement = settlements.get(recovery.priorAttempt);
      need(mode === "auto-approved" && !retryGrant && recovery.verified === true && digest(recovery.statusSha256) &&
        prior && prior.change === change && samePhase(prior, scope) &&
        settlement?.statusSha256 === recovery.statusSha256 &&
        (retryable(recovery) ||
         recovery.kind === "cycle1-baseline-reset" && purpose === "approach" && correctionCleared === true &&
          prior.target === target), "Invalid automatic review recovery");
      if (!markerHeld) {
        // A present marker represents an unverified process tree.
        let active = true;
        try { await lstat(runMarker(root, change)); }
        catch (error) { if (error.code === "ENOENT") active = false; else throw error; }
        need(!active, unsettledReview);
      }
    }
    if ((repeated && !recovery) || retryGrant !== undefined) {
      verifyGrant(retryGrant, "contained-review-retry", scope);
      need(retryGrant.reference !== explicitGrant?.reference &&
        unused(records, retryGrant.reference),
      "Retry authority was already consumed");
    }
    const reservedAt = new Date().toISOString();
    need(Boolean(policy.budget) === Boolean(budget), "Reservation accounting differs from authority");
    const effective = extensionCaps(policy, extension, retained, identity, reservedAt);
    if (reviewPacketLimit(effective) !== undefined) {
      const packets = records.reduce((sum, entry) => sum + reviewPacketCount(entry), reviewPacketCount(scope));
      need(Number.isSafeInteger(packets) && withinPacketAllowance(effective, packets), "Review packet cap exceeded");
    }
    if (budget) {
      const priorRuns = records.filter((entry) => entry.purpose === purpose);
      const superseded = new Set(priorRuns.filter(({ attempt }) => {
        const settlement = settlements.get(attempt);
        return settlement?.openCitations || settlement?.citationResolved;
      }).map(({ citationPriorStatus }) => citationPriorStatus));
      const unresolved = priorRuns.map(({ attempt }) => settlements.get(attempt))
        .filter((entry) => entry?.openCitations && !superseded.has(entry.statusSha256));
      need(unresolved.length ? unresolved.every(({ statusSha256 }) => statusSha256 === scope.citationPriorStatus) :
        scope.citationPriorStatus === null,
        "An unresolved citation requires a review bound to its retained evidence");
      need((budget.mode !== "tokens" || scope.tokenInvocations) && equal(budget, policy.budget) && validReservation({ ...scope, schemaVersion }),
        "Review reservation differs from authorized budget");
      const rounds = records.filter((entry) => !entry.recovery && samePhase(entry, scope));
      need(recovery || rounds.length < effective.budget.maxRounds,
        "Review round cap reached. Seek a cross-family second opinion or an operator Decision Card for unresolved findings.");
      const recoveries = records.filter((entry) => entry.recovery).length;
      need(recovery ? recoveries < effective.maxAutoRecoveries : records.length - recoveries < effective.maxReviews,
        "Review count cap exceeded");
      if (budget.mode === "tokens") {
        const used = records.reduce((sum, entry) => sum + tokenCharge(entry, settlements), scope.upperTokens);
        need(positive(used) && used <= Math.min(effective.budget.maxChangeTokens, briefLedger?.maxChangeTokens ?? Infinity), "Review change token cap exceeded");
      }
    }
    if (mode === "explicit") {
      verifyGrant(explicitGrant, "contained-review-single-run", scope);
      need(unused(records, explicitGrant.reference), "Single-run authority was already consumed");
    } else if (!budget) {
      const automatic = records.filter(({ mode }) => mode === "auto-approved");
      let total = scope.upperUsdMicros;
      for (const entry of automatic) {
        total += settlements.get(entry.attempt)?.settledUsdMicros ?? entry.upperUsdMicros;
        need(Number.isSafeInteger(total), "Review ledger cost overflow");
      }
      const retries = automatic.filter((entry) => entry.recovery).length;
      need((recovery ? retries < (effective.maxAutoRecoveries ?? 3) : automatic.length - retries < effective.maxReviews) &&
        total <= effective.limitMicros,
      "Automatic review count or cost cap exceeded");
    }
    const record = { schemaVersion, mode, ...scope, reservedAt,
      grantReference: explicitGrant?.reference ?? null, retryReference: retryGrant?.reference ?? null,
      ...(recovery ? { recovery } : {}) };
    const file = path.join(directory, reservationName(record));
    const temporary = path.join(lock, "reservation");
    const bytes = jsonBytes(record);
    await writeClosed(temporary, bytes, true);
    if (extension?.envelope) {
      const staged = path.join(lock, "extension");
      const { envelope, publicKey, keySha256 } = extension;
      await writeClosed(staged, jsonBytes({ envelope, publicKey, keySha256, acceptedAt: reservedAt, attempt }), true);
      await link(staged, path.join(directory, extensionName(envelope.grant.reference)));
      await syncDirectory(directory);
      await unlink(staged);
    }
    await link(temporary, file); // No replacement or replay.
    await unlink(temporary);
    await syncDirectory(directory);
    return { file, sha256: hash(bytes), scope, mode };
  });
}

const reservationName = ({ change, attempt }) => jsonHash([change, attempt]) + ".json";
const settlementName = (record) => "settlement-" + reservationName(record);

export async function settleReviewRun(context, result) {
  const { scope } = context;
  const { settled, statusSha256, tokenTelemetry: telemetry = [], tokenLaunches, costTelemetry,
    openCitations, citationResolved } = result;
  need(settled === true && digest(statusSha256), "Unverified review process settlement");
  const launches = tokenLaunches ?? [];
  const value = scope.budget ? {
    schemaVersion: 2, openCitations: openCitations === true, citationResolved: citationResolved === true,
    ...(scope.budget.mode === "tokens" ? { chargedTokens: chargedTokens(scope, telemetry, launches), telemetry, launches } : {}),
  } : legacySettlement(scope, costTelemetry);
  return publishSettlement(context, statusSha256, value);
}

async function publishSettlement({ root, excluded, scope, identityPin }, statusSha256, value) {
  await checkLedgerPin(root, excluded, identityPin);
  const directory = path.join(root, scope.change);
  const changePin = scope.budget ? await changeLedger(root, scope.change, excluded) : undefined;
  await protectedLedger(directory, excluded);
  return withLedgerLock(directory, async (lock) => {
    if (changePin) await changeLedger(root, scope.change, excluded, { pin: changePin });
    const record = await readReservation(directory, reservationName(scope));
    need(validReservation(record) && ["auto-approved", "explicit"].includes(record.mode) &&
      sameScope(record, scope), "Review settlement reservation differs");
    const { attempt, requestSha256 } = scope;
    const entry = { ...value, attempt, requestSha256, statusSha256, settledAt: new Date().toISOString() };
    validateSettlement(entry, record);
    const file = path.join(directory, settlementName(record));
    try {
      const existing = await readJson(file, settlementLimit(), true);
      validateSettlement(existing, record);
      need(Object.keys(entry).filter((key) => key !== "settledAt").every((key) => equal(entry[key], existing[key])),
        "Conflicting review settlement");
      return existing;
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    const temporary = path.join(lock, "settlement");
    const bytes = jsonBytes(entry);
    need(bytes.length <= settlementLimit(), "Review settlement exceeds its retained byte limit");
    await writeClosed(temporary, bytes, true);
    await link(temporary, file);
    await unlink(temporary);
    await syncDirectory(directory);
    return entry;
  });
}

export async function checkReviewSpend({ file, excluded, ...context }) {
  const { value: admission } = await trustedJson(file, excluded);
  return verifyReviewSpend(admission, { ...context, file, excluded });
}

async function verifyReviewSpend(admission, { file, policy, request, expect, prepared, config, excluded, extensionFiles, transport }) {
  const standalone = request.standalone === true;
  fields(admission, ["schemaVersion", "configurationSha256", "ledger", "phase", ...(standalone ? [] : ["phaseGrant"])],
    "trusted review admission", ["mode", "caps", "explicitGrant", "retryGrant", "recovery", "nativeQualification", "concurrencyQualification", "budget", "tokenQualification"]);
  const { phase, ledger, phaseGrant: grant, explicitGrant, retryGrant, recovery,
    nativeQualification: qualification, configurationSha256: hostPin } = admission;
  const { mode, worker: { identity: { plan, planDigest }, authority: workerAuthority } } = request;
  need(admission.schemaVersion === (policy?.budget || standalone ? 2 : 1) && digest(hostPin) &&
    hostPin === expect.configurationSha256, "Trusted host.json configuration pin mismatch");
  need(mode === "approach" ? phase === "planning" : ["execution", "finish"].includes(phase),
    "Review purpose differs from its authorized phase");
  checkConcurrencyQualification(request, expect, config, admission.concurrencyQualification, admission);
  await protectedLedger(ledger, excluded);
  const staticAgy = config.schemaVersion === 4 && config.client === "agy";
  const requiresQualification = expect.schemaVersion === 2 && (staticAgy || config.authentication ||
    config.client === "grok" && config.proofLevel === "receipt-only" && config.packetConcurrency > 1);
  if (requiresQualification || qualification !== undefined) {
    fields(qualification, ["schemaVersion", "kind", "reference", "accountReference", "verified",
      "runtimeSha256", "configurationSha256", "proofLevel", ...(staticAgy ? ["commandDenial"] : [])],
    "private native reviewer qualification");
    const { schemaVersion, kind, verified, reference, accountReference,
      runtimeSha256, configurationSha256, proofLevel } = qualification;
    need(schemaVersion === 1 && kind === "native-reviewer-qualification" &&
      verified === true && text(reference) && text(accountReference) &&
      reference !== grant?.reference && reference !== explicitGrant?.reference &&
      runtimeSha256 === jsonHash(expect.runtime) && configurationSha256 === expect.configurationSha256 &&
      proofLevel === (expect.proofLevel ?? "whole-file-read"),
    "Native reviewer qualification differs from the exact host, runtime, account or proof level");
    if (staticAgy) verifyAgyCommandDenial(config, qualification.commandDenial);
  }
  const authority = reviewAuthority(standalone ? null : policy, admission);
  const { budget } = authority;
  need(!standalone || budget && phase === "execution",
    "Standalone review requires explicit versioned execution authority");
  need(Boolean(budget) === (transport === "direct-cli" && config.schemaVersion === 4), "Host accounting schema differs from review authority");
  const tokenLimits = qualifiedTokenLimits(admission, expect, budget);
  const { executionReference, approvalReference } = workerAuthority;
  let briefLedger;
  if (budget?.mode === "tokens" && phase === "execution" && executionReference?.startsWith("brief:")) {
    const binding = briefLedgerBinding(executionReference);
    need(binding && binding.slice(2).every((value) => Number.isSafeInteger(Number(value))) &&
      budget.maxRunTokens <= Number(binding[3]) && budget.maxChangeTokens <= Number(binding[4]),
    "Token continuation lacks an exact planning ledger binding or exceeds its held budget");
    briefLedger = { identity: binding[1], tokens: Number(binding[2]), maxChangeTokens: Number(binding[4]) };
  }
  const identityPin = budget ? await ledgerIdentity(ledger, excluded) : undefined;
  const scope = reviewSpendScope(request, expect, prepared, config, admission, budget, identityPin);
  need(!expect.explicit || authority.mode === "explicit", "Explicit reviewer binding requires an exact single-run grant");
  if (!standalone) {
    fields(grant, ["kind", "verified", "reference", "change", "phase", "policyRevision", "requestSha256", "authorityReference",
      ...(identityPin ? ["ledgerIdentity"] : [])], "review phase grant");
    need(!identityPin || grant.ledgerIdentity === identityPin, "Review phase grant ledgerIdentity differs from retained inputs");
    need(grant.kind === "contained-review-phase" && grant.verified === true && text(grant.reference) &&
      grant.change === scope.change && grant.phase === scope.phase && grant.policyRevision === request.policy.parent &&
      grant.requestSha256 === scope.requestSha256 &&
      grant.authorityReference === (mode === "approach" ? request.snapshot.authority.reference :
        phase === "execution" ? executionReference : request.policy.finishReference) &&
      text(grant.authorityReference) && grant.reference !== grant.authorityReference,
    "Review is outside the authorized phase or its exact scope");
  }
  if (authority.mode === "explicit") {
    verifyGrant(explicitGrant, "contained-review-single-run", scope);
    need(explicitGrant.reference !== grant?.reference && explicitGrant.reference !== grant?.authorityReference,
      "Single-run authority must be separate from phase authority");
  } else need(explicitGrant === undefined, "Use the explicit per-run mode for a single-run grant");
  if (retryGrant !== undefined) {
    verifyGrant(retryGrant, "contained-review-retry", scope);
    need(![grant?.reference, grant?.authorityReference, explicitGrant?.reference].includes(retryGrant.reference),
      "Retry authority must be separate");
  }
  const isExecution = scope.phase === "execution" && mode === "candidate" && authority.mode === "auto-approved";
  need(!extensionFiles || isExecution, "Review extension requires automatic candidate execution");
  const extension = isExecution ? { integrated: policy, plan: {
    change: scope.change, plan, planDigest,
    policyRevision: request.policy.parent, approvalReference,
    executionReference: grant.authorityReference,
  } } : undefined;
  const packetCount = reviewPacketCount(scope);
  let packetPolicy = authority;
  let identity;
  if (extensionFiles) {
    const { key, sha256, record } = extensionFiles;
    excluded = [...excluded, file, key, ...(record ? [record] : [])];
    const { value, configurationSha256 } = await trustedJson(key, excluded.filter((item) => item !== key));
    fields(value, ["publicKey"], "operator verification key");
    need(configurationSha256 === sha256 && sha256 === jsonHash(value), "Operator verification key pin mismatch");
    const directory = path.join(ledger, scope.change);
    identity = await ledgerIdentity(directory, excluded);
    Object.assign(extension, { publicKey: value.publicKey, keySha256: sha256 });
    if (record) {
      const loaded = await trustedJson(record, excluded.filter((item) => item !== record), true);
      need(loaded.configurationSha256 === jsonHash(loaded.value), "Noncanonical signed review extension");
      const signed = verifyExtension(loaded.value, value.publicKey);
      need(![grant.reference, grant.authorityReference, approvalReference, retryGrant?.reference]
        .includes(signed.reference), "Review extension requires a separate authority reference");
      extension.envelope = loaded.value;
    }
    if (record || !withinPacketAllowance(authority, packetCount)) {
      const names = await readdir(directory);
      validLedgerNames(names, extension.envelope);
      const reservations = await retainedReservations(directory, names, scope.change);
      const retained = await retainedExtensions(directory, names, reservations, scope.change, identity);
      packetPolicy = extensionCaps(authority, extension, retained, identity, new Date().toISOString());
    }
  }
  need(withinPacketAllowance(packetPolicy, packetCount), "Review packet cap exceeded");
  return { root: ledger, excluded, scope, policy: authority, explicitGrant, retryGrant, recovery,
    correctionCleared: mode === "approach" && request.snapshot?.correction === null,
    extension, tokenLimits, identityPin, briefLedger, ledgerIdentity: identity ?? identityPin };
}

export async function writeReviewAdmission({ template, costControl, ...context }, checkEnvironment) {
  const { file, excluded, expect } = context;
  need(expect.runtime && digest(expect.exportSha256) && expect.statusSha256 === undefined &&
    path.basename(file) === "admission.json" && excluded.every((root) => separate(file, root)) &&
    separate(file, template), "Admission requires a prepared expectation and a separate admission.json path");
  const { value } = await trustedJson(template, excluded, true);
  const { plannedRounds, ...retained } = value ?? {};
  const budget = retained.budget ?? (costControl ? context.policy?.budget : undefined);
  need(value?.schemaVersion === 2 && budget?.schemaVersion === 2 && budget.mode === "tokens",
    "Offline admission requires a schema-2 token budget");
  const bind = (record, key, pin) => {
    need(record && (!Object.hasOwn(record, key) || record[key] === pin), `Admission ${key} differs from retained inputs`);
    return { ...record, [key]: pin };
  };
  need(costControl || plannedRounds === undefined, "Planned rounds require cost control");
  const admission = { ...bind(retained, "configurationSha256", expect.configurationSha256), budget };
  const { runtime, fallbackRuntime } = expect;
  const runtimes = [runtime];
  if (fallbackRuntime) runtimes.push(fallbackRuntime);
  const limits = value.tokenQualification?.runtimes;
  need(Array.isArray(limits) && limits.length === runtimes.length,
    "Admission token limits do not cover the pinned runtimes");
  const bindRuntime = (record, runtime) => bind(record, "runtimeSha256", jsonHash(runtime));
  admission.tokenQualification = { ...value.tokenQualification,
    runtimes: runtimes.map((runtime, index) => bindRuntime(limits[index], runtime)) };
  for (const field of ["nativeQualification", "concurrencyQualification"]) {
    if (value[field] !== undefined) admission[field] = bindRuntime(value[field], runtime);
  }
  const ledgerExcluded = [...excluded, file, template, ...(costControl ? [costControl] : [])];
  const spend = await verifyReviewSpend(admission, { ...context, excluded: ledgerExcluded });
  await checkEnvironment(spend);

  const parent = await protectedParent(file);
  let control;
  if (costControl) {
    need(path.basename(costControl) === "cost-control.json" &&
      [file, template, ...excluded].every((root) => separate(costControl, root)),
    "Use a separate private cost-control.json");
    await protectedParent(costControl);
    const directory = path.join(spend.root, spend.scope.change);
    let names = [];
    try {
      await protectedLedger(directory, ledgerExcluded);
      names = await readdir(directory);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    validLedgerNames(names, spend.extension?.envelope);
    const reservations = await retainedReservations(directory, names, spend.scope.change);
    const settlements = await retainedSettlements(directory, names, reservations);
    let effective = spend.policy;
    if (spend.extension?.publicKey) {
      const identity = await ledgerIdentity(directory, ledgerExcluded);
      const retained = await retainedExtensions(directory, names, reservations, spend.scope.change, identity);
      effective = extensionCaps(spend.policy, spend.extension, retained, identity, new Date().toISOString());
    }
    control = plannedReviewCost({ spend, effective, reservations, settlements, plannedRounds, expect });
  }
  const temporary = path.join(parent, `.admission-${randomUUID()}.tmp`);
  await writeClosed(temporary, jsonBytes(admission));
  try {
    need(await ledgerIdentity(spend.root, ledgerExcluded) === spend.identityPin, "Review admission ledger identity changed before publication");
    await publishPreparedAdmission(temporary, file, costControl, control);
  } finally {
    await unlink(temporary);
  }
  await syncDirectory(parent);
  if (control && path.dirname(costControl) !== parent) await syncDirectory(path.dirname(costControl));
  return control;
}
