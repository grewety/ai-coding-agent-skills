// Local operator observations. Authentication stays with the hosting orchestrator.
import { appendRecovery, inspectRecovery } from "./operator-recovery.mjs";
import { randomUUID } from "node:crypto";
import { closeSync, constants, fsyncSync, linkSync, lstatSync, openSync, readdirSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readBounded, scopedPath, separate, sha256, stableJson } from "./evidence-retention.mjs";
import { git } from "./git-environment.mjs";
import { ancestor, changedFiles, commit, planning, goalContractContentDigest, goalSnapshot, integratedPolicyContext, policyContext } from "./change-guard.mjs";
import { safePlanningPath } from "./planning-inventory.mjs";
import { reviewAuthority, reviewBudget, usdMicros } from "./low-touch-policy.mjs";
import { privatePath } from "./agent-configuration.mjs";

import { need, observed, same, text } from "./delivery-evaluation.mjs";
export { need, observed, same, text };
const id = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value);
const instant = (value) => {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  need(Number.isFinite(time) && new Date(time).toISOString() === value, "Expected canonical UTC observation time");
  return time;
};
const bytes = (value) => `${stableJson(value)}\n`;
const hour = 60 * 60 * 1000;
const maxEntries = 500;
const utf8 = new TextDecoder("utf-8", { fatal: true });
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

// Derive a new plan binding only from the original verified authority and two
// independently inspected Git revisions. Review and gate evidence is untouched.
export function rebindContentAuthority({ repo, target, identity, policyRevision, approval, grant }) {
  need(identity?.change && identity.plan && identity.planDigest && identity.workspace &&
    approval?.schemaVersion === 1 && approval.verified === true && approval.approved === true &&
    approval.kind === "exact-goal-approval" && approval.mode === "goal-first" && text(approval.reference) &&
    digest(approval.contentDigest) && approval.change === identity.change && approval.workspace === identity.workspace,
  "Missing content-bound Goal-First approval");
  const previous = policyContext({ repo, change: identity.change, plan: approval.plan, target });
  const current = policyContext({ repo, change: identity.change, plan: identity.plan, target });
  need(previous.ok && current.ok && previous.parent === approval.policyRevision && current.parent === policyRevision &&
    previous.goalFirstOptIn && current.goalFirstOptIn, "Rebase policy provenance is unverified");
  ancestor(repo, previous.parent, current.parent);
  const oldGoal = goalSnapshot(repo, approval.plan, identity.change, previous.parent);
  const newGoal = goalSnapshot(repo, identity.plan, identity.change, current.parent);
  const oldContent = goalContractContentDigest(repo, approval.plan, identity.change, previous.parent, target);
  const newContent = goalContractContentDigest(repo, identity.plan, identity.change, current.parent, target);
  need(oldGoal.digest === approval.planDigest && newGoal.digest === identity.planDigest &&
    oldContent === approval.contentDigest && newContent === oldContent, "Goal Contract content or policy changed across rebase");
  need(previous.changedPaths.length > 0 && previous.changedPaths.every((file) => Object.hasOwn(previous.inputs, file)) &&
    current.changedPaths.length > 0 && current.changedPaths.every((file) => Object.hasOwn(current.inputs, file)),
  "Rebased plan contains changes outside the planning inventory");
  if (grant) need(grant.schemaVersion === 1 && grant.verified === true && grant.kind === "local-execution-grant" &&
    grant.localOnly === true && text(grant.reference) && grant.reference !== approval.reference &&
    grant.approvalReference === approval.reference && ["change", "workspace", "mode", "plan", "planDigest", "policyRevision", "contentDigest"]
      .every((field) => grant[field] === approval[field]), "Execution grant does not bind the original approval");
  const binding = { ...identity, mode: "goal-first", policyRevision, contentDigest: newContent };
  const rebase = { plan: approval.plan, planDigest: approval.planDigest, policyRevision: approval.policyRevision };
  return { approval: { ...approval, ...binding, rebase }, grant: grant ? { ...grant, ...binding, rebase } : null };
}

export function sealedObservation({ file, sha256: expected }) {
  const raw = readBounded(file, 1024 * 1024);
  need(sha256(raw) === expected, "Retained observation file identity mismatch");
  return JSON.parse(utf8.decode(raw));
}

export function privateRecords(directory, roots) {
  const dir = scopedPath(directory);
  const info = lstatSync(dir);
  need(info.isDirectory() && privatePath(dir, info) &&
    roots.every((root) => separate(root, dir)), "Operator records must be owner-private and outside the source and change checkouts");
  return dir;
}

function createRecord(dir, name, content) {
  const canonicalDir = realpathSync(dir);
  const pending = path.join(canonicalDir, `.pending-${randomUUID()}`);
  const fd = openSync(pending, constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0) | constants.O_WRONLY, 0o600);
  try {
    try { writeFileSync(fd, content); fsyncSync(fd); } finally { closeSync(fd); }
    linkSync(pending, path.join(canonicalDir, path.basename(name)));
    if (process.platform !== "win32") {
      const parent = openSync(canonicalDir, constants.O_RDONLY | (constants.O_DIRECTORY || 0));
      try { fsyncSync(parent); } finally { closeSync(parent); }
    }
  } finally { unlinkSync(pending); }
}

export function directChange(repo, before, after, paths) {
  commit(repo, before);
  commit(repo, after);
  return git(repo, "rev-list", "--parents", "-n", "1", after).trim() === after + " " + before &&
    same(changedFiles(repo, before, after), paths);
}

// The signed receipt pins the protected finish result and both of its
// retained inputs. Recheck immutable Git facts before journaling the edge.
function verifyIntegration(request, edge, { repo, custom, observation, finishCheckpoint, finishRemote }) {
  const finish = sealedObservation(observation);
  const checkpoint = sealedObservation(finishCheckpoint);
  const remote = sealedObservation(finishRemote);
  const { identity } = finish;
  const { candidate, published, mergeCommit, integrated, finishReference } = edge;
  const change = request.held.change;
  need(edge.evidence === observation.sha256 && edge.checkpoint === finishCheckpoint.sha256 &&
    edge.remote === finishRemote.sha256 && finish.checkpointSha256 === edge.checkpoint &&
    finish.readback === finishRemote.file && finish.action === "prepare-closure" && finish.head === integrated &&
    identity.repo === repo && identity.change === change && identity.policyRevision === request.trust.policy.parent &&
    identity.candidate === published && checkpoint.verified === true && checkpoint.schemaVersion === 1 &&
    checkpoint.kind === "protected-finish-checkpoint" && same(identity, checkpoint.identity) &&
    finish.grantReference === finishReference && [remote, remote.implementation, remote.integrated].every(item =>
      item.verified === true && same(identity, item.identity) && item.grantReference === finishReference) &&
    remote.implementation.state === "MERGED" && remote.implementation.head === published &&
    remote.implementation.mergeCommit === mergeCommit && digest(remote.integrated.gate?.sha256) &&
    remote.integrated.mergeCommit === mergeCommit && remote.integrated.head === integrated,
  "Integration differs from retained protected finish evidence");
  for (const sha of [identity.plan, candidate, published, mergeCommit, integrated]) commit(repo, sha);
  ancestor(repo, identity.plan, candidate);
  ancestor(repo, published, mergeCommit);
  ancestor(repo, mergeCommit, integrated);
  const plan = planning(repo, identity.plan, change, custom);
  const reviewed = planning(repo, candidate, change, custom);
  const accepted = planning(repo, published, change, custom);
  need(same(plan.inputs, edge.inputs) && reviewed.digest === plan.digest && accepted.complete &&
    (candidate === published || directChange(repo, candidate, published, [`openspec/changes/${change}/tasks.md`])) &&
    [published, mergeCommit, integrated].every(sha => planning(repo, sha, change, custom).digest === plan.digest),
  "Integrated planning inputs differ from the approved correction");
  const covered = new Set(changedFiles(repo, identity.plan, published));
  for (const sha of [mergeCommit, integrated]) {
    need(!changedFiles(repo, published, sha).some(file => covered.has(file)),
      "Integration changed reviewed files");
  }
}

export function applyRecovery(request, envelope, verifySpend, context = {}) {
  const { repo, custom } = context;
  const edge = envelope.grant;
  if (edge?.kind === "advance") {
    const { change } = request.held;
    const plan = planning(repo, edge.candidate, change, custom);
    need(same(plan.inputs, edge.inputs), "Phase successor differs from committed planning inputs");
    if (edge.phase === "planning") {
      const goal = goalSnapshot(repo, edge.candidate, change, request.trust.policy.parent, plan);
      need(edge.sourceLimit <= goal.contract.budgets.corrections, "Source ceiling exceeds frozen Goal Contract");
    }
  }
  if (edge?.kind === "integration") verifyIntegration(request, edge, context);
  if (edge?.kind === "source") {
    need(repo, "Missing source correction repository");
    need(directChange(repo, edge.before, edge.candidate, edge.paths) && edge.paths.every(safePlanningPath) &&
      same(planning(repo, edge.before, request.held.change, custom).inputs, edge.inputs) &&
      same(planning(repo, edge.candidate, request.held.change, custom).inputs, edge.inputs),
    "Source correction differs from committed lineage, paths or planning inputs");
  }
  return appendRecovery(request, envelope, createRecord, verifySpend);
}

export function sealBrief({ records, repo, workspace, change, policyRevision, proposal, brief }) {
  const dir = privateRecords(records, [repo, workspace]);
  const list = (items, predicate) => Array.isArray(items) && items.length > 0 && items.every(predicate) &&
    new Set(items).size === items.length;
  const versioned = brief && Object.hasOwn(brief, "reviewBudget");
  const amount = versioned ? "reviewBudget" : "maxTotalUsd";
  need(observed(proposal) && text(proposal.goal) && text(change) && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(policyRevision) &&
    brief && Object.keys(brief).sort().join(",") === ["invariants", "maxMinutes", amount, "nonGoals", "scope"].sort().join(",") &&
    list(brief.scope, safePlanningPath) && brief.scope.every((file) => !file.startsWith("openspec/changes/") && !["openspec", "openspec/changes"].includes(file)) &&
    list(brief.invariants, text) && list(brief.nonGoals, text) && Number.isFinite(brief.maxMinutes) && brief.maxMinutes > 0 &&
    (versioned || Number.isFinite(brief.maxTotalUsd) && brief.maxTotalUsd > 0 && /^\d+(?:\.\d{1,6})?$/.test(String(brief.maxTotalUsd))),
  "Invalid brief or proposal authority");
  const { lowTouch } = integratedPolicyContext(repo, policyRevision, policyRevision);
  need(versioned === Boolean(lowTouch?.budget), "Brief accounting differs from integrated review policy");
  if (versioned) reviewAuthority(lowTouch, { phase: "execution", budget: reviewBudget(brief.reviewBudget) });
  else if (lowTouch) need(usdMicros(brief.maxTotalUsd) <= usdMicros(lowTouch.maxTotalUsd),
    "Brief USD budget exceeds the integrated ceiling");
  const record = { schemaVersion: 1, kind: "proposal-brief", change, policyRevision, workspace,
    proposalReference: proposal.reference, goal: proposal.goal.trim(), ...brief };
  const content = bytes(record);
  const file = path.join(dir, `brief-${sha256(stableJson([change, policyRevision]))}.json`);
  try {
    createRecord(dir, path.basename(file), content);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    need(readBounded(file, 1024 * 1024).toString("utf8") === content, "A different proposal brief was already sealed");
  }
  return { file, sha256: sha256(content) };
}

// One immutable reservation per finish grant; failed or interrupted work is
// deliberately not released and cannot create a second automatic cycle.
export function claimPrRemediation({ records, identity, grant, finding, spend, remoteSha256, decision, hostConfigurationSha256,
  finishCheckpoint, finishRemote }) {
  const dir = privateRecords(records, [identity.repo, identity.workspace]);
  need(decision?.action === "reserve-remediation" && decision.grantReference === grant.reference &&
    decision.head === identity.candidate && decision.upperUsdMicros === spend.upperUsdMicros &&
    decision.upperTokens === spend.upperTokens && digest(hostConfigurationSha256),
  "Missing exact remediation admission");
  const record = { schemaVersion: 1, kind: "pr-remediation-reservation", identity, grantReference: grant.reference,
    records: dir, finding, spend, remoteSha256, decision, hostConfigurationSha256, finishCheckpoint, finishRemote,
    reservedAt: new Date().toISOString() };
  const content = bytes(record);
  const file = path.join(dir, `pr-remediation-${sha256(stableJson(grant.reference))}.json`);
  try {
    createRecord(dir, path.basename(file), content);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("The finish grant already consumed its remediation cycle");
    throw error;
  }
  return { file, sha256: sha256(content) };
}

export function completePrRemediation({ reservationRef, reservation, head, proof }) {
  const dir = privateRecords(reservation.records, [reservation.identity?.repo, reservation.identity?.workspace].filter(Boolean));
  need(digest(reservationRef?.sha256) && reservation?.kind === "pr-remediation-reservation" &&
    reservationRef.file === path.join(dir, `pr-remediation-${sha256(stableJson(reservation.grantReference))}.json`) &&
    /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(head) && proof?.head === head,
  "Invalid remediation completion");
  const file = reservationRef.file.replace(/\.json$/, "-completed.json");
  const record = { schemaVersion: 1, kind: "pr-remediation-completed", reservationSha256: reservationRef.sha256, head, proof };
  try {
    createRecord(dir, path.basename(file), bytes(record));
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("The remediation cycle already has a completion");
    throw error;
  }
  return { file, sha256: sha256(bytes(record)) };
}

function journal(control, identity) {
  need(id(control.thread) && id(control.operator), "Missing verified operator and conversation identity");
  const dir = privateRecords(control.records, [identity.repo, identity.workspace]);
  const pattern = /^decision-[0-9]{6}\.json$/;
  const files = readdirSync(dir).filter((file) => file.startsWith("decision-")).sort();
  need(files.length <= maxEntries && files.every((file) => pattern.test(file)), "Operator journal is ambiguous or exceeds its finite bound");
  const filename = (number) => path.join(dir, `decision-${String(number).padStart(6, "0")}.json`);
  let previous = null;
  let current = null;
  let reply = null;
  const cards = new Set();
  const turns = new Set();
  const revisions = new Set();
  const byChange = new Map();
  for (const [index, file] of files.entries()) {
    const location = filename(index + 1);
    need(path.join(dir, file) === location, "Operator journal has a missing record");
    const raw = readBounded(location, 1024 * 1024);
    const entry = JSON.parse(utf8.decode(raw));
    need(raw.toString("utf8") === bytes(entry) && entry.schemaVersion === 1 && entry.previous === previous &&
      entry.thread === control.thread && entry.operator === control.operator, "Operator journal chain or conversation mismatch");
    previous = sha256(raw);
    const record = { ...entry, file: location, sha256: previous };
    if (entry.kind === "approval-card") {
      need(!cards.has(entry.card) && !turns.has(entry.turn), "Repeated card or display context");
      const expected = renderCard(entry, entry.identity, entry.summary, true);
      need(observed(entry.display) && id(entry.turn) && entry.display.kind === "display" &&
        entry.display.thread === entry.thread && entry.display.operator === entry.operator &&
        entry.display.card === entry.card && entry.display.id === entry.turn && entry.display.at === entry.displayedAt &&
        entry.display.displaySha256 === expected.displaySha256 && entry.markdown === expected.markdown &&
        same(entry.restrictions, expected.summary.restrictions) && same(entry.local, expected.summary.local),
      "Incomplete or inconsistent approval-card display record");
      cards.add(entry.card);
      turns.add(entry.turn);
      const revision = stableJson([entry.identity.repo, entry.identity.change, entry.identity.plan]);
      need(!revisions.has(revision), "Repeated frozen revision");
      revisions.add(revision);
      current = record;
      byChange.set(stableJson([entry.identity.repo, entry.identity.change]), record);
      reply = null;
    } else {
      need(entry.kind === "operator-reply" && current && !reply && entry.card === current.card &&
        entry.cardSha256 === current.sha256 && !turns.has(entry.turn), "Ambiguous or replayed operator reply");
      turns.add(entry.turn);
      reply = record;
    }
  }
  return { dir, previous, current, reply, cards, turns, revisions, byChange, next: files.length < maxEntries ? filename(files.length + 1) : null };
}

function append(log, control, fields) {
  need(log.next, "Operator journal has reached its finite bound");
  const entry = { schemaVersion: 1, previous: log.previous, thread: control.thread, operator: control.operator, ...fields };
  const content = bytes(entry);
  need(Buffer.byteLength(content) <= 1024 * 1024, "Operator record exceeds the size limit");
  const pending = path.join(log.dir, `.pending-${randomUUID()}`);
  const fd = openSync(pending, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, content);
      fsyncSync(fd);
    } finally { closeSync(fd); }
    // A competing append can win the sequence number, but cannot replace it.
    linkSync(pending, log.next);
    if (process.platform !== "win32") {
      const parent = openSync(log.dir, "r");
      try { fsyncSync(parent); } finally { closeSync(parent); }
    }
  } finally { unlinkSync(pending); }
  return { file: log.next, sha256: sha256(content), entry };
}

function turn(control, log) {
  const evidence = control.turn;
  need(observed(evidence) && id(evidence.id) && !log.turns.has(evidence.id) &&
    evidence.thread === control.thread && evidence.operator === control.operator, "Unverified, crossed or replayed conversation turn");
  return evidence;
}

function restrictions(value) {
  need(value?.inspect === false && typeof value.noCommits === "boolean" &&
    (value.group === null || text(value.group)) && typeof value.keepWorktree === "boolean",
  "Missing retained card restrictions");
  return { inspect: false, noCommits: value.noCommits, group: value.group, keepWorktree: value.keepWorktree };
}

export function narrowRestrictions(held, requested = {}) {
  need(!held.group || !requested.group || held.group === requested.group, "Requested group conflicts with retained restriction");
  return { ...held, ...requested, group: held.group ?? requested.group ?? null,
    noCommits: held.noCommits || requested.noCommits === true, keepWorktree: held.keepWorktree || requested.keepWorktree === true };
}

function executionTerms(value, identity, held, retained) {
  const { budgets, stop, commits, eligibleGroups, roles } = value ?? {};
  const budget = value?.budget;
  need(Number.isFinite(budgets?.minutes) && budgets.minutes > 0 &&
    Number.isSafeInteger(budgets.corrections) && budgets.corrections >= 0 && text(stop) && typeof commits === "boolean" &&
    (identity.mode === "goal-first" || Array.isArray(eligibleGroups) && eligibleGroups.length > 0 &&
      eligibleGroups.every(text) && new Set(eligibleGroups).size === eligibleGroups.length &&
      (!held.group || eligibleGroups.includes(held.group)) && budget?.unit === "minutes" &&
      Number.isSafeInteger(budget.limit) && budget.limit > 0 && budget.limit <= budgets.minutes),
  "Unverified bounded local execution terms");
  const qualified = (role) => observed(role) && text(role.route) && /^[a-f0-9]{64}$/.test(role.bindingSha256);
  need(qualified(roles?.implementer) && qualified(roles?.reviewer) && roles.reviewer.readOnly === true &&
    roles.implementer.bindingSha256 !== roles.reviewer.bindingSha256, "Missing qualified independent role pair");
  let accounting;
  if (Object.hasOwn(value, "reviewBudget")) {
    const review = reviewBudget(value.reviewBudget);
    need(!Object.hasOwn(value, "maxTotalUsd"), "Local review budget differs from integrated policy");
    if (retained) accounting = { reviewBudget: review };
    else {
      const policy = policyContext({ repo: identity.repo, change: identity.change, plan: identity.plan, target: identity.policyRevision });
      need(policy.parent === identity.policyRevision && policy.lowTouch?.budget, "Local review budget differs from integrated policy");
      accounting = { reviewBudget: reviewAuthority(policy.lowTouch, { phase: "execution", budget: review }).budget };
    }
  }
  return { budgets, stop, commits: commits && !held.noCommits, eligibleGroups, budget, roles, ...accounting };
}

function fresh(card, time, live = false) {
  need(instant(time) >= instant(card.displayedAt) && instant(time) <= instant(card.expiresAt), "Approval card is stale or has a crossed observation time");
  if (live) {
    const now = Date.now();
    need(instant(time) <= now && now <= instant(card.expiresAt), "Approval card or conversation turn falls outside the current display window");
  }
}

function authority(card, turnId, action) {
  const { repo, repository, branch, inputs, ...binding } = card.identity;
  const reference = `operator:${card.sha256}:${turnId}`;
  const approval = { ...binding, schemaVersion: 1, approved: true, verified: true, reference: `${reference}:approval`,
    kind: binding.mode === "goal-first" ? "exact-goal-approval" : "exact-plan-approval" };
  const grant = action === "approve and run" ? { ...binding, ...card.local, schemaVersion: 1, verified: true,
    kind: "local-execution-grant", localOnly: true, reference: `${reference}:grant`, approvalReference: approval.reference } : null;
  return { approval, grant };
}

export function recoveryRevision(control, identity, head, request) {
  const { current, reply } = journal(control, identity);
  const state = inspectRecovery(request);
  const repair = state.amendment;
  // Replay already verifies each before/after edge. Bind the entire suffix
  // since the conditional predecessor, including the preserved implementation.
  const start = state.amendments.findIndex(entry =>
    entry.priorPlan === identity.planDigest && same(entry.before, identity.inputs));
  need(!request.offline && !state.pending && repair && identity.conditions?.open?.length &&
    same(current.identity, identity) && head === identity.plan && identity.change === request.held.change &&
    identity.policyRevision === request.trust.policy.parent && identity.planDigest === repair.priorPlan &&
    start >= 0 && state.amendments.slice(start).every(entry =>
      entry.priorPlan === identity.planDigest && entry.implementation === repair.implementation) &&
    same(repair.inputs, state.inputs) && reply && reply.sha256 === control.replySha256,
  "Missing exact conditional predecessor or validated amendment");
  if (reply.feedback) return { ...readPlanningFeedback(control, identity, head), inputs: identity.inputs };
  readShortAuthority(control, identity, head, "history", false);
  return { plan: head, inputs: identity.inputs, restrictions: current.restrictions,
    feedback: repair.amendment, reference: reply.file };
}

export function recordCard(control, identity, summary, head, predecessor, recovery) {
  const log = journal(control, identity);
  const display = turn(control, log);
  const { displayedAt, expiresAt } = control;
  const card = cardDisplay(control, identity, summary);
  need(head === identity.plan && id(control.card) && !log.cards.has(control.card) && display.kind === "display" &&
    display.card === control.card && display.displaySha256 === card.displaySha256 &&
    display.at === displayedAt && !log.revisions.has(stableJson([identity.repo, identity.change, identity.plan])),
  "Approval card was not displayed for the exact frozen plan");
  fresh(control, displayedAt, true);
  const held = card.summary.restrictions;
  const previous = log.byChange.get(stableJson([identity.repo, identity.change]));
  if (previous) {
    let eligible = log.reply?.feedback;
    if (previous.identity.conditions) {
      need(recovery && log.reply, "Conditional predecessor requires retained recovery and reply");
      recoveryRevision({ ...control, replySha256: log.reply.sha256 }, previous.identity, predecessor, recovery);
      const state = inspectRecovery(recovery);
      eligible = state.closure && !state.obligations.length && same(identity.inputs, state.inputs) &&
        identity.workspace === previous.identity.workspace && identity.policyRevision === previous.identity.policyRevision &&
        !identity.conditions && identity.planDigest !== previous.identity.planDigest;
    }
    need(previous.identity.plan === predecessor && previous === log.current &&
      eligible && instant(displayedAt) > instant(log.reply.evidence.at), "Successor card lacks current retained feedback and refreeze provenance");
    need(same(narrowRestrictions(previous.restrictions, held), held), "Successor card drops retained restrictions");
  }
  return append(log, control, { kind: "approval-card", card: control.card, identity, summary: card.summary, restrictions: held,
    local: card.summary.local, displayedAt, expiresAt, turn: display.id, display, markdown: card.markdown });
}

export function cardDisplay(control, identity, summary) {
  return renderCard(control, identity, summary, false);
}

function renderCard(control, identity, summary, retained) {
  const { card, displayedAt, expiresAt, thread, operator } = control;
  const life = instant(expiresAt) - instant(displayedAt);
  need(id(card) && id(thread) && id(operator) && life > 0 && life <= 24 * hour,
    "Approval card requires a unique context and a finite display lifetime of at most 24 hours");
  need(text(summary?.outcome) && Array.isArray(summary.gates) && summary.gates.length && Array.isArray(summary.exclusions),
    "Incomplete displayed planning scope");
  const held = restrictions(summary.restrictions);
  need(identity.mode !== "goal-first" || held.group === null, "A fixed group restriction requires Task-Guided delivery");
  const local = summary.local == null ? null : executionTerms(summary.local, identity, held, retained);
  const lines = [
    `### Approval card ${card}`,
    `${identity.repository} · ${identity.change} · ${identity.mode}`,
    `Policy ${identity.policyRevision} · ${identity.branch} · ${identity.workspace}`,
    `Frozen SHA ${identity.plan} · digest ${identity.planDigest}`,
    ...(identity.contentDigest ? [`Rebase content digest ${identity.contentDigest}`] : []),
    ...(identity.conditions ? [`Conditional local work only. Open findings ${identity.conditions.open.join(", ")}`,
      `Disposition digest ${identity.conditions.digest}. Publication blocked.`] : []),
    `Outcome ${summary.outcome}`,
    `Gates ${stableJson(summary.gates)} · exclusions ${stableJson(summary.exclusions)}`,
    `Restrictions ${stableJson(held)}`,
    ...(local ? [`Local terms ${stableJson(local)}`] : []),
    `Expires ${expiresAt}`,
    "- `approve` records exact approval.",
    ...(local ? ["- `approve and run` also records the separate bounded local grant."] : []),
    "- `changes: <feedback>` returns to planning.",
  ];
  const display = { card, identity, summary: { ...summary, restrictions: held, local }, displayedAt, expiresAt, thread, operator,
    markdown: lines.join("\n") };
  return { ...display, displaySha256: sha256(stableJson(display)) };
}

export function recordReply(control, identity, head) {
  const log = journal(control, identity);
  const { current: card, reply } = log;
  const evidence = turn(control, log);
  need(card && !reply && card.sha256 === control.cardSha256 && evidence.kind === "reply" &&
    evidence.inReplyTo === card.turn && evidence.immediate === true && same(card.identity, identity) &&
    head === identity.plan, "Reply is not bound to the unique current displayed card, exact HEAD and planning bytes");
  fresh(card, evidence.at, true);
  const replyText = typeof evidence.text === "string" ? evidence.text.trim() : "";
  if (replyText.startsWith("changes:")) {
    const feedback = replyText.slice("changes:".length).trim();
    need(text(feedback) && evidence.scope === "routine-in-scope", "Planning feedback requires an operator scope decision");
    return append(log, control, { kind: "operator-reply", card: card.card, cardSha256: card.sha256,
      turn: evidence.id, evidence, feedback, approval: null, grant: null });
  }
  need(["approve", "approve and run"].includes(replyText) && (replyText === "approve" || card.local),
    "Expected approval or a combined reply with separately displayed bounded execution terms");
  return append(log, control, { kind: "operator-reply", card: card.card, cardSha256: card.sha256,
    turn: evidence.id, evidence, ...authority(card, evidence.id, replyText) });
}

export function readShortAuthority(control, identity, head, phase, live, verifyRebase) {
  const { current: card, reply } = journal(control, identity);
  const exact = card && same(card.identity, identity);
  need(card && reply && reply.sha256 === control.replySha256 && (exact || typeof verifyRebase === "function" &&
    ["repo", "repository", "change", "mode", "workspace", "branch"].every((key) => card.identity[key] === identity[key])) &&
    observed(reply.evidence) && reply.evidence.thread === control.thread && reply.evidence.operator === control.operator &&
    reply.evidence.id === reply.turn && reply.evidence.inReplyTo === card.turn && reply.evidence.immediate === true,
  "Short decision is superseded, missing or bound to another context");
  fresh(card, reply.evidence.at);
  const action = reply.evidence.text.trim();
  need(["approve", "approve and run"].includes(action) && (action === "approve" || card.local),
    "Reply does not carry exact approval");
  const expected = authority(card, reply.turn, action);
  need(same(reply.approval, expected.approval) && same(reply.grant, expected.grant), "Partial or inconsistent short approval transaction");
  const rebound = exact ? expected : verifyRebase(expected);
  if (phase === "dispatch" && (!control.resumeCheckpoint || live)) {
    if (!control.resumeCheckpoint) need(head === identity.plan, "Initial short-approved dispatch requires the exact frozen HEAD");
    fresh(card, control.at, live);
    need(instant(control.at) >= instant(reply.evidence.at), "Dispatch observation precedes the approval reply");
  }
  return { ...rebound, restrictions: card.restrictions, roles: card.local?.roles, replyFile: reply.file,
    ...(exact ? {} : { rebased: true, sourceApproval: expected.approval, sourceIdentity: card.identity }) };
}

export function readSeparateGrant(entry, authority, identity) {
  const raw = sealedObservation(entry);
  const { approval, restrictions: held } = authority;
  const keys = ["change", "mode", "policyRevision", "workspace", "plan", "planDigest"];
  need(observed(raw) && raw.kind === "local-execution-grant" && raw.localOnly === true &&
    raw.approvalReference === approval.reference && raw.reference !== approval.reference &&
    (!identity.conditions || same(raw.conditions, identity.conditions)) &&
    !raw.reference.startsWith("operator:") && keys.every((key) => raw[key] === identity[key]),
  "Separate execution grant does not bind the retained exact approval");
  const terms = executionTerms(raw, identity, held);
  if (authority.roles) need(same(terms.roles, authority.roles), "Separate grant changes the retained qualified role pair");
  return { ...raw, ...terms };
}

export function currentCard(control, identity, head) {
  const { current: card, reply } = journal(control, identity);
  if (!card || reply || head !== identity.plan || !same(card.identity, identity) ||
      !control.at || instant(control.at) < instant(card.displayedAt) || instant(control.at) > instant(card.expiresAt)) return null;
  return { live: true, combined: Boolean(card.local), file: card.file, sha256: card.sha256 };
}

export function readPlanningFeedback(control, identity, head) {
  const { current: card, reply } = journal(control, identity);
  need(card && reply && reply.sha256 === control.replySha256 && head === card.identity.plan &&
    same(card.identity, identity) && observed(reply.evidence) && reply.evidence.inReplyTo === card.turn &&
    reply.evidence.immediate === true && reply.evidence.scope === "routine-in-scope" &&
    reply.evidence.text.trim().startsWith("changes:") &&
    reply.feedback === reply.evidence.text.trim().slice("changes:".length).trim() &&
    text(reply.feedback) && reply.approval === null && reply.grant === null,
  "Planning revision lacks exact retained in-scope feedback");
  fresh(card, reply.evidence.at);
  return { feedback: reply.feedback, reference: reply.file, restrictions: card.restrictions, plan: card.identity.plan };
}

export function verifyShortRoles(expected, entries) {
  return Object.fromEntries(["implementer", "reviewer"].map((role) => {
    const entry = entries?.[role];
    const bound = expected?.[role];
    need(entry && entry.sha256 === bound?.bindingSha256, `Missing or mismatched qualified ${role} binding`);
    const record = sealedObservation(entry);
    need(observed(record) && record.reference === bound.reference && record.role === role &&
      record.route === bound.route && (role !== "reviewer" || record.readOnly === true),
    `Qualified ${role} no longer matches the retained role and route`);
    need(record.bindingSha256 === undefined || record.runtimeBindingSha256 === undefined ||
      record.bindingSha256 === record.runtimeBindingSha256, `Conflicting qualified ${role} runtime pins`);
    return [role, { ...record, runtimeBindingSha256: record.bindingSha256 ?? record.runtimeBindingSha256 }];
  }));
}
