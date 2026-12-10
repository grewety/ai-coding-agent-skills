import path from "node:path";
import { parseFrontmatter, projectNames, projectRepository, readText, validCalendarDate, validChangeId } from "./lib.mjs";
import { assertContainedPath, privateRecordsRoot, publishBytes, readPrivateJson, withPrivateRecordUpdate } from "./record-io.mjs";
import { boundRepositoryState, readBindings } from "./scaffold.mjs";
import { projectFile } from "./wiki-briefs.mjs";
import { checkoutInventory, primaryCheckoutProblems } from "./wiki-runtime.mjs";
import { findLocalBinding, localWikiBindings } from "./wiki.mjs";

const day = 86_400_000;
export const clockSkew = 60_000;
const futureEntry = "Ledger contains an event more than 60 seconds ahead of the wall clock.";
const maxBytes = 1024 * 1024;
const usdScale = 1_000_000;
const windows = { daily: day, weekly: 7 * day };
const capFlags = { "daily-usd": "daily_usd", "weekly-usd": "weekly_usd", "daily-runs": "daily_runs", "weekly-runs": "weekly_runs",
  "warn-pct": "warn_pct", "pause-pct": "pause_pct" };
const budgetDefaults = { daily_usd: null, weekly_usd: null, daily_runs: null, weekly_runs: null, warn_pct: 80, pause_pct: 100 };
const circuitDefaults = { brief_failures: 2, project_failures: 3 };
const common = ["root", "project", "records-root", "now", "json"];
const budgetOptions = ["record-run", "record-dispatch", "spend-usd", "runs", ...Object.keys(capFlags)];
const outcomeOptions = ["change", "event", "outcome", "stage", "reason", "main-ci", "brief-failures", "project-failures"];
const commandOptions = {
  "budget-status": [...common, "all-projects", ...budgetOptions],
  "circuit-record": [...common, ...outcomeOptions],
  "circuit-reset": [...common, "change", "reason"],
};
export const portfolioPlanOptions = ["root", "all-projects", "portfolio", "max-drivers", "records-root", "now", "json"];
export const portfolioCommands = Object.keys(commandOptions);
export const portfolioArgs = Object.fromEntries([...new Set([
  ...portfolioPlanOptions, ...Object.values(commandOptions).flat(),
])].filter((key) => !["root", "project", "records-root", "max-drivers", "json"].includes(key))
  .map((key) => [key, { type: ["all-projects", "portfolio", "main-ci"].includes(key) ? "boolean" : "string" }]));

const positive = (value) => Number.isSafeInteger(value) && value > 0;
const unsigned = (value) => Number.isSafeInteger(value) && value >= 0;
const eventId = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(value);
const singleLine = (value) => typeof value === "string" && value.trim().length > 0 &&
  value.length <= 512 && !/[\x00-\x1f\x7f]/.test(value);
const object = (value) => value && typeof value === "object" && !Array.isArray(value);
const keys = (value, names) => object(value) && Object.keys(value).length === names.length &&
  names.every((name) => Object.hasOwn(value, name));
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function need(ok, message) {
  if (!ok) throw new Error(message);
}

export function portfolioClock(value = new Date().toISOString()) {
  need(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    validCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value)), "Expected an ISO-8601 --now timestamp");
  return Date.parse(value);
}

function decimal(value, scale, label) {
  const pattern = scale === 1 ? /^\d+$/ : /^\d+(?:\.\d{1,6})?$/;
  need(pattern.test(value), `Invalid --${label}`);
  const [whole, fraction = ""] = value.split(".");
  const result = Number(whole) * scale + (fraction ? Number(fraction.padEnd(6, "0")) : 0);
  need(unsigned(result), `Invalid --${label}`);
  return result;
}

function validateBudget(limits, entries) {
  const validLimits = keys(limits, Object.keys(budgetDefaults)) &&
    Object.keys(budgetDefaults).filter((key) => key.endsWith("_usd") || key.endsWith("_runs"))
      .every((key) => limits[key] === null || positive(limits[key])) &&
    positive(limits.warn_pct) && positive(limits.pause_pct) && limits.warn_pct <= limits.pause_pct && limits.pause_pct <= 100;
  need(validLimits, "Invalid budget limits");
  need(entries.every((entry) => keys(entry, ["at", "id", "usd", "runs", "dispatch"]) &&
    eventId(entry.id) && unsigned(entry.usd) && unsigned(entry.runs) && typeof entry.dispatch === "boolean" &&
    (entry.dispatch || entry.runs || entry.usd)), "Invalid run or dispatch entry");
}

const stages = new Set(["verification", "review", "ci"]);
function validateCircuit(limits, entries) {
  const validLimits = (value) => keys(value, Object.keys(circuitDefaults)) && Object.values(value).every(positive);
  let latest = circuitDefaults;
  need(validLimits(limits), "Invalid circuit thresholds");
  need(entries.every((entry) => {
    if (entry.type === "thresholds") {
      latest = entry.limits;
      return keys(entry, ["type", "at", "limits"]) && validLimits(latest);
    }
    if (entry.type === "reset") return keys(entry, ["type", "at", "change_id", "reason"]) &&
      (entry.change_id === null || validChangeId(entry.change_id)) && singleLine(entry.reason);
    return keys(entry, ["type", "at", "id", "change_id", "outcome", "stage", "reason", "main_ci"]) &&
      entry.type === "outcome" && eventId(entry.id) && validChangeId(entry.change_id) &&
      ["pass", "fail"].includes(entry.outcome) && stages.has(entry.stage) && singleLine(entry.reason) &&
      typeof entry.main_ci === "boolean" && (!entry.main_ci || entry.stage === "ci");
  }), "Invalid circuit outcome or reset");
  need(Object.keys(circuitDefaults).every((key) => latest[key] === limits[key]), "Circuit threshold history disagrees with current limits");
}

function validateLedger(record, project, kind, latestAllowed) {
  need(keys(record, ["schema_version", "project", "limits", "entries"]) &&
    record.schema_version === 1 && record.project === project && Array.isArray(record.entries),
  "Invalid portfolio ledger schema or identity");
  const ids = new Set();
  let last = -Infinity;
  for (const entry of record.entries) {
    need(object(entry) && unsigned(entry.at) && entry.at <= 8.64e15 && entry.at >= last, "Invalid ledger event sequence");
    need(entry.at <= latestAllowed, futureEntry);
    last = entry.at;
    if (Object.hasOwn(entry, "id")) {
      need(!ids.has(entry.id), "Duplicate ledger event");
      ids.add(entry.id);
    }
  }
  (kind === "budget" ? validateBudget : validateCircuit)(record.limits, record.entries);
  return record;
}

function ledger(root, project, kind, latestAllowed, update) {
  const file = assertContainedPath(root, `portfolio-${project}-${kind}.json`);
  const read = () => {
    const record = readPrivateJson(file, maxBytes);
    return record !== undefined ? validateLedger(record, project, kind, latestAllowed) : {
      schema_version: 1, project, limits: { ...(kind === "budget" ? budgetDefaults : circuitDefaults) }, entries: [],
    };
  };
  if (!update) return read();
  return withPrivateRecordUpdate(file, () => {
    const record = read();
    update(record);
    validateLedger(record, project, kind, latestAllowed);
    const bytes = Buffer.from(JSON.stringify(record) + "\n");
    need(bytes.length <= maxBytes, "Portfolio ledger exceeds 1 MiB");
    publishBytes(file, bytes, { replace: true });
    return record;
  });
}

function append(record, entry, explicitTime) {
  const existing = entry.id && record.entries.find(({ id }) => id === entry.id);
  if (existing) {
    need(JSON.stringify({ ...entry, at: explicitTime ? entry.at : existing.at }) === JSON.stringify(existing),
      "Event ID already exists with different evidence");
    return;
  }
  need(entry.at >= (record.entries.at(-1)?.at ?? 0), "Cannot record an event before the last recorded event");
  record.entries.push(entry);
}

function budgetStatus(record, now, through = now) {
  const { limits } = record;
  const usage = {};
  const signals = [];
  let lastDispatch = null;
  const entries = record.entries.filter(({ at }) => at <= through);
  for (const { at, dispatch } of entries) if (dispatch) lastDispatch = at;
  for (const [window, duration] of Object.entries(windows)) {
    const active = entries.filter(({ at }) => at > now - duration);
    const used = { usd: 0, runs: 0 };
    for (const entry of active) {
      used.usd += entry.usd;
      used.runs += entry.runs;
    }
    need(Object.values(used).every(unsigned), "Budget usage exceeds the supported range");
    usage[window] = { usd: used.usd / usdScale, runs: used.runs };
    for (const [metric, amount] of Object.entries(used)) {
      const cap = limits[`${window}_${metric}`];
      if (cap === null) continue;
      const scaled = BigInt(amount) * 100n;
      const level = scaled >= BigInt(cap) * BigInt(limits.pause_pct) ? "paused" :
        scaled >= BigInt(cap) * BigInt(limits.warn_pct) ? "warning" : null;
      if (level) signals.push({ window, metric, level, used: usage[window][metric],
        cap: metric === "usd" ? cap / usdScale : cap, percentage: amount / cap * 100 });
    }
  }
  return { project: record.project, limits: { ...limits,
    daily_usd: limits.daily_usd === null ? null : limits.daily_usd / usdScale,
    weekly_usd: limits.weekly_usd === null ? null : limits.weekly_usd / usdScale,
  }, usage, signals, paused: signals.some(({ level }) => level === "paused"),
  last_dispatch: lastDispatch === null ? null : new Date(lastDispatch).toISOString() };
}

function circuitStatus(record, now, through = now) {
  let project = null;
  let main = null;
  let limits = circuitDefaults;
  const briefs = new Map();
  const latch = (streak, limit) => {
    if (streak.failures >= limit) streak.quarantined = true;
    return streak;
  };
  const next = (streak, entry, limit) => latch({ failures: (streak?.failures ?? 0) + 1,
    quarantined: streak?.quarantined ?? false, stage: entry.stage, cause: entry.reason, change_id: entry.change_id }, limit);
  for (const entry of record.entries) {
    if (entry.at > through) break;
    if (entry.type === "thresholds") {
      limits = entry.limits;
      if (project) latch(project, limits.project_failures);
      for (const streak of briefs.values()) latch(streak, limits.brief_failures);
      continue;
    }
    const id = entry.change_id;
    if (entry.type === "reset" || entry.outcome === "pass") {
      if (id) briefs.delete(id);
      if (!id || entry.type === "outcome") project = null;
    } else {
      project = next(project, entry, limits.project_failures);
      briefs.set(id, next(briefs.get(id), entry, limits.brief_failures));
    }
    if (entry.main_ci) main = { broken: entry.outcome === "fail", cause: entry.reason };
  }
  return { project: project ?? { failures: 0, quarantined: false },
    briefs: Object.fromEntries(briefs), main_ci: main, limits };
}

function safeStatus(root, project, kind, getStatus, now, realClock, strictClock = false) {
  const through = realClock ? now + clockSkew : now;
  const latest = strictClock ? Date.now() + clockSkew : realClock ? through : Infinity;
  try { return getStatus(ledger(root, project, kind, latest), now, through); }
  catch (error) {
    const detail = error.message === futureEntry ? ` ${futureEntry}` : "";
    return { project, error: `${kind} ledger is invalid or unreadable for ${project}.${detail} Reconcile the private record before dispatch.` };
  }
}

export function portfolioState(recordsRoot, projects, explicitNow, { validatedRoot = false, strictClock = false } = {}) {
  const root = validatedRoot ? recordsRoot : privateRecordsRoot(recordsRoot);
  const now = portfolioClock(explicitNow);
  const realClock = explicitNow === undefined;
  return new Map(projects.map((project) => [project, {
    budget: safeStatus(root, project, "budget", budgetStatus, now, realClock, strictClock),
    circuit: safeStatus(root, project, "circuit", circuitStatus, now, realClock, strictClock),
  }]));
}

export function portfolioUrgency(data) {
  return {
    urgent: data.urgent === "true" || data.priority_class === "urgent-security" ||
      [data.classification, data.track].some((value) => value === "urgent" || value === "security"),
    mainRecovery: data.priority_class === "main-ci" || data.track === "ci-recovery" || data.fixes_main_ci === "true",
  };
}

export function portfolioCheckouts(vault, projects, verified = new Map(), { unscopedFallback = projects.length === 1 } = {}) {
  const inventory = checkoutInventory(vault, { verifySelected: false });
  const problems = primaryCheckoutProblems(inventory, "Wiki");
  need(problems.length === 0, problems.join("\n"));
  const local = localWikiBindings(vault, inventory);
  const bindings = readBindings(local);
  const repositories = new Map();
  const failed = new Map();
  for (const project of projects) {
    try {
      const repo = projectRepository(parseFrontmatter(readText(projectFile(vault, project, "PROJECT.md"))).data, project);
      const host = bindings.find(({ project_key }) => project_key === project)?.repository_host ?? "github.com";
      need(repo, "Missing repository identity");
      const key = `${host}/${repo}`.toLowerCase();
      const peer = repositories.get(key);
      if (peer) {
        failed.set(peer, "Multiple portfolio projects refer to the same repository.");
        failed.set(project, "Multiple portfolio projects refer to the same repository.");
        continue;
      }
      repositories.set(key, project);
      const bound = findLocalBinding(local, "Target Repository", project, unscopedFallback ? "$REPO_ROOT" : null, repo);
      need(bound && boundRepositoryState(bound, repo, host) === "verified", "Primary checkout binding is missing or unverified.");
      need(primaryCheckoutProblems(checkoutInventory(bound, { verifySelected: false }), project, { product: true }).length === 0,
        "Primary checkout is dirty, on an unexpected branch, or has stale worktree registrations.");
      verified.set(project, { root: bound, repository: repo, host });
    } catch (error) {
      failed.set(project, error.code ? "A required repository or project file could not be read." :
        error.message.split("\n", 1)[0].replace(/[\x00-\x1f\x7f]/g, " "));
    }
  }
  return failed;
}

function updateBudget(record, values, now) {
  const run = values["record-run"];
  const dispatch = values["record-dispatch"];
  need(run === undefined || dispatch === undefined, "Select one of --record-run and --record-dispatch");
  need(run !== undefined || (values["spend-usd"] === undefined && values.runs === undefined),
    "--spend-usd and --runs require --record-run");
  for (const [flag, key] of Object.entries(capFlags)) {
    const value = values[flag];
    if (value === undefined) continue;
    record.limits[key] = value === "none" && !key.endsWith("_pct") ? null :
      decimal(value, key.endsWith("_usd") ? usdScale : 1, flag);
  }
  if (run !== undefined || dispatch !== undefined) {
    append(record, { at: now, id: run ?? dispatch, usd: decimal(values["spend-usd"] ?? "0", usdScale, "spend-usd"),
      runs: decimal(values.runs ?? (run === undefined ? "0" : "1"), 1, "runs"), dispatch: dispatch !== undefined },
    values.now !== undefined);
  }
  // Reject an update whose accumulated usage would block the reader.
  budgetStatus(record, now);
}

function updateCircuit(command, record, values, now) {
  const id = values.change ?? null;
  need(id === null || validChangeId(id), "Expected a full --change ID");
  if (command === "circuit-reset") {
    append(record, { type: "reset", at: now, change_id: id, reason: values.reason ?? "Operator reset" });
    return;
  }
  const configured = { ...record.limits };
  for (const [flag, key] of [["brief-failures", "brief_failures"], ["project-failures", "project_failures"]]) {
    if (values[flag] !== undefined) configured[key] = decimal(values[flag], 1, flag);
  }
  if (Object.keys(configured).some((key) => configured[key] !== record.limits[key])) {
    append(record, { type: "thresholds", at: now, limits: configured });
    record.limits = configured;
  }
  if (["change", "event", "outcome", "stage", "reason", "main-ci"].some((key) => values[key] !== undefined)) {
    need(id && values.event && values.outcome && values.stage && values.reason,
      "Recording an outcome requires --change, --event, --outcome, --stage and --reason");
    append(record, { type: "outcome", at: now, id: values.event, change_id: id,
      outcome: values.outcome, stage: values.stage, reason: values.reason, main_ci: values["main-ci"] ?? false },
    values.now !== undefined);
  }
}

export function runPortfolioCommand(vault, command, values, optionNames, positionals) {
  need(positionals.length === 1 && optionNames.every((key) => commandOptions[command].includes(key)),
    `Unsupported ${command} argument. Use --help for usage.`);
  const now = portfolioClock(values.now);
  const projects = projectNames(vault).filter((name) => name !== "wiki");
  const write = command !== "budget-status" || budgetOptions.some((key) => values[key] !== undefined);
  const realClock = values.now === undefined;
  const latestAllowed = Date.now() + clockSkew;
  need(!write || now <= latestAllowed, "Ledger writes cannot use --now more than 60 seconds ahead of the wall clock.");
  const all = values["all-projects"];
  need(all ? !write && !values.project : projects.includes(values.project),
    "Select one registered --project or read budgets with --all-projects");
  need(command !== "circuit-record" || outcomeOptions.some((key) => values[key] !== undefined),
    "Specify a circuit outcome or threshold update");
  const root = privateRecordsRoot(values["records-root"] ?? process.env.RECORDS_ROOT);
  if (command === "budget-status") {
    return { now: new Date(now).toISOString(), projects: (all ? projects : [values.project]).map((project) => write
      ? budgetStatus(ledger(root, project, "budget", latestAllowed, (record) => updateBudget(record, values, now)),
        now, realClock ? latestAllowed : now)
      : safeStatus(root, project, "budget", budgetStatus, now, realClock)) };
  }
  const record = ledger(root, values.project, "circuit", latestAllowed, (current) => updateCircuit(command, current, values, now));
  return { now: new Date(now).toISOString(), project: values.project, circuit: circuitStatus(record, now, realClock ? latestAllowed : now) };
}

export function renderPortfolioStatus(result) {
  if (result.circuit) {
    const { project, briefs } = result.circuit;
    const describe = ({ failures, quarantined, cause }) =>
      `${failures} consecutive failures${quarantined ? " (quarantined)" : ""}${cause ? " — " + cause : ""}`;
    return [`${result.project} — ${describe(project)}`,
      ...Object.entries(briefs).map(([id, status]) => `  ${id} — ${describe(status)}`)].join("\n");
  }
  return result.projects.map(({ project, error, usage, limits, signals }) => {
    if (error) return `${project} — ${error}`;
    const line = (window) => `${window} $${usage[window].usd}/${limits[window + "_usd"] ?? "uncapped"} and ${usage[window].runs}/${limits[window + "_runs"] ?? "uncapped"} runs`;
    return [`${project} — ${line("daily")}, ${line("weekly")}`,
      ...signals.map(({ level, window, metric }) => `  ${window} ${metric}: ${level}`)].join("\n");
  }).join("\n");
}

export function portfolioBlockers({ budget, circuit }, changeId) {
  const blockers = [];
  if (budget.error) blockers.push({ type: "budget_unavailable", detail: budget.error });
  if (budget.paused) blockers.push({ type: "budget_paused", detail: "A rolling budget reached its pause threshold." });
  if (circuit.error) blockers.push({ type: "circuit_unavailable", detail: circuit.error });
  for (const [scope, status] of [["project", circuit.project], ["brief", circuit.briefs?.[changeId]]]) {
    if (status?.quarantined) blockers.push({ type: `${scope}_quarantined`,
      detail: `${scope} circuit open after ${status.failures} failures. ${status.stage}: ${status.cause}` });
  }
  return blockers;
}

export function recommendPortfolio(eligible, excluded, limit, state, comparePair) {
  const selected = [];
  const served = new Map();
  const projectCompanions = new Map();
  const band = ({ brief, urgent, mainRecovery }) => {
    const status = state.get(brief.project);
    return [Number(urgent || Boolean(mainRecovery && status.circuit.main_ci?.broken)),
      Number(brief.track === "loop-improvement"), brief.priority];
  };
  const ranked = eligible.map((item) => ({ ...item, band: band(item) }));
  const rank = (a, b) => {
    const left = a.brief;
    const right = b.brief;
    const last = (project) => state.get(project).budget.last_dispatch ?? "";
    return b.band[0] - a.band[0] || b.band[1] - a.band[1] || b.band[2] - a.band[2] ||
      (served.get(left.project) ?? 0) - (served.get(right.project) ?? 0) ||
      compare(last(left.project), last(right.project)) || compare(left.updated ?? "", right.updated ?? "") ||
      compare(left.project, right.project) || compare(left.changeId, right.changeId);
  };
  ranked.sort(rank);
  const topSingle = limit > 0 ? ranked[0]?.brief ?? null : null;
  while (ranked.length) {
    const item = ranked.shift();
    const { brief, incomplete } = item;
    const peers = selected.filter((peer) => peer.brief.project === brief.project);
    const checks = peers.map((peer) => {
      const blockers = [...peer.incomplete, ...incomplete];
      return blockers.length ? { conflicts: blockers } : comparePair(peer, item);
    });
    const blockers = checks.flatMap(({ conflicts }) => conflicts);
    if (blockers.length || selected.length >= limit) {
      excluded.push({ brief, blockers: blockers.length ? blockers : [{ type: "driver_limit", detail: `Driver limit reached (${limit}).` }] });
      continue;
    }
    selected.push(item);
    served.set(brief.project, (served.get(brief.project) ?? 0) + 1);
    const companions = checks.flatMap(({ sharedCompanions }) => sharedCompanions);
    if (companions.length) projectCompanions.set(brief.project, new Set([
      ...(projectCompanions.get(brief.project) ?? []), ...companions,
    ]));
    ranked.sort(rank);
  }
  const companionsByProject = Object.fromEntries([...projectCompanions].map(([project, set]) => [project, [...set].sort()]));
  return { topSingle, recommendation: {
    mode: selected.length > 1 ? "parallel" : selected.length ? "sequential" : "empty",
    briefs: selected.map(({ brief }) => brief),
    sharedCompanions: [],
    companionsByProject,
    blockers: selected.flatMap(({ incomplete }) => incomplete),
    reason: selected.length ? "Selected within the global driver limit and same-repository overlap rules." :
      limit === 0 ? "Active Now briefs occupy all global Driver slots." : "No repository has dispatchable briefs.",
  } };
}
