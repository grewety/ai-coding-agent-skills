#!/usr/bin/env node
import { sharedCorrectionLimit } from "./operator-recovery.mjs";
import { writeSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { hashBytes as hash, parseStrictJson } from "./agent-configuration.mjs";
import path from "node:path";
import { sha256Value as digest, usdMicros } from "./low-touch-policy.mjs";
import { customPlanningPath, validatePlanningInputs } from "./planning-inventory.mjs";
import { need, object as plain } from "./role-config.mjs";

// Review parsers can load without initializing the worker that consumes them.
const loadState = () => import("./implementer-state.mjs");
const loadRuntime = () => import("./implementer-runtime.mjs");

const actions = ["--run", "--run-standalone", "--inspect", "--recover", "--cancel", "--release-slot", "--release-claim"];

export async function implementerCommand(args, emit = () => {}) {
  const { trustedJson } = await loadState();
  const { observeImplementer, runImplementers, runtimeIdentity } = await loadRuntime();
  const [flag, inputPath, inputSha256, releasePath, releaseSha256] = args;
  if (flag === "--runtime-identity" && args.length === 1) return { runtimeSha256: await runtimeIdentity() };
  const releaseAction = ["--release-slot", "--release-claim"].includes(flag);
  need(actions.includes(flag) && args.length === (releaseAction ? 5 : 3), "Invalid run-implementer CLI options");
  const input = await trustedJson({ path: inputPath, sha256: inputSha256 });
  fields(input, ["schemaVersion", "assignments"], "run-implementer input");
  need(input.schemaVersion === 1 && Array.isArray(input.assignments), "Unsupported run-implementer input");
  if (flag === "--run" || flag === "--run-standalone") {
    return { outcomes: await runImplementers(input.assignments, { emit, standalone: flag === "--run-standalone" }) };
  }
  need(input.assignments.length === 1, "Original-attempt actions require one exact assignment");
  return observeImplementer(input.assignments[0], { action: flag.slice(2), release: releaseAction ?
    { path: releasePath, sha256: releaseSha256 } : null });
}

async function main() {
  try {
    const result = await implementerCommand(process.argv.slice(2), (event) => writeSync(2, JSON.stringify(event) + "\n"));
    writeSync(1, JSON.stringify(result) + "\n");
    if (["blocked", "unsupported"].includes(result.phase) ||
      result.outcomes?.some(({ phase }) => phase !== "completed")) process.exitCode = 1;
  } catch (error) {
    writeSync(2, JSON.stringify({ phase: "blocked", reason: error.message }) + "\n");
    process.exitCode = 2;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();

// Shared review schema and export checks used by the inventory parsers.
export const planningPrefix = (change) => `openspec/changes/${change}/`;
export const equal = (a, b) => canonical(a) === canonical(b);
export const canonical = (value) => JSON.stringify(value, (_, v) => plain(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
export const jsonBytes = (v) => Buffer.from(canonical(v) + "\n");
export const utf8 = (bytes) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
export const sha = (s) => typeof s === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(s);
export const fileLimit = 128 * 1024;

export function fields(value, allowed, label, optional = []) {
  need(plain(value) && allowed.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every((key) => allowed.includes(key) || optional.includes(key)), `Invalid ${label} schema`);
}

export const relative = (name) => typeof name === "string" && name.length <= 768 &&
  name.split("/").every((part) => /^[a-zA-Z0-9_.@+-]+$/.test(part) && ![".", "..", ".git"].includes(part.toLowerCase()));
export const absolute = (name) => typeof name === "string" && path.isAbsolute(name) &&
  path.normalize(name) === name && !/[\x00-\x1f\x7f]/.test(name);
export const within = (root, name) => {
  const rel = path.relative(root, name);
  return !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep);
};
export const separate = (a, b) => !within(a, b) && !within(b, a);

export function scanExport(name, bytes) {
  need(bytes.length <= fileLimit, "Whole-file export limit exceeded");
  scanSource(name, bytes);
}

function scanSource(name, bytes) {
  need(relative(name) && !/(?:^|\/)(?:\.env(?:\.|$)|\.npmrc$|\.netrc$|\.aws$|\.ssh$|\.claude$|(?:credentials|secrets)(?:\.|$)|id_(?:rsa|ed25519))/i.test(name),
    "Suspect export path");
  const source = utf8(bytes);
  need(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(source) &&
    !/-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-ant-[\w-]{12,}|gh[pousr]_[\w]{16,}|AKIA[A-Z0-9]{16}|(?:password|secret|api[_-]?key|token)\s*[:=]\s*["']?[A-Za-z0-9_+/=-]{16,}/i.test(source),
    "Suspect export content");
}

// Only these exact tree entries can use a larger source read. Sealed files stay bounded.
export function testContextEntries(entries, oldTree, newTree, snapshot) {
  const eligible = new Set();
  if (snapshot.prFix || snapshot.localFix || snapshot.citationPrior) return eligible;
  for (const { status, before, after } of entries) {
    if (status !== "M" || before !== after || !/^tests\/[^/]+\.mjs$/.test(after)) continue;
    const base = oldTree.get(before);
    const target = newTree.get(after);
    if (["100644", "100755"].includes(base?.mode) && base.mode === target?.mode && base.oid !== target.oid) {
      eligible.add(base);
      eligible.add(target);
    }
  }
  return eligible;
}

function testContextNotice(name, bytes) {
  scanSource(name, bytes);
  return Buffer.from([
    "Partial source context: " + name,
    "Source bytes: " + bytes.length,
    "SHA-256: " + hash(bytes),
    "Unchanged content outside diff hunks omitted. Other packets may contain more hunks for this file.",
    "Read every assigned diff/packet-*.patch.",
    "",
  ].join("\n"));
}

export function testContextNotices({ entries, diff, eligible, needed, inventory, sourceEntry, totalLimit,
  annotateSection, checkSourcePaths }) {
  const notices = new Map();
  const oversized = new Set();
  for (const entry of eligible) {
    const size = inventory.get(entry.oid)?.length;
    need(size !== undefined, "Missing oversized test source");
    if (size > fileLimit) oversized.add(entry);
  }
  if (!oversized.size) return notices;

  // The Git batch deduplicates object IDs. Charge every path before scanning repeated sources.
  let remaining = totalLimit;
  for (const source of needed) {
    remaining -= inventory.get(source?.oid)?.length ?? 0;
    need(remaining >= 0, "Export byte or file limit exceeded");
  }
  const sections = diff.split(/(?=^diff --git )/m).filter(Boolean);
  for (const [index, entry] of entries.entries()) {
    const base = sourceEntry("base/" + entry.before);
    const target = sourceEntry("target/" + entry.after);
    if (!eligible.has(base) || !eligible.has(target)) continue;
    if (!oversized.has(base) && !oversized.has(target)) continue;
    const section = sections[index];
    need(section?.startsWith(`diff --git a/${entry.before} b/${entry.after}\n`) && /^@@ /m.test(section),
      "Missing oversized test diff hunk");
    annotateSection(section, entry);
    // The sealed notices omit source lines that the normal export preflight would inspect.
    const sources = new Map(entry.paths.map(name => [name, inventory.get(sourceEntry(name).oid)]));
    checkSourcePaths(sources);
    for (const [name, bytes] of sources) {
      if (bytes.length > fileLimit) notices.set(name, testContextNotice(exportPath(name), bytes));
    }
  }
  return notices;
}

// Handoff paths and literal strings have different constraints from review exports.
const text = (v) => typeof v === "string" && v.trim().length > 0;
const artifactList = (v) => Array.isArray(v) && v.every(text);
const artifactObject = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
function keys(value, names, label) {
  need(artifactObject(value) && Object.keys(value).length === names.length && names.every((n) => Object.hasOwn(value, n)), `Invalid ${label} schema fields`);
}
const clean = (value) => text(value) && !/[\x00-\x1f\x7f\ud800-\udfff]/.test(value);
const artifactRelative = (p) => clean(p) && !p.includes("\\") && !p.includes(":") && p.split("/").every((part) => part && part !== "." && part !== "..");
function artifactAbsolute(p) {
  need(clean(p) && path.isAbsolute(p) && path.normalize(p) === p, "Unsafe absolute artifact path");
  return p;
}
export { text as artifactText, artifactList, artifactObject, keys as artifactKeys, artifactRelative, artifactAbsolute };

function inventory(inputs) {
  need(artifactObject(inputs) && Object.keys(inputs).length > 0 && Object.entries(inputs).every(([p, h]) => artifactRelative(p) && digest(h)), "Invalid input/output hash inventory");
}
export function validateRequest(r) {
  keys(r, ["schemaVersion", "identity", "outcome", "acceptance", "scope", "nonGoals", "authority", "restrictions", "budget", "stop", "evidenceRoots", "requiredEvidence", "mutablePaths"], "request");
  need(r.schemaVersion === 1, "Unsupported request schema");
  const id = r.identity;
  keys(id, ["attempt", "predecessor", "role", "change", "group", "task", "action", "workspace", "plan", "planDigest", "candidate", "inputs", "implementerSession"], "identity");
  need([id.attempt, id.role, id.change, id.group, id.task, id.action].every(text), "Invalid literal identity types");
  need(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id.attempt) && (id.predecessor === null || (text(id.predecessor) && id.predecessor !== id.attempt)), "Invalid attempt identity");
  need(["implementer", "reviewer", "approach-reviewer"].includes(id.role), "Invalid role");
  need(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id.change) && /^\d+$/.test(id.group) && new RegExp(`^${id.group}\\.\\d+$`).test(id.task) && id.action === id.task, "Invalid native task/action identity");
  artifactAbsolute(id.workspace);
  need((sha(id.plan) && digest(id.planDigest)) || (id.role === "approach-reviewer" && id.plan === null && id.planDigest === null), "Invalid plan identity");
  need(id.role === "reviewer" ? sha(id.candidate) : id.candidate === null, "Invalid candidate identity");
  need(id.role === "reviewer" ? text(id.implementerSession) : id.implementerSession === null, "Missing or invalid explicit implementer session");
  const standalone = id.role === "reviewer" && artifactObject(id.inputs) && Object.keys(id.inputs).length === 0 &&
    id.planDigest === hash(JSON.stringify({ base: id.plan }) + "\n");
  if (!standalone) {
    inventory(id.inputs);
    try { validatePlanningInputs(id.change, id.inputs); }
    catch { validatePlanningInputs(id.change, id.inputs, undefined, true); }
  }
  need(text(r.outcome) && text(r.stop), "Missing outcome/stop");
  for (const field of ["acceptance", "scope", "nonGoals", "restrictions", "evidenceRoots", "requiredEvidence"]) need(artifactList(r[field]) && r[field].length > 0 && new Set(r[field]).size === r[field].length, `Missing or duplicate ${field}`);
  r.evidenceRoots.forEach(artifactAbsolute);
  need(r.requiredEvidence.includes("native.txt") && r.requiredEvidence.includes("lifecycle.jsonl") && r.requiredEvidence.every(artifactRelative), "Missing required native/lifecycle evidence");
  const { authority, budget, restrictions, mutablePaths } = r;
  keys(authority, ["orchestrator", "writer", "authorSession", "approvalReference", "executionReference"], "authority");
  need(Object.entries(authority).every(([k, v]) => k === "approvalReference" && id.role === "approach-reviewer" ? v === null || text(v) : text(v)) && authority.orchestrator === authority.writer, "Missing authority or conflicting writer");
  keys(budget, ["limit", "unit"], "budget");
  need(Number.isSafeInteger(budget.limit) && budget.limit > 0 && text(budget.unit), "Invalid finite budget");
  need(["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers"].every((p) => restrictions.includes(p)), "Missing worker restrictions");
  need(Array.isArray(mutablePaths) && new Set(mutablePaths).size === mutablePaths.length && mutablePaths.every((p) =>
    artifactRelative(p) && !p.split("/").some((part) => part.toLowerCase() === ".git") && !Object.hasOwn(id.inputs, p) &&
    !p.startsWith("openspec/changes/") && p !== "openspec/config.yaml"), "Unsafe mutable output path");
  if (id.role !== "implementer") need(mutablePaths.length === 0 && restrictions.includes("read-only"), "Reviewer must remain read-only");
}

// Retained parent bindings and zero-waiver disposition checks.
export const sameFields = (left, right, names) => names.every((name) => left[name] === right[name]);
export const equalFields = (left, right, names) => names.every((name) => equal(left[name], right[name]));

export function checkLocalFixBinding(prior, request) {
  const fix = request.snapshot.localFix;
  const w = request.worker;
  const p = prior.worker;
  need(prior.mode === "candidate" && prior.reviewProtocol === "incremental-v1" && !prior.packetRetry &&
    !prior.snapshot.localFix && prior.snapshot.target === fix.parent &&
    sameFields(prior.snapshot, request.snapshot, ["plan", "planDigest"]) && equal(prior.policy, request.policy) &&
    sameFields(p.identity, w.identity, ["workspace", "change", "group", "task", "action"]) &&
    equal(p.identity.inputs, w.identity.inputs) && equalFields(p, w, ["authority", "scope", "acceptance", "outcome", "nonGoals"]) &&
    equal(prior.fileAcceptance, request.fileAcceptance) &&
    p.evidenceRoots.includes(fix.parentDirectory), "Local fix parent review binding differs");
}

export function checkLocalFixFindings(verified, declaration, session) {
  const findings = verified.result?.findings;
  need(verified.phase === "complete" && verified.proofComplete === true && verified.result?.verdict === "findings" &&
    Array.isArray(findings) && findings.length >= 1 && findings.length <= 2 && findings.every((finding) => finding.severity === "low") &&
    verified.result.coverageLimitations.length === 0 &&
    equal(declaration.dispositions.map(({ finding }) => finding), findings) &&
    !verified.sessions.includes(session) &&
    !verified.replay.observations.some((item) => item.nativeSession === session),
  "Local fix parent findings, disposition or zero-waiver coverage are unproved");
}

export function checkCitationScope(old, bytes, request) {
  const { citationPrior: prior, plan, planDigest, base } = request.snapshot;
  const { change } = request.worker.identity;
  const policyScope = ({ finishReference, ...policy } = {}) => policy;
  need(bytes.equals(jsonBytes(old)) && hash(bytes) === prior.requestSha256 && old.mode === "candidate" &&
    old.worker.identity.change === change && old.snapshot.plan === plan && old.snapshot.planDigest === planDigest &&
    old.snapshot.base === base &&
    equal(policyScope(old.policy), policyScope(request.policy)) && old.standalone === request.standalone &&
    !old.packetRetry && !old.snapshot.localFix, "Citation predecessor differs from the original review scope");
}

// Reconstruct the public response only after checking the sealed inventory.
export const optional = (key, value) => value ? { [key]: value } : {};

export function nativeReviewReport(reports, concurrency) {
  return reports.length
    ? Buffer.from(reports.map(({ index, report }) => concurrency === 1 && reports.length === 1 ? report :
      `Packet ${index}\n${report}`).join("\n\n") + "\n")
    : Buffer.from("No extracted native report. See the retained raw captures.\n");
}

export function legacyReplayResult(entries, request, status, reconstructed) {
  need(equal(entries.toSorted(), ["raw", "status.json", "request.md", "result.json",
    ...Object.keys(reconstructed.files)].sort()), "Handover inventory mismatch");
  return {
    phase: status.phase, ...optional("rejection", status.rejection), result: reconstructed.result, sessions: status.sessions, deliveryAccepted: false,
    ...(request.mode === "approach" && reconstructed.observed.phase === "complete"
      ? { approach: reconstructed.observed.receipts[0].admission } : {}),
  };
}

export function directReplayResult(entries, replay, internal) {
  need(equal(entries.toSorted(), ["request.md", "result.json", "status.json", "raw", ...Object.keys(replay.files)].sort()),
    "Direct-CLI evidence inventory or disposition differs");
  const { phase, coverage, proof, sessions, result, approach, reviewerExecution, citations } = replay;
  return { phase, transport: "direct-cli", coverage, ...proof, sessions,
    ...optional("rejection", replay.failure?.rejection),
    result, ...optional("approach", approach), deliveryAccepted: false,
    ...optional("reviewerExecution", reviewerExecution),
    ...(citations?.pending.length ? { citationWarnings: citations.pending.map(({ warning }) => warning) } : {}),
    ...(internal ? { replay } : {}) };
}

// Git snapshot and change inventory validation.
export const changedPathsBetween = (before, after) => [...new Set([...before.keys(), ...after.keys()])].filter((name) => {
  const left = before.get(name);
  const right = after.get(name);
  return left?.oid !== right?.oid || left?.mode !== right?.mode;
});

export function cacheableGit(args) {
  const [command, flag, first, second] = args;
  if (command === "ls-tree") { const i = args.indexOf("--full-tree"); return i > 0 && sha(args[i + 1]); }
  if (command === "rev-parse" && flag === "--verify" && args.length === 3) return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{commit\}$/.test(first);
  if (command === "merge-base" && flag === "--is-ancestor" && args.length === 4) return sha(first) && sha(second);
  if (command === "rev-list" && args.length === 5 &&
      ["--parents -n 1", "-n 1 --parents"].includes(args.slice(1, 4).join(" "))) return sha(args[4]);
  return false;
}

export function exportable(name, change) {
  const prefix = planningPrefix(change);
  if (name.startsWith(prefix)) return customPlanningPath(name.slice(prefix.length));
  const archive = /^openspec\/changes\/archive\/\d{4}-\d{2}-\d{2}-([^/]+)\/(.+)$/.exec(name);
  return !archive || archive[1] !== change || customPlanningPath(archive[2]);
}

export function parseWorktreeRoots(workspace, common, listing, windows) {
  need(listing.endsWith("\0\0"), "Invalid Git worktree listing");
  const roots = new Set([workspace, common]);
  for (const record of listing.slice(0, -2).split("\0\0")) {
    const [header] = record.split("\0", 1);
    need(header.startsWith("worktree "), "Invalid Git worktree header");
    const name = header.slice("worktree ".length);
    const checkout = windows ? name.replaceAll("/", "\\") : name;
    need(absolute(checkout), "Invalid Git worktree path");
    roots.add(checkout);
  }
  return [...roots];
}

export function parseReviewTree(entries, complete, paths) {
  const result = new Map();
  for (const entry of entries) {
    const match = /^(\d{6}) (blob|commit) ([a-f0-9]+)\t([^\n]+)$/.exec(entry);
    need(match && sha(match[3]), "Invalid Git tree entry");
    const [, mode, , oid, file] = match;
    need(!result.has(file), "Duplicate Git review path");
    if (!complete || paths.some(name => file === name || file.startsWith(name + "/"))) result.set(file, { mode, oid });
  }
  return result;
}

export function reviewDiffFilters(oldTree, newTree, change) {
  const excluded = change ? changedPathsBetween(oldTree, newTree).filter((name) => !exportable(name, change)) : [];
  need(excluded.length <= 512 && excluded.reduce((n, name) => n + Buffer.byteLength(name) + 20, 0) <= 64 * 1024,
    "Excluded review diff inventory exceeds the bound");
  return excluded.length ? [".", ...excluded.map((name) => ":(exclude,literal)" + name)] : [];
}

export function parseReviewDiff(raw, oldTree, newTree) {
  const entries = [];
  for (let i = 0; i < raw.length - 1;) {
    const header = /^:[0-7]{6} [0-7]{6} [a-f0-9]+ [a-f0-9]+ ([AMDRT])\d*$/.exec(raw[i++]);
    need(header, "Unsupported diff entry");
    const status = header[1];
    const before = raw[i++];
    const after = status === "R" ? raw[i++] : before;
    need(relative(before) && relative(after), "Unsafe changed path");
    entries.push({ status, before, after, paths: [
      ...(status === "A" ? [] : [`base/${before}`]),
      ...(status === "D" ? [] : [`target/${after}`]),
    ] });
    need((status === "A" || oldTree.has(before)) && (status === "D" || newTree.has(after)), "Diff tree mismatch");
  }
  return entries;
}

// Terminal usage and session validation.
const eventType = (type) => (event) => event.type === type;
export const codexThread = (events) => {
  const started = events.filter(eventType("thread.started"));
  return started.length === 1 && events[0] === started[0];
};
export const nonnegativeInteger = (value) => Number.isSafeInteger(value) && value >= 0;

const telemetryLines = (stdout) =>
  new TextDecoder("utf-8", { fatal: true }).decode(stdout).trimEnd().split(/\r?\n/);

export function extractCostTelemetry(stdout, format, maxBudgetUsd, session) {
  const malformed = { state: "malformed" };
  const absent = { state: "absent" };
  if (format !== "claude-read") return absent;
  let lines;
  try { lines = telemetryLines(stdout); }
  catch { return absent; }
  let result;
  for (const line of lines) {
    let event;
    try { event = parseStrictJson(Buffer.from(line)); }
    catch { if (line.includes('"total_cost_usd"')) return malformed; continue; }
    if (event?.type !== "result") continue;
    if (result) return malformed;
    result = { event, line };
  }
  if (!result || !Object.hasOwn(result.event, "total_cost_usd")) return absent;
  const { event, line } = result;
  const match = /"total_cost_usd"\s*:\s*([^,}\s]+)/.exec(line);
  const value = event.total_cost_usd;
  if (event.session_id !== session || !match || !/^\d+(?:\.\d+)?$/.test(match[1]) ||
      typeof value !== "number" || !Number.isFinite(value) || Number(match[1]) !== value ||
      value < 0) return malformed;
  let maxPacketMicros;
  try { maxPacketMicros = usdMicros(maxBudgetUsd); } catch { return malformed; }
  if (event.subtype === "error_max_budget_usd" && value >= maxBudgetUsd) return { state: "present", usdMicros: maxPacketMicros };
  if (value > maxBudgetUsd) return malformed;
  const cost = Math.min(Math.ceil(value * 1_000_000), maxPacketMicros);
  return Number.isSafeInteger(cost) ? { state: "present", usdMicros: cost } : malformed;
}

// Only terminal usage from supported, settled native streams can reduce a hold.
export function extractTokenTelemetry(stdout, format, session) {
  const absent = { state: "absent" };
  const malformed = { state: "malformed" };
  if (!["codex-json", "claude-read"].includes(format) || !stdout.length) return absent;
  let events;
  try {
    events = telemetryLines(stdout)
      .map((line) => parseStrictJson(Buffer.from(line)));
  } catch { return malformed; }
  if (events.some((event) => !event || typeof event !== "object")) return malformed;
  const codex = format === "codex-json";
  const terminalType = codex ? "turn.completed" : "result";
  const terminal = events.filter(({ type }) => type === terminalType);
  if (!terminal.length) return absent;
  if (terminal.length !== 1 || terminal[0] !== events.at(-1)) return malformed;
  const event = terminal[0];
  const nativeSession = codex ? events[0].thread_id : session;
  if (codex ? !codexThread(events) || (typeof nativeSession !== "string" || !nativeSession.trim()) : event.session_id !== session) return malformed;
  if (!Object.hasOwn(event, "usage")) return absent;
  const usage = event.usage;
  if (!usage || Object.getPrototypeOf(usage) !== Object.prototype) return malformed;
  const { input_tokens, output_tokens } = usage;
  const tokenKeys = codex ? ["cached_input_tokens", "reasoning_output_tokens"] :
    ["cache_read_input_tokens", "cache_creation_input_tokens"];
  if (![input_tokens, output_tokens].every(nonnegativeInteger) ||
    !tokenKeys.every((key) => !Object.hasOwn(usage, key) || nonnegativeInteger(usage[key]))) return malformed;
  const [cached, extra] = tokenKeys.map((key) => usage[key] ?? 0);
  const reasoning = codex ? extra : 0;
  const input = codex ? input_tokens : input_tokens + cached + extra;
  const output = output_tokens - reasoning;
  if (!nonnegativeInteger(output) || !nonnegativeInteger(input + output + reasoning) ||
      codex && cached > input) return malformed;
  return { state: "present", format, nativeSession, sha256: hash(jsonBytes({ nativeSession, event })), input, output, reasoning };
}

export const exportPath = (name) => name.slice(name.indexOf("/") + 1);
export const bytesIn = (files, paths, initial = 0) => paths.reduce((total, name) => total + files.get(name).length, initial);

export function reviewManifest(request, files, packets, deduplicatedAttachments, custom) {
  const { worker: w, mode, fileAcceptance, reviewProtocol } = request;
  for (const entry of fileAcceptance ?? []) {
    need(packets[entry.packet - 1]?.paths.some((name) =>
      ["base/", "target/", "plan/"].some((prefix) => name === prefix + entry.path)),
    "File-specific acceptance is outside its packet");
  }
  if (packets.length > 1 && (custom || fileAcceptance)) {
    const reviewedPaths = new Set(packets.flatMap(({ paths }) => paths.filter((name) => /^(?:base|target|plan)\//.test(name))
      .map(exportPath)));
    need(w.acceptance.every((criterion) => criterion.split(/[^a-zA-Z0-9_./@+-]+/).every((token) => !reviewedPaths.has(token))),
      "File-specific acceptance must name an applicable packet, not global acceptance");
  }
  const manifest = { schemaVersion: 1, mode, requestSha256: hash(jsonBytes(request)),
    ...(mode === "candidate" ? { deduplicatedAttachments } : {}),
    ...(reviewProtocol ? { reviewProtocol } : {}),
    files: [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([name, bytes]) => ({ name, bytes: bytes.length, sha256: hash(bytes) })), packets };
  need(packets.every(({ paths }) => paths.length <= 96 && bytesIn(files, paths) <= 512 * 1024),
    "Whole packet Read budget exceeded");
  return { manifest, files };
}

export const count = (value) => Number.isSafeInteger(value) && value >= 0;
export const list = (value) => Array.isArray(value) && value.length > 0 && value.every(text);
export const sameInputs = (a, b) => a && b && JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

export function planningCorrection({ change, operatorRecovery, phase, candidate, goal, frozen, finding, currentInputs, authorizedPaths, cumulativeCycles, repeated, contradictory, cycleAuthorization }) {
  const result = { action: "operator-disposition", goal, cumulativeCycles, finding: { ...structuredClone(finding), blocking: true } };
  if (!text(goal) || frozen !== false || finding?.classification !== "routine" || !text(finding.id) ||
      !sameInputs(finding.inputs, currentInputs) || !text(finding.evidence)) return result;
  let ceiling;
  try { ceiling = sharedCorrectionLimit(operatorRecovery, change, phase, currentInputs, cumulativeCycles, candidate); }
  catch { return result; }
  if (repeated !== false || contradictory !== false ||
      (cumulativeCycles !== null && (!count(cumulativeCycles) || cumulativeCycles >= ceiling))) return result;
  if (finding.disposition === "unfounded" && text(finding.reason)) {
    return { ...result, action: "retain-unfounded", finding: { ...result.finding, blocking: false } };
  }
  if (!text(finding.remedy) || !list(finding.paths) || !Array.isArray(authorizedPaths) ||
      !finding.paths.every((name) => authorizedPaths.includes(name))) return result;
  if (cumulativeCycles === null) {
    if (cycleAuthorization?.verified !== true || !text(cycleAuthorization.reference) ||
        cycleAuthorization.findingId !== finding.id || !sameInputs(cycleAuthorization.inputs, currentInputs)) return result;
  }
  return { ...result, action: "apply-validate-review", cumulativeCycles: cumulativeCycles === null ? null : cumulativeCycles + 1,
    cycleAuthorization: cumulativeCycles === null ? structuredClone(cycleAuthorization) : null };
}

export function evidenceForReport(format, { nativeSession: session, model, provider, messageId, answer }) {
  switch (format) {
    case "text":
      return [{ report: answer }];
    case "codex-json":
      return [{ type: "thread.started", thread_id: session },
        { type: "item.completed", item: { type: "agent_message", text: answer } }, { type: "turn.completed" }];
    case "hermes-json":
      return [{ type: "system", subtype: "init", session_id: session, model },
        { type: "result", session_id: session, exit_code: 0, text: answer }];
    case "agy-json": {
      const conversation = { conversation_id: session };
      return [{ event: "init", ...conversation, init: { cwd: "/review", permission_mode: "strict", model } },
        { event: "step_update", step_update: { ...conversation, step_type: "agent_response", state: "DONE", text_delta: answer } },
        { event: "result", result: { ...conversation, status: "SUCCESS", num_turns: 1, response: answer } }];
    }
    case "pi-json":
      return [{ type: "session", id: session, cwd: "/review" },
        { type: "message_end", message: { role: "assistant", stopReason: "stop", model, provider, content: [{ type: "text", text: answer }] } },
        { type: "agent_settled", aborted: false }];
    case "opencode-json":
      return [{ type: "text", sessionID: session, part: { messageID: messageId, text: answer } },
        { type: "step_finish", sessionID: session, part: { messageID: messageId, reason: "stop" } }];
  }
}

export function boundModel(observed, model) {
  return observed.model === undefined || observed.model === model ||
    (observed.provider !== undefined && `${observed.provider}/${observed.model}` === model);
}

export function packetIdentity(prepared, index, session) {
  const packet = prepared.manifest.packets[index];
  const inventory = new Map(prepared.manifest.files.map((entry) => [entry.name, entry]));
  return { session, inventorySha256: hash(jsonBytes(packet.paths.map((name) => inventory.get(name)))) };
}

export function packetBytes(prepared, index) {
  return new Map(prepared.manifest.packets[index].paths.map((name) => [name, prepared.files.get(name)]));
}

export function claudeReadTurnBytes(files) {
  let total = 0;
  for (const [name, bytes] of files) {
    const filePath = "/review/" + name;
    const content = utf8(bytes);
    const lines = content.split("\n");
    const width = Math.max(6, String(lines.length).length);
    const numbered = lines.map((line, index) => String(index + 1).padStart(width) + "\t" + line).join("\n");
    const id = "toolu_" + "0".repeat(64);
    total += Buffer.byteLength(JSON.stringify([
      { role: "assistant", content: [{ type: "tool_use", id, name: "Read", input: { file_path: filePath } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: numbered }],
        tool_use_result: { type: "text", file: { filePath, content, startLine: 1, numLines: lines.length, totalLines: lines.length } } },
    ]));
  }
  return total;
}

export function localFixInputs(request, oldTree, newTree, entries, diff, files, parents, { fixPaths, fixPostimages, text }) {
  const { snapshot: { target, plan, localFix: { parent, impacted, declaration: attachment } }, worker: w } = request;
  const { change } = w.identity;
  need(equal(parents, [target, parent]), "Local fix is not a direct child of its reviewed parent");
  const names = fixPaths(w, oldTree, newTree, entries, impacted,
    "Local fix changed an unapproved path, mode, topology or more than three files",
    "Local fix impacted inventory conflicts with the diff");
  const declaration = parseStrictJson(files.get("context/" + attachment));
  fields(declaration, ["schemaVersion", "change", "plan", "parent", "head", "files", "edges", "impacted", "postimages", "dispositions"], "local fix declaration");
  const { schemaVersion, dispositions, head, edges, postimages } = declaration;
  need(schemaVersion === 1 && declaration.change === change && declaration.plan === plan &&
    declaration.parent === parent && head === target && equal(declaration.files, names) &&
    equal(edges, [{ revision: target, files: names, patch: diff }]) && equal(declaration.impacted, impacted) &&
    equal(postimages, fixPostimages(names, impacted, newTree)) &&
    Array.isArray(dispositions) && dispositions.length >= 1 && dispositions.length <= 2 &&
    dispositions.every((item) => {
      fields(item, ["finding", "disposition", "evidence"], "local fix disposition");
      return item.disposition === "fixed" && text(item.evidence);
    }), "Local fix declaration, postimages or dispositions differ from the packet");
  return declaration;
}
