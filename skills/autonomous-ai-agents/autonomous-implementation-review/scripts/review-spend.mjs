import { checkRecoveryLedger, checkCharterBinding, reviewRecovery } from "./operator-recovery.mjs";
import { checkReviewGrants } from "./worker-runtime-policy.mjs";
import { privatePath, renameRecordsFile } from "./agent-configuration.mjs";
// Trusted host ledger. A successfully claimed entry is never released or reused.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, rmdir, readdir, link, unlink } from "node:fs/promises";
import { absolute, digest, equal, fields, git, hash, jsonBytes, relocatedPlan, tree, need, parseStrictJson, protectedParent, readJson, separate, maxPackets, text } from "./review-inputs.mjs";
import { verifyRetainedExtension, reviewAuthority, reviewPacketCount, usdMicros, chargedTokens, reviewLedgerIdentity, reviewLedgerAnchor, briefLedgerBinding } from "./low-touch-policy.mjs";
import { verifyFailoverEntry, reservationFields, sameScope, validReservation, verifyGrant, withinPacketAllowance, samePhase, tokenCharge, unused,
  checkReservationCaps, qualificationDigests, reviewSpendScope } from "./review-schemas.mjs";
export { reviewSpendScope };
import { checkConcurrencyQualification, qualifiedTokenLimits } from "./review-preflight.mjs";
export { checkConcurrencyQualification } from "./review-preflight.mjs";
import { secondConfig, verifyAgyCommandDenial } from "./review-direct-adapters.mjs";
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
const positive = (value) => Number.isSafeInteger(value) && value > 0;
const jsonHash = (value) => hash(jsonBytes(value));
const runMarker = (root, change) => path.join(root, ".direct-review-" + jsonHash(change));
const recoveryFields = ["kind", "priorAttempt", "diagnostic", "statusSha256", "verified"];
const retryable = ({ kind, diagnostic }) => ["framing-retry", "transport-retry"].includes(kind) &&
  ["invalid-receipt", "invalid-native-output", "timeout", "upstream-rate-limited", "upstream-overloaded", "client-failed"].includes(diagnostic);
const recoveryPrior = (records, recovery) => records.find(({ attempt }) => attempt === recovery.priorAttempt);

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
    need(bytes.equals(jsonBytes(entry)), "Noncanonical retained review extension");
    verifyRetainedExtension(entry, name, change, identity, records.find(record => record.attempt === entry.attempt));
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
    unsettledReview, async () => {
      if (spend.paid) {
        const commitments = await retainedCommitments(root, scope.change, excluded);
        const prior = commitments.at(-1) ?? null;
        need(equal(prior, spend.prior), "Stale USD failover admission");
        spend.failover = await failoverLedger(spend, spend.paid, prior, true, commitments);
      }
      await claimReviewRun({ ...spend, [ownedMarker]: true });
    }, () => run(spend.failover), (result) => settleReviewRun(spend, result));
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

export async function claimReviewRun({ root, excluded, scope, policy, explicitGrant, retryGrant, extension, recovery, operatorRecovery, recoveryInputs, finishBase, finishReference, identityPin, correctionCleared = false, briefLedger, [ownedMarker]: markerHeld = false }) {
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
    checkRecoveryLedger(root, change, operatorRecovery);
    const effective = reviewRecovery(operatorRecovery, scope,
      extensionCaps(policy, extension, retained, identity, reservedAt), recoveryInputs, true, finishBase, finishReference);
    checkReservationCaps({ scope, policy, effective, records, settlements, recovery, briefLedger, explicitGrant, schemaVersion });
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
  const commitment = await context.failover?.verify();
  if (commitment) value.failoverCommitment = commitment;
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

export function verifyNativeQualifications(config, expect, admission) {
  const { phaseGrant: grant, explicitGrant, nativeQualification, nativeQualifications } = admission;
  const paired = Boolean(config.secondOpinionReviewer);
  need(paired ? nativeQualification === undefined && Array.isArray(nativeQualifications) &&
    nativeQualifications.length === 2 && expect.secondOpinionRuntime : nativeQualifications === undefined,
  "Invalid ordered native qualifications");
  const cross = config.client === "claude" && config.fallbackReviewer;
  const paid = config.apiKeyFailover;
  need(Boolean(cross) === Boolean(admission.fallbackQualification) &&
    Boolean(paid) === Boolean(admission.apiKeyQualification), "Missing or unexpected failover qualification");
  const stages = paired ? [config, secondConfig(config)] : [config, cross, paid].filter(Boolean);
  for (const [index, stage] of stages.entries()) {
    const terminal = stage === paid;
    const runtime = terminal ? expect.apiKeyFailover.runtime : stage === cross ? expect.fallbackRuntime :
      index ? expect.secondOpinionRuntime : expect.runtime;
    const qualification = paired ? nativeQualifications[index] : terminal ? admission.apiKeyQualification :
      index ? admission.fallbackQualification : nativeQualification;
    const staticAgy = (paired || config.schemaVersion === 4) && stage.client === "agy";
    const requiresQualification = expect.schemaVersion === 2 && (staticAgy || stage.authentication ||
      stage.client === "grok" && stage.proofLevel === "receipt-only" && stage.packetConcurrency > 1);
    if (paired && !requiresQualification) need(qualification === null, "Unexpected native qualification");
    if (requiresQualification || (paired ? qualification !== null : qualification !== undefined)) {
      fields(qualification, ["schemaVersion", "kind", "reference", "accountReference", "verified",
        "runtimeSha256", "configurationSha256", "proofLevel", ...(paired ? ["authenticationSha256"] : []), ...(staticAgy ? ["commandDenial"] : []), ...(terminal ? ["maxBudgetUsd", "authenticationMode"] : [])],
      "private native reviewer qualification");
      const { schemaVersion, kind, verified, reference, accountReference,
        runtimeSha256, configurationSha256, proofLevel } = qualification;
      need(schemaVersion === 1 && kind === "native-reviewer-qualification" &&
        verified === true && text(reference) && text(accountReference) &&
        reference !== grant?.reference && reference !== explicitGrant?.reference &&
        runtimeSha256 === jsonHash(runtime) && configurationSha256 === expect.configurationSha256 &&
        (!paired || qualification.authenticationSha256 === jsonHash(stage.authentication ?? null)) &&
        proofLevel === (expect.proofLevel ?? "whole-file-read"),
      "Native reviewer qualification differs from the exact host, runtime, account or proof level");
      if (terminal) need(qualification.authenticationMode === "api-key" &&
        qualification.maxBudgetUsd === paid.maxBudgetUsd && runtime.authenticationMode === "api-key" &&
        qualification.reference !== nativeQualification?.reference &&
        qualification.accountReference !== nativeQualification?.accountReference &&
        qualification.accountReference !== admission.fallbackQualification?.accountReference &&
        qualification.reference !== admission.fallbackQualification?.reference, "Invalid paid qualification");
      if (staticAgy) verifyAgyCommandDenial(stage, qualification.commandDenial);
    }
  }
}

async function verifyReviewSpend(admission, { file, policy, request, expect, prepared, config, excluded, extensionFiles, transport }) {
  const standalone = request.standalone === true;
  const paid = config.apiKeyFailover;
  if (paid || config.fallbackReviewer) need(policy?.fallbackAllowed === true, "Reviewer fallback not adopted");
  need(paid || admission.failoverCommitment === undefined, "Unexpected failover commitment");
  fields(admission, ["schemaVersion", "configurationSha256", "ledger", "phase", ...(standalone ? [] : ["phaseGrant"])],
    "trusted review admission", ["mode", "caps", "explicitGrant", "retryGrant", "recovery", "nativeQualification", "nativeQualifications", "concurrencyQualification", "budget", "tokenQualification",
      "fallbackQualification", "apiKeyQualification", "failoverCommitment", "operatorRecovery"]);
  const { phase, ledger, phaseGrant: grant, explicitGrant, retryGrant, recovery,
    configurationSha256: hostPin } = admission;
  const { mode, worker: { identity: { plan, planDigest }, authority: workerAuthority } } = request;
  need(admission.schemaVersion === (policy?.budget || standalone ? 2 : 1) && digest(hostPin) &&
    hostPin === expect.configurationSha256, "Trusted host.json configuration pin mismatch");
  need(mode === "approach" ? phase === "planning" : ["execution", "finish"].includes(phase),
    "Review purpose differs from its authorized phase");
  checkConcurrencyQualification(request, expect, config, admission.concurrencyQualification, admission);
  await protectedLedger(ledger, excluded);
  verifyNativeQualifications(config, expect, admission);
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
  // Legacy phase grants and scope digests predate ledgerIdentity. Pin the
  // recovery root independently without changing those historical formats.
  const rootPin = budget || admission.operatorRecovery ? await ledgerIdentity(ledger, excluded) : undefined;
  const identityPin = budget ? rootPin : undefined;
  const scope = reviewSpendScope(request, expect, prepared, config, admission, budget, identityPin);
  const { operatorRecovery } = admission;
  const recoveryInputs = request.worker.identity.inputs;
  const finishBase = phase === "finish" ? request.snapshot.base : undefined;
  const finishReference = phase === "finish" ? request.policy?.finishReference : undefined;
  let assessmentCharges;
  checkRecoveryLedger(ledger, scope.change, operatorRecovery);
  if (operatorRecovery) {
    need(!standalone && !extensionFiles && !recovery &&
      operatorRecovery.trust.policy.parent === request.policy.parent &&
      operatorRecovery.trust.policy.ledgerIdentity === rootPin &&
      (mode !== "candidate" || request.worker.identity.candidate === scope.target),
    "Wrong recovery ledger, candidate, parent or competing authority");
    const effective = reviewRecovery(operatorRecovery, scope, authority, recoveryInputs, true, finishBase, finishReference);
    if (effective.integratedBase) {
      const { workspace } = request.worker.identity;
      git(workspace, "merge-base", "--is-ancestor", finishBase, scope.target);
      const baseTree = tree(workspace, finishBase);
      const targetTree = tree(workspace, scope.target);
      const additions = request.snapshot.archiveEvidence ?? request.attachments ?? {};
      const logical = relocatedPlan({ change: scope.change, targetTree, baseTree, frozenTree: baseTree,
        predecessor: () => baseTree, additions: (name, entry) =>
          Object.hasOwn(additions, name) && additions[name] === hash(git(workspace, "cat-file", "blob", entry.oid)) });
      need(logical !== targetTree, "Closure review requires an archive-only successor");
    }
    assessmentCharges = effective.assessmentCharges;
  }
  checkCharterBinding(operatorRecovery, request.snapshot.record, recoveryInputs);
  if (paid) {
    need(separate(ledger, paid.authentication.envFile), "Credential overlaps review ledger");
    const commitments = await retainedCommitments(ledger, scope.change, excluded);
    const prior = commitments.at(-1) ?? null;
    need(equal(prior, admission.failoverCommitment ?? null), "Stale USD failover admission");
    await failoverLedger({ root: ledger, scope, excluded, identityPin, assessmentCharges, operatorRecovery }, paid, prior, false, commitments);
  }
  const isExecution = checkReviewGrants({ expect, authority, standalone, grant, identityPin, scope, request, mode, phase,
    executionReference, explicitGrant, retryGrant, extensionFiles });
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
  return { root: ledger, excluded, scope, ...(operatorRecovery && { operatorRecovery, recoveryInputs, assessmentCharges, finishBase, finishReference }), policy: authority, explicitGrant, retryGrant, recovery,
    ...(paid && { paid, prior: admission.failoverCommitment ?? null }),
    ...((config.secondOpinionReviewer || paid || admission.fallbackQualification) && { pairedReservation: { scopeSha256: scope.scopeSha256,
      qualifications: qualificationDigests(admission), ...(identityPin && { identityPin, budget }) } }),
    correctionCleared: mode === "approach" && request.snapshot?.correction === null,
    extension, tokenLimits, identityPin: rootPin, briefLedger, ledgerIdentity: identity ?? rootPin };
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
  if (expect.secondOpinionRuntime) runtimes.push(expect.secondOpinionRuntime);
  const limits = value.tokenQualification?.runtimes;
  need(Array.isArray(limits) && limits.length === runtimes.length,
    "Admission token limits do not cover the pinned runtimes");
  const bindRuntime = (record, runtime) => bind(record, "runtimeSha256", jsonHash(runtime));
  admission.tokenQualification = { ...value.tokenQualification,
    runtimes: runtimes.map((runtime, index) => bindRuntime(limits[index], runtime)) };
  if (expect.secondOpinionRuntime) {
    need(Array.isArray(value.nativeQualifications) && value.nativeQualifications.length === 2,
      "Missing ordered native qualifications");
    const stages = [context.config, secondConfig(context.config)];
    admission.nativeQualifications = value.nativeQualifications.map((record, index) => record === null ? null :
      bind(bind(bindRuntime(record, runtimes[index]), "configurationSha256", expect.configurationSha256),
        "authenticationSha256", jsonHash(stages[index].authentication ?? null)));
  }
  if (value.nativeQualification !== undefined) admission.nativeQualification = bindRuntime(value.nativeQualification, runtime);
  const concurrency = value.concurrencyQualification;
  if (concurrency !== undefined) {
    if (expect.secondOpinionRuntime) {
      need(Array.isArray(concurrency) && concurrency.length === 2, "Expected two ordered concurrency qualifications");
      admission.concurrencyQualification = concurrency.map((record, index) =>
        bind(bindRuntime(record, runtimes[index]), "configurationSha256", expect.configurationSha256));
    } else admission.concurrencyQualification = bindRuntime(concurrency, runtime);
  }
  const ledgerExcluded = [...excluded, file, template, ...(costControl ? [costControl] : [])];
  for (const [field, stage] of [["fallbackQualification", fallbackRuntime], ["apiKeyQualification", expect.apiKeyFailover?.runtime]]) {
    if (value[field]) admission[field] = bind(bindRuntime(value[field], stage), "configurationSha256", expect.configurationSha256);
  }
  if (context.config.apiKeyFailover) {
    await protectedLedger(admission.ledger, ledgerExcluded);
    const prior = (await retainedCommitments(admission.ledger, context.request.worker.identity.change, ledgerExcluded)).at(-1) ?? null;
    need(value.failoverCommitment === undefined || equal(prior, value.failoverCommitment), "Stale USD failover template");
    if (prior) admission.failoverCommitment = prior;
  }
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
    effective = reviewRecovery(spend.operatorRecovery, spend.scope, effective, spend.recoveryInputs, true, spend.finishBase, spend.finishReference);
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

// Primary settlements are the immutable cross-run witness. The active marker
// serializes runs, while the queue below serializes concurrent packet updates.
async function retainedCommitments(root, change, excluded) {
  const directory = path.join(root, change);
  try { await lstat(directory); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return [];
  }
  await changeLedger(root, change, excluded);
  const names = await readdir(directory);
  validLedgerNames(names);
  const records = await retainedReservations(directory, names, change);
  const settlements = await retainedSettlements(directory, names, records);
  need(records.length === settlements.size, unsettledReview);
  return [...settlements.values()].map(item => item.failoverCommitment).filter(Boolean)
    .sort((left, right) => left.sequence - right.sequence);
}

export async function failoverLedger(spend, caps, prior, active = true, commitments = []) {
  const { root, excluded, identityPin, scope } = spend;
  const { change, attempt, requestSha256, configurationSha256 } = scope;
  const { maxBudgetUsd, maxRunUsd, maxChangeUsd } = caps;
  const amount = usdMicros(maxBudgetUsd);
  const assessmentUsd = !spend.operatorRecovery && spend.assessmentCharges === undefined ? 0 : spend.assessmentCharges?.usdMicros;
  need(Number.isSafeInteger(assessmentUsd) && assessmentUsd >= 0, "Invalid assessment USD charge");
  const held = spend.operatorRecovery?.held;
  const changeLimit = Math.min(usdMicros(maxChangeUsd), held?.limits.usdMicros ?? Infinity);
  const runId = jsonHash([change, attempt, requestSha256]);
  const binding = { change, attempt, requestSha256, configurationSha256, runId, maxBudgetUsd, maxRunUsd, maxChangeUsd };
  const id = jsonHash(change);
  const directory = path.join(root, ".failover-" + id);
  const anchor = path.join(root, ".failover-anchor-" + id + ".json");
  const marker = runMarker(root, change);
  const markerPin = active && await ledgerIdentity(marker, excluded);
  const invalid = "Unverified USD failover history";
  let head = prior;
  const absent = async file => {
    try { await lstat(file); return false; }
    catch (error) { if (error.code === "ENOENT") return true; throw error; }
  };
  const verify = async () => {
    await checkLedgerPin(root, excluded, identityPin);
    need(active ? await ledgerIdentity(marker, excluded) === markerPin : await absent(marker), unsettledReview);
    if (!head) {
      need(await absent(directory) && await absent(anchor), invalid);
      return null;
    }
    const identity = await ledgerIdentity(directory, excluded);
    const anchorInfo = await lstat(anchor, { bigint: true });
    need(head.identity === identity && reviewLedgerIdentity(anchor, anchorInfo) === head.anchorIdentity &&
      anchorInfo.nlink === 1n && privatePath(anchor) &&
      (await readClosed(anchor, 4096)).equals(jsonBytes(head.payload)), invalid);
    const names = (await readdir(directory)).sort();
    need(names.length === head.sequence && names.length <= maximumEntries * maximumInvocations(), invalid);
    let previous = null;
    let committed = 0;
    let prefix = 0;
    const pending = new Map();
    const runTotals = new Map();
    for (const [index, name] of names.entries()) {
      need(name === String(index + 1).padStart(9, "0") + ".json", invalid);
      const file = path.join(directory, name);
      const bytes = await readClosed(file, 4096, true);
      const entry = parseStrictJson(bytes);
      need(privatePath(file) && entry.change === change && entry.previous === previous &&
        bytes.equals(jsonBytes(entry)), invalid);
      verifyFailoverEntry(entry, index + 1, pending);
      const { runId, deltaMicros } = entry;
      const total = (runTotals.get(runId) ?? 0) + deltaMicros;
      need(total >= 0 && total <= usdMicros(entry.maxRunUsd), invalid);
      runTotals.set(runId, total);
      committed += deltaMicros;
      need(committed <= usdMicros(entry.maxChangeUsd), invalid);
      previous = jsonHash([hash(bytes), reviewLedgerIdentity(file, await lstat(file, { bigint: true }))]);
      while (commitments[prefix]?.sequence === entry.sequence) {
        const witness = commitments[prefix++];
        need(witness.identity === identity && witness.failoverLedgerDigest === previous &&
          witness.committedSpendMicros === committed, invalid);
      }
    }
    need(prefix === commitments.length && committed === head.committedSpendMicros && previous === head.failoverLedgerDigest && head.payload.failoverLedgerDigest === previous &&
      head.payload.committedSpendMicros === head.committedSpendMicros, invalid);
    return head;
  };
  await verify();
  let queue = Promise.resolve();
  let runMicros = 0;
  const packets = new Map();
  const update = (packet, telemetry, freeAttemptsSha256) => {
    const operation = queue.then(async () => {
      need(active && positive(packet), invalid);
      await verify();
      need(telemetry !== undefined || digest(freeAttemptsSha256), "Missing free-stage evidence");
      const reservationId = jsonHash([runId, packet]);
      let delta = amount;
      const settlement = telemetry !== undefined;
      if (settlement) {
        need(packets.has(packet), invalid);
        const actual = telemetry?.state === "present" ? telemetry.usdMicros : amount;
        need(Number.isSafeInteger(actual) && actual >= 0 && actual <= amount, invalid);
        if (packets.get(packet) !== null) {
          need(packets.get(packet) === actual, "Conflicting USD settlement");
          return head;
        }
        delta = actual - amount;
      } else {
        need(!packets.has(packet), "Duplicate USD reservation");
        // The failover ledger is cumulative. Never add its original balance twice.
        const ordinary = Math.max(head?.committedSpendMicros ?? 0,
          (held?.usage.usdMicros ?? 0) + (held?.held.usdMicros ?? 0));
        if (runMicros + amount > usdMicros(maxRunUsd) ||
            ordinary + assessmentUsd + amount > changeLimit) {
          throw Object.assign(new Error("USD failover budget exhausted"), { code: "USD_CAP" });
        }
      }
      if (!head) await privateDirectory(directory);
      const identity = await ledgerIdentity(directory, excluded);
      const sequence = (head?.sequence ?? 0) + 1;
      const record = { ...binding, packet, reservationId, sequence,
        ...(!settlement && { freeAttemptsSha256 }), kind: settlement ? "settlement" : "reservation",
        previous: head?.failoverLedgerDigest ?? null, deltaMicros: delta };
      const bytes = jsonBytes(record);
      const file = path.join(directory, String(sequence).padStart(9, "0") + ".json");
      await writeClosed(file, bytes, true);
      await syncDirectory(directory);
      const failoverLedgerDigest = jsonHash([hash(bytes), reviewLedgerIdentity(file, await lstat(file, { bigint: true }))]);
      const committedSpendMicros = (head?.committedSpendMicros ?? 0) + delta;
      const payload = { change, sequence, identity, failoverLedgerDigest, committedSpendMicros };
      const temporary = path.join(marker, "next-anchor.json");
      // A Windows read-only destination cannot be atomically replaced.
      await writeClosed(temporary, jsonBytes(payload));
      await renameRecordsFile(temporary, anchor);
      await syncDirectory(root);
      const anchorIdentity = reviewLedgerIdentity(anchor, await lstat(anchor, { bigint: true }));
      head = { sequence, identity, anchorIdentity, committedSpendMicros, failoverLedgerDigest, payload };
      runMicros += delta;
      packets.set(packet, settlement ? amount + delta : null);
      return verify();
    });
    queue = operation.catch(() => {});
    return operation;
  };
  return { verify, reserve: (packet, proof) => update(packet, undefined, proof), settle: (packet, telemetry) => update(packet, telemetry) };
}
