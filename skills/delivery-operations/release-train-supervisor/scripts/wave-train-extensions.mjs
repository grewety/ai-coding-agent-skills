import { createHash } from "node:crypto";
import { closeSync, constants, fsyncSync, lstatSync, openSync, readdirSync } from "node:fs";
import path from "node:path";
import { wallDeadline } from "./decision-gate-bridge.mjs";
import { privateRecordsRoot, publishBytes, readBytes, withPrivateRecordUpdate } from "./record-io.mjs";

const ledger = "wave-train-extensions.json";
const prefix = "wave-train-extension-receipt-";
const limit = 4 * 1024 * 1024;
const hash = value => createHash("sha256").update(value).digest("hex");
const bytes = value => Buffer.from(JSON.stringify(value) + "\n");
const encode = entries => bytes({ schema_version: 1, entries });
const exists = file => Boolean(lstatSync(file, { throwIfNoEntry: false }));
const positive = value => Number.isSafeInteger(value) && value > 0;
const day = time => new Date(time).toISOString().slice(0, 10);
const fullId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;

function requireValid(value, message = "Invalid extension history") {
  if (!value) throw new Error(message);
}

function receipt(directory, entries) {
  return { directory_sha256: hash(directory), count: entries.length, sha256: hash(encode(entries)) };
}

function account(entries, grant, digest) {
  const ids = new Map();
  const totals = new Map();
  let deadline = wallDeadline(grant);
  let waves = grant.max_waves;
  let previous = 0;
  for (const entry of entries) {
    const { change_id: id, at, daily_waves, daily_hours, hours, project, grant_id, grant_sha256, authority } = entry;
    requireValid(typeof id === "string" && id.length <= 200 && fullId.test(id) && !ids.has(id) &&
      Number.isSafeInteger(at) && at >= previous && [daily_waves, daily_hours, entry.waves, hours].every(positive) &&
      typeof project === "string" && typeof grant_id === "string" && /^[a-f0-9]{64}$/.test(grant_sha256) &&
      typeof authority === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(authority));
    previous = at;
    ids.set(id, entry);
    const date = day(at);
    const total = totals.get(date) ?? { daily_waves, daily_hours, waves: 0, hours: 0 };
    total.waves += entry.waves;
    total.hours += hours;
    requireValid(daily_waves === total.daily_waves && daily_hours === total.daily_hours &&
      total.waves <= daily_waves && total.hours <= daily_hours, "Daily extension cap exceeded or changed");
    totals.set(date, total);
    if (grant_id !== grant.grant_id) continue;
    requireValid(project === grant.project && grant_sha256 === digest, "Extension grant mismatch");
    requireValid(at >= grant.issued_at_ms && at < deadline, "Extension outside grant time bounds");
    deadline += hours * 3600000;
    waves += entry.waves;
    requireValid(Number.isSafeInteger(waves) && Number.isSafeInteger(deadline) && deadline <= grant.expires_at_ms,
      "Extension exceeds absolute expiry or safe bounds");
  }
  return { ids, deadline, max_waves: waves, previous };
}

function syncDirectory(directory) {
  if (process.platform === "win32") return;
  const fd = openSync(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

function history(directory, expected) {
  const file = path.join(directory, ledger);
  const raw = readBytes(file, limit, { missing: true });
  const receipts = readdirSync(directory).filter(name => name.startsWith(prefix));
  if (!raw && !receipts.length && !expected) return [];
  requireValid(raw, "Missing extension ledger");
  const { entries } = JSON.parse(raw.toString("utf8"));
  requireValid(Array.isArray(entries) && entries.length && raw.equals(encode(entries)) &&
    receipts.length === entries.length && receipts.every(name => {
      const count = Number(name.slice(prefix.length, -5));
      return positive(count) && count <= entries.length && name === prefix + count + ".json";
    }), "Extension ledger rollback or invalid count");
  const latest = path.join(directory, prefix + entries.length + ".json");
  requireValid(readBytes(latest, 1024).equals(bytes(receipt(directory, entries))), "Extension receipt mismatch");
  if (expected) {
    requireValid(positive(expected.count) && expected.count <= entries.length &&
      bytes(expected).equals(bytes(receipt(directory, entries.slice(0, expected.count)))), "Extension handover mismatch");
  }
  return entries;
}

// Callers keep the digest of the immutable grant for claims and signatures.
export function effectiveBounds(directory, grant, digest, expected) {
  const file = path.join(directory, ledger);
  if (!expected && !exists(file) && !exists(file + ".update") &&
      !readdirSync(directory).some(name => name.startsWith(prefix))) {
    return { max_waves: grant.max_waves, deadline: wallDeadline(grant) };
  }
  return withPrivateRecordUpdate(file, () => {
    const entries = history(directory, expected);
    const { deadline, max_waves } = account(entries, grant, digest);
    return { deadline, max_waves, receipt: receipt(directory, entries) };
  });
}

export function verifyTimeAndPause(directory, grant, digest, clock, expected) {
  const { deadline } = effectiveBounds(directory, grant, digest, expected);
  const now = clock();
  requireValid(Number.isSafeInteger(now) && now >= grant.issued_at_ms &&
    now < Math.min(grant.expires_at_ms, deadline), "Wave-Train grant is outside its time bounds");
  checkPause(directory, grant);
}

function checkPause(directory, grant) {
  for (const name of ["wave-train.pause", grant.pause_file]) {
    requireValid(!exists(path.join(directory, name)), "Wave-Train paused");
  }
}

export function recordExtension({ directory, recordsRoot = directory, grant, changeId, readAuthority,
  extendWaves = 3, extendHours = 3, clock = Date.now, expectedReceipt }, digest) {
  requireValid(recordsRoot === directory && path.normalize(directory) === directory &&
    privateRecordsRoot(directory) === directory, "Extension root mismatch");
  const file = path.join(directory, ledger);
  return withPrivateRecordUpdate(file, () => {
    const entries = history(directory, expectedReceipt);
    const before = entries.length ? receipt(directory, entries) : undefined;
    const state = account(entries, grant, digest);
    const check = () => {
      const auth = readAuthority();
      const now = clock();
      requireValid(auth?.authorized === true && auth.revoked === false && auth.grant_sha256 === digest &&
        auth.change_id === changeId && auth.directory === directory &&
        auth.waves === extendWaves && auth.hours === extendHours &&
        Number.isSafeInteger(auth.expires_at_ms) && auth.expires_at_ms > now, "Missing live extension authority");
      requireValid(Number.isSafeInteger(now) && now >= grant.issued_at_ms && now >= state.previous &&
        now < Math.min(state.deadline, grant.expires_at_ms), "Extension outside grant time bounds");
      checkPause(directory, grant);
      return { now, auth };
    };
    const { now, auth } = check();
    const previous = state.ids.get(changeId);
    const entry = { change_id: changeId, at: previous?.at ?? now, project: grant.project,
      grant_id: grant.grant_id, grant_sha256: digest, authority: auth.reference,
      waves: extendWaves, hours: extendHours, daily_waves: auth.daily_waves ?? 12, daily_hours: auth.daily_hours ?? 12 };
    if (previous) {
      requireValid(bytes(entry).equals(bytes(previous)), "Conflicting extension replay");
      return { applied: false, receipt: receipt(directory, entries) };
    }
    entries.push(entry);
    const { max_waves, deadline } = account(entries, grant, digest);
    const raw = encode(entries);
    requireValid(raw.length <= limit, "Extension history requires reconciliation");
    const anchor = receipt(directory, entries);
    const original = bytes(auth);
    requireValid(history(directory, before).length === entries.length - 1, "Extension history changed");
    publishBytes(file, raw, { replace: true, beforePublish() {
      const fresh = check();
      requireValid(fresh.now >= now && day(fresh.now) === day(now) && bytes(fresh.auth).equals(original),
        "Extension authority or UTC day changed");
    } });
    syncDirectory(directory);
    publishBytes(path.join(directory, prefix + entries.length + ".json"), bytes(anchor));
    syncDirectory(directory);
    return { applied: true, receipt: anchor, max_waves, deadline };
  });
}
