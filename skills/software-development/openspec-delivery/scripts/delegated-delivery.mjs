import { existsSync } from "node:fs";
// Read back the independently pinned exclusive worker runtime. No worker or
// reviewer starts, recovery publication, registry creation or slot release.
import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ancestor, changedFiles, checkoutObservation, committedOutputHashes, planning } from "./change-guard.mjs";
import { withinScope } from "./delivery-control.mjs";
import { workerContinuationDecision } from "./delivery-policy.mjs";
import { readBounded, scopedPath, separate, sha256, stableJson } from "./evidence-retention.mjs";
import { planningLayout } from "./planning-inventory.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const same = (left, right) => stableJson(left) === stableJson(right);
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const exists = async (file) => {
  try { await lstat(file); return true; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
};

// This allowlist is local to delivery so verification never loads companion code.
const runtimeSources = [
  "bounded-worker.mjs", "bounded-worker.py", "implementer-bindings.mjs",
  "implementer-observations.mjs", "implementer-recovery.mjs", "implementer-runtime.mjs", "implementer-sandbox.mjs",
  "implementer-state.mjs", "implementer-supervisor.mjs", "implementer-supervisor.py", "orchestration-core.mjs",
  "review-candidate.mjs", "review-inputs.mjs", "review-relay.mjs",
  "review-runtime-scratch.mjs", "review-runtime.mjs", "review-sandbox-bridge.mjs",
  "run-implementer.mjs", "terminal-adapters.mjs", "worker-handoff.mjs", "worker-runtime-policy.mjs",
];

const configurableRuntimeSources = [
  "adapter-qualification.mjs", "agent-configuration.mjs", "agent-discovery.mjs", "agent-pi-runtime.mjs", "agent-role-adapters.mjs",
  "agent-role-config.mjs", "agent-setup.mjs", "role-config.mjs", "runtime-version.mjs", "setup.mjs",
];

const lowTouchRuntimeSources = [
  "harness-result.mjs", "low-touch-policy.mjs", "planning-inventory.mjs", "review-preflight.mjs",
  "review-spend.mjs",
];

const directRuntimeSources = ["review-direct-adapters.mjs", "review-direct-receipt.mjs", "review-direct-supervisor.mjs",
  "review-direct-supervisor.py", "review-direct-worktree.mjs"];
const reviewHelpers = ["review-schemas.mjs", "review-stream-audit.mjs"];
const consolidatedHelpers = ["bounded-worker.mjs", "implementer-observations.mjs", "implementer-agy.mjs"];
function historicalTransport(record) {
  if (!Object.hasOwn(record, "containmentTier") && !Object.hasOwn(record, "osDriver")) return {};
  const { containmentTier, osDriver } = record;
  need(containmentTier === "b" && osDriver === "linux-codex-native", "Invalid original native worker transport metadata");
  return { containmentTier, osDriver };
}
const tieredRuntimeSources = ["containment-tier.mjs", "containment-linux-offline.mjs", "review-grok-offline.mjs"];

export function verifyRuntimeInventory(selected, scripts) {
  need(digest(selected.verifierSha256) && digest(selected.runtimeSha256), "Independent implementer package pin is missing");
  // An independently pinned legacy package has none of these support files.
  // A partial newer inventory cannot fall back to the legacy runtime pin.
  const direct = directRuntimeSources.some((name) => existsSync(path.join(scripts, name)));
  const consolidated = direct && consolidatedHelpers.every((name) => !existsSync(path.join(scripts, name)));
  const obsolete = ["review-relay.mjs", "review-runtime-scratch.mjs", "review-sandbox-bridge.mjs",
    "containment-linux-offline.mjs", "review-grok-offline.mjs", "agent-pi-runtime.mjs", "containment-tier.mjs"];
  const additions = consolidated ? [...lowTouchRuntimeSources, ...configurableRuntimeSources, "herdr-pane-state.mjs"] :
    [lowTouchRuntimeSources, configurableRuntimeSources, tieredRuntimeSources]
    .flatMap((group) => group.some((name) => existsSync(path.join(scripts, name))) ? group : []);
  const files = [...runtimeSources, ...additions];
  if (existsSync(path.join(scripts, "implementer-agy.mjs"))) files.push("implementer-agy.mjs");
  if (direct) need(obsolete.every((name) => !existsSync(path.join(scripts, name))),
    "Mixed legacy and Direct-CLI runtime inventory");
  const names = direct ? [...files.filter((name) => !obsolete.includes(name) &&
    (!consolidated || !consolidatedHelpers.includes(name))), ...directRuntimeSources] : files;
  if (reviewHelpers.some((name) => existsSync(path.join(scripts, name)))) {
    need(consolidated, "Mixed historical and split reviewer inventory");
    names.push(...reviewHelpers);
  }
  const inventory = Object.fromEntries(names.map((name) => {
    const filename = path.join(scripts, name);
    return [name, sha256(readBounded(filename, 64 * 1024))];
  }));
  need(inventory["run-implementer.mjs"] === selected.verifierSha256, "Independent implementer launcher pin changed");
  if (sha256(stableJson(inventory) + "\n") !== selected.runtimeSha256 && direct && !consolidated) {
    inventory["herdr-pane-state.mjs"] = sha256(readBounded(path.join(scripts, "herdr-pane-state.mjs"), 64 * 1024));
  }
  need(sha256(stableJson(inventory) + "\n") === selected.runtimeSha256, "Exclusive runtime inventory changed");
  return inventory;
}

export async function readDelegation(input, { context, policy, identity, implementation, goal, shortAuthority }, registryOverride) {
  need(["linux", "win32"].includes(process.platform), "Exclusive runtime requires a qualified native host");
  const selected = input.delegation;
  need(selected, "Selected exclusive runtime requires a pinned assignment and companion");
  const verifier = scopedPath(selected?.verifier);
  const scripts = path.dirname(verifier);
  need(path.basename(verifier) === "run-implementer.mjs" &&
    [input.repo, identity.workspace].every((root) => separate(root, scripts)), "Independent implementer package is outside its allowed location");
  const inventory = verifyRuntimeInventory(selected, scripts);
  const load = (name) => import(pathToFileURL(path.join(scripts, name + ".mjs")).href);
  const [runtime, state, worker, bindings, handover, recovery, encoding, reviewer] = await Promise.all(
    ["implementer-runtime", "implementer-state", "worker-runtime-policy", "implementer-bindings",
      "worker-handoff", "implementer-recovery", "review-inputs", "review-candidate"].map(load));
  const observations = inventory["implementer-observations.mjs"] ? await load("implementer-observations") : recovery;
  const registry = registryOverride ?? state.defaultRegistry();
  await handover.safePath(registry, true);
  if (await exists(registry)) await state.privateDirectory(registry);
  const entry = await state.trustedJson(selected.assignment);
  need(entry.schemaVersion === 1 && Object.keys(entry).length === 2 &&
    Array.isArray(entry.assignments) && entry.assignments.length === 1,
    "Delivery requires one independently retained assignment");
  const assignment = entry.assignments[0];
  worker.validateInvocation(assignment);
  need(process.platform === "win32" ? assignment.windowsCore && inventory["herdr-pane-state.mjs"] : !assignment.windowsCore,
    "Exclusive runtime assignment does not select the supported host route");
  const request = assignment.request;
  const id = request.identity;
  const repository = state.repositoryIdentity(identity.workspace);
  need([input.repo, identity.workspace, ...request.evidenceRoots, registry].every((root) =>
    separate(root, selected.assignment.path) && separate(root, scripts)), "Runtime or assignment overlaps protected or mutable state");
  need(id.change === identity.change && id.workspace === identity.workspace && id.plan === identity.plan &&
    id.planDigest === identity.planDigest && same(id.inputs, context.inputs), "Worker request differs from the active plan or checkout");
  if (shortAuthority) {
    const link = input.runtimeAuthority;
    need(same(assignment.approval, link.approval) && same(assignment.grant, link.grant) &&
      (!input.approval || input.approval.reference === assignment.approval.path) &&
      (!input.grant || input.grant.reference === assignment.grant.path),
    "Runtime authority link differs from the pinned assignment approval or grant");
  } else {
    need(assignment.approval.path === input.approval?.reference && assignment.grant.path === input.grant?.reference,
      "Worker request differs from the active authority");
  }
  const { approval, grant, inference, prospective } = await worker.loadAuthority(assignment, repository);
  need(grant.mode === policy.mode && grant.policyRevision === policy.policyRevision &&
    grant.branch === `refs/heads/${implementation.branch}` &&
    (policy.mode !== "goal-first" || goal && request.mutablePaths.every((file) => withinScope(file, goal.contract.scope))),
  "Runtime grant differs from integrated policy, branch, stop or scope");
  const noCommits = input.restrictions?.noCommits === true || request.restrictions.includes("no commits");
  const groupRestrictions = request.restrictions.filter((item) => item.startsWith("group:"));
  need(groupRestrictions.length <= 1 && (!groupRestrictions.length ||
    groupRestrictions[0] === `group:${input.restrictions?.group}`), "Retained delegated group restriction differs");
  const roles = await bindings.bindPair(assignment, grant, selected.runtimeSha256, registry, prospective);
  if (assignment.windowsCore) {
    const supervisor = await load("implementer-supervisor");
    await supervisor.bindWindowsCore(assignment, roles, selected.runtimeSha256, registry);
  }
  if (shortAuthority) {
    need(["implementer", "reviewer"].every((role) => shortAuthority.roles[role].route === roles.pair[role].route &&
      shortAuthority.roles[role].runtimeBindingSha256 === bindings.roleQualificationBinding(roles.pair[role], roles.roleAudit?.[role])),
    "Exclusive runtime selected a different pair than the short approval card");
  }
  const directory = state.claimPath(registry, repository, id.change);
  const owner = await exists(directory) ? await state.readState(directory, "owner.json") : null;
  const reviewerInventorySha256 = sha256(encoding.jsonBytes(roles.pair.reviewer.inventory));
  const verifiedApproval = { ...identity, schemaVersion: 1, verified: true, approved: approval.approved,
    kind: approval.kind, mode: approval.mode, policyRevision: approval.policyRevision, reference: assignment.approval.path };
  const verifiedGrant = { ...identity, schemaVersion: 1, verified: true, kind: grant.kind, mode: grant.mode,
    policyRevision: grant.policyRevision, reference: assignment.grant.path, approvalReference: assignment.approval.path,
    localOnly: grant.localOnly, stop: grant.stop, commits: grant.commits === true,
    budgets: { minutes: grant.limits.totalMs / 60000, corrections: grant.limits.corrections },
    budget: { limit: Math.ceil(grant.limits.totalMs / 60000), unit: "minutes" } };
  const data = { id, request, grant, roles, scripts, noCommits, owner, state, directory, history: [],
    repository, registry, reviewerInventorySha256, verifiedApproval, verifiedGrant,
    reviewCommand: reviewer.reviewCommand, reviewVerifierSha256: inventory["review-candidate.mjs"] };

  if (owner) {
    const expected = runtime.retainedIdentity(assignment, repository, grant.checkoutIdentity);
    need(Object.entries(expected).every(([key, value]) => same(owner[key], value)) &&
      !await state.readState(directory, "claim-release.json", true), "Exclusive claim belongs to another or closed assignment");
    const attempts = (await readdir(directory)).filter((name) => name.startsWith("attempt-"));
    need(attempts.length <= 128, "Retained runtime history exceeds the finite bound");
    data.history = (await Promise.all(attempts.map(async (name) => {
      const launch = await state.readState(path.join(directory, name), "launch.json");
      need(name === "attempt-" + launch.attempt && launch.claimId === owner.claimId && launch.change === id.change &&
        launch.workspace === id.workspace && Number.isSafeInteger(launch.startedAt) && launch.startedAt >= owner.createdAt,
      "Retained attempt history has a conflicting owner or launch");
      return launch;
    }))).sort((left, right) => left.sequence - right.sequence);
    need(data.history.every((launch, index) => launch.sequence === index &&
      launch.predecessor === (data.history[index - 1]?.attempt ?? null)), "Retained runtime attempt order is uncertain");
  }
  if (input.deliveryPhase === "dispatch") {
    const now = Date.now();
    const expiry = Math.min(roles.expiresAt, inference.expiresAt);
    let window;
    if (worker.attemptWindow) {
      window = worker.attemptWindow(request, grant, roles, data.history, owner?.createdAt ?? now, expiry, now);
    } else {
      const groupStartedAt = data.history.find((launch) => launch.task === id.task)?.startedAt ?? now;
      need(now + grant.limits.timeoutMs + 28000 <= Math.min(grant.expiresAt, expiry,
        (owner?.createdAt ?? now) + grant.limits.totalMs, groupStartedAt + grant.limits.groupMs),
        "Delegated execution window is exhausted");
    }
    need(id.predecessor === null ? !owner && grant.continuation === null : owner && grant.continuation,
      "Original assignment must be reconciled before dispatch");
    if (owner) need(data.history.at(-1)?.attempt === id.predecessor &&
      data.history.every((launch) => launch.attempt !== id.attempt && launch.pair.reviewer.session !== roles.pair.reviewer.session),
    "Successor is stale or reuses a retained role attempt");
    const continuation = grant.continuation ? await state.trustedJson(grant.continuation) : null;
    let timeoutContinuation;
    if (continuation?.reason === "supervisor-timeout") {
      need(prospective && owner && typeof runtime.predecessorCheck === "function",
        "Integrated policy does not select timeout continuation");
      ({ timeoutContinuation } = await runtime.predecessorCheck(assignment, grant, roles, registry, directory, data.history));
      need(!await exists(state.slotPath(registry, roles.physicalSlot)), "Physical role slot is occupied");
    }
    await worker.checkCheckout(request, grant, { allowRetainedProgress: Boolean(timeoutContinuation) });
    return { ...data, phase: "dispatch", continuation, timeoutContinuation, timeoutMs: window?.timeoutMs };
  }
  need(owner, "Exclusive assignment claim is missing");
  const attemptDirectory = path.join(directory, "attempt-" + id.attempt);
  const launch = data.history.at(-1);
  need(launch?.attempt === id.attempt && same(historicalTransport(launch), historicalTransport(roles)) && same(launch.roleAudit, roles.roleAudit), "Original launch or explicit role audit differs");
  const observation = await runtime.observeImplementer(assignment, { registry, action: "inspect" });
  if (observation.phase === "blocked") throw new Error(observation.reason);
  const view = await recovery.currentAttempt(attemptDirectory, launch);
  need(view.phase === observation.phase && (view.state.session?.session ?? null) === observation.session,
    "Original attempt changed during readback");
  data.phase = view.phase;
  const slot = state.slotPath(registry, launch.slot);
  const release = await state.readState(attemptDirectory, "slot-release.json", true);
  const reservation = release ? `${slot}-retired-${launch.claimId}-${launch.attempt}` : slot;
  need(same(await state.readState(reservation, "reservation.json"), launch.reservation), "Original role reservation differs");
  const retired = await state.readState(reservation, "released.json", true);
  need(release ? view.phase === "settled" && retired?.proofSha256 === release.releaseSha256 : retired === null,
    "Role slot release is unsettled or inconsistent");
  if (["running", "operator-input"].includes(view.phase) && observation.session) {
    return { ...data, active: { identity: id, session: observation.session, state: view.phase === "running" ? "working" : "waiting" } };
  }
  if (view.phase !== "settled") return data;
  const settlementSha256 = sha256(encoding.jsonBytes(view.state.settlement));
  need(!release || release.settlementSha256 === settlementSha256, "Role slot release names a different settlement");
  const publication = await state.readState(attemptDirectory, "publication.json", true);
  if (!publication) return { ...data, phase: "recovery-pending" };
  const session = view.state.session?.session;
  need(session && ![request.authority.authorSession, request.authority.orchestrator, roles.pair.reviewer.session].includes(session),
    "Original native session is missing or conflicts with another role");
  if (id.predecessor !== null) {
    const predecessor = await state.readState(path.join(directory, "attempt-" + id.predecessor), "publication.json");
    need(predecessor.runtime.session !== session, "Successor resumed the preceding native session");
  }
  const binding = bindings.effectiveRole(roles.pair.implementer, "implementer", request, session, roles);
  const expected = { directory: request.evidenceRoots[0], request, requestSha256: launch.requestSha256 };
  const { result } = await handover.readHandoff({ expected, runtime: binding });
  const resultSha256 = sha256(await handover.readClosed(path.join(expected.directory, "result.json"), undefined, true));
  const captured = observations.captureObservation(view.state, grant.limits);
  const agy = roles.pair.implementer.client === "agy";
  const native = agy ? observations.auditAgyCapture(view.state, captured, {
    workspace: launch.workspace, model: roles.pair.implementer.model,
  }) : observations.auditCodexCapture(view.state, captured, grant.limits);
  const captureHashes = new Map(result.evidence.map(({ path: file, sha256: hash }) => [path.basename(file), hash]));
  const nativeBytes = native.report === null ? Buffer.alloc(0) : Buffer.from(native.report + "\n");
  need(publication.resultSha256 === resultSha256 && publication.settlementSha256 === settlementSha256 &&
    same(publication.runtime, binding) && publication.status === result.status && native.status === result.status &&
    publication.reason === native.reason && same(captured.completion, result.completion) &&
    captureHashes.get("stdout.jsonl") === sha256(captured.stdout) && captureHashes.get("stderr.log") === sha256(captured.stderr) &&
    captureHashes.get("native.txt") === sha256(nativeBytes) &&
    publication.nativeSha256 === (native.report === null ? null : sha256(nativeBytes)) &&
    captureHashes.get("launch.json") === sha256(encoding.jsonBytes({
      ...launch, worker: view.state.worker.process, supervisor: view.state.supervisor.process, session,
    })),
  "Original sealed result and supervisor settlement disagree");
  return { ...data, result, settlementSha256, resultSha256, reason: native.reason,
    timeoutProgress: launch.attemptPolicy && native.reason === "timeout" ?
      await state.readState(attemptDirectory, "timeout-progress.json", true) : null,
    progressSha256: publication.nativeSha256, launch, process: view.state.worker.process, release,
    checkWorkingOutputs: async () => observations.verifyPostWorker(request, grant,
      await state.readState(attemptDirectory, "git-state.json"), { verifyPhysicalRoot: agy || Boolean(launch.windowsCore) }) };
}

export async function verifyWorkerScope(delegation, snapshot, implementation, reviewedParent) {
  const { request, result, grant, id } = delegation;
  const files = Object.keys(result.outputs);
  need(files.every((file) => request.mutablePaths.includes(file)), "Sealed worker outputs exceed admitted paths");
  if (!snapshot) {
    need(same(await delegation.checkWorkingOutputs(), result.outputs), "Worktree differs from sealed worker outputs");
    return;
  }
  const { workspace } = implementation;
  const head = reviewedParent ?? implementation.head;
  need(snapshot.head === head, "Candidate is stale");
  checkoutObservation(workspace, implementation.head);
  ancestor(workspace, grant.head, head);
  const tasksFile = planningLayout(id.change).directory + "/tasks.md";
  const changed = changedFiles(workspace, grant.head, head).filter((file) => file !== tasksFile);
  need(same(changed, files.sort()) &&
    same(committedOutputHashes(workspace, head, changed, 8 * 1024 * 1024), result.outputs),
  "Candidate diff or bytes differ from sealed worker outputs");
  const launchTasks = planning(workspace, grant.head, id.change, snapshot.customPlanning);
  const current = planning(workspace, head, id.change, snapshot.customPlanning);
  need(launchTasks.digest === current.digest && current.taskStates.every(({ id: task, checked }, index) =>
    checked === launchTasks.taskStates[index]?.checked || task === id.task && checked),
  "Native progress exceeds the admitted action or changes planning");
}

export async function verifyPairedReview(delegation, handoff, input) {
  const { result, request, roles } = delegation;
  const reviewed = handoff?.result;
  const role = roles.pair.reviewer;
  const session = reviewed.runtime.session;
  need(role.route === "direct-cli" ? handoff.reviewTransport === "direct-cli" &&
    same(handoff.reviewRuntime, roles.roleAudit?.reviewer) : same(handoff.reviewExplicitBinding, roles.roleAudit?.reviewer), "Review differs from its qualified explicit role pins");
  if (roles.roleAudit && role.route !== "direct-cli") need(same(handoff.reviewGenerator, { provider: result.runtime.provider, session: result.runtime.session }),
    "Review generating role differs from the settled implementer");
  const pin = input.handover.reviewSessionBinding;
  need(typeof session === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(session),
    "Invalid reviewer session identity");
  const bindingPath = path.join(path.dirname(delegation.verifiedGrant.reference), `review-session-${session}.json`);
  const locations = [input.repo, request.identity.workspace, reviewed.identity.workspace, delegation.registry,
    input.handover.output, input.handover.exportDirectory, role.slot, ...request.evidenceRoots];
  need(pin?.path === bindingPath && locations.every((root) => separate(root, pin.path)),
    "Review session authority is missing or outside its unique retained location");
  const record = await delegation.state.trustedJson(pin);
  const identity = {
    schemaVersion: 1, kind: "exclusive-review-session", claimId: delegation.owner.claimId,
    change: request.identity.change, plan: request.identity.plan, planDigest: request.identity.planDigest,
    attempt: request.identity.attempt, candidate: reviewed.identity.candidate, orchestrator: request.authority.orchestrator,
    originalSession: role.session, session, maxRuns: 1,
    configurationSha256: role.configuration.sha256, inventorySha256: delegation.reviewerInventorySha256,
    requestFileSha256: input.handover.requestFileSha256, expectFileSha256: input.handover.expectFileSha256,
  };
  need(Object.entries(identity).every(([key, value]) => record[key] === value) &&
    typeof record.reviewAuthority === "string" && record.reviewAuthority.trim() &&
    delegation.history.every((launch) => launch.attempt === identity.attempt || launch.pair.reviewer.session !== session) &&
    ![request.authority.authorSession, request.authority.orchestrator, result.runtime.session].includes(session),
  "Reviewer session lacks exact single-run authority or reuses a retained session");
  need(handoff?.reviewSnapshot && reviewed.identity.predecessor === request.identity.attempt &&
    reviewed.identity.implementerSession === result.runtime.session &&
    reviewed.identity.group === request.identity.group && reviewed.identity.task === request.identity.task &&
    handoff.request.authority.orchestrator === request.authority.orchestrator &&
    handoff.request.authority.authorSession === request.authority.authorSession &&
    handoff.request.outcome === request.outcome &&
    request.acceptance.every((criterion) => handoff.request.acceptance.includes(criterion)) &&
    request.nonGoals.every((excluded) => handoff.request.nonGoals.includes(excluded)) &&
    same(handoff.request.scope, request.scope) &&
    reviewed.runtime.client === role.client &&
    reviewed.runtime.version === role.version && reviewed.runtime.provider === role.provider &&
    reviewed.runtime.model === role.model && reviewed.runtime.configurationSource === role.configuration.sha256 &&
    reviewed.runtime.configurationScope === (role.route === "direct-cli" ? "direct-cli" : "contained-review") && reviewed.runtime.readOnly === true,
  "Review does not match the pinned independent role or original implementer");
}

export async function inspectPredecessor(input, delegation, implementation, taskGroups, evaluatePredecessor) {
  const { continuation: control, id, owner, directory, state, grant, request } = delegation;
  if (id.predecessor === null) return;
  need(control.schemaVersion === 1 && control.kind === "exclusive-runtime-continuation" &&
    control.change === id.change && control.plan === id.plan && control.planDigest === id.planDigest &&
    control.orchestrator === request.authority.orchestrator && control.previousAttempt === id.predecessor &&
    control.attempt === id.attempt && control.task === id.task, "Delegated continuation identity differs");
  const pin = input.delegation.predecessor;
  need([input.repo, id.workspace, directory, ...request.evidenceRoots].every((root) => separate(root, pin?.path)),
    "Predecessor observations must be independently retained");
  const prior = await state.trustedJson(pin);
  const cap = control.reason === "native-turn-cap";
  const timeout = control.reason === "supervisor-timeout";
  need(prior.deliveryPhase === (cap || timeout ? "boundary" : "result") && prior.repo === input.repo && prior.plan === id.plan &&
    prior.target === input.target && prior.change === id.change && prior.workspace === id.workspace &&
    prior.delegation?.runtimeSha256 === input.delegation.runtimeSha256 &&
    prior.delegation?.verifier === input.delegation.verifier &&
    stableJson(prior.taskGuidance?.groups) === stableJson(input.taskGuidance?.groups) &&
    (!prior.restrictions?.noCommits || input.restrictions?.noCommits) &&
    (prior.restrictions?.group === null || prior.restrictions?.group === input.restrictions?.group) &&
    (cap || prior.head === implementation.head),
  "Predecessor request differs from the retained delivery boundary");
  const evaluated = await evaluatePredecessor(prior);
  const previous = evaluated.delegation;
  need(previous?.result && previous.verifiedApproval.reference === delegation.verifiedApproval.reference &&
    previous.id.attempt === id.predecessor && previous.owner.claimId === owner.claimId &&
    previous.resultSha256 === control.priorResultSha256 && previous.settlementSha256 === control.priorSettlementSha256,
  "Predecessor has no exact verified settlement and result");
  need(previous.release?.settlementSha256 === previous.settlementSha256 && digest(previous.release?.releaseSha256),
    "Original role slot has no verified release");
  const previousReviewer = previous.roles.pair.reviewer;
  const newReviewer = delegation.roles.pair.reviewer;
  const { session: originalSession, ...originalReviewer } = previousReviewer;
  const { session: nextSession, ...nextReviewer } = newReviewer;
  need(originalSession !== nextSession && stableJson(originalReviewer) === stableJson(nextReviewer) &&
    stableJson(previous.roles.pair.implementer) === stableJson(delegation.roles.pair.implementer) &&
    Object.entries(grant.limits).every(([key, value]) =>
      value <= (previous.grant.limits[key] ?? (key === "timeoutMs" ? Infinity : -1))) &&
    (!Object.hasOwn(previous.grant.limits, "timeoutMs") || Object.hasOwn(grant.limits, "timeoutMs")) &&
    grant.expiresAt <= previous.grant.expiresAt &&
    evaluated.policy.mode === grant.mode &&
    ["minutesUsed", "correctionsUsed"].every((key) => input.observed?.[key] >= prior.observed?.[key]) &&
    (previous.id.task !== id.task || input.observed?.groupMinutesUsed >= prior.observed?.groupMinutesUsed) &&
    (!previous.verifiedGrant.commits ? !delegation.verifiedGrant.commits : true) &&
    (previous.noCommits !== true || delegation.noCommits === true), "Successor widened its retained role, limits or restrictions");
  if (timeout) {
    const observed = input.observed;
    need(delegation.timeoutContinuation && evaluated.decision.reason === "SUPERVISOR_TIMEOUT" &&
      previous.id.task === id.task && observed?.onTrack === true && observed.failedGate === false &&
      observed.stopReached === false && observed.correctionsUsed < grant.limits.corrections &&
      observed.minutesUsed * 60000 < grant.limits.totalMs && observed.groupMinutesUsed * 60000 < grant.limits.groupMs,
    "Verified timeout progress or retained execution authority is unavailable");
  } else if (control.reason === "ordered-successor") {
    const predecessor = taskGroups?.find((group) => group.taskIds.includes(previous.id.task));
    const acceptance = input.taskGuidance?.acceptedGroups?.find((entry) => entry.id === predecessor?.id);
    need(predecessor?.completed && evaluated.decision.action === "accept-result" && previous.id.task !== id.task &&
      evaluated.decision.head === control.acceptedCandidate && acceptance?.candidateSha === control.acceptedCandidate &&
      acceptance.gateReference === evaluated.decision.gateReference &&
      acceptance.reviewReference === evaluated.handoff?.result.report.sha256 &&
      grant.accepted.some((entry) => entry.task === previous.id.task && entry.candidate === control.acceptedCandidate),
    "Accepted predecessor gates and exact independent review are required");
  } else if (control.reason === "review-correction") {
    const original = previous.request;
    need(evaluated.decision.action === "correct" && previous.id.task === id.task &&
      control.rejectedCandidate === implementation.head && control.reviewSha256 === evaluated.decision.retain &&
      delegation.history.filter((launch) => launch.task === id.task && launch.transition === "review-correction").length < grant.limits.corrections &&
      ["outcome", "scope", "acceptance", "stop"].every((key) => stableJson(request[key]) === stableJson(original[key])) &&
      request.mutablePaths.every((file) => original.mutablePaths.includes(file)) &&
      ["nonGoals", "restrictions"].every((key) => original[key].every((value) => request[key].includes(value))) &&
      request.budget.unit === original.budget.unit && request.budget.limit <= original.budget.limit &&
      control.inScopeFinding === true, "Exact in-scope correction evidence is missing");
  } else {
    need(cap && evaluated.decision.reason === "NATIVE_TURN_CAP" && previous.id.task === id.task &&
      control.verifiedProgress === true && control.progressSha256 === previous.progressSha256 &&
      digest(previous.progressSha256), "Original native cap and progress are unverified");
    verifyCapContinuation(input, delegation, previous, implementation);
  }
}

function verifyCapContinuation(input, delegated, prior, implementation) {
  const boundary = ({ request }) => ({
    change: request.identity.change, group: request.identity.group, task: request.identity.task,
    action: request.identity.action, workspace: request.identity.workspace, plan: request.identity.plan,
    planDigest: request.identity.planDigest, role: request.identity.role, outcome: request.outcome,
    stop: request.stop, authorityReference: request.authority.approvalReference, acceptance: request.acceptance,
    scope: request.scope, restrictions: request.restrictions, budget: request.budget,
    mutablePaths: request.mutablePaths, nonGoals: request.nonGoals,
  });
  const before = boundary(prior);
  const process = { pid: prior.process.pid, startIdentity: `${prior.process.boot}/${prior.process.namespace}/${prior.process.start}`,
    treeIdentity: prior.launch.nonce, session: prior.result.runtime.session };
  const quiescence = { process, reference: prior.settlementSha256, method: "terminated", terminationVerified: true,
    identityReadback: { verified: true, immediate: true, process, reference: prior.settlementSha256 } };
  const { observed } = input;
  const alreadyContinued = delegated.history.some((launch) => launch.task === delegated.id.task && launch.transition === "native-turn-cap");
  need(!alreadyContinued, "Native action continuation already consumed");
  const decision = workerContinuationDecision({
    actor: delegated.request.authority.orchestrator, orchestrator: prior.request.authority.orchestrator,
    before, after: boundary(delegated),
    nativeTasks: planning(implementation.workspace, implementation.head, delegated.id.change).taskStates
      .map(({ id, checked }) => ({ id, group: id?.split(".")[0], completed: checked })),
    history: [], historyVerified: true,
    previousSession: process.session, nextAttempt: delegated.id.attempt, cappedProcess: process,
    observed: { status: "capped", identityVerified: true, session: process.session,
      onTrack: observed?.onTrack, unfinishedAction: delegated.id.task, nativePrompt: false, failedGate: observed?.failedGate,
      drift: false, contradictory: false, stopReached: observed?.stopReached, progressReference: prior.progressSha256,
      acceptance: delegated.request.acceptance, qualifiedRoute: prior.roles.pair.implementer.route,
      nextQualifiedRoute: delegated.roles.pair.implementer.route, readOnly: false, quiescence,
      groupBudgetRemaining: delegated.grant.limits.groupMs / 60000 - observed?.groupMinutesUsed,
      authorityBudgetRemaining: delegated.grant.limits.totalMs / 60000 - observed?.minutesUsed },
  });
  need(decision.action === "continue-worker", decision.reason);
}
