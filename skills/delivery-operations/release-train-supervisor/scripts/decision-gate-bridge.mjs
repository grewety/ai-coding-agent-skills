import { setTimeout as wait } from "node:timers/promises";
import { boundedTurn, hostBytes, readHostExternalPush, parseExternalPushConfig } from "./agent-adapters.mjs";
import { decisionDirectory, validatedGrant, grantDigest } from "./wave-train-lifecycle.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { herdrAttention } from "./herdr-core-launch.mjs";
import { orcaAttention } from "./orca-driver-adapter.mjs";
import { createHash, randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  assertContainedPath, parseRecordJson, readBytes, privateRecordsRoot, publishBytes, readPrivateJson, withPrivateRecordUpdate,
} from "./record-io.mjs";

const millisecondsPerHour = 3_600_000;

function decimalMilliseconds(value) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const digits = fraction.replace(/0+$/, "");
  // A finite decimal number of hours with whole-millisecond precision has at
  // most seven significant fractional places (for example 0.0000025 = 9 ms).
  if (digits.length > 7) return null;
  const fractionMs = Number(digits) * millisecondsPerHour / 10 ** digits.length;
  const durationMs = Number(whole) * millisecondsPerHour + fractionMs;
  return Number.isInteger(fractionMs) && Number.isSafeInteger(durationMs) && durationMs > 0 ? durationMs : null;
}

export function wallDeadline(grant) {
  const durationMs = decimalMilliseconds(String(grant.max_wall_hours));
  if (durationMs !== null) return grant.issued_at_ms + durationMs;
  // Legacy grants may express a whole-millisecond duration as a numeric
  // fraction of an hour whose decimal representation has more than seven places.
  if (grant.pause_file !== "wave-train.pause") return grant.issued_at_ms + grant.max_wall_hours * millisecondsPerHour;
  return NaN;
}

export function parseSupervisorRequest(args) {
  if (args[0] === "wave-train") return parseWaveTrainRequest(args);
  const [command, project] = args;
  if (!["next", "revisit"].includes(command)) {
    throw new Error("Expected the explicit wave-train subcommand, next [<project>] or revisit [<project>]");
  }
  if (args.length === 1) return { command, project: null, readOnly: true };
  if (args.length !== 2 || typeof project !== "string" || !waveProjectKey.test(project) || /--|-$/.test(project)) {
    throw new Error("Usage: " + command + " [<project>] (one lowercase project slug, no overrides)");
  }
  return { command, project, readOnly: true };
}

export function parseWaveTrainRequest(args) {
  if (args[0] !== "wave-train") throw new Error("Expected the explicit wave-train subcommand");
  const request = { project: null, max_waves: 3, max_wall_hours: 6, pause_file: "wave-train.pause",
    auto_promote_loop_improvements: true };
  const seen = new Set();
  for (const [index, token] of args.slice(1).entries()) {
    if (typeof token !== "string" || /\s/.test(token)) throw new Error("Invalid Wave-Train argument");
    if (index === 0 && waveProjectKey.test(token)) {
      request.project = token;
      continue;
    }
    const [key, value, extra] = token.split("=");
    if (extra !== undefined || !value) throw new Error("Expected a Wave-Train override in key=value form");
    if (seen.has(key)) throw new Error(`Duplicate Wave-Train override: ${key}`);
    seen.add(key);
    switch (key) {
      case "max-waves": {
        const waves = Number(value);
        if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(waves)) throw new Error("Invalid max-waves");
        request.max_waves = waves;
        break;
      }
      case "max-wall-hours": {
        const durationMs = decimalMilliseconds(value);
        const hours = Number(value);
        if (durationMs === null || decimalMilliseconds(String(hours)) !== durationMs) throw new Error("Invalid max-wall-hours");
        request.max_wall_hours = hours;
        break;
      }
      case "auto-promote":
        if (value !== "true" && value !== "false") throw new Error("Invalid auto-promote");
        request.auto_promote_loop_improvements = value === "true";
        break;
      default:
        throw new Error(`Unknown Wave-Train override: ${key}`);
    }
  }
  return request;
}

const clockSkew = 60_000;
const maxTTL = 7 * 86_400_000;
const maxLedgerBytes = 1024 * 1024;
const claimLedgerLimit = maxLedgerBytes - 32_768 - 1;
const identity = /^[a-z0-9][a-z0-9-]{0,119}$/;
export const waveProjectKey = /^[a-z][a-z0-9-]{0,99}$/;
const cardID = /^card-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const optionCode = /^[A-Z][1-4]$/;
const bindingID = /^[a-f0-9]{64}$/;
const externalPushGateTypes = ["scope-drift", "cap-exhaustion", "security-disposition", "governance-stop"];
const gateTypes = ["finish", ...externalPushGateTypes];
const statuses = ["pending", "resolved", "cancelled"];
const transports = ["terminal", "orca", "webhook", "hermes"];
const channels = {
  terminal: ["terminal"], orca: ["orca"], webhook: ["webhook"],
  hermes: ["telegram", "discord", "slack", "cli"],
};

function need(condition, code) {
  if (!condition) throw Object.assign(new Error(code), { decisionGateCode: code });
}

function matches(pattern, value) {
  return typeof value === "string" && pattern.test(value);
}

function fields(value, allowed) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).every(key => allowed.includes(key));
}

function displayText(value, length) {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= length && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);
}

function timestamp(value, field, latest = Infinity) {
  const parsed = matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/, value) ? Date.parse(value) : NaN;
  need(Number.isFinite(parsed) && new Date(parsed).toISOString() === (value.length === 20
    ? value.slice(0, -1) + ".000Z" : value) &&
    parsed <= latest, `invalid-${field}`);
  return parsed;
}

function projectFile(directory, project) {
  need(matches(waveProjectKey, project), "invalid-project");
  const name = `decision-gates-${createHash("sha256").update(project).digest("hex")}.json`;
  return { file: assertContainedPath(directory, name), name };
}

function validateCard(card, project, name, now, letter) {
  need(fields(card, ["schemaVersion", "cardId", "hold_id", "project", "scope", "changeId", "gateType", "dangerTag", "summary",
    "options", "stateFile", "status", "createdAt", "expiresAt", "transport", "channel", "selectedOption",
    "selectedLabel", "recommended", "resolvedAt", "cancelledAt", "pushEnrolled", "pushState"]) && card.schemaVersion === 1 && card.project === project &&
    card.stateFile === name && matches(cardID, card.cardId) && matches(identity, card.changeId) &&
    (card.scope === undefined || ["slot", "wave"].includes(card.scope)) &&
    (card.hold_id === undefined || (card.scope === "slot" && card.gateType === "governance-stop" &&
      matches(/^[a-f0-9]{64}$/, card.hold_id))) &&
    gateTypes.includes(card.gateType) && statuses.includes(card.status) && transports.includes(card.transport) &&
    displayText(card.dangerTag, 300) && /^Door: (two-way|one-way) · Blast radius: .+$/u.test(card.dangerTag) &&
    displayText(card.summary, 800), "invalid-card");
  need(Array.isArray(card.options) && card.options.length >= 2 && card.options.length <= 4 &&
    card.options.every(option => fields(option, ["code", "label", "recommended", "outcome"]) &&
      matches(optionCode, option.code) && option.code[0] === letter &&
      displayText(option.label, 300) && typeof option.recommended === "boolean" &&
      (option.outcome === undefined || ["proceed", "halt"].includes(option.outcome))) &&
    new Set(card.options.map(option => option.code)).size === card.options.length, "invalid-options");
  const binding = card.channel;
  need(fields(binding, ["kind", "channelBinding", "responderBinding"]) &&
    channels[card.transport].includes(binding.kind) &&
    ((binding.channelBinding === undefined && binding.responderBinding === undefined) ||
      (matches(bindingID, binding.channelBinding) && matches(bindingID, binding.responderBinding))),
  "invalid-channel");
  const created = timestamp(card.createdAt, "created-at", now + clockSkew);
  validatePush(card, created, now);
  const expires = card.expiresAt === undefined ? Infinity : timestamp(card.expiresAt, "expires-at", created + maxTTL);
  need(expires > created, "invalid-expires-at");
  if (card.status === "resolved") {
    const resolved = timestamp(card.resolvedAt, "resolved-at", now + clockSkew);
    const option = card.options.find(entry => entry.code === card.selectedOption);
    // Older resolutions recorded only the code, before options declared outcomes.
    const legacy = card.selectedLabel === undefined && card.recommended === undefined &&
      card.options.every(entry => entry.outcome === undefined);
    need(resolved >= created && resolved <= expires && card.cancelledAt === undefined &&
      option && (legacy || (card.selectedLabel === option.label && card.recommended === option.recommended)),
    "invalid-resolution");
  } else {
    need(card.selectedOption === undefined && card.selectedLabel === undefined && card.recommended === undefined &&
      card.resolvedAt === undefined, "invalid-resolution");
    if (card.status === "cancelled") {
      need(timestamp(card.cancelledAt, "cancelled-at", now + clockSkew) >= created, "invalid-cancellation");
    } else {
      need(card.cancelledAt === undefined, "invalid-cancellation");
    }
  }
}

const decisionKey = card => card.scope === "slot" ? "slot:" + card.changeId : "wave";

function readLedger(file, name, project, now, maximum = maxLedgerBytes) {
  let ledger;
  try { ledger = readPrivateJson(file, maximum); }
  catch (error) {
    // The shared optional read returns undefined for absence and rejects oversized bytes.
    const nearLimit = maximum === claimLedgerLimit && error.message === "Missing or oversized record";
    need(false, nearLimit ? "decision-ledger-near-limit" : "untrusted-decision-state");
  }
  if (ledger === undefined) return { schemaVersion: 1, cards: [] };
  need(fields(ledger, ["schemaVersion", "cards"]) && ledger.schemaVersion === 1 &&
    Array.isArray(ledger.cards), "untrusted-decision-state");
  const counts = new Map();
  const ids = new Set();
  const pending = new Set();
  const incidents = new Set();
  for (const card of ledger.cards) {
    const count = counts.get(card?.changeId) ?? 0;
    need(count < 26, "untrusted-decision-state");
    validateCard(card, project, name, now, String.fromCharCode(65 + count));
    need(!ids.has(card.cardId), "untrusted-decision-state");
    if (card.status === "pending") {
      need(!pending.has(decisionKey(card)), "untrusted-decision-state");
      pending.add(decisionKey(card));
    }
    if (card.hold_id !== undefined) {
      need(!incidents.has(card.hold_id), "ambiguous-incident");
      incidents.add(card.hold_id);
    }
    counts.set(card.changeId, count + 1);
    ids.add(card.cardId);
  }
  return ledger;
}

function frame({ recordsRoot, project, clock = Date.now }) {
  let directory;
  try { directory = privateRecordsRoot(recordsRoot); }
  catch { need(false, "unverified-records-root"); }
  const { file, name } = projectFile(directory, project);
  const now = () => {
    const value = clock();
    need(Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15, "invalid-clock");
    return value;
  };
  return { file, name, project, now };
}

function update(context, apply) {
  const { file, name, project, now } = frame(context);
  try {
    return withPrivateRecordUpdate(file, () => {
      const currentTime = now();
      const ledger = readLedger(file, name, project, currentTime);
      const card = apply(ledger.cards, currentTime, name);
      if (card?.unchanged) return card;
      const bytes = Buffer.from(JSON.stringify(ledger) + "\n");
      let reserve = 0;
      for (const item of ledger.cards) {
        if (item.pushState?.status === "claimed") reserve += 256;
        if (item.status !== "pending") continue;
        reserve += Math.max(...item.options.map(option =>
          Buffer.byteLength(JSON.stringify(resolutionFields(option, item.createdAt)))));
      }
      need(bytes.length + reserve <= maxLedgerBytes, "decision-ledger-full");
      publishBytes(file, bytes, { replace: true });
      return card;
    });
  } catch (error) {
    if (error.decisionGateCode) throw error;
    throw Object.assign(new Error("decision-update-failed"), { decisionGateCode: "decision-update-failed",
      busy: error.message === "An outstanding private record update must be reconciled" });
  }
}

export function createSlotHold(context, changeId, holdId) {
  need(matches(/^[a-f0-9]{64}$/, holdId), "invalid-hold-id");
  return createDecisionCard(context, { changeId, scope: "slot", gateType: "governance-stop",
    dangerTag: "Door: two-way · Blast radius: one frozen slot",
    summary: "Check private workload custody, exit evidence and worktree scope before continuing.",
    options: [] }, holdId);
}

export function createDecisionCard(context, input, holdId) {
  need(fields(input, ["scope", "changeId", "gateType", "dangerTag", "summary", "options", "expiresAt",
    "transport", "channel"]), "invalid-card-input");
  const created = update(context, (cards, now, stateFile) => {
    if (holdId !== undefined) {
      const match = cards.find(item => item.hold_id === holdId);
      if (match) {
        need(match.changeId === input.changeId && match.status !== "cancelled", "incident-conflict");
        requireRemoteBindings(match);
        return match;
      }
    }
    need(!cards.some(item => item.status === "pending" && decisionKey(item) === decisionKey(input)),
      "pending-decision-card");
    const enroll = context.externalPush && externalPushGateTypes.includes(input.gateType);
    if (enroll) {
      const route = currentRoute(context);
      need((input.transport === undefined || input.transport === route.transport) &&
        (input.channel === undefined || sameRoute({ ...route, channel: input.channel }, route)), "stale-host-route");
      input = { ...input, ...route };
    }
    const { changeId, gateType, dangerTag, summary, options: supplied, expiresAt, transport = "terminal",
      channel = { kind: transport } } = input;
    const count = cards.filter(card => card.changeId === changeId).length;
    need(count < 26, "decision-option-letters-exhausted");
    const letter = String.fromCharCode(65 + count);
    const options = holdId !== undefined ? [
      { code: letter + "1", label: "Keep on hold", recommended: true, outcome: "halt" },
      { code: letter + "2", label: "Recheck custody", recommended: false, outcome: "proceed" },
    ] : supplied;
    const card = { schemaVersion: 1, cardId: `card-${randomUUID()}`, project: context.project,
      ...(enroll && { pushEnrolled: true }),
      ...(holdId !== undefined && { hold_id: holdId }),
      ...(input.scope !== undefined && { scope: input.scope }),
      changeId, gateType, dangerTag, summary, options, stateFile, status: "pending",
      createdAt: new Date(now).toISOString(), transport, channel,
      ...(expiresAt !== undefined && { expiresAt }) };
    validateCard(card, context.project, stateFile, now, letter);
    requireRemoteBindings(card);
    cards.push(card);
    return card;
  });
  if (Object.hasOwn(context, "localAlert") && created.status === "pending") {
    return { ...created, ...reconcileAttention(context, context.localAlert, created.cardId) };
  }
  return created;
}

function deliverLocalAlert(route, card) {
  try {
    need(route?.adapter === "herdr" ? herdrAttention(route, card) :
      route?.adapter === "orca" && orcaAttention(route, true), "local-alert-failed");
  } catch { need(false, "local-alert-failed"); }
}

// Local attention is independent of the authenticated reply channel. Hold the
// ledger guard across the bounded synchronous callback so resolution cannot race it.
export function alertPendingDecisions(context, route, cardId, clearOnly = false) {
  const { file, name, project, now } = frame(context);
  return withPrivateRecordUpdate(file, () => {
    const { cards } = readLedger(file, name, project, now());
    const pending = cards.filter(card => card.status === "pending" && card.gateType !== "finish");
    if (!pending.length && cardId === undefined && route?.adapter === "orca") {
      try { need(orcaAttention(route, false), "local-alert-clear-failed"); }
      catch { need(false, "local-alert-clear-failed"); }
    }
    if (clearOnly) return 0;
    const targets = cardId === undefined ? pending : [pendingCard(cards, cardId)];
    let delivered = 0;
    let firstError;
    for (const card of targets) {
      if (card.gateType === "finish") continue;
      try {
        requireRemoteBindings(card);
        verifyTime(card, now());
        deliverLocalAlert(route, card);
        delivered++;
      } catch (error) {
        if (cardId !== undefined) throw error;
        firstError ??= error;
      }
    }
    if (firstError) throw firstError;
    return delivered;
  });
}

export function inspectDecisionCard(context, cardId) {
  const { file, name, project, now } = frame(context);
  need(readPrivateJson(assertContainedPath(context.recordsRoot, name + ".update"), 0) === undefined,
    "unsettled-decision-update");
  const { cards } = readLedger(file, name, project, now());
  if (cardId === undefined) {
    const active = cards.filter(entry => entry.status === "pending");
    need(active.length <= 1, "ambiguous-decision-card");
    const selected = active[0] ?? cards.at(-1);
    if (selected) requireRemoteBindings(selected);
    return selected ?? null;
  }
  const card = cards.find(entry => entry.cardId === cardId);
  need(card, "unknown-card");
  requireRemoteBindings(card);
  return card;
}

// The caller supplies the verified private decision root. A change-specific
// lookup can add a stop but cannot bypass a project-wide pending card or halt.
export function assertDecisionAllowsWave(directory, project, now, changeId, { requireChangeId = false } = {}) {
  return checkDecisions(directory, project, now, changeId, requireChangeId);
}

export function assertTickAllowed(directory, project, changeId, members) {
  need(members.includes(changeId), "unknown-tick-member");
  return checkDecisions(directory, project, Date.now(), changeId, true, members);
}

function checkDecisions(directory, project, now, changeId, requireChangeId, members) {
  need((!requireChangeId && changeId === undefined) || matches(identity, changeId), "invalid-change-id");
  const { file, name } = projectFile(directory, project);
  const guard = assertContainedPath(directory, name + ".update");
  try { need(readPrivateJson(guard, 0) === undefined, "unsettled-decision-update"); }
  catch { need(false, "unsettled-decision-update"); }
  const { cards } = readLedger(file, name, project, now, claimLedgerLimit);
  for (const card of cards.filter(item => item.status === "pending")) {
    requireRemoteBindings(card);
    need(members && card.scope === "slot" && members.includes(card.changeId) &&
      card.changeId !== changeId, "pending-decision-card");
  }
  const resolved = cards.filter(card => card.status === "resolved");
  const projectDecision = resolved.findLast(card => card.scope !== "slot");
  const scoped = resolved.filter(card => card.changeId === changeId);
  const waveDecision = scoped.findLast(card => card.scope !== "slot");
  const slotDecision = scoped.findLast(card => card.scope === "slot");
  for (const card of new Set([projectDecision, waveDecision, slotDecision])) {
    if (!card) continue;
    requireRemoteBindings(card);
    const option = card.options.find(entry => entry.code === card.selectedOption);
    need(option.outcome === "proceed", "decision-does-not-permit-continuation");
  }
}

function pendingCard(cards, cardId) {
  need(matches(cardID, cardId), "invalid-card-id");
  const card = cards.find(entry => entry.cardId === cardId);
  need(card, "unknown-card");
  need(card.status !== "resolved", "already-resolved");
  need(card.status !== "cancelled", "card-cancelled");
  return card;
}

function verifyTime(card, now) {
  need(now >= Date.parse(card.createdAt), "card-not-yet-active");
  need(card.expiresAt === undefined || now <= Date.parse(card.expiresAt), "card-expired");
}

export function requireRemoteBindings(card) {
  need(card.transport === "terminal" ||
    (matches(bindingID, card.channel.channelBinding) && matches(bindingID, card.channel.responderBinding)),
  "missing-remote-bindings");
}

function verifyBindings(card, { channelBinding, responderBinding }) {
  requireRemoteBindings(card);
  need(card.channel.channelBinding === channelBinding, "channel-mismatch");
  need(card.channel.responderBinding === responderBinding, "responder-mismatch");
}

function resolutionFields(option, resolvedAt) {
  return { selectedOption: option.code, selectedLabel: option.label, recommended: option.recommended, resolvedAt };
}

export function verifyDecisionReply(context, { cardId, code, channelBinding, responderBinding } = {}) {
  return settle(context, (cards, now) => {
    const card = pendingCard(cards, cardId);
    verifyTime(card, now);
    const option = card.options.find(entry => entry.code === code);
    need(option, "invalid-option-code");
    verifyBindings(card, { channelBinding, responderBinding });
    Object.assign(card, { status: "resolved", ...resolutionFields(option, new Date(now).toISOString()) });
    return card;
  });
}

export function reconcileAttention(context, route, cardId, clearOnly = false) {
  try {
    alertPendingDecisions(context, route, cardId, clearOnly);
    return {};
  } catch (error) {
    const code = error?.decisionGateCode;
    return { localAlertError: ["local-alert-clear-failed", "card-expired"].includes(code) ?
      code : "local-alert-failed" };
  }
}

function settle(context, apply) {
  const card = update(context, apply);
  if (context.localAlert?.adapter !== "orca") return card;
  return { ...card, ...reconcileAttention(context, context.localAlert, undefined, true) };
}

export function cancelDecisionCard(context, cardId, bindings = {}) {
  return settle(context, (cards, now) => {
    const card = pendingCard(cards, cardId);
    need(now >= Date.parse(card.createdAt), "card-not-yet-active");
    verifyBindings(card, bindings);
    Object.assign(card, { status: "cancelled", cancelledAt: new Date(now).toISOString() });
    return card;
  });
}

function publicCard(card) {
  const { stateFile, channel, pushState, pushEnrolled, ...display } = card;
  return { ...display, channel: { kind: channel.kind } };
}

function webhookURL(value) {
  let url;
  try {
    if (matches(/^https?:\/\/[^\s\\]+$/i, value)) url = new URL(value);
  } catch { /* Report a fixed error without endpoint metadata. */ }
  const loopback = /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?=[:/?#]|$)/i;
  need(url && !url.username && !url.password && !url.hash &&
    !/^https?:\/\/[^/?#]*@/i.test(value) &&
    (url.protocol === "https:" || loopback.test(value)), "invalid-webhook-url");
  return url;
}

function terminal(card) {
  return [`Card ID: ${card.cardId}`, `${card.project} / ${card.changeId} · ${card.gateType}`,
    `Danger: ${card.dangerTag}`, card.summary,
    ...card.options.map(({ code, label, recommended }) => `${code} ${label}${recommended ? " (recommended)" : ""}`),
  ].join("\n");
}

const CLAIM_ABANDON_MS = 60_000;
const verifiedRoutes = new WeakMap();

function pushBinding(context) {
  const { recordsRoot, project, claimDir = recordsRoot, hostSha256, grantSha256, env = process.env } = context;
  const root = privateRecordsRoot(claimDir);
  const bytes = readBytes(assertContainedPath(root, "grant.json"), 65536, { ownerOnly: true });
  const raw = parseRecordJson(bytes);
  const grant = validatedGrant(raw);
  const digest = grantDigest(grant);
  need(Object.keys(raw).every(key => Object.hasOwn(grant, key)) &&
    (grantSha256 === undefined || digest === grantSha256), "invalid-grant-binding");
  need(grant.project === project, "invalid-project-binding");
  try { decisionDirectory(root, grant, env, undefined, recordsRoot); }
  catch (error) {
    need(false, error.message.startsWith("decision-records-root-ambiguous") ?
      "decision-records-root-ambiguous" : "Wave-Train decision records root mismatch");
  }
  let input;
  try { input = hostBytes(root, hostSha256, grant); }
  catch { need(false, "stale-host-route"); }
  return { root, project, digest, grantPin: hash(bytes), hostSha256, input, vault: context.vault };
}

function sameRoute(card, route) {
  return route && card.transport === route.transport && card.channel.kind === route.channel.kind &&
    card.channel.channelBinding === route.channel.channelBinding &&
    card.channel.responderBinding === route.channel.responderBinding;
}

function currentRoute(context) {
  const route = context.externalPush;
  const verify = verifiedRoutes.get(route);
  need(verify && verify(context), "stale-host-route");
  return route;
}

export async function discoverExternalPush(context) {
  const binding = pushBinding(context);
  const { root, input, project, grantPin, hostSha256 } = binding;
  const { externalPush, error } = await readHostExternalPush(root, input, binding);
  need(error !== "invalid-project-binding", error);
  if (!externalPush) return { externalPush: null, ...(error && { pushAlertError: error }) };
  const captured = { project, claimDir: root, hostSha256, recordsRoot: context.recordsRoot,
    grantSha256: binding.digest, env: { RECORDS_ROOT: context.env?.RECORDS_ROOT } };
  verifiedRoutes.set(externalPush, live => {
    if (live.recordsRoot !== captured.recordsRoot || live.project !== project) return false;
    if ((live.hostSha256 !== undefined && live.hostSha256 !== hostSha256) ||
        (live.claimDir !== undefined && live.claimDir !== root)) return false;
    const fresh = pushBinding(captured);
    if (fresh.grantPin !== grantPin || fresh.input.json !== input.json) return false;
    return !input.json || sameRoute(externalPush, parseExternalPushConfig(parseRecordJson(fresh.input.bytes).externalPush));
  });
  return { externalPush };
}

export async function prepareTickPush(recordsRoot, grant, hostSha256, vault) {
  if (!grant) return;
  const context = { recordsRoot, project: grant.project, hostSha256, grantSha256: grantDigest(grant),
    vault, env: { ...process.env, RECORDS_ROOT: recordsRoot } };
  try { return { ...context, ...await discoverExternalPush(context) }; }
  catch { return { ...context, externalPush: null, pushAlertError: "stale-host-route" }; }
}

export async function finishTickPush(context, options) {
  if (!context) return {};
  try { return await reconcileExternalPush(context, options); }
  catch { return { pushAlertError: "push-reconciliation-failed" }; }
}

function validatePush(card, created, now) {
  const state = card.pushState;
  need(card.pushEnrolled === undefined || typeof card.pushEnrolled === "boolean", "invalid-enrollment");
  if (card.pushEnrolled) {
    need(externalPushGateTypes.includes(card.gateType) && ["hermes", "webhook"].includes(card.transport), "invalid-enrollment");
    requireRemoteBindings(card);
  }
  if (state === undefined) return;
  need(card.pushEnrolled && fields(state, ["status", "claimedAt", "completedAt", "error"]) &&
    ["claimed", "sent", "failed"].includes(state.status), "invalid-push-state");
  const claimed = timestamp(state.claimedAt, "claim", now + clockSkew);
  need(claimed >= created && (state.status === "claimed" ? state.completedAt === undefined :
    timestamp(state.completedAt, "completion", now + clockSkew) >= claimed) &&
    (state.status === "failed" ? ["transport-failed", "abandoned-claim-unknown"].includes(state.error) :
      state.error === undefined), "invalid-push-state");
}

function sweep(context) {
  return update(context, (cards, now) => {
    let changed = false;
    for (const { pushState } of cards) {
      if (pushState?.status !== "claimed" || now - Date.parse(pushState.claimedAt) <= CLAIM_ABANDON_MS) continue;
      Object.assign(pushState, { status: "failed", error: "abandoned-claim-unknown",
        completedAt: new Date(now).toISOString() });
      changed = true;
    }
    return { cards, unchanged: !changed };
  }).cards;
}

export function outboundPushPayload(card) {
  return { schemaVersion: 1, cardId: card.cardId, projectDigest: hash(card.project).slice(0, 12),
    changeDigest: hash(card.changeId).slice(0, 12), gateType: card.gateType, status: card.status,
    createdAt: card.createdAt, expiresAt: card.expiresAt ?? null, channelKind: card.channel.kind,
    options: card.options.map(({ code, recommended, outcome = null }) => ({ code, recommended, outcome })) };
}

async function receipt(response, gateway) {
  const chunks = [];
  let size = 0;
  if (!response.ok || !Number.isInteger(response.status) || response.status < 200 || response.status >= 300) {
    await response.body?.cancel();
    return false;
  }
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > 16384) return false;
    chunks.push(chunk);
  }
  if (!size) return !gateway;
  const parsed = JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(Buffer.concat(chunks)));
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) &&
    parsed.ok !== false && parsed.skipped !== true && (!gateway || parsed.ok === true || Boolean(parsed.message_id));
}

function destination(card, { hermes, webhook, fetchImpl = globalThis.fetch }, env) {
  const gateway = card.transport === "hermes";
  const { kind, channelBinding } = card.channel;
  if (gateway && typeof hermes === "function") {
    const target = env.DECISION_GATE_HERMES_TARGET?.trim();
    need(target, "skipped-unconfigured-env");
    need(/^(?:telegram:-?\d+|discord:\d+|slack:[CGD][A-Z0-9]{8,24})$/.test(target) &&
      (kind === "cli" || target.startsWith(kind + ":")) && hash(target) === channelBinding, "invalid-hermes-target");
    return async payload => (await hermes(payload))?.success === true;
  }
  const endpoint = gateway ? env.DECISION_GATE_HERMES_WEBHOOK : webhook ?? env.DECISION_GATE_WEBHOOK;
  need(endpoint, gateway && env.DECISION_GATE_HERMES_TARGET ?
    "hermes-cli-deferred-use-webhook" : "skipped-unconfigured-env");
  const url = webhookURL(endpoint);
  need(hash(url.href) === channelBinding, "stale-host-route");
  return async (payload, signal) => receipt(await fetchImpl(url, {
    method: "POST", redirect: "error", signal,
    headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
  }), gateway);
}

async function complete(context, card, sent) {
  for (let attempt = 1; ; attempt++) {
    try {
      return update(context, (cards, now) => {
        const state = cards.find(entry => entry.cardId === card.cardId)?.pushState;
        need(state?.status === "claimed" && state.claimedAt === card.pushState.claimedAt, "already-dispatched");
        state.completedAt = new Date(Math.max(now, Date.parse(state.claimedAt))).toISOString();
        state.status = sent ? "sent" : "failed";
        if (!sent) state.error = "transport-failed";
      });
    } catch (error) {
      if (!error.busy || attempt >= 5) throw error;
      await wait(25 * attempt);
    }
  }
}

function unattempted(card) {
  need(!card.pushState, card.pushState?.status === "claimed" ? "already-claimed" : "already-dispatched");
  need(card.pushEnrolled === true, "legacy-channel-unbound");
  need(externalPushGateTypes.includes(card.gateType), "ineligible-gate-type");
}

async function sendExternal(context, card, options) {
  unattempted(card);
  const env = options.env ?? context.env ?? process.env;
  if (context.externalPush === undefined) {
    context = { ...context, env, ...await discoverExternalPush({ ...context, env }) };
  }
  if (context.pushAlertError) need(false, context.pushAlertError);
  need(context.externalPush, "external-push-unconfigured");
  need(sameRoute(card, context.externalPush), "stale-host-route");
  const send = destination(card, options, env);
  const claimed = update(context, (cards, now) => {
    const live = pendingCard(cards, card.cardId);
    unattempted(live);
    verifyTime(live, now);
    need(sameRoute(live, currentRoute(context)), "stale-host-route");
    live.pushState = { status: "claimed", claimedAt: new Date(now).toISOString() };
    return live;
  });
  let sent = false;
  // A referenced timer also bounds callbacks with no active I/O handles.
  const callback = card.transport === "hermes" && typeof options.hermes === "function";
  const controller = callback ? new AbortController() : null;
  const timer = callback && setTimeout(() => controller.abort(), 10000);
  const deadline = controller?.signal ?? AbortSignal.timeout(10000);
  try {
    sent = await boundedTurn(deadline, () => send(outboundPushPayload(claimed), deadline));
  } catch { /* Never surface transport details or retry an uncertain send. */ }
  finally { clearTimeout(timer); }
  await complete(context, claimed, sent);
  return sent;
}

async function dispatch(context, card, options) {
  const { transport } = card;
  const display = publicCard(card);
  if (transport === "terminal") return { ok: true, transport, rendered: terminal(display) };
  let failure = "transport-unavailable";
  try {
    if (transport === "orca") {
      if (typeof options.orca === "function") {
        failure = "transport-failed";
        if (await options.orca(display) === true) return { ok: true, transport };
      }
    } else {
      failure = "transport-failed";
      if (await sendExternal(context, card, options)) return { ok: true, transport };
    }
  } catch (error) {
    failure = error?.decisionGateCode ?? failure;
  }
  return { ok: false, transport, error: failure,
    ...(options.fallback === "terminal" && { fallback: "terminal", rendered: terminal(display) }) };
}

export async function dispatchDecisionCard(context, cardId, options = {}) {
  // Local display reads the atomically published snapshot without taking a writer lock.
  const { file, name, project, now } = frame(context);
  const { cards } = readLedger(file, name, project, now());
  need(options.fallback === undefined || options.fallback === "terminal", "invalid-fallback");
  const card = pendingCard(cards, cardId);
  requireRemoteBindings(card);
  verifyTime(card, now());
  const current = card.pushEnrolled === true ? pendingCard(sweep(context), cardId) : card;
  return dispatch(context, current, options);
}

export async function reconcileExternalPush(context, options = {}) {
  const cards = sweep(context);
  let pushAlertError = context.pushAlertError;
  for (const card of cards) {
    if (card.pushState || card.status !== "pending") continue;
    if (!card.pushEnrolled) {
      if (context.externalPush && (card.hold_id || ["webhook", "hermes"].includes(card.transport))) {
        pushAlertError ??= "legacy-channel-unbound";
      }
      continue;
    }
    try {
      verifyTime(card, (context.clock ?? Date.now)());
      const result = await dispatch(context, card, options);
      if (!result.ok) pushAlertError ??= result.error;
    } catch (error) { pushAlertError ??= error.decisionGateCode ?? "transport-failed"; }
  }
  return pushAlertError ? { pushAlertError } : {};
}

export async function decisionGateCli(args, { env = process.env, ...adapters } = {}) {
  const [action, ...rest] = args;
  const bindingOptions = ["channel", "responder"];
  const commands = { create: ["card"], dispatch: ["card-id", "fallback"],
    "verify-reply": ["card-id", "code", ...bindingOptions], inspect: ["card-id"], cancel: ["card-id", ...bindingOptions] };
  need(Object.hasOwn(commands, action), "invalid-action");
  const options = Object.fromEntries(["records-root", "project", ...commands[action]]
    .map(name => [name, { type: "string" }]));
  if (["create", "dispatch"].includes(action)) {
    options["claim-dir"] = options["host-sha256"] = { type: "string" };
    if (action === "create") options.dispatch = { type: "boolean" };
  }
  options.json = { type: "boolean" };
  const { values, tokens } = parseArgs({ args: rest, options, tokens: true });
  need(new Set(tokens.map(token => token.name)).size === tokens.length, "duplicate-option");
  need(values["records-root"], "explicit-records-root-required");
  const context = { recordsRoot: values["records-root"], project: values.project, env,
    claimDir: values["claim-dir"], hostSha256: values["host-sha256"] };
  if (Object.hasOwn(adapters, "localAlert")) context.localAlert = adapters.localAlert;
  const cardId = values["card-id"];
  const bindings = { channelBinding: values.channel ?? env.DECISION_GATE_CHANNEL_BINDING,
    responderBinding: values.responder ?? env.DECISION_GATE_RESPONDER_BINDING };
  switch (action) {
    case "create": {
      const input = JSON.parse(values.card);
      if (!values.dispatch) return { ok: true, card: publicCard(createDecisionCard(context, input)) };
      Object.assign(context, await discoverExternalPush(context));
      const card = createDecisionCard(context, input);
      const error = context.pushAlertError ?? (!context.externalPush ? "external-push-unconfigured" : "ineligible-gate-type");
      let push = { ok: false, error };
      if (card.pushEnrolled) {
        try { push = await dispatchDecisionCard(context, card.cardId, adapters); }
        catch (err) {
          // Publication succeeded even if a concurrent update now prevents delivery.
          push = { ok: false, error: err?.decisionGateCode ?? "transport-failed" };
        }
      }
      return { ok: true, card: publicCard(card), push };
    }
    case "dispatch": return dispatchDecisionCard(context, cardId,
      { webhook: env.DECISION_GATE_WEBHOOK, ...adapters, fallback: values.fallback });
    case "verify-reply": return { ok: true, card: publicCard(verifyDecisionReply(context, {
      cardId, code: values.code, ...bindings,
    })) };
    case "inspect": {
      const card = inspectDecisionCard(context, cardId);
      return { ok: true, card: card && publicCard(card) };
    }
    case "cancel": return { ok: true, card: publicCard(cancelDecisionCard(context, cardId, bindings)) };
  }
}

export async function printDecisionGateResult(args) {
  let result;
  try { result = await decisionGateCli(args); }
  catch (error) { result = { ok: false, error: error.decisionGateCode ?? "invalid-request" }; }
  console.log(result.ok && result.rendered && !args.includes("--json") ? result.rendered : JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  printDecisionGateResult(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ ok: false, error: error?.decisionGateCode ?? "invalid-request" }));
    process.exitCode = 1;
  });
}
