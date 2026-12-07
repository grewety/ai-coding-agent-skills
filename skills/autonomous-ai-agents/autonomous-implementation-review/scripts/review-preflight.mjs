export { autoDetachedWorkspace, checkExportHostPaths } from "./worker-handoff.mjs";
export { createReviewCommands } from "./review-direct-worktree.mjs";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { link, lstat, unlink } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { absolute, digest, equal, fields, fileLimit, git, hash, jsonBytes, maxPackets, need, parseStrictJson, relative, separate, sha, text, utf8, uuid } from "./review-inputs.mjs";
import { readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
import path from "node:path";
import { createPublicKey, randomUUID, verify } from "node:crypto";
import { charterReadOnlyBoundary } from "./orchestration-core.mjs";
import { reviewAuthority, reviewPacketCount, reviewPacketLimit, usdMicros } from "./low-touch-policy.mjs";

export function createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError }) {
  return function directPacket(request, expect, prepared, index, launch, stdout) {
    try {
      let runtime = expect.runtime;
      if (launch.fallback) {
        const { fallback, ...primary } = launch;
        const failed = verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index,
          launch: primary, stdout: Buffer.alloc(0), runtime, maxBudgetUsd: expect.maxBudgetUsd,
          proofLevel: expect.proofLevel, reference: "direct-cli:" + request.session,
          requireUpstreamProof: true, versioned: expect.maxBudgetUsd === undefined });
        need(expect.fallbackRuntime && ["upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable"].includes(failed.failure) &&
          primary.process.quiescent === true && primary.process.outcome === "exit" &&
          Number.isSafeInteger(primary.process.code) && primary.process.code > 0 && primary.process.signal === null &&
          equal(primary.before, primary.after) && equal(primary.before, fallback.before) &&
          primary.exportBefore && primary.exportAfter && primary.copyBefore && primary.copyAfter &&
          uuid(fallback.session) && fallback.session !== primary.session && !fallback.fallback, "Invalid pinned fallback evidence");
        runtime = expect.fallbackRuntime;
        launch = fallback;
      }
      const result = verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index, launch,
        versioned: expect.maxBudgetUsd === undefined,
        stdout, runtime, maxBudgetUsd: expect.maxBudgetUsd, proofLevel: expect.proofLevel, reference: "direct-cli:" + request.session });
      return expect.fallbackRuntime && !result.failure ? { ...result, reviewer: { runtime, session: launch.session } } : result;
    } catch (error) {
      const failure = { failure: request.mode === "approach" ? "invalid-receipt" : "receipt-invalid",
        ...(request.mode === "candidate" ? { rejection: { packet: index + 1, packetSha256: launch.inventorySha256,
          target: request.snapshot.target, session: launch.session } } : {}) };
      return expect.proofLevel ? { ...failure, reason: (request.reviewProtocol === "incremental-v1" ?
        error instanceof ReceiptFramingError : /framing|markers|preamble/.test(error.message)) ?
        "receipt-framing" : "packet-proof", ...(error instanceof ReceiptFramingError && error.nativeSession ?
          { nativeSession: error.nativeSession } : {}) } : failure;
    }
  };
}

export function pinnedFallbackRuntime(runtime, fallback) {
  need(runtime?.client === "agy" && runtime.model === "claude-opus-5-5-medium" &&
    runtime.authenticationMode === "native-home" && fallback?.client === "agy" &&
    fallback.model === "gemini-4-carbon-medium", "Invalid pinned fallback runtime");
  const result = { ...runtime, model: fallback.model };
  delete result.reasoningEffort;
  if (fallback.reasoningEffort !== undefined) result.reasoningEffort = fallback.reasoningEffort;
  return result;
}

export function directRuntime(expect, session, observations) {
  const reviewer = observations.find((item) => item?.reviewer)?.reviewer;
  const { client, model, version, provider } = reviewer?.runtime ?? expect.runtime;
  return { adapter: client, client, model, version, session: reviewer?.session ?? session, provider,
    configurationSource: expect.configurationSha256, configurationScope: "direct-cli", readOnly: true };
}

export function mixedReviewerExecution(observations) {
  const packets = observations.flatMap(({ reviewer }, index) => reviewer ?
    [{ packet: index + 1, session: reviewer.session, model: reviewer.runtime.model }] : []);
  const models = [...new Set(packets.map(({ model }) => model))];
  return models.length > 1 ? { mixedModels: true, models, packets } : undefined;
}

export function collectFallbackSession(launch, sessions, priorSessions, nativeSessions, request) {
  if (!launch.fallback) return;
  const session = launch.fallback.session;
  need(!sessions.includes(session) && !priorSessions.includes(session) && !nativeSessions.has(session) &&
    ![request.worker.identity.implementerSession, request.worker.authority.authorSession,
      request.worker.authority.orchestrator].includes(session), "Reused fallback session");
  sessions.push(session);
}

export function verifyReviewContainmentPolicy(request, policy, command) {
  need(!request.containmentClassification || policy.fallbackAllowed, 'Containment policy not adopted');
  if (request.mode === 'approach' && policy.fallbackAllowed && command !== '--verify') {
    need(request.containmentClassification === 'charter-v1', 'Adopted approach review requires declared containment classification');
  }
}

// An attachment is redundant only when the reviewed postimage is present and
// byte-identical. Gate and targeted-fix evidence remains independently named.
export { deduplicateAttachments } from "./review-inputs.mjs";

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
  for (const [index, packet] of manifest.packets.entries()) {
    need(packet.paths.length <= maxTurns - 10,
      `Packet ${index + 1} requires ${packet.paths.length} whole-file reads. maxTurns ${maxTurns} allows ${maxTurns - 10} after reserve.`);
  }
}

export function reviewClock(config, count, { signal, now = () => performance.now(), wait = delay } = {}) {
  const interval = config.interPacketDelayMs ?? 0;
  const deadline = now() + (config.runTimeoutMs ?? (count + (config.schemaVersion === 3 ? 0 : 1)) * config.timeoutMs + Math.max(0, count - 1) * interval);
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

// A prepared packet enters the schedule only when the runtime is about to
// start its sandbox. The same callback checks the deadline and failure latch.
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

export function createReviewValidation({ plain, digest, maxPackets, validateRequest, validatePlanningInputs, sha, canonical }) {
function inventory(value) {
  need(plain(value) && Object.keys(value).length <= 256 &&
    Object.entries(value).every(([name, sha256]) => relative(name) && digest(sha256)), "Invalid approved file inventory");
}

function validateReviewRequest(request) {
  fields(request, ["schemaVersion", "mode", "session", "worker", "snapshot", "attachments", "limits"], "review request", ["policy", "fileAcceptance", "reviewProtocol", "packetRetry", "receiptSchemaVersion", "containmentClassification", "standalone"]);
  need(request.standalone === undefined || request.standalone === true && !request.policy && request.mode === "candidate",
    "Invalid standalone review selection");
  need(request.reviewProtocol === undefined || request.reviewProtocol === "incremental-v1" && request.policy,
    "Unsupported or unbound review protocol");
  need(request.receiptSchemaVersion === undefined || request.receiptSchemaVersion === 2 && request.mode === "approach",
    "Unsupported receipt schema version");
  need(request.containmentClassification === undefined || request.mode === "approach" && request.policy &&
    request.containmentClassification === "charter-v1" &&
    request.snapshot?.record?.charter?.boundaries?.includes(charterReadOnlyBoundary), "Unbound containment classification");
  if (request.packetRetry !== undefined) {
    const retry = request.packetRetry;
    fields(retry, ["priorDirectory", "priorStatusSha256", "priorRequestPath", "priorRequestSha256", "packets"], "packet retry");
    need(request.reviewProtocol === "incremental-v1" && request.mode === "candidate" &&
      absolute(retry.priorDirectory) && absolute(retry.priorRequestPath) &&
      separate(retry.priorDirectory, retry.priorRequestPath) && digest(retry.priorStatusSha256) &&
      digest(retry.priorRequestSha256) && Array.isArray(retry.packets) && retry.packets.length > 0 &&
      retry.packets.length <= maxPackets && retry.packets.every((packet, index) =>
        Number.isSafeInteger(packet) && packet >= 1 && packet <= maxPackets &&
        (index === 0 || retry.packets[index - 1] < packet)), "Invalid packet retry binding");
  }
  need(request.schemaVersion === 1 && ["candidate", "approach"].includes(request.mode) && uuid(request.session), "Invalid review request version, mode or session");
  const w = request.worker;
  validateRequest(w);
  need(plain(w?.identity) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(w.identity.change) &&
    absolute(w.identity.workspace) && plain(w.authority) && w.identity.role === (request.mode === "candidate" ? "reviewer" : "approach-reviewer") &&
    ![w.identity.implementerSession, w.authority.authorSession, w.authority.orchestrator].includes(request.session), "Invalid independent worker binding");
  inventory(w.identity.inputs);
  if (!request.standalone) validatePlanningInputs(w.identity.change, w.identity.inputs, undefined, Boolean(request.policy));
  if (request.policy !== undefined) {
    fields(request.policy, ["parent", "target"], "integrated policy binding", ["planningModes", "finishReference"]);
    need(sha(request.policy.parent) && sha(request.policy.target) &&
      (request.policy.finishReference === undefined || request.mode === "candidate" && text(request.policy.finishReference)),
    "Invalid integrated policy binding");
  }
  if (request.fileAcceptance !== undefined) {
    need(Array.isArray(request.fileAcceptance) && request.fileAcceptance.length > 0 && request.fileAcceptance.length <= 256,
      "Invalid file-specific acceptance list");
    for (const entry of request.fileAcceptance) {
      fields(entry, ["packet", "path", "criterion"], "file-specific acceptance");
      need(Number.isSafeInteger(entry.packet) && entry.packet > 0 && relative(entry.path) && text(entry.criterion) &&
        !w.acceptance.includes(entry.criterion), "File-specific acceptance requires a packet and canonical path");
    }
    need(new Set(request.fileAcceptance.map(canonical)).size === request.fileAcceptance.length, "Duplicate file-specific acceptance");
  }
  inventory(request.attachments);
  fields(request.limits, ["diffBytes"], "packet limits");
  need(Number.isSafeInteger(request.limits.diffBytes) && request.limits.diffBytes >= 256 &&
    request.limits.diffBytes <= 64 * 1024, "Invalid diff packet limit");
  const s = request.snapshot;
  if (request.mode === "candidate") {
    fields(s, ["base", "target", "plan", "planDigest", "diffSha256", "gates"], "candidate snapshot", ["archiveEvidence", "harness", "prFix", "localFix", "citationPrior"]);
    if (request.standalone) need(Object.keys(w.identity.inputs).length === 0 && s.plan === s.base &&
      s.planDigest === hash(jsonBytes({ base: s.base })) && !s.archiveEvidence && !s.prFix && !s.localFix,
    "Standalone identity must use the exact diff base and an empty planning inventory");
    if (s.citationPrior !== undefined) {
      const prior = s.citationPrior;
      fields(prior, ["declaration", "directory", "statusSha256", "request", "requestSha256", "export", "exportSha256"],
        "citation review predecessor");
      need(!request.packetRetry && !s.prFix && !s.localFix && !s.archiveEvidence &&
        relative(prior.declaration) && Object.hasOwn(request.attachments, prior.declaration) &&
        [prior.directory, prior.request, prior.export].every(absolute) &&
        [prior.statusSha256, prior.requestSha256, prior.exportSha256].every(digest), "Invalid citation review predecessor");
    }
    if (s.archiveEvidence !== undefined) inventory(s.archiveEvidence);
    if (s.localFix !== undefined) {
      const fix = s.localFix;
      fields(fix, ["declaration", "parent", "parentDirectory", "parentStatusSha256", "parentRequestPath", "parentRequestSha256", "parentExport", "parentExportSha256", "impacted"], "local fix scope");
      need(request.reviewProtocol === "incremental-v1" && !request.packetRetry && !s.prFix && !s.archiveEvidence &&
        relative(fix.declaration) && Object.hasOwn(request.attachments, fix.declaration) && sha(fix.parent) && fix.parent === s.base &&
        [fix.parentDirectory, fix.parentRequestPath, fix.parentExport].every(absolute) &&
        separate(fix.parentDirectory, fix.parentRequestPath) && separate(fix.parentDirectory, fix.parentExport) &&
        separate(fix.parentRequestPath, fix.parentExport) &&
        [fix.parentStatusSha256, fix.parentRequestSha256, fix.parentExportSha256].every(digest) &&
        Array.isArray(fix.impacted) && fix.impacted.length <= 256 && fix.impacted.every(relative) &&
        equal(fix.impacted, [...new Set(fix.impacted)].sort()), "Invalid local fix scope");
    }
    if (s.prFix !== undefined) {
      fields(s.prFix, ["declaration", "source", "impacted"], "PR-fix review scope", ["acceptance"]);
      need(request.policy && s.base !== s.plan && !s.archiveEvidence && relative(s.prFix.declaration) &&
        relative(s.prFix.source) && s.prFix.source !== s.prFix.declaration &&
        [s.prFix.declaration, s.prFix.source].every((file) => Object.hasOwn(request.attachments, file)) && Array.isArray(s.prFix.impacted) &&
        s.prFix.impacted.length <= 256 && s.prFix.impacted.every(relative) &&
        equal(s.prFix.impacted, [...new Set(s.prFix.impacted)].sort()), "Invalid PR-fix review scope");
      if (s.prFix.acceptance !== undefined) {
        const edge = s.prFix.acceptance;
        fields(edge, ["reviewedParent", "acceptanceChild", "taskIds"], "PR-fix acceptance edge");
        need(sha(edge.reviewedParent) && edge.reviewedParent !== s.base && edge.acceptanceChild === s.base &&
          Array.isArray(edge.taskIds) && edge.taskIds.length && new Set(edge.taskIds).size === edge.taskIds.length &&
          edge.taskIds.every((id) => typeof id === "string" && /^\d+\.\d+$/.test(id)), "Invalid PR-fix acceptance edge");
      }
    }
    if (s.harness !== undefined) need(relative(s.harness) && Object.hasOwn(request.attachments, s.harness), "Missing harness attachment");
    need([s.base, s.target, s.plan].every(sha) && [s.planDigest, s.diffSha256].every(digest) &&
      s.target === w.identity.candidate && s.plan === w.identity.plan && s.planDigest === w.identity.planDigest, "Candidate identity mismatch");
    need(Array.isArray(s.gates) && s.gates.length > 0, "Missing retained gates");
    for (const gate of s.gates) {
      fields(gate, ["command", "commit", "exitCode", "evidence"], "gate");
      need(text(gate.command) && gate.commit === s.target && gate.exitCode === 0 &&
        Object.hasOwn(request.attachments, gate.evidence), "Invalid or unexported candidate gate evidence");
    }
  } else {
    fields(s, ["record", "correction", "authority", "priorLaunches"], "approach snapshot");
    fields(s.record, ["schemaVersion", "change", "goal", "charter", "binding", "passRule", "budget",
      "cumulativeCycles", "entries", "ledger"], "convergence record");
    fields(s.record.charter, ["clauses", "boundaries", "tasks", "gates"], "review charter");
    if (s.correction !== null) fields(s.correction, ["verified", "reference", "strictExitCode", "metadataExitCode",
      "beforeInputs", "amendedInputs"], "planning correction");
    need(s.record?.change === w.identity.change && (s.record.binding?.client === "claude-code" || s.record.binding?.route === "direct-cli") &&
      Array.isArray(s.priorLaunches) && s.priorLaunches.length <= 1 &&
      (s.correction === null || plain(s.correction)), "Invalid approach identity");
    for (const prior of s.priorLaunches) {
      fields(prior, ["request", "expect", "export", "output"], "prior launch");
      need(Object.values(prior).every(absolute), "Invalid retained launch references");
    }
    fields(s.authority, ["reference", "write", "validate", "review"], "approach authority");
    need(text(s.authority.reference) && s.authority.review === true &&
      [s.authority.write, s.authority.validate].every((v) => typeof v === "boolean"), "Invalid approach authority");
  }
}

return validateReviewRequest;
}

export function createFixInputValidators({ planningPrefix, tree, blob, reviewBlobs, normalizeTasks }) {
function targetedFixInputs(request, oldTree, newTree, entries, diff, files) {
  const { snapshot: s, worker: w } = request;
  const { workspace, change } = w.identity;
  const { reviewedParent, acceptanceChild, taskIds } = s.prFix.acceptance;
  const parents = (revision) => utf8(git(workspace, "rev-list", "--parents", "-n", "1", revision)).trim().split(" ");
  need(equal(parents(s.target), [s.target, acceptanceChild]) &&
    equal(parents(acceptanceChild), [acceptanceChild, reviewedParent]), "Targeted PR-fix lineage differs from Git");
  git(workspace, "merge-base", "--is-ancestor", s.plan, reviewedParent);
  const changed = (left, right) => [...new Set([...left.keys(), ...right.keys()])].filter((name) =>
    left.get(name)?.oid !== right.get(name)?.oid || left.get(name)?.mode !== right.get(name)?.mode).sort();
  const task = planningPrefix(change) + "tasks.md";
  const reviewedTree = tree(workspace, reviewedParent);
  need(equal(changed(reviewedTree, oldTree), [task]) && reviewedTree.get(task)?.mode === oldTree.get(task)?.mode,
    "Acceptance child changed more than native checkboxes");
  const inventory = reviewBlobs(workspace, [reviewedTree.get(task), oldTree.get(task)]);
  const before = blob(workspace, reviewedTree.get(task), task, inventory);
  const accepted = blob(workspace, oldTree.get(task), task, inventory);
  const states = (bytes) => {
    const values = new Map();
    const normalized = normalizeTasks(utf8(bytes), (id, checked, state) => {
      need(id && !values.has(id), "Ambiguous accepted task ID");
      values.set(id, state);
    });
    return { values, normalized };
  };
  const original = states(before);
  const child = states(accepted);
  const checked = [...original.values.keys()].filter((id) => original.values.get(id) !== child.values.get(id));
  need(original.normalized.equals(child.normalized) && equal(checked, taskIds) &&
    checked.every((id) => original.values.get(id) === " " && child.values.get(id) === "x") &&
    [...child.values.values()].every((state) => state.toLowerCase() === "x"), "Acceptance child task states differ");

  const names = changed(oldTree, newTree);
  need(names.length >= 1 && names.length <= 3 && equal(entries.map(({ after }) => after).sort(), names) &&
    entries.every(({ status, after }) => status === "M" && oldTree.get(after)?.mode === newTree.get(after)?.mode &&
      !after.startsWith(planningPrefix(change)) && after !== "openspec/config.yaml" &&
      w.scope.some((scope) => after === scope || after.startsWith(scope + "/"))),
  "Targeted PR-fix changed an unapproved path, mode or topology");
  const impacted = s.prFix.impacted;
  need(impacted.every((name) => !names.includes(name) && !name.startsWith(planningPrefix(change))),
    "Targeted PR-fix impacted inventory conflicts with the diff");
  const declaration = parseStrictJson(files.get("context/" + s.prFix.declaration));
  need(declaration.schemaVersion === 2 && declaration.change === change && declaration.plan === s.plan &&
    declaration.sourceSha256 === request.attachments[s.prFix.source] && equal(declaration.range, {
      reviewedAncestor: reviewedParent, acceptanceChild, head: s.target, files: names,
      edges: [{ revision: s.target, files: names, patch: diff }],
    }) && equal(declaration.impacted, impacted) &&
    equal(declaration.postimages, Object.fromEntries([...names, ...impacted].map((name) => [name, newTree.get(name)]))),
  "Targeted PR-fix declaration or postimages differ from the packet");
  return [["base/" + task, accepted], ["plan/reviewed-parent-tasks.md", before]];
}

return { targetedFixInputs };
}

export function createRuntimeSettingsValidator({ digest, directReviewSettings, reviewerProvider, reviewerHelp, reviewBackends }) {
function settingsFromRuntime(runtime, proofLevel) {
  const { provider, version, executableSha256, capabilitySha256, environmentRootsSha256, supervisor, authenticationMode, ...settings } = runtime;
  need(authenticationMode === undefined || settings.client === "agy" && authenticationMode === "native-home" && proofLevel === "receipt-only",
    "Unsupported retained reviewer authentication mode");
  need(typeof version === "string" && /^\d+\.\d+\.\d+[0-9A-Za-z.+-]*$/.test(version) &&
    digest(executableSha256) && digest(environmentRootsSha256),
    "Invalid independently retained Direct-CLI runtime identity");
  fields(supervisor, ["backend", "executableSha256"], "native supervisor identity");
  need(Object.values(reviewBackends).includes(supervisor.backend) && digest(supervisor.executableSha256),
    "Invalid independently retained native supervisor identity");
  need(equal(settings, directReviewSettings(settings)), "Direct-CLI runtime settings are incomplete");
  need(provider === reviewerProvider(settings), "Direct-CLI reviewer provider differs from the effective settings");
  need(capabilitySha256 === hash(jsonBytes(reviewerHelp(settings, version, proofLevel))), "Native CLI capability binding differs");
  return settings;
}

return settingsFromRuntime;
}

export function createDirectInputLoader({ readJson, validateReviewRequest, digest, settingsFromRuntime, reviewProofLevels, usdMicros }) {
  return async function loadDirectInputs(requestFile, expectFile) {
    const request = await readJson(requestFile);
    validateReviewRequest(request);
    const expect = await readJson(expectFile);
    fields(expect, ["schemaVersion", "requestSha256", "exportSha256", "configurationSha256", "model"],
      "independent Direct-CLI expectation", ["statusSha256", "harness", "runtime", "fallbackRuntime", "maxBudgetUsd", "proofLevel", "packetRetry"]);
    need(expect.schemaVersion === 2 && expect.requestSha256 === hash(jsonBytes(request)) &&
      (expect.exportSha256 === null || digest(expect.exportSha256)) && digest(expect.configurationSha256) &&
      typeof expect.model === "string" && (expect.statusSha256 === undefined || digest(expect.statusSha256)),
    "Direct-CLI request differs from independently retained binding");
    need(expect.proofLevel === undefined || reviewProofLevels.includes(expect.proofLevel), "Invalid retained review proof level");
    need(equal(expect.packetRetry ?? null, request.packetRetry ?? null), "Packet retry differs from independent expectation");
    need(expect.runtime || expect.maxBudgetUsd === undefined, "Incomplete Direct-CLI runtime expectation");
    if (expect.runtime) {
      settingsFromRuntime(expect.runtime, expect.proofLevel);
      if (expect.maxBudgetUsd !== undefined) usdMicros(expect.maxBudgetUsd);
      need(expect.runtime.model === expect.model, "Direct-CLI runtime model differs");
    }
    if (expect.fallbackRuntime) need(expect.proofLevel === "receipt-only" && expect.runtime &&
      equal(pinnedFallbackRuntime(expect.runtime, settingsFromRuntime(expect.fallbackRuntime, expect.proofLevel)), expect.fallbackRuntime),
    "Fallback runtime differs from its pinned primary");
    if (request.mode === "approach") {
      need(expect.model === request.snapshot.record.binding.model &&
        (!expect.runtime || expect.runtime.client === request.snapshot.record.binding.client),
      "Approach reviewer differs from the fixed charter binding");
    }
    return { request, expect };
  };
}

export function createCandidatePlanExporter({ planFiles, relocatedPlan, git, sha, tree, blob }) {
  return ({ request, workspace, change, w, s, frozenTree, newTree, oldTree, common, remember, custom }) => {
  for (const [name, bytes] of planFiles(w, frozenTree, true, undefined, custom)) common.push(remember("plan/" + name, bytes));
  const logicalTree = relocatedPlan({ change, targetTree: newTree, baseTree: oldTree, frozenTree,
    predecessor: () => {
      const [target, ...parents] = utf8(git(workspace, "rev-list", "--parents", "-n", "1", s.target)).trim().split(" ");
      need(target === s.target && parents.length === 1 && sha(parents[0]), "Archive requires one verified immediate parent");
      git(workspace, "merge-base", "--is-ancestor", s.plan, parents[0]);
      git(workspace, "merge-base", "--is-ancestor", s.base, parents[0]);
      const parentTree = tree(workspace, parents[0]);
      planFiles(w, parentTree, false, undefined, custom);
      return parentTree;
    },
    additions: (name, entry) => {
      const expected = custom ? s.archiveEvidence : request.attachments;
      return expected && Object.hasOwn(expected, name) && expected[name] === hash(blob(workspace, entry, name));
    },
  });
  planFiles(w, logicalTree, false, undefined, custom);
  };
}

const commands = {
  "--prepare": ["request", "expect", "export"],
  "--check": ["request", "expect", "export"],
  "--admit": ["request", "expect", "export", "template", "admission"],
  "--mode": ["request", "expect", "export", "output"],
  "--verify": ["request", "expect", "export", "output"],
  "--probe-check": ["host-config"],
  "--probe": ["host-config", "expect", "admission", "output"],
};

export function reviewCli(argv) {
  const [command, ...arguments_] = argv;
  need(Object.hasOwn(commands, command), "Invalid CLI option");
  const budgetOptions = ["budget-extension", "operator-key", "operator-key-sha256"];
  const layoutOptions = ["host-config", "config-root", "records-root", "cache-root", "project"];
  const optional = {
    "--prepare": [...layoutOptions, "auto-detached-workspace", "template", "admission", "cost-control", "static-agy", ...budgetOptions],
    "--check": [...layoutOptions, "admission", ...budgetOptions],
    "--admit": [...layoutOptions, ...budgetOptions], "--mode": [...layoutOptions, "admission", ...budgetOptions],
    "--verify": [], "--probe-check": [], "--probe": [],
  }[command];
  const args = arguments_.slice();
  const mode = command === "--mode" ? args.shift() : null;
  need(command !== "--mode" || ["candidate", "approach"].includes(mode), "Invalid CLI mode");
  const options = {};
  while (args.length) {
    const flag = args.shift();
    const key = flag.startsWith("--") ? flag.slice(2) : "";
    const value = args.shift();
    need([...commands[command], ...optional].includes(key) && !Object.hasOwn(options, key) &&
      (key === "project" ? text(value) : key.endsWith("-sha256") ? digest(value) : absolute(value)), "Invalid CLI option or path");
    options[key] = value;
  }
  need(commands[command].every((key) => Object.hasOwn(options, key)), "Missing CLI option");
  if (command === "--prepare") {
    need(options.template || !options["cost-control"], "Cost-control preparation requires a retained authority template");
    need(!options["static-agy"] || !options.template && !options.admission,
      "Static AgY packet checks require a separate qualification from stream admission");
    if (options.template) {
      options.admission ??= path.join(path.dirname(options.template), "admission.json");
      options["cost-control"] ??= path.join(path.dirname(options.admission), "cost-control.json");
    }
  }
  need(Boolean(options["operator-key"]) === Boolean(options["operator-key-sha256"]) &&
    (!options["operator-key"] || options.admission) && (!options["budget-extension"] || options["operator-key"]),
  "Review extensions require admission and an independently pinned operator key");
  return { command, mode, options };
}
export async function preparationSource(command, options, request) {
  const explicit = options["auto-detached-workspace"];
  if (explicit || command !== "--prepare" || request.mode !== "candidate") return explicit;
  try { await lstat(request.worker.identity.workspace); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return process.cwd();
  }
}

export function plannedReviewCost({ spend, effective, reservations, settlements, plannedRounds, expect }) {
  const { scope } = spend;
  const { budget } = effective;
  const roundsUsed = reservations.filter((entry) => !entry.recovery &&
    entry.phase === scope.phase && entry.purpose === scope.purpose).length;
  const reviewsUsed = reservations.filter((entry) => !entry.recovery).length;
  const remainingRounds = Math.min(budget.maxRounds - roundsUsed, effective.maxReviews - reviewsUsed);
  const rounds = plannedRounds ?? remainingRounds;
  need(Number.isSafeInteger(rounds) && rounds > 0 && rounds <= remainingRounds,
    `Review needs ${rounds} rounds with ${remainingRounds} rounds available`);
  const packets = reviewPacketCount(scope);
  const usedPackets = reservations.reduce((count, entry) => count + reviewPacketCount(entry), 0);
  const cap = reviewPacketLimit(effective);
  const minimumPackets = packets * rounds;
  need(cap === undefined || minimumPackets <= cap - usedPackets,
    `Review needs ${minimumPackets} packets across ${rounds} retained rounds, with ${cap - usedPackets} packets available`);
  const spent = reservations.reduce((total, entry) =>
    total + ((entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens), 0);
  const remainingTokens = Math.min(budget.maxChangeTokens, spend.briefLedger?.maxChangeTokens ?? Infinity) - spent;
  const minimumTokens = scope.upperTokens * rounds;
  need(Number.isSafeInteger(spent) && Number.isSafeInteger(minimumTokens) && minimumTokens <= remainingTokens,
    `Review needs ${minimumTokens} tokens with ${remainingTokens} tokens available`);
  return { schemaVersion: 1, configurationSha256: expect.configurationSha256, requestSha256: expect.requestSha256,
    exportSha256: expect.exportSha256, budget, packets, usedPackets, remainingRounds, plannedRounds: rounds,
    minimumPackets, remainingPackets: cap === undefined ? null : cap - usedPackets, minimumTokens, remainingTokens };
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

export function scanExport(name, bytes) {
  need(relative(name) && !/(?:^|\/)(?:\.env(?:\.|$)|\.npmrc$|\.netrc$|\.aws$|\.ssh$|\.claude$|(?:credentials|secrets)(?:\.|$)|id_(?:rsa|ed25519))/i.test(name),
    "Suspect export path");
  need(bytes.length <= fileLimit, "Whole-file export limit exceeded");
  const source = utf8(bytes);
  need(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(source) &&
    !/-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-ant-[\w-]{12,}|gh[pousr]_[\w]{16,}|AKIA[A-Z0-9]{16}|(?:password|secret|api[_-]?key|token)\s*[:=]\s*["']?[A-Za-z0-9_+/=-]{16,}/i.test(source),
    "Suspect export content");
}

export function packetize(diff, entries, limit, fits = () => true) {
  const sections = diff.split(/(?=^diff --git )/m).filter(Boolean);
  need(sections.length === entries.length && sections.every((section) => section.startsWith("diff --git ")), "Unmatched diff entry");
  const result = [];
  let current = { diff: "", paths: [], units: [] };
  for (const [file, section] of sections.entries()) {
    const [header, ...hunks] = section.split(/(?=^@@ )/m);
    need(!section.includes("\nBinary files ") && !section.includes("\nGIT binary patch"), "Unsupported binary diff");
    const units = Buffer.byteLength(section) <= limit || !hunks.length ? [section] : hunks.map((hunk) => header + hunk);
    for (const [part, unit] of units.entries()) {
      need(Buffer.byteLength(unit) <= limit, "Diff hunk exceeds packet limit");
      if (current.units.length && (Buffer.byteLength(current.diff) + Buffer.byteLength(unit) > limit ||
        !fits([...new Set([...current.paths, ...entries[file].paths])], current.diff + unit))) {
        result.push(current);
        current = { diff: "", paths: [], units: [] };
      }
      need(fits([...new Set([...current.paths, ...entries[file].paths])], current.diff + unit), "Whole packet Read budget exceeded");
      current.diff += unit;
      current.paths = [...new Set([...current.paths, ...entries[file].paths])].sort();
      current.units.push({ file, part, parts: units.length, sha256: hash(unit) });
    }
  }
  result.push(current);
  need(result.length <= maxPackets, "Diff packet count limit exceeded");
  return result;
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

export function extensionCaps(policy, extension, retained, identity, reservedAt) {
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

export const timestamp = (value) => {
  const milliseconds = typeof value === "string" ? Date.parse(value) : NaN;
  need(Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value, "Invalid review extension timestamp");
  return milliseconds;
};

const positive = (value) => Number.isSafeInteger(value) && value > 0;
