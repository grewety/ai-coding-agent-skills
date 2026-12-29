import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync, renameSync, rmdirSync, unlinkSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import { git, nativePathKey, sha256Hex, withLock } from "./lib.mjs";
import { privateRecordsRoot, publishBytes, readBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";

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
    throw new Error("WSL2 DrvFs cannot safely lock this vault. From the vault root in native Windows PowerShell, run node scripts/wiki.mjs with the same command and Windows paths.");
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

function createOwner(dir) {
  const bytes = Buffer.from(JSON.stringify({ pid: process.pid, token: randomUUID(), host: hostname(),
    started: Math.floor(Date.now() - process.uptime() * 1000), created: Date.now() }));
  try { mkdirSync(dir, { mode: 0o700 }); }
  catch (error) { if (error.code === "EEXIST") return; throw error; }
  const created = lstatSync(dir, { bigint: true });
  try {
    verifyPrivateDirectory(dir);
    publishBytes(ownerFile(dir), bytes);
    return bytes;
  } catch (error) {
    const current = lstatSync(dir, { bigint: true, throwIfNoEntry: false });
    if (created.isDirectory() && current?.isDirectory() && sameNode(created, current)) {
      const owner = readBytes(ownerFile(dir), 2048, { missing: true });
      if (owner?.equals(bytes)) unlinkSync(ownerFile(dir));
      if (!owner || owner.equals(bytes)) rmdirSync(dir);
    }
    throw error;
  }
}

// Publish a populated guard in one rename. A crash before publication leaves
// only a unique staging directory, never an ownerless shared guard.
function recoveryGuard(guard) {
  if (lstatSync(guard, { throwIfNoEntry: false })) return;
  const staging = guard + "." + randomUUID();
  const bytes = createOwner(staging);
  if (!bytes) return;
  try {
    renameSync(staging, guard);
    return bytes;
  } catch (error) {
    removeOwned(staging, bytes);
    if (!["EEXIST", "ENOTEMPTY"].includes(error.code) && !lstatSync(guard, { throwIfNoEntry: false })) throw error;
  }
}

function recover(lock, depth = 0) {
  let bytes;
  try { bytes = readOwner(lock); }
  catch { return; }
  if (!abandoned(bytes) || depth >= 8) return;
  const guard = lock + ".recovery";
  const token = recoveryGuard(guard);
  if (!token) return recover(guard, depth + 1);
  try {
    let current;
    try { current = readOwner(lock); }
    catch { return; }
    if (!current.equals(bytes) || !abandoned(current)) return;
    const quarantine = lock + "." + randomUUID();
    renameSync(lock, quarantine);
    removeOwned(quarantine, bytes);
  } finally {
    const retired = guard + "." + randomUUID();
    if (!readOwner(guard).equals(token)) throw new Error("Recovery guard changed");
    renameSync(guard, retired);
    removeOwned(retired, token);
  }
}

export function withVaultLock(root, operation) {
  const lock = path.join(vaultState(root), "vault-git.lock");
  const deadline = performance.now() + 10000;
  let bytes;
  while (!(bytes = createOwner(lock))) {
    if (performance.now() >= deadline) throw new Error("Vault Git lock busy or unverifiable");
    recover(lock);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 35 + Math.random() * 45);
  }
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
