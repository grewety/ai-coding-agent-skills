import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { parseTrustedApprovers } from "./wiki-help.mjs";

const positive = value => Number.isSafeInteger(value) && value > 0;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const loginPattern = /^[a-zA-Z0-9](?:-?[a-zA-Z0-9])*(?:\[bot\])?$/;
const validLogin = login => typeof login === "string" && loginPattern.test(login) &&
  login.replace(/\[bot\]$/, "").length <= 39;
const identity = actor => positive(actor?.id) && validLogin(actor.login);
const matches = (pins, actor) => pins.get(actor.id) === actor.login.toLowerCase();
const validId = id => positive(id) || (typeof id === "string" &&
  /^(?:[1-9][0-9]*|[A-Za-z][A-Za-z0-9_-]*)$/.test(id));

export function parseTrustedActors(value) {
  const entries = typeof value === "string" ? value.split(",") : value;
  const pins = new Map();
  const names = new Set();
  if (!Array.isArray(entries) || !entries.length) throw new Error("Missing actor pins");
  for (const entry of entries) {
    const parts = typeof entry === "string" && /^([^:]+):([1-9][0-9]*)$/.exec(entry);
    const id = Number(parts?.[2]);
    if (!parts || !validLogin(parts[1]) || !positive(id) || pins.has(id) || names.has(parts[1].toLowerCase())) {
      throw new Error("Expected unique login:ID actor pins");
    }
    const login = parts[1].toLowerCase();
    pins.set(id, login);
    names.add(login);
  }
  return pins;
}

const defaults = {
  specOnly: "ready-to-spec",
  implement: "ready-to-implement",
  needsMocks: "needs-mocks",
  reservedInternal: "reserved-internal",
};
const normalize = label => typeof label === "string" && label.trim().toLowerCase();

function labelPolicy(overrides = {}) {
  if (!record(overrides) || Object.keys(overrides).some(key => !Object.hasOwn(defaults, key))) {
    throw new Error("Invalid readinessLabels");
  }
  const policy = new Map();
  for (const [key, name] of Object.entries({ ...defaults, ...overrides })) {
    const normalized = normalize(name);
    if (!normalized || policy.has(normalized)) throw new Error("Expected distinct nonempty readinessLabels");
    policy.set(normalized, key);
  }
  return policy;
}

const hold = reason => ({ action: "hold", reason });

// The provider supplies the complete issue stream in authoritative sequence.
export function evaluateReadiness(input, config) {
  const pins = parseTrustedApprovers({ trusted_approvers: config.trustedApprovers });
  const policy = labelPolicy(config.readinessLabels);
  const invalid = hold("invalid_label_history");
  if (input?.complete !== true || !Array.isArray(input.labels) || !Array.isArray(input.events)) return invalid;
  const current = new Set(input.labels.map(normalize));
  if (current.size !== input.labels.length || current.has(false) || current.has("")) return invalid;
  const active = new Map();
  const seen = new Set();
  for (const event of input.events) {
    const name = normalize(event?.label);
    if (!name || !validId(event.id) || seen.has(String(event.id)) || !identity(event.actor) ||
        !["labeled", "unlabeled"].includes(event.type)) return invalid;
    seen.add(String(event.id));
    if (!policy.has(name)) continue;
    if (event.type === "unlabeled") {
      if (!active.delete(name)) return invalid;
    } else {
      if (active.has(name)) return invalid;
      active.set(name, event.actor);
    }
  }
  for (const name of policy.keys()) {
    if (current.has(name) !== active.has(name)) return invalid;
  }
  const states = new Set();
  let untrusted = false;
  for (const [name, actor] of active) {
    if (matches(pins, actor)) states.add(policy.get(name));
    else untrusted = true;
  }
  if (states.has("reservedInternal")) return hold("reserved_internal");
  if (states.has("needsMocks")) return hold("needs_mocks");
  if (untrusted) return hold("untrusted_label");
  if (states.size > 1) return hold("conflicting_readiness");
  if (states.has("specOnly")) return { action: "shape" };
  if (states.has("implement")) return { action: "check_admission" };
  return hold("missing_readiness");
}

function validPr(pr) {
  const match = typeof pr === "string" && /^([a-zA-Z0-9-]+)\/([\w.-]+)#([1-9]\d*)$/.exec(pr);
  return match && validLogin(match[1]) && ![".", ".."].includes(match[2]) && positive(Number(match[3]));
}

export function evaluateReReview(input, config) {
  const { reReviewCap: cap = 3, trustedTriggerActors = config.trustedApprovers } = config;
  if (!positive(cap)) throw new Error("Invalid reReviewCap");
  const pins = parseTrustedActors(trustedTriggerActors);
  const invalid = { action: "escalate", reason: "malformed_trigger_history" };
  if (!validPr(input?.pr) || input.external !== true || input.complete !== true || !Array.isArray(input.events)) {
    return invalid;
  }
  const seen = new Map();
  const ignored = [];
  for (const event of input.events) {
    if (event?.pr !== input.pr || event.command !== "/agent-review" ||
        !validId(event.id) || !identity(event.actor)) return invalid;
    const key = String(event.id);
    const normalized = { ...event, id: key, actor: { ...event.actor, login: event.actor.login.toLowerCase() } };
    if (seen.has(key)) {
      if (!isDeepStrictEqual(seen.get(key), normalized)) return invalid;
      continue;
    }
    seen.set(key, normalized);
    if (!matches(pins, event.actor)) ignored.push({ id: event.id, reason: "untrusted_actor" });
  }
  const count = seen.size - ignored.length;
  const decision = count >= cap ? { action: "escalate", reason: "re_review_cap" } : { action: "check_authority" };
  return { ...decision, count, ignoredUntrustedCount: ignored.length, ignored };
}

const day = 86_400_000;
const marker7 = "<!-- delivery-wiki:stale-pr:day-7 -->";
const marker10 = "<!-- delivery-wiki:stale-pr:day-10 -->";

function timestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return NaN;
  const time = Date.parse(value);
  const canonical = value.includes(".") ? value : value.slice(0, -1) + ".000Z";
  return Number.isFinite(time) && new Date(time).toISOString() === canonical ? time : NaN;
}

function replay(input, pins, now) {
  let activity;
  let episode;
  let previous = -Infinity;
  let reminder;
  let warning;
  const seen = new Set();
  for (const event of input.events) {
    if (event?.pr !== input.pr || !validId(event.id) || seen.has(String(event.id)) || !identity(event.actor)) return;
    seen.add(String(event.id));
    const at = timestamp(event.type === "push" ? event.pushedAt : event.createdAt);
    if (!Number.isFinite(at) || at > now || at < previous) return;
    previous = at;
    const author = event.actor.id === input.author.id;
    if (author !== (event.actor.login.toLowerCase() === input.author.login.toLowerCase())) return;
    switch (event.type) {
      case "review":
        if (author) {
          if (event.state !== "COMMENTED") return;
          activity = at;
          break;
        }
        if (event.state === "CHANGES_REQUESTED") episode ??= at;
        else if (event.state === "CLEARED") episode = undefined;
        else if (event.state !== "COMMENTED") return;
        break;
      case "push":
        if (author) activity = at;
        break;
      case "comment":
        if (typeof event.body !== "string") return;
        if (author) activity = at;
        else if (matches(pins, event.actor)) {
          if (event.body.includes(marker7)) reminder = at;
          if (event.body.includes(marker10)) warning = at;
        }
        break;
      default:
        return;
    }
  }
  if (episode === undefined || activity === undefined) return;
  return { anchor: Math.max(activity, episode), reminder, warning };
}

export function evaluateStalePr(input, mode = "dry-run") {
  if (!["dry-run", "reminder-only", "full"].includes(mode)) throw new Error("Unknown lifecycle mode");
  const pins = parseTrustedActors(input?.config?.trustedLifecycleActors);
  const noop = reason => ({ mode, action: "none", reason });
  if (!validPr(input?.pr) || typeof input.external !== "boolean") return noop("invalid_pr");
  if (!input.external) return noop("internal_pr");
  if (input.reviewState !== "CHANGES_REQUESTED") return noop("no_active_request");
  const now = timestamp(input.now);
  const history = input.complete === true && identity(input.author) && Array.isArray(input.events) &&
    Number.isFinite(now) && replay(input, pins, now);
  if (!history) return noop("invalid_history");
  const { anchor, reminder, warning } = history;
  const elapsed = now - anchor;
  if (warning > anchor) {
    if (mode === "full" && elapsed >= 14 * day && now - warning >= 4 * day) {
      return { mode, action: "day-14-close" };
    }
    return noop("warning_sent");
  }
  if (elapsed >= 10 * day) return { mode, action: "day-10", marker: marker10 };
  if (reminder > anchor) return noop("reminder_sent");
  if (elapsed >= 7 * day) return { mode, action: "day-7", marker: marker7 };
  return noop("recent_activity");
}

function canonicalPath(file) {
  let resolved;
  try {
    resolved = realpathSync.native(file);
  } catch {
    resolved = path.resolve(file);
  }
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

if (process.argv[1] && canonicalPath(process.argv[1]) === canonicalPath(fileURLToPath(import.meta.url))) {
  try {
    const { values } = parseArgs({ options: {
      input: { type: "string" }, mode: { type: "string" }, json: { type: "boolean" },
    } });
    const data = JSON.parse(readFileSync(values.input ?? 0, "utf8"));
    console.log(JSON.stringify(evaluateStalePr(data, values.mode), null, values.json ? 0 : 2));
  } catch {
    console.error("Invalid lifecycle input, actor pins or options");
    process.exitCode = 1;
  }
}
