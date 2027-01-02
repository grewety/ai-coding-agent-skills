import { reviewLedgerIdentity } from "./low-touch-policy.mjs";
import { inspectPinnedFile, privatePath, recordsPath } from "./agent-configuration.mjs";
import { createHash, createPublicKey, verify } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync, readdirSync, rmdirSync } from "node:fs";
import path from "node:path";

function requireEvidence(ok, message) {
  if (!ok) throw new Error(message);
}

const count = n => Number.isSafeInteger(n) && n >= 0;
const text = s => typeof s === "string" && s.trim().length > 0;
const phases = ["planning", "implementation", "review", "finish"];
const cycles = ["corrections", "rounds", "reviews", "cumulative"];
const resources = ["minutes", "packets", "invocationTokens", "runTokens", "changeTokens", "usdMicros"];
const balances = [...cycles, ...resources];
const ledgerFields = ["reviews", "rounds", "packets", "runTokens", "changeTokens", "usdMicros"];

function accountingFields(record, allowed, valid = count) {
  requireEvidence(record && Object.getPrototypeOf(record) === Object.prototype &&
    Reflect.ownKeys(record).every(key => allowed.includes(key) &&
      valid(Object.getOwnPropertyDescriptor(record, key).value)), "Invalid recovery accounting field");
}

function difference(total, original) {
  requireEvidence(count(total) && count(original) && total >= original, "Invalid recovery balance delta");
  return total - original;
}

const sum = (a, b) => {
  requireEvidence(count(a) && count(b) && count(a + b), "Unknown or overflowing recovery balance");
  return a + b;
};

export function recoveryCard(held, additions = {}, now = Date.now(), unknown = []) {
  const { phase, change, stop, limits, usage, blockers, projection, deadline } = held;
  requireEvidence(phases.includes(phase) && text(change) && text(stop) && count(deadline) && count(now) &&
    Array.isArray(blockers) && blockers.every(text), "Incomplete recovery diagnosis");
  for (const record of [limits, usage, held.held, projection]) accountingFields(record, balances);
  accountingFields(additions, cycles);
  for (const [key, value] of Object.entries(additions)) {
    requireEvidence(cycles.includes(key) && count(limits[key]) && count(value) && value > 0, "Invalid phase increment");
  }
  const counters = new Map();
  const binding = [], stillBinding = [], other = [...blockers];
  if (now >= deadline || projection.minutes > (deadline - now) / 60000) other.push("deadline");
  for (const key of balances) {
    if (key === "cumulative" && limits[key] === undefined) continue;
    if (unknown.includes(key)) {
      counters.set(key, null);
      other.push(key + " opening balance unknown");
      continue;
    }
    const limit = limits[key], used = usage[key], reserved = Object.hasOwn(held.held, key) ? held.held[key] : 0;
    const consumed = sum(used, reserved);
    const additional = additions[key] ?? 0;
    const proposed = sum(limit, additional);
    const required = cycles.includes(key) ? 1 : projection[key];
    const projected = sum(consumed, required);
    counters.set(key, { limit, used, held: reserved, remaining: Math.max(0, limit - consumed),
      required, additional, proposed });
    if (projected > limit) binding.push(key);
    if (projected > proposed) {
      stillBinding.push(key);
      if (!cycles.includes(key)) other.push(key);
    }
  }
  if (held.pending) other.push("assessment settlement pending");
  const next = other.length ? "resolve blockers" : stillBinding.length ? "request missing allowances" :
    "verify assessment and operator decision";
  const report = [change + " / " + phase + " / " + stop, "Deadline " + deadline,
    ...[...counters].map(([key, c]) => c === null ? key + " opening balance unknown" :
      `${key} used ${c.used}, held ${c.held}, remaining ${c.remaining}, need ${c.required}, ${c.limit} + ${c.additional} = ${c.proposed}`),
    "Binding " + binding.join(", "), "Other blockers " + other.join(", "), next].join("\n");
  return { schemaVersion: 1, authorized: false, change, phase, stop, deadline, counters: Object.fromEntries(counters), binding,
    stillBinding, blockers: other, next, report };
}


const canonical = value => JSON.stringify(value, (_, item) =>
  item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item) + "\n";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
export const recoveryDigest = value => hash(canonical(value));
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const revision = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const same = (left, right) => canonical(left) === canonical(right);
const unique = items => Array.isArray(items) && items.every(text) && new Set(items).size === items.length;

function checkPath(file, directory = false) {
  const stat = lstatSync(file);
  requireEvidence(realpathSync.native(file) === file && privatePath(file, stat) &&
    (directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1 && stat.size <= 64 * 1024),
  "Unverified private recovery custody");
  return stat;
}

function readRecord(file, pin) {
  checkPath(file);
  const expected = pin === undefined ? inspectPinnedFile({ path: file }, { discover: true }) :
    { path: file, sha256: pin };
  const bytes = inspectPinnedFile(expected, { read: true });
  const record = JSON.parse(bytes.toString("utf8"));
  requireEvidence(bytes.equals(Buffer.from(canonical(record))) && (pin === undefined || hash(bytes) === pin),
    "Noncanonical or stale recovery evidence");
  return record;
}

function pinned(ref) {
  requireEvidence(digest(ref?.sha256), "Missing independent recovery pin");
  return readRecord(ref.file, ref.sha256);
}

function authenticate(envelope, key, time) {
  const { grant, signature } = envelope;
  requireEvidence(text(signature) && verify(null, Buffer.from(canonical(grant)), key, Buffer.from(signature, "base64")),
    "Invalid operator signature");
  requireEvidence(count(grant.issued) && count(grant.expires) && grant.issued <= time && time < grant.expires,
    "Expired or stale operator evidence");
  return grant;
}

function revocations(envelope, key, time, previous) {
  const snapshot = authenticate(envelope, key, time);
  requireEvidence(snapshot.kind === "revocations" && unique(snapshot.revoked) && count(snapshot.sequence) &&
    (!previous || snapshot.sequence > previous.sequence || same(snapshot, previous)) &&
    (!previous || previous.revoked.every(id => snapshot.revoked.includes(id))), "Revocation rollback");
  return snapshot;
}

function bindImplementer(state, { implementerFamily, implementerSession }) {
  requireEvidence(text(implementerFamily) && text(implementerSession), "Missing implementer identity");
  state.implementerFamilies.add(implementerFamily);
  state.implementerSessions.add(implementerSession);
  return { family: implementerFamily, session: implementerSession };
}

function bindImplementers(state, record) {
  if (!("implementers" in record)) return [bindImplementer(state, record)];
  requireEvidence(!("implementerFamily" in record || "implementerSession" in record) &&
    Array.isArray(record.implementers) && record.implementers.length, "Invalid implementer list");
  return Array.from(record.implementers, writer =>
    bindImplementer(state, { implementerFamily: writer?.family, implementerSession: writer?.session }));
}

function initial(held, policy) {
  recoveryCard(held, {}, 0);
  requireEvidence(held.phase === "planning" || held.phase !== "finish" && held.mode === "goal-first",
    "Source recovery requires verified Goal-First mode");
  requireEvidence(revision(policy.revision) && revision(policy.parent) && revision(policy.integration) &&
    text(policy.sourceChange) && policy.sourceChange !== held.change && policy.ancestryVerified === true &&
    digest(policy.independentAcceptance) && digest(policy.originalReplay) && digest(policy.mapping) &&
    Object.keys(held.inputs).length && Object.values(held.inputs).every(digest) &&
    (held.phase === "planning" || revision(held.candidate)) &&
    digest(held.history) && digest(held.rules) && text(held.authorFamily) && unique(held.priorSessions) &&
    digest(held.proof.receipt) && held.proof.complete === true &&
    ["receipt-only", "whole-file-read", "legacy"].includes(held.proof.selected) &&
    Array.isArray(held.findings) && unique(held.findings.map(item => item.id)),
  "Independent integration, original replay or held proof missing");
  const state = { phase: held.phase, transitions: [], sourceStart: held.usage.corrections,
    head: null, assessments: 0, assessorRoutes: [], reports: [], pending: null, assessment: null, ids: [], grants: [],
    usage: structuredClone(held.usage), held: structuredClone(held.held), obligations: [],
    deferred: [], amendments: [], closureReceipts: [], sources: [],
    ...(held.phase !== "planning" && { candidate: held.candidate }),
    implementerFamilies: new Set(), implementerSessions: new Set(),
    sessions: [...held.priorSessions], inputs: held.inputs, updated: 0 };
  if (held.phase !== "planning" || "implementers" in held || "implementerFamily" in held || "implementerSession" in held) {
    bindImplementers(state, held);
  }
  return state;
}

function planningHandoff(state) {
  const first = state.transitions[0]?.grant;
  return first?.kind === "advance" && first.phase === "planning" && first.nextPhase === "implementation";
}

function effective(held, state, time, snapshot) {
  const limits = new Map(Object.entries(held.limits));
  if (state.sourceLimit !== undefined) limits.set("corrections", state.sourceLimit);
  // Carry only the consumed part of an earlier shared extension.
  if (state.reviewFloor !== undefined) limits.set("reviews", Math.max(held.limits.reviews, state.reviewFloor));
  const active = state.grants.filter(g => (g.kind !== "cycles" || g.phase === state.phase) &&
    g.expires > time && time < held.deadline && !snapshot.revoked.includes(g.id) &&
    !snapshot.revoked.includes(g.assessor));
  for (const grant of active) {
    if (!grant.additions) continue;
    accountingFields(grant.additions, cycles);
    for (const name of cycles) {
      if (Object.hasOwn(grant.additions, name)) limits.set(name, sum(limits.get(name), grant.additions[name]));
    }
  }
  const liveHandoff = planningHandoff(state) && state.transitions
    .filter(({ grant }) => grant.kind === "advance")
    .every(({ grant }) => grant.expires > time && !snapshot.revoked.includes(grant.id));
  return { ...held, liveHandoff, phase: state.phase, candidate: state.candidate, reviewFloor: state.reviewFloor,
    inputs: state.inputs, limits: Object.fromEntries(limits), usage: state.usage, held: state.held, active };
}

function settle(state, held, entry) {
  requireEvidence(entry.verified === true && state.pending && entry.reservation === state.pending,
    "Missing exact assessment reservation");
  const { assessment, actual } = entry;
  accountingFields(actual, resources);
  if (state.assessor.kind === "assess-control") {
    requireEvidence(actual.packets === 0, "Control settlement requires zero execution packets");
  }
  requireEvidence(assessment && digest(assessment.evidence) && !state.reports.includes(assessment.evidence) &&
    actual.changeTokens >= actual.runTokens, "Missing or reused assessment evidence");
  const remaining = Object.fromEntries(resources.map(name => {
    const reserved = held.projection[name];
    requireEvidence(Object.hasOwn(actual, name) && actual[name] <= reserved, "Unverified assessment settlement");
    return [name, difference(state.held[name], reserved)];
  }));
  // Invocation capacity is reserved per call and released in full at settlement.
  const charges = Object.fromEntries(resources.filter(name => name !== "invocationTokens")
    .map(name => [name, sum(state.usage[name], actual[name])]));
  state.held = { ...state.held, ...remaining };
  state.usage = { ...state.usage, ...charges };
  state.reports.push(assessment.evidence);
  state.pending = null;
  state.assessment = recoveryDigest(assessment);
  state.report = assessment;
}

// Implementation and review share the execution ledger in recoverySpend.
const ledgerPhase = phase => ["implementation", "review"].includes(phase) ? "execution" : phase;

function changedRun(held, state) {
  return state.phase && ledgerPhase(state.phase) !== ledgerPhase(held.phase) ||
    state.candidate !== undefined && state.candidate !== held.candidate;
}

// Assessment charges are separate from the ordinary reservation ledger.
// Replace only its original component and preserve every additional charge.
export function reconcileRecoverySpend(held, state, spend) {
  requireEvidence(digest(spend.fingerprint), "Missing ledger fingerprint");
  accountingFields(spend, ["fingerprint", "usage"], value => value !== undefined);
  accountingFields(spend.usage, ledgerFields, value => value !== undefined);
  for (const record of [held.usage, held.held, state.usage, state.held]) accountingFields(record, balances);
  const usage = new Map(Object.entries(state.usage));
  const reserved = new Map(Object.entries(state.held));
  const newPhase = state.phase && ledgerPhase(state.phase) !== ledgerPhase(held.phase);
  const newRun = changedRun(held, state);
  for (const key of ledgerFields) {
    if (!Object.hasOwn(spend.usage, key)) continue;
    const actual = spend.usage[key];
    accountingFields(actual, ["settled", "held"]);
    const newRounds = key === "rounds" && newPhase;
    const originalUsage = newRounds ? 0 : held.usage[key];
    const originalHold = newRounds ? 0 : held.held[key] ?? 0;
    // Only the ordinary run baseline resets. The journal still includes
    // the held snapshot, which we subtract to isolate assessment charges.
    const original = key === "runTokens" && newRun ? 0 : sum(originalUsage, originalHold);
    const minimum = key === "reviews" ? Math.max(original, state.reviewFloor ?? 0) : original;
    requireEvidence(sum(actual.settled, actual.held) >= minimum || actual.settled >= originalUsage &&
      !["reviews", "rounds", "packets"].includes(key), "Review balances rolled back");
    usage.set(key, sum(actual.settled, difference(usage.get(key), originalUsage)));
    reserved.set(key, sum(actual.held, difference(reserved.get(key) ?? 0, originalHold)));
  }
  return { ...state, usage: Object.fromEntries(usage), held: Object.fromEntries(reserved) };
}

function advancePhase(state, balances, grant) {
  const { phase, nextPhase, candidate, inputs, correctionsUsed, cumulativeUsed, sourceLimit, spend } = grant;
  const initialBinding = phase === "implementation" && candidate !== state.candidate &&
    planningHandoff(state) && !state.sources.length && state.usage.corrections === state.sourceStart;
  const forward = phase === "planning" ? ["implementation", "review"] :
    phase === "implementation" ? ["review", "finish"] : phase === "review" ? ["finish"] : [];
  requireEvidence(state.head && forward.includes(nextPhase) && !grant.actions && !grant.additions && !grant.disposition &&
    grant.mode === "goal-first" && revision(candidate) && same(inputs, state.inputs) &&
    spend?.usage.reviews && spend.usage.rounds && count(correctionsUsed) &&
    (phase === "planning" ? !state.repair && !state.obligations.length && count(sourceLimit) && correctionsUsed <= sourceLimit :
      sourceLimit === undefined && (candidate === state.candidate || initialBinding) && correctionsUsed === state.usage.corrections) &&
    (nextPhase !== "finish" || !state.obligations.length && !state.repair),
  "Invalid recovery phase successor");
  // Only the planning handoff introduces source work outside the journal.
  const cumulative = balances.limits.cumulative;
  requireEvidence(cumulative === undefined ? cumulativeUsed === undefined :
    phase === "planning" ? cumulativeUsed === sum(state.usage.cumulative, correctionsUsed) && cumulativeUsed <= cumulative :
      cumulativeUsed === state.usage.cumulative, "Unverified or exhausted cumulative correction count");
  const consumed = sum(balances.usage.reviews, balances.held.reviews ?? 0);
  requireEvidence(consumed >= (state.reviewFloor ?? 0), "Shared review usage rolled back");
  state.transitions.push({ grant, usage: { ...balances.usage }, held: { ...balances.held } });
  state.reviewFloor = consumed;
  state.phase = nextPhase;
  state.assessment = null;
  if (phase === "planning" || initialBinding) {
    bindImplementers(state, grant);
    state.candidate = candidate;
    if (initialBinding) state.initialCandidateBound = true;
  }
  if (phase === "planning") {
    state.planningClosure = state.closure;
    state.sourceLimit = sourceLimit;
    state.sourceStart = correctionsUsed;
    if (cumulative !== undefined) state.usage.cumulative = cumulativeUsed;
    state.usage.corrections = correctionsUsed;
  }
  if (ledgerPhase(phase) !== ledgerPhase(nextPhase)) {
    state.usage.rounds = 0;
    state.held.rounds = 0;
    // Reviews outside the outgoing phase may already occupy successor
    // rounds. Only a fresh spend observation can resolve that split.
    const { reviews, rounds } = spend.usage;
    state.openingUnknown = sum(reviews.settled, reviews.held) > sum(rounds.settled, rounds.held);
  }
}

function transition(state, held, policy, key, event) {
  const { time, envelope } = event;
  requireEvidence(count(time) && time >= state.updated && event.previous === state.head,
    "Stale recovery history");
  const snapshot = revocations(event.revocations, key, time, state.snapshot);
  const current = effective(held, state, time, snapshot);
  requireEvidence(!(envelope.kind && envelope.grant), "Ambiguous recovery event");
  const kind = envelope.kind ?? envelope.grant?.kind;
  requireEvidence(!state.integration || kind === "advance" && envelope.grant.nextPhase === "finish" ||
    state.phase === "finish" && ["settle", "assess", "assess-control", "cycles"].includes(kind),
  "Recovery is sealed at integration");
  if (["repair", "close"].includes(envelope.kind)) {
    requireEvidence(envelope.previous === state.head && !state.pending &&
      (envelope.kind === "close" || time < held.deadline), "Stale remediation history");
    if (envelope.kind === "repair") repair(state, current, envelope);
    else closeFinding(state, current, envelope);
  } else if (envelope.kind === "settle") {
    requireEvidence(envelope.previous === state.head, "Settlement history differs");
    settle(state, held, envelope);
  } else {
    const grant = authenticate(envelope, key, time);
    requireEvidence(grant.schemaVersion === 1 && text(grant.id) && !state.ids.includes(grant.id) &&
      !snapshot.revoked.includes(grant.id) && grant.previous === state.head &&
      grant.phase === state.phase && grant.change === held.change && grant.policy === recoveryDigest(policy) &&
      grant.snapshot === recoveryDigest(held) && !state.pending &&
      (grant.kind === "integration" || time < held.deadline),
    "Revoked, competing, replayed or stale recovery authority");
    if (grant.spend) {
      state.spend = grant.spend;
      state.openingUnknown = false;
    }
    const balances = grant.spend ? reconcileRecoverySpend(held, current, grant.spend) : current;
    if (grant.kind !== "integration") {
      requireEvidence(!recoveryCard(balances, {}, time).blockers.length, "Unresolved non-cycle blockers");
    } else requireEvidence(!held.blockers.length, "Unresolved non-cycle blockers");
    if (grant.kind === "advance") {
      advancePhase(state, balances, grant);
    } else if (grant.kind === "integration") {
      requireEvidence(!grant.additions && !grant.actions && !grant.disposition &&
        revision(state.candidate) && grant.candidate === state.candidate && same(grant.inputs, state.inputs) &&
        !state.obligations.length && !state.repair && (!state.deferred.length ||
          state.closure?.candidate === state.candidate || !state.sources.length && same(state.planningClosure?.inputs, state.inputs)) &&
        [grant.published, grant.mergeCommit, grant.integrated].every(revision) &&
        [grant.evidence, grant.checkpoint, grant.remote].every(digest) && text(grant.finishReference),
      "Missing exact source closure or integrated finish evidence");
      state.integration = grant;
    } else if (grant.kind === "assess" || grant.kind === "assess-control") {
      if (grant.kind === "assess-control") {
        requireEvidence(!["actions", "additions", "disposition"].some(field => Object.hasOwn(grant, field)),
          "Unexpected authority on control assessment");
      }
      const route = grant.route;
      requireEvidence(route.qualified === true && route.readOnly === true && text(route.family) &&
        route.family !== held.authorFamily && !state.implementerFamilies.has(route.family) &&
        text(route.session) && !state.implementerSessions.has(route.session) && !state.sessions.includes(route.session) &&
        text(route.disclosure) && text(route.route) && digest(route.runtime) && !grant.additions && !grant.disposition,
      "Missing independent qualified route or disclosure");
      state.sessions.push(route.session);
      state.pending = grant.id;
      state.assessments++;
      state.assessorRoutes.push({ family: route.family, session: route.session });
      state.assessment = null;
      state.assessor = grant;
      const reservation = Object.fromEntries(resources.map(name =>
        [name, sum(state.held[name] ?? 0, held.projection[name])]));
      state.held = { ...state.held, ...reservation };
    } else if (grant.kind === "source") {
      requireEvidence(!grant.additions && !grant.disposition && !grant.actions &&
        ["implementation", "review"].includes(state.phase) && grant.before === state.candidate &&
        revision(grant.candidate) && grant.candidate !== grant.before && same(grant.inputs, state.inputs) &&
        unique(grant.paths) && grant.paths.length && grant.paths.every(file =>
          !Object.hasOwn(state.inputs, file) && !file.startsWith("openspec/changes/")) &&
        digest(grant.reference) && digest(grant.gateEvidence) &&
        !state.sources.some(edge => edge.before === grant.candidate || edge.reference === grant.reference ||
          edge.gateEvidence === grant.gateEvidence), "Invalid source correction lineage");
      const writer = bindImplementer(state, grant);
      chargeCorrection(state, current, grant.id, [writer]);
      state.candidate = grant.candidate;
      state.sources.push(grant);
    } else {
      authorize(state, current, grant, time, snapshot);
    }
    const newPhase = grant.kind === "advance" && ledgerPhase(grant.phase) !== ledgerPhase(state.phase);
    if (state.spend && (newPhase || grant.kind === "source")) {
      // Project the retained observation into the next run without changing
      // the signed predecessor. Source corrections keep the phase's rounds.
      const usage = { ...state.spend.usage };
      if (usage.runTokens) usage.runTokens = { settled: 0, held: 0 };
      if (newPhase) usage.rounds = { settled: 0, held: 0 };
      state.spend = { ...state.spend, usage };
    }
    state.ids.push(grant.id);
  }
  state.snapshot = snapshot;
  state.updated = time;
  state.head = recoveryDigest(event);
  if (envelope.kind === "repair") {
    state.repairHead = state.head;
    state.repairLimit = current.limits.corrections;
    state.repairCycles = state.usage.corrections;
    state.amendment = envelope;
    state.amendments.push(envelope);
  }
}

function inspectJournal(request, envelope, createRecord) {
  const { trust, held, previous } = request;
  const { ledger, policy } = trust;
  const keyFile = pinned(trust.key);
  const key = createPublicKey({ key: Buffer.from(keyFile.publicKey, "base64"), type: "spki", format: "der" });
  requireEvidence(key.asymmetricKeyType === "ed25519" && Object.keys(keyFile).length === 1 &&
    key.export({ type: "spki", format: "der" }).toString("base64") === keyFile.publicKey, "Expected operator Ed25519 key");
  const state = initial(held, policy);
  const identity = reviewLedgerIdentity(ledger, lstatSync(ledger, { bigint: true }));
  requireEvidence(held.custody === identity, "Recovery custody changed");
  const files = readdirSync(ledger).filter(name => name !== "lock").sort();
  const filename = index => String(index).padStart(10, "0") + ".json";
  for (const [index, name] of files.entries()) {
    requireEvidence(name === filename(index), "Unexpected recovery ledger entry");
    const event = readRecord(path.join(ledger, name));
    transition(state, held, policy, key, event);
  }
  requireEvidence(state.head === previous, "Recovery history differs from retained predecessor");
  const now = request.offline ? request.observedAt : Date.now();
  requireEvidence(count(now) && now >= state.updated, "Invalid recovery observation time");
  const source = pinned(trust.revocations);
  const snapshot = revocations(source, key, now, state.snapshot);
  if (envelope) {
    const event = { previous, time: now, envelope, revocations: source };
    transition(state, held, policy, key, event);
    requireEvidence(pinned(trust.key).publicKey === keyFile.publicKey && same(source, pinned(trust.revocations)),
      "Operator sources changed during claim");
    const bytes = canonical(event);
    requireEvidence(Buffer.byteLength(bytes) <= 64 * 1024, "Recovery event exceeds record limit");
    createRecord(ledger, filename(files.length), bytes);
  }
  requireEvidence(identity === reviewLedgerIdentity(ledger, lstatSync(ledger, { bigint: true })),
    "Recovery custody changed");
  const { limits, active, liveHandoff } = effective(held, state, now, snapshot);
  return { ...state, limits, active, liveHandoff, authorized: false,
    implementerFamilies: [...state.implementerFamilies], implementerSessions: [...state.implementerSessions],
    sessions: [...new Set([...state.sessions, ...state.implementerSessions])] };
}

function custody(request) {
  const { ledger } = request.trust;
  requireEvidence(path.basename(ledger) === request.held.change, "Wrong recovery ledger");
  recordsPath(ledger);
  checkPath(ledger, true);
  return path.join(ledger, "lock");
}

export function inspectRecovery(request) {
  const lock = custody(request);
  const check = () => requireEvidence(!readdirSync(path.dirname(lock)).includes("lock"), "Recovery ledger busy");
  check();
  const state = inspectJournal(request);
  check();
  requireEvidence(same(state, inspectJournal(request)), "Concurrent recovery transition");
  check();
  return state;
}

// Keep the anchor beside the normal change anchor, outside its strictly
// enumerated reservation directory. Both writers take the same change lock.
export const recoveryAnchor = (root, change) => path.join(root, ".recovery-" + recoveryDigest(change) + ".json");

function ledgerBinding(root, change, request) {
  const { policy } = request.trust;
  const directory = path.join(root, change);
  const identity = file => reviewLedgerIdentity(file, lstatSync(file, { bigint: true }));
  recordsPath(root);
  checkPath(root, true);
  checkPath(directory, true);
  requireEvidence(root === policy.ledgerRoot && change === request.held.change &&
    identity(root) === policy.ledgerIdentity && identity(directory) === policy.changeIdentity,
  "Different recovery review ledger");
  return { change, snapshot: recoveryDigest(request.held), policy: recoveryDigest(policy),
    custody: request.held.custody, key: request.trust.key.sha256 };
}

export function checkRecoveryLedger(root, change, request) {
  const anchor = recoveryAnchor(root, change);
  if (!lstatSync(anchor, { throwIfNoEntry: false }) && !request) return;
  requireEvidence(request && !request.offline && same(readRecord(anchor), ledgerBinding(root, change, request)),
    "Missing or competing recovery history");
  const state = inspectRecovery(request);
  requireEvidence(!state.pending && state.head, "Assessment pending or uncommitted");
}

export function appendRecovery(request, envelope, createRecord, verifySpend) {
  requireEvidence(!request.offline && envelope, "Offline replay grants no authority");
  const lock = custody(request);
  const { ledgerRoot: root } = request.trust.policy;
  const { change } = request.held;
  const claim = () => {
    mkdirSync(lock, { mode: 0o700 });
    try { return inspectJournal(request, envelope, createRecord); }
    finally { rmdirSync(lock); }
  };
  if (envelope.grant?.kind === "advance") requireEvidence(root && verifySpend, "Missing phase ledger verification");
  if (!root) return claim();
  const binding = ledgerBinding(root, change, request);
  const spendLock = path.join(root, change, "lock");
  mkdirSync(spendLock, { mode: 0o700 });
  try {
    if (verifySpend && envelope.grant) {
      requireEvidence(same(envelope.grant.spend, verifySpend()), "Stale signed review balances");
    }
    const anchor = recoveryAnchor(root, change);
    if (request.previous === null) {
      // Publish only after validating the signed initial claim. An interrupted
      // pair remains a hold, never an invitation to start another ledger.
      const write = createRecord;
      createRecord = (...args) => {
        write(root, path.basename(anchor), canonical(binding));
        write(...args);
      };
    } else requireEvidence(same(readRecord(anchor), binding), "Review recovery anchor differs");
    return claim();
  } finally { rmdirSync(spendLock); }
}

function authorize(state, current, grant, time, snapshot) {
  const { assessment, report, assessor } = state;
  requireEvidence(assessment && grant.assessment === assessment && assessor.expires > time &&
    !snapshot.revoked.includes(assessor.id) && report.sound === true && report.feasible === true &&
    report.agreement === true && report.coverage === true && digest(report.evidence) && text(report.rationale) &&
    unique(grant.actions) && grant.actions.length, "Missing current independent assessment");
  requireEvidence(!state.grants.some(item => item.kind === grant.kind &&
    item.assessor === assessor.id && (grant.kind === "cycles" ||
    item.disposition.finding.id === grant.disposition?.finding?.id)), "Require fresh assessment and decision");
  if (grant.kind === "cycles") {
    requireEvidence(!grant.disposition && Object.keys(grant.additions).length > 0 &&
      (current.phase !== "implementation" || !grant.additions.rounds && !grant.additions.reviews) &&
      (current.phase !== "finish" || grant.actions.every(action => action === "review")) &&
      grant.actions.every(action => ["correct", "review"].includes(action)) &&
      (!(grant.additions.corrections || grant.additions.cumulative) || grant.actions.includes("correct")) &&
      (!(grant.additions.rounds || grant.additions.reviews) || grant.actions.includes("review")),
    "Invalid cycle authority");
    recoveryCard(current, grant.additions, time);
  } else {
    requireEvidence(current.phase !== "finish" && grant.kind === "disposition" && !grant.additions &&
      grant.actions.every(action => ["freeze", "dispatch"].includes(action)), "Unknown recovery authority");
    const { finding, owner, remedy, gate, evidence } = grant.disposition;
    requireEvidence(!state.deferred.some(item => item.finding.id === finding.id) &&
      current.findings.some(item => same(item, finding)) && finding.severity === "Low" &&
      finding.scope === "in-scope" && finding.security === false && finding.ambiguous === false &&
      [finding.path, finding.impact, finding.evidence, owner, remedy, gate, evidence].every(text) &&
      count(finding.line) && finding.line > 0 && unique(report.safe) && report.safe.includes(finding.id) &&
      current.proof.verdict === "Verdict: Findings", "Unsafe or ungrounded Low disposition");
    const obligation = { ...grant.disposition, grant: grant.id };
    state.deferred.push(obligation);
    state.obligations.push(obligation);
  }
  state.grants.push({ ...grant, assessor: assessor.id,
    ...(grant.kind === "cycles" && { assessorFamily: assessor.route.family, assessorSession: assessor.route.session }) });
}

function repair(state, current, entry) {
  requireEvidence(current.phase === "planning" && !state.pending && entry.verified === true && text(entry.id) &&
    !state.ids.includes(entry.id) && same(entry.before, state.inputs) && !same(entry.inputs, entry.before) &&
    same(Object.keys(entry.inputs).sort(), Object.keys(entry.before).sort()) &&
    Object.values(entry.inputs).every(digest) && entry.strictExitCode === 0 && entry.metadataExitCode === 0 &&
    [entry.amendment, entry.priorPlan, entry.implementation].every(digest), "Unverified planning correction");
  const writers = bindImplementers(state, entry);
  chargeCorrection(state, current, entry.id, writers);
  state.ids.push(entry.id);
  state.inputs = entry.inputs;
}

// Active increments stack in journal order. Locate the grant covering the
// next unit of each counter without attributing earlier work to later grants.
function fundingGrant(grants, remaining, counter) {
  for (let i = grants.length - 1; i >= 0; i--) {
    remaining -= grants[i].additions[counter] ?? 0;
    if (remaining <= 0) return grants[i];
  }
}

function correctionRoom(state, current) {
  return state.usage.corrections < current.limits.corrections &&
    (current.limits.cumulative === undefined || state.usage.cumulative < current.limits.cumulative);
}

function ordinarySource(state, current) {
  return current.liveHandoff && ["implementation", "review"].includes(state.phase) &&
    correctionRoom(state, current);
}

function chargeCorrection(state, current, id, writers) {
  const grants = current.active.filter(grant => grant.kind === "cycles" && grant.actions.includes("correct"));
  requireEvidence(grants.length ? correctionRoom(state, current) : ordinarySource(state, current),
    "Unverified or exhausted successor correction");
  if (!grants.length) {
    requireEvidence(writers.every(writer => state.assessorRoutes.every(route =>
      writer.family !== route.family && writer.session !== route.session)), "Correction conflicts with a prior assessor");
  }
  const funding = new Set();
  for (const counter of ["corrections", "cumulative"]) {
    if (current.limits[counter] === undefined) continue;
    const grant = fundingGrant(grants, current.limits[counter] - state.usage[counter], counter);
    if (grant) funding.add(grant);
  }
  if (grants.length && !funding.size) funding.add(grants[0]);
  for (const grant of funding) {
    requireEvidence(writers.every(writer => writer.family !== grant.assessorFamily &&
      writer.session !== grant.assessorSession), "Correction conflicts with its assessor");
  }
  state.usage.corrections++;
  if (current.limits.cumulative !== undefined) state.usage.cumulative++;
  // Closure applies only to the reviewed revision, including partial closure.
  state.obligations = [...state.deferred];
  state.repair = state.obligations.length ? id : null;
  state.closure = null;
  state.assessment = null;
}

function closeFinding(state, current, entry) {
  const item = state.obligations.find(obligation => obligation.finding.id === entry.id);
  const prior = state.closureReceipts.find(review => review.receipt === entry.proof?.receipt);
  const independent = prior ? prior.session === entry.session && prior.candidate === state.candidate && same(prior.inputs, entry.inputs)
    : !state.sessions.includes(entry.session);
  requireEvidence(item && state.repair && same(entry.inputs, state.inputs) && entry.verified === true &&
    (!state.candidate || entry.candidate === state.candidate && entry.proof?.candidate === state.candidate &&
      entry.gateEvidence === state.sources.at(-1)?.gateEvidence) &&
    entry.independent === true && (!state.initialCandidateBound || text(entry.family)) &&
    !state.implementerFamilies.has(entry.family) &&
    text(entry.session) && !state.implementerSessions.has(entry.session) && independent &&
    entry.gate === item.gate && digest(entry.gateEvidence) && entry.proof.complete === true &&
    entry.proof.selected === current.proof.selected && digest(entry.proof.receipt) &&
    entry.proof.receipt !== current.proof.receipt &&
    entry.proof.verdict === "Verdict: No findings",
  "Missing independent exact closure proof");
  if (!prior) {
    state.sessions.push(entry.session);
    state.closureReceipts.push({ receipt: entry.proof.receipt, session: entry.session, inputs: entry.inputs,
      ...(state.candidate && { candidate: state.candidate }) });
  }
  state.obligations = state.obligations.filter(other => other !== item);
  if (!state.obligations.length) {
    state.closure = { ...entry.proof, inputs: entry.inputs };
    state.repair = null;
  }
}

// A passing check removes only the recovery hold. Existing approval, writer,
// disclosure, gate and finish checks remain mandatory at their own boundaries.
export function recoveryGate(request, action, inputs, binding = {}) {
  const state = inspectRecovery(request);
  const { held } = request;
  requireEvidence(!request.offline && !state.pending, "Historical or pending evidence cannot authorize work");
  requireEvidence(same(state.inputs, inputs), "Recovery inputs changed");
  const open = state.obligations.map(item => item.finding.id);
  if (action === "publish") requireEvidence(!open.length && !state.repair &&
    (!state.candidate || state.candidate === binding.candidate) &&
    (!state.deferred.length || same(state.closure?.inputs, inputs)), "Unresolved recovery publication hold");
  const conditions = recoveryDigest({ inputs, obligations: state.obligations, closure: state.closure ?? null,
    policy: request.trust.policy, history: held.history });
  if (action === "freeze" || action === "dispatch") {
    requireEvidence(!state.pending && !state.repair && !held.blockers.length &&
      (state.closure || held.findings.every(finding => open.includes(finding.id))) &&
      state.obligations.every(item => state.active.some(g => g.id === item.grant && g.actions.includes(action))),
    "Missing current finding disposition");
    if (action === "dispatch") requireEvidence(binding.approval === conditions && binding.grant === conditions,
      "Require exact conditional approval and bounded local grant");
  } else requireEvidence(action === "publish", "Unsupported recovery action");
  return { digest: conditions, open, clean: !open.length && Boolean(state.closure), authorized: false };
}

export function conditionalReview(request, review) {
  const conditions = recoveryGate(request, "freeze", review.inputs);
  const proof = review.reviewProof;
  const open = review.record.ledger.filter(item => item.scope === "in-scope" && item.status === "open");
  const expected = request.held.proof;
  requireEvidence(review.action === "freeze-ready" && review.policy === "charter-v1" &&
    text(review.reference) && conditions.open.length > 0 && open.length === conditions.open.length &&
    open.every(item => conditions.open.includes(item.id) && item.severity === "Low" &&
      request.held.findings.some(f => f.id === item.id && f.line === item.line &&
        f.path === item.path && f.impact === item.impact)) &&
    proof.zeroWaiver === false && proof.statusSha256 === expected.receipt &&
    (proof.proofLevel ?? "legacy") === expected.selected && same(proof.reviewedPlan.inputs, review.inputs),
  "Conditional proof differs from complete charter or selected receipt");
  return { ...review, action: "conditional-local", conditions };
}

function liveRecoveryCard(held, state) {
  // Reconciliation already replaces the ordinary run and retains assessment charges.
  if (state.spend) return recoveryCard({ ...held, ...reconcileRecoverySpend(held, state, state.spend) });
  const current = { ...held, ...state };
  if (changedRun(held, state)) {
    // Drop only the previous ordinary run. Journal assessment charges and
    // cumulative balances remain in force across phases and candidates.
    current.usage = { ...state.usage, runTokens: difference(state.usage.runTokens, held.usage.runTokens) };
    current.held = { ...state.held, runTokens: difference(state.held.runTokens ?? 0, held.held.runTokens ?? 0) };
  }
  return recoveryCard(current);
}

function allowance(request, change, phase, inputs, action, completed = false) {
  const state = inspectRecovery(request);
  requireEvidence(!request.offline && change === request.held.change && phase === state.phase,
    "Recovery phase or change mismatch");
  requireEvidence(!state.pending && same(inputs, state.inputs), "Missing current phase allowance");
  const funded = state.active.some(item => item.kind === "cycles" && item.actions.includes(action));
  const live = !state.integration && (funded || action === "correct" && ordinarySource(state, state)) &&
    !liveRecoveryCard(request.held, state).blockers.length;
  // Result verification needs no new capacity. Cap the correction path
  // at usage so even a failed result cannot dispatch without live authority.
  if (completed && phase !== "planning" && (phase === "finish" || !live || state.limits.corrections < state.usage.corrections)) {
    return { ...state, limits: { ...state.limits, corrections: state.usage.corrections } };
  }
  requireEvidence(live, "Missing current phase allowance");
  return state;
}

export function correctionAllowance(request, change, phase, inputs, base, used, head, history, completed = false) {
  if (!request) return base;
  const state = allowance(request, change, phase, inputs, "correct", completed);
  requireEvidence((state.sourceLimit ?? request.held.limits.corrections) === base && used >= state.sourceStart &&
    (phase === "planning" ? used >= state.usage.corrections && used < state.limits.corrections :
      used === state.usage.corrections && head === state.candidate && state.sources.every((edge, index) => {
        const entry = history?.[state.sourceStart + index];
        return entry?.rejectedSha === edge.before && entry.successorSha === edge.candidate &&
          entry.reference === edge.reference && entry.group === "goal";
      })), "Correction history or original ceiling differs");
  if (phase !== "planning" && state.limits.cumulative !== undefined) {
    const remaining = Math.max(0, state.limits.cumulative - state.usage.cumulative);
    return Math.min(state.limits.corrections, used + remaining);
  }
  return state.limits.corrections;
}

export function reviewRecovery(request, scope, effective, inputs, anchored = false, finishBase, finishReference) {
  if (!request) return effective;
  const phase = scope.phase === "planning" ? "planning" : scope.phase === "execution" ? "review" : scope.phase === "finish" ? "finish" : null;
  const held = request.held;
  const state = inspectRecovery(request);
  const samePhase = phase === state.phase;
  requireEvidence(!request.offline && !state.pending && scope.change === held.change &&
    same(inputs, state.inputs) && (samePhase || anchored), "Review phase, inputs or history differ");
  if (state.phase === "finish") requireEvidence(samePhase, "Finish recovery cannot reopen execution");
  if (state.integration) {
    requireEvidence(scope.phase === "finish" && finishBase === state.integration.integrated &&
      finishReference === state.integration.finishReference && revision(scope.target) && scope.target !== finishBase,
    "Closure review differs from authenticated integration");
    effective = { ...effective, integratedBase: finishBase };
  } else if (state.candidate) {
    requireEvidence(scope.phase === "execution" && scope.target === state.candidate ||
      scope.phase === "finish" && revision(scope.target) &&
        (scope.target === state.candidate || finishBase === state.candidate),
    "Review target differs from the current correction lineage");
  }
  const assessmentCharges = Object.fromEntries(resources.map(key => [key, state.usage[key] - held.usage[key]]));
  if (!effective.budget && effective.mode === "explicit") {
    // The exact single-run grant remains mandatory. No automatic count
    // ceiling exists for this mode, even when a review increment is active.
    return { ...effective, assessmentCharges, maxPackets: Math.min(effective.maxPackets ?? Infinity, held.limits.packets),
      limitMicros: held.limits.usdMicros };
  }
  if (!effective.budget && effective.mode === "auto-approved") {
    effective = { ...effective, limitMicros: Math.min(effective.limitMicros, held.limits.usdMicros),
      maxPackets: Math.min(effective.maxPackets ?? Infinity, held.limits.packets) };
  }
  if (!samePhase || !state.active.some(grant => grant.kind === "cycles" && grant.actions.includes("review"))) {
    return { ...effective, assessmentCharges };
  }
  const card = liveRecoveryCard(held, state);
  // Legacy USD parents have a review count but no versioned round ceiling.
  requireEvidence(!card.blockers.length && !card.stillBinding.includes("reviews") &&
    effective.maxReviews === held.limits.reviews && (!effective.budget ||
      !card.stillBinding.includes("rounds") && effective.budget.maxRounds === held.limits.rounds),
  "Exhausted or competing review ceilings");
  if (!effective.budget) return { ...effective, maxReviews: state.limits.reviews, assessmentCharges };
  return { ...effective, maxReviews: state.limits.reviews, assessmentCharges,
    budget: { ...effective.budget, maxRounds: state.limits.rounds } };
}

// A packet carries only the binding. Admission and freeze must independently
// reconstruct it from private custody. No trust files enter a reviewer export.
function repairBinding(request, state, record, inputs) {
  requireEvidence(!request.offline && !state.pending && record.change === request.held.change &&
    record.budget === request.held.limits.corrections && same(state.inputs, inputs) && state.repairHead &&
    state.repairCycles === record.cumulativeCycles + (same(record.entries.at(-1)?.inputs, inputs) ? 0 : 1) &&
    state.repairCycles <= state.repairLimit, "Charter correction lineage differs");
  return { head: state.repairHead, inputs: recoveryDigest(inputs), limit: state.repairLimit };
}

export function charterBinding(request, record, inputs) {
  const state = allowance(request, record.change, "planning", inputs, "correct");
  requireEvidence(state.usage.corrections <= state.limits.corrections, "Charter correction allowance exhausted");
  return repairBinding(request, state, record, inputs);
}

export function checkCharterBinding(request, record, inputs, retained = false) {
  if (record?.recoveryBinding !== undefined) {
    const expected = request && (retained ? repairBinding(request, inspectRecovery(request), record, inputs) :
      charterBinding(request, record, inputs));
    requireEvidence(expected && same(record.recoveryBinding, expected), "Unverified charter increment");
  }
}

export function sharedCorrectionLimit(request, change, route, inputs, used, candidate) {
  const ordinary = 8;
  if (!request) return ordinary;
  // The charter counts planning repairs. Orchestration supplies the shared
  // count even when the requested correction itself is a planning repair.
  const charter = route === "charter";
  const phase = charter ? "planning" : route;
  const state = allowance(request, change, phase, inputs, "correct");
  const card = liveRecoveryCard(request.held, state);
  const cumulative = request.held.limits.cumulative;
  const phaseCount = charter || cumulative === undefined;
  requireEvidence((phase === "planning" || state.candidate === candidate) &&
    state.usage.corrections < state.limits.corrections &&
    (phase !== "planning" || !card.stillBinding.some(key => ["reviews", "rounds"].includes(key))) &&
    (cumulative === undefined || cumulative === ordinary && state.usage.cumulative < state.limits.cumulative) &&
    count(used) && used === (phaseCount ? state.usage.corrections : state.usage.cumulative),
  "Cumulative correction authority differs");
  return charter && cumulative !== undefined ? state.limits.corrections : state.limits.cumulative ?? ordinary;
}
