import { createHash, randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  assertContainedPath, privateRecordsRoot, publishBytes, readPrivateJson, withPrivateRecordUpdate,
} from "./record-io.mjs";

const clockSkew = 60_000;
const limit = 1024 * 1024;
const identity = /^[a-z0-9][a-z0-9-]{0,119}$/;
const projectName = /^[a-z0-9][a-z0-9._-]{0,99}(?:\/[a-z0-9][a-z0-9._-]{0,99})?$/;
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

function timestamp(value, now, field) {
  const parsed = matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/, value) ? Date.parse(value) : NaN;
  need(Number.isFinite(parsed) && new Date(parsed).toISOString() === (value.length === 20
    ? value.slice(0, -1) + ".000Z" : value) &&
    parsed <= now + clockSkew, `invalid-${field}`);
  return parsed;
}

function projectFile(directory, project) {
  need(matches(projectName, project), "invalid-project");
  const name = `decision-gates-${createHash("sha256").update(project).digest("hex")}.json`;
  return { file: assertContainedPath(directory, name), name };
}

function validateCard(card, project, name, now, letter) {
  need(fields(card, ["schemaVersion", "cardId", "project", "changeId", "gateType", "dangerTag", "summary",
    "options", "stateFile", "status", "createdAt", "expiresAt", "transport", "channel", "selectedOption",
    "resolvedAt", "cancelledAt"]) && card.schemaVersion === 1 && card.project === project &&
    card.stateFile === name && matches(cardID, card.cardId) && matches(identity, card.changeId) &&
    gateTypes.includes(card.gateType) && statuses.includes(card.status) && transports.includes(card.transport) &&
    displayText(card.dangerTag, 300) && /^Door: (two-way|one-way) · Blast radius: .+$/u.test(card.dangerTag) &&
    displayText(card.summary, 800), "invalid-card");
  need(Array.isArray(card.options) && card.options.length >= 2 && card.options.length <= 4 &&
    card.options.every(option => fields(option, ["code", "label", "recommended"]) &&
      matches(optionCode, option.code) && option.code[0] === letter &&
      displayText(option.label, 300) && typeof option.recommended === "boolean") &&
    new Set(card.options.map(option => option.code)).size === card.options.length, "invalid-options");
  const binding = card.channel;
  need(fields(binding, ["kind", "channelBinding", "responderBinding"]) &&
    channels[card.transport].includes(binding.kind) &&
    ((binding.channelBinding === undefined && binding.responderBinding === undefined) ||
      (matches(bindingID, binding.channelBinding) && matches(bindingID, binding.responderBinding))),
  "invalid-channel");
  const created = timestamp(card.createdAt, now, "created-at");
  const expires = card.expiresAt === undefined ? Infinity : timestamp(card.expiresAt, now, "expires-at");
  need(expires > created, "invalid-expires-at");
  if (card.status === "resolved") {
    const resolved = timestamp(card.resolvedAt, now, "resolved-at");
    need(resolved >= created && resolved <= expires && card.cancelledAt === undefined &&
      card.options.some(option => option.code === card.selectedOption), "invalid-resolution");
  } else {
    need(card.selectedOption === undefined && card.resolvedAt === undefined, "invalid-resolution");
    if (card.status === "cancelled") {
      need(timestamp(card.cancelledAt, now, "cancelled-at") >= created, "invalid-cancellation");
    } else {
      need(card.cancelledAt === undefined, "invalid-cancellation");
    }
  }
}

function readLedger(file, name, project, now) {
  let ledger;
  try { ledger = readPrivateJson(file, limit); }
  catch { need(false, "untrusted-decision-state"); }
  if (ledger === undefined) return { schemaVersion: 1, cards: [] };
  need(fields(ledger, ["schemaVersion", "cards"]) && ledger.schemaVersion === 1 &&
    Array.isArray(ledger.cards), "untrusted-decision-state");
  const counts = new Map();
  const ids = new Set();
  for (const [index, card] of ledger.cards.entries()) {
    const count = counts.get(card?.changeId) ?? 0;
    need(count < 26, "untrusted-decision-state");
    validateCard(card, project, name, now, String.fromCharCode(65 + count));
    need(!ids.has(card.cardId) && (card.status !== "pending" || index === ledger.cards.length - 1),
      "untrusted-decision-state");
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
      need(bytes.length <= limit, "decision-ledger-full");
      publishBytes(file, bytes, { replace: true });
      return card;
    });
  } catch (error) {
    if (error.decisionGateCode) throw error;
    need(false, "decision-update-failed");
  }
}

export function createDecisionCard(context, input) {
  need(fields(input, ["changeId", "gateType", "dangerTag", "summary", "options", "expiresAt",
    "transport", "channel"]), "invalid-card-input");
  return update(context, (cards, now, stateFile) => {
    need(cards.at(-1)?.status !== "pending", "pending-decision-card");
    const { changeId, gateType, dangerTag, summary, options, expiresAt, transport = "terminal",
      channel = { kind: transport } } = input;
    const count = cards.filter(card => card.changeId === changeId).length;
    need(count < 26, "decision-option-letters-exhausted");
    const letter = String.fromCharCode(65 + count);
    const card = { schemaVersion: 1, cardId: `card-${randomUUID()}`, project: context.project,
      changeId, gateType, dangerTag, summary, options, stateFile, status: "pending",
      createdAt: new Date(now).toISOString(), transport, channel,
      ...(expiresAt !== undefined && { expiresAt }) };
    validateCard(card, context.project, stateFile, now, letter);
    cards.push(card);
    return card;
  });
}

export function inspectDecisionCard(context, cardId) {
  const { file, name, project, now } = frame(context);
  const { cards } = readLedger(file, name, project, now());
  if (cardId === undefined) return cards.at(-1) ?? null;
  const card = cards.find(entry => entry.cardId === cardId);
  need(card, "unknown-card");
  return card;
}

// Wave-Train has already verified the private claim directory. The explicit
// decision root, when supplied, also has to pass the bridge's outside-Git check.
export function assertNoPendingDecisionCard(directory, project, now) {
  const { file, name } = projectFile(directory, project);
  const guard = assertContainedPath(directory, name + ".update");
  try { need(readPrivateJson(guard, 0) === undefined, "unsettled-decision-update"); }
  catch { need(false, "unsettled-decision-update"); }
  const { cards } = readLedger(file, name, project, now);
  need(cards.at(-1)?.status !== "pending", "pending-decision-card");
}

function pendingCard(cards, cardId) {
  need(matches(cardID, cardId), "invalid-card-id");
  const card = cards.find(entry => entry.cardId === cardId);
  need(card, "unknown-card");
  need(card.status !== "resolved", "already-resolved");
  need(card.status !== "cancelled", "card-cancelled");
  need(card === cards.at(-1), "inactive-card");
  return card;
}

function verifyTime(card, now) {
  need(now >= Date.parse(card.createdAt), "card-not-yet-active");
  need(card.expiresAt === undefined || now <= Date.parse(card.expiresAt), "card-expired");
}

export function verifyDecisionReply(context, { cardId, code, channelBinding, responderBinding } = {}) {
  return update(context, (cards, now) => {
    const card = pendingCard(cards, cardId);
    verifyTime(card, now);
    need(matches(optionCode, code) && card.options.some(option => option.code === code), "invalid-option-code");
    need(card.channel.channelBinding === channelBinding, "channel-mismatch");
    need(card.channel.responderBinding === responderBinding, "responder-mismatch");
    Object.assign(card, { status: "resolved", selectedOption: code, resolvedAt: new Date(now).toISOString() });
    return card;
  });
}

export function cancelDecisionCard(context, cardId) {
  return update(context, (cards, now) => {
    const card = pendingCard(cards, cardId);
    need(now >= Date.parse(card.createdAt), "card-not-yet-active");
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
  const commands = { create: ["card"], dispatch: ["card-id", "fallback"], "verify-reply": ["card-id", "code"],
    inspect: ["card-id"], cancel: ["card-id"] };
  need(Object.hasOwn(commands, action), "invalid-action");
  const options = Object.fromEntries(["records-root", "project", ...commands[action]]
    .map(name => [name, { type: "string" }]));
  options.json = { type: "boolean" };
  const { values, tokens } = parseArgs({ args: rest, options, tokens: true });
  need(new Set(tokens.map(token => token.name)).size === tokens.length, "duplicate-option");
  const context = { recordsRoot: values["records-root"] ?? env.RECORDS_ROOT, project: values.project };
  const cardId = values["card-id"];
  switch (action) {
    case "create": return { ok: true, card: publicCard(createDecisionCard(context, JSON.parse(values.card))) };
    case "dispatch": return dispatchDecisionCard(context, cardId,
      { webhook: env.DECISION_GATE_WEBHOOK, ...adapters, fallback: values.fallback });
    case "verify-reply": return { ok: true, card: publicCard(verifyDecisionReply(context, {
      cardId, code: values.code, channelBinding: env.DECISION_GATE_CHANNEL_BINDING,
      responderBinding: env.DECISION_GATE_RESPONDER_BINDING,
    })) };
    case "inspect": {
      const card = inspectDecisionCard(context, cardId);
      return { ok: true, card: card && publicCard(card) };
    }
    case "cancel": return { ok: true, card: publicCard(cancelDecisionCard(context, cardId)) };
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
