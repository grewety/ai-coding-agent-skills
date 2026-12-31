import { herdrAttention } from "./herdr-core-launch.mjs";
import { orcaAttention } from "./orca-driver-adapter.mjs";
import { createHash, randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  assertContainedPath, privateRecordsRoot, publishBytes, readPrivateJson, withPrivateRecordUpdate,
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
const gateTypes = ["finish", "scope-drift", "cap-exhaustion", "security-disposition", "governance-stop"];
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
    "selectedLabel", "recommended", "resolvedAt", "cancelledAt"]) && card.schemaVersion === 1 && card.project === project &&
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
      const bytes = Buffer.from(JSON.stringify(ledger) + "\n");
      let reserve = 0;
      for (const item of ledger.cards) {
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
    need(false, "decision-update-failed");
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
  const { stateFile, channel, ...display } = card;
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

export async function dispatchDecisionCard(context, cardId, {
  orca, hermes, webhook, fetchImpl = globalThis.fetch, fallback,
} = {}) {
  need(matches(cardID, cardId), "invalid-card-id");
  need(fallback === undefined || fallback === "terminal", "invalid-fallback");
  const card = pendingCard([inspectDecisionCard(context, cardId)], cardId);
  requireRemoteBindings(card);
  verifyTime(card, (context.clock ?? Date.now)());
  const display = publicCard(card);
  if (card.transport === "terminal") return { ok: true, transport: "terminal", rendered: terminal(display) };
  const adapter = card.transport === "orca" ? orca : hermes;
  let failure = "transport-unavailable";
  try {
    if (card.transport === "webhook" && webhook !== undefined) {
      const url = webhookURL(webhook);
      const response = await fetchImpl(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
        headers: { "content-type": "application/json" }, body: JSON.stringify(display),
      });
      await response?.body?.cancel();
      if (response?.ok === true) return { ok: true, transport: card.transport };
      failure = "transport-failed";
    } else if (card.transport !== "webhook" && typeof adapter === "function") {
      if (await adapter(display) === true) return { ok: true, transport: card.transport };
      failure = "transport-failed";
    }
  } catch (error) {
    failure = error.decisionGateCode === "invalid-webhook-url" ? "invalid-webhook-url" : "transport-failed";
  }
  return { ok: false, transport: card.transport, error: failure,
    ...(fallback === "terminal" && { fallback, rendered: terminal(display) }) };
}

export async function decisionGateCli(args, { env = process.env, ...adapters } = {}) {
  const [action, ...rest] = args;
  const bindingOptions = ["channel", "responder"];
  const commands = { create: ["card"], dispatch: ["card-id", "fallback"],
    "verify-reply": ["card-id", "code", ...bindingOptions], inspect: ["card-id"], cancel: ["card-id", ...bindingOptions] };
  need(Object.hasOwn(commands, action), "invalid-action");
  const options = Object.fromEntries(["records-root", "project", ...commands[action]]
    .map(name => [name, { type: "string" }]));
  options.json = { type: "boolean" };
  const { values, tokens } = parseArgs({ args: rest, options, tokens: true });
  need(new Set(tokens.map(token => token.name)).size === tokens.length, "duplicate-option");
  need(values["records-root"], "explicit-records-root-required");
  const context = { recordsRoot: values["records-root"], project: values.project };
  if (Object.hasOwn(adapters, "localAlert")) context.localAlert = adapters.localAlert;
  const cardId = values["card-id"];
  const bindings = { channelBinding: values.channel ?? env.DECISION_GATE_CHANNEL_BINDING,
    responderBinding: values.responder ?? env.DECISION_GATE_RESPONDER_BINDING };
  switch (action) {
    case "create": return { ok: true, card: publicCard(createDecisionCard(context, JSON.parse(values.card))) };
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
  await printDecisionGateResult(process.argv.slice(2));
}
