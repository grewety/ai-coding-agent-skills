export { autoDetachedWorkspace, checkExportHostPaths } from "./worker-handoff.mjs";
export { createReviewCommands } from "./review-direct-worktree.mjs";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { link, lstat, unlink } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { absolute, digest, equal, fields, hash, jsonBytes, maxPackets, need, parseStrictJson, separate, sha, text } from "./review-inputs.mjs";
import { readClosed, writeClosed } from "./worker-handoff.mjs";
import path from "node:path";
import { createPublicKey, randomUUID, verify } from "node:crypto";
export { createReviewValidation } from "./orchestration-core.mjs";
import { chargedTokens, reviewAuthority, reviewPacketCount, reviewPacketLimit, usdMicros } from "./low-touch-policy.mjs";
import { checkReviewFamilies, collectFallbackSession } from "./review-direct-adapters.mjs";
export { pinnedFallbackRuntime, directRuntime, mixedReviewerExecution, collectFallbackSession,
  createDirectPacket, createRuntimeSettingsValidator, createDirectInputLoader } from "./review-direct-adapters.mjs";

export function verifyReviewContainmentPolicy(request, policy, command) {
  const { containmentClassification: classification, mode } = request;
  need(!classification || policy.fallbackAllowed, 'Containment policy not adopted');
  if (mode === 'approach' && policy.fallbackAllowed && command !== '--verify') {
    need(classification === 'charter-v1', 'Adopted approach review requires declared containment classification');
  }
}

export async function trustedJson(file, excluded, privateFile = false) {
  need(absolute(file) && excluded.every((root) => separate(file, root)), "Trusted configuration overlaps the checkout or review records");
  const bytes = await readClosed(file, 65536);
  const stat = await lstat(file);
  need(stat.isFile() && stat.nlink === 1 && (process.platform === "win32" ?
    (privateFile ? privatePath(file, stat) : trustedHostPath(file) === file) :
    (stat.mode & (privateFile ? 0o077 : 0o022)) === 0 &&
    [0, process.getuid()].includes(stat.uid)), "Untrusted configuration ownership");
  return { value: parseStrictJson(bytes), configurationSha256: hash(bytes) };
}

export function checkPacketTurns({ manifest }, maxTurns) {
  need(Number.isSafeInteger(maxTurns) && maxTurns <= 128, "Invalid maxTurns for packet review");
  need(maxTurns >= 11, "maxTurns must be at least 11 to leave a 10-turn reserve for at least 1 whole-file read");
  const available = maxTurns - 10;
  for (const [index, { paths }] of manifest.packets.entries()) {
    need(paths.length <= available,
      `Packet ${index + 1} requires ${paths.length} whole-file reads. maxTurns ${maxTurns} allows ${available} after reserve.`);
  }
}

export function reviewClock(config, count, { signal, now = () => performance.now(), wait = delay } = {}) {
  const { runTimeoutMs, timeoutMs, schemaVersion } = config;
  const interval = config.interPacketDelayMs ?? 0;
  const deadline = now() + (runTimeoutMs ?? (count + (schemaVersion === 3 ? 0 : 1)) * timeoutMs + Math.max(0, count - 1) * interval);
  function remaining() {
    signal?.throwIfAborted();
    return Math.max(0, Math.floor(deadline - now()));
  }
  return {
    remaining,
    async next(index, stop) {
      const waitSignal = signal && stop ? AbortSignal.any([signal, stop]) : signal ?? stop;
      waitSignal?.throwIfAborted();
      if (index > 0 && interval) {
        if (remaining() <= interval) return false;
        const earliest = now() + interval;
        await wait(interval, undefined, { signal: waitSignal });
        while (stop && now() < earliest) {
          await wait(Math.ceil(earliest - now()), undefined, { signal: waitSignal });
        }
      }
      waitSignal?.throwIfAborted();
      return remaining() > 0;
    },
  };
}

export const upstreamClasses = Object.freeze(["upstream-rate-limited", "upstream-overloaded", "upstream-auth-failed", "inference-relay-refused"]);
export function classifyUpstream(status) {
  if (status === 429) return upstreamClasses[0];
  if (status === 529) return upstreamClasses[1];
  if (status === 401 || status === 403) return upstreamClasses[2];
  return null;
}


export function packetConcurrency(value) {
  need(value === undefined || Number.isSafeInteger(value) && value >= 1 && value <= 3,
    "Invalid packetConcurrency (expected an integer from 1 through 3)");
  return value ?? 1;
}

// Check the deadline and failure latch at sandbox launch.
export async function schedulePackets(count, concurrency, clock, run) {
  const events = [];
  const active = new Set();
  const stop = new AbortController();
  let error;
  try {
    for (let packet = 1; packet <= count && !stop.signal.aborted; packet++) {
      if (active.size === concurrency) await Promise.race(active);
      if (stop.signal.aborted || !await clock.next(packet - 1, stop.signal)) break;
      const ready = Promise.withResolvers();
      let launched = false;
      const begin = () => {
        if (stop.signal.aborted) return 0;
        const timeoutMs = clock.remaining();
        if (timeoutMs === 0) return 0;
        need(!launched, "Packet already launched");
        launched = true;
        events.push(["launch", packet]);
        ready.resolve();
        return timeoutMs;
      };
      const halt = () => {
        if (!launched || stop.signal.aborted) return;
        events.push(["halt", packet]);
        stop.abort();
      };
      const pending = Promise.resolve().then(() => run(packet, begin, halt, stop.signal)).then((passed) => {
        if (launched) events.push(["settle", packet]);
        if (!passed) stop.abort();
      }).catch((cause) => {
        error ??= cause;
        stop.abort();
      }).finally(() => {
        active.delete(pending);
        ready.resolve();
      });
      active.add(pending);
      await ready.promise;
    }
  } catch (cause) {
    if (!stop.signal.aborted && cause?.name !== "AbortError") error ??= cause;
    stop.abort();
  } finally {
    await Promise.all(active);
  }
  if (error) throw error;
  return events;
}

export function replayPacketSchedule(events, concurrency, packets, probePassed) {
  need(Array.isArray(events) && events.length <= packets.length * 2 + 1, "Missing or invalid packet schedule");
  const active = new Set();
  let next = 1;
  let stopped = !probePassed;
  let firstFailure;
  for (const event of events) {
    need(Array.isArray(event) && event.length === 2, "Invalid packet schedule event");
    const [action, packet] = event;
    const observation = packets[packet - 1];
    need(Number.isSafeInteger(packet) && observation, "Packet schedule has no matching capture");
    if (action === "launch") {
      need(!stopped && packet === next && active.size < concurrency, "Packet launched after failure or outside its schedule");
      next++;
      active.add(packet);
    } else if (action === "halt") {
      need(!stopped && active.has(packet) && observation.failure, "Unproved packet schedule halt");
      stopped = true;
      firstFailure = observation;
    } else {
      need(action === "settle" && active.delete(packet), "Packet settlement has no active launch");
      if (observation.failure) {
        stopped = true;
        firstFailure ??= observation;
      }
    }
  }
  need(active.size === 0 && next === packets.length + 1, "Packet schedule does not settle every captured launch");
  return firstFailure;
}


export { auditClaudeStream, auditPiStream } from "./review-direct-adapters.mjs";

export { createFixInputValidators, createCandidatePlanExporter, deduplicateAttachments, scanExport, packetize } from "./review-inputs.mjs";
export { simpleGitConfig } from "./review-direct-supervisor.mjs";

const packetOptions = ["request", "expect", "export"];
const runOptions = [...packetOptions, "output"];
const admissionOptions = ["host-config", "config-root", "records-root", "cache-root", "project",
  "budget-extension", "operator-key", "operator-key-sha256"];
const withAdmission = [...admissionOptions, "admission"];
const commands = {
  "--prepare": [packetOptions, [...withAdmission, "auto-detached-workspace", "template", "cost-control", "static-agy"]],
  "--check": [packetOptions, withAdmission],
  "--admit": [[...packetOptions, "template", "admission"], admissionOptions],
  "--mode": [runOptions, withAdmission],
  "--verify": [runOptions],
  "--probe-check": [["host-config"]],
  "--probe": [["host-config", "expect", "admission", "output"]],
};

export function reviewCli(argv) {
  const [command, ...args] = argv;
  need(Object.hasOwn(commands, command), "Invalid CLI option");
  const mode = command === "--mode" ? args.shift() : null;
  need(command !== "--mode" || ["candidate", "approach"].includes(mode), "Invalid CLI mode");
  const [required, optional = []] = commands[command];
  const allowed = [...required, ...optional];
  const options = {};
  while (args.length) {
    const flag = args.shift();
    const key = flag.startsWith("--") ? flag.slice(2) : "";
    const value = args.shift();
    need(allowed.includes(key) && !Object.hasOwn(options, key) &&
      (key === "project" ? text(value) : key.endsWith("-sha256") ? digest(value) : absolute(value)), "Invalid CLI option or path");
    options[key] = value;
  }
  need(required.every((key) => Object.hasOwn(options, key)), "Missing CLI option");
  if (command === "--prepare") {
    const { template } = options;
    need(template || !options["cost-control"], "Cost-control preparation requires a retained authority template");
    need(!options["static-agy"] || !template && !options.admission,
      "Static AgY packet checks require a separate qualification from stream admission");
    if (template) {
      options.admission ??= path.join(path.dirname(template), "admission.json");
      options["cost-control"] ??= path.join(path.dirname(options.admission), "cost-control.json");
    }
  }
  const { "operator-key": operatorKey, "operator-key-sha256": operatorDigest, "budget-extension": extension } = options;
  need(Boolean(operatorKey) === Boolean(operatorDigest) &&
    (!operatorKey || options.admission) && (!extension || operatorKey),
  "Review extensions require admission and an independently pinned operator key");
  return { command, mode, options };
}
export async function preparationSource(command, options, request) {
  const explicit = options["auto-detached-workspace"];
  if (explicit || command !== "--prepare" || request.mode !== "candidate") return explicit;
  try { await lstat(request.worker.identity.workspace); }
  catch (error) { if (error.code !== "ENOENT") throw error; return process.cwd(); }
}

export function plannedReviewCost({ spend, effective, reservations, settlements, plannedRounds, expect }) {
  const { scope } = spend;
  const { budget, maxReviews } = effective;
  const reviews = reservations.filter((entry) => !entry.recovery);
  const roundsUsed = reviews.filter(({ phase, purpose }) => phase === scope.phase && purpose === scope.purpose).length;
  const remainingRounds = Math.min(budget.maxRounds - roundsUsed, maxReviews - reviews.length);
  const rounds = plannedRounds ?? remainingRounds;
  need(positive(rounds) && rounds <= remainingRounds,
    `Review needs ${rounds} rounds with ${remainingRounds} rounds available`);
  const packets = reviewPacketCount(scope);
  const usedPackets = reservations.reduce((count, entry) => count + reviewPacketCount(entry), effective.assessmentCharges?.packets ?? 0);
  const limit = reviewPacketLimit(effective);
  const remainingPackets = limit === undefined ? null : limit - usedPackets;
  const minimumPackets = packets * rounds;
  need(remainingPackets === null || minimumPackets <= remainingPackets,
    `Review needs ${minimumPackets} packets across ${rounds} retained rounds, with ${remainingPackets} packets available`);
  const spent = reservations.reduce((total, entry) =>
    total + ((entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens), effective.assessmentCharges?.changeTokens ?? 0);
  const remainingTokens = Math.min(budget.maxChangeTokens, spend.briefLedger?.maxChangeTokens ?? Infinity) - spent;
  const minimumTokens = scope.upperTokens * rounds;
  need(Number.isSafeInteger(spent) && Number.isSafeInteger(minimumTokens) && minimumTokens <= remainingTokens,
    `Review needs ${minimumTokens} tokens with ${remainingTokens} tokens available`);
  const { configurationSha256, requestSha256, exportSha256 } = expect;
  return { schemaVersion: 1, configurationSha256, requestSha256, exportSha256,
    budget, packets, usedPackets, remainingRounds, plannedRounds: rounds,
    minimumPackets, remainingPackets, minimumTokens, remainingTokens };
}

export async function publishPreparedAdmission(temporary, file, costFile, control) {
  if (!control) return link(temporary, file);
  const costStage = path.join(path.dirname(costFile), `.cost-${randomUUID()}.tmp`);
  await writeClosed(costStage, jsonBytes(control));
  try {
    const staged = await lstat(costStage, { bigint: true });
    await link(costStage, costFile);
    try { await link(temporary, file); }
    catch (error) {
      const current = await lstat(costFile, { bigint: true }).catch((failure) => {
        if (failure.code !== "ENOENT") throw failure;
      });
      if (current?.ino === staged.ino && current.dev === staged.dev) await unlink(costFile);
      throw error;
    }
  } finally { await unlink(costStage); }
}

const spendCaps = (policy) => ({ maxReviews: policy.maxReviews,
  ...(policy.budget ? policy.budget.mode === "tokens" ? { maxChangeTokens: policy.budget.maxChangeTokens } : {} :
    { maxTotalUsd: policy.maxTotalUsd }),
  ...(reviewPacketLimit(policy) === undefined ? {} : { maxPackets: reviewPacketLimit(policy) }) });
// Historical signatures cannot change packet authority.
const signedBase = (base, grant) => {
  const { maxPackets, ...historical } = base;
  return Object.hasOwn(grant.baseCaps, "maxPackets") ? base : historical;
};
const planFields = ["change", "plan", "planDigest", "policyRevision", "approvalReference", "executionReference"];

export function verifyExtension(envelope, publicKey) {
  fields(envelope, ["grant", "signature"], "signed review extension");
  const { grant, signature } = envelope;
  fields(grant, ["schemaVersion", "kind", "reference", ...planFields, "ledgerIdentity", "baseCaps", "caps",
    "validFrom", "expiresAt"], "review extension grant");
  const { schemaVersion, kind, reference, change, plan, planDigest, policyRevision,
    approvalReference, executionReference, ledgerIdentity, baseCaps, caps, validFrom, expiresAt } = grant;
  need([1, 2].includes(schemaVersion) && kind === "review-budget-extension" &&
    typeof reference === "string" && /^[!-~]{1,256}$/.test(reference) &&
    text(change) && sha(plan) && digest(planDigest) && sha(policyRevision) &&
    text(approvalReference) && text(executionReference) && digest(ledgerIdentity),
  "Invalid review extension identity");
  need(timestamp(validFrom) < timestamp(expiresAt), "Invalid review extension validity window");
  const capFields = ["maxReviews", ...(schemaVersion === 1 ? ["maxTotalUsd"] :
    Object.hasOwn(baseCaps ?? {}, "maxChangeTokens") ? ["maxChangeTokens"] : []),
    ...(Object.hasOwn(baseCaps ?? {}, "maxPackets") ? ["maxPackets"] : [])];
  fields(baseCaps, capFields, "review extension base caps");
  fields(caps, [], "review extension caps", capFields);
  need(Object.keys(caps).length > 0, "Invalid review extension caps");
  for (const field of capFields) {
    const valid = field === "maxTotalUsd" ? usdMicros : positive;
    need(valid(baseCaps[field]), "Invalid review extension base cap");
    if (Object.hasOwn(caps, field)) need(valid(caps[field]) && caps[field] > baseCaps[field],
      "Review extension must raise the signed lower cap");
  }
  need(typeof publicKey === "string" && /^[A-Za-z0-9+/]{59}=$/.test(publicKey), "Invalid operator verification key");
  const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
  need(key.asymmetricKeyType === "ed25519" && key.export({ type: "spki", format: "der" }).toString("base64") === publicKey,
    "Expected canonical Ed25519 operator verification key");
  const validSignature = "Invalid review extension signature";
  need(typeof signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(signature), validSignature);
  const bytes = Buffer.from(signature, "base64");
  need(bytes.toString("base64") === signature && verify(null, jsonBytes(grant), key, bytes), validSignature);
  return grant;
}

export function extensionCaps(policy, extension, retained, identity, reservedAt) {
  const { budget, mode, maxAutoRecoveries } = policy;
  const base = spendCaps(policy);
  const caps = { ...base };
  const plan = extension?.plan;
  const samePlan = (grant) => plan && planFields.every((field) => grant[field] === plan[field]);
  const now = timestamp(reservedAt);
  const schema = budget ? 2 : 1;
  const grantActive = ({ validFrom, expiresAt }) => now >= timestamp(validFrom) && now < timestamp(expiresAt);
  for (const { envelope: { grant }, keySha256 } of retained) {
    if (!samePlan(grant) || mode === "explicit") continue;
    const applicableBase = signedBase(base, grant);
    const { baseCaps, caps: signedCaps } = grant;
    const keys = new Set([...Object.keys(baseCaps), ...Object.keys(applicableBase)]);
    need(grant.schemaVersion === schema && [...keys].every((key) => applicableBase[key] <= baseCaps[key]),
      "Review admission caps exceed the retained signed base");
    if (keySha256 !== extension.keySha256 || !equal(applicableBase, baseCaps) ||
      !grantActive(grant)) continue;
    for (const [field, cap] of Object.entries(signedCaps)) caps[field] = Math.max(caps[field], cap);
  }
  if (extension?.envelope) {
    const { grant } = extension.envelope;
    need(!retained.some((entry) => entry.envelope.grant.reference === grant.reference),
      "Review extension reference was already consumed");
    need(grant.schemaVersion === schema && samePlan(grant) && grant.ledgerIdentity === identity &&
      equal(signedBase(base, grant), grant.baseCaps),
      "Review extension differs from the exact plan, ledger or applicable base caps");
    need(grantActive(grant), "Review extension is expired or not yet valid");
    for (const [field, cap] of Object.entries(grant.caps)) {
      need(cap > caps[field], "Review extension is stale against the current caps");
      caps[field] = cap;
    }
  }
  if (!plan || mode !== "auto-approved") return policy;
  if (caps.maxPackets !== base.maxPackets) {
    const ceiling = reviewPacketLimit(extension.integrated);
    need(positive(ceiling) && caps.maxPackets <= ceiling, "Review packet extension exceeds integrated ceiling");
  }
  if (budget) {
    const { maxChangeTokens, maxReviews, maxPackets } = caps;
    return reviewAuthority(extension.integrated, { phase: "execution",
      budget: { ...budget, ...(maxChangeTokens === undefined ? {} : { maxChangeTokens }),
        ...(maxPackets === undefined ? {} : { maxPackets }) },
      caps: { maxReviews, maxAutoRecoveries } });
  }
  return reviewAuthority(extension.integrated, { phase: "execution", caps: { ...caps,
    maxAutoRecoveries: maxAutoRecoveries ?? 3 } });
}

export const timestamp = (value) => {
  const milliseconds = typeof value === "string" ? Date.parse(value) : NaN;
  need(Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value, "Invalid review extension timestamp");
  return milliseconds;
};

const positive = (value) => Number.isSafeInteger(value) && value > 0;

const settlementIdentity = ["schemaVersion", "attempt", "requestSha256", "statusSha256", "settledAt"];

export function validateSettlement(entry, record) {
  const versioned = Boolean(record?.budget);
  const tokens = record?.budget?.mode === "tokens";
  const evidence = versioned
    ? ["openCitations", "citationResolved", ...(tokens ? ["chargedTokens", "telemetry",
      ...(record.tokenInvocations ? ["launches"] : [])] : [])]
    : ["reservedUsdMicros", "settledUsdMicros", "telemetry"];
  const label = versioned ? "versioned review settlement" : "review settlement";
  fields(entry, [...settlementIdentity, ...evidence], label, versioned ? ["failoverCommitment"] : []);
  if (entry.failoverCommitment !== undefined) {
    const head = entry.failoverCommitment;
    fields(head, ["identity", "anchorIdentity", "failoverLedgerDigest", "sequence", "committedSpendMicros", "payload"], "USD commitment");
    const { identity, anchorIdentity, failoverLedgerDigest, sequence, committedSpendMicros, payload } = head;
    need([identity, anchorIdentity, failoverLedgerDigest].every(digest) && positive(sequence) &&
      Number.isSafeInteger(committedSpendMicros) && committedSpendMicros >= 0 && committedSpendMicros <= 25000000 &&
      equal(payload, { change: record.change, identity, failoverLedgerDigest, sequence, committedSpendMicros }),
    "Invalid USD failover commitment");
  }
  const { schemaVersion, attempt, requestSha256, statusSha256, settledAt, telemetry } = entry;
  const invalid = "Invalid retained " + label;
  need(record && schemaVersion === (versioned ? 2 : 1) && attempt === record.attempt &&
    requestSha256 === record.requestSha256 && digest(statusSha256), invalid);
  if (versioned) {
    const { openCitations, citationResolved, chargedTokens: charged, launches } = entry;
    need(typeof openCitations === "boolean" && typeof citationResolved === "boolean" &&
      (!citationResolved || record.citationPriorStatus !== null && !openCitations) &&
      (!tokens || (record.tokenInvocations ? chargedTokens(record, telemetry, launches) === charged :
        Number.isSafeInteger(charged) && charged >= 0 && charged <= record.upperTokens)), invalid);
  } else {
    const { reservedUsdMicros, settledUsdMicros } = entry;
    need(reservedUsdMicros === record.upperUsdMicros && Number.isSafeInteger(settledUsdMicros) &&
      settledUsdMicros >= 0 && settledUsdMicros <= reservedUsdMicros &&
      ["reported", "partial", "absent"].includes(telemetry) &&
      (telemetry !== "absent" || settledUsdMicros === reservedUsdMicros), invalid);
  }
  timestamp(settledAt);
}

export function legacySettlement({ invocations, upperUsdMicros }, packets) {
  need(positive(invocations) && positive(upperUsdMicros) && upperUsdMicros % invocations === 0,
    "Invalid review reservation cost");
  const invalid = "Malformed review cost telemetry";
  const maximum = upperUsdMicros / invocations;
  const observations = packets === undefined ? [] : packets;
  need(Array.isArray(observations) && observations.length <= invocations, invalid);
  let reported = 0;
  let subtotal = 0;
  for (const packet of observations) {
    if (packet?.state === "absent") {
      subtotal += maximum;
    } else {
      need(packet?.state === "present", invalid);
      const { usdMicros } = packet;
      need(Number.isSafeInteger(usdMicros) && usdMicros >= 0 && usdMicros <= maximum, invalid);
      subtotal += usdMicros;
      reported++;
    }
  }
  const settledUsdMicros = reported ? subtotal : upperUsdMicros;
  const telemetry = reported && reported === observations.length ? "reported" :
    settledUsdMicros === upperUsdMicros ? "absent" : "partial";
  need(Number.isSafeInteger(settledUsdMicros) && settledUsdMicros <= upperUsdMicros, invalid);
  return { schemaVersion: 1, reservedUsdMicros: upperUsdMicros, settledUsdMicros, telemetry };
}

const separateGrant = (admission, reference) =>
  ![admission.phaseGrant?.reference, admission.explicitGrant?.reference, admission.retryGrant?.reference].includes(reference);

export function checkConcurrencyQualification(request, expect, config, qualification, admission = {}) {
  const paired = Boolean(expect.secondOpinionRuntime);
  if ((!paired && request.reviewProtocol !== "incremental-v1") || config.packetConcurrency < 3) {
    need(qualification === undefined, "Unexpected concurrency qualification");
    return;
  }
  if (paired) {
    need(Array.isArray(qualification) && qualification.length === 2, "Expected two ordered concurrency qualifications");
    checkConcurrencyPin(qualification[0], expect.configurationSha256, expect.runtime, config, admission);
    checkConcurrencyPin(qualification[1], expect.configurationSha256, expect.secondOpinionRuntime, config, admission);
  } else checkConcurrencyPin(qualification, expect.configurationSha256, expect.runtime, config, admission);
}

function checkConcurrencyPin(qualification, configurationSha256, runtime, config, admission) {
  fields(qualification, ["schemaVersion", "kind", "verified", "reference", "configurationSha256", "runtimeSha256",
    "packetConcurrency", "containmentReference", "rateLimitsReference"], "review concurrency qualification");
  const references = [qualification.reference, qualification.containmentReference, qualification.rateLimitsReference];
  need(qualification.schemaVersion === 1 && qualification.kind === "review-concurrency-qualification" &&
    qualification.verified === true && references.every(text) && new Set(references).size === 3 &&
    separateGrant(admission, qualification.reference) &&
    qualification.configurationSha256 === configurationSha256 && qualification.runtimeSha256 === hash(jsonBytes(runtime)) &&
    qualification.packetConcurrency === config.packetConcurrency, "Review concurrency qualification differs from the pinned host or runtime");
}

export function qualifiedTokenLimits(admission, expect, budget) {
  if (budget?.mode !== "tokens") {
    need(admission.tokenQualification === undefined, "Unexpected token runtime qualification");
    return;
  }
  const qualification = admission.tokenQualification;
  fields(qualification, ["schemaVersion", "kind", "reference", "enforcementReference", "verified",
    "configurationSha256", "runtimes"], "token runtime qualification");
  const runtime = [expect.runtime, expect.fallbackRuntime, expect.secondOpinionRuntime].filter(Boolean);
  need(qualification.schemaVersion === 1 && qualification.kind === "bounded-review-tokens" &&
    qualification.verified === true && text(qualification.reference) && text(qualification.enforcementReference) &&
    separateGrant(admission, qualification.reference) &&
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

export function directReviewBoundary(request, expect, policy, command, options) {
  const { request: requestFile, expect: expectFile, export: exportDirectory, output: directory } = options;
  const { identity: { workspace }, evidenceRoots } = request.worker;
  const { packetRetry } = request;
  need(policy?.directReviewer, "The exact integrated parent has not adopted Direct-CLI review");
  verifyReviewContainmentPolicy(request, policy, command);
  const { proofLevel } = policy;
  const versioned = Boolean(policy.budget || request.standalone);
  need(!expect.runtime || versioned === (expect.maxBudgetUsd === undefined),
    "Runtime accounting differs from the selected review policy");
  need(expect.proofLevel === proofLevel || command === "--prepare" && expect.proofLevel === undefined,
    "Retained review proof level differs from the integrated parent");
  if (expect.apiKeyFailover || expect.fallbackRuntime && expect.runtime?.client === "claude")
    need(policy.fallbackAllowed === true && versioned, "Integrated policy has not adopted reviewer fallback");
  const localFix = request.snapshot?.localFix;
  const citation = request.snapshot?.citationPrior;
  need(!citation || versioned, "Citation disposition requires versioned review authority");
  const localRoots = [...(localFix ? [localFix.parentDirectory, localFix.parentRequestPath, localFix.parentExport] : []),
    ...(citation ? [citation.directory, citation.request, citation.export] : [])];
  const retryRoots = packetRetry ? [packetRetry.priorDirectory, packetRetry.priorRequestPath] : [];
  const protectedRoots = [workspace, requestFile, expectFile, ...evidenceRoots, ...retryRoots, ...localRoots];
  need(protectedRoots.every((root) => separate(exportDirectory, root)), "Export overlaps retained review inputs or evidence");
  const excluded = [...protectedRoots, exportDirectory];
  if (directory) {
    need(retryRoots.every((prior) => separate(directory, prior)), "Retry output overlaps retained prior evidence");
    need(localRoots.every((prior) => separate(directory, prior)), "Local fix output overlaps parent review evidence");
  }
  return { proofLevel, versioned, localFix, citation, localRoots, excluded };
}

export function checkedHostConfig(request, expect, policy, versioned, hostConfig, settingsFromRuntime) {
  const { proofLevel } = policy;
  need(hostConfig.proofLevel === undefined || hostConfig.proofLevel === (proofLevel ?? "whole-file-read"),
    "Host review proof level differs from the integrated parent");
  need(versioned === (hostConfig.schemaVersion === 4), "Host accounting differs from the selected review policy");
  const config = { ...hostConfig, proofLevel };
  need(Boolean(config.secondOpinionReviewer) === Boolean(request.implementerFamily),
    "Second opinion requires a pinned implementer family and reviewer");
  if (config.secondOpinionReviewer) {
    const { reviewer } = config.secondOpinionReviewer;
    need(proofLevel === "receipt-only" && (!expect.runtime ||
      equal(settingsFromRuntime(expect.secondOpinionRuntime, proofLevel), reviewer)),
    "Second opinion runtime differs from independent expectation");
    checkReviewFamilies(config.reviewer, reviewer, request.implementerFamily);
  }
  need((!config.fallbackReviewer && !config.apiKeyFailover) || policy.fallbackAllowed === true, "Integrated policy has not adopted reviewer fallback");
  need(proofLevel === "receipt-only" || config.client === "claude",
    "Selected reviewer cannot provide structured whole-file reads");
  need(config.model === expect.model && (!expect.runtime || equal(settingsFromRuntime(expect.runtime, proofLevel), config.reviewer) &&
    config.maxBudgetUsd === expect.maxBudgetUsd), "Direct-CLI configuration differs from independent expectation");
  if (request.mode === "approach") need(config.client === request.snapshot.record.binding.client,
    "Direct-CLI client differs from the approach binding");
  return config;
}

const optional = (key, value) => value ? { [key]: value } : {};
export const workerSessions = ({ identity, authority }) => [identity.implementerSession, authority.authorSession, authority.orchestrator];
const nativeSessionIds = (observations) => observations.flatMap(({ nativeSession }) => nativeSession ? [nativeSession] : []);

export async function replayDirectPackets({ request, expect, prepared, launches, schedule, retry, localParent, readCapture, directPacket, primarySupplement, mergePacketReviews }) {
  const packetNumbers = retry ? request.packetRetry.packets : null;
  const sessions = [];
  const priorSessions = retry?.verified.sessions ?? [];
  const priorObservations = retry?.verified.replay.observations ?? [];
  const nativeSessions = new Set(nativeSessionIds(priorObservations));
  const reservedSessions = workerSessions(request.worker);
  const replacements = [];
  const captures = [];
  const diagnostics = [];
  for (const [ordinal, launch] of launches.entries()) {
    const index = packetNumbers ? packetNumbers[ordinal] - 1 : ordinal;
    need(Number.isSafeInteger(index) && index >= 0 && index < prepared.manifest.packets.length, "Unexpected retry packet");
    const stdout = await readCapture(ordinal);
    need(!sessions.includes(launch.session) && !priorSessions.includes(launch.session) &&
      (!retry || !nativeSessions.has(launch.session)) && !reservedSessions.includes(launch.session) &&
      (ordinal === 0 ? launch.session === request.session : launch.session !== request.session),
    "Reused Direct-CLI reviewer session");
    sessions.push(launch.session);
    collectFallbackSession(launch, sessions, priorSessions, nativeSessions, request);
    const conversation = launch.fallback?.failureFrames?.[0]?.conversation_id;
    if (conversation) {
      need(!sessions.includes(conversation) && !priorSessions.includes(conversation) &&
        !reservedSessions.includes(conversation) && !nativeSessions.has(conversation), "Reused AgY failure session");
      nativeSessions.add(conversation);
      sessions.push(conversation);
    }
    if (launch.paid) collectFallbackSession({ fallback: launch.paid }, sessions, priorSessions, nativeSessions, request);
    const { secondOpinion, ...primary } = launch;
    need(expect.secondOpinionRuntime || secondOpinion === undefined, "Unexpected second review");
    let reviewed = directPacket(retry?.prior ?? request, expect, prepared, index, primary, stdout);
    const capture = { packet: index + 1, sha256: hash(stdout), bytes: stdout.length };
    if (expect.secondOpinionRuntime) {
      for (const record of expect.staticAgyQualifications ?? []) {
        const item = record.stage === 1 ? primary : secondOpinion;
        if (item) need(record.sessions[index] === item.session, "Approved AgY packet session differs");
      }
      if (secondOpinion) {
        const { session } = secondOpinion;
        need(!reviewed.failure && !primary.fallback && !secondOpinion.fallback &&
          !sessions.includes(session) && !reservedSessions.includes(session) &&
          !nativeSessions.has(session) && session !== reviewed.nativeSession, "Invalid second opinion sequence");
        sessions.push(session);
        const out = await readCapture(ordinal, true);
        capture.secondOpinion = { sha256: hash(out), bytes: out.length };
        const next = directPacket(request, { ...expect, runtime: expect.secondOpinionRuntime },
          prepared, index, secondOpinion, out, primarySupplement(reviewed.receipt));
        if (!next.failure) need(equal(primary.after, secondOpinion.before), "Invalid second opinion sequence");
        if (next.nativeSession) {
          need(next.nativeSession !== reviewed.nativeSession && !nativeSessions.has(next.nativeSession) &&
            !reservedSessions.includes(next.nativeSession), "Reused second opinion session");
          nativeSessions.add(next.nativeSession);
        }
        reviewed = next.failure ? next : mergePacketReviews(index, reviewed, next, launch, expect);
      } else if (!reviewed.failure) reviewed = { failure: "incomplete-packets" };
    }
    if (!reviewed.failure) {
      need(equal(launch.before, launches[0].before), "Worktree drifted between reviewer packets");
      need(!reviewed.nativeSession || !nativeSessions.has(reviewed.nativeSession) &&
        !reservedSessions.includes(reviewed.nativeSession), "Reused native reviewer session");
      if (reviewed.nativeSession) nativeSessions.add(reviewed.nativeSession);
    }
    replacements.push(reviewed);
    captures.push(capture);
    if (reviewed.failure) diagnostics.push({ packet: index + 1, classification: reviewed.failure,
      ...optional("reason", reviewed.reason), ...optional("detail", reviewed.detail) });
  }
  const failure = replayPacketSchedule(schedule, expect.runtime.packetConcurrency, replacements, true);
  if (localParent) {
    const priorSessions = new Set([...localParent.sessions, ...nativeSessionIds(localParent.replay.observations)]);
    need(sessions.every((session) => !priorSessions.has(session)) &&
      replacements.every((item) => !item.nativeSession || !priorSessions.has(item.nativeSession)),
    "Local fix reviewer session is not independent of the parent review");
  }
  const observations = retry ? priorObservations.map((item, index) => {
    const ordinal = packetNumbers.indexOf(index + 1);
    return ordinal < 0 ? item : replacements[ordinal];
  }) : replacements;
  const count = packetNumbers?.length ?? prepared.manifest.packets.length;
  const phase = failure?.failure ?? (launches.length === count ? "complete" : "incomplete-packets");
  return { sessions, captures, diagnostics, observations, phase, failure };
}
