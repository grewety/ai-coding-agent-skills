import { randomUUID } from "node:crypto";
import { lstat, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readClosed, createAttempt, requestBytes, safePath } from "./worker-handoff.mjs";
import { digest, equal, hash, jsonBytes, need, separate, sha } from "./review-inputs.mjs";
import { bindPair, implementerProfiles } from "./implementer-bindings.mjs";
import { acquireClaim, claimPath, defaultRegistry, exclusiveOperation, identifier, newDirectory, openRegistry,
  privateDirectory, readState, repositoryIdentity, reserveSlot, retireReservation, serializedOperation, slotPath,
  syncDirectory, trustedJson, writeState } from "./implementer-state.mjs";
import { currentAttempt, handoffFor, supervisorBinding, verifyPostWorker, verifyTimeoutContinuation } from "./implementer-recovery.mjs";
import { buildAgyLaunch, buildCodexLaunch, smokeCheck } from "./implementer-sandbox.mjs";
import { bindPosixCore, bindWindowsCore, cancelCoreSupervisor, cancelSupervisor, operationProcess, removeCoreTerminal,
  startCoreSupervisor, startSupervisor } from "./implementer-supervisor.mjs";
import { attemptWindow, checkCheckout, checkoutProtectedPaths, gitState, loadAuthority, maximumBatch,
  privateCheckoutIdentity, validateInvocation } from "./worker-runtime-policy.mjs";

const packageRoot = fileURLToPath(new URL("../", import.meta.url)).replace(/\/$/, "");
// Keep this inventory in sync with the delivery verifier and its transitive inventory test.
const runtimeSources = [
  "adapter-qualification.mjs", "agent-configuration.mjs", "agent-discovery.mjs", "agent-role-adapters.mjs",
  "agent-role-config.mjs", "agent-setup.mjs", "role-config.mjs", "runtime-version.mjs", "setup.mjs",
  "bounded-worker.py", "herdr-pane-state.mjs", "implementer-bindings.mjs",
  "implementer-recovery.mjs", "implementer-runtime.mjs", "implementer-sandbox.mjs",
  "implementer-state.mjs", "implementer-supervisor.mjs", "implementer-supervisor.py", "orchestration-core.mjs",
  "review-candidate.mjs", "review-inputs.mjs",
  "review-runtime.mjs",
  "harness-result.mjs", "low-touch-policy.mjs", "planning-inventory.mjs", "review-preflight.mjs",
  "operator-recovery.mjs",
  "review-spend.mjs", "review-schemas.mjs", "review-stream-audit.mjs",
  "review-direct-adapters.mjs", "review-direct-receipt.mjs", "review-direct-supervisor.mjs",
  "review-direct-supervisor.py", "review-direct-worktree.mjs",
  "run-implementer.mjs", "terminal-adapters.mjs", "worker-handoff.mjs", "worker-runtime-policy.mjs",
];

export async function runtimeIdentity() {
  const sources = await Promise.all(runtimeSources.map(async (name) =>
    [name, hash(await readClosed(fileURLToPath(new URL(name, import.meta.url)), 64 * 1024))]));
  return hash(jsonBytes(Object.fromEntries(sources)));
}

export function retainedIdentity(entry, repository, checkoutIdentity) {
  const { change, workspace, plan, planDigest } = entry.request.identity;
  return { repository, change, workspace, plan, planDigest, orchestrator: entry.request.authority.orchestrator,
    authorSession: entry.request.authority.authorSession, approvalSha256: entry.approval.sha256, checkoutIdentity };
}

async function claimOwnerFor(directory, entry, repository, checkoutIdentity) {
  const owner = await readState(directory, "owner.json");
  const expected = retainedIdentity(entry, repository, checkoutIdentity);
  need(Object.entries(expected).every(([field, value]) => equal(owner[field], value)), "Claim belongs to another assignment or checkout");
  return owner;
}

const historyNames = async (directory) => {
  const names = (await readdir(directory)).filter((name) => name.startsWith("attempt-")).sort();
  need(names.length <= 128, "Attempt history exceeds the finite bound");
  return names;
};

async function readHistory(directory) {
  const history = (await Promise.all((await historyNames(directory)).map((name) =>
    readState(path.join(directory, name), "launch.json")))).sort((a, b) => a.sequence - b.sequence);
  need(history.every((launch, index) => launch.sequence === index &&
    launch.predecessor === (history[index - 1]?.attempt ?? null)), "Retained attempt order is uncertain");
  return history;
}

async function checkConcurrentScope(registry, claimDirectory, repository, request, checkoutIdentity) {
  const activeNames = (await readdir(registry)).filter((name) => /^claim-[a-f0-9]{64}$/.test(name));
  need(activeNames.length <= 512, "Host claim inventory exceeds the finite bound");
  for (const name of activeNames) {
    const directory = path.join(registry, name);
    if (directory === claimDirectory) continue;
    const owner = await readState(directory, "owner.json");
    const previous = owner.checkoutIdentity;
    need([previous?.device, previous?.inode].every((part) => typeof part === "string" && /^\d+$/.test(part)),
      "An active worktree claim has no verified physical checkout identity");
    if (owner.workspace === request.identity.workspace ||
      previous.device === checkoutIdentity.device && previous.inode === checkoutIdentity.inode) {
      return { phase: "occupied", resource: "physical-worktree", claimId: owner.claimId };
    }
    if (owner.repository !== repository) continue;
    for (const launch of await readHistory(directory)) {
      need(launch.mutablePaths.every((existing) => request.mutablePaths.every((next) => separate(existing, next))),
        "Another retained assignment owns overlapping repository paths");
    }
  }
}

function pinnedPair(pair) {
  const { session, ...reviewer } = pair.reviewer;
  return { implementer: pair.implementer, reviewer };
}

export async function predecessorCheck(entry, grant, roles, registry, claimDirectory, history) {
  const { predecessor, task, attempt, change, plan, planDigest } = entry.request.identity;
  const latest = history.at(-1);
  if (predecessor === null) {
    need(!latest && grant.continuation === null, "Original attempt exists or continuation lacks its original predecessor");
    return { transition: "initial" };
  }
  need(latest?.attempt === predecessor && predecessor !== attempt && grant.continuation, "Attempt predecessor or fresh continuation authority differs");
  const previousDir = path.join(claimDirectory, "attempt-" + predecessor);
  const settlement = await currentAttempt(previousDir, latest);
  const released = await readState(previousDir, "slot-release.json");
  const publication = await readState(previousDir, "publication.json");
  const resultFile = path.join(latest.evidence, "result.json");
  need(hash(await readClosed(resultFile, undefined, true)) === publication.resultSha256, "Original predecessor handoff bytes changed");
  const control = await trustedJson(grant.continuation);
  need(settlement.phase === "settled" && released.settlementSha256 === publication.settlementSha256 &&
    hash(jsonBytes(settlement.state.settlement)) === publication.settlementSha256 &&
    control.schemaVersion === 1 && control.kind === "exclusive-runtime-continuation" &&
    control.change === change && control.plan === plan && control.planDigest === planDigest &&
    control.previousAttempt === predecessor && control.attempt === attempt && control.task === task &&
    control.orchestrator === entry.request.authority.orchestrator &&
    control.priorResultSha256 === publication.resultSha256 && control.priorSettlementSha256 === publication.settlementSha256 &&
    equal(pinnedPair(roles.pair), pinnedPair(latest.pair)) &&
    equal(roles.roleAudit, latest.roleAudit) &&
    !history.some((launch) => launch.pair.reviewer.session === roles.pair.reviewer.session),
  "Continuation is not bound to the original settled role pair or a fresh reviewer session");
  if (control.reason === "supervisor-timeout") {
    const timeoutContinuation = await verifyTimeoutContinuation({ request: entry.request, grant, roles, registry, history,
      previousDir, latest, settlement, publication, released, control });
    return { transition: control.reason, timeoutContinuation };
  }
  const timeoutUsed = history.some((launch) => launch.transition === "supervisor-timeout");
  if (timeoutUsed) need(history.filter(({ transition }) =>
    ["review-correction", "native-turn-cap", "supervisor-timeout"].includes(transition)).length < grant.limits.corrections,
  "Retained correction budget exhausted");
  if (control.reason === "native-turn-cap") {
    need(latest.task === task && publication.reason === "native-turn-cap" &&
      !history.some((launch) => launch.task === task && launch.transition === "native-turn-cap") &&
      control.verifiedProgress === true && digest(control.progressSha256) &&
      control.progressSha256 === publication.nativeSha256 &&
      hash(await readClosed(path.join(latest.evidence, "native.txt"), undefined, true)) === control.progressSha256, "Native cap allowance or progress is unverified");
  } else if (control.reason === "review-correction") {
    need(latest.task === task && publication.status === "completed" &&
      history.filter((launch) => launch.task === task && launch.transition === "review-correction").length < grant.limits.corrections &&
      sha(control.rejectedCandidate) && control.rejectedCandidate === grant.head && digest(control.reviewSha256) &&
      control.inScopeFinding === true, "Correction history or allowance differs");
  } else {
    need(control.reason === "ordered-successor" && publication.status === "completed" && latest.task !== task &&
      grant.accepted.some((prior) =>
      prior.task === latest.task && prior.candidate === control.acceptedCandidate), "Ordered accepted dependency is missing");
  }
  return { transition: control.reason };
}

async function dimensions(context) {
  const { entry, roles, registry, grant, windowsCore, posixCore } = context;
  const workspace = entry.request.identity.workspace;
  const roots = [workspace, registry, entry.request.evidenceRoots[0], ...implementerProfiles(roles.pair.implementer),
    ...(roles.pair.reviewer.slot ? [roles.pair.reviewer.slot] : []),
    ...await checkoutProtectedPaths(workspace)];
  const locations = [entry.approval.path, entry.grant.path, entry.host.path, grant.inference.path,
    ...(posixCore ? [entry.posixCore.path, posixCore.executable.path, posixCore.python.path, posixCore.socket] : []),
    ...(windowsCore ? [entry.windowsCore.path, windowsCore.executable.path, windowsCore.powershell.path, windowsCore.python.path] : []),
    ...[grant.continuation?.path, ...grant.accepted.map(({ receipt }) => receipt?.path)].filter(Boolean), ...[roles.pair.implementer, roles.pair.reviewer]
    .flatMap((role) => [role.configuration.path, ...(role.qualification ? [role.qualification.path] : []), ...role.inventory.map((pin) => pin.path)])];
  for (const loc of [...locations, roles.roleAudit?.implementer.containment?.path].filter(Boolean)) need(
    roots.every((root) => separate(root, loc)), "Trusted runtime/authority locator overlaps protected state");
  return locations;
}

function physicalReservation(claimId, attempt, roles) {
  return { claimId, attempt, role: "implementer", slot: roles.physicalSlot,
    profiles: implementerProfiles(roles.pair.implementer).map((name, i) => ({ path: name, id: roles.profileIds[i] })) };
}

const delay = (time) => new Promise((resolve) => setTimeout(resolve, time));
const milestone = (emit, request, phase, detail = {}) => emit({ attempt: request.identity.attempt, change: request.identity.change, phase, ...detail });

async function withAdmissionLock(registry, callback) {
  const dir = path.join(registry, "worktree-admission");
  try { await newDirectory(dir); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  await privateDirectory(dir);
  return serializedOperation(dir, callback);
}

async function prepareAttempt(entry, registry, runtimeSha256, batchSize, emit, runProbe, standalone) {
  validateInvocation(entry);
  const { request } = entry;
  const { workspace, change, attempt, predecessor, task } = request.identity;
  need([workspace, ...request.evidenceRoots, registry].every((root) => separate(packageRoot, root)),
    "Packaged launcher overlaps mutable checkout or protected state; use an independently pinned installation");
  await safePath(workspace);
  const repository = repositoryIdentity(workspace);
  const claimDirectory = claimPath(registry, repository, change);
  const { grant, inference, prospective } = await loadAuthority(entry, repository);
  if (standalone) need(grant.mode === "goal-first", "Standalone Implementer requires an approved Goal-First grant");
  need(batchSize <= grant.limits.batchSize && (batchSize === 1 || (predecessor === null && grant.accepted.length === 0)),
    "Batch must contain independently admitted initial assignments");
  need(predecessor !== null || grant.continuation === null, "Continuation lacks its original predecessor");
  const roles = await bindPair(entry, grant, runtimeSha256, registry, prospective);
  if (standalone) need(roles.roleAudit, "Standalone Implementer requires a qualified explicit pair");
  const windowsCore = entry.windowsCore && await bindWindowsCore(entry, roles, runtimeSha256, registry);
  const posixCore = entry.posixCore && await bindPosixCore(entry, roles, runtimeSha256, registry);
  const core = windowsCore ?? posixCore;
  const context = { entry, grant, roles, registry, repository, claimDirectory, runtimeSha256, windowsCore, posixCore };
  const protectedFiles = await dimensions(context);
  const role = roles.pair.implementer;
  const pilot = roles.roleAudit?.implementer;
  const agy = role.client === "agy";
  const evidence = request.evidenceRoots[0];
  const excludedRoots = [workspace, registry, ...implementerProfiles(role), ...(roles.pair.reviewer.slot ? [roles.pair.reviewer.slot] : [])];
  need(excludedRoots.every((root) => separate(root, evidence)), "Attempt overlaps repository/profile/worker scratch");
  await safePath(evidence, true);
  try {
    await lstat(evidence);
    throw new Error("Attempt evidence already exists");
  } catch (error) { if (error.code !== "ENOENT") throw error; }
  const expiry = Math.min(roles.expiresAt, inference.expiresAt);
  attemptWindow(request, grant, roles, [], Date.now(), expiry);
  // Check the checkout and actual mount layout before publishing a launch.
  const prepare = async (directory, owner, history, { transition, timeoutContinuation }) => {
    const refreshed = await loadAuthority(entry, repository);
    need(equal(refreshed.grant, grant) && equal(refreshed.inference, inference), "Execution authority changed at claim admission");
    await checkCheckout(request, grant, { allowRetainedProgress: Boolean(timeoutContinuation) });
    if (agy) await buildAgyLaunch(request, role, registry, pilot, protectedFiles);
    const now = Date.now();
    const { deadline, timeoutMs } = attemptWindow(request, grant, roles, history, owner.createdAt, expiry, now);
    const binding = physicalReservation(owner.claimId, attempt, roles);
    const launch = { schemaVersion: 1, repository, workspace, change, task, attempt, predecessor, transition,
      claimId: owner.claimId, nonce: randomUUID(), startedAt: now, sequence: history.length, deadline,
      limits: grant.limits, grantExpiresAt: grant.expiresAt,
      requestSha256: hash(requestBytes(request)), invocationSha256: hash(jsonBytes(entry)), runtimeSha256,
      pair: roles.pair, mutablePaths: request.mutablePaths, reservation: binding, slot: roles.physicalSlot, evidence,
      ...(windowsCore ? { windowsCore } : {}),
      ...(posixCore ? { posixCore } : {}),
      ...(roles.roleAudit ? { roleAudit: roles.roleAudit } : {}),
      ...(prospective ? { attemptPolicy: true, timeoutMs, hostTimeoutMs: roles.goalFirstTimeoutMs,
        commits: grant.commits === true } : {}),
      ...(timeoutContinuation ? { timeoutContinuation: { ...timeoutContinuation,
        remainingMs: deadline - now, elapsedWallMs: now - owner.createdAt } } : {}) };
    const name = "attempt-" + attempt;
    const destination = path.join(directory, name);
    const staging = path.join(directory, ".attempt-" + launch.nonce);
    await newDirectory(staging);
    try {
      await writeState(staging, "launch.json", launch);
      const publish = () => rename(staging, destination);
      if (transition === "initial") await publish();
      else if (!await reserveSlot(registry, roles.physicalSlot, binding, publish)) {
        return { phase: "occupied", resource: "physical-role-slot", claimId: owner.claimId };
      }
      await syncDirectory(directory);
    } finally { await rm(staging, { recursive: true, force: true }); }
    return { launch, binding, owner, attemptDirectory: path.join(claimDirectory, name) };
  };
  const prepared = await withAdmissionLock(registry, async () => {
    const checkoutIdentity = await privateCheckoutIdentity(workspace);
    need(equal(checkoutIdentity, grant.checkoutIdentity), "Granted physical worktree identity differs");
    const occupied = await checkConcurrentScope(registry, claimDirectory, repository, request, checkoutIdentity);
    if (occupied) return occupied;
    let admission;
    if (predecessor === null) {
      const claim = await acquireClaim(registry, retainedIdentity(entry, repository, checkoutIdentity),
        (staging, owner) => prepare(staging, owner, [], { transition: "initial" }),
        ({ binding }, publish) => reserveSlot(registry, roles.physicalSlot, binding, publish));
      if (claim.occupied) return { phase: "occupied", resource: "repository-change" };
      admission = claim.prepared;
    } else {
      const owner = await claimOwnerFor(claimDirectory, entry, repository, checkoutIdentity);
      admission = await exclusiveOperation(claimDirectory, async () => {
        need(await readState(claimDirectory, "claim-release.json", true) === null, "Original assignment has closed");
        const history = await readHistory(claimDirectory);
        if (posixCore || history.at(-1)?.posixCore) {
          need(posixCore && equal(posixCore, history.at(-1)?.posixCore), "Original POSIX Core session changed");
        }
        const transition = await predecessorCheck(entry, grant, roles, registry, claimDirectory, history);
        return prepare(claimDirectory, owner, history, transition);
      });
    }
    if (admission.phase === "occupied") return admission;
    const { owner } = admission;
    milestone(emit, request, "claim-held", { claimId: owner.claimId });
    await createAttempt({ directory: evidence, request, excludedRoots });
    return { ...admission, evidence };
  });
  if (prepared.phase === "occupied") return prepared;
  const { owner, launch, attemptDirectory } = prepared;
  milestone(emit, request, "slot-held", { claimId: owner.claimId });
  const smokeDeadline = launch.deadline - (prospective ? 0 : grant.limits.timeoutMs);
  const { smokeBudgetMs } = attemptWindow(request, grant, roles, [], owner.createdAt, expiry);
  need(Date.now() + smokeBudgetMs <= smokeDeadline, "Finite preflight budget cannot admit native sandbox checks");
  const smoke = await runProbe({ request, role, registry, attemptDirectory: evidence, protectedFiles,
    protectedFile: entry.grant.path, controlDirectory: attemptDirectory, pilot, windowsCore });
  await writeState(attemptDirectory, "smoke.json", smoke);
  await checkCheckout(request, grant, { allowRetainedProgress: Boolean(launch.timeoutContinuation) });
  const refreshed = await loadAuthority(entry, repository);
  need(equal(refreshed.grant, grant) && equal(refreshed.inference, inference), "Execution authority changed after preflight");
  const checkedRoles = await bindPair(entry, grant, runtimeSha256, registry, prospective);
  need(equal(checkedRoles, roles), "Paired role runtime changed after native preflight");
  if (posixCore) need(equal(await bindPosixCore(entry, checkedRoles, runtimeSha256, registry), posixCore),
    "Original Core host changed after native preflight");
  if (windowsCore) need(equal(await bindWindowsCore(entry, checkedRoles, runtimeSha256, registry), windowsCore),
    "Original Core host changed after native preflight");
  const protectedGit = await gitState(workspace);
  if (prospective) {
    const baseline = await verifyPostWorker(request, grant, protectedGit, { includeModes: true });
    need(equal(baseline, launch.timeoutContinuation?.outputs ?? {}), "Retained progress changed during native preflight");
    await writeState(attemptDirectory, "baseline-outputs.json", baseline);
  }
  await writeState(attemptDirectory, "git-state.json", protectedGit);
  const native = agy ? await buildAgyLaunch(request, role, registry, pilot, protectedFiles) :
    await buildCodexLaunch(request, role, registry, attemptDirectory, launch.nonce, pilot, windowsCore);
  need(await runtimeIdentity() === runtimeSha256, "Packaged runtime changed before prompt delivery");
  const remaining = launch.deadline - Date.now();
  const timeoutMs = prospective ? Math.min(launch.timeoutMs, remaining) : grant.limits.timeoutMs;
  need(timeoutMs > 0 && timeoutMs <= remaining, "Dispatch deadline expired before prompt delivery");
  milestone(emit, request, "supervisor-armed", { claimId: owner.claimId, ...(prospective ? { timeoutMs } : {}) });
  const limits = { ...grant.limits, timeoutMs };
  const supervisor = core ? await startCoreSupervisor(attemptDirectory, native, supervisorBinding(launch),
    limits, core, grant.checkoutIdentity, launch.deadline) : await startSupervisor(attemptDirectory, native, supervisorBinding(launch),
    limits, prospective ? launch.deadline : undefined);
  return { ...context, ...prepared, supervisor };
}

function summarize(view) {
  return {
    phase: view.phase, quiescent: view.phase === "settled", session: view.state.session?.session ?? null,
    ...(view.phase === "operator-input" ? { kind: view.state.wait.kind } : {}),
  };
}

async function finish(context) {
  const { attemptDirectory, launch, roles, entry, grant, runtimeSha256, registry } = context;
  const view = await currentAttempt(attemptDirectory, launch);
  if (view.phase !== "settled") return summarize(view);
  const currentRoles = await bindPair(entry, grant, runtimeSha256, registry, launch.attemptPolicy === true, runtimeIdentity);
  need(equal(currentRoles, roles), "Role settings, package inventory or profile drifted during the attempt");
  return exclusiveOperation(context.claimDirectory, async () => {
    if (roles.pair.implementer.client === "agy" && view.state.session) {
      for (const prior of (await readHistory(context.claimDirectory)).slice(0, launch.sequence)) {
        const directory = path.join(context.claimDirectory, "attempt-" + prior.attempt);
        const previous = await currentAttempt(directory, prior);
        need(previous.phase === "settled" && previous.state.session?.session !== view.state.session.session,
          "agy native conversation is reused or prior settlement is uncertain");
      }
    }
    return handoffFor(context, view.state);
  });
}

async function foreground(context, emit) {
  let finished = false;
  const completion = context.supervisor.wait.then((ok) => { finished = true; return ok; });
  const { attemptDirectory, launch, entry, grant } = context;
  let lastPhase;
  let lastSession;
  let lastUpdate = 0;
  // A foreground failure never starts another process. The original supervisor owns its deadline.
  const until = Math.min(launch.deadline, Date.now() + (launch.timeoutMs ?? grant.limits.timeoutMs)) + 4000;
  while (!finished && Date.now() <= until) {
    const view = await currentAttempt(attemptDirectory, launch);
    const session = view.state.session?.session ?? null;
    if (view.phase !== lastPhase || session !== lastSession || Date.now() - lastUpdate >= 15000) {
      milestone(emit, entry.request, view.phase, { session });
      lastPhase = view.phase;
      lastSession = session;
      lastUpdate = Date.now();
    }
    await Promise.race([completion, delay(100)]);
  }
  return finish(context);
}

function stopped(error) {
  if (error.disposition) return { phase: "unsupported", ...error.disposition };
  return { phase: "blocked", reason: error instanceof Error ? error.message : "Runtime predicate failed" };
}

export async function runImplementers(entries, {
  registry = defaultRegistry(), emit = () => {}, runProbe = smokeCheck, standalone = false,
} = {}) {
  need(Array.isArray(entries) && entries.length > 0 && entries.length <= maximumBatch,
    "Unsupported host or invalid foreground batch bound");
  need(entries.every(entry => !entry?.posixCore) || (entries.length === 1 && process.platform === "linux"),
    "POSIX Core requires one Linux worker");
  need(process.platform === "linux" && entries.every((entry) => !entry?.windowsCore) ||
    (process.platform === "win32" && entries.length === 1 && entries[0]?.windowsCore),
  "Unsupported host or invalid foreground batch bound");
  need(!standalone || entries.length === 1, "Standalone Implementer requires one exact assignment");
  const identifiers = entries.map((entry) => entry?.request?.identity?.attempt);
  need(identifiers.every(identifier) && new Set(identifiers).size === identifiers.length, "Batch attempt mapping is ambiguous");
  need(entries.length === 1 || entries.every((entry) => entry.implementer !== "agy"), "agy requires a single-worker invocation");
  const runtimeSha256 = await runtimeIdentity();
  await openRegistry(registry);
  return Promise.all(entries.map(async (entry) => {
    const { change, task, attempt } = entry.request.identity;
    let result;
    try {
      const prepared = await prepareAttempt(entry, registry, runtimeSha256, entries.length, emit, runProbe, standalone);
      result = prepared.supervisor ? await foreground(prepared, emit) : prepared;
    } catch (error) { result = stopped(error); }
    milestone(emit, entry.request, result.phase, { reason: result.reason ?? null });
    return { change, task, attempt, ...result };
  }));
}

async function retainedContext(entry, registry) {
  validateInvocation(entry);
  const { workspace, change, attempt } = entry.request.identity;
  await safePath(workspace);
  await privateDirectory(registry);
  const repository = repositoryIdentity(workspace);
  const claimDirectory = claimPath(registry, repository, change);
  const { grant, prospective } = await loadAuthority(entry, repository);
  const checkoutIdentity = await privateCheckoutIdentity(workspace);
  need(equal(checkoutIdentity, grant.checkoutIdentity), "Original physical worktree identity differs");
  const owner = await claimOwnerFor(claimDirectory, entry, repository, checkoutIdentity);
  const attemptDirectory = path.join(claimDirectory, "attempt-" + attempt);
  const launch = await readState(attemptDirectory, "launch.json");
  const runtimeSha256 = await runtimeIdentity();
  need(launch.repository === repository && launch.claimId === owner.claimId && launch.attempt === attempt &&
    launch.requestSha256 === hash(requestBytes(entry.request)) && launch.invocationSha256 === hash(jsonBytes(entry)) &&
    launch.runtimeSha256 === runtimeSha256, "Original retained attempt, runtime or request differs");
  const roles = await bindPair(entry, grant, runtimeSha256, registry, prospective);
  need(Boolean(entry.posixCore) === Boolean(launch.posixCore), "Original POSIX Core route changed");
  if (launch.posixCore) need(equal(await bindPosixCore(entry, roles, runtimeSha256, registry), launch.posixCore),
    "Original Core qualification or server session changed");
  if (launch.windowsCore) need(equal(await bindWindowsCore(entry, roles, runtimeSha256, registry), launch.windowsCore),
    "Original Core qualification or server session changed");
  need(equal(roles.pair, launch.pair) && equal(roles.roleAudit, launch.roleAudit) && equal(roles.physicalSlot, launch.slot) &&
    equal(physicalReservation(launch.claimId, attempt, roles), launch.reservation), "Original pinned role or physical slot differs");
  return { entry, registry, repository, claimDirectory, attemptDirectory, owner, launch, grant, roles, runtimeSha256 };
}

export async function recordClaimRelease(directory, history, proof, cli) {
  const retained = await readState(directory, "claim-release.json", true);
  if (retained) need(equal(retained, proof), "Claim has another retained release proof");
  for (const prior of history.filter(item => item.windowsCore || item.posixCore)) {
    await removeCoreTerminal(path.join(directory, "attempt-" + prior.attempt), prior.windowsCore ?? prior.posixCore, prior.nonce, cli);
  }
  if (!retained) await writeState(directory, "claim-release.json", proof);
}

export async function observeImplementer(entry, { registry = defaultRegistry(), action = "inspect", release = null } = {}) {
  try {
    need(["inspect", "recover", "cancel", "release-slot", "release-claim"].includes(action), "Unknown original-attempt action");
    const context = await retainedContext(entry, registry);
    const { claimDirectory, attemptDirectory, launch } = context;
    const view = await currentAttempt(attemptDirectory, launch);
    if (action === "inspect") return summarize(view);
    if (action === "recover") return await finish(context);
    if (action === "cancel") {
      if (launch.windowsCore) await cancelCoreSupervisor(attemptDirectory, launch.windowsCore, supervisorBinding(launch));
      else {
        if (launch.posixCore) need(["running", "operator-input"].includes(view.phase), "Unverified Core cancellation target");
        await cancelSupervisor(attemptDirectory, view.state);
      }
      return { phase: "cancellation-requested", attempt: launch.attempt };
    }
    return await exclusiveOperation(claimDirectory, async () => {
      const receipt = await trustedJson(release);
      const settlementSha256 = view.state.settlement && hash(jsonBytes(view.state.settlement));
      need(view.phase === "settled" && settlementSha256 && receipt.schemaVersion === 1 &&
        receipt.kind === "exclusive-runtime-release" && receipt.action === action && receipt.claimId === launch.claimId &&
        receipt.change === launch.change && receipt.attempt === launch.attempt && receipt.settlementSha256 === settlementSha256 &&
        receipt.orchestrator === entry.request.authority.orchestrator && receipt.quiescent === true &&
        receipt.falloutVerified === true, "Release lacks verified settlement, fallout or exact authority");
      if (!launch.windowsCore) {
        const controller = await operationProcess(view.state.supervisor.process);
        const worker = await operationProcess(view.state.worker.process);
        need(["absent", "settled-process", "reused-pid"].includes(controller) &&
          ["absent", "settled-process", "reused-pid"].includes(worker), "Original process identity has not settled");
      }
      const history = await readHistory(claimDirectory);
      need(history.toSorted((a, b) => a.sequence - b.sequence).at(-1)?.attempt === launch.attempt,
        "Only the latest retained attempt may release ownership");
      if (action === "release-slot") {
        await serializedOperation(registry, () => retireReservation(slotPath(registry, launch.slot), launch.reservation, release.sha256));
        const proof = { settlementSha256, releaseSha256: release.sha256 };
        const retained = await readState(attemptDirectory, "slot-release.json", true);
        if (retained) need(equal(retained, proof), "Slot has another retained release proof");
        else await writeState(attemptDirectory, "slot-release.json", proof);
      } else {
        const released = await readState(attemptDirectory, "slot-release.json");
        need(released.settlementSha256 === settlementSha256 && receipt.assignmentClosed === true,
          "Assignment remains open or the role slot release was not proved");
        const proof = { settlementSha256, releaseSha256: release.sha256 };
        await recordClaimRelease(claimDirectory, history, proof);
      }
      return { phase: action === "release-slot" ? "slot-released" : "claim-release-recorded", quiescent: true };
    }).then(async (result) => {
      if (action !== "release-claim") return result;
      await withAdmissionLock(registry, async () => {
        const checkoutIdentity = await privateCheckoutIdentity(entry.request.identity.workspace);
        need(equal(checkoutIdentity, context.grant.checkoutIdentity) &&
          (await claimOwnerFor(claimDirectory, entry, context.repository, checkoutIdentity)).claimId === launch.claimId,
        "Claim owner changed during closure");
        await rename(claimDirectory, claimDirectory + "-retired-" + launch.claimId);
        await syncDirectory(registry);
      });
      return { ...result, phase: "claim-released" };
    });
  } catch (error) { return stopped(error); }
}
