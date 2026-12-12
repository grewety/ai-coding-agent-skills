export { autoDetachedWorkspace, checkExportHostPaths } from "./worker-handoff.mjs";
export { createReviewCommands } from "./review-direct-worktree.mjs";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { link, lstat, unlink } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { absolute, digest, equal, fields, fileLimit, git, hash, jsonBytes, maxPackets, need, parseStrictJson, relative, separate, sha, text, utf8, uuid } from "./review-inputs.mjs";
import { readClosed, writeClosed } from "./worker-handoff.mjs";
import path from "node:path";
import { createPublicKey, randomUUID, verify } from "node:crypto";
export { createReviewValidation } from "./orchestration-core.mjs";
import { chargedTokens, reviewAuthority, reviewPacketCount, reviewPacketLimit, usdMicros } from "./low-touch-policy.mjs";

export function createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError }) {
  return function directPacket(request, expect, prepared, index, launch, stdout) {
    try {
      const verifyPacket = (launch, stdout, runtime, requireUpstreamProof) =>
        verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index, launch, stdout,
          runtime, maxBudgetUsd: expect.maxBudgetUsd, proofLevel: expect.proofLevel,
          reference: "direct-cli:" + request.session, ...(requireUpstreamProof && { requireUpstreamProof }),
          versioned: expect.maxBudgetUsd === undefined });
      let runtime = expect.runtime;
      if (launch.fallback) {
        const { fallback, ...primary } = launch;
        const { process, before, after, exportBefore, exportAfter, copyBefore, copyAfter } = primary;
        const failed = verifyPacket(primary, Buffer.alloc(0), runtime, true);
        need(expect.fallbackRuntime && ["upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable"].includes(failed.failure) &&
          process.quiescent === true && process.outcome === "exit" &&
          Number.isSafeInteger(process.code) && process.code > 0 && process.signal === null &&
          equal(before, after) && equal(before, fallback.before) &&
          exportBefore && exportAfter && copyBefore && copyAfter &&
          uuid(fallback.session) && fallback.session !== primary.session && !fallback.fallback, "Invalid pinned fallback evidence");
        runtime = expect.fallbackRuntime;
        launch = fallback;
      }
      const result = verifyPacket(launch, stdout, runtime);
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
  const { reasoningEffort: discarded, ...primary } = runtime;
  const { model, reasoningEffort } = fallback;
  return { ...primary, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) };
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
  const { session } = launch.fallback;
  const { worker } = request;
  need(!sessions.includes(session) && !priorSessions.includes(session) && !nativeSessions.has(session) &&
    ![worker.identity.implementerSession, worker.authority.authorSession, worker.authority.orchestrator]
      .includes(session), "Reused fallback session");
  sessions.push(session);
}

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

export function createFixInputValidators({ planningPrefix, tree, blob, reviewBlobs, normalizeTasks, changedPathsBetween }) {
  function fixPaths(w, oldTree, newTree, entries, impacted, scopeMessage, impactedMessage) {
    const prefix = planningPrefix(w.identity.change);
    const names = changedPathsBetween(oldTree, newTree).sort();
    need(names.length >= 1 && names.length <= 3 && equal(entries.map(({ after }) => after).sort(), names) &&
      entries.every(({ status, after }) => status === "M" && oldTree.get(after)?.mode === newTree.get(after)?.mode &&
        !after.startsWith(prefix) && after !== "openspec/config.yaml" &&
        w.scope.some((scope) => after === scope || after.startsWith(scope + "/"))), scopeMessage);
    need(impacted.every((name) => !names.includes(name) && !name.startsWith(prefix)), impactedMessage);
    return names;
  }

  const fixPostimages = (names, impacted, tree) =>
    Object.fromEntries([...names, ...impacted].map((name) => [name, tree.get(name)]));

  function targetedFixInputs(request, oldTree, newTree, entries, diff, files) {
    const { snapshot: s, worker: w } = request;
    const { workspace, change } = w.identity;
    const { prFix, target, plan } = s;
    const { acceptance: { reviewedParent, acceptanceChild, taskIds }, impacted } = prFix;
    const parents = (revision) => utf8(git(workspace, "rev-list", "--parents", "-n", "1", revision)).trim().split(" ");
    need(equal(parents(target), [target, acceptanceChild]) &&
      equal(parents(acceptanceChild), [acceptanceChild, reviewedParent]), "Targeted PR-fix lineage differs from Git");
    git(workspace, "merge-base", "--is-ancestor", plan, reviewedParent);
    const task = planningPrefix(change) + "tasks.md";
    const reviewedTree = tree(workspace, reviewedParent);
    need(equal(changedPathsBetween(reviewedTree, oldTree).sort(), [task]) && reviewedTree.get(task)?.mode === oldTree.get(task)?.mode,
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

    const names = fixPaths(w, oldTree, newTree, entries, impacted, "Targeted PR-fix changed an unapproved path, mode or topology",
      "Targeted PR-fix impacted inventory conflicts with the diff");
    const declaration = parseStrictJson(files.get("context/" + prFix.declaration));
    need(declaration.schemaVersion === 2 && declaration.change === change && declaration.plan === plan &&
      declaration.sourceSha256 === request.attachments[prFix.source] && equal(declaration.range, {
        reviewedAncestor: reviewedParent, acceptanceChild, head: target, files: names,
        edges: [{ revision: target, files: names, patch: diff }],
      }) && equal(declaration.impacted, impacted) &&
      equal(declaration.postimages, fixPostimages(names, impacted, newTree)),
    "Targeted PR-fix declaration or postimages differ from the packet");
    return [["base/" + task, accepted], ["plan/reviewed-parent-tasks.md", before]];
  }

  return { targetedFixInputs, fixPaths, fixPostimages };
}

export function createRuntimeSettingsValidator({ digest, directReviewSettings, reviewerProvider, reviewerHelp, reviewBackends }) {
  return function settingsFromRuntime(runtime, proofLevel) {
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
  };
}

export function createDirectInputLoader({ readJson, validateReviewRequest, digest, settingsFromRuntime, reviewProofLevels, usdMicros }) {
  return async function loadDirectInputs(requestFile, expectFile) {
    const request = await readJson(requestFile);
    validateReviewRequest(request);
    const expect = await readJson(expectFile);
    fields(expect, ["schemaVersion", "requestSha256", "exportSha256", "configurationSha256", "model"],
      "independent Direct-CLI expectation", ["statusSha256", "harness", "runtime", "fallbackRuntime", "maxBudgetUsd", "proofLevel", "packetRetry"]);
    const { schemaVersion, requestSha256, exportSha256, configurationSha256, model,
      statusSha256, proofLevel, runtime, fallbackRuntime, packetRetry, maxBudgetUsd } = expect;
    need(schemaVersion === 2 && requestSha256 === hash(jsonBytes(request)) &&
      (exportSha256 === null || digest(exportSha256)) && digest(configurationSha256) &&
      typeof model === "string" && (statusSha256 === undefined || digest(statusSha256)),
    "Direct-CLI request differs from independently retained binding");
    need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), "Invalid retained review proof level");
    need(equal(packetRetry ?? null, request.packetRetry ?? null), "Packet retry differs from independent expectation");
    need(runtime || maxBudgetUsd === undefined, "Incomplete Direct-CLI runtime expectation");
    if (runtime) {
      settingsFromRuntime(runtime, proofLevel);
      if (maxBudgetUsd !== undefined) usdMicros(maxBudgetUsd);
      need(runtime.model === model, "Direct-CLI runtime model differs");
    }
    if (fallbackRuntime) need(proofLevel === "receipt-only" && runtime &&
      equal(pinnedFallbackRuntime(runtime, settingsFromRuntime(fallbackRuntime, proofLevel)), fallbackRuntime),
    "Fallback runtime differs from its pinned primary");
    if (request.mode === "approach") {
      const { binding } = request.snapshot.record;
      need(model === binding.model && (!runtime || runtime.client === binding.client),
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
        const { target, plan, base } = s;
        const [commit, ...parents] = utf8(git(workspace, "rev-list", "--parents", "-n", "1", target)).trim().split(" ");
        need(commit === target && parents.length === 1 && sha(parents[0]), "Archive requires one verified immediate parent");
        for (const ref of [plan, base]) git(workspace, "merge-base", "--is-ancestor", ref, parents[0]);
        const parent = tree(workspace, parents[0]);
        planFiles(w, parent, false, undefined, custom);
        return parent;
      },
      additions: (name, entry) => {
        const expected = custom ? s.archiveEvidence : request.attachments;
        return expected && Object.hasOwn(expected, name) && expected[name] === hash(blob(workspace, entry, name));
      },
    });
    planFiles(w, logicalTree, false, undefined, custom);
  };
}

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
  const usedPackets = reservations.reduce((count, entry) => count + reviewPacketCount(entry), 0);
  const limit = reviewPacketLimit(effective);
  const remainingPackets = limit === undefined ? null : limit - usedPackets;
  const minimumPackets = packets * rounds;
  need(remainingPackets === null || minimumPackets <= remainingPackets,
    `Review needs ${minimumPackets} packets across ${rounds} retained rounds, with ${remainingPackets} packets available`);
  const spent = reservations.reduce((total, entry) =>
    total + ((entry.tokenInvocations ? settlements.get(entry.attempt)?.chargedTokens : undefined) ?? entry.upperTokens), 0);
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
  fields(entry, [...settlementIdentity, ...evidence], label);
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

const simpleGitKeys = { core: ["hookspath"], user: null, commit: [], remote: ["url", "fetch"], branch: ["remote", "merge"] };
const gitBooleanKeys = {
  core: ["filemode", "logallrefupdates", "ignorecase", "symlinks", "precomposeunicode"],
  commit: ["gpgsign"],
};

export function simpleGitConfig(config) {
  let section = "", format = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([A-Za-z][A-Za-z0-9.-]*)(?: "[A-Za-z0-9._/-]+")?\]$/.exec(line);
    if (header) { section = header[1].toLowerCase(); if (!Object.hasOwn(simpleGitKeys, section)) return false; continue; }
    const item = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*([^\\"#;]*)$/.exec(line);
    if (!section || !item || /[\x00-\x1f\u007f]/.test(item[2])) return false;
    const key = item[1].toLowerCase(), value = item[2].trim().toLowerCase();
    const boolean = value === "true" || value === "false";
    if (section === "core" && key === "repositoryformatversion") {
      if (value !== "0") return false;
      format = true;
    } else if (section === "core" && key === "bare") {
      if (value !== "false") return false;
    } else if (section !== "user" && !simpleGitKeys[section].includes(key) &&
      !(boolean && gitBooleanKeys[section]?.includes(key))) return false;
  }
  return format;
}

export function deduplicateAttachments(request, files, common) {
  const protectedPaths = new Set([...(request.snapshot.gates ?? []).map((gate) => gate.evidence),
    request.snapshot.prFix?.declaration, request.snapshot.prFix?.source, request.snapshot.localFix?.declaration,
    request.snapshot.citationPrior?.declaration, request.snapshot.harness]);
  const removed = [];
  for (const name of Object.keys(request.attachments).sort()) {
    const context = `context/${name}`;
    const covered = ['target/', 'base/', 'plan/'].map((prefix) => prefix + name).find((candidate) => files.has(candidate) &&
      files.get(context)?.equals(files.get(candidate)));
    if (!protectedPaths.has(name) && covered) {
      const index = common.indexOf(context);
      need(index >= 0, "Deduplication target is missing from the common inventory");
      common.splice(index, 1, covered); files.delete(context); removed.push(name);
    }
  }
  return removed;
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
  const emptyPacket = () => ({ diff: "", paths: [], units: [] });
  let current = emptyPacket();
  for (const [file, section] of sections.entries()) {
    const { paths } = entries[file];
    const [header, ...hunks] = section.split(/(?=^@@ )/m);
    need(!section.includes("\nBinary files ") && !section.includes("\nGIT binary patch"), "Unsupported binary diff");
    const units = Buffer.byteLength(section) <= limit || !hunks.length ? [section] : hunks.map((hunk) => header + hunk);
    for (const [part, unit] of units.entries()) {
      need(Buffer.byteLength(unit) <= limit, "Diff hunk exceeds packet limit");
      const combinedPaths = () => [...new Set([...current.paths, ...paths])];
      if (current.units.length && (Buffer.byteLength(current.diff) + Buffer.byteLength(unit) > limit ||
        !fits(combinedPaths(), current.diff + unit))) {
        result.push(current);
        current = emptyPacket();
      }
      need(fits(combinedPaths(), current.diff + unit), "Whole packet Read budget exceeded");
      current.diff += unit;
      current.paths = combinedPaths().sort();
      current.units.push({ file, part, parts: units.length, sha256: hash(unit) });
    }
  }
  result.push(current);
  need(result.length <= maxPackets, "Diff packet count limit exceeded");
  return result;
}
