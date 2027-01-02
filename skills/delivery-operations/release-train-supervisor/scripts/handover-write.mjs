#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync, readdirSync, constants, fstatSync, linkSync, lstatSync, openSync, readSync, realpathSync,
  fsyncSync, renameSync, unlinkSync, writeSync,
} from "node:fs";
import path from "node:path";
import { isDeepStrictEqual as equal, parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { grantDigest, validatedGrant } from "./wave-train-lifecycle.mjs";
import { effectiveBounds } from "./wave-train-extensions.mjs";
import { lookupExecutable } from "./orca-driver-adapter.mjs";

import {
  parseRecordJson, publishBytes, withPrivateRecordUpdate, readBytes, recoverPublishedStage,
  sameNode, unlinkPublishedStage, verifyPrivateDirectory,
} from "./record-io.mjs";

const limit = 64 * 1024;
const sha = /^[0-9a-f]{40}$/;
const digest = /^[0-9a-f]{64}$/;
const changeId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;
const stage = /^[a-z][a-z0-9-]{0,62}$/;
const states = ["working", "blocked", "ready", "completed"];
const actions = ["approve", "approve-and-run", "finish", "retry", "disposition", "stop"];
const textLimit = 2048;
const text = (value) => typeof value === "string" && value.trim().length > 0 && value.length <= textLimit &&
  !/\p{Cc}/u.test(value);
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const matches = (pattern, value) => typeof value === "string" && pattern.test(value);

function need(ok, message) {
  if (!ok) throw new Error(message);
}

function fields(value, required, optional = []) {
  return object(value) && required.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
}

export function utc(value) {
  const match = typeof value === "string" && /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,3}))?Z$/.exec(value);
  if (!match) return NaN;
  const canonical = `${match[1]}.${(match[2] ?? "").padEnd(3, "0")}Z`;
  const time = Date.parse(canonical);
  return Number.isFinite(time) && new Date(time).toISOString() === canonical ? time : NaN;
}

function parseJson(source) {
  need(Buffer.byteLength(source) <= limit, "JSON exceeds the handover size limit");
  const value = JSON.parse(source);
  const stack = [];
  for (const token of source.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/gs)) {
    const [part] = token;
    if (part === "{" || part === "[") stack.push(part === "{" ? new Set() : null);
    else if (part === "}" || part === "]") stack.pop();
    else if (stack.at(-1) && /^\s*:/.test(source.slice(token.index + part.length))) {
      const key = JSON.parse(part);
      need(!stack.at(-1).has(key), "Duplicate JSON field");
      stack.at(-1).add(key);
    }
  }
  return value;
}

function pathname(root, change, file) {
  need(typeof root === "string" && path.isAbsolute(root), "Use an absolute records directory");
  need(conforms(identifier, change), "Invalid change ID");
  const canonicalRoot = realpathSync.native(root);
  need(process.platform !== "win32" || canonicalRoot.toLowerCase() === path.normalize(root).toLowerCase(),
    "Use a canonical Windows records directory");
  const rootInfo = lstatSync(canonicalRoot);
  const directory = path.join(canonicalRoot, change);
  const info = lstatSync(directory);
  need(info.isDirectory() && realpathSync(directory) === directory &&
    path.dirname(directory) === canonicalRoot, "Expected a canonical per-change directory");
  if (typeof process.getuid === "function") {
    const uid = process.getuid();
    need(rootInfo.uid === uid && (rootInfo.mode & 0o022) === 0 &&
      info.uid === uid && (info.mode & 0o077) === 0, "Use an owner-private per-change directory under a protected records root");
  }
  return path.join(directory, file);
}

function regularFile(filename, bigint = false) {
  // Only an absent leaf or a single regular file may participate in replacement.
  const info = lstatSync(filename, { throwIfNoEntry: false, bigint });
  if (info) need(info.isFile() && info.nlink === (bigint ? 1n : 1) && realpathSync(filename) === filename,
    "Expected a confined regular file");
  return info;
}

function readRecord(filename) {
  verifyPrivateDirectory(path.dirname(filename));
  const bytes = readBytes(filename, limit, { missing: true });
  return bytes ? parseJson(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) : null;
}

// The same rules drive record checks and offline descriptions. Keep the
// runtime RegExp objects private and serialize their source for consumers.
function shape(required, optional = {}, constraints = {}) {
  return {
    type: "object", required: Object.keys(required), optional: Object.keys(optional),
    properties: { ...required, ...optional }, additionalProperties: false, ...constraints,
  };
}

const identifier = { pattern: changeId, maxLength: 200 };
const timestamp = { format: "calendar UTC YYYY-MM-DDTHH:mm:ss[.SSS]Z (1-3 fractional digits)" };
const literal = { format: "nonblank text without control characters", maxLength: textLimit };
const revision = { pattern: sha };
const plan = { planCommit: revision, planDigest: { pattern: digest } };
const checkpoint = { pattern: stage };
const positive = { type: "safeInteger", minimum: 1 };
const amount = { type: "finiteNumber", minimum: 0 };
const shared = { schema_version: { const: 1 }, change_id: identifier };
const packets = shape({
  completed: { type: "safeInteger", minimum: 0 },
  total: { type: "safeInteger", minimum: 0 },
}, {}, { lessOrEqual: ["completed", "total"] });
const observation = shape({
  number: positive, url: { pattern: /^https:\/\/[^/\s]+\/[^/\s]+\/[^/\s]+\/pull\/\d+$/ },
}, { head: revision, state: { enum: ["open", "closed", "merged"] } }, { nullable: true });
const grants = shape({}, {
  max_packets: positive, budget_usd: amount, change_cap_usd: amount,
  reviewer_host_config: { ...literal, absolutePath: true },
  reviewer_configuration_sha256: plan.planDigest,
}, {
  paired: ["reviewer_host_config", "reviewer_configuration_sha256"],
  lessOrEqual: ["budget_usd", "change_cap_usd"],
});
const driver = shape({
  ...shared, state: { enum: states }, stage: checkpoint, head: { ...revision, nullable: true },
  packets,
  gates: {
    type: "map", key: /^[a-z][a-z0-9_]*$/,
    values: { enum: ["pass", "fail", "pending", "blocked", "skipped"] },
  },
  pr: observation, blocker: { ...literal, nullable: true }, next_action: literal, updated_at: timestamp,
}, plan, {
  paired: Object.keys(plan),
  stages: {
    "freeze-ready": { required: Object.keys(plan), equal: ["head", "planCommit"] },
    shipped: { state: "completed", nonNull: ["head"], gates: { pages_parity: "pass", local_sync: "pass" } },
  },
  normalize: { completed: { blocker: null } },
  match: "change_id",
});
const approval = { required: Object.keys(plan), expectedStage: "freeze-ready" };
const decision = shape({
  ...shared, change_id: { pattern: changeId }, decision_id: literal, action: { enum: actions }, issued_at: timestamp,
}, { summary: literal, ...plan, candidate: revision, stage: checkpoint, grants }, {
  paired: Object.keys(plan),
  actions: {
    approve: approval, "approve-and-run": approval,
    finish: { required: ["candidate"], expectedStage: "finish-ready" },
  },
  expectedChange: identifier,
  matchWhenPresent: ["change_id", ...Object.keys(plan), "candidate", "stage"],
  freshness: {
    field: "issued_at", defaultSeconds: 360, minSeconds: 1, maxSeconds: 86400,
    integerSeconds: true, minElapsedMs: 0, inclusive: true,
  },
});

export function handoverSchemas() {
  const descriptor = schema => ({ ...schema, maxBytes: limit, duplicateKeys: false, authority: false });
  return JSON.parse(JSON.stringify({ driver: descriptor(driver), decision: descriptor(decision) },
    (_, value) => value instanceof RegExp ? value.source : value));
}

function incompletePair(keys, value) {
  return keys.some(key => Object.hasOwn(value, key)) && !keys.every(key => Object.hasOwn(value, key));
}

function conforms(rule, value) {
  if (value === null) return rule.nullable === true;
  if (rule.enum) return rule.enum.includes(value);
  if (Object.hasOwn(rule, "const")) return value === rule.const;
  if (rule.pattern) return matches(rule.pattern, value) && (!rule.maxLength || value.length <= rule.maxLength);
  if (rule === timestamp) return Number.isFinite(utc(value));
  if (rule.format === literal.format) return text(value) && (!rule.absolutePath || path.isAbsolute(value));
  if (rule.type === "safeInteger") return Number.isSafeInteger(value) && value >= rule.minimum;
  if (rule.type === "finiteNumber") return Number.isFinite(value) && value >= rule.minimum;
  if (rule.type === "map") return object(value) && Object.entries(value).every(([key, entry]) =>
    rule.key.test(key) && conforms(rule.values, entry));
  if (rule.type !== "object" || !fields(value, rule.required, rule.optional)) return false;
  for (const key of Object.keys(rule.properties)) {
    if (Object.hasOwn(value, key) && !conforms(rule.properties[key], value[key])) return false;
  }
  if (rule.paired && incompletePair(rule.paired, value)) return false;
  if (rule.lessOrEqual) {
    const [left, right] = rule.lessOrEqual;
    if (value[left] !== undefined && value[right] !== undefined && value[left] > value[right]) return false;
  }
  return true;
}

function planIdentity(value) {
  return conforms(plan.planCommit, value.planCommit) && conforms(plan.planDigest, value.planDigest);
}

function handoverDiagnostic(value) {
  if (!object(value)) return "Invalid handover object";
  const { required, optional, properties, paired } = driver;
  const missing = required.find(key => !Object.hasOwn(value, key));
  if (missing) return `Missing handover field: ${missing}`;
  if (!fields(value, required, optional)) return "Unknown handover field";
  // Only names from the installed descriptor may appear in diagnostics.
  for (const key of [...required, ...optional]) {
    if (Object.hasOwn(value, key) && !conforms(properties[key], value[key])) {
      return `Invalid handover field: ${key}`;
    }
  }
  if (incompletePair(paired, value)) {
    return `Incomplete handover pair: ${paired.join(" and ")}`;
  }
  return "Invalid handover schema";
}

function handover(value, change) {
  if (!conforms(driver, value)) throw new Error(handoverDiagnostic(value));
  need(value[driver.match] === change, `Invalid handover field: ${driver.match}`);
  const rule = Object.hasOwn(driver.stages, value.stage) ? driver.stages[value.stage] : {};
  if (rule.required) {
    const [left, right] = rule.equal;
    need(rule.required.every(key => Object.hasOwn(value, key)) && value[left] === value[right],
      "Invalid frozen plan identity");
  }
  if (rule.gates) {
    need(value.state === rule.state && rule.nonNull.every(key => value[key] !== null) &&
      Object.entries(rule.gates).every(([key, status]) => value.gates[key] === status),
      "Shipped requires a completed checkpoint with passing pages_parity and local_sync gates");
  }
  const normalized = driver.normalize[value.state];
  return normalized ? { ...value, ...normalized } : value;
}

function validDecision(value) {
  if (!conforms(decision, value)) return false;
  const rule = decision.actions[value.action];
  return !rule || rule.required.every(key => Object.hasOwn(value, key));
}

export function validStructure(kind, value) {
  if (kind === "decision") return validDecision(value);
  if (kind !== "driver" || !object(value)) return false;
  try {
    handover(value, value.change_id);
    return true;
  } catch {
    return false;
  }
}

function template(kind) {
  need(kind === "driver" || kind === "decision", "Use --template driver|decision");
  const schema = kind === "driver" ? driver : decision;
  const fixedTime = "2000-01-01T00:00:00Z";
  const examples = {
    schema_version: schema.properties.schema_version.const,
    change_id: "synthetic-example-00000000000000000000000000",
    state: "working", stage: "example", head: null, packets: { completed: 0, total: 0 },
    gates: {}, pr: null, blocker: null, next_action: "Synthetic checkpoint only. Replace before use.",
    updated_at: fixedTime, decision_id: "synthetic-no-authority", action: "stop", issued_at: fixedTime,
  };
  const record = Object.fromEntries(schema.required.map(key => [key, examples[key]]));
  need(validStructure(kind, record), "Invalid synthetic template");
  return record;
}

function stagedHandoverMatches(file, expected, bytes) {
  const same = (info) => info?.isFile() && info.nlink === 1n && info.dev === expected.dev &&
    info.ino === expected.ino && info.size === expected.size;
  if (!same(regularFile(file, true))) return false;
  const descriptor = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!same(fstatSync(descriptor, {bigint:true}))) return false;
    const observed = Buffer.alloc(bytes.length + 1);
    let length = 0;
    while (length < observed.length) {
      const count = readSync(descriptor, observed, length, observed.length - length, null);
      if (!count) break;
      length += count;
    }
    return length === bytes.length && observed.subarray(0,length).equals(bytes) &&
      same(fstatSync(descriptor, {bigint:true})) && same(regularFile(file, true));
  } finally { closeSync(descriptor); }
}

export function publishHandover(root, change, value, {
  platform = process.platform, rename = renameSync, remove = unlinkSync,
  wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms),
} = {}) {
  const record=handover(value,change);
  const filename = pathname(root, change, "driver-handover.json");
  const directory = path.dirname(filename);
  const parent = verifyPrivateDirectory(directory);
  const temporary = path.join(path.dirname(filename), `.driver-handover-${randomUUID()}.tmp`);
  const data = Buffer.from(JSON.stringify(record) + "\n");
  need(data.length <= limit, "Handover output exceeds the size limit");
  recoverPublishedStage(filename, /^\.driver-handover-[a-f0-9-]{36}\.tmp$/, { platform, wait, remove });
  const previous = regularFile(filename, true);
  const descriptor = openSync(temporary,
    constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
  let written;
  let linked = false;
  try {
    try {
      let offset = 0;
      while (offset < data.length) {
        const count = writeSync(descriptor, data, offset, data.length - offset);
        need(count > 0, "Handover write made no progress");
        offset += count;
      }
      fsyncSync(descriptor);
      written=fstatSync(descriptor,{bigint:true});
    } finally { closeSync(descriptor); }
    for (let attempt = 0; ; attempt++) {
      need(pathname(root, change, "driver-handover.json") === filename, "Records directory changed");
      const current = regularFile(filename, true);
      need((previous ? sameNode(previous, current) &&
        previous.mtimeNs === current.mtimeNs && previous.ctimeNs === current.ctimeNs : !current) &&
        sameNode(parent, lstatSync(directory, { bigint: true })), "Handover destination changed");
      need(stagedHandoverMatches(temporary,written,data),"Staged handover identity or bytes changed");
      try {
        if (previous) rename(temporary, filename);
        else {
          linkSync(temporary, filename);
          linked = true;
        }
        break;
      } catch (error) {
        if (platform !== "win32" || attempt >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
        wait(15 * (attempt + 1));
      }
    }
    if (linked) unlinkPublishedStage(temporary, filename, written, { platform, wait, remove });
  } catch (error) {
    try {
      if (!linked && written && stagedHandoverMatches(temporary,written,data)) unlinkSync(temporary);
    } catch { /* Preserve the original publication error and any replacement. */ }
    throw error;
  }
}

function fallback(status) {
  return { status, next_action: "Hold the current checkpoint and verify the decision with the Supervisor." };
}

function compareDecision(value, expected, now, age) {
  if (!validDecision(value)) return fallback("invalid");
  const rule = decision.actions[value.action];
  if (decision.matchWhenPresent.some(key => Object.hasOwn(value, key) && value[key] !== expected[key]) ||
    (rule && rule.expectedStage !== expected.stage)) return fallback("mismatch");
  const { field, minElapsedMs } = decision.freshness;
  const elapsed = now - utc(value[field]);
  return elapsed < minElapsedMs || elapsed > age * 1000 ? fallback("stale") : { status: "current", decision: value };
}

function readDecision(root, change, options) {
  const now = options.at === undefined ? Date.now() : utc(options.at);
  const { defaultSeconds, minSeconds, maxSeconds } = decision.freshness;
  const age = Number(options["max-age-seconds"] ?? defaultSeconds);
  const expectedPlan = { planCommit: options["plan-commit"], planDigest: options["plan-digest"] };
  const expectedCandidate = options.candidate;
  const expectedStage = options.stage;
  need(Number.isFinite(now) && count(age) && age >= minSeconds && age <= maxSeconds, "Invalid decision check time or age");
  need((expectedPlan.planCommit === undefined && expectedPlan.planDigest === undefined || planIdentity(expectedPlan)) &&
    (expectedCandidate === undefined || matches(sha, expectedCandidate)) &&
    (expectedStage === undefined || matches(stage, expectedStage)), "Invalid expected decision identity");
  let value;
  try { value = readRecord(pathname(root, change, "supervisor-decision.json")); }
  catch (error) { return fallback(error.code === "ENOENT" ? "missing" : "invalid"); }
  if (value === null) return fallback("missing");
  return compareDecision(value, {
    change_id: change, ...expectedPlan, candidate: expectedCandidate, stage: expectedStage,
  }, now, age);
}

const qualifiedWindowsPath = value => typeof value === "string" &&
  /^(?:[a-z]:[\\/]|\\\\[^\\/.?][^\\/]*\\[^\\/]+(?:[\\/]|$))/i.test(value);
const qualifiedCoreVersion = "0.1.23";

export function reportHerdr(record, { adapter, terminal, cwd, coreId, coreVersion, createdMs, pid, directoryId, env = process.env,
  platform = process.platform, lookup = lookupExecutable, run = execFileSync, directoryIdentity = directory => {
    const info = lstatSync(realpathSync(directory), { bigint: true });
    if (!info.isDirectory() || info.ino === 0n) throw new Error("Unverified directory identity");
    return `${info.dev}:${info.ino}`;
  } } = {}) {
  const result = (herdr, herdrDiagnostic) => ({ herdr, ...(herdrDiagnostic ? { herdrDiagnostic } : {}) });
  const windows = platform === "win32";
  const get = name => windows ? Object.entries(env).find(([key]) => key.toUpperCase() === name)?.[1] : env[name];
  const coreHints = ["HC_SCOPE", "HC_TERMINAL_ID", "HC_TERMINAL_SOCKET"].some(name => get(name));
  const standalone = get("HERDR_ENV") === "1";
  const selected = adapter ?? (windows ? null : "standalone");
  if (!selected) return result("skipped", "Select --herdr-adapter core or standalone explicitly on Windows");
  if (!["core", "standalone"].includes(selected)) return result("unavailable", "Unknown Herdr adapter");
  const corePipe = /^\\\\\.\\pipe\\herdr-core-/i.test(get("HERDR_SOCKET_PATH") ?? "");
  if (selected === "standalone" && windows && (coreHints || corePipe || !standalone)) {
    return result("unavailable", "Standalone attachment unverified. Attach standalone Herdr or explicitly select Core.");
  }
  if (selected === "core" && (!windows || standalone)) {
    return result("unavailable", "Core Windows attachment is ambiguous or unsupported");
  }
  const pane = get("HERDR_PANE_ID");
  if (selected === "standalone" && (!standalone || !matches(/^w\d+:p[A-Za-z0-9_-]+$/, pane))) return result("skipped");
  const options = { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 3000, maxBuffer: limit };
  const source = "openspec-delivery";
  let executable;
  try {
    const override = windows && selected === "standalone" && get("HERDR_BIN_PATH");
    if (override && (!qualifiedWindowsPath(override) || !/\.exe$/i.test(override))) throw new Error();
    executable = override || (selected === "core" ? "hc" : "herdr");
    if (windows) {
      const directories = (get("PATH") ?? "").split(";").map(value => value.replace(/^"(.*)"$/, "$1"))
        .filter(qualifiedWindowsPath);
      executable = lookup(executable, { PATH: directories.join(";"), PATHEXT: get("PATHEXT") }, platform);
      if (!/\.exe$/i.test(executable)) throw new Error();
    }
  } catch {
    return result("unavailable", "Selected native Herdr executable is unavailable");
  }
  const call = args => run(executable, args, { ...options, env });
  if (selected === "core") {
    if (!matches(/^t[0-9a-z]+$/i, terminal) || !matches(/^[0-9a-f]{32}$/i, coreId) ||
        !qualifiedWindowsPath(cwd) || !matches(/^\d+\.\d+\.\d+$/, coreVersion) ||
        !matches(/^\d+:[1-9]\d*$/, directoryId) ||
        !Number.isSafeInteger(createdMs) || createdMs <= 0 || !Number.isSafeInteger(pid) || pid <= 0) {
      return result("unavailable", "Supply the qualified Core version and retained runtime, terminal and worktree binding");
    }
    try {
      if (coreVersion !== qualifiedCoreVersion ||
          call(["--version"]).trim() !== `hc ${coreVersion}`) return result("unavailable", "Core client version is unqualified");
      const status = parseJson(call(["server", "status"]));
      if (status.core?.id !== coreId || status.version !== coreVersion) {
        return result("unavailable", "Core identity or qualified server version is unverified");
      }
      const observed = parseJson(call(["get", terminal, "--json"]));
      if (observed.address !== terminal || observed.state !== "live" || typeof observed.cwd !== "string" ||
          !qualifiedWindowsPath(observed.cwd) || observed.created_ms !== createdMs || observed.pid !== pid ||
          directoryIdentity(observed.cwd) !== directoryId || directoryIdentity(cwd) !== directoryId) {
        return result("unavailable", "Core terminal identity or worktree is unverified");
      }
      return result("observed");
    } catch {
      return result("unavailable", "Core observation failed. Inspect the selected attachment before retrying.");
    }
  }
  const reportAgent = () => {
    const state = record.state === "working" || record.state === "blocked" ? record.state : "idle";
    call(["pane", "report-agent", pane, "--source", source, "--agent", source, "--state", state]);
    return result("agent");
  };
  try {
    let agent;
    try { agent = parseJson(call(["agent", "get", pane])); }
    catch (error) {
      if ([error.stderr, error.stdout].some(stream => /server_not_running/.test(String(stream ?? "")))) {
        return result("unavailable", windows
          ? "Standalone server_not_running. Attach standalone Herdr or explicitly select Core."
          : "Standalone server_not_running. Restore the standalone Herdr attachment.");
      }
      if (error.status !== 1 || !error.stderr) return result("unavailable");
      const response = parseJson(error.stderr);
      if (response.error?.code !== "agent_not_found") return result("unavailable");
      if (windows) return result("unavailable", "Standalone cannot verify the retained Windows Driver worktree binding.");
      const paneResponse = parseJson(call(["pane", "get", pane]));
      const observed = paneResponse.result?.pane;
      if (observed?.pane_id !== pane || !text(observed.terminal_id) || observed.agent != null ||
        observed.agent_session != null || observed.launch_pending) return result("unavailable");
      return reportAgent();
    }
    const owner = agent.result?.agent;
    if (owner?.pane_id !== pane || !text(owner.terminal_id) || !text(owner.agent)) return result("unavailable");
    if (windows) return result("unavailable", "Standalone cannot verify the retained Windows Driver worktree binding.");
    if (owner.agent === source && owner.agent_session == null && !owner.launch_pending) return reportAgent();
    call(["pane", "report-metadata", pane, "--source", source, "--token", `delivery_stage=${record.stage}`]);
    return result("metadata");
  } catch {
    return result("unavailable");
  }
}

function main() {
  if (process.argv[2] === "describe") {
    const { values, tokens } = parseArgs({ args: process.argv.slice(3), tokens: true,
      options: { kind: { type: "string" }, json: { type: "boolean" } } });
    need(tokens.length === 2 && values.json && ["driver", "decision"].includes(values.kind),
      "Use describe --kind driver|decision --json");
    return handoverSchemas()[values.kind];
  }
  const { values, tokens } = parseArgs({ options: {
    schema: { type: "boolean" }, template: { type: "string" },
    "records-dir": { type: "string" }, "change-id": { type: "string" }, json: { type: "string" },
    "read-decision": { type: "boolean" }, "report-herdr": { type: "boolean" },
    "herdr-adapter": { type: "string" }, "herdr-terminal": { type: "string" },
    "herdr-cwd": { type: "string" }, "herdr-core-id": { type: "string" },
    "herdr-core-version": { type: "string" }, "herdr-created-ms": { type: "string" }, "herdr-pid": { type: "string" },
    "herdr-directory-id": { type: "string" },
    at: { type: "string" }, "max-age-seconds": { type: "string" }, "plan-commit": { type: "string" },
    "plan-digest": { type: "string" }, candidate: { type: "string" }, stage: { type: "string" },
  }, tokens: true });
  need(new Set(tokens.map(({ name }) => name)).size === tokens.length, "Duplicate CLI option");
  if (values.template !== undefined) {
    need(tokens.length === 1, "Use --template alone");
    return template(values.template);
  }
  if (values.schema) {
    need(tokens.length === 1, "Use --schema alone");
    return handoverSchemas();
  }
  const { "records-dir": root, "change-id": change, json } = values;
  need(conforms(identifier, change), "Invalid change ID");
  need(typeof root === "string" && path.isAbsolute(root), "Use an absolute records directory");
  const readOnly = ["at", "max-age-seconds", "plan-commit", "plan-digest", "candidate", "stage"];
  const adapter = values["herdr-adapter"];
  const coreOptions = ["herdr-terminal", "herdr-cwd", "herdr-core-id", "herdr-core-version", "herdr-created-ms", "herdr-pid", "herdr-directory-id"];
  need((adapter === undefined || ["core", "standalone"].includes(adapter)) &&
    (values["report-herdr"] || (adapter === undefined && coreOptions.every(key => values[key] === undefined))) &&
    (adapter === "core" || coreOptions.every(key => values[key] === undefined)), "Invalid Herdr reporting options");
  if (values["read-decision"]) {
    need(json === undefined && !values["report-herdr"], "Decision reads cannot write or report");
    return readDecision(root, change, values);
  }
  need(json !== undefined && readOnly.every((option) => values[option] === undefined), "Use --json or --read-decision");
  const record = handover(parseJson(json), change);
  publishHandover(root, change, record);
  return { status: "written", ...(values["report-herdr"] ? reportHerdr(record, {
    adapter, terminal: values["herdr-terminal"], cwd: values["herdr-cwd"], coreId: values["herdr-core-id"],
    coreVersion: values["herdr-core-version"], createdMs: Number(values["herdr-created-ms"]), pid: Number(values["herdr-pid"]),
    directoryId: values["herdr-directory-id"],
  }) : {}) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) try {
  process.stdout.write(JSON.stringify(main()) + "\n");
} catch (error) {
  process.stderr.write(`handover-write: ${error.message}\n`);
  process.exitCode = 1;
}

// Batch evidence is stricter than legacy manual handover reads.
export function privateEvidence(file, optional = false) {
  const parent = verifyPrivateDirectory(path.dirname(file));
  if (process.platform !== "win32") need((parent.mode & 0o777n) === 0o700n, "Directory mode");
  const bytes = readBytes(file, limit, { missing: optional, ownerOnly: true });
  return bytes && parseRecordJson(bytes);
}

function entries(directory) {
  verifyPrivateDirectory(directory);
  return readdirSync(directory, { withFileTypes: true }).map(entry => {
    need(entry.isDirectory() || entry.isFile(), "Unsafe history entry");
    return { name: entry.name, directory: entry.isDirectory(), file: path.join(directory, entry.name) };
  });
}

export const safeText = value => typeof value === "string" && value.trim() === value && value.length &&
  !/[\p{Cc}\u2028\u2029]/u.test(value);

export function readBound(file, digest) {
  const value = privateEvidence(file);
  const bytes = readBytes(file, 65536, { ownerOnly: true });
  const actual = createHash("sha256").update(bytes).digest("hex");
  need(actual === digest && equal(parseRecordJson(bytes), value), "Seal changed");
  return value;
}

export function waveState(batch, observation) {
  batch.reason = "authority";
  const { root, request, launch } = batch;
  const { project, wave_id, slots } = request;
  const now = Date.now();
  need(typeof observation.wave_train === "boolean" && typeof observation.claim_wave_train === "boolean",
    "Unclear wave bounds");
  let grant;
  if (observation.wave_train || observation.claim_wave_train) {
    const raw = readBound(path.join(root, "grant.json"), observation.grant_sha256);
    grant = coreGrantBounds(root, raw, observation, launch);
    need(grant.project === project && grant.grant_id === observation.grant_id && safeText(grant.grant_id) &&
      utc(grant.deadline) === utc(observation.deadline) && utc(grant.deadline) > now && utc(grant.issued_at) <= now &&
      grant.revoked !== true && observation.grant_current === true && (!launch || observation.route_separated === true) &&
      ["auto_promote", "auto_approve"].every(key => typeof grant[key] === "boolean" &&
        grant[key] === observation[key]) && !["change_id", "phase", "action", "decision", "grants",
        "decision_id", "approval", "planCommit", "candidate"].some(key => Object.hasOwn(grant, key)),
      "Wave-Train authority");
    if (launch) need(Number.isSafeInteger(grant.waves_remaining) && grant.waves_remaining >= 0 &&
      observation.dedicated === true, "Wave ceiling");
  }
  if (!launch) return { grant };
  batch.reason = "history";
  const state = batch.readHistory(root, project, grant, now);
  const start = state.byWave.get(wave_id);
  if (start) {
    need(start.route !== "tick" && start.grant_id === (grant?.grant_id ?? null) &&
      slots.every(slot => start.changes.includes(slot.change_id)) &&
      (batch.start ? equal(start, batch.start) : observation.recovery === true &&
        safeText(observation.recovery_reference) && observation.recovery_reference !== observation.reference &&
        observation.reconciled === true), "Wave already started");
  } else {
    need(!batch.start && !observation.recovery && (!grant || state.consumed < grant.waves_remaining),
      "No capacity or missing start");
  }
  if (grant) need(state.consumed <= grant.waves_remaining, "Contradictory balance");
  return { ...state, start, grant };
}

// Canonical runner grants use epoch times and immutable ceilings. Only the
// independently verified extension ledger may increase the effective limits.
export function coreGrantBounds(root, raw, observation, launch) {
  const canonical = ["schema_version", "issued_at_ms", "expires_at_ms", "max_wall_hours",
    "max_waves", "auto_promote_loop_improvements", "pause_file"].some(key => Object.hasOwn(raw, key));
  if (!canonical) return raw;
  const grant = validatedGrant(raw);
  need(!grant.decisionRecordsRoot || grant.decisionRecordsRoot === root, "Wrong decision root");
  for (const name of ["wave-train.pause", grant.pause_file]) {
    need(!lstatSync(path.join(root, name), { throwIfNoEntry: false }), "Paused");
  }
  const bounds = effectiveBounds(root, grant, grantDigest(grant), observation.extension_receipt);
  const deadline = Math.min(grant.expires_at_ms, bounds.deadline);
  const promote = grant.auto_promote_loop_improvements;
  need((!Object.hasOwn(raw, "issued_at") || utc(raw.issued_at) === grant.issued_at_ms) &&
    (!Object.hasOwn(raw, "deadline") || utc(raw.deadline) === deadline) &&
    (!Object.hasOwn(raw, "auto_promote") || raw.auto_promote === promote) &&
    (!Object.hasOwn(raw, "auto_approve") || typeof raw.auto_approve === "boolean"), "Conflicting grant bounds");
  if (launch && Object.hasOwn(raw, "waves_remaining")) {
    need(raw.waves_remaining === bounds.max_waves, "Conflicting wave ceiling");
  }
  return { ...raw, issued_at: new Date(grant.issued_at_ms).toISOString(),
    deadline: new Date(deadline).toISOString(), auto_promote: promote, auto_approve: raw.auto_approve ?? false,
    waves_remaining: bounds.max_waves };
}

function tickStart(file, name, project, validateWave) {
  const checkpoint = validateWave(parseRecordJson(readBytes(file, 1024 * 1024, { ownerOnly: true })));
  const { grant_id, wave_id, wave_ordinal, started_at, members } = checkpoint;
  need(wave_id === grant_id + "-wave-" + wave_ordinal && name === wave_id + ".json", "Tick wave identity");
  return { project, wave_id, grant_id, route: "tick", created_at: started_at,
    changes: members.map(member => member.change_id) };
}

function collectHistory(root, project, changeOnly, validateWave) {
  const launches = [], handovers = [], retirements = [], starts = [], attempts = [];
  function scan(directory, change) {
    for (const entry of entries(directory)) {
      if (entry.directory) {
        if (["launch-history", "attempts", "history"].includes(entry.name)) scan(entry.file, change);
        continue;
      }
      const history = ["launch-history", "attempts", "history"].includes(path.basename(directory));
      if (!history && !/^(?:launch|driver-handover|driver-retirement|launch-history|session-binding|attempt-.*|launch-.*)\.json$/.test(entry.name)) continue;
      const record = privateEvidence(entry.file);
      for (const row of Array.isArray(record) ? record : [record]) {
        need(row.change_id === change, "History change differs");
        if (entry.name === "driver-handover.json") handovers.push(row);
        else if (entry.name === "driver-retirement.json") retirements.push(row);
        else if (entry.name.startsWith("attempt-")) attempts.push(row);
        else launches.push(row);
      }
    }
  }
  if (changeOnly) {
    scan(path.join(root, changeOnly), changeOnly);
    const nested = path.join(root, "changes", changeOnly);
    if (lstatSync(nested, { throwIfNoEntry: false })) scan(nested, changeOnly);
    return { launches, handovers, retirements, starts, attempts };
  }
  for (const item of entries(root)) {
    if (item.name === "waves") {
      for (const wave of entries(item.file)) {
        if (!wave.directory) {
          if (/-wave-[0-9]+\.json$/.test(wave.name)) {
            starts.push(tickStart(wave.file, wave.name, project, validateWave));
            continue;
          }
          need(/(?:index|ledger).*\.json$/.test(wave.name), "Unknown wave index");
          launches.push(...privateEvidence(wave.file));
          continue;
        }
        const start = privateEvidence(path.join(wave.file, "wave-launch.json"), true);
        if (start) {
          need(start.wave_id === wave.name, "Start identity");
          starts.push(start);
        }
        for (const file of entries(wave.file)) {
          if (/(?:index|ledger).*\.json$/.test(file.name)) launches.push(...privateEvidence(file.file));
        }
      }
    } else if (item.name === "changes") {
      for (const change of entries(item.file)) {
        if (change.directory) scan(change.file, change.name);
      }
    } else if (item.directory && changeId.test(item.name)) scan(item.file, item.name);
    else if (/wave.*(?:index|ledger)/.test(item.name)) launches.push(...privateEvidence(item.file));
  }
  return { launches, handovers, retirements, starts, attempts };
}

export function relayHistory(root, project, change, now) {
  const history = collectHistory(root, project, change);
  return reconcileWaveHistory(root, project, null, now, history).records;
}

// The tick runner imports the Core launcher through the decision bridge.
// Resolve its validator after CLI initialization, before taking the dispatch lock.
export async function launchHistoryReader() {
  const { validateWave } = await import("./runner-custody.mjs");
  return (root, project, grant, now) => reconcileWaveHistory(root, project, grant, now,
    collectHistory(root, project, undefined, validateWave));
}

export function reconcileWaveHistory(root, project, grant, now, history) {
  const { launches, handovers, retirements, starts, attempts } = history;
  const byWave = new Map(), byAttempt = new Map(), sessions = new Map();
  let consumed = 0;
  for (const start of starts) {
    need(start.project === project && text(start.wave_id) && !byWave.has(start.wave_id) &&
      utc(start.created_at) <= now && Array.isArray(start.changes) && start.changes.length, "Invalid wave start");
    byWave.set(start.wave_id, start);
    if (grant && start.grant_id === grant.grant_id) {
      need(start.route !== "tick" && utc(start.created_at) >= utc(grant.issued_at), "Invalid dedicated start");
      consumed++;
    } else if (grant) need(utc(start.created_at) < utc(grant.issued_at), "Mixed wave routes");
  }
  for (const record of [...launches, ...attempts]) {
    const time = utc(record.created_at);
    need(time <= now && matches(changeId, record.change_id) && text(record.attempt) &&
      text(record.phase) && text(record.wave_id), "Unverified launch");
    const start = byWave.get(record.wave_id);
    if (grant && !(time < utc(grant.issued_at) && record.grant_id !== grant.grant_id &&
      (text(record.grant_id) || ["manual", "legacy"].includes(record.route) ||
        (record.grant_id === null && start?.grant_id === null && !Object.hasOwn(record, "route"))))) {
      need(start && record.grant_id === grant.grant_id && start.grant_id === grant.grant_id,
        "Missing start or mixed route");
    }
    if (start) need(start.grant_id === record.grant_id && utc(start.created_at) <= time &&
      start.changes.includes(record.change_id), "Conflicting start");
    if (record.session) {
      need(!sessions.has(record.session) || sessions.get(record.session) === record.attempt, "Reused session");
      sessions.set(record.session, record.attempt);
    }
    const old = byAttempt.get(record.attempt);
    if (old) {
      for (const key of ["change_id", "phase", "base", "wave_id", "grant_id", "route", "created_at", "session", "retired", "retired_at"]) {
        if (Object.hasOwn(old, key) && Object.hasOwn(record, key)) need(old[key] === record[key], "Conflicting history");
      }
    }
    byAttempt.set(record.attempt, { ...old, ...record });
  }
  const records = [...byAttempt.values()];
  for (const hand of handovers) {
    const matches = records.filter(row => row.change_id === hand.change_id &&
      (!hand.attempt || row.attempt === hand.attempt) && (!hand.session || row.session === hand.session) &&
      (hand.attempt || hand.session || (row.session && row.binding?.id === row.session &&
        row.binding.attempt === row.attempt && utc(row.created_at) <= utc(hand.updated_at) &&
        (!row.retired_at || utc(hand.updated_at) <= utc(row.retired_at)))));
    need(matches.length === 1 && utc(hand.updated_at) >= utc(matches[0].created_at) &&
      utc(hand.updated_at) <= now && ["grant_id", "wave_id"].every(key =>
        !Object.hasOwn(hand, key) || matches[0][key] === hand[key]), "Ambiguous handover");
  }
  for (const retirement of retirements) {
    const source = byAttempt.get(retirement.attempt);
    need(source && source.phase === retirement.phase && source.change_id === retirement.change_id &&
      retirement.retired === true && source.retired !== false &&
      (!source.retired_at || source.retired_at === retirement.retired_at), "Retirement conflict");
    Object.assign(source, { retired: true, retired_at: retirement.retired_at });
  }
  for (const row of records) {
    if (row.retired || row.retired_at) need(row.retired === true && utc(row.retired_at) >= utc(row.created_at) &&
      utc(row.retired_at) <= now, "Invalid retirement");
  }
  return { records, byWave, consumed };
}

export function admitRelay(value, checkpoint, proof, now) {
  const { change_id, head, stage, planCommit, planDigest } = checkpoint;
  need(Buffer.byteLength(JSON.stringify(value) + "\n") <= limit, "Decision size");
  handover(checkpoint, change_id);
  need(["ready", "blocked"].includes(checkpoint.state) && matches(sha, head) &&
    utc(checkpoint.updated_at) <= utc(value.issued_at), "Stale checkpoint");
  const expected = { change_id, stage, planCommit, planDigest, candidate: head };
  need(compareDecision(value, expected, now, decision.freshness.defaultSeconds).status === "current" &&
    value.change_id === change_id && proof.change_id === change_id && proof.action === value.action &&
    proof.stage === stage && proof.head === head && proof.decision_id === value.decision_id &&
    proof.approved === true && proof.remaining === true && utc(proof.expires_at) > now &&
    utc(proof.issued_at) <= utc(value.issued_at) && proof.revoked === false, "Decision authority");
  if (stage === "freeze-ready") need(proof.planCommit === planCommit && proof.planDigest === planDigest,
    "Wrong plan");
  if (value.action === "finish") need(proof.finish === true && proof.candidate === head, "Finish grant");
  if (["approve-and-run", "retry"].includes(value.action)) need(proof.execution === true, "Execution grant");
  need(text(proof.reference) && text(proof.grantReference) && proof.reference !== proof.grantReference,
    "Separate grants required");
}

export function publishRelay(root, value, beforePublish) {
  const file = pathname(root, value.change_id, "supervisor-decision.json");
  const bytes = Buffer.from(JSON.stringify(value) + "\n");
  need(bytes.length <= limit && validDecision(value), "Invalid decision");
  const key = createHash("sha256").update(value.decision_id).digest("hex");
  withPrivateRecordUpdate(file, () => {
    const prior = privateEvidence(file, true);
    need(!prior || (validDecision(prior) && prior.change_id === value.change_id &&
      prior.decision_id !== value.decision_id && utc(prior.issued_at) < utc(value.issued_at)), "Decision replay");
    beforePublish();
    publishBytes(path.join(root, "decision-" + key + ".json"), bytes);
    publishBytes(file, bytes, { replace: true, beforePublish });
    need(readBytes(file, limit, { ownerOnly: true }).equals(bytes), "Decision readback");
  });
}
