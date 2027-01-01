#!/usr/bin/env node
import { stageConfig } from "./review-direct-adapters.mjs";
import { directReviewBoundary, checkedHostConfig, replayDirectPackets, workerSessions, createDirectInputLoader, createDirectPacket, createReviewCommands, createRuntimeSettingsValidator, pinnedFallbackRuntime, preparationSource, reviewCli } from "./review-preflight.mjs";
import { amendmentRepair, reviewScopeDigest, validateAmendmentAdmission } from "./review-schemas.mjs";
import { randomUUID } from "node:crypto";
import { writeSync } from "node:fs";
import { privatePath, recordsPath, resolveRecordsLayout } from "./agent-configuration.mjs";
import { lstat, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { bindAmendment, convergenceDecision, convergencePacket } from "./orchestration-core.mjs";
import { legacyReviewArtifacts, directReviewArtifacts, legacyReviewStatus, receiptContext, reviewPrompt } from "./review-direct-receipt.mjs";
import { buildExport, checkExport, checkSealedDirectory, digest, equal, hash, jsonBytes, need, parseStrictJson,
  git, protectedParent, readJson, reviewPolicy, reviewRepositoryRoots, sealDirectories, separate, totalLimit, utf8, validateReviewRequest } from "./review-inputs.mjs";
import { attemptNames, attemptRuntime, audit, capture, inspectPacket, replayCapture,
  checkPacketInputs, loadInputs, validateRuntime, observeDirectRuntime, prepareDirectExport, reviewExportPreflight, runDirectPacket, runDirectWithFallback } from "./review-runtime.mjs";
import { reviewBackends } from "./review-direct-supervisor.mjs";
import { autoDetachedWorkspace, reviewClock, trustedJson } from "./review-preflight.mjs";
import { tokenLaunchIdentity, checkProbeSpend, checkReviewSpend, writeReviewAdmission, withDirectReviewSettlement, withProbeSettlement } from "./review-spend.mjs";
import { upstreamClasses } from "./review-preflight.mjs";
import { piReviewer } from "./agent-role-adapters.mjs";
import { createAttempt, legacyReviewIdentity, publishResult, readClosed, readHandoff, requestBytes as workerRequestBytes, withReviewGitSnapshot, writeClosed } from "./worker-handoff.mjs";
import { packetConcurrency, replayPacketSchedule, schedulePackets } from "./review-preflight.mjs";

import { directReviewSettings } from "./agent-role-adapters.mjs";
import { secondConfig, directReviewHost, reviewerAuthHome, reviewerHelp, reviewerProvider } from "./review-direct-adapters.mjs";
import { primarySupplement, mergePacketReviews, verifyStaticStages, directPacketPrompt, ReceiptFramingError, verifyDirectPacket } from "./review-direct-receipt.mjs";
import { reviewProofLevels, usdMicros } from "./low-touch-policy.mjs";
import { citationReview, retainedLocalFix, retainedPacketRetry } from "./review-direct-worktree.mjs";
import { directReplayResult, legacyReplayResult, nativeReviewReport, optional } from "./run-implementer.mjs";
export { directReplayResult, legacyReplayResult, nativeReviewReport };

const probePrompt = "Do not call any tools. Reply with exactly REVIEW_PROBE_OK.";
const readSealed = (dir, name, limit = totalLimit) => readClosed(path.join(dir, name), limit, true);
const writeSealed = (dir, name, bytes) => writeClosed(path.join(dir, name), bytes, true);
const writeJson = (dir, name, value) => writeSealed(dir, name, jsonBytes(value));
const rawPath = (directory) => path.join(directory, "raw");
const reportPath = (directory) => path.join(directory, "report.md");

async function checkAttemptDirectories(directory) {
  await checkSealedDirectory(directory);
  await checkSealedDirectory(rawPath(directory));
}

async function publishAttempt(directory, expected, runtime, handoff, files, resultBytes) {
  if (handoff) return publishResult({ expected, runtime, result: handoff, files });
  for (const [name, bytes] of Object.entries(files)) await writeSealed(directory, name, bytes);
  await writeSealed(directory, "result.json", resultBytes());
}

async function replay(directory, request, expect, prepared, count, schedule) {
  const raw = rawPath(directory);
  const context = receiptContext(request, prepared);
  const packetCount = prepared.manifest.packets.length;
  const concurrency = packetConcurrency(expect.packetConcurrency);
  need(Number.isSafeInteger(count) && count >= 1 && count <= packetCount + 1, "Invalid capture count");
  const expectedNames = Array.from({ length: count }, (_, index) => attemptNames(index)).flat().sort();
  need(equal((await readdir(raw)).sort(), expectedNames), "Raw capture inventory mismatch");
  const probe = await replayCapture(raw, 0, expect);
  const reserved = [request.session, ...workerSessions(request.worker)];
  need(!reserved.includes(probe.runtime.session), "Probe session reused");
  const { session: probeSession, ...pin } = probe.runtime;
  const captures = [...probe.descriptors];
  const upstream = probe.upstreamStatus ? [{ packet: 0, classification: probe.upstreamStatus }] : [];
  const receipts = [];
  const reports = [];
  const packets = [];
  const sessions = [probeSession];
  let rejection = null;
  let phase = audit(probe, [], true) === null ? "probe-failed" : "complete";
  for (let index = 1; index < count; index++) {
    if (concurrency === 1) need(phase === "complete", "Capture exists after a failed launch");
    const observation = await replayCapture(raw, index, expect);
    const { session, ...runPin } = observation.runtime;
    need(equal(runPin, pin) && !sessions.includes(session) &&
      (index === 1 ? session === request.session : !reserved.includes(session)), "Packet runtime identity mismatch");
    sessions.push(session);
    captures.push(...observation.descriptors);
    if (observation.upstreamStatus) upstream.push({ packet: index, classification: observation.upstreamStatus });
    const inspected = inspectPacket(observation, request, context, prepared, index, reportPath(directory));
    packets.push(inspected);
    if (inspected.report !== undefined) reports.push({ index, report: inspected.report });
    if (inspected.receipt) receipts.push(inspected.receipt);
    if (concurrency === 1 && inspected.failure) {
      phase = inspected.failure;
      rejection = inspected.rejection ?? null;
    }
  }
  if (concurrency > 1) {
    const failure = replayPacketSchedule(schedule, concurrency, packets, phase === "complete");
    if (failure) {
      phase = failure.failure;
      rejection = failure.rejection ?? null;
    }
  }
  if (phase === "complete" && count !== packetCount + 1) phase = "incomplete-packets";
  const native = nativeReviewReport(reports, concurrency);
  return { phase, rejection, sessions, captures, upstream, receipts, native, schedule,
    runtime: attemptRuntime({ ...probe.runtime, session: request.session }) };
}

async function outcome(directory, request, expect, prepared, count, expected, schedule, retainedStatus) {
  const observed = await replay(directory, request, expect, prepared, count, schedule);
  return legacyReviewArtifacts(directory, request, expect, expected, observed, retainedStatus);
}

function expectedAttempt(directory, request, bytes) {
  return { directory, request: request.worker, requestSha256: hash(bytes) };
}

async function verify(directory, request, expect, prepared) {
  need(digest(expect.statusSha256) && request.worker.evidenceRoots.includes(directory), "Missing independently retained handover identity");
  await checkAttemptDirectories(directory);
  const statusBytes = await readSealed(directory, "status.json");
  need(hash(statusBytes) === expect.statusSha256, "Status changed after publication");
  const status = await readJson(path.join(directory, "status.json"), totalLimit, true);
  const requestBytes = await readSealed(directory, "request.md");
  need(requestBytes.equals(workerRequestBytes(request.worker)), "Worker request differs from independent identity");
  const expected = expectedAttempt(directory, request, requestBytes);
  const reconstructed = await outcome(directory, request, expect, prepared, status.count, expected, status.schedule, status);
  const resultBytes = await readSealed(directory, "result.json");
  if (reconstructed.handoff) {
    const handoff = await readHandoff({ expected, runtime: reconstructed.observed.runtime });
    need(equal(handoff.result, reconstructed.result), "Candidate handoff differs from replay");
  } else {
    need(resultBytes.equals(reconstructed.resultBytes), "Result differs from replay");
  }
  for (const [name, bytes] of Object.entries(reconstructed.files)) {
    need((await readSealed(directory, name)).equals(bytes), "Extracted report or lifecycle differs from raw capture");
  }
  need(statusBytes.equals(jsonBytes(legacyReviewStatus(directory, expect, legacyReviewIdentity(expect), status.count, reconstructed, resultBytes, requestBytes))),
    "Status differs from verified handover");
  return legacyReplayResult(await readdir(directory), request, status, reconstructed);
}

export async function runReview({ request, expect, prepared, directory, excluded, run, clock }) {
  const context = receiptContext(request, prepared);
  const concurrency = packetConcurrency(expect.packetConcurrency);
  need(concurrency === 1 || clock, "Concurrent packet review needs a bounded launch clock");
  need(separate(directory, request.worker.identity.workspace) && excluded.every((root) => separate(directory, root)),
    "Output overlaps review inputs or host authority");
  await protectedParent(directory);
  const expected = await createAttempt({ directory, request: request.worker, excludedRoots: [request.worker.identity.workspace, ...excluded] });
  const raw = rawPath(directory);
  await mkdir(raw, { mode: 0o700 });
  let count = 0;
  let schedule = [];
  const probeSession = randomUUID();
  const probeInput = { files: new Map(), prompt: probePrompt, session: probeSession,
    ...(clock ? { timeoutMs: clock.remaining() } : {}) };
  const probe = await run(concurrency > 1 ? { ...probeInput, begin: () => clock.remaining() } : probeInput);
  need(probe, "Review deadline expired before the automatic probe");
  validateRuntime(probe.runtime, expect);
  need(probe.runtime.session === probeSession, "Probe runtime session mismatch");
  await capture(raw, count++, probe);
  if (audit(probe, [], true) !== null) {
    const { session: unusedProbeSession, ...probePin } = probe.runtime;
    const sessions = new Set([probe.runtime.session, ...workerSessions(request.worker)]);
    const reference = reportPath(directory);
    const packetInput = (index) => {
      const packet = prepared.manifest.packets[index];
      const session = index === 0 ? request.session : randomUUID();
      need(!sessions.has(session), "Packet session reused");
      sessions.add(session);
      return { session, files: new Map(packet.paths.map((name) => [name, prepared.files.get(name)])),
        prompt: reviewPrompt(request, context, packet, index, prepared.manifest.packets.length, reference,
          probe.runtime.explicit?.client === piReviewer.client ? { tool: "read", argument: "path" } : undefined) };
    };
    const checkPacket = (observation, session, packet) => {
      const { session: observedSession, ...pin } = observation.runtime;
      need(observedSession === session && equal(pin, probePin), "Packet runtime differs from probe");
      return inspectPacket(observation, request, context, prepared, packet, reference);
    };
    if (concurrency === 1) {
      for (const index of prepared.manifest.packets.keys()) {
        if (clock && !await clock.next(index)) break;
        const input = packetInput(index);
        const observation = await run({ ...input, ...(clock ? { timeoutMs: clock.remaining() } : {}) });
        await capture(raw, count++, observation);
        if (checkPacket(observation, input.session, index + 1).failure) break;
      }
    } else {
      schedule = await schedulePackets(prepared.manifest.packets.length, concurrency, clock, async (packet, begin, halt) => {
        const input = packetInput(packet - 1);
        let retained;
        let upstreamStatus;
        let launched = false;
        let observation;
        try {
          observation = await run({ ...input, begin: () => {
            const remaining = begin();
            launched = remaining > 0;
            return remaining;
          }, onFailure: (status) => {
            if (!upstreamClasses.includes(status)) return;
            upstreamStatus ??= status;
            halt();
          }, retain: (value) => { retained = value; } });
        } catch {
          observation = { runtime: { ...probePin, session: input.session },
            proc: { code: null, signal: null, outcome: "runtime-error", quiescent: false, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) },
            ...retained, runtimeFailure: true };
        }
        if (!launched) {
          need(!observation || observation.runtimeFailure, "Concurrent runtime did not confirm its packet launch");
          return false;
        }
        need(observation, "Missing observation for a launched packet");
        if (upstreamStatus) observation = { ...observation, upstreamStatus };
        const passed = !checkPacket(observation, input.session, packet).failure;
        if (!passed) halt();
        await capture(raw, packet, observation);
        count++;
        return passed;
      });
    }
  }
  const reconstructed = await outcome(directory, request, expect, prepared, count, expected, schedule);
  const { observed, handoff, files, resultBytes } = reconstructed;
  await publishAttempt(directory, expected, observed.runtime, handoff, files, () => resultBytes);
  const status = jsonBytes(legacyReviewStatus(directory, expect, legacyReviewIdentity(expect), count, reconstructed,
    await readSealed(directory, "result.json"), await readSealed(directory, "request.md")));
  await writeSealed(directory, "status.json", status);
  await sealDirectories(directory);
  const statusSha256 = hash(status);
  await verify(directory, request, { ...expect, statusSha256 }, prepared);
  return { phase: observed.phase, statusSha256, deliveryAccepted: false, ...optional("rejection", observed.rejection) };
}

const settingsFromRuntime = createRuntimeSettingsValidator({ digest, directReviewSettings, reviewerProvider, reviewerHelp, reviewBackends });
const directPacket = createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError });

// The private expectation travels separately from the reviewer's request.
export async function loadDirectInputs(requestFile, expectFile) {
  const retained = await readJson(expectFile);
  const { amendmentAdmission, ...ordinary } = retained;
  const load = createDirectInputLoader({
    readJson: file => file === expectFile ? ordinary : readJson(file),
    validateReviewRequest, digest, settingsFromRuntime, reviewProofLevels, usdMicros,
  });
  const result = await load(requestFile, expectFile);
  const { request } = result;
  const { record, correction, priorLaunches } = request.snapshot;
  if (request.mode !== "approach" || (!correction?.amendment && !amendmentRepair(record))) {
    need(amendmentAdmission === undefined, "Unexpected amendment custody");
    return result;
  }
  const { workspace, inputs } = request.worker.identity;
  const root = path.dirname(expectFile);
  need(privatePath(root) && separate(root, workspace), "Missing private amendment records");
  const { value } = await trustedJson(expectFile, [workspace, requestFile], true);
  need(equal(value, retained), "Amendment expectation changed");
  const a = amendmentAdmission;
  validateAmendmentAdmission(request, ordinary, a);
  const { planningGrant: grant, usage } = a;
  need(a.verifierSha256 === hash(await readClosed(fileURLToPath(new URL("./orchestration-core.mjs", import.meta.url)))) &&
    a.reviewerSha256 === hash(await readClosed(fileURLToPath(import.meta.url))), "Unqualified amendment verifier");
  if (record.cumulativeCycles === 4) {
    const first = a.first;
    need(first?.workspace === workspace && first.lease === a.lease && first.usage.limit === usage.limit &&
      first.usage.reviews < usage.reviews && first.planningGrant.minutesUsed <= grant.minutesUsed &&
      equal(first.originalGrant, a.originalGrant) && first.integrationRef === a.integrationRef &&
      first.verifierSha256 === a.verifierSha256 && first.reviewerSha256 === a.reviewerSha256 &&
      digest(a.reservation.firstStatusSha256), "Missing consumed first review for amendment repair");
    const prior = a.firstProof;
    const pin = await readJson(prior.expect);
    const original = await readJson(prior.request);
    need(pin.statusSha256 === a.reservation.firstStatusSha256 && equal(pin.amendmentAdmission, first) &&
      original.snapshot.record.cumulativeCycles === 3 && original.session === first.reservation.session &&
      hash(jsonBytes(original)) === first.requestSha256, "First amendment proof differs");
    const replay = await reviewCommand(["--verify", "--request", prior.request, "--expect", prior.expect,
      "--export", prior.export, "--output", prior.output]);
    need(replay.approach?.historicalAction === "repair-packet" && equal(replay.approach.record, record),
      "Missing first amendment packet gap");
  }
  if (priorLaunches.length) {
    const [prior] = priorLaunches;
    const old = await readJson(prior.expect);
    const previous = old.amendmentAdmission;
    need(a.reservation.retryAuthorized === true && a.reservation.priorOutput === prior.output &&
      a.reservation.priorStatusSha256 === old.statusSha256 && digest(old.statusSha256) &&
      previous.reservation.failures === 0 && previous.lease === a.lease && equal(previous.decision, a.decision) &&
      previous.usage.reviews + 1 === usage.reviews && previous.usage.limit === usage.limit &&
      previous.usage.spendSha256 !== usage.spendSha256 && equal(previous.originalGrant, a.originalGrant) &&
      previous.integrationRef === a.integrationRef &&
      previous.planningGrant.minutesUsed <= grant.minutesUsed, "Unverified prior amendment attempt");
  }
  const packet = { inputs, packetHashes: { request: a.requestSha256 }, authorSession: request.worker.authority.authorSession,
    reviewerSession: request.session, correction: correction ?? undefined };
  bindAmendment(record, { ...a, packet });
  convergencePacket({ record, ...packet });
  return { request, expect: retained };
}

export async function verifyAmendmentRetry(request, expect, directory) {
  need(request.snapshot.priorLaunches.length === 1 && expect.amendmentAdmission,
    "Missing prior amendment launch");
  const prepared = await checkExport(directory, expect.exportSha256, request);
  await checkPrior(request, expect, prepared);
}

export async function currentAmendment(request, expectFile, admission, transition, output) {
  const { workspace, change } = request.worker.identity;
  const file = path.join(path.dirname(expectFile), change + ".current.json");
  const { value: current } = await trustedJson(file, [workspace, expectFile], true);
  const { integrationRef, decision, at } = admission;
  const now = Date.now();
  need(Date.parse(at) <= now && now < Date.parse(decision.expiresAt) &&
    /^refs\/(?:heads|remotes)\/[a-zA-Z0-9._/-]+$/.test(integrationRef) &&
    utf8(git(workspace, "rev-parse", "--verify", integrationRef + "^{commit}")).trim() === decision.target,
  "Expired decision or moved integration tip");
  if (!transition) {
    const expected = output ? { ...admission, dispatch: { output, attempt: request.worker.identity.attempt } } : admission;
    need(equal(current, expected), "Stale or unavailable charter reservation");
    return;
  }
  const { reservation, settlement, ...fixed } = current;
  need(equal({ ...fixed, reservation: admission.reservation }, admission) &&
    equal(reservation, { ...admission.reservation, state: "consumed", chargedSha256: hash(jsonBytes(transition)) }) &&
    settlement?.reviews === admission.usage.reviews + 1 && settlement.reviews <= admission.usage.limit &&
    digest(settlement.spendSha256) && settlement.spendSha256 !== admission.usage.spendSha256 &&
    settlement.statusSha256 === (await readJson(expectFile)).statusSha256 &&
    Number.isFinite(settlement.minutesUsed) && settlement.minutesUsed >= admission.planningGrant.minutesUsed &&
    settlement.minutesUsed < admission.planningGrant.minutes, "Missing current consumed amendment or settlement");
}

const packetCaptureName = (index, second = false) => `${index + 1}${second ? "-second" : ""}.jsonl`;

async function deriveDirect(directory, request, expect, prepared, launches, schedule, retry = null, localParent = null, depth = 0, pairedReservation) {
  need(expect.runtime && digest(expect.exportSha256) && Array.isArray(launches) &&
    launches.length <= prepared.manifest.packets.length, "Unbound Direct-CLI packet captures");
  const cross = expect.runtime.client === "claude" && expect.fallbackRuntime;
  if (expect.secondOpinionRuntime || expect.apiKeyFailover || cross) {
    const { scopeSha256, qualifications, identityPin, budget } = pairedReservation ?? {};
    need((!expect.secondOpinionRuntime || digest(qualifications?.nativeQualificationsSha256)) &&
      (!cross || digest(qualifications?.fallbackQualificationSha256)) &&
      (!expect.apiKeyFailover || digest(qualifications?.apiKeyQualificationSha256)) &&
      scopeSha256 === reviewScopeDigest(request, expect, qualifications, identityPin, budget),
    "Second opinion reservation differs from retained inputs");
  }
  verifyStaticStages(request, expect, prepared);
  const raw = rawPath(directory);
  need(equal((await readdir(raw)).sort(), launches.flatMap((item, index) =>
    [packetCaptureName(index), ...(item.secondOpinion ? [packetCaptureName(index, true)] : [])]).sort()),
    "Direct-CLI capture inventory differs");
  const { sessions, captures, diagnostics, observations, phase, failure } = await replayDirectPackets({
    request, expect, prepared, launches, schedule, retry, localParent, directPacket,
    primarySupplement, mergePacketReviews,
    readCapture: (ordinal, second) => readSealed(raw, packetCaptureName(ordinal, second), 4 * 1024 * 1024),
  });
  const complete = phase === "complete";
  const citations = request.mode === "candidate" && (complete || expect.maxBudgetUsd === undefined)
    ? await citationReview(request, expect, prepared, observations, sessions, verifyDirect, depth, complete) : undefined;
  const requestBytes = workerRequestBytes(request.worker);
  const bound = expectedAttempt(directory, request, requestBytes);
  const artifacts = directReviewArtifacts({ directory, request, expect, pairedReservation, launches, schedule, captures, diagnostics,
    observations, phase, failure, sessions, citations, requestBytes, bound });
  return { phase, sessions, ...artifacts, failure, bound, observations, citations };
}

async function verifyDirect(directory, request, expect, prepared, internal = false, retry = null, localParent = null, depth = 0) {
  need(digest(expect.statusSha256) && request.worker.evidenceRoots.includes(directory), "Missing independent Direct-CLI status pin");
  await checkAttemptDirectories(directory);
  const statusBytes = await readSealed(directory, "status.json");
  need(hash(statusBytes) === expect.statusSha256, "Direct-CLI status changed after publication");
  const launch = parseStrictJson(await readSealed(directory, "launch.json"));
  const replay = await deriveDirect(directory, request, expect, prepared, launch.launches, launch.schedule, retry, localParent, depth, launch.pairedReservation);
  need((await readSealed(directory, "request.md")).equals(workerRequestBytes(request.worker)), "Changed Direct-CLI worker request");
  for (const [name, bytes] of Object.entries(replay.files)) {
    need((await readSealed(directory, name)).equals(bytes), "Direct-CLI reconstructed evidence differs");
  }
  const resultBytes = await readSealed(directory, "result.json");
  if (replay.handoff) {
    const handoff = await readHandoff({ expected: replay.bound, runtime: replay.runtime });
    need(equal(handoff.result, replay.handoff), "Direct-CLI handoff differs from offline replay");
  } else need(resultBytes.equals(jsonBytes(replay.result)), "Direct-CLI result differs from offline replay");
  need(statusBytes.equals(replay.status(resultBytes)), "Direct-CLI evidence inventory or disposition differs");
  return directReplayResult(await readdir(directory), replay, internal);
}


async function directLaunch({ checkHostPin, fallbackObserved, paidObserved, failover, secondObserved, tokenLimits, pairedReservation, directory, request, expect, prepared, config, executable, python, exportDirectory, excluded, repositoryRoots, retry, localParent }) {
  await protectedParent(directory);
  await createAttempt({ directory, request: request.worker, excludedRoots: [...excluded, ...repositoryRoots] });
  const raw = rawPath(directory);
  await mkdir(raw, { mode: 0o700 });
  const cancellation = new AbortController();
  const cancel = () => cancellation.abort();
  const signalNames = ["SIGINT", "SIGTERM"];
  for (const name of signalNames) process.on(name, cancel);
  const packetNumbers = retry ? request.packetRetry.packets : null;
  const count = packetNumbers?.length ?? prepared.manifest.packets.length;
  const { budget } = request.worker;
  const heldLimit = budget.unit === "minutes" ? budget.limit * 60_000 : Infinity;
  const defaultLimit = count * (1 + Number(Boolean(secondObserved || expect.fallbackRuntime)) + Number(Boolean(paidObserved))) * config.timeoutMs + Math.max(0, count - 1) * (config.interPacketDelayMs ?? 0);
  const clock = reviewClock({ ...config, runTimeoutMs: Math.min(config.runTimeoutMs ?? defaultLimit, heldLimit) },
    count, { signal: cancellation.signal });
  const launches = [];
  const telemetry = [];
  const packetRequest = retry?.prior ?? request;
  const context = receiptContext(packetRequest, prepared);
  const usedSessions = new Set([...workerSessions(request.worker), ...(retry?.verified.sessions ?? [])]);
  let baseline;
  try {
    const schedule = await schedulePackets(count, config.packetConcurrency, clock, async (packet, begin, halt, stop) => {
      const ordinal = packet - 1;
      const index = packetNumbers ? packetNumbers[ordinal] - 1 : ordinal;
      const approvedSession = stage => expect.staticAgyQualifications?.find(entry => entry.stage === stage)?.sessions[index];
      const session = approvedSession(1) ?? (ordinal === 0 ? request.session : randomUUID());
      need(!retry || !retry.verified.sessions.includes(session), "Retried reviewer session is not fresh");
      need(!usedSessions.has(session), "Reused primary session");
      usedSessions.add(session);
      const prompt = directPacketPrompt(packetRequest, context, prepared, index, session, config.reviewer, config.maxBudgetUsd, expect.proofLevel);
      const signal = AbortSignal.any([cancellation.signal, stop]);
      const observation = await runDirectWithFallback({ request: packetRequest, expect, prepared, config, executable, python, exportDirectory,
        excluded: [...excluded, directory, ...request.worker.evidenceRoots, ...repositoryRoots], index, session, prompt, begin,
        signal, fallbackObserved, paidObserved, failover, tokenLimits, usedSessions, checkHostPin }, context, clock);
      if (!observation) return false;
      const { launch } = observation;
      telemetry[ordinal] = observation.costTelemetry;
      let { stdout } = observation;
      baseline ??= launch.before;
      if (launch.diagnostic === null && !equal(baseline, launch.before)) {
        launch.diagnostic = "integrity-failed";
        stdout = Buffer.alloc(0);
      }
      launches[ordinal] = launch;
      const reviewed = directPacket(packetRequest, expect, prepared, index, launch, stdout);
      await writeSealed(raw, packetCaptureName(ordinal), stdout);
      if (reviewed.failure) {
        halt();
        return false;
      }
      if (!secondObserved) return true;
      const second = secondConfig(config);
      const nextSession = approvedSession(2) ?? randomUUID();
      const supplement = primarySupplement(reviewed.receipt);
      const nextPrompt = directPacketPrompt(request, context, prepared, index, nextSession,
        second.reviewer, second.maxBudgetUsd, second.proofLevel);
      const secondExpect = { ...expect, runtime: expect.secondOpinionRuntime };
      const next = await runDirectPacket({ request, prepared, expect: secondExpect, index,
        session: nextSession, prompt: nextPrompt, supplement, exportDirectory,
        config: { ...second, tokenAccounting: config.tokenAccounting, tokenLimit: tokenLimits?.[1],
          maxRequests: tokenLimits?.[1].maxRequests },
        executable: secondObserved.executable, python: secondObserved.python,
        excluded: [...excluded, directory, ...request.worker.evidenceRoots, ...repositoryRoots],
        expectedBefore: launch.after, signal,
        begin: () => signal.aborted ? 0 : clock.remaining() });
      if (!next) {
        halt();
        return false;
      }
      launch.secondOpinion = next.launch;
      telemetry[ordinal] = [observation.costTelemetry, next.costTelemetry];
      await writeSealed(raw, packetCaptureName(ordinal, true), next.stdout);
      const result = directPacket(request, secondExpect, prepared, index, next.launch, next.stdout, supplement);
      if (result.failure) halt();
      return !result.failure;
    });
    if (retry) retry = await retainedPacketRetry(request, expect, exportDirectory, verifyDirect);
    if (localParent) localParent = await retainedLocalFix(request, expect, prepared, verifyDirect);
    const replay = await deriveDirect(directory, request, expect, prepared, launches, schedule, retry, localParent, 0, pairedReservation);
    const { bound, runtime, handoff, files, result, citations, proof } = replay;
    await publishAttempt(directory, bound, runtime, handoff, files, () => jsonBytes(result));
    const status = replay.status(await readSealed(directory, "result.json"));
    await writeSealed(directory, "status.json", status);
    await sealDirectories(directory);
    const statusSha256 = hash(status);
    const verified = await verifyDirect(directory, request, { ...expect, statusSha256 }, prepared, false, retry, localParent);
    const { phase, transport, coverage, reviewerExecution, rejection } = verified;
    return { phase, transport, coverage, ...proof, statusSha256, ...optional("reviewerExecution", reviewerExecution),
      ...(config.schemaVersion === 4 ? { openCitations: Boolean(citations?.pending.length),
        citationResolved: Boolean(request.snapshot.citationPrior && proof.proofComplete && citations?.pending.length === 0) } : {}),
      ...optional("rejection", rejection),
      settled: launches.every(({ process, fallback, secondOpinion, paid }) => process.quiescent === true &&
        (!paid || paid.process.quiescent === true) &&
        (!fallback || fallback.process.quiescent === true) && (!secondOpinion || secondOpinion.process.quiescent === true)),
      ...(config.tokenAccounting ? { tokenTelemetry: telemetry.flat(), tokenLaunches: launches.map(tokenLaunchIdentity) } :
        { costTelemetry: telemetry.flat() }), deliveryAccepted: false };
  } finally {
    for (const name of signalNames) process.off(name, cancel);
  }
}

export function reviewStageExecutables(directory, { secondObserved, fallbackObserved, paidObserved }) {
  const files = [secondObserved, fallbackObserved, paidObserved].filter(Boolean).map(stage => stage.executable);
  need(!directory || files.every(file => separate(directory, file)), "Direct-CLI output overlaps protected host or review paths");
  return files;
}

async function directCommand(command, mode, options) {
  const { request: requestFile, expect: expectFile, export: exportDirectory, output: directory, project: projectOption,
    admission, template, "host-config": hostOverride, "operator-key": operatorKey, "budget-extension": extension } = options;
  const { request, expect } = await loadDirectInputs(requestFile, expectFile);
  need(!request.packetRetry || command !== "--prepare", "Packet retry reuses the original sealed export");
  need(mode === null || request.mode === mode, "CLI mode differs from Direct-CLI request");
  const { identity: { workspace, change }, evidenceRoots } = request.worker;
  const { packetRetry } = request;
  const source = await preparationSource(command, options, request);
  const checkCurrent = async () => {
    if (expect.amendmentAdmission) await currentAmendment(request, expectFile,
      expect.amendmentAdmission, undefined, command === "--mode" ? directory : undefined);
  };
  if (command !== "--verify") await checkCurrent();
  const needsLayout = command !== "--verify" && (!hostOverride || projectOption ||
    source && path.basename(workspace) === change + "-candidate");
  const project = needsLayout ? projectOption ?? (source ?
    path.basename(utf8(git(source, "worktree", "list", "--porcelain", "-z")).split("\0")[0].slice(9)) : null) : null;
  need(!needsLayout || project, "Select --project when using the default review host configuration");
  const layout = needsLayout ? resolveRecordsLayout({ project, change, repo: source, hostConfig: hostOverride,
    configRoot: options["config-root"], recordsRoot: options["records-root"], cacheRoot: options["cache-root"] }) : null;
  const autoWorkspace = command === "--prepare" && source ? await autoDetachedWorkspace(request, source, layout) : null;
  const policy = request.standalone
    ? { directReviewer: true, proofLevel: "whole-file-read" }
    : await reviewPolicy(request);
  if (expect.amendmentAdmission) need(policy?.directReviewer && policy.proofLevel &&
    policy.phases.includes("planning") && expect.amendmentAdmission.usage.limit <= policy.maxReviews,
  "Integrated review policy does not cover the charter amendment");
  const { proofLevel, versioned, localFix, citation, localRoots, excluded } = directReviewBoundary(request, expect, policy, command, options);
  const loadEvidence = async () => {
    const retry = packetRetry ? await retainedPacketRetry(request, expect, exportDirectory, verifyDirect) : null;
    const prepared = retry?.prepared ?? await checkExport(exportDirectory, expect.exportSha256, request);
    const localParent = localFix ? await retainedLocalFix(request, expect, prepared, verifyDirect) : null;
    return { retry, prepared, localParent };
  };
  if (command === "--verify") {
    need([exportDirectory, requestFile, expectFile].every((root) => separate(directory, root)),
      "Output overlaps retained inputs");
    const { retry, prepared, localParent } = await loadEvidence();
    await checkPrior(request, expect, prepared);
    return verifyDirect(directory, request, expect, prepared, false, retry, localParent);
  }
  need(request.mode !== "approach" || request.receiptSchemaVersion === 2,
    "New approach reviews require compact receipt schema 2");
  const repositoryRoots = reviewRepositoryRoots(workspace);
  need(repositoryRoots.every((root) => separate(exportDirectory, root)), "Export overlaps a Git worktree or common directory");
  const hostFile = hostOverride ?? layout.hostConfig;
  if (!hostOverride) {
    need(recordsPath(path.dirname(hostFile), { privateDirectory: true }), "Missing private host configuration directory");
    const info = await lstat(hostFile);
    need(privatePath(hostFile, info) && (process.platform === "win32" || (info.mode & 0o7777) === 0o600),
      "Default host configuration must be private");
  } else if (!layout && path.basename(path.dirname(hostFile)).toLowerCase() === "host-configs") {
    process.emitWarning(`Using pinned legacy host configuration at ${hostFile}; it will be retained in place.`);
  }
  const { value, configurationSha256 } = await trustedJson(hostFile, excluded);
  need(configurationSha256 === expect.configurationSha256, "Direct-CLI host configuration pin differs");
  const hostConfig = directReviewHost(value);
  const config = checkedHostConfig(request, expect, policy, versioned, hostConfig, settingsFromRuntime);
  if (config.localHarness !== undefined) {
    const retained = await trustedJson(expectFile, excluded.filter((root) => root !== expectFile), true);
    need(equal(retained.value, expect), "Host expectation changed during admission");
  }
  const launchRoots = [...excluded, ...repositoryRoots, hostFile, directory, admission, template, operatorKey,
    extension, options["cost-control"], options["static-agy"]].filter(Boolean);
  if (config.secondOpinionReviewer) {
    const homes = [config.authentication?.home, config.secondOpinionReviewer.authentication?.home];
    if (homes.every(Boolean)) need(separate(...homes), "Reviewer authentication homes overlap");
  }
  const cross = config.client === "claude" && config.fallbackReviewer;
  const paid = config.apiKeyFailover;
  if (paid) need(launchRoots.every(root => separate(root, paid.authentication.envFile)),
    "Failover credential overlaps protected review inputs");
  if (cross) {
    const home = reviewerAuthHome(config, { excluded: launchRoots }).HOME;
    need(separate(home, cross.authentication.home), "Reviewer authentication homes overlap");
  }
  const fallbackObserved = cross && await observeDirectRuntime(stageConfig(config, cross), launchRoots);
  const paidObserved = paid && await observeDirectRuntime(stageConfig(config, paid), launchRoots);
  const observed = await observeDirectRuntime(config, launchRoots);
  const { python, executable, runtime } = observed;
  const secondObserved = config.secondOpinionReviewer &&
    await observeDirectRuntime(secondConfig(config), launchRoots);
  if (secondObserved) {
    if (expect.runtime) need(equal(expect.secondOpinionRuntime, secondObserved.runtime),
      "Installed second opinion runtime differs");
  }
  const stageExecutables = reviewStageExecutables(directory, { secondObserved, fallbackObserved, paidObserved });
  launchRoots.push(...stageExecutables);
  if (expect.runtime) need(equal(expect.runtime, runtime), "Installed Direct-CLI runtime differs from independent expectation");
  const runtimeReadback = { runtime,
    ...(secondObserved && { secondOpinionRuntime: secondObserved.runtime }),
    ...(versioned ? {} : { maxBudgetUsd: config.maxBudgetUsd }), ...optional("proofLevel", proofLevel),
    ...(paid && { apiKeyFailover: { runtime: paidObserved.runtime, proofLevel, maxBudgetUsd: paid.maxBudgetUsd } }),
    ...(config.fallbackReviewer ? { fallbackRuntime: fallbackObserved?.runtime ?? pinnedFallbackRuntime(runtime, config.fallbackReviewer) } : {}) };
  if (expect.runtime) need(equal(expect.fallbackRuntime ?? null, runtimeReadback.fallbackRuntime ?? null), "Fallback runtime pin differs");

  if (expect.runtime) need(equal(expect.apiKeyFailover ?? null, runtimeReadback.apiKeyFailover ?? null),
    "Claude paid runtime pin differs");
  const bound = { ...expect, ...runtimeReadback };
  const preflight = (prepared) => reviewExportPreflight({ prepared, command, request, config, expect, options,
    excluded, hostFile, source, directory, configurationSha256 });
  if (command === "--prepare") {
    if (localFix || citation) {
      const prepared = await buildExport(request);
      if (localFix) await retainedLocalFix(request, bound, prepared, verifyDirect);
      if (citation) await citationReview(request, bound, prepared, [], [], verifyDirect);
    }
    return prepareDirectExport({ request, options, expect, hostFile, configurationSha256,
      exportDirectory, launchRoots, observed, secondObserved, stageExecutables, excluded, repositoryRoots, runtimeReadback, policy, config, autoWorkspace, preflight });
  }
  const { retry, prepared, localParent } = await loadEvidence();
  preflight(prepared);
  verifyStaticStages(request, bound, prepared);
  if (citation) await citationReview(request, expect, prepared, [], [], verifyDirect);
  receiptContext(request, prepared);
  await checkPrior(request, expect, prepared);
  const spendContext = { transport: "direct-cli", file: admission, policy, request, expect: bound, prepared, config,
    excluded: [...excluded, hostFile, executable, python, ...stageExecutables],
    extensionFiles: operatorKey && { key: operatorKey, sha256: options["operator-key-sha256"], record: extension } };
  const checkEnvironment = (spend) => {
    if (spend.policy.budget?.mode === "tokens") checkPacketInputs(request, prepared, config, spend.tokenLimits);
    reviewerAuthHome(config, { excluded: [...launchRoots, spend.root] });
    if (cross) reviewerAuthHome(stageConfig(config, cross), { excluded: [...launchRoots, spend.root] });
    if (secondObserved) reviewerAuthHome(secondConfig(config), { excluded: [...launchRoots, spend.root] });
  };
  if (command === "--admit") {
    need(expect.runtime, "Offline admission requires a retained runtime");
    spendContext.excluded.push(...repositoryRoots);
    await writeReviewAdmission({ ...spendContext, template }, checkEnvironment);
  }
  await checkCurrent();
  const spend = admission ? await checkReviewSpend(spendContext) : null;
  if (spend) checkEnvironment(spend);
  if (["--check", "--admit"].includes(command)) return { exportSha256: expect.exportSha256, packets: prepared.manifest.packets.length,
    ...runtimeReadback, ...(spend ? { admission: spend.policy.mode, scope: spend.scope } : {}),
    ...optional("ledgerIdentity", spend?.ledgerIdentity) };
  need(expect.runtime && expect.statusSha256 === undefined && spend, "Missing runtime expectation or durable review reservation");
  const retainedInputs = [hostFile, exportDirectory, requestFile, expectFile, admission];
  need(evidenceRoots.includes(directory) &&
    [...repositoryRoots, ...retainedInputs, executable, python]
      .every((root) => separate(directory, root)), "Direct-CLI output overlaps protected host or review paths");
  await protectedParent(directory);
  await newAttemptPath(directory);
  const checkHostPin = async () => {
    const retained = await trustedJson(hostFile, excluded);
    need(retained.configurationSha256 === configurationSha256, "Direct-CLI host configuration pin differs");
  };
  await checkCurrent();
  return withDirectReviewSettlement(spend, failover => directLaunch({
    fallbackObserved, paidObserved, failover, checkHostPin, directory, request, expect, prepared,
    secondObserved, tokenLimits: spend.tokenLimits, pairedReservation: spend.pairedReservation,
    config: { ...config, tokenAccounting: spend.tokenLimits && spend.policy.budget, maxRequests: spend.tokenLimits?.[0].maxRequests },
    python, executable, exportDirectory, repositoryRoots, retry, localParent,
    excluded: [workspace, ...retainedInputs, spend.root,
      operatorKey, extension, executable, python, ...stageExecutables, ...localRoots].filter(Boolean) }));
}

const { checkPrior, directProbe } = createReviewCommands({ loadDirectInputs, loadInputs, packetConcurrency, verifyDirect, verify, convergenceDecision, trustedJson, directReviewHost, observeDirectRuntime, performance, checkProbeSpend, protectedParent, newAttemptPath, reviewerAuthHome, withProbeSettlement, receiptContext, directPacketPrompt, runDirectPacket, directPacket, writeJson, writeClosed, sealDirectories });

export const crossCritiqueDependencies = { loadDirectInputs, verifyDirect, settingsFromRuntime };
export const reviewCommand = argv => withReviewGitSnapshot(() => runReviewCommand(argv));

async function runReviewCommand(argv) {
  const { command, mode, options } = reviewCli(argv);
  if (["--probe-check", "--probe"].includes(command)) return directProbe(command, options);
  const { expect: expectFile, request: requestFile, export: exportDirectory, output } = options;
  const { schemaVersion } = await readJson(expectFile);
  need(schemaVersion === 2 || !options["auto-detached-workspace"], "Automatic detached workspace requires Direct-CLI review");
  if (schemaVersion === 2) return directCommand(command, mode, options);
  const { request, expect } = await loadInputs(requestFile, expectFile);
  need(!(await reviewPolicy(request))?.directReviewer, "The integrated parent requires Direct-CLI evidence");
  need(command === "--verify", "Use the original independently pinned reviewer for an earlier integrated parent");
  need([exportDirectory, requestFile, expectFile].every((root) => separate(output, root)), "Output overlaps retained inputs");
  const prepared = await checkExport(exportDirectory, expect.exportSha256, request);
  await checkPrior(request, expect, prepared);
  return verify(output, request, expect, prepared);
}

async function newAttemptPath(directory) {
  try { await lstat(directory); }
  catch (error) { if (error.code === "ENOENT") return; throw error; }
  throw new Error("Expected an unused review output path");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  try {
    const result = await reviewCommand(process.argv.slice(2));
    writeSync(1, JSON.stringify(result) + "\n");
    if (result.outcome === "escalate" || result.phase !== undefined && result.phase !== "complete") process.exitCode = 1;
  } catch (error) {
    writeSync(2, error.disposition ? JSON.stringify(error.disposition) + "\n" :
      `Review stopped: ${error.code ? "unsafe, missing or existing local artifact (" + error.code + ")" : error.message}\n`);
    process.exitCode = 1;
  }
}
