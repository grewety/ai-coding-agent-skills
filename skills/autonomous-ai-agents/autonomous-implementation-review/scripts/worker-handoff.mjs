import os from "node:os";
import { privatePath, recordsPath, renameRecordsFile, requireLongPaths, scratchQuarantine } from "./agent-configuration.mjs";
import { absolute as reviewAbsolute, fileLimit, git, jsonBytes as reviewJsonBytes, parseStrictJson, relative as reviewRelative, reviewRepositoryRoots, separate, utf8, verifiedGitRoot } from "./review-inputs.mjs";
import { validatePlanningInputs } from "./planning-inventory.mjs";
// Adapter-only local artifact I/O. No launch, task updates, cleanup or authority service.
// Callers must provide independently retained bindings and protected publisher roots.
import { createHash, randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, open, link, realpath, statfs, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const reviewSnapshots = new AsyncLocalStorage();

export function withReviewGitSnapshot(operation) {
  if (reviewSnapshots.getStore()) return operation();
  const snapshot = { roots: new Map(), reads: new Map(), bytes: 0 };
  return reviewSnapshots.run(snapshot, async () => {
    try { return await operation(); }
    finally { snapshot.roots.clear(); snapshot.reads.clear(); snapshot.bytes = 0; }
  });
}

export const reviewGitRoots = () => reviewSnapshots.getStore()?.roots;

export function snapshotGitBytes(key, bytes) {
  const snapshot = reviewSnapshots.getStore();
  if (!snapshot || !key) return;
  const { reads } = snapshot;
  const previous = reads.get(key);
  if (bytes === undefined) return previous && Buffer.from(previous);
  const charge = Buffer.byteLength(key) + bytes.length;
  if (charge > 32 * 1024 * 1024) return;
  if (previous) snapshot.bytes -= Buffer.byteLength(key) + previous.length;
  reads.delete(key);
  reads.set(key, Buffer.from(bytes));
  snapshot.bytes += charge;
  while (reads.size > 4096 || snapshot.bytes > 32 * 1024 * 1024) {
    const [oldest, value] = reads.entries().next().value;
    snapshot.bytes -= Buffer.byteLength(oldest) + value.length;
    reads.delete(oldest);
  }
}

export function readReviewBlobBatch(requests, format, run, recheck, byteLimit) {
  const oidLength = format === "sha1" ? 40 : format === "sha256" ? 64 : 0;
  const requireBatch = (condition, message) => { if (!condition) throw new Error(message); };
  const results = new Map();
  let remaining = byteLimit;
  requireBatch(remaining >= 0, "Export byte or file limit exceeded");
  const oidPattern = /^[0-9a-f]+$/;
  for (const [oid, limit] of requests) {
    requireBatch(oid.length === oidLength && oidPattern.test(oid) && Number.isSafeInteger(limit) &&
      limit >= 0,
      "Expected bounded literal Git blob identity");
  }
  const oids = [...requests.keys()];
  for (let start = 0; start < oids.length; start += 512) {
    const chunk = oids.slice(start, start + 512);
    recheck();
    const headers = run("--batch-check", Buffer.from(chunk.join("\n") + "\n"), chunk.length * 128);
    let offset = 0;
    let total = 0;
    const inventory = chunk.map(oid => {
      const end = headers.indexOf(10, offset);
      requireBatch(end >= offset && end - offset < 128, "Malformed Git batch inventory");
      const line = headers.subarray(offset, end);
      offset = end + 1;
      const match = /^([0-9a-f]+) blob (0|[1-9][0-9]*)$/.exec(line.toString("latin1"));
      requireBatch(match?.[1] === oid && match[0].length === line.length, "Invalid Git batch object");
      const size = Number(match[2]);
      requireBatch(Number.isSafeInteger(size) && size <= requests.get(oid), "Whole-file export limit exceeded");
      remaining -= size;
      requireBatch(remaining >= 0, "Export byte or file limit exceeded");
      total += size;
      return { oid, size, line };
    });
    requireBatch(offset === headers.length, "Unexpected Git batch inventory");
    recheck();
    const body = run("--batch", Buffer.from(chunk.join("\n") + "\n"), total + chunk.length * 128);
    recheck();
    let position = 0;
    for (const { oid, size, line } of inventory) {
      const end = position + line.length;
      requireBatch(body.subarray(position, end).equals(line) && body[end] === 10, "Invalid Git batch body header");
      const bytes = body.subarray(end + 1, end + 1 + size);
      position = end + 1 + size;
      requireBatch(body[position++] === 10, "Incomplete Git batch object");
      requireBatch(createHash(format).update(`blob ${size}\0`).update(bytes).digest("hex") === oid,
        "Git batch object content differs");
      results.set(oid, Buffer.from(bytes));
    }
    requireBatch(position === body.length, "Unexpected Git batch output");
  }
  return results;
}

const need = (ok, message) => { if (!ok) throw new Error(message); };
const text = (v) => typeof v === "string" && v.trim().length > 0;
const list = (v) => Array.isArray(v) && v.every(text);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const digest = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const sha = (v) => typeof v === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
const plain = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
function keys(value, names, label) {
  need(plain(value) && Object.keys(value).length === names.length && names.every((n) => Object.hasOwn(value, n)), `Invalid ${label} schema fields`);
}
const canonical = (v) => JSON.stringify(v, (_, value) => plain(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b, "en"))) : value);
const same = (a, b) => canonical(a) === canonical(b);
function freeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function clean(value) {
  if (!text(value)) return false;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127 || (code >= 0xd800 && code <= 0xdfff)) return false;
  }
  return true;
}
const relative = (p) => clean(p) && !p.includes("\\") && !p.includes(":") && p.split("/").every((part) => part && part !== "." && part !== "..");
function absolute(p) {
  need(clean(p) && path.isAbsolute(p) && path.normalize(p) === p, "Unsafe absolute artifact path");
  return p;
}
const within = (root, target) => target === root || (!path.relative(root, target).startsWith(`..${path.sep}`) && path.relative(root, target) !== ".." && !path.isAbsolute(path.relative(root, target)));
export async function safePath(p, leafMayBeAbsent = false) {
  absolute(p);
  const parts = p.slice(path.parse(p).root.length).split(path.sep).filter(Boolean);
  let current = path.parse(p).root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let stat;
    try { stat = await lstat(current); } catch (error) {
      if (error.code === "ENOENT" && leafMayBeAbsent && i === parts.length - 1) return;
      throw error;
    }
    need(!stat.isSymbolicLink(), "Unsafe symlink artifact path");
    if (i < parts.length - 1) need(stat.isDirectory(), "Unsafe artifact ancestor");
  }
}
function inventory(inputs) {
  need(plain(inputs) && Object.keys(inputs).length > 0 && Object.entries(inputs).every(([p, h]) => relative(p) && digest(h)), "Invalid input/output hash inventory");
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
  absolute(id.workspace);
  need((sha(id.plan) && digest(id.planDigest)) || (id.role === "approach-reviewer" && id.plan === null && id.planDigest === null), "Invalid plan identity");
  need(id.role === "reviewer" ? sha(id.candidate) : id.candidate === null, "Invalid candidate identity");
  need(id.role === "reviewer" ? text(id.implementerSession) : id.implementerSession === null, "Missing or invalid explicit implementer session");
  const standalone = id.role === "reviewer" && plain(id.inputs) && Object.keys(id.inputs).length === 0 &&
    id.planDigest === hash(JSON.stringify({ base: id.plan }) + "\n");
  if (!standalone) {
    inventory(id.inputs);
    try { validatePlanningInputs(id.change, id.inputs); }
    catch { validatePlanningInputs(id.change, id.inputs, undefined, true); }
  }
  need(text(r.outcome) && text(r.stop), "Missing outcome/stop");
  for (const field of ["acceptance", "scope", "nonGoals", "restrictions", "evidenceRoots", "requiredEvidence"]) need(list(r[field]) && r[field].length > 0 && new Set(r[field]).size === r[field].length, `Missing or duplicate ${field}`);
  r.evidenceRoots.forEach(absolute);
  need(r.requiredEvidence.includes("native.txt") && r.requiredEvidence.includes("lifecycle.jsonl") && r.requiredEvidence.every(relative), "Missing required native/lifecycle evidence");
  keys(r.authority, ["orchestrator", "writer", "authorSession", "approvalReference", "executionReference"], "authority");
  need(Object.entries(r.authority).every(([k, v]) => k === "approvalReference" && id.role === "approach-reviewer" ? v === null || text(v) : text(v)) && r.authority.orchestrator === r.authority.writer, "Missing authority or conflicting writer");
  keys(r.budget, ["limit", "unit"], "budget");
  need(Number.isSafeInteger(r.budget.limit) && r.budget.limit > 0 && text(r.budget.unit), "Invalid finite budget");
  need(["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers"].every((p) => r.restrictions.includes(p)), "Missing worker restrictions");
  need(Array.isArray(r.mutablePaths) && new Set(r.mutablePaths).size === r.mutablePaths.length && r.mutablePaths.every((p) =>
    relative(p) && !p.split("/").some((part) => part.toLowerCase() === ".git") && !Object.hasOwn(id.inputs, p) &&
    !p.startsWith("openspec/changes/") && p !== "openspec/config.yaml"), "Unsafe mutable output path");
  if (id.role !== "implementer") need(r.mutablePaths.length === 0 && r.restrictions.includes("read-only"), "Reviewer must remain read-only");
}
export const requestBytes = (request) => Buffer.from(`# Worker request\n\n\`\`\`json\n${canonical(request)}\n\`\`\`\n`);
const jsonBytes = (value) => Buffer.from(canonical(value) + "\n");
export async function readClosed(p, maxBytes = 64 * 1024 * 1024, sealed = false) {
  await safePath(p);
  const handle = await open(p, constants.O_RDONLY | constants.O_NONBLOCK | (constants.O_NOFOLLOW ?? 0));
  try {
    const before = await handle.stat();
    need(before.isFile() && before.size <= maxBytes, "Unsafe or oversized artifact");
    if (sealed) need((before.mode & 0o222) === 0 && before.nlink === 1, "Result is not sealed or still has a publication alias");
    const bounded = Buffer.alloc(before.size + 1);
    let length = 0;
    while (length < bounded.length) {
      const { bytesRead } = await handle.read(bounded, length, bounded.length - length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    const bytes = bounded.subarray(0, length);
    const after = await handle.stat();
    need(bytes.length === before.size && after.size === before.size && after.mtimeMs === before.mtimeMs && after.ctimeMs === before.ctimeMs, "Artifact changed during read");
    return bytes;
  } finally { await handle.close(); }
}
export async function writeClosed(p, bytes, sealed = false) {
  await safePath(p, true);
  need(process.platform === "win32" || Number.isInteger(constants.O_NOFOLLOW), "Exclusive no-follow creation unavailable");
  const handle = await open(p, constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0) | constants.O_WRONLY, 0o600);
  try {
    const stat = await handle.stat();
    need(stat.isFile() && stat.nlink === 1, "Unsafe capture sink");
    await handle.writeFile(bytes);
    if (sealed) await handle.chmod(0o400);
    await handle.sync();
  } finally { await handle.close(); }
}
export async function createAttempt({ directory, request, excludedRoots }) {
  request = structuredClone(request);
  validateRequest(request);
  absolute(directory);
  need(Array.isArray(excludedRoots) && excludedRoots.includes(request.identity.workspace), "Missing excluded workspace roots");
  for (const root of excludedRoots) {
    absolute(root);
    need(!within(root, directory) && !within(directory, root), "Attempt overlaps repository/profile/worker scratch");
  }
  need(request.evidenceRoots.includes(directory), "Attempt must be a declared evidence root");
  for (const root of request.evidenceRoots) {
    need(!excludedRoots.some((excluded) => within(excluded, root) || within(root, excluded)), "Evidence root overlaps excluded root");
    if (root !== directory) await safePath(root);
  }
  await safePath(directory, true);
  await mkdir(directory, { mode: 0o700 }); // Deliberately non-recursive and no reuse.
  const bytes = requestBytes(request);
  await writeClosed(path.join(directory, "request.md"), bytes, true);
  return freeze({ directory, request, requestSha256: hash(bytes) });
}
async function checkExpected(expected) {
  validateRequest(expected.request);
  absolute(expected.directory);
  need(digest(expected.requestSha256) && expected.request.evidenceRoots.includes(expected.directory), "Invalid retained request binding");
  const bytes = await readClosed(path.join(expected.directory, "request.md"), undefined, true);
  need(hash(bytes) === expected.requestSha256 && bytes.equals(requestBytes(expected.request)), "Changed or malformed request identity");
}
function descriptor(d, expected) {
  keys(d, ["path", "sha256", "bytes"], "evidence");
  absolute(d.path);
  need(expected.request.evidenceRoots.some((root) => within(root, d.path)) && !["request.md", "result.json"].includes(path.basename(d.path)), "Unsafe evidence reference");
  need(digest(d.sha256) && Number.isSafeInteger(d.bytes) && d.bytes >= 0, "Invalid complete evidence hash/size");
}
// Optional metadata of historical sealed reviewer captures. A Direct-CLI
// object has configurationScope "direct-cli" and cannot carry either field.
export const legacyReviewFields = ["containmentTier", "osDriver"];
export function legacyReviewIdentity(record) {
  if (!legacyReviewFields.some((field) => Object.hasOwn(record, field))) return {};
  const { containmentTier, osDriver } = record;
  need(containmentTier === "a" && osDriver === "linux-bwrap", "Unsupported legacy review transport metadata");
  return { containmentTier, osDriver };
}

function validateResult(result, expected, runtime) {
  keys(result, ["schemaVersion", "identity", "requestSha256", "runtime", "status", "verdict", "nativeVerdict", "findings", "coverageLimitations", "report", "reportKind", "evidence", "outputs", "completion", "nativeReport"], "result");
  need(result.schemaVersion === 1, "Unsupported result schema");
  need(same(result.identity, expected.request.identity) && result.requestSha256 === expected.requestSha256, "Result request/input identity mismatch");
  const tier = legacyReviewIdentity(runtime);
  if (tier.osDriver) need(result.identity.role !== "implementer" && runtime.configurationScope === "contained-review" &&
    ["claude-code", "pi"].includes(runtime.client), "Legacy transport metadata cannot bind this result");
  keys(runtime, [...Object.keys(tier), "adapter", "client", "version", "session", "provider", "model", "configurationSource", "configurationScope", "readOnly"], "runtime");
  need(Object.entries(runtime).every(([k, v]) => k === "readOnly" ? typeof v === "boolean" : text(v)) && same(runtime, result.runtime), "Runtime identity mismatch");
  need(runtime.session !== expected.request.authority.orchestrator && (result.identity.role === "implementer" || runtime.readOnly === true), "Invalid worker/read-only runtime");
  if (result.identity.role !== "implementer") need(runtime.session !== expected.request.authority.authorSession, "Reviewer must be independent of the planning author session");
  if (result.identity.role === "reviewer") need(runtime.session !== expected.request.identity.implementerSession, "Reviewer must be independent of the candidate implementer session");
  need(["completed", "blocked", "failed", "capped", "stopped"].includes(result.status), "Invalid execution status");
  need(["no_findings", "findings", "unavailable", "not_applicable"].includes(result.verdict), "Invalid review verdict");
  need(list(result.coverageLimitations) && Array.isArray(result.findings), "Invalid coverage/findings");
  for (const finding of result.findings) {
    keys(finding, ["severity", "path", "line", "impact", "trigger", "remedy"], "finding");
    need(["critical", "high", "medium", "low"].includes(finding.severity) && relative(finding.path) && Number.isSafeInteger(finding.line) && finding.line > 0 && [finding.impact, finding.trigger, finding.remedy].every(text), "Incomplete finding");
  }
  if (result.status !== "completed") need(result.verdict === "unavailable" && result.nativeVerdict === null && result.findings.length === 0 && result.coverageLimitations.length > 0, "Incomplete attempt cannot claim a verdict");
  else if (result.identity.role === "implementer") need(result.verdict === "not_applicable" && result.nativeVerdict === null && result.findings.length === 0, "Implementer cannot review itself");
  else need((result.verdict === "no_findings" && result.nativeVerdict === "Verdict: No findings" && result.findings.length === 0 && result.coverageLimitations.length === 0) || (result.verdict === "findings" && text(result.nativeVerdict) && result.nativeVerdict !== "Verdict: No findings" && result.findings.length > 0), "Missing complete explicit native review verdict");
  descriptor(result.report, expected);
  need(result.report.path === path.join(expected.directory, "report.md") && result.report.bytes > 0, "Missing complete report");
  need(["native", "adapter-diagnostic"].includes(result.reportKind), "Invalid report kind");
  if (result.reportKind === "adapter-diagnostic") need(result.status !== "completed" && result.nativeReport === null, "Diagnostic cannot be a completion verdict");
  else { descriptor(result.nativeReport, expected); need(result.nativeReport.sha256 === result.report.sha256 && result.nativeReport.bytes === result.report.bytes, "Report is not complete native output"); }
  need(Array.isArray(result.evidence), "Missing evidence inventory");
  const paths = new Set([result.report.path]);
  for (const entry of result.evidence) { descriptor(entry, expected); need(!paths.has(entry.path), "Duplicate evidence reference"); paths.add(entry.path); }
  need(expected.request.requiredEvidence.every((p) => paths.has(path.join(expected.directory, p))), "Missing required evidence capture");
  if (result.nativeReport) need(result.evidence.some((e) => same(e, result.nativeReport)), "Missing original native report capture");
  need(plain(result.outputs) && Object.entries(result.outputs).every(([p, h]) => expected.request.mutablePaths.includes(p) && (digest(h) || h === null)), "Unsafe changed output inventory");
  const end = result.completion;
  if (end?.kind === "exit") {
    keys(end, ["kind", "code", "signal"], "completion");
    need((Number.isSafeInteger(end.code) && end.code >= 0 && end.signal === null) || (end.code === null && text(end.signal)), "Invalid actual process exit");
    if (result.status === "completed") need(end.code === 0, "Failed process cannot claim completion");
  } else {
    keys(end, ["kind", "turn", "evidence"], "completion");
    need(end.kind === "turn-end" && text(end.turn) && result.evidence.some((e) => e.path === end.evidence), "Missing native turn-end evidence");
  }
}
async function verifyFiles(result, expected) {
  for (const d of [result.report, ...result.evidence]) {
    const bytes = await readClosed(d.path, undefined, true);
    need(bytes.length === d.bytes && hash(bytes) === d.sha256, "Missing, changed or truncated evidence");
  }
  if (result.nativeVerdict !== null) {
    const report = await readClosed(result.report.path);
    need(report.toString("utf8").split(/\r?\n/).includes(result.nativeVerdict), "Missing explicit native verdict in complete report");
  }
  const bytes = await readClosed(path.join(expected.directory, "lifecycle.jsonl"));
  need(bytes.at(-1) === 10, "Partial lifecycle capture");
  const events = bytes.toString("utf8").trimEnd().split("\n").map((line) => JSON.parse(line));
  need(events.length > 0 && events.every((e) => e.schemaVersion === 1 && e.attempt === result.identity.attempt && e.session === result.runtime.session && ["launch", "working", "waiting", "resumed", "terminal"].includes(e.event)), "Mismatched lifecycle identity");
  const terminal = events.at(-1);
  need(terminal.event === "terminal" && terminal.status === result.status && same(terminal.completion, result.completion) && events.filter((e) => e.event === "terminal").length === 1, "Missing or mismatched terminal lifecycle observation");
  let waiting = false;
  for (const event of events) {
    if (event.event === "waiting") waiting = true;
    if (event.event === "resumed") { need(waiting && event.decision === "approved", "Unproved native wait resolution"); waiting = false; }
  }
  need(!waiting || result.status !== "completed", "Unresolved native wait cannot complete");
  if (result.completion.kind === "turn-end") {
    const end = JSON.parse((await readClosed(result.completion.evidence)).toString("utf8"));
    need(end.attempt === result.identity.attempt && end.session === result.runtime.session && end.turn === result.completion.turn && end.reportSha256 === result.report.sha256 && end.event === "turn-end", "Native turn-end identity mismatch");
  }
}
export async function publishResult({ expected, runtime, result, files }) {
  // Snapshot all caller-owned values before the first asynchronous operation.
  expected = structuredClone(expected); runtime = structuredClone(runtime); result = structuredClone(result);
  need(plain(files), "Missing finalized captures");
  let total = 0;
  for (const bytes of Object.values(files)) {
    need(bytes instanceof Uint8Array, "Invalid publisher capture bytes");
    total += bytes.byteLength;
    need(bytes.byteLength <= captureLimit && total <= captureAggregateLimit, "Publisher capture limit exceeded");
  }
  files = Object.fromEntries(Object.entries(files).map(([p, bytes]) => [p, Buffer.from(bytes)]));
  validateResult(result, expected, runtime);
  await checkExpected(expected);
  const descriptors = [result.report, ...result.evidence];
  for (const [name, bytes] of Object.entries(files)) {
    need(relative(name) && !name.includes("/"), "Unsafe publisher capture path");
    const p = path.join(expected.directory, name);
    const d = descriptors.find((entry) => entry.path === p);
    need(d && hash(bytes) === d.sha256 && bytes.length === d.bytes, "Unexpected or truncated capture");
  }
  for (const name of ["result.json", ...Object.keys(files)]) {
    const destination = path.join(expected.directory, name);
    await safePath(destination, true);
    try {
      await lstat(destination);
      throw Object.assign(new Error("EEXIST: publisher capture already exists"), { code: "EEXIST" });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  for (const [name, bytes] of Object.entries(files)) await writeClosed(path.join(expected.directory, name), bytes, true);
  await verifyFiles(result, expected);
  await checkExpected(expected);
  const temporary = path.join(expected.directory, `.result-${randomUUID()}.json`);
  await writeClosed(temporary, jsonBytes(result), true);
  // Same-directory hard-link publication is atomic and fails if result.json exists.
  // Seal and close before linking: no writable handle/alias survives publication.
  // A collision retains the sealed staging file without touching the existing result.
  await safePath(path.join(expected.directory, "result.json"), true);
  await link(temporary, path.join(expected.directory, "result.json"));
  await unlink(temporary);
  // Admission fails closed if alias removal failed or the result became writable.
  await readClosed(path.join(expected.directory, "result.json"), undefined, true);
  return { published: true, deliveryAccepted: false };
}
export async function readHandoff({ expected, runtime }) {
  expected = structuredClone(expected); runtime = structuredClone(runtime);
  await checkExpected(expected);
  const bytes = await readClosed(path.join(expected.directory, "result.json"), undefined, true);
  const result = JSON.parse(bytes.toString("utf8"));
  need(bytes.equals(jsonBytes(result)), "Noncanonical or duplicate result schema fields");
  validateResult(result, expected, runtime);
  await verifyFiles(result, expected);
  await checkExpected(expected);
  return freeze({ executionCompleted: result.status === "completed", deliveryAccepted: false, planApproved: false, result });
}

export const captureLimit = 8 * 1024 * 1024;
export const captureAggregateLimit = 32 * 1024 * 1024;

export async function runBoundedWorker(command, args, {
  cwd, env, input = Buffer.alloc(0), timeoutMs = 30000,
  stdoutLimit = 4 * 1024 * 1024, stderrLimit = 1024 * 1024, postLeaderGraceMs = 0,
}) {
  if (process.platform !== "linux" || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600000 ||
      !Number.isSafeInteger(postLeaderGraceMs) || postLeaderGraceMs < 0 || postLeaderGraceMs > 250 ||
      ![stdoutLimit, stderrLimit, input.length].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= captureLimit)) {
    throw new Error("Unavailable or invalid bounded worker supervision");
  }
  const helper = fileURLToPath(new URL("./bounded-worker.py", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = execFile("/usr/bin/python3", ["-I", "-B", helper], {
      env: { PATH: "/usr/bin:/bin" }, encoding: "utf8",
      maxBuffer: Math.ceil((stdoutLimit + stderrLimit) * 4 / 3) + 4096,
    }, (error, output) => {
      if (error) return reject(new Error("Worker supervisor failed without quiescence proof"));
      try {
        const result = JSON.parse(output);
        if (result.error) throw new Error("Worker supervisor unavailable or failed without quiescence proof");
        for (const stream of ["stdout", "stderr"]) result[stream] = Buffer.from(result[stream], "base64");
        resolve(result);
      } catch (err) { reject(err); }
    });
    child.stdin.on("error", () => {}); // The supervisor exit reports a control-channel failure.
    child.stdin.end(JSON.stringify({ argv: [command, ...args], cwd, env, timeoutMs, stdoutLimit, stderrLimit,
      postLeaderGraceMs, input: Buffer.from(input).toString("base64") }));
  });
}

const fdPath = (handle) => `/proc/self/fd/${handle.fd}`;

function openCaptureEntry(parent, name, flags, mode) {
  const parts = name.split("/");
  if (parts.includes("..") || parts.length !== 1 || name === "." || !name) {
    throw new Error("Unsafe transport directory entry");
  }
  return open(path.join(fdPath(parent), name), flags | constants.O_NOFOLLOW, mode);
}

async function openCaptureDirectory(directory) {
  const flags = constants.O_DIRECTORY | constants.O_RDONLY;
  let handle = await open("/", flags | constants.O_NOFOLLOW);
  try {
    // Walk from the filesystem root with one pinned, no-follow lookup per component.
    for (const component of directory.split("/").filter(Boolean)) {
      const parent = handle;
      handle = await openCaptureEntry(parent, component, flags);
      await parent.close();
    }
    return handle;
  } catch (error) {
    await handle.close();
    throw error;
  }
}

async function verifyCaptureBinding(directory, handle) {
  need(await realpath(fdPath(handle)) === directory, "Transport capture directory binding lost");
  const current = await openCaptureDirectory(directory);
  try {
    const [bound, visible] = await Promise.all([handle.stat({ bigint: true }), current.stat({ bigint: true })]);
    need(bound.dev === visible.dev && bound.ino === visible.ino, "Transport capture directory binding lost");
  } finally {
    await current.close();
  }
}

function transportAbsolute(p) {
  need(text(p) && path.isAbsolute(p) && path.normalize(p) === p, "Unsafe absolute path");
  return p;
}

async function canonicalBoundary(target) {
  try {
    return await realpath(target);
  } catch (error) {
    const parent = path.dirname(target);
    if (error.code !== "ENOENT" || parent === target) throw error;
    return path.join(await canonicalBoundary(parent), path.basename(target));
  }
}

export async function withTransportCapture(scratchRoot, protectedRoots, execute) {
  transportAbsolute(scratchRoot);
  need(process.platform === "linux" && Number.isInteger(constants.O_DIRECTORY) &&
    Number.isInteger(constants.O_NOFOLLOW), "Stable transport capture binding unavailable");
  // Linux procfs magic links resolve against the already-open directory descriptor.
  need((await statfs("/proc/self/fd")).type === 0x9fa0, "Stable transport capture binding unavailable");
  const scratch = await openCaptureDirectory(scratchRoot);
  try {
    for (const root of protectedRoots) {
      const canonical = await canonicalBoundary(transportAbsolute(root));
      need([root, canonical].every((candidate) => !within(candidate, scratchRoot) && !within(scratchRoot, candidate)),
        "Transport scratch overlaps a protected root");
    }
    await verifyCaptureBinding(scratchRoot, scratch);
    const created = await mkdtemp(path.join(fdPath(scratch), "transport-"));
    const entryName = path.basename(created);
    const directory = path.join(scratchRoot, entryName);
    const handle = await openCaptureEntry(scratch, entryName, constants.O_RDONLY | constants.O_DIRECTORY);
    try {
      const verify = () => verifyCaptureBinding(directory, handle);
      await verify();
      const write = async (target, bytes) => {
        const name = path.basename(target);
        need(target === path.join(directory, name) && name !== "." && name !== "..", "Unsafe transport capture target");
        await verify();
        const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL;
        const file = await openCaptureEntry(handle, name, flags, 0o400);
        try {
          const entry = await file.stat();
          need(entry.isFile() && entry.nlink === 1, "Unsafe transport capture sink");
          let offset = 0;
          while (offset < bytes.length) {
            const { bytesWritten } = await file.write(bytes, offset, bytes.length - offset, offset);
            need(bytesWritten > 0, "Incomplete transport capture write");
            offset += bytesWritten;
          }
          await file.sync();
        } finally {
          await file.close();
        }
      };
      return await execute({ directory, verify, write });
    } finally {
      await handle.close();
    }
  } finally {
    await scratch.close();
  }
}

// The destination is part of the independently pinned request; this helper
// never rewrites that request or reuses an unidentified directory.
export async function autoDetachedWorkspace(request, source, layout) {
  const workspace = request.worker.identity.workspace, change = request.worker.identity.change;
  const target = request.snapshot.target, parent = path.dirname(workspace);
  need(request.mode === "candidate" && reviewAbsolute(source) && reviewAbsolute(workspace) && /^[a-f0-9]{40}$/.test(target) &&
    separate(source, workspace) && request.worker.evidenceRoots.every((p) => separate(p, workspace)), "Invalid automatic workspace identity");
  const managed = layout && parent === layout.worktrees && path.basename(workspace) === change + "-candidate";
  await verifiedGitRoot(source);
  if (managed) recordsPath(parent, { create: true, privateDirectory: true });
  await safePath(parent);
  const parentInfo = await lstat(parent);
  need(parentInfo.isDirectory() && ownerPrivate(parent, parentInfo) && (process.platform === "win32" || (parentInfo.mode & 0o777) === 0o700) &&
    reviewRepositoryRoots(source).every((root) => separate(root, workspace)), "Automatic workspace parent or separation is unsafe");
  need(utf8(git(source, "rev-parse", "--verify", target + "^{commit}")).trim() === target, "Candidate commit is unavailable");
  const marker = path.join(parent, "." + path.basename(workspace) + ".auto-detached.json");
  let existing;
  try { existing = await lstat(workspace); } catch (error) { if (error.code !== "ENOENT") throw error; }
  if (existing) {
    await safePath(workspace); await safePath(marker);
    const markerInfo = await lstat(marker), saved = parseStrictJson(await readClosed(marker, 65536));
    need(existing.isDirectory() && ownerPrivate(workspace, existing) && markerInfo.isFile() && markerInfo.nlink === 1 && ownerPrivate(marker, markerInfo) &&
      saved.workspace === workspace && saved.source === source && saved.change === change &&
      saved.device === String(existing.dev) && saved.inode === String(existing.ino) && /^[a-f0-9]{40}$/.test(saved.target) &&
      saved.attachments && Object.getPrototypeOf(saved.attachments) === Object.prototype &&
      Object.entries(saved.attachments).every(([name, sha]) => reviewRelative(name) && /^[a-f0-9]{64}$/.test(sha)),
    "Superseded workspace ownership or identity is unverified");
    await verifiedGitRoot(workspace);
    need((await lstat(path.join(workspace, ".git"))).isDirectory() &&
      utf8(git(workspace, "rev-parse", "HEAD")).trim() === saved.target &&
      utf8(git(workspace, "branch", "--show-current")).trim() === "", "Superseded workspace is not detached");
    const status = utf8(git(workspace, "--no-optional-locks", "status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored"));
    const rows = status ? status.split("\0").filter(Boolean) : [];
    need(rows.every((row) => row.startsWith("?? ") && Object.hasOwn(saved.attachments, row.slice(3))) &&
      rows.length === Object.keys(saved.attachments).length, "Superseded workspace contains unowned changes");
    for (const [name, expected] of Object.entries(saved.attachments))
      need(hash(await readClosed(path.join(workspace, name), fileLimit)) === expected, "Superseded attachment changed");
    const trash = managed ? await scratchQuarantine(layout.trash, change) : path.join(parent, "openspec-trash");
    try { await mkdir(trash, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; }
    await safePath(trash); const trashInfo = await lstat(trash);
    need(trashInfo.isDirectory() && ownerPrivate(trash, trashInfo) && (process.platform === "win32" || (trashInfo.mode & 0o777) === 0o700) &&
      trashInfo.dev === existing.dev, "Quarantine is unsafe or on a different filesystem");
    const name = `obsolete-${change}-${new Date().toISOString().replace(/[-:.]/g, "")}-${randomUUID()}`;
    await renameRecordsFile(workspace, path.join(trash, managed ? "review-workspace" : name));
    await renameRecordsFile(marker, path.join(trash, managed ? "review-workspace.json" : name + ".json"));
  } else {
    try { await lstat(marker); throw new Error("Orphaned automatic workspace marker"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  requireLongPaths(() => {
    try { return utf8(git(source, "config", "--type=bool", "--get", "core.longpaths")).trim(); }
    catch { return null; }
  });
  git(source, "clone", "--no-local", "--no-checkout", "--", source, workspace);
  if (process.platform !== "win32") await chmod(workspace, 0o700);
  else git(workspace, "config", "core.longpaths", "true");
  git(workspace, "checkout", "--detach", target);
  await verifiedGitRoot(workspace);
  need((await lstat(path.join(workspace, ".git"))).isDirectory() &&
    utf8(git(workspace, "rev-parse", "HEAD")).trim() === target &&
    !utf8(git(workspace, "--no-optional-locks", "status", "--porcelain=v1", "--untracked-files=all", "--ignored")).trim(), "Detached clone is not clean at the candidate");
  const attachments = {};
  for (const [name, expected] of Object.entries(request.attachments)) {
    need(reviewRelative(name), "Unsafe attachment path");
    const destination = path.join(workspace, name);
    let present = true;
    try { await safePath(destination); } catch (error) { if (error.code === "ENOENT") present = false; else throw error; }
    if (present) { need(hash(await readClosed(destination, fileLimit)) === expected, "Tracked attachment differs from request"); continue; }
    const bytes = await readClosed(path.join(source, name), fileLimit);
    need(hash(bytes) === expected, "Attachment source differs from request");
    let current = workspace;
    for (const component of name.split("/").slice(0, -1)) {
      current = path.join(current, component);
      try { await mkdir(current, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; }
      await safePath(current); need((await lstat(current)).isDirectory(), "Unsafe attachment directory");
    }
    await writeClosed(destination, bytes); attachments[name] = expected;
  }
  const info = await lstat(workspace);
  await writeFile(marker, reviewJsonBytes({ workspace, source, change, target, device: String(info.dev), inode: String(info.ino), attachments }),
    { flag: "wx", mode: 0o600 });
  return { workspace, target, copiedAttachments: Object.keys(attachments).sort() };
}

export function checkExportHostPaths(prepared, protectedRoots) {
  const normalize = (value) => value.replace(/\\+/g, "/").toLowerCase();
  const { USERPROFILE, APPDATA, LOCALAPPDATA } = process.env;
  const temp = normalize(os.tmpdir()).replace(/\/+$/, "");
  const privateTemp = /^\/(?:private\/)?(?:var\/)?tmp$/.test(temp) ? "" : temp;
  let username;
  try { username = os.userInfo().username; } catch { /* No passwd entry. */ }
  username ||= process.env.USER || process.env.USERNAME;
  need(typeof username === "string" && username.trim(), "Review export operator identity unavailable");
  username = username.toLowerCase();
  let home = process.env.HOME;
  try { home = os.homedir(); } catch { /* Keep explicit HOME. */ }
  const roots = [...protectedRoots, home, USERPROFILE, APPDATA, LOCALAPPDATA, privateTemp]
    .filter((root) => typeof root === "string").map(normalize).filter((root) => root.length > 3);
  const syntheticOwner = /^(?:alice|bob|example|fixture|synthetic|u|%username%)$/;
  const syntheticHome = (owner, location) => syntheticOwner.test(owner) ||
    /^(?:\/home\/operator\/\.hermes|(?:c:)?\/users\/public(?:\/shared)?)$/.test(location);
  const unclassified = "Review export contains an unclassified host path";
  const operatorPath = "Review export contains an operator host path";
  for (const [name, bytes] of prepared.files) {
    const raw = utf8(bytes);
    const source = normalize(raw);
    const trackedTest = /^(base|target)\/tests\//.test(name);
    need(roots.every((root) => !source.includes(root)), operatorPath);
    if (/^diff\/packet-\d+\.patch$/.test(name)) continue;
    for (const [, location, owner] of source.matchAll(/(?:^|[^a-z0-9_/-]|file:\/\/\/?)((?:[a-z]:)?\/(?:users|home)\/([^/\s"'`<>()[\],;]+)[^\s"'`<>]*)/g)) {
      need(owner !== username, operatorPath);
      need(!trackedTest || syntheticHome(owner, location.replace(/[)\]},;]+$/, "")),
        unclassified);
    }
    for (const [, location] of raw.matchAll(/(?:^|[\s"'`([{=,])((?:\\{2}|\\{4}|\/\/)[a-z0-9][a-z0-9._-]+[\\/]+[a-z0-9][^\s"'`<>]*)/gim)) {
      need(trackedTest && (/^\\{2}tools\\{2}herdr\.exe$/i.test(location) ||
        /^\/+(?:server\/share(?:\/(?:project|rules|\$\{prefix\}\/proposal\.md))?|fixture\/share\/\.codex\/config\.toml|files\.example\/shared)$/.test(normalize(location))),
      unclassified);
    }
    if (!trackedTest) {
      need(!/(?:^|[\s"'`(=,])(?:[a-z]:\/|\/(?:home|users|private|var\/folders)\/)[\w./ -]+/m.test(source),
        unclassified);
      continue;
    }
    for (const [, location] of source.matchAll(/(?:^|[\s"'`(=,])([c]:\/program files\/orca ide\/orca\.exe(?=["'`]|$)|(?:[a-z]:\/|\/(?:home|users|private|var\/folders)\/)[^\s"'`<>]*)/gm)) {
      const fixturePath = location.replace(/[)\]},;]+$/, "");
      // Check the normalization fixture's resolved root.
      if (/^c:\/fixture\/\.\.\/\.codex\/config\.toml$/.test(fixturePath) &&
          name.slice(name.indexOf("/")) === "/tests/implementer-observations.test.mjs") {
        need(roots.every((root) => !path.posix.normalize(fixturePath).includes(root)), operatorPath);
        continue;
      }
      const homes = [...fixturePath.matchAll(/\/(?:users|home)\/([^/]+)/g)];
      need(homes.every(([, owner]) => owner !== username), operatorPath);
      const synthetic = /^(?:[a-z]:)?\/(?:fixtures?|synthetic|example)(?:\/|$)/.test(fixturePath) ||
        /^(?:[a-z]:)?\/(?:users|home)\//.test(fixturePath) ||
        /^[cd]:\/workspace(?:\/|$)/.test(fixturePath) ||
        /^c:\/(?:sibling|work|worktree|pilot|tools|standalone)(?:\/|$)/.test(fixturePath) ||
        /^(?:c:\/(?:a|repo\/linked|program files\/orca ide\/orca\.exe|other(?:\/config\.toml)?|private(?:\/(?:records(?:\/changes)?|sibling))?)|d:\/(?:private\/rules|alice\/(?:roaming|local)|unrelated|project\/\.git\/worktrees\/review(?:\/n)?)|\/private\/rules)$/.test(fixturePath);
      need(synthetic && !fixturePath.split("/").includes("..") &&
        homes.every(([, owner]) => syntheticHome(owner, fixturePath)),
        unclassified);
    }
  }
}

const ownerPrivate = (name, info) => process.platform === "win32" ? privatePath(name, info) :
  info.uid === process.getuid() && (info.mode & 0o077) === 0;

export function parseNativeReviewFindings(lines) {
  const parsed = [];
  for (const line of lines) {
    const m = line.match(/^(critical|high|medium|low)\s+([^\s:]+):(\d+)\s+([^;]+);\s*([^;]+);\s*(.+)$/i);
    if (m) {
      parsed.push({
        severity: m[1].toLowerCase(),
        path: m[2].trim(),
        line: Number(m[3]),
        impact: m[4].trim(),
        trigger: m[5].trim(),
        remedy: m[6].trim(),
      });
    }
  }
  return parsed;
}

export function codexFinalMessage(stdout) {
  let answer = null;
  let started = false;
  let completed = false;
  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(stdout);
    for (const line of source.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (!text(event?.type) || completed || ["error", "turn.failed"].includes(event.type)) return null;
      if (event.type === "turn.started") {
        if (started) return null;
        started = true;
      }
      if (event.type === "item.completed" && event.item?.type === "agent_message") {
        if (!started) return null;
        answer = event.item.text;
      }
      completed = event.type === "turn.completed";
    }
  } catch {
    return null;
  }
  return completed && text(answer) ? Buffer.from(answer, "utf8") : null;
}
