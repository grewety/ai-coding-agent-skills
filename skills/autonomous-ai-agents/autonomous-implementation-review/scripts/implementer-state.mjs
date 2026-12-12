import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import { userInfo } from "node:os";
import { link, lstat, mkdir, open, realpath, unlink, readdir, rename, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { absolute, fileLimit, jsonBytes, separate, sha, totalLimit, utf8 } from "./review-schemas.mjs";
import { sha256Value as digest } from "./low-touch-policy.mjs";
import { need } from "./role-config.mjs";
import { hashBytes as hash, parseStrictJson, privatePath, trustedHostPath } from "./agent-configuration.mjs";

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

const text = (v) => typeof v === "string" && v.trim().length > 0;
const clean = (value) => text(value) && !/[\x00-\x1f\x7f\ud800-\udfff]/.test(value);
export function artifactPath(p) {
  need(clean(p) && path.isAbsolute(p) && path.normalize(p) === p, "Unsafe absolute artifact path");
  return p;
}

async function checkedArtifactPath(p, leafMayBeAbsent = false) {
  artifactPath(p);
  const parts = p.slice(path.parse(p).root.length).split(path.sep).filter(Boolean);
  let current = path.parse(p).root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let stat;
    try { stat = await lstat(current); } catch (error) {
      if (error.code === "ENOENT" && leafMayBeAbsent && i === parts.length - 1) return p;
      throw error;
    }
    need(!stat.isSymbolicLink(), "Unsafe symlink artifact path");
    if (i < parts.length - 1) need(stat.isDirectory(), "Unsafe artifact ancestor");
  }
  return p;
}

export async function safePath(p, leafMayBeAbsent = false) {
  await checkedArtifactPath(p, leafMayBeAbsent);
}

export async function readClosed(p, maxBytes = 64 * 1024 * 1024, sealed = false) {
  const file = await checkedArtifactPath(p);
  const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK | (constants.O_NOFOLLOW ?? 0));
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
  const file = await checkedArtifactPath(p, true);
  need(process.platform === "win32" || Number.isInteger(constants.O_NOFOLLOW), "Exclusive no-follow creation unavailable");
  const handle = await open(file, constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0) | constants.O_WRONLY, 0o600);
  try {
    const stat = await handle.stat();
    need(stat.isFile() && stat.nlink === 1, "Unsafe capture sink");
    await handle.writeFile(bytes);
    if (sealed) await handle.chmod(0o400);
    await handle.sync();
  } finally { await handle.close(); }
}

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

const simpleGitKeys = { core: ["hookspath"], user: null, commit: [], remote: ["url", "fetch"], branch: ["remote", "merge"] };
const gitBooleanKeys = {
  core: ["filemode", "logallrefupdates", "ignorecase", "symlinks", "precomposeunicode"],
  commit: ["gpgsign"],
};

export function simpleGitConfig(config) {
  let section = "", format = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([A-Za-z][A-Za-z0-9.-]*)(?: "[A-Za-z0-9._/-]+")?\]$/.exec(line);
    if (header) { section = header[1].toLowerCase(); if (!Object.hasOwn(simpleGitKeys, section)) return false; continue; }
    const item = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*([^\\"#;]*)$/.exec(line);
    if (!section || !item || /[\x00-\x1f\u007f]/.test(item[2])) return false;
    const key = item[1].toLowerCase(), value = item[2].trim().toLowerCase();
    const boolean = value === "true" || value === "false";
    if (section === "core" && key === "repositoryformatversion") {
      if (value !== "0") return false;
      format = true;
    } else if (section === "core" && key === "bare") {
      if (value !== "false") return false;
    } else if (section !== "user" && !simpleGitKeys[section].includes(key) &&
      !(boolean && gitBooleanKeys[section]?.includes(key))) return false;
  }
  return format;
}

const gitText = (workspace, ...args) => utf8(git(workspace, ...args));
const gitMarker = (workspace) => path.join(workspace, ".git");
export const gitKey = (store, args) => store && `${store}\0${JSON.stringify(args)}`;
const objectOverrides = ["info/grafts", "objects/info/alternates", "objects/info/http-alternates"];
function readGitMetadata(directory, name) {
  need([".git", "commondir", "config", "packed-refs", "gitdir", "HEAD"].includes(name), "Unexpected Git metadata name");
  const fd = openSync(path.join(directory, name), constants.O_RDONLY);
  try {
    const size = Math.min(fstatSync(fd).size || 65536, 65536);
    const chunks = [];
    for (;;) {
      const buffer = Buffer.allocUnsafe(size);
      const count = readSync(fd, buffer);
      if (!count) return Buffer.concat(chunks).toString("utf8");
      chunks.push(buffer.subarray(0, count));
    }
  } finally { closeSync(fd); }
}

let windowsGitVerification;

function gitDirectoryFromMarker(workspace) {
  const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readGitMetadata(workspace, ".git"));
  return match ? path.resolve(workspace, match[1]) : null;
}

const statIfPresent = (file) => lstatSync(file, { throwIfNoEntry: false });

// Recheck physical identity and mutable topology before reusing cached objects.
function inspectLocalStore(workspace) {
  try {
    if (realpathSync(workspace) !== workspace) return null;
    const marker = gitMarker(workspace);
    const info = lstatSync(marker);
    if (info.isSymbolicLink()) return null;
    const gitDir = info.isDirectory() ? marker : info.isFile() ? gitDirectoryFromMarker(workspace) : null;
    if (!gitDir || realpathSync(gitDir) !== gitDir || !lstatSync(path.join(gitDir, "HEAD")).isFile()) return null;
    let common = gitDir;
    try { common = path.resolve(gitDir, readGitMetadata(gitDir, "commondir").trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    if (realpathSync(common) !== common || !lstatSync(path.join(common, "objects")).isDirectory()) return null;
    if (statIfPresent(path.join(gitDir, "shallow"))) return null;
    const config = readGitMetadata(common, "config");
    if (!simpleGitConfig(config)) return null;
    if ([...objectOverrides, "shallow"].some((name) => statIfPresent(path.join(common, name)))) return null;
    try { if (readdirSync(path.join(common, "refs/replace")).length) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    try { if (readGitMetadata(common, "packed-refs").includes("refs/replace/")) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const objects = path.join(common, "objects");
    if (realpathSync(objects) !== objects) return null;
    const identities = [gitDir, common, objects].map(name => statSync(name, { bigint: true }));
    if (identities.some(stat => stat.ino === 0n)) return null;
    return JSON.stringify([workspace, gitDir, common, objects,
      identities.map(stat => `${stat.dev}:${stat.ino}`), "sha1", hash(config)]);
  } catch { return null; }
}

export function verifiedStore(workspace) {
  const root = reviewGitRoots()?.get(workspace);
  if (!root?.simple) return null;
  return simpleRoot(workspace) === root.identity ? root.identity : null;
}

function simpleRoot(workspace) {
  const store = inspectLocalStore(workspace);
  if (!store) return null;
  try {
    if (process.platform === "win32") windowsGitExecutable(workspace, process.env.SystemRoot);
    const marker = gitMarker(workspace);
    const directory = lstatSync(marker).isDirectory();
    const dir = directory ? marker : gitDirectoryFromMarker(workspace);
    if (!dir || (!directory && path.resolve(dir, readGitMetadata(dir, "gitdir").trim()) !== marker)) return null;
    const head = readGitMetadata(dir, "HEAD");
    if (!/^(?:ref: refs\/[A-Za-z0-9._/-]+|[a-f0-9]{40})\r?\n$/.test(head) ||
        /\.\.|\/\/|(?:^|\/)\.|\.lock(?:\/|\r?$)|[/.]\r?$/m.test(head)) return null;
    return store;
  } catch { return null; }
}

function cacheableGit(args) {
  const [command, flag, first, second] = args;
  if (command === "ls-tree") { const i = args.indexOf("--full-tree"); return i > 0 && sha(args[i + 1]); }
  if (command === "rev-parse" && flag === "--verify" && args.length === 3) return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{commit\}$/.test(first);
  if (command === "merge-base" && flag === "--is-ancestor" && args.length === 4) return sha(first) && sha(second);
  if (command === "rev-list" && args.length === 5 &&
      ["--parents -n 1", "-n 1 --parents"].includes(args.slice(1, 4).join(" "))) return sha(args[4]);
  return false;
}

function windowsGitIdentity(searchPath) {
  for (const entry of searchPath.split(path.delimiter)) {
    if (!absolute(entry)) continue;
    let file;
    try {
      file = realpathSync(path.join(entry, "git.exe"));
      if (!lstatSync(file).isFile()) continue;
      accessSync(file, constants.X_OK);
    } catch { continue; }

    // Recheck ACL-relevant paths and the first PATH match before reuse.
    try {
      const directory = realpathSync(entry);
      const locations = new Set([file, path.dirname(file), directory, path.dirname(directory)]);
      const identity = [...locations].map((location) => {
        const stat = lstatSync(location, { bigint: true });
        need((location === file ? stat.isFile() : stat.isDirectory()) && stat.ino !== 0n && stat.ctimeNs > 0n,
          "Unverifiable Git executable or directory identity");
        return [location, stat.dev, stat.ino, stat.mode, stat.size, stat.birthtimeNs, stat.mtimeNs, stat.ctimeNs].map(String);
      });
      return { file, identity: JSON.stringify([entry, identity]) };
    } catch { return null; }
  }
  return null;
}

function windowsGitExecutable(workspace, systemRoot) {
  const searchPath = process.env.PATH ?? "";
  const root = realpathSync(workspace);
  const observed = windowsGitIdentity(searchPath);
  const verified = windowsGitVerification;
  if (verified && observed?.identity === verified.identity && searchPath === verified.searchPath &&
      systemRoot === verified.systemRoot && workspace === verified.workspace && root === verified.root &&
      performance.now() < verified.expires &&
      separate(workspace, observed.file) && separate(root, observed.file)) {
    return observed.file;
  }

  windowsGitVerification = undefined;
  const file = resolveInstalledExecutable("git", { searchPath, excluded: [workspace, root] });
  need(realpathSync(workspace) === root, "Git workspace changed during safety resolution");
  if (observed) {
    const confirmed = windowsGitIdentity(searchPath);
    need(confirmed?.identity === observed.identity && confirmed.file === file, "Git executable changed during safety resolution");
    windowsGitVerification = { identity: confirmed.identity, searchPath, systemRoot, workspace, root,
      expires: performance.now() + 10_000 };
  }
  return file;
}

function runGit(workspace, args, input, maxBuffer = totalLimit) {
  try {
    const windows = process.platform === "win32";
    const systemRoot = windows ? process.env.SystemRoot : undefined;
    const executable = windows ? windowsGitExecutable(workspace, systemRoot) : "/usr/bin/git";
    const disabled = windows ? "NUL" : "/dev/null";
    const settings = ["core.hooksPath=" + disabled, "core.quotePath=true", "core.fsmonitor=false",
      "core.untrackedCache=false", "diff.external=", "core.attributesFile=" + disabled];
    return execFileSync(executable, ["--no-pager", ...settings.flatMap((setting) => ["-c", setting]), ...args], {
      cwd: workspace, windowsHide: windows, env: {
        ...(windows ? { SystemRoot: systemRoot, PATH: path.dirname(executable),
          USERPROFILE: path.join(path.parse(workspace).root, "Nonexistent"),
          GIT_CONFIG_GLOBAL: disabled } : { PATH: "/usr/bin:/bin" }),
        HOME: "/nonexistent", XDG_CONFIG_HOME: "/nonexistent",
        GIT_CONFIG_NOSYSTEM: "1", GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1", GIT_NO_LAZY_FETCH: "1", LC_ALL: "C" },
      input, maxBuffer, timeout: 10000, stdio: [input ? "pipe" : "ignore", "pipe", "pipe"],
    });
  } catch { throw new Error("Git identity or bounded object read failed"); }
}

export function git(workspace, ...args) {
  const store = cacheableGit(args) && verifiedStore(workspace);
  const key = gitKey(store, args);
  const cached = snapshotGitBytes(key);
  if (cached) return cached;
  const bytes = runGit(workspace, args);
  if (key && verifiedStore(workspace) === store) snapshotGitBytes(key, bytes);
  return bytes;
}

function gitRoot(workspace, allowSimple = true, readGit = git) {
  const identity = allowSimple && simpleRoot(workspace);
  if (identity) return { identity, simple: true, format: "sha1" };
  const lines = utf8(readGit(workspace, "rev-parse", "--path-format=absolute", "--show-toplevel",
    "--git-dir", "--git-common-dir", ...["objects", ...objectOverrides].flatMap((name) => ["--git-path", name]),
    "--show-object-format")).split(/\r?\n/);
  const [root, gitDir, common, objects] = lines;
  const format = lines[7];
  need(lines.length === 9 && lines[8] === "" && path.normalize(root) === workspace &&
    lines.slice(1, 7).every(name => absolute(path.normalize(name))) &&
    ["sha1", "sha256"].includes(format), "Git workspace identity mismatch");
  need(!utf8(readGit(workspace, "for-each-ref", "--format=%(refname)", "refs/replace/")).trim(), "Unsupported Git replace references");
  need(!lines.slice(4, 7).some(statIfPresent), "Unsupported Git graft or alternate object store");
  const { dev, ino } = statSync(objects, { bigint: true });
  let configHash = null;
  try { configHash = hash(readFileSync(path.join(common, "config"))); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  return { identity: JSON.stringify([root, gitDir, common, objects, String(dev), String(ino), format, configHash]), format };
}

export async function verifiedGitRoot(workspace, readGit = git) {
  await safePath(workspace);
  await safePath(gitMarker(workspace));
  const root = gitRoot(workspace, readGit === git, readGit);
  const roots = reviewGitRoots();
  if (roots) {
    const previous = roots.get(workspace);
    need(!previous || previous.identity === root.identity, "Git object topology changed");
    if (!previous && roots.size >= 4096) roots.delete(roots.keys().next().value);
    roots.set(workspace, root);
  }
}

export function reviewRepositoryRoots(workspace) {
  const windows = process.platform === "win32";
  const common = path.normalize(gitText(workspace, "rev-parse", "--path-format=absolute", "--git-common-dir")
    .replace(windows ? /\r?\n$/ : /\n$/, ""));
  need(absolute(common), "Invalid Git common directory");
  const listing = gitText(workspace, "worktree", "list", "--porcelain", "-z");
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

export const regularGitFile = (entry) => ["100644", "100755"].includes(entry?.mode);

export function reviewBlobs(workspace, entries, limit = fileLimit) {
  const { identity, simple, format } = reviewGitRoots()?.get(workspace) ?? gitRoot(workspace);
  const witness = () => {
    const current = simple ? simpleRoot(workspace) : gitRoot(workspace, false).identity;
    need(current === identity, "Git object topology changed");
  };
  witness();
  const key = oid => simple && `${identity}\0blob\0${oid}`;
  const requests = new Map();
  const found = new Map();
  let remaining = totalLimit;
  for (const entry of entries) {
    if (!regularGitFile(entry) || found.has(entry.oid)) continue;
    const bytes = snapshotGitBytes(key(entry.oid));
    if (bytes) {
      need(bytes.length <= limit, "Whole-file export limit exceeded");
      found.set(entry.oid, bytes);
      remaining -= bytes.length;
    } else requests.set(entry.oid, limit);
  }
  for (const [oid, bytes] of readReviewBlobBatch(requests, format,
    (option, input, limit) => runGit(workspace, ["cat-file", option], input, limit), witness, remaining)) {
    snapshotGitBytes(key(oid), bytes);
    found.set(oid, bytes);
  }
  return found;
}
