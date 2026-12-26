// This contract is also shipped with the independently installable reviewer.
import { createHash } from "node:crypto";
import path from "node:path";

const pinHash = (value) => createHash("sha256").update(JSON.stringify(value) + "\n").digest("hex");
export const reviewLedgerIdentity = (directory, { dev, ino, birthtimeNs }) =>
  pinHash([directory, String(dev), String(ino), String(birthtimeNs)]);
export const reviewLedgerAnchor = (root, change) => path.join(root, ".change-" + pinHash(change) + ".json");
export const briefLedgerBinding = (reference) =>
  /^brief:[a-f0-9]{64}:[a-f0-9]{64}:grant:ledger:([a-f0-9]{64}):tokens:(0|[1-9][0-9]{0,15}):([1-9][0-9]{0,15}):([1-9][0-9]{0,15})$/.exec(reference);
const uuid = (value) => typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
export const reviewPhases = Object.freeze(["planning", "execution", "finish"]);
export const reviewDefaults = Object.freeze({ maxReviews: 10, maxAutoRecoveries: 3, maxTotalUsd: 25 });
const need = (ok, reason) => { if (!ok) throw new Error(reason); };
const object = (value) => value && Object.getPrototypeOf(value) === Object.prototype;
const keys = (value, allowed) => object(value) && Object.keys(value).every((key) => allowed.includes(key));
const label = (value) => typeof value === "string" && /^[\x21-\x7e][\x20-\x7e]{0,255}$/.test(value);
export const sha256Value = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

// USD is expressed and compared in integer millionths.
export function usdMicros(value) {
  need(typeof value === "number" && value > 0 && /^\d+(?:\.\d{1,6})?$/.test(String(value)), "Invalid USD bound");
  const [whole, fraction = ""] = String(value).split(".");
  const amount = Number(whole) * 1_000_000 + Number(fraction.padEnd(6, "0"));
  need(Number.isSafeInteger(amount), "Invalid USD bound");
  return amount;
}

const count = (value) => Number.isSafeInteger(value) && value > 0;
const tokenFields = ["maxRunTokens", "maxChangeTokens", "maxInvocationTokens"];

export function reviewBudget(value) {
  need(keys(value, ["schemaVersion", "mode", "maxRounds", "maxPackets", ...tokenFields]) &&
    value.schemaVersion === 2 && ["tokens", "unlimited"].includes(value.mode), "Invalid review budget");
  const { maxRounds = 2, maxPackets, mode } = value;
  need(count(maxRounds) && (maxPackets === undefined || count(maxPackets)), "Invalid review convergence guard");
  if (mode === "tokens") {
    need(tokenFields.every((name) => count(value[name])) &&
      value.maxInvocationTokens <= value.maxRunTokens && value.maxRunTokens <= value.maxChangeTokens,
    "Invalid review token bounds");
  } else need(tokenFields.every((name) => !Object.hasOwn(value, name)), "Unlimited review budget cannot specify token ceilings");
  return { ...value, maxRounds };
}

function boundedBudget(policy, held) {
  const requested = held === undefined ? policy : reviewBudget(held);
  need(requested && (!policy || requested.mode === policy.mode &&
    requested.maxRounds <= policy.maxRounds &&
    (policy.maxPackets === undefined || requested.maxPackets <= policy.maxPackets) &&
    (policy.mode !== "tokens" || requested.maxInvocationTokens === policy.maxInvocationTokens &&
      requested.maxRunTokens <= policy.maxRunTokens && requested.maxChangeTokens <= policy.maxChangeTokens)),
  "Review budget exceeds integrated ceilings or changes mode or alters the established invocation bound");
  return requested;
}

export function reviewPacketCount({ invocations, tokenInvocations }) {
  if (tokenInvocations === undefined) return invocations;
  const { packets, fallback, secondOpinion } = tokenInvocations ?? {};
  need(keys(tokenInvocations, ["packets", "fallback", "secondOpinion"]) &&
    (secondOpinion === undefined || secondOpinion === true && !fallback) && typeof fallback === "boolean" &&
    Array.isArray(packets) && packets.every((packet) => count(packet) && packet <= 32) &&
    new Set(packets).size === packets.length && packets.length * (fallback || secondOpinion ? 2 : 1) === invocations,
  "Invalid retained review packet inventory");
  return packets.length;
}

export function reviewPacketLimit(policy) {
  return policy?.budget?.maxPackets ?? policy?.maxPackets;
}

export function reviewTokenReservation(budget, invocations, packets = invocations) {
  need(budget.maxPackets === undefined || packets <= budget.maxPackets,
    "Review packet count exceeds the versioned packet bound");
  return reviewRunTokenReservation(budget, invocations, packets);
}

export function reviewRunTokenReservation(budget, invocations, packets) {
  need(count(invocations) && count(packets) && packets <= 32 &&
    (invocations === packets || invocations === packets * 2), "Invalid review run packet count");
  if (budget.mode === "unlimited") return undefined;
  const tokens = invocations * budget.maxInvocationTokens;
  need(count(tokens) && tokens <= budget.maxRunTokens, "Review run token cap exceeded");
  return tokens;
}

export function chargedTokens(record, packets, launches) {
  need(Array.isArray(packets) && record.invocations <= 65 && packets.length <= record.invocations, "Malformed review token telemetry");
  need(record.tokenInvocations && Array.isArray(launches) &&
    launches.length <= record.tokenInvocations.packets.length, "Malformed token launch inventory");
  const inventory = new Map(), sessions = new Set(), nativeSessions = new Set();
  for (const launch of launches) {
    need(keys(launch, ["packet", "session", "fallback", "secondOpinion"]), "Invalid token launch");
    need(record.tokenInvocations.packets.includes(launch.packet) && !inventory.has(launch.packet) &&
      uuid(launch.session) && !sessions.has(launch.session), "Token launch is outside the reserved invocation inventory");
    sessions.add(launch.session);
    if (launch.secondOpinion !== undefined) {
      need(record.tokenInvocations.secondOpinion === true && uuid(launch.secondOpinion) &&
        !sessions.has(launch.secondOpinion), "Invalid second opinion token launch");
      sessions.add(launch.secondOpinion);
    }
    if (launch.fallback !== undefined) {
      need(record.tokenInvocations.fallback && uuid(launch.fallback) && !sessions.has(launch.fallback), "Invalid fallback token launch");
      sessions.add(launch.fallback);
    }
    inventory.set(launch.packet, launch);
  }
  const reportedSessions = new Set();
  const bound = record.budget.maxInvocationTokens;
  let measured = 0;
  let reported = 0;
  for (const packet of packets) {
    if (keys(packet, ["state"]) && packet.state === "absent") continue;
    const counts = ["input", "output", "reasoning"];
    need(keys(packet, ["state", "format", "sha256", "packet", "session", "attempt", "nativeSession", ...counts]), "Invalid review token telemetry");
    const launch = inventory.get(packet.packet);
    need(packet.state === "present" && ["codex-json", "claude-read"].includes(packet.format) &&
      ["primary", "fallback", "secondOpinion"].includes(packet.attempt) && uuid(packet.session) &&
      packet.session === launch?.[packet.attempt === "primary" ? "session" : packet.attempt] &&
      !reportedSessions.has(packet.session) && label(packet.nativeSession) && !nativeSessions.has(packet.nativeSession) &&
      (packet.format !== "claude-read" || packet.nativeSession === packet.session) &&
      sha256Value(packet.sha256) && counts.every((name) => Number.isSafeInteger(packet[name]) && packet[name] >= 0),
    "Malformed review token telemetry");
    const total = packet.input + packet.output + packet.reasoning;
    need(Number.isSafeInteger(total) && total <= bound, "Reported review tokens exceed the reserved invocation bound");
    reportedSessions.add(packet.session);
    nativeSessions.add(packet.nativeSession);
    measured += total;
    reported++;
  }
  // With missing usage the remaining original reservation still counts, even
  // if the scheduler stopped before all reserved packets could be launched.
  const charge = measured + (record.invocations - reported) * bound;
  need(Number.isSafeInteger(charge) && charge <= record.upperTokens, "Invalid settled token charge");
  return charge;
}

export function zeroTrigger(entry) {
  return keys(entry, ["id", "repository", "event", "target", "configurationSha256", "exposure", "kind", "costUsd"]) &&
    ["id", "repository", "target", "exposure"].every((field) => label(entry[field])) &&
    ["push", "pull_request", "merge"].includes(entry.event) && sha256Value(entry.configurationSha256) &&
    entry.costUsd === 0 && entry.kind === "repository-check";
}

function policyJson(source) {
  need(Buffer.byteLength(source) <= 65536, "Integrated low-touch policy exceeds its size bound");
  const value = JSON.parse(source);
  const nesting = [];
  let previous;
  for (const [token] of source.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]:]/g)) {
    if (token === "{") nesting.push(new Set());
    if (token === "[") nesting.push(null);
    if (token === "}" || token === "]") nesting.pop();
    if (token === ":") {
      const name = JSON.parse(previous);
      const keys = nesting.at(-1);
      need(keys && !keys.has(name), "Duplicate integrated low-touch policy key");
      keys.add(name);
    }
    previous = token;
  }
  return value;
}

export function directReviewAdopted(source) {
  const markers = source.split(/\r?\n/).slice(0, 12).filter((line) => line.startsWith("<!-- openspec-reviewer:"));
  need(markers.length === 0 || markers.length === 1 && markers[0] === "<!-- openspec-reviewer: direct-cli-v1 -->",
    "Ambiguous or unsupported reviewer transport marker");
  return markers.length === 1;
}

export const reviewProofLevels = Object.freeze(["receipt-only", "whole-file-read"]);

export function readReviewProofLevel(source, adopted) {
  const markers = [];
  const transports = [];
  let fence;
  let comment = false;
  for (const line of source.split(/\r?\n/)) {
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length &&
          !delimiter[2].trim()) fence = undefined;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (delimiter) { fence = delimiter[1]; continue; }
    if (/^\s*<!--\s*openspec-review-proof\b/.test(line)) markers.push(line);
    else if (/^\s*<!--\s*openspec-reviewer\b/.test(line)) transports.push(line);
    else if (line.includes("<!--") && !line.includes("-->")) comment = true;
  }
  if (!markers.length) return undefined;
  const level = /^<!-- openspec-review-proof: ([a-z-]+) -->$/.exec(markers[0])?.[1];
  need(adopted && transports.length === 1 && transports[0] === "<!-- openspec-reviewer: direct-cli-v1 -->" &&
    markers.length === 1 && reviewProofLevels.includes(level),
    "Ambiguous or unsupported integrated review proof marker");
  return level;
}

export function reviewProofMatches(policy, { transport, coverage, proofLevel, proofComplete } = {}) {
  if (!policy.directReviewer) return proofLevel === undefined;
  return transport === "direct-cli" && proofLevel === policy.proofLevel && (!proofLevel || proofComplete === true) &&
    coverage === (policy.proofLevel === "receipt-only" ? "receipt-only" : "whole-file");
}

export function readLowTouchPolicy(source) {
  const markers = [];
  let fence;
  let comment = false;
  for (const line of source.split(/\r?\n/)) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (mark) { fence = mark[1]; continue; }
    if (line.startsWith("<!-- openspec-low-touch:")) markers.push(line);
    else if (line.includes("<!--") && !line.includes("-->")) comment = true;
  }
  if (!markers.length) return null;
  const match = /^<!-- openspec-low-touch: (\{.*\}) -->$/.exec(markers[0]);
  need(markers.length === 1 && match, "Ambiguous or invalid low-touch policy marker");
  const value = policyJson(match[1]);
  need(keys(value, ["mode", "phases", "maxReviews", "maxAutoRecoveries", "maxTotalUsd", "maxPackets", "publicZeroCost", "standingTriggers", "budget"]), "Invalid low-touch policy");
  const defaults = Object.hasOwn(value, "maxPackets") ? { ...reviewDefaults, maxReviews: 12, maxTotalUsd: 30 } : reviewDefaults;
  const { mode = "auto-approved", phases = reviewPhases, maxReviews = defaults.maxReviews,
    maxAutoRecoveries = defaults.maxAutoRecoveries, maxTotalUsd = defaults.maxTotalUsd, maxPackets, publicZeroCost, standingTriggers = [] } = value;
  need(["auto-approved", "explicit"].includes(mode) && Array.isArray(phases) && phases.length > 0 &&
    phases.every((phase) => reviewPhases.includes(phase)) && new Set(phases).size === phases.length &&
    Number.isSafeInteger(maxReviews) && maxReviews > 0 && Number.isSafeInteger(maxAutoRecoveries) && maxAutoRecoveries > 0,
  "Invalid integrated review mode, phases or count ceiling");
  const budget = Object.hasOwn(value, "budget") ? reviewBudget(value.budget) : undefined;
  if (budget) need(!Object.hasOwn(value, "maxTotalUsd") && !Object.hasOwn(value, "maxPackets"),
    "Versioned review budgets cannot mix legacy ceilings");
  else usdMicros(maxTotalUsd);
  need(maxPackets === undefined || Number.isSafeInteger(maxPackets) && maxPackets > 0 && maxPackets <= 10,
    "Invalid integrated packet ceiling");
  need(publicZeroCost === undefined || typeof publicZeroCost === "boolean", "Invalid public trigger policy");
  need(Array.isArray(standingTriggers) && standingTriggers.length <= 64 && standingTriggers.every(zeroTrigger) &&
    new Set(standingTriggers.map(({ id, repository, event, target }) => JSON.stringify([id, repository, event, target]))).size === standingTriggers.length,
  "Invalid or duplicate standing trigger");
  return { mode, phases, maxReviews, maxAutoRecoveries, ...(budget ? { budget } : { maxTotalUsd }), standingTriggers,
    ...(maxPackets === undefined ? {} : { maxPackets }), ...(publicZeroCost === undefined ? {} : { publicZeroCost }) };
}

export function reviewAuthority(policy, { mode, phase, caps = {}, budget }) {
  need(mode === undefined || mode === "explicit", "Only an explicit per-run override is supported");
  need(!policy || policy.phases.includes(phase), "Review phase is outside the integrated phase allowlist");
  if (policy?.budget || !policy && budget !== undefined) {
    need(keys(caps, ["maxReviews", "maxAutoRecoveries"]), "Invalid versioned review count caps");
    const effective = boundedBudget(policy?.budget, budget);
    const { maxReviews = policy?.maxReviews ?? reviewDefaults.maxReviews,
      maxAutoRecoveries = policy?.maxAutoRecoveries ?? reviewDefaults.maxAutoRecoveries } = caps;
    need(count(maxReviews) && maxReviews <= (policy?.maxReviews ?? reviewDefaults.maxReviews) &&
      count(maxAutoRecoveries) && maxAutoRecoveries <= (policy?.maxAutoRecoveries ?? reviewDefaults.maxAutoRecoveries),
    "Versioned review count caps exceed the integrated ceilings");
    return { mode: !policy || policy.mode === "explicit" || mode === "explicit" ? "explicit" : "auto-approved",
      budget: effective, maxReviews, maxAutoRecoveries };
  }
  need(budget === undefined, "Versioned budget cannot replace pinned USD authority");
  if (!policy || policy.mode === "explicit" || mode === "explicit") {
    need(caps && typeof caps === "object" && (caps.maxPackets === undefined ||
      Number.isSafeInteger(caps.maxPackets) && caps.maxPackets > 0 &&
      (policy?.maxPackets === undefined || caps.maxPackets <= policy.maxPackets)), "Explicit packet ceiling invalid");
    const maxPackets = caps.maxPackets ?? policy?.maxPackets;
    return { mode: "explicit", ...(maxPackets === undefined ? {} : { maxPackets }) };
  }
  need(keys(caps, ["maxReviews", "maxAutoRecoveries", "maxTotalUsd", ...(policy.maxPackets === undefined ? [] : ["maxPackets"])]), "Automatic review caps are unverified");
  const defaults = policy.maxPackets === undefined ? reviewDefaults : { ...reviewDefaults, maxReviews: 12, maxTotalUsd: 30 };
  const { maxReviews = Math.min(defaults.maxReviews, policy.maxReviews),
    maxAutoRecoveries = policy.maxAutoRecoveries ?? reviewDefaults.maxAutoRecoveries,
    maxTotalUsd = Math.min(defaults.maxTotalUsd, policy.maxTotalUsd), maxPackets = policy.maxPackets } = caps;
  const limitMicros = usdMicros(maxTotalUsd);
  need(Number.isSafeInteger(maxReviews) && maxReviews > 0 && maxReviews <= policy.maxReviews &&
    Number.isSafeInteger(maxAutoRecoveries) && maxAutoRecoveries > 0 &&
    maxAutoRecoveries <= (policy.maxAutoRecoveries ?? reviewDefaults.maxAutoRecoveries) &&
    limitMicros <= usdMicros(policy.maxTotalUsd) && (maxPackets === undefined ||
      Number.isSafeInteger(maxPackets) && maxPackets > 0 && maxPackets <= policy.maxPackets), "Automatic review caps exceed the integrated ceilings");
  return { mode: "auto-approved", maxReviews, maxAutoRecoveries, maxTotalUsd, limitMicros,
    ...(maxPackets === undefined ? {} : { maxPackets }) };
}
