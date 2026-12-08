export { packetize, scanExport } from "./review-direct-receipt.mjs";
export { autoDetachedWorkspace, checkExportHostPaths } from "./worker-handoff.mjs";
export { createReviewCommands } from "./review-direct-worktree.mjs";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { link, lstat, unlink } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { absolute, digest, equal, fields, git, hash, jsonBytes, need, parseStrictJson, separate, sha, text, utf8, uuid } from "./review-inputs.mjs";
import { readClosed, writeClosed } from "./worker-handoff.mjs";
import path from "node:path";
import { createPublicKey, randomUUID, verify } from "node:crypto";
export { createReviewValidation } from "./orchestration-core.mjs";
import { chargedTokens, reviewAuthority, reviewPacketCount, reviewPacketLimit, usdMicros } from "./low-touch-policy.mjs";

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

export function validateExportHostPaths(prepared, protectedRoots, tempDirectory, username) {
  const normalize = (value) => value.replace(/\\+/g, "/").toLowerCase();
  const temp = normalize(tempDirectory).replace(/\/+$/, "");
  const privateTemp = /^\/(?:private\/)?(?:var\/)?tmp$/.test(temp) ? "" : temp;
  username = username.toLowerCase();
  const roots = [...protectedRoots, privateTemp]
    .filter((root) => typeof root === "string").map(normalize).filter((root) => root.length > 3);
  const syntheticOwner = /^(?:alice|bob|example|fixture|synthetic|u|%username%)$/;
  const syntheticHome = (owner, location) => syntheticOwner.test(owner) ||
    /^(?:\/home\/operator\/\.hermes|(?:c:)?\/users\/public(?:\/shared)?)$/.test(location);
  const unclassified = "Review export contains an unclassified host path";
  const operatorPath = "Review export contains an operator host path";
  for (const [name, bytes] of prepared.files) {
    const raw = utf8(bytes);
    const source = normalize(raw);
    const trackedTest = /^(base|target)\/tests\//.test(name);
    need(roots.every((root) => !source.includes(root)), operatorPath);
    if (/^diff\/packet-\d+\.patch$/.test(name)) continue;
    for (const [, location, owner] of source.matchAll(/(?:^|[^a-z0-9_/-]|file:\/\/\/?)((?:[a-z]:)?\/(?:users|home)\/([^/\s"'`<>()[\],;]+)[^\s"'`<>]*)/g)) {
      need(owner !== username, operatorPath);
      need(!trackedTest || syntheticHome(owner, location.replace(/[)\]},;]+$/, "")),
        unclassified);
    }
    for (const [, location] of raw.matchAll(/(?:^|[\s"'`([{=,])((?:\\{2}|\\{4}|\/\/)[a-z0-9][a-z0-9._-]+[\\/]+[a-z0-9][^\s"'`<>]*)/gim)) {
      need(trackedTest && (/^\\{2}tools\\{2}herdr\.exe$/i.test(location) ||
        /^\/+(?:server\/share(?:\/(?:project|rules|\$\{prefix\}\/proposal\.md))?|fixture\/share\/\.codex\/config\.toml|files\.example\/shared)$/.test(normalize(location))),
      unclassified);
    }
    if (!trackedTest) {
      need(!/(?:^|[\s"'`(=,])(?:[a-z]:\/|\/(?:home|users|private|var\/folders)\/)[\w./ -]+/m.test(source),
        unclassified);
      continue;
    }
    for (const [, location] of source.matchAll(/(?:^|[\s"'`(=,])([c]:\/program files\/orca ide\/orca\.exe(?=["'`]|$)|(?:[a-z]:\/|\/(?:home|users|private|var\/folders)\/)[^\s"'`<>]*)/gm)) {
      const fixturePath = location.replace(/[)\]},;]+$/, "");
      // Check the normalization fixture's resolved root.
      if (/^c:\/fixture\/\.\.\/\.codex\/config\.toml$/.test(fixturePath) &&
          name.slice(name.indexOf("/")) === "/tests/implementer-observations.test.mjs") {
        need(roots.every((root) => !path.posix.normalize(fixturePath).includes(root)), operatorPath);
        continue;
      }
      const homes = [...fixturePath.matchAll(/\/(?:users|home)\/([^/]+)/g)];
      need(homes.every(([, owner]) => owner !== username), operatorPath);
      const synthetic = /^(?:[a-z]:)?\/(?:fixtures?|synthetic|example)(?:\/|$)/.test(fixturePath) ||
        /^(?:[a-z]:)?\/(?:users|home)\//.test(fixturePath) ||
        /^[cd]:\/workspace(?:\/|$)/.test(fixturePath) ||
        /^c:\/(?:sibling|work|worktree|pilot|tools|standalone)(?:\/|$)/.test(fixturePath) ||
        /^(?:c:\/(?:a|repo\/linked|program files\/orca ide\/orca\.exe|other(?:\/config\.toml)?|private(?:\/(?:records(?:\/changes)?|sibling))?)|d:\/(?:private\/rules|alice\/(?:roaming|local)|unrelated|project\/\.git\/worktrees\/review(?:\/n)?)|\/private\/rules)$/.test(fixturePath);
      need(synthetic && !fixturePath.split("/").includes("..") &&
        homes.every(([, owner]) => syntheticHome(owner, fixturePath)),
        unclassified);
    }
  }
}

export function validateSettlement(entry, record) {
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

export function legacySettlement(scope, packets) {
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

export function simpleGitConfig(config) {
  let section = "", format = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([A-Za-z][A-Za-z0-9.-]*)(?: "[A-Za-z0-9._/-]+")?\]$/.exec(line);
    if (header) { section = header[1].toLowerCase(); if (!["core", "user", "commit", "remote", "branch"].includes(section)) return false; continue; }
    const item = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*([^\\"#;]*)$/.exec(line);
    if (!section || !item || /[\x00-\x1f\u007f]/.test(item[2])) return false;
    const key = item[1].toLowerCase(), value = item[2].trim().toLowerCase();
    if (section === "core" && !["repositoryformatversion", "filemode", "bare", "logallrefupdates", "hookspath",
      "ignorecase", "symlinks", "precomposeunicode"].includes(key)) return false;
    if (section === "core" && !["repositoryformatversion", "hookspath"].includes(key) && !["true", "false"].includes(value)) return false;
    if (section === "commit" && (key !== "gpgsign" || !["true", "false"].includes(value))) return false;
    if (section === "remote" && !["url", "fetch"].includes(key) || section === "branch" && !["remote", "merge"].includes(key)) return false;
    if (section === "core" && key === "repositoryformatversion") { if (value !== "0") return false; format = true; }
    if (section === "core" && key === "bare" && value !== "false") return false;
  }
  return format;
}
