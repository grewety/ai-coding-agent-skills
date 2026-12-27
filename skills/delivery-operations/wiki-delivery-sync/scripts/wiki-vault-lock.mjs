import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync, renameSync, rmdirSync, unlinkSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import { git, nativePathKey, sha256Hex, withLock } from "./lib.mjs";
import { privateRecordsRoot, publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

export function privateFolder(parent, name) {
  const dir = path.join(parent, name);
  try { mkdirSync(dir, { mode: 0o700 }); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  verifyPrivateDirectory(dir);
  return dir;
}

export function vaultState(root) {
  const vault = realpathSync.native(root);
  const id = sha256Hex(nativePathKey(vault));
  const fallback = path.join(path.dirname(vault), ".vault-state-" + id);
  const state = process.env.VAULT_STATE ?? fallback;
  if (!path.isAbsolute(state) || path.resolve(state) !== state ||
      !path.relative(vault, state).startsWith(".." + path.sep) && !path.isAbsolute(path.relative(vault, state))) {
    throw new Error("Select an absolute VAULT_STATE outside the vault");
  }
  if (process.platform !== "win32" && process.env.WSL_DISTRO_NAME && /^\/mnt\/[a-z]\//i.test(vault)) {
    throw new Error("Use the native Windows vault writer");
  }
  if (process.platform === "win32" && vault.startsWith("\\\\")) throw new Error("Use a native vault checkout");
  // A single canonical locator prevents two projects from selecting disjoint locks.
  const locator = privateFolder(path.dirname(fallback), path.basename(fallback));
  const binding = path.join(locator, "state.json");
  const expected = Buffer.from(JSON.stringify({ state, host: hostname(), platform: process.platform }));
  if (!lstatSync(binding, { throwIfNoEntry: false })) {
    try { publishBytes(binding, expected); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  if (!readBytes(binding, 8192).equals(expected)) throw new Error("Conflicting VAULT_STATE for this vault");
  privateFolder(path.dirname(state), path.basename(state));
  privateRecordsRoot(state);
  const pin = path.join(state, "vault.json");
  const bytes = Buffer.from(JSON.stringify({ id, host: hostname(), platform: process.platform }));
  if (!lstatSync(pin, { throwIfNoEntry: false })) {
    try { publishBytes(pin, bytes); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  if (!readBytes(pin, 1024).equals(bytes)) throw new Error("Vault state binding mismatch");
  return state;
}

const ownerFile = dir => path.join(dir, "owner.json");
function readOwner(dir) {
  verifyPrivateDirectory(dir);
  return readBytes(ownerFile(dir), 2048);
}

function abandoned(bytes) {
  const owner = JSON.parse(bytes);
  if (owner.host !== hostname() || !Number.isSafeInteger(owner.pid) || owner.pid <= 0 ||
      !Number.isSafeInteger(owner.created) || owner.created <= 0 || Date.now() - owner.created < 30000 ||
      !Number.isFinite(owner.started) || !/^[0-9a-f-]{36}$/.test(owner.token)) return false;
  // A reused PID is a hold. Never infer death from age or access denial.
  try { process.kill(owner.pid, 0); }
  catch (error) { return error.code === "ESRCH"; }
  return false;
}

function removeOwned(dir, bytes) {
  if (!readOwner(dir).equals(bytes)) throw new Error("Vault lock owner changed");
  unlinkSync(ownerFile(dir));
  rmdirSync(dir);
}

function recover(lock) {
  const guard = lock + ".recovery";
  try { mkdirSync(guard, { mode: 0o700 }); }
  catch (error) { if (error.code === "EEXIST") return; throw error; }
  try {
    let bytes;
    try { bytes = readOwner(lock); }
    catch { return; } // Acquisition or release in progress, or unverifiable.
    if (!abandoned(bytes) || !readOwner(lock).equals(bytes)) return;
    const quarantine = lock + "." + randomUUID();
    renameSync(lock, quarantine);
    removeOwned(quarantine, bytes);
  } finally { rmdirSync(guard); }
}

export function withVaultLock(root, operation) {
  const lock = path.join(vaultState(root), "vault-git.lock");
  const deadline = performance.now() + 10000;
  for (;;) {
    try { mkdirSync(lock, { mode: 0o700 }); break; }
    catch (error) { if (error.code !== "EEXIST") throw error; }
    if (performance.now() >= deadline) throw new Error("Vault Git lock busy or unverifiable");
    recover(lock);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 35 + Math.random() * 45);
  }
  const bytes = Buffer.from(JSON.stringify({ pid: process.pid, token: randomUUID(), host: hostname(),
    started: Math.floor(Date.now() - process.uptime() * 1000), created: Date.now() }));
  verifyPrivateDirectory(lock);
  publishBytes(ownerFile(lock), bytes);
  try { return withLock(root, operation); }
  finally { removeOwned(lock, bytes); }
}

export function withBriefLock(root, values, operation) {
  return withVaultLock(root, () => {
    if (!process.env.VAULT_STATE) return operation();
    if (!values.commitTransition) throw new Error("Shared VAULT_STATE writes require explicit --commit");
    requireClean(root);
    const result = operation();
    requireClean(root);
    return result;
  });
}

export function requireClean(root) {
  if (git(root, ["status", "--porcelain", "--untracked-files=all"]).stdout) {
    throw new Error("Reconcile dirty primary vault before writing");
  }
}
