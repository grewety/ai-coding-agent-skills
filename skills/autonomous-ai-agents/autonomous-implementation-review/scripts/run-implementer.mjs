#!/usr/bin/env node
import { writeSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { hashBytes as hash, parseStrictJson } from "./agent-configuration.mjs";
import { usdMicros } from "./low-touch-policy.mjs";
import { customPlanningPath } from "./planning-inventory.mjs";
import { absolute, fields, jsonBytes, planningPrefix, relative, sha } from "./review-schemas.mjs";
import { need } from "./role-config.mjs";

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
