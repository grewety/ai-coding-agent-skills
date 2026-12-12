import os from "node:os";
import { privatePath, recordsPath, renameRecordsFile, requireLongPaths, scratchQuarantine } from "./agent-configuration.mjs";
import { absolute as reviewAbsolute, digest, fileLimit, git, hash, jsonBytes as reviewJsonBytes, need, parseStrictJson, relative as reviewRelative, reviewRepositoryRoots, separate, sha, utf8, verifiedGitRoot, within } from "./review-inputs.mjs";
import { validatePlanningInputs } from "./planning-inventory.mjs";
// Artifact I/O requires retained bindings and protected publisher roots.
import { createHash, randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, open, link, realpath, statfs, unlink } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateExportHostPaths } from "./review-direct-receipt.mjs";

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
  const keyBytes = Buffer.byteLength(key);
  if (bytes === undefined) return previous && Buffer.from(previous);
  const charge = keyBytes + bytes.length;
  if (charge > 32 * 1024 * 1024) return;
  if (previous) snapshot.bytes -= keyBytes + previous.length;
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
  const results = new Map();
  let remaining = byteLimit;
  need(remaining >= 0, "Export byte or file limit exceeded");
  const oidPattern = /^[0-9a-f]+$/;
  for (const [oid, limit] of requests) {
    need(oid.length === oidLength && oidPattern.test(oid) && Number.isSafeInteger(limit) &&
      limit >= 0,
      "Expected bounded literal Git blob identity");
  }
  const oids = [...requests.keys()];
  for (let start = 0; start < oids.length; start += 512) {
    const chunk = oids.slice(start, start + 512);
    recheck();
    const input = chunk.join("\n") + "\n";
    const headerLimit = chunk.length * 128;
    const headers = run("--batch-check", Buffer.from(input), headerLimit);
    let offset = 0;
    let total = 0;
    const inventory = chunk.map(oid => {
      const end = headers.indexOf(10, offset);
      need(end >= offset && end - offset < 128, "Malformed Git batch inventory");
      const line = headers.subarray(offset, end);
      offset = end + 1;
      const match = /^([0-9a-f]+) blob (0|[1-9][0-9]*)$/.exec(line.toString("latin1"));
      need(match?.[1] === oid && match[0].length === line.length, "Invalid Git batch object");
      const size = Number(match[2]);
      need(Number.isSafeInteger(size) && size <= requests.get(oid), "Whole-file export limit exceeded");
      remaining -= size;
      need(remaining >= 0, "Export byte or file limit exceeded");
      total += size;
      return { oid, size, line };
    });
    need(offset === headers.length, "Unexpected Git batch inventory");
    recheck();
    const body = run("--batch", Buffer.from(input), total + headerLimit);
    recheck();
    let position = 0;
    for (const { oid, size, line } of inventory) {
      const end = position + line.length;
      need(body.subarray(position, end).equals(line) && body[end] === 10, "Invalid Git batch body header");
      const bytes = body.subarray(end + 1, end + 1 + size);
      position = end + 1 + size;
      need(body[position++] === 10, "Incomplete Git batch object");
      need(createHash(format).update(`blob ${size}\0`).update(bytes).digest("hex") === oid,
        "Git batch object content differs");
      results.set(oid, Buffer.from(bytes));
    }
    need(position === body.length, "Unexpected Git batch output");
  }
  return results;
}

const text = (v) => typeof v === "string" && v.trim().length > 0;
const list = (v) => Array.isArray(v) && v.every(text);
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
const clean = (value) => text(value) && !/[\x00-\x1f\x7f\ud800-\udfff]/.test(value);
const relative = (p) => clean(p) && !p.includes("\\") && !p.includes(":") && p.split("/").every((part) => part && part !== "." && part !== "..");
function absolute(p) {
  need(clean(p) && path.isAbsolute(p) && path.normalize(p) === p, "Unsafe absolute artifact path");
  return p;
}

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
  const { authority, budget, restrictions, mutablePaths } = r;
  keys(authority, ["orchestrator", "writer", "authorSession", "approvalReference", "executionReference"], "authority");
  need(Object.entries(authority).every(([k, v]) => k === "approvalReference" && id.role === "approach-reviewer" ? v === null || text(v) : text(v)) && authority.orchestrator === authority.writer, "Missing authority or conflicting writer");
  keys(budget, ["limit", "unit"], "budget");
  need(Number.isSafeInteger(budget.limit) && budget.limit > 0 && text(budget.unit), "Invalid finite budget");
  need(["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers"].every((p) => restrictions.includes(p)), "Missing worker restrictions");
  need(Array.isArray(mutablePaths) && new Set(mutablePaths).size === mutablePaths.length && mutablePaths.every((p) =>
    relative(p) && !p.split("/").some((part) => part.toLowerCase() === ".git") && !Object.hasOwn(id.inputs, p) &&
    !p.startsWith("openspec/changes/") && p !== "openspec/config.yaml"), "Unsafe mutable output path");
  if (id.role !== "implementer") need(mutablePaths.length === 0 && restrictions.includes("read-only"), "Reviewer must remain read-only");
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
    need(separate(root, directory), "Attempt overlaps repository/profile/worker scratch");
  }
  need(request.evidenceRoots.includes(directory), "Attempt must be a declared evidence root");
  for (const root of request.evidenceRoots) {
    need(!excludedRoots.some((excluded) => !separate(excluded, root)), "Evidence root overlaps excluded root");
    if (root !== directory) await safePath(root);
  }
  await safePath(directory, true);
  await mkdir(directory, { mode: 0o700 }); // Deliberately non-recursive and no reuse.
  const bytes = requestBytes(request);
  await writeClosed(path.join(directory, "request.md"), bytes, true);
  return freeze({ directory, request, requestSha256: hash(bytes) });
}
async function checkExpected(expected) {
  const { request, directory, requestSha256 } = expected;
  validateRequest(request);
  absolute(directory);
  need(digest(requestSha256) && request.evidenceRoots.includes(directory), "Invalid retained request binding");
  const bytes = await readClosed(path.join(directory, "request.md"), undefined, true);
  need(hash(bytes) === requestSha256 && bytes.equals(requestBytes(request)), "Changed or malformed request identity");
}
function descriptor(d, expected) {
  keys(d, ["path", "sha256", "bytes"], "evidence");
  const { path: file, sha256, bytes } = d;
  absolute(file);
  need(expected.request.evidenceRoots.some((root) => within(root, file)) && !["request.md", "result.json"].includes(path.basename(file)), "Unsafe evidence reference");
  need(digest(sha256) && Number.isSafeInteger(bytes) && bytes >= 0, "Invalid complete evidence hash/size");
}
// Legacy fields are reserved for historical contained review captures.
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
  const { identity: { role }, status, verdict, nativeVerdict, findings, coverageLimitations,
    report, reportKind, evidence, outputs, completion: end, nativeReport } = result;
  const { directory, request: { authority, identity, requiredEvidence, mutablePaths } } = expected;
  const implementer = role === "implementer";
  const completed = status === "completed";
  const tier = legacyReviewIdentity(runtime);
  if (tier.osDriver) need(!implementer && runtime.configurationScope === "contained-review" &&
    ["claude-code", "pi"].includes(runtime.client), "Legacy transport metadata cannot bind this result");
  keys(runtime, [...Object.keys(tier), "adapter", "client", "version", "session", "provider", "model", "configurationSource", "configurationScope", "readOnly"], "runtime");
  need(Object.entries(runtime).every(([k, v]) => k === "readOnly" ? typeof v === "boolean" : text(v)) && same(runtime, result.runtime), "Runtime identity mismatch");
  need(runtime.session !== authority.orchestrator && (implementer || runtime.readOnly === true), "Invalid worker/read-only runtime");
  if (!implementer) need(runtime.session !== authority.authorSession, "Reviewer must be independent of the planning author session");
  if (role === "reviewer") need(runtime.session !== identity.implementerSession, "Reviewer must be independent of the candidate implementer session");
  need(["completed", "blocked", "failed", "capped", "stopped"].includes(status), "Invalid execution status");
  need(["no_findings", "findings", "unavailable", "not_applicable"].includes(verdict), "Invalid review verdict");
  need(list(coverageLimitations) && Array.isArray(findings), "Invalid coverage/findings");
  for (const finding of findings) {
    keys(finding, ["severity", "path", "line", "impact", "trigger", "remedy"], "finding");
    need(["critical", "high", "medium", "low"].includes(finding.severity) && relative(finding.path) && Number.isSafeInteger(finding.line) && finding.line > 0 && [finding.impact, finding.trigger, finding.remedy].every(text), "Incomplete finding");
  }
  if (!completed) need(verdict === "unavailable" && nativeVerdict === null && findings.length === 0 && coverageLimitations.length > 0, "Incomplete attempt cannot claim a verdict");
  else if (implementer) need(verdict === "not_applicable" && nativeVerdict === null && findings.length === 0, "Implementer cannot review itself");
  else need((verdict === "no_findings" && nativeVerdict === "Verdict: No findings" && findings.length === 0 && coverageLimitations.length === 0) || (verdict === "findings" && text(nativeVerdict) && nativeVerdict !== "Verdict: No findings" && findings.length > 0), "Missing complete explicit native review verdict");
  descriptor(report, expected);
  need(report.path === path.join(directory, "report.md") && report.bytes > 0, "Missing complete report");
  need(["native", "adapter-diagnostic"].includes(reportKind), "Invalid report kind");
  if (reportKind === "adapter-diagnostic") need(!completed && nativeReport === null, "Diagnostic cannot be a completion verdict");
  else { descriptor(nativeReport, expected); need(nativeReport.sha256 === report.sha256 && nativeReport.bytes === report.bytes, "Report is not complete native output"); }
  need(Array.isArray(evidence), "Missing evidence inventory");
  const paths = new Set([report.path]);
  for (const entry of evidence) { descriptor(entry, expected); need(!paths.has(entry.path), "Duplicate evidence reference"); paths.add(entry.path); }
  need(requiredEvidence.every((p) => paths.has(path.join(directory, p))), "Missing required evidence capture");
  if (nativeReport) need(evidence.some((e) => same(e, nativeReport)), "Missing original native report capture");
  need(plain(outputs) && Object.entries(outputs).every(([p, h]) => mutablePaths.includes(p) && (digest(h) || h === null)), "Unsafe changed output inventory");
  if (end?.kind === "exit") {
    keys(end, ["kind", "code", "signal"], "completion");
    need((Number.isSafeInteger(end.code) && end.code >= 0 && end.signal === null) || (end.code === null && text(end.signal)), "Invalid actual process exit");
    if (completed) need(end.code === 0, "Failed process cannot claim completion");
  } else {
    keys(end, ["kind", "turn", "evidence"], "completion");
    need(end.kind === "turn-end" && text(end.turn) && evidence.some((e) => e.path === end.evidence), "Missing native turn-end evidence");
  }
}
async function verifyFiles(result, expected) {
  const { report, evidence, nativeVerdict, identity: { attempt }, runtime: { session }, status, completion } = result;
  for (const d of [report, ...evidence]) {
    const bytes = await readClosed(d.path, undefined, true);
    need(bytes.length === d.bytes && hash(bytes) === d.sha256, "Missing, changed or truncated evidence");
  }
  if (nativeVerdict !== null) {
    const reportBytes = await readClosed(report.path);
    need(reportBytes.toString("utf8").split(/\r?\n/).includes(nativeVerdict), "Missing explicit native verdict in complete report");
  }
  const bytes = await readClosed(path.join(expected.directory, "lifecycle.jsonl"));
  need(bytes.at(-1) === 10, "Partial lifecycle capture");
  const events = bytes.toString("utf8").trimEnd().split("\n").map((line) => JSON.parse(line));
  need(events.length > 0 && events.every((e) => e.schemaVersion === 1 && e.attempt === attempt && e.session === session && ["launch", "working", "waiting", "resumed", "terminal"].includes(e.event)), "Mismatched lifecycle identity");
  const terminal = events.at(-1);
  need(terminal.event === "terminal" && terminal.status === status && same(terminal.completion, completion) && events.filter((e) => e.event === "terminal").length === 1, "Missing or mismatched terminal lifecycle observation");
  let waiting = false;
  for (const event of events) {
    if (event.event === "waiting") waiting = true;
    if (event.event === "resumed") { need(waiting && event.decision === "approved", "Unproved native wait resolution"); waiting = false; }
  }
  need(!waiting || status !== "completed", "Unresolved native wait cannot complete");
  if (completion.kind === "turn-end") {
    const end = JSON.parse((await readClosed(completion.evidence)).toString("utf8"));
    need(end.attempt === attempt && end.session === session && end.turn === completion.turn && end.reportSha256 === report.sha256 && end.event === "turn-end", "Native turn-end identity mismatch");
  }
}
export async function publishResult({ expected, runtime, result, files }) {
  // Snapshot publisher inputs before awaiting.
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
  const { directory } = expected;
  const resultFile = path.join(directory, "result.json");
  const descriptors = [result.report, ...result.evidence];
  for (const [name, bytes] of Object.entries(files)) {
    need(relative(name) && !name.includes("/"), "Unsafe publisher capture path");
    const p = path.join(directory, name);
    const d = descriptors.find((entry) => entry.path === p);
    need(d && hash(bytes) === d.sha256 && bytes.length === d.bytes, "Unexpected or truncated capture");
  }
  for (const name of ["result.json", ...Object.keys(files)]) {
    const destination = path.join(directory, name);
    await safePath(destination, true);
    try {
      await lstat(destination);
      throw Object.assign(new Error("EEXIST: publisher capture already exists"), { code: "EEXIST" });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  for (const [name, bytes] of Object.entries(files)) await writeClosed(path.join(directory, name), bytes, true);
  await verifyFiles(result, expected);
  await checkExpected(expected);
  const temporary = path.join(directory, `.result-${randomUUID()}.json`);
  await writeClosed(temporary, jsonBytes(result), true);
  // Link the sealed stage atomically. A collision retains the stage.
  await safePath(resultFile, true);
  await link(temporary, resultFile);
  await unlink(temporary);
  // Require a sealed result with no publication alias.
  await readClosed(resultFile, undefined, true);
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
  need(name && name !== "." && name !== ".." && !name.includes("/"), "Unsafe transport directory entry");
  return open(path.join(fdPath(parent), name), flags | constants.O_NOFOLLOW, mode);
}

async function openCaptureDirectory(directory) {
  const flags = constants.O_DIRECTORY | constants.O_RDONLY;
  let handle = await open("/", flags | constants.O_NOFOLLOW);
  try {
    // Pin each directory component with a no-follow lookup.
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
  const lost = "Transport capture directory binding lost";
  need(await realpath(fdPath(handle)) === directory, lost);
  const current = await openCaptureDirectory(directory);
  try {
    const [bound, visible] = await Promise.all([handle.stat({ bigint: true }), current.stat({ bigint: true })]);
    need(bound.dev === visible.dev && bound.ino === visible.ino, lost);
  } finally { await current.close(); }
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

// Use the pinned destination and verify ownership before reuse.
export async function autoDetachedWorkspace(request, source, layout) {
  const { mode, worker: { identity: { workspace, change }, evidenceRoots }, attachments: inputs } = request;
  const { target } = request.snapshot;
  const parent = path.dirname(workspace);
  need(mode === "candidate" && reviewAbsolute(source) && reviewAbsolute(workspace) && /^[a-f0-9]{40}$/.test(target) &&
    separate(source, workspace) && evidenceRoots.every((p) => separate(p, workspace)), "Invalid automatic workspace identity");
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
    const { workspace: savedWorkspace, source: savedSource, change: savedChange,
      device, inode, target: savedTarget, attachments } = saved;
    need(existing.isDirectory() && ownerPrivate(workspace, existing) && markerInfo.isFile() && markerInfo.nlink === 1 && ownerPrivate(marker, markerInfo) &&
      savedWorkspace === workspace && savedSource === source && savedChange === change &&
      device === String(existing.dev) && inode === String(existing.ino) && /^[a-f0-9]{40}$/.test(savedTarget) &&
      attachments && Object.getPrototypeOf(attachments) === Object.prototype &&
      Object.entries(attachments).every(([name, sha]) => reviewRelative(name) && /^[a-f0-9]{64}$/.test(sha)),
    "Superseded workspace ownership or identity is unverified");
    await verifiedGitRoot(workspace);
    need((await lstat(path.join(workspace, ".git"))).isDirectory() &&
      utf8(git(workspace, "rev-parse", "HEAD")).trim() === savedTarget &&
      utf8(git(workspace, "branch", "--show-current")).trim() === "", "Superseded workspace is not detached");
    const status = utf8(git(workspace, "--no-optional-locks", "status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored"));
    const rows = status ? status.split("\0").filter(Boolean) : [];
    need(rows.every((row) => row.startsWith("?? ") && Object.hasOwn(attachments, row.slice(3))) &&
      rows.length === Object.keys(attachments).length, "Superseded workspace contains unowned changes");
    for (const [name, expected] of Object.entries(attachments))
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
  for (const [name, expected] of Object.entries(inputs)) {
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
  await writeClosed(marker, reviewJsonBytes({ workspace, source, change, target, device: String(info.dev), inode: String(info.ino), attachments }));
  return { workspace, target, copiedAttachments: Object.keys(attachments).sort() };
}

export function checkExportHostPaths(prepared, protectedRoots) {
  const { USERPROFILE, APPDATA, LOCALAPPDATA } = process.env;
  const tempDirectory = os.tmpdir();
  let username;
  try { username = os.userInfo().username; } catch { /* No passwd entry. */ }
  username ||= process.env.USER || process.env.USERNAME;
  need(typeof username === "string" && username.trim(), "Review export operator identity unavailable");
  let home = process.env.HOME;
  try { home = os.homedir(); } catch { /* Keep explicit HOME. */ }
  validateExportHostPaths(prepared, [...protectedRoots, home, USERPROFILE, APPDATA, LOCALAPPDATA], tempDirectory, username);
}

const ownerPrivate = (name, info) => process.platform === "win32" ? privatePath(name, info) :
  info.uid === process.getuid() && (info.mode & 0o077) === 0;

export { codexFinalMessage } from "./review-direct-supervisor.mjs";

export function parseNativeReviewFindings(lines) {
  const parsed = [];
  for (const line of lines) {
    const m = line.match(/^(critical|high|medium|low)\s+([^\s:]+):(\d+)\s+([^;]+);\s*([^;]+);\s*(.+)$/i);
    if (!m) continue;
    const [, severity, file, lineNumber, impact, trigger, remedy] = m;
    parsed.push({ severity: severity.toLowerCase(), path: file.trim(), line: Number(lineNumber),
      impact: impact.trim(), trigger: trigger.trim(), remedy: remedy.trim() });
  }
  return parsed;
}

// Canonical frozen plan digest uses the same length framing as change-guard.
// Once frozen, task progress may change only real task checkboxes.
export function normalizeTasks(source, onTask = () => {}) {
  let fence = null;
  let comment = false;
  let count = 0;
  const bom = source.startsWith("\ufeff") ? "\ufeff" : "";
  const normalized = (source.slice(bom.length).match(/[^\n]*\n|[^\n]+$/g) ?? []).map((line) => {
    const body = line.replace(/\r?\n$/, "");
    const quote = /^(?: {0,3}> ?)*/.exec(body)[0];
    const content = body.slice(quote.length);
    const marker = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(content);
    if (fence) {
      if (marker && marker[2][0] === fence[0] && marker[2].length >= fence.length && !marker[3].trim()) fence = null;
      return line;
    }
    if (marker && !(marker[2][0] === "`" && marker[3].includes("`"))) { fence = marker[2]; return line; }
    if (comment) { if (content.includes("-->")) comment = false; return line; }
    if (content.startsWith("<!--")) { comment = !content.slice(4).includes("-->"); return line; }
    need(!/^(?: {4,}|\t)/.test(content) || !/^(?:[-*+]|\d{1,9}[.)])[ \t]+\[/.test(content.trimStart()), "Ambiguous task line");
    const task = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+)\[([^\]]*)\](.*)$/.exec(content);
    if (!task) return line;
    const [, indent, bullet, spacing, state, rest] = task;
    const checkbox = /^[ xX]$/.test(state);
    if (!checkbox && state.trim().length > 1 && /^[([]/.test(rest)) return line;
    need(checkbox && (!rest || /^[ \t]/.test(rest)), "Invalid task checkbox");
    count++;
    onTask(/^[ \t]+(\d+\.\d+)(?=\s|$)/.exec(rest)?.[1] ?? null, state.toLowerCase() === "x", state);
    return `${quote}${indent}${bullet}${spacing}[ ]${rest}${line.slice(body.length)}`;
  }).join("");
  need(!fence && !comment && count > 0, "Invalid frozen task file");
  return Buffer.from(bom + normalized);
}
