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
function day(time) {
  requireValid(Number.isSafeInteger(time) && time >= 0 && time <= 8.64e15, "Invalid extension timestamp");
  return new Date(time).toISOString().split("T")[0];
}
const fullId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;

function requireValid(value, message = "Invalid extension history") {
  if (!value) throw new Error(message);
}

function receipt(directory, entries) {
  return { directory_sha256: hash(directory), count: entries.length, sha256: hash(encode(entries)) };
}

function validateCredit(entry) {
  const id = entry.change_id;
  requireValid(typeof entry.authority === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(entry.authority) &&
    typeof id === "string" && fullId.test(id) &&
    typeof entry.friction_key === "string" && /^[a-z][a-z0-9-]{0,119}$/.test(entry.friction_key) &&
    id.slice(0, -27) === "feedback-" + entry.friction_key && entry.waves === 3 && entry.hours === 3 &&
    [entry.daily_waves, entry.daily_hours].every(value => positive(value) && value <= 12),
  "Invalid feedback credit");
}

function account(entries, grant, digest) {
  const ids = new Map();
  const totals = new Map();
  const credited = new Set();
  let deadline = wallDeadline(grant);
  let waves = grant.max_waves;
  let previous = 0;
  for (const entry of entries) {
    const { change_id: id, at, daily_waves, daily_hours, hours, project, grant_id, grant_sha256, authority } = entry;
    requireValid(typeof id === "string" && id.length <= 200 && fullId.test(id) && !ids.has(id) &&
      Number.isSafeInteger(at) && at >= previous && [daily_waves, daily_hours, entry.waves, hours].every(positive) &&
      typeof project === "string" && typeof grant_id === "string" && /^[a-f0-9]{64}$/.test(grant_sha256) &&
      typeof authority === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(authority));
    if (entry.friction_key !== undefined) {
      validateCredit(entry);
      requireValid(!credited.has(entry.friction_key), "Invalid feedback credit");
      credited.add(entry.friction_key);
    }
    previous = at;
    ids.set(id, entry);
    const date = day(at);
    const total = totals.get(date) ?? { daily_waves, daily_hours, waves: 0, hours: 0 };
    total.waves += entry.waves;
    total.hours += hours;
    requireValid(daily_waves === total.daily_waves && daily_hours === total.daily_hours &&
      Number.isSafeInteger(total.waves) && Number.isSafeInteger(total.hours) &&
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

export function validateReceipt(value) {
  requireValid(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).sort().join(",") === "count,directory_sha256,sha256" && positive(value.count) &&
    [value.directory_sha256, value.sha256].every(item => typeof item === "string" && /^[a-f0-9]{64}$/.test(item)),
  "Invalid extension handover receipt");
  return value;
}

function history(directory, expected) {
  if (expected !== undefined) validateReceipt(expected);
  const raw = readBytes(path.join(directory, ledger), limit, { missing: true });
  const names = new Set(readdirSync(directory).filter(name => name.startsWith(prefix)));
  if (!raw && !names.size && expected === undefined) return { entries: [], raw, receipts: [] };
  requireValid(raw, "Missing extension ledger");
  const { entries } = JSON.parse(raw.toString("utf8"));
  requireValid(Array.isArray(entries) && entries.length && raw.equals(encode(entries)) &&
    names.size === entries.length, "Extension ledger rollback or invalid count");

  // Hash each canonical prefix without serializing the entire history for every receipt.
  const running = createHash("sha256").update('{"schema_version":1,"entries":[');
  const directoryHash = hash(directory);
  const receipts = entries.map((entry, index) => {
    const count = index + 1;
    const name = prefix + count + ".json";
    requireValid(names.has(name), "Missing extension receipt");
    if (index) running.update(",");
    running.update(JSON.stringify(entry));
    const sha256 = running.copy().update("]}\n").digest("hex");
    const actual = readBytes(path.join(directory, name), 1024);
    requireValid(actual.equals(bytes({ directory_sha256: directoryHash, count, sha256 })), "Extension receipt mismatch");
    if (expected?.count === count) {
      requireValid(expected.directory_sha256 === directoryHash && expected.sha256 === sha256, "Extension handover mismatch");
    }
    return actual;
  });
  requireValid(!expected || expected.count <= entries.length, "Extension handover mismatch");
  return { entries, raw, receipts };
}

function stableHistory(directory, expected) {
  const guard = path.join(directory, ledger + ".update");
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try {
      requireValid(!exists(guard), "Extension writer busy");
      const first = history(directory, expected);
      const second = history(directory, expected);
      requireValid(!exists(guard) && (first.raw === null ? second.raw === null : second.raw && first.raw.equals(second.raw)) &&
        first.receipts.length === second.receipts.length &&
        first.receipts.every((raw, index) => raw.equals(second.receipts[index])), "Extension history changed");
      return second.entries;
    } catch (error) {
      if (attempt === 8) throw error;
      Atomics.wait(wait, 0, 0, Math.min(5 * 2 ** attempt, 50));
    }
  }
}

// Readers never acquire the writer guard, including the first publication.
export function effectiveBounds(directory, grant, digest, expected) {
  try {
    const entries = stableHistory(directory, expected);
    const { deadline, max_waves } = account(entries, grant, digest);
    return { deadline, max_waves, receipt: entries.length ? receipt(directory, entries) : undefined };
  } catch (cause) {
    throw Object.assign(new Error("Extension ledger reconciliation required: " + cause.message, { cause }),
      { code: "EXTENSION_LEDGER" });
  }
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
  extendWaves = 3, extendHours = 3, clock = Date.now, expectedReceipt, inbox = false }, digest) {
  requireValid(recordsRoot === directory && path.normalize(directory) === directory &&
    privateRecordsRoot(directory) === directory, "Extension root mismatch");
  const file = path.join(directory, ledger);
  return withPrivateRecordUpdate(file, () => {
    const { entries } = history(directory, expectedReceipt);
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
      ...(inbox && { friction_key: auth.friction_key }),
      waves: extendWaves, hours: extendHours, daily_waves: Object.hasOwn(auth, "daily_waves") ? auth.daily_waves : 12,
      daily_hours: Object.hasOwn(auth, "daily_hours") ? auth.daily_hours : 12 };
    if (inbox) validateCredit(entry);
    if (previous) {
      requireValid(bytes(entry).equals(bytes(previous)), "Conflicting extension replay");
      return { applied: false, replayed: true, receipt: receipt(directory, entries), max_waves: state.max_waves, deadline: state.deadline };
    }
    if (inbox) {
      requireValid(typeof auth.friction_key === "string" && !entries.some(row => row.friction_key === auth.friction_key),
        "Feedback key already credited");
      requireValid(!entries.length || expectedReceipt, "Missing extension history pin");
      const today = entries.filter(row => day(row.at) === day(now));
      requireValid(today.every(row => row.daily_waves === entry.daily_waves && row.daily_hours === entry.daily_hours),
        "Daily extension cap changed");
      if (today.reduce((sum, row) => sum + row.waves, extendWaves) > entry.daily_waves ||
          today.reduce((sum, row) => sum + row.hours, extendHours) > entry.daily_hours) {
        return { applied: false, capped: true, receipt: before };
      }
    }
    entries.push(entry);
    const { max_waves, deadline } = account(entries, grant, digest);
    const raw = encode(entries);
    requireValid(raw.length <= limit, "Extension history requires reconciliation");
    const anchor = receipt(directory, entries);
    const original = bytes(auth);
    requireValid(history(directory, before).entries.length === entries.length - 1, "Extension history changed");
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
