import { createHash, randomUUID } from "node:crypto";
import { constants, realpathSync } from "node:fs";
import { userInfo } from "node:os";
import { link, lstat, mkdir, open, realpath, unlink, readdir, rename, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { absolute, digest, hash, jsonBytes, need, parseStrictJson, git, separate, utf8 } from "./review-inputs.mjs";
import { readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";

export const stateLimit = 1024 * 1024;
export const identifier = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(value);

async function canonicalPath(file) {
  need(absolute(file) && path.resolve(file) === file, "Invalid canonical runtime path");
  await safePath(file);
  need((process.platform === "win32" ? realpathSync.native(file) : await realpath(file)) === file, "Noncanonical runtime path");
}

function stateFile(directory, name) {
  need(typeof name === "string" && /^[a-z][a-z0-9-]*\.json$/.test(name), "Invalid retained state filename");
  return path.join(directory, name);
}

export async function privateDirectory(directory) {
  await canonicalPath(directory);
  const st = await lstat(directory, { bigint: true });
  need(st.isDirectory() && (process.platform === "win32" ? privatePath(directory, st) :
    st.uid === BigInt(process.getuid()) && (st.mode & 0o7777n) === 0o700n),
    "Expected an owner-private directory");
  return { device: String(st.dev), inode: String(st.ino) };
}

export async function syncDirectory(directory) {
  if (process.platform === "win32") return;
  const handle = await open(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { await handle.sync(); } finally { await handle.close(); }
}

export async function newDirectory(directory) {
  await safePath(directory, true);
  await mkdir(directory, { mode: 0o700 });
  await syncDirectory(path.dirname(directory));
  return privateDirectory(directory);
}

export async function readState(directory, name, optional = false, limit = stateLimit) {
  const file = stateFile(directory, name);
  await privateDirectory(directory);
  for (let retry = 0; ; retry++) {
    try {
      const bytes = await readClosed(file, limit, true);
      const value = parseStrictJson(bytes);
      need(bytes.equals(jsonBytes(value)), "Noncanonical retained runtime state");
      return value;
    } catch (error) {
      if (optional && error.code === "ENOENT") return null;
      // A concurrent publisher briefly has both its staging link and the sealed final link.
      if (error.message !== "Result is not sealed or still has a publication alias" || retry === 3) throw error;
      await delay(15);
    }
  }
}

export async function writeState(directory, name, value) {
  const file = stateFile(directory, name);
  await privateDirectory(directory);
  const temporary = path.join(directory, ".new-" + randomUUID());
  await writeClosed(temporary, jsonBytes(value), true);
  await link(temporary, file);
  await unlink(temporary);
  await syncDirectory(directory);
}

export async function trustedJson(locator) {
  need(absolute(locator?.path) && digest(locator.sha256), "Invalid independently retained locator");
  await canonicalPath(locator.path);
  await privateDirectory(path.dirname(locator.path));
  const bytes = await readClosed(locator.path, stateLimit, true);
  need(hash(bytes) === locator.sha256, "Trusted locator bytes changed");
  return parseStrictJson(bytes);
}

export async function pinnedFile(pin, { executable = false, limit = 512 * 1024 * 1024 } = {}) {
  need(absolute(pin?.path) && digest(pin.sha256), "Invalid local file pin");
  await canonicalPath(pin.path);
  const handle = await open(pin.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const st = await handle.stat({ bigint: true });
    need(st.isFile() && st.nlink === 1n && (process.platform === "win32" ? trustedHostPath(pin.path) === pin.path :
      [0n, BigInt(process.getuid())].includes(st.uid) && (st.mode & 0o6022n) === 0n && (!executable || (st.mode & 0o100n) !== 0n)) &&
      st.size > 0n && st.size <= BigInt(limit), "Unsafe, writable or oversized local runtime pin");
    const hasher = createHash("sha256");
    for await (const chunk of handle.createReadStream({ autoClose: false, start: 0, end: Number(st.size) - 1 })) hasher.update(chunk);
    const after = await lstat(pin.path, { bigint: true });
    need(st.ino === after.ino && st.dev === after.dev && st.size === after.size && st.ctimeNs === after.ctimeNs &&
      hasher.digest("hex") === pin.sha256, "Local runtime pin changed");
  } finally { await handle.close(); }
}

export const defaultRegistry = () => path.join(userInfo().homedir, ".exclusive-worker-runtime-v1");
const key = (identity) => hash(jsonBytes(identity));

export function normalizeRepository(remote) {
  need(typeof remote === "string" && remote.length <= 1024, "Invalid repository remote");
  const scp = remote.includes("://") ? null : /^(?:git@)?([a-zA-Z0-9.-]+):([a-zA-Z0-9_.\/-]+)$/.exec(remote);
  const source = scp ? `ssh://${scp[1]}/${scp[2]}` : remote;
  need(/^(?:https|ssh):\/\/(?:git@)?[a-zA-Z0-9.-]+(?::\d+)?\/[a-zA-Z0-9_.\/-]+$/.test(source), "Unresolved repository remote");
  const url = new URL(source);
  const spelling = source.slice(source.indexOf("/", source.indexOf("://") + 3) + 1).replace(/\/$/, "");
  let repository = spelling.replace(/\.git$/i, "");
  const port = url.protocol === "ssh:" && url.port === "22" ? "" : url.port;
  need((url.protocol === "ssh:" || !url.username) && !url.password &&
    repository.split("/").length >= 2 && repository.split("/").every((part) =>
      /^[a-zA-Z0-9_.-]+$/.test(part) && ![".", "..", ".git"].includes(part.toLowerCase())),
  "Unsafe repository remote identity");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (["github.com", "gitlab.com", "bitbucket.org"].includes(host)) repository = repository.toLowerCase();
  return host + (port ? ":" + port : "") + "/" + repository;
}

export function repositoryIdentity(workspace) {
  const root = utf8(git(workspace, "rev-parse", "--show-toplevel")).trimEnd();
  need((process.platform === "win32" ? path.normalize(root) : root) === workspace, "Checkout root identity changed");
  return normalizeRepository(utf8(git(workspace, "config", "--local", "--no-includes", "--get-all", "remote.origin.url")).trimEnd());
}

export const claimPath = (registry, repository, change) => path.join(registry, "claim-" + key([repository, change]));
export const slotPath = (registry, slot) => path.join(registry, "slot-" + key(slot));

export async function openRegistry(registry) {
  try { await newDirectory(registry); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  await privateDirectory(registry);
  return registry;
}

export async function acquireClaim(registry, assignment, prepare = async () => {}, reserve) {
  const directory = claimPath(registry, assignment.repository, assignment.change);
  try {
    await lstat(directory);
    return { directory, occupied: true };
  } catch (error) { if (error.code !== "ENOENT") throw error; }

  const owner = { ...assignment, claimId: randomUUID(), createdAt: Date.now() };
  const staging = path.join(registry, ".claim-" + owner.claimId);
  await newDirectory(staging);
  try {
    await writeState(staging, "owner.json", owner);
    const prepared = await prepare(staging, owner);
    const publish = () => rename(staging, directory);
    try {
      if (reserve) {
        if (!await reserve(prepared, publish)) {
          return { directory, occupied: false, prepared: { phase: "occupied", resource: "physical-role-slot" } };
        }
      } else await publish();
    } catch (error) {
      if (["EEXIST", "ENOTEMPTY"].includes(error.code)) return { directory, occupied: true };
      if (process.platform === "win32" && error.code === "EPERM") {
        // Windows reports access denied for a rename onto an existing
        // directory. Only classify it as a race after reading the winner.
        const winner = await readState(directory, "owner.json").catch(() => null);
        if (winner?.repository === assignment.repository && winner.change === assignment.change) {
          return { directory, occupied: true };
        }
      }
      throw error;
    }
    await syncDirectory(registry);
    return { directory, owner, occupied: false, prepared };
  } finally { await rm(staging, { recursive: true, force: true }); }
}

export async function reserveSlot(registry, slot, binding, publish = async () => {}) {
  const directory = slotPath(registry, slot);
  return serializedOperation(registry, async () => {
    const active = (await readdir(registry)).filter((name) => /^slot-[a-f0-9]{64}$/.test(name));
    need(active.length <= 128, "Physical slot inventory exceeds the finite bound");
    for (const name of active) {
      const other = await readState(path.join(registry, name), "reservation.json");
      if (other.profiles.some((previous) => binding.profiles.some((requested) =>
        !separate(previous.path, requested.path) || key(previous.id) === key(requested.id)))) return null;
    }
    try { await newDirectory(directory); }
    catch (error) {
      if (error.code === "EEXIST") return null;
      throw error;
    }
    try {
      await writeState(directory, "reservation.json", binding);
      // The callback performs only the atomic claim or attempt rename.
      await publish();
    } catch (error) {
      await rm(directory, { recursive: true, force: true });
      await syncDirectory(registry);
      throw error;
    }
    return directory;
  });
}

export async function exclusiveOperation(directory, callback) {
  const lock = path.join(directory, "operation");
  try { await newDirectory(lock); }
  catch (error) {
    if (error.code === "EEXIST") throw Object.assign(new Error("Concurrent or interrupted runtime operation; retain the assignment"),
      { runtimeLock: directory });
    throw error;
  }
  try { return await callback(); }
  finally {
    await rmdir(lock);
    await syncDirectory(directory);
  }
}

export async function serializedOperation(directory, callback) {
  const deadline = Date.now() + 3000;
  do {
    try { return await exclusiveOperation(directory, callback); }
    catch (error) {
      if (error.runtimeLock !== directory || Date.now() >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  } while (true);
}

// Move a settled generation out of the active namespace atomically, retaining its identity.
export async function retireReservation(directory, expected, proofSha256) {
  const retired = directory + "-retired-" + expected.claimId + "-" + expected.attempt;
  let alreadyRetired = false;
  try { alreadyRetired = (await lstat(retired)).isDirectory(); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const state = alreadyRetired ? retired : directory;
  const current = await readState(state, "reservation.json");
  need(key(current) === key(expected), "Physical slot ownership differs");
  const proof = await readState(state, "released.json", true);
  if (proof || alreadyRetired) need(proof?.proofSha256 === proofSha256, "Physical slot release proof differs");
  else await writeState(directory, "released.json", { proofSha256 });
  if (!alreadyRetired) {
    await rename(directory, retired);
    await syncDirectory(path.dirname(directory));
  }
}
