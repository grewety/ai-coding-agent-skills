import { privatePath } from "./agent-configuration.mjs";
// Trusted host ledger. A successfully claimed entry is never released or reused.
import path from "node:path";
import { createPublicKey, randomUUID, verify } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, rmdir, readdir, link, unlink } from "node:fs/promises";
import { absolute, digest, equal, fields, hash, jsonBytes, need, parseStrictJson, protectedParent, readJson, separate, maxPackets, sha, text } from "./review-inputs.mjs";
import { reviewAuthority, reviewBudget, reviewPacketCount, reviewPacketLimit, reviewRunTokenReservation, usdMicros, chargedTokens, reviewLedgerIdentity, reviewLedgerAnchor, briefLedgerBinding } from "./low-touch-policy.mjs";
import { verifyAgyCommandDenial } from "./review-direct-adapters.mjs";
import { trustedJson } from "./review-preflight.mjs";
import { readClosed, safePath, writeClosed } from "./worker-handoff.mjs";

const maximumEntries = 1024;
const maximumInvocations = maxPackets * 2 + 1;
const settlementLimit = 4096 + maximumInvocations * 512;
const ownedMarker = Symbol("owned review marker");
const scopeFields = ["change", "phase", "purpose", "target", "requestSha256", "exportSha256", "configurationSha256",
  "attempt", "scopeSha256", "invocations"];
const accountingFields = (scope) => scope.budget
  ? ["budget", "citationPriorStatus", ...(scope.budget.mode === "tokens" ? ["upperTokens"] : []),
    ...(scope.tokenInvocations === undefined ? [] : ["tokenInvocations"])]
  : ["upperUsdMicros"];
const reservationFields = (scope) => [...scopeFields, ...accountingFields(scope)];
const sameScope = (left, right) => reservationFields(right).every((name) => equal(left[name], right[name]));
const positive = (value) => Number.isSafeInteger(value) && value > 0;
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
  const packets = (budget && request.packetRetry?.packets) || prepared.manifest.packets.map((_packet, index) => index + 1);
  const fallback = Boolean(config.fallbackReviewer);
  const invocations = packets.length * (fallback ? 2 : 1) + (expect.schemaVersion === 2 ? 0 : 1);
  const target = request.mode === "candidate" ? request.snapshot.target :
    hash(jsonBytes({ inputs: identity.inputs, modes: request.policy?.planningModes }));
  const reservation = budget ? {
    budget, citationPriorStatus: request.snapshot?.citationPrior?.statusSha256 ?? null,
    ...(budget.mode === "tokens" || fallback ? { tokenInvocations: { packets, fallback } } : {}),
    ...(budget.mode === "tokens" ? { upperTokens: reviewRunTokenReservation(budget, invocations, packets.length) } : {}),
  } : { upperUsdMicros: invocations * usdMicros(config.maxBudgetUsd) };
  need(budget || positive(reservation.upperUsdMicros), "Unproved full review cost");
  return { change: identity.change, phase: admission.phase, purpose: request.mode, target,
    requestSha256: expect.requestSha256, exportSha256: expect.exportSha256, configurationSha256: expect.configurationSha256,
    attempt: identity.attempt, scopeSha256: hash(jsonBytes({ authority, acceptance, scope, nonGoals, fileAcceptance: request.fileAcceptance,
      ...(identityPin ? { ledgerIdentity: identityPin, budget } : {}),
      ...(admission.tokenQualification ? { tokenQualificationSha256: hash(jsonBytes(admission.tokenQualification)) } : {}),
      ...(admission.nativeQualification ? { nativeQualificationSha256: hash(jsonBytes(admission.nativeQualification)) } : {}),
      ...(admission.concurrencyQualification ? { concurrencyQualificationSha256: hash(jsonBytes(admission.concurrencyQualification)) } : {}),
      ...(expect.explicit ? { explicit: expect.explicit, generator: expect.generator } : {}),
      ...(expect.schemaVersion === 2 ? { reviewer: expect.runtime, ...(expect.proofLevel ? { proofLevel: expect.proofLevel } : {}) } : {}) })),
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

const extensionName = (reference) => "extension-" + hash(jsonBytes(reference)) + ".json";
const spendCaps = (policy) => ({ maxReviews: policy.maxReviews,
  ...(policy.budget ? policy.budget.mode === "tokens" ? { maxChangeTokens: policy.budget.maxChangeTokens } : {} :
    { maxTotalUsd: policy.maxTotalUsd }),
  ...(reviewPacketLimit(policy) === undefined ? {} : { maxPackets: reviewPacketLimit(policy) }) });
// Historical grants did not sign a packet cap. Their existing spend and count
// authority remains valid, but they cannot change packet authority.
const signedBase = (base, grant) => {
  const { maxPackets, ...historical } = base;
  return Object.hasOwn(grant.baseCaps, "maxPackets") ? base : historical;
};
const planFields = ["change", "plan", "planDigest", "policyRevision", "approvalReference", "executionReference"];
const timestamp = (value) => {
  const milliseconds = typeof value === "string" ? Date.parse(value) : NaN;
  need(Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value, "Invalid review extension timestamp");
  return milliseconds;
};

export async function ledgerIdentity(directory, excluded) {
  await protectedLedger(directory, excluded);
  return reviewLedgerIdentity(directory, await lstat(directory, { bigint: true }));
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
    await mkdir(directory, { mode: 0o700 });
    retained = { change, identity: await ledgerIdentity(directory, excluded) };
    await writeClosed(anchor, jsonBytes(retained), true);
    await syncDirectory(root);
  }
  const identity = await ledgerIdentity(directory, excluded);
  need(equal(retained, { change, identity }) && (!pin || identity === pin), "Review change ledger identity changed");
  return identity;
}

function verifyExtension(envelope, publicKey) {
  fields(envelope, ["grant", "signature"], "signed review extension");
  const { grant, signature } = envelope;
  fields(grant, ["schemaVersion", "kind", "reference", ...planFields, "ledgerIdentity", "baseCaps", "caps",
    "validFrom", "expiresAt"], "review extension grant");
  need([1, 2].includes(grant.schemaVersion) && grant.kind === "review-budget-extension" &&
    typeof grant.reference === "string" && /^[!-~]{1,256}$/.test(grant.reference) &&
    text(grant.change) && sha(grant.plan) && digest(grant.planDigest) && sha(grant.policyRevision) &&
    text(grant.approvalReference) && text(grant.executionReference) && digest(grant.ledgerIdentity),
  "Invalid review extension identity");
  const from = timestamp(grant.validFrom);
  const until = timestamp(grant.expiresAt);
  need(from < until, "Invalid review extension validity window");
  const capFields = ["maxReviews", ...(grant.schemaVersion === 1 ? ["maxTotalUsd"] :
    Object.hasOwn(grant.baseCaps ?? {}, "maxChangeTokens") ? ["maxChangeTokens"] : []),
    ...(Object.hasOwn(grant.baseCaps ?? {}, "maxPackets") ? ["maxPackets"] : [])];
  fields(grant.baseCaps, capFields, "review extension base caps");
  fields(grant.caps, [], "review extension caps", capFields);
  need(Object.keys(grant.caps).length > 0, "Invalid review extension caps");
  for (const field of capFields) {
    const valid = field === "maxTotalUsd" ? usdMicros : positive;
    need(valid(grant.baseCaps[field]), "Invalid review extension base cap");
    if (Object.hasOwn(grant.caps, field)) need(valid(grant.caps[field]) && grant.caps[field] > grant.baseCaps[field],
      "Review extension must raise the signed lower cap");
  }
  need(typeof publicKey === "string" && /^[A-Za-z0-9+/]{59}=$/.test(publicKey), "Invalid operator verification key");
  const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
  need(key.asymmetricKeyType === "ed25519" && key.export({ type: "spki", format: "der" }).toString("base64") === publicKey,
    "Expected canonical Ed25519 operator verification key");
  need(typeof signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    Buffer.from(signature, "base64").toString("base64") === signature &&
    verify(null, jsonBytes(grant), key, Buffer.from(signature, "base64")), "Invalid review extension signature");
  return grant;
}

function extensionCaps(policy, extension, retained, identity, reservedAt) {
  const base = spendCaps(policy);
  const caps = { ...base };
  const samePlan = (grant) => extension?.plan && planFields.every((field) => grant[field] === extension.plan[field]);
  const now = timestamp(reservedAt);
  for (const { envelope: { grant }, keySha256 } of retained) {
    if (!samePlan(grant) || policy.mode === "explicit") continue;
    const applicableBase = signedBase(base, grant);
    need(grant.schemaVersion === (policy.budget ? 2 : 1) &&
      Object.keys(grant.baseCaps).every((key) => applicableBase[key] <= grant.baseCaps[key]) &&
      Object.keys(applicableBase).every((key) => applicableBase[key] <= grant.baseCaps[key]),
      "Review admission caps exceed the retained signed base");
    if (keySha256 !== extension.keySha256 || !equal(applicableBase, grant.baseCaps) ||
      now < timestamp(grant.validFrom) || now >= timestamp(grant.expiresAt)) continue;
    for (const field of Object.keys(grant.caps)) caps[field] = Math.max(caps[field], grant.caps[field]);
  }
  if (extension?.envelope) {
    const { grant } = extension.envelope;
    need(!retained.some((entry) => entry.envelope.grant.reference === grant.reference),
      "Review extension reference was already consumed");
    need(grant.schemaVersion === (policy.budget ? 2 : 1) && samePlan(grant) && grant.ledgerIdentity === identity &&
      equal(signedBase(base, grant), grant.baseCaps),
      "Review extension differs from the exact plan, ledger or applicable base caps");
    need(now >= timestamp(grant.validFrom) && now < timestamp(grant.expiresAt), "Review extension is expired or not yet valid");
    for (const field of Object.keys(grant.caps)) {
      need(grant.caps[field] > caps[field], "Review extension is stale against the current caps");
      caps[field] = grant.caps[field];
    }
  }
  if (!extension?.plan || policy.mode !== "auto-approved") return policy;
  if (caps.maxPackets !== base.maxPackets) {
    const ceiling = reviewPacketLimit(extension.integrated);
    need(positive(ceiling) && caps.maxPackets <= ceiling, "Review packet extension exceeds integrated ceiling");
  }
  if (policy.budget) {
    const { maxChangeTokens, maxReviews, maxPackets } = caps;
    return reviewAuthority(extension.integrated, { phase: "execution",
      budget: { ...policy.budget, ...(maxChangeTokens === undefined ? {} : { maxChangeTokens }),
        ...(maxPackets === undefined ? {} : { maxPackets }) },
      caps: { maxReviews, maxAutoRecoveries: policy.maxAutoRecoveries } });
  }
  return reviewAuthority(extension.integrated, { phase: "execution", caps: { ...caps,
    maxAutoRecoveries: policy.maxAutoRecoveries ?? 3 } });
}

function validLedgerNames(names, extension) {
  need(names.length + Number(Boolean(extension)) < maximumEntries &&
    names.every((name) => /^(?:(?:extension|settlement)-)?[a-f0-9]{64}\.json$/.test(name)),
  "Incomplete or exhausted review ledger");
}

async function retainedReservations(directory, names, change) {
  const records = [];
  for (const name of names.filter((file) => !file.startsWith("extension-") && !file.startsWith("settlement-"))) {
    const record = await readJson(path.join(directory, name), 4096, true);
    fields(record, ["schemaVersion", "mode", ...reservationFields(record), "reservedAt", "grantReference", "retryReference"], "review reservation", ["recovery"]);
    need(reservationName(record) === name && record.change === change && validReservation(record) &&
      ["auto-approved", "explicit"].includes(record.mode) && positive(record.invocations), "Invalid retained review reservation");
    records.push(record);
  }
  return records;
}

async function retainedExtensions(directory, names, records, change, identity) {
  const retained = [];
  for (const name of names.filter((file) => file.startsWith("extension-"))) {
    const bytes = await readClosed(path.join(directory, name), 65536, true);
    const entry = parseStrictJson(bytes);
    fields(entry, ["envelope", "publicKey", "keySha256", "acceptedAt", "attempt"], "retained review extension");
    const grant = verifyExtension(entry.envelope, entry.publicKey);
    const acceptedAt = timestamp(entry.acceptedAt);
    need(bytes.equals(jsonBytes(entry)) && name === extensionName(grant.reference) &&
      grant.change === change && grant.ledgerIdentity === identity &&
      entry.keySha256 === hash(jsonBytes({ publicKey: entry.publicKey })) &&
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
  const root = grant.ledger;
  await protectedLedger(root, excluded);
  // The leading dot keeps this namespace distinct from all per-change ledgers.
  const directory = path.join(root, ".standalone-probes");
  try { await mkdir(directory, { mode: 0o700 }); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  await protectedLedger(directory, excluded);
  await syncDirectory(root);
  const file = path.join(directory, hash(jsonBytes(grant.reference)) + ".json");
  try {
    await writeClosed(file, jsonBytes({ ...grant, reservedAt: new Date().toISOString() }), true);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("Standalone probe authority was already consumed");
    throw error;
  }
  await syncDirectory(directory);
}

export async function withProbeSettlement(spend, run) {
  const { grant, excluded } = spend;
  await protectedLedger(grant.ledger, excluded);
  const marker = path.join(grant.ledger, ".standalone-probe-active");
  try { await mkdir(marker, { mode: 0o700 }); }
  catch (error) {
    if (error.code === "EEXIST") throw new Error("Previous standalone probe settlement is unverified");
    throw error;
  }
  let settled = true;
  try {
    await syncDirectory(grant.ledger);
    await claimProbeRun(spend);
    settled = false;
    const result = await run();
    settled = result.settled === true;
    return result;
  } finally {
    if (settled) {
      await rmdir(marker);
      await syncDirectory(grant.ledger);
    }
  }
}

export async function withDirectReviewSettlement(spend, run) {
  const { root, scope, excluded } = spend;
  await protectedLedger(root, excluded);
  const marker = path.join(root, ".direct-review-" + hash(jsonBytes(scope.change)));
  try {
    await mkdir(marker, { mode: 0o700 });
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("Previous Direct-CLI process settlement is unverified");
    throw error;
  }
  let remove = true;
  try {
    await syncDirectory(root);
    await claimReviewRun({ ...spend, [ownedMarker]: true });
    remove = false;
    const result = await run();
    if (result.settled === true) {
      await settleReviewRun(spend, result);
      remove = true;
    }
    return result;
  } finally {
    // Interrupted or unproved settlements leave the marker for operator disposition.
    if (remove) {
      await rmdir(marker);
      await syncDirectory(root);
    }
  }
}

export async function claimReviewRun({ root, excluded, scope, policy, explicitGrant, retryGrant, extension, recovery, identityPin, correctionCleared = false, briefLedger, [ownedMarker]: markerHeld = false }) {
  await protectedLedger(root, excluded);
  need(!identityPin || await ledgerIdentity(root, excluded) === identityPin, "Review admission ledger identity changed");
  need(Number.isSafeInteger(scope.invocations) && scope.invocations > 0 && (!scope.budget || scope.invocations <= maximumInvocations), "Invalid review reservation packet count");
  need(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(scope.change) && scope.change.length <= 200, "Invalid review ledger change");
  const directory = path.join(root, scope.change);
  const changePin = scope.budget ? await changeLedger(root, scope.change, excluded, {
    provision: !extension?.envelope && !briefLedger, pin: briefLedger?.identity,
  }) : undefined;
  if (!scope.budget && !extension?.envelope) {
    try { await mkdir(directory, { mode: 0o700 }); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  await protectedLedger(directory, excluded);
  await syncDirectory(root);
  const lock = path.join(directory, "lock");
  try { await mkdir(lock, { mode: 0o700 }); }
  catch { throw new Error("Review ledger reservation is busy or unsettled"); }
  try {
    if (changePin) await changeLedger(root, scope.change, excluded, { pin: changePin });
    const names = (await readdir(directory)).filter((name) => name !== "lock");
    validLedgerNames(names, extension?.envelope);
    const records = await retainedReservations(directory, names, scope.change);
    need(records.every((entry) => entry.schemaVersion === (scope.budget ? 2 : 1) &&
      entry.budget?.mode === scope.budget?.mode), "Ledger accounting mode differs from the authorized budget");
    const settlements = new Map();
    for (const name of names.filter((name) => name.startsWith("settlement-"))) {
      const bytes = await readClosed(path.join(directory, name), settlementLimit, true);
      const entry = parseStrictJson(bytes);
      const record = records.find((item) => settlementName(item) === name);
      validateSettlement(entry, record);
      need(bytes.equals(jsonBytes(entry)) && !settlements.has(record.attempt), "Invalid retained review settlement");
      settlements.set(record.attempt, entry);
    }
    for (const record of records.filter((entry) => entry.recovery)) {
      const recovery = record.recovery;
      fields(recovery, ["kind", "priorAttempt", "diagnostic", "statusSha256", "verified"], "retained automatic recovery");
      const prior = records.find((entry) => entry.attempt === recovery.priorAttempt);
      need(record.mode === "auto-approved" && recovery.verified === true && prior && prior.attempt !== record.attempt &&
        prior.change === record.change && prior.phase === record.phase && prior.purpose === record.purpose &&
        timestamp(prior.reservedAt) <= timestamp(record.reservedAt) &&
        settlements.get(prior.attempt)?.statusSha256 === recovery.statusSha256 &&
        (["framing-retry", "transport-retry"].includes(recovery.kind) &&
          ["invalid-receipt", "invalid-native-output", "timeout", "upstream-rate-limited", "upstream-overloaded", "client-failed"].includes(recovery.diagnostic) ||
         recovery.kind === "cycle1-baseline-reset" && record.purpose === "approach" && prior.target === record.target),
      "Invalid retained automatic recovery");
    }
    if (briefLedger) {
      const accounted = records.filter((entry) => entry.phase === "planning").reduce((total, entry) =>
        total + ((entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens), 0);
      need(Number.isSafeInteger(accounted) && accounted === briefLedger.tokens, "Brief planning charges or holds differ from the bound ledger");
    }
    const extensionNames = names.filter((name) => name.startsWith("extension-"));
    const identity = extensionNames.length || extension?.envelope ? await ledgerIdentity(directory, excluded) : null;
    const retained = await retainedExtensions(directory, extensionNames, records, scope.change, identity);
    need(!extension?.envelope || (policy.mode === "auto-approved" && scope.phase === "execution" &&
      scope.purpose === "candidate" && records.length > 0), "Review extension requires an existing ledger and automatic candidate execution");
    if (extension?.envelope) {
      verifyExtension(extension.envelope, extension.publicKey);
      need(extension.keySha256 === hash(jsonBytes({ publicKey: extension.publicKey })), "Operator verification key pin mismatch");
    }
    const extensionReference = extension?.envelope?.grant.reference;
    need(!extensionReference ||
      !records.some(({ grantReference, retryReference }) => [grantReference, retryReference].includes(extensionReference)),
    "Review extension reference was already consumed as run authority");
    const runReferences = [explicitGrant?.reference, retryGrant?.reference];
    need(!retained.some(({ envelope }) => runReferences.includes(envelope.grant.reference)),
      "Run authority cannot reuse a retained review extension reference");
    need(!records.some(({ attempt }) => attempt === scope.attempt), "Review reservation already redeemed");
    const repeated = records.some(({ purpose, target }) => purpose === scope.purpose && target === scope.target);
    if (recovery !== undefined) {
      fields(recovery, ["kind", "priorAttempt", "diagnostic", "statusSha256", "verified"], "automatic recovery");
      const prior = records.find((entry) => entry.attempt === recovery.priorAttempt);
      const settlement = settlements.get(recovery.priorAttempt);
      need(policy.mode === "auto-approved" && !retryGrant && recovery.verified === true && digest(recovery.statusSha256) &&
        prior && prior.change === scope.change && prior.phase === scope.phase && prior.purpose === scope.purpose &&
        settlement?.statusSha256 === recovery.statusSha256 &&
        (["framing-retry", "transport-retry"].includes(recovery.kind) &&
          ["invalid-receipt", "invalid-native-output", "timeout", "upstream-rate-limited", "upstream-overloaded", "client-failed"].includes(recovery.diagnostic) ||
         recovery.kind === "cycle1-baseline-reset" && scope.purpose === "approach" && correctionCleared === true &&
          prior.target === scope.target), "Invalid automatic review recovery");
      if (!markerHeld) {
        // A present marker represents an unverified process tree.
        let active = true;
        try { await lstat(path.join(root, ".direct-review-" + hash(jsonBytes(scope.change)))); }
        catch (error) { if (error.code === "ENOENT") active = false; else throw error; }
        need(!active, "Previous Direct-CLI process settlement is unverified");
      }
    }
    if ((repeated && !recovery) || retryGrant !== undefined) {
      verifyGrant(retryGrant, "contained-review-retry", scope);
      need(retryGrant.reference !== explicitGrant?.reference &&
        !records.some(({ grantReference, retryReference }) => [grantReference, retryReference].includes(retryGrant.reference)),
      "Retry authority was already consumed");
    }
    const reservedAt = new Date().toISOString();
    need(Boolean(policy.budget) === Boolean(scope.budget), "Reservation accounting differs from authority");
    const effective = extensionCaps(policy, extension, retained, identity, reservedAt);
    if (reviewPacketLimit(effective) !== undefined) {
      const packets = records.reduce((sum, entry) => sum + reviewPacketCount(entry), reviewPacketCount(scope));
      need(Number.isSafeInteger(packets) && withinPacketAllowance(effective, packets), "Review packet cap exceeded");
    }
    if (scope.budget) {
      const priorRuns = records.filter((entry) => entry.purpose === scope.purpose);
      const superseded = new Set(priorRuns.filter(({ attempt }) => {
        const settlement = settlements.get(attempt);
        return settlement?.openCitations || settlement?.citationResolved;
      }).map(({ citationPriorStatus }) => citationPriorStatus));
      const unresolved = priorRuns.map(({ attempt }) => settlements.get(attempt))
        .filter((entry) => entry?.openCitations && !superseded.has(entry.statusSha256));
      need(unresolved.length ? unresolved.every(({ statusSha256 }) => statusSha256 === scope.citationPriorStatus) :
        scope.citationPriorStatus === null,
        "An unresolved citation requires a review bound to its retained evidence");
      need((scope.budget.mode !== "tokens" || scope.tokenInvocations) && equal(scope.budget, policy.budget) && validReservation({ ...scope, schemaVersion: 2 }),
        "Review reservation differs from authorized budget");
      const rounds = records.filter((entry) => !entry.recovery && entry.phase === scope.phase && entry.purpose === scope.purpose);
      need(recovery || rounds.length < effective.budget.maxRounds,
        "Review round cap reached. Seek a cross-family second opinion or an operator Decision Card for unresolved findings.");
      const recoveries = records.filter((entry) => entry.recovery).length;
      need(recovery ? recoveries < effective.maxAutoRecoveries : records.length - recoveries < effective.maxReviews,
        "Review count cap exceeded");
      if (scope.budget.mode === "tokens") {
        const used = records.reduce((sum, entry) => sum + ((entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens),
          scope.upperTokens);
        need(positive(used) && used <= Math.min(effective.budget.maxChangeTokens, briefLedger?.maxChangeTokens ?? Infinity), "Review change token cap exceeded");
      }
    }
    if (policy.mode === "explicit") {
      verifyGrant(explicitGrant, "contained-review-single-run", scope);
      need(!records.some(({ grantReference, retryReference }) => [grantReference, retryReference].includes(explicitGrant.reference)),
        "Single-run authority was already consumed");
    } else if (!scope.budget) {
      const automatic = records.filter(({ mode }) => mode === "auto-approved");
      let total = scope.upperUsdMicros;
      for (const entry of automatic) {
        total += settlements.get(entry.attempt)?.settledUsdMicros ?? entry.upperUsdMicros;
        need(Number.isSafeInteger(total), "Review ledger cost overflow");
      }
      need((recovery ? automatic.filter((entry) => entry.recovery).length < (effective.maxAutoRecoveries ?? 3) :
        automatic.filter((entry) => !entry.recovery).length < effective.maxReviews) && total <= effective.limitMicros,
      "Automatic review count or cost cap exceeded");
    }
    const record = { schemaVersion: scope.budget ? 2 : 1, mode: policy.mode, ...scope, reservedAt,
      grantReference: explicitGrant?.reference ?? null, retryReference: retryGrant?.reference ?? null,
      ...(recovery ? { recovery } : {}) };
    const file = path.join(directory, reservationName(record));
    const temporary = path.join(lock, "reservation");
    const bytes = jsonBytes(record);
    await writeClosed(temporary, bytes, true);
    if (extension?.envelope) {
      const staged = path.join(lock, "extension");
      const { envelope, publicKey, keySha256 } = extension;
      await writeClosed(staged, jsonBytes({ envelope, publicKey, keySha256, acceptedAt: reservedAt, attempt: scope.attempt }), true);
      await link(staged, path.join(directory, extensionName(envelope.grant.reference)));
      await syncDirectory(directory);
      await unlink(staged);
    }
    await link(temporary, file); // No replacement or replay.
    await unlink(temporary);
    await syncDirectory(directory);
    return { file, sha256: hash(bytes), scope, mode: policy.mode };
  } finally {
    // A partial reservation or crash deliberately retains the lock and blocks resume.
    await rmdir(lock);
    await syncDirectory(directory);
  }
}

const reservationName = (record) => hash(jsonBytes([record.change, record.attempt])) + ".json";
const settlementName = (record) => "settlement-" + reservationName(record);

export function tokenLaunchIdentity({ packet, session, fallback }) {
  return { packet, session, ...(fallback ? { fallback: fallback.session } : {}) };
}

function validateSettlement(entry, record) {
  if (record?.budget) {
    const tokens = record.budget.mode === "tokens";
    fields(entry, ["schemaVersion", "attempt", "requestSha256", "statusSha256", "settledAt", "openCitations", "citationResolved",
      ...(tokens ? ["chargedTokens", "telemetry", ...(record.tokenInvocations ? ["launches"] : [])] : [])], "versioned review settlement");
    need(entry.schemaVersion === 2 && entry.attempt === record.attempt && entry.requestSha256 === record.requestSha256 &&
      digest(entry.statusSha256) && typeof entry.openCitations === "boolean" && typeof entry.citationResolved === "boolean" &&
      (!entry.citationResolved || record.citationPriorStatus !== null && !entry.openCitations) && (!tokens || (record.tokenInvocations ?
        chargedTokens(record, entry.telemetry, entry.launches) === entry.chargedTokens :
        Number.isSafeInteger(entry.chargedTokens) && entry.chargedTokens >= 0 && entry.chargedTokens <= record.upperTokens)),
    "Invalid retained versioned review settlement");
    timestamp(entry.settledAt);
    return;
  }
  fields(entry, ["schemaVersion", "attempt", "requestSha256", "statusSha256", "reservedUsdMicros",
    "settledUsdMicros", "telemetry", "settledAt"], "review settlement");
  need(record && entry.schemaVersion === 1 && entry.attempt === record.attempt &&
    entry.requestSha256 === record.requestSha256 && digest(entry.statusSha256) &&
    entry.reservedUsdMicros === record.upperUsdMicros && Number.isSafeInteger(entry.settledUsdMicros) &&
    entry.settledUsdMicros >= 0 && entry.settledUsdMicros <= record.upperUsdMicros &&
    ["reported", "partial", "absent"].includes(entry.telemetry) &&
    (entry.telemetry !== "absent" || entry.settledUsdMicros === record.upperUsdMicros), "Invalid retained review settlement");
  timestamp(entry.settledAt);
}

export async function settleReviewRun({ root, excluded, scope, identityPin }, result) {
  need(result.settled === true && digest(result.statusSha256), "Unverified review process settlement");
  const telemetry = result.tokenTelemetry === undefined ? [] : result.tokenTelemetry;
  const value = scope.budget ? {
    schemaVersion: 2, openCitations: result.openCitations === true, citationResolved: result.citationResolved === true,
    ...(scope.budget.mode === "tokens" ? {
      chargedTokens: chargedTokens(scope, telemetry, result.tokenLaunches ?? []), telemetry, launches: result.tokenLaunches ?? [],
    } : {}),
  } : legacySettlement(scope, result.costTelemetry);
  return publishSettlement({ root, excluded, scope, identityPin }, result.statusSha256, value);
}

function legacySettlement(scope, packets) {
  need(Number.isSafeInteger(scope.invocations) && scope.invocations > 0 &&
    Number.isSafeInteger(scope.upperUsdMicros) && scope.upperUsdMicros > 0 &&
    scope.upperUsdMicros % scope.invocations === 0, "Invalid review reservation cost");
  const maxPacketMicros = scope.upperUsdMicros / scope.invocations;
  if (packets !== undefined && !Array.isArray(packets)) throw new Error("Malformed review cost telemetry");
  if (Array.isArray(packets) && packets.length > scope.invocations) throw new Error("Malformed review cost telemetry");
  if (Array.isArray(packets) && packets.some((packet) => packet?.state === "malformed")) {
    throw new Error("Malformed review cost telemetry");
  }
  if (Array.isArray(packets) && Array.from(packets).some((packet) => !packet ||
    !["present", "absent"].includes(packet.state) || packet.state === "present" &&
    (!Number.isSafeInteger(packet.usdMicros) || packet.usdMicros < 0 ||
      packet.usdMicros > maxPacketMicros))) throw new Error("Malformed review cost telemetry");
  const hasReported = Array.isArray(packets) && packets.some((packet) => packet.state === "present");
  const reported = hasReported && packets.every((packet) => packet.state === "present");
  const settledUsdMicros = hasReported ? packets.reduce((total, packet) =>
    total + (packet.state === "present" ? packet.usdMicros : maxPacketMicros), 0) : scope.upperUsdMicros;
  const telemetry = reported ? "reported" : settledUsdMicros === scope.upperUsdMicros ? "absent" : "partial";
  need(Number.isSafeInteger(settledUsdMicros) && settledUsdMicros <= scope.upperUsdMicros, "Malformed review cost telemetry");
  return { schemaVersion: 1, reservedUsdMicros: scope.upperUsdMicros, settledUsdMicros, telemetry };
}

async function publishSettlement({ root, excluded, scope, identityPin }, statusSha256, value) {
  await protectedLedger(root, excluded);
  need(!identityPin || await ledgerIdentity(root, excluded) === identityPin, "Review admission ledger identity changed");
  const directory = path.join(root, scope.change);
  const changePin = scope.budget ? await changeLedger(root, scope.change, excluded) : undefined;
  await protectedLedger(directory, excluded);
  const lock = path.join(directory, "lock");
  try { await mkdir(lock, { mode: 0o700 }); }
  catch { throw new Error("Review ledger reservation is busy or unsettled"); }
  try {
    if (changePin) await changeLedger(root, scope.change, excluded, { pin: changePin });
    const record = await readJson(path.join(directory, reservationName(scope)), 4096, true);
    fields(record, ["schemaVersion", "mode", ...reservationFields(record), "reservedAt", "grantReference", "retryReference"], "review reservation", ["recovery"]);
    need(validReservation(record) && ["auto-approved", "explicit"].includes(record.mode) &&
      sameScope(record, scope), "Review settlement reservation differs");
    const entry = { ...value, attempt: scope.attempt, requestSha256: scope.requestSha256, statusSha256,
      settledAt: new Date().toISOString() };
    validateSettlement(entry, record);
    const file = path.join(directory, settlementName(record));
    try {
      const existing = await readJson(file, settlementLimit, true);
      validateSettlement(existing, record);
      need(Object.keys(entry).filter((key) => key !== "settledAt").every((key) => equal(entry[key], existing[key])),
        "Conflicting review settlement");
      return existing;
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    const temporary = path.join(lock, "settlement");
    const bytes = jsonBytes(entry);
    need(bytes.length <= settlementLimit, "Review settlement exceeds its retained byte limit");
    await writeClosed(temporary, bytes, true);
    await link(temporary, file);
    await unlink(temporary);
    await syncDirectory(directory);
    return entry;
  } finally {
    await rmdir(lock);
    await syncDirectory(directory);
  }
}

export function checkConcurrencyQualification(request, expect, config, qualification, admission = {}) {
  if (request.reviewProtocol !== "incremental-v1" || config.packetConcurrency < 3) {
    need(qualification === undefined, "Unexpected concurrency qualification");
    return;
  }
  fields(qualification, ["schemaVersion", "kind", "verified", "reference", "configurationSha256", "runtimeSha256",
    "packetConcurrency", "containmentReference", "rateLimitsReference"], "review concurrency qualification");
  need(qualification.schemaVersion === 1 && qualification.kind === "review-concurrency-qualification" &&
    qualification.verified === true && [qualification.reference, qualification.containmentReference,
      qualification.rateLimitsReference].every(text) &&
    new Set([qualification.reference, qualification.containmentReference, qualification.rateLimitsReference]).size === 3 &&
    ![admission.phaseGrant?.reference, admission.explicitGrant?.reference, admission.retryGrant?.reference]
      .includes(qualification.reference) &&
    qualification.configurationSha256 === expect.configurationSha256 && qualification.runtimeSha256 === hash(jsonBytes(expect.runtime)) &&
    qualification.packetConcurrency === config.packetConcurrency, "Review concurrency qualification differs from the pinned host or runtime");
}

function qualifiedTokenLimits(admission, expect, budget) {
  if (budget?.mode !== "tokens") {
    need(admission.tokenQualification === undefined, "Unexpected token runtime qualification");
    return;
  }
  const qualification = admission.tokenQualification;
  fields(qualification, ["schemaVersion", "kind", "reference", "enforcementReference", "verified",
    "configurationSha256", "runtimes"], "token runtime qualification");
  const runtime = [expect.runtime, ...(expect.fallbackRuntime ? [expect.fallbackRuntime] : [])];
  need(qualification.schemaVersion === 1 && qualification.kind === "bounded-review-tokens" &&
    qualification.verified === true && text(qualification.reference) && text(qualification.enforcementReference) &&
    ![admission.phaseGrant?.reference, admission.explicitGrant?.reference, admission.retryGrant?.reference].includes(qualification.reference) &&
    qualification.configurationSha256 === expect.configurationSha256 && Array.isArray(qualification.runtimes) &&
    qualification.runtimes.length === runtime.length, "Token invocation bound lacks independent runtime enforcement evidence");
  return runtime.map((binding, index) => {
    const limits = qualification.runtimes[index];
    fields(limits, ["runtimeSha256", "maxInputTokens", "maxOutputTokens", "maxRequests", "overheadTokens", "tokensPerByte"],
      "token runtime limits");
    const { maxInputTokens, maxOutputTokens, maxRequests, overheadTokens, tokensPerByte } = limits;
    // The pinned enforcement limits every provider request, including tool
    // turns, retries, repeated context and all generated/reasoning output.
    const total = maxRequests * (maxInputTokens + maxOutputTokens);
    need(binding && limits.runtimeSha256 === hash(jsonBytes(binding)) &&
      [maxInputTokens, maxOutputTokens, maxRequests, overheadTokens, tokensPerByte, total].every(positive) &&
      overheadTokens < maxInputTokens && total <= budget.maxInvocationTokens,
    "Verified runtime usage exceeds the invocation token cap");
    return limits;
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
  need(admission.schemaVersion === (policy?.budget || standalone ? 2 : 1) && digest(admission.configurationSha256) &&
    admission.configurationSha256 === expect.configurationSha256, "Trusted host.json configuration pin mismatch");
  need(request.mode === "approach" ? admission.phase === "planning" : ["execution", "finish"].includes(admission.phase),
    "Review purpose differs from its authorized phase");
  checkConcurrencyQualification(request, expect, config, admission.concurrencyQualification, admission);
  await protectedLedger(admission.ledger, excluded);
  const qualification = admission.nativeQualification;
  const staticAgy = config.schemaVersion === 4 && config.client === "agy";
  const requiresQualification = expect.schemaVersion === 2 && (staticAgy || config.authentication ||
    config.client === "grok" && config.proofLevel === "receipt-only" && config.packetConcurrency > 1);
  if (requiresQualification || qualification !== undefined) {
    fields(qualification, ["schemaVersion", "kind", "reference", "accountReference", "verified",
      "runtimeSha256", "configurationSha256", "proofLevel", ...(staticAgy ? ["commandDenial"] : [])],
    "private native reviewer qualification");
    need(qualification.schemaVersion === 1 && qualification.kind === "native-reviewer-qualification" &&
      qualification.verified === true && text(qualification.reference) && text(qualification.accountReference) &&
      qualification.reference !== admission.phaseGrant?.reference &&
      qualification.reference !== admission.explicitGrant?.reference &&
      qualification.runtimeSha256 === hash(jsonBytes(expect.runtime)) &&
      qualification.configurationSha256 === expect.configurationSha256 &&
      qualification.proofLevel === (expect.proofLevel ?? "whole-file-read"),
    "Native reviewer qualification differs from the exact host, runtime, account or proof level");
    if (staticAgy) verifyAgyCommandDenial(config, qualification.commandDenial);
  }
  const authority = reviewAuthority(standalone ? null : policy, admission);
  need(!standalone || authority.budget && admission.phase === "execution",
    "Standalone review requires explicit versioned execution authority");
  need(Boolean(authority.budget) === (transport === "direct-cli" && config.schemaVersion === 4), "Host accounting schema differs from review authority");
  const tokenLimits = qualifiedTokenLimits(admission, expect, authority.budget);
  const reference = request.worker.authority.executionReference;
  let briefLedger;
  if (authority.budget?.mode === "tokens" && admission.phase === "execution" && reference?.startsWith("brief:")) {
    const binding = briefLedgerBinding(reference);
    need(binding && binding.slice(2).every((value) => Number.isSafeInteger(Number(value))) &&
      authority.budget.maxRunTokens <= Number(binding[3]) && authority.budget.maxChangeTokens <= Number(binding[4]),
    "Token continuation lacks an exact planning ledger binding or exceeds its held budget");
    briefLedger = { identity: binding[1], tokens: Number(binding[2]), maxChangeTokens: Number(binding[4]) };
  }
  const identityPin = authority.budget ? await ledgerIdentity(admission.ledger, excluded) : undefined;
  const scope = reviewSpendScope(request, expect, prepared, config, admission, authority.budget, identityPin);
  need(!expect.explicit || authority.mode === "explicit", "Explicit reviewer binding requires an exact single-run grant");
  const grant = admission.phaseGrant;
  if (!standalone) {
  fields(grant, ["kind", "verified", "reference", "change", "phase", "policyRevision", "requestSha256", "authorityReference",
    ...(identityPin ? ["ledgerIdentity"] : [])], "review phase grant");
  need(!identityPin || grant.ledgerIdentity === identityPin, "Review phase grant ledgerIdentity differs from retained inputs");
  need(grant.kind === "contained-review-phase" && grant.verified === true && text(grant.reference) &&
    grant.change === scope.change && grant.phase === scope.phase && grant.policyRevision === request.policy.parent &&
    grant.requestSha256 === scope.requestSha256 &&
    grant.authorityReference === (request.mode === "approach" ? request.snapshot.authority.reference :
      admission.phase === "execution" ? request.worker.authority.executionReference : request.policy.finishReference) &&
    text(grant.authorityReference) && grant.reference !== grant.authorityReference,
  "Review is outside the authorized phase or its exact scope");
  }
  if (authority.mode === "explicit") {
    verifyGrant(admission.explicitGrant, "contained-review-single-run", scope);
    need(admission.explicitGrant.reference !== grant?.reference && admission.explicitGrant.reference !== grant?.authorityReference,
      "Single-run authority must be separate from phase authority");
  } else need(admission.explicitGrant === undefined, "Use the explicit per-run mode for a single-run grant");
  if (admission.retryGrant !== undefined) {
    verifyGrant(admission.retryGrant, "contained-review-retry", scope);
    need(![grant?.reference, grant?.authorityReference, admission.explicitGrant?.reference].includes(admission.retryGrant.reference),
      "Retry authority must be separate");
  }
  const isExecution = scope.phase === "execution" && request.mode === "candidate" && authority.mode === "auto-approved";
  need(!extensionFiles || isExecution, "Review extension requires automatic candidate execution");
  const extension = isExecution ? { integrated: policy, plan: {
    change: scope.change, plan: request.worker.identity.plan, planDigest: request.worker.identity.planDigest,
    policyRevision: request.policy.parent, approvalReference: request.worker.authority.approvalReference,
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
    need(configurationSha256 === sha256 && sha256 === hash(jsonBytes(value)), "Operator verification key pin mismatch");
    const directory = path.join(admission.ledger, scope.change);
    identity = await ledgerIdentity(directory, excluded);
    Object.assign(extension, { publicKey: value.publicKey, keySha256: sha256 });
    if (record) {
      const loaded = await trustedJson(record, excluded.filter((item) => item !== record), true);
      need(loaded.configurationSha256 === hash(jsonBytes(loaded.value)), "Noncanonical signed review extension");
      const signed = verifyExtension(loaded.value, value.publicKey);
      need(![grant.reference, grant.authorityReference, extension.plan.approvalReference, admission.retryGrant?.reference]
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
  return { root: admission.ledger, excluded, scope, policy: authority, explicitGrant: admission.explicitGrant,
    retryGrant: admission.retryGrant, recovery: admission.recovery,
    correctionCleared: request.mode === "approach" && request.snapshot?.correction === null,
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
  need(costControl || plannedRounds === undefined, "Planned round headroom requires cost-control preparation");
  const admission = { ...bind(retained, "configurationSha256", expect.configurationSha256), budget };
  const runtimes = [expect.runtime, ...(expect.fallbackRuntime ? [expect.fallbackRuntime] : [])];
  need(Array.isArray(value.tokenQualification?.runtimes) && value.tokenQualification.runtimes.length === runtimes.length,
    "Admission token limits do not cover the pinned runtimes");
  const runtimeSha256 = (runtime) => hash(jsonBytes(runtime));
  admission.tokenQualification = { ...value.tokenQualification,
    runtimes: runtimes.map((runtime, index) => bind(value.tokenQualification.runtimes[index], "runtimeSha256", runtimeSha256(runtime))) };
  for (const field of ["nativeQualification", "concurrencyQualification"]) {
    if (value[field] !== undefined) admission[field] = bind(value[field], "runtimeSha256", runtimeSha256(expect.runtime));
  }
  const ledgerExcluded = [...excluded, file, template, ...(costControl ? [costControl] : [])];
  const spend = await verifyReviewSpend(admission, { ...context, excluded: ledgerExcluded });
  await checkEnvironment(spend);

  const parent = await protectedParent(file);
  let control;
  if (costControl) {
    need(path.basename(costControl) === "cost-control.json" &&
      [file, template, ...excluded].every((root) => separate(costControl, root)),
    "Cost control requires a separate private cost-control.json destination");
    await protectedParent(costControl);
    const directory = path.join(spend.root, spend.scope.change);
    let reservations = [];
    try {
      await protectedLedger(directory, ledgerExcluded);
      const names = await readdir(directory);
      validLedgerNames(names, spend.extension?.envelope);
      reservations = await retainedReservations(directory, names, spend.scope.change);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const sameRound = reservations.filter((entry) => !entry.recovery &&
      entry.phase === spend.scope.phase && entry.purpose === spend.scope.purpose);
    const budget = spend.policy.budget;
    const remainingRounds = budget.maxRounds - sameRound.length;
    const rounds = plannedRounds ?? remainingRounds;
    need(positive(rounds) && rounds <= remainingRounds, "Planned rounds exceed the remaining review round allowance");
    const packets = reviewPacketCount(spend.scope);
    const used = reservations.reduce((count, entry) => count + reviewPacketCount(entry), 0);
    let effective = spend.policy;
    if (spend.extension?.publicKey) {
      const names = await readdir(directory);
      const identity = await ledgerIdentity(directory, ledgerExcluded);
      const retained = await retainedExtensions(directory, names, reservations, spend.scope.change, identity);
      effective = extensionCaps(spend.policy, spend.extension, retained, identity, new Date().toISOString());
    }
    const cap = reviewPacketLimit(effective);
    const minimumPackets = packets * rounds;
    need(cap === undefined || minimumPackets <= cap - used,
      `Review needs ${minimumPackets} packets across ${rounds} retained rounds, with ${cap - used} packets available`);
    control = { schemaVersion: 1, configurationSha256: expect.configurationSha256, requestSha256: expect.requestSha256,
      exportSha256: expect.exportSha256, budget: effective.budget, packets, usedPackets: used,
      remainingRounds, plannedRounds: rounds, minimumPackets, remainingPackets: cap === undefined ? null : cap - used };
  }
  const temporary = path.join(parent, `.admission-${randomUUID()}.tmp`);
  await writeClosed(temporary, jsonBytes(admission));
  try {
    need(await ledgerIdentity(spend.root, ledgerExcluded) === spend.identityPin, "Review admission ledger identity changed before publication");
    if (control) await writeClosed(costControl, jsonBytes(control), true);
    await link(temporary, file);
  } finally {
    await unlink(temporary);
  }
  await syncDirectory(parent);
  return control;
}
