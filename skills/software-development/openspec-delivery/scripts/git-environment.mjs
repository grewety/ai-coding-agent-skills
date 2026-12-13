// Shared Git execution contract. Configuration and runtime locations remain trusted.
import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, readSync, realpathSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { planningLimits } from "./planning-inventory.mjs";
const refused = new Set(["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE", "GIT_GRAFT_FILE", "GIT_SHALLOW_FILE", "GIT_REPLACE_REF_BASE", "GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"]);
const runtime = ["PATH", "HOME", "XDG_CONFIG_HOME", "TMPDIR", "TMP", "TEMP"];
const windows = ["SystemRoot", "WINDIR", "ComSpec", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA"];
const selectors = ["GIT_CONFIG_GLOBAL", "GIT_CONFIG_SYSTEM", "GIT_CONFIG_NOSYSTEM"];
const windowsProcessBaseline = ["HOMEDRIVE", "HOMEPATH", "LOGONSERVER", "SYSTEMDRIVE", "USERDOMAIN", "USERNAME"];

function simpleConfig(config) {
  let section = "", format = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[([A-Za-z][A-Za-z0-9.-]*)(?: "[A-Za-z0-9._/-]+")?\]$/.exec(line);
    if (header) { section = header[1].toLowerCase(); if (!["core", "user", "commit", "remote", "branch"].includes(section)) return false; continue; }
    const item = /^([A-Za-z][A-Za-z0-9-]*)\s*=\s*([^\\"#;]*)$/.exec(line);
    if (!section || !item || /[\x00-\x1f\u007f]/.test(item[2])) return false;
    const key = item[1].toLowerCase(), value = item[2].trim().toLowerCase();
    if (section === "core" && !["repositoryformatversion", "filemode", "bare", "logallrefupdates", "hookspath",
      "ignorecase", "symlinks", "precomposeunicode", "longpaths"].includes(key)) return false;
    if (section === "core" && !["repositoryformatversion", "hookspath"].includes(key) && !["true", "false"].includes(value)) return false;
    if (section === "commit" && (key !== "gpgsign" || !["true", "false"].includes(value))) return false;
    if (section === "remote" && !["url", "fetch"].includes(key) || section === "branch" && !["remote", "merge"].includes(key)) return false;
    if (section === "core" && key === "repositoryformatversion") { if (value !== "0") return false; format = true; }
    if (section === "core" && key === "bare" && value !== "false") return false;
  }
  return format;
}

function isolatedConfig(env) {
  if (env.GIT_CONFIG_SYSTEM !== undefined || env.GIT_CONFIG_NOSYSTEM !== "1") return null;
  const global = env.GIT_CONFIG_GLOBAL;
  if (["", process.platform === "win32" ? "NUL" : "/dev/null"].includes(global)) return "";
  if (!global || !path.isAbsolute(global)) return null;
  const info = lstatSync(global, { throwIfNoEntry: false });
  if (!info?.isFile() || info.size > 4096) return null;
  const bytes = readFileSync(global);
  if (!/^\s*\[core\](?:\s+(?:autocrlf\s*=\s*false|longpaths\s*=\s*true))*\s*$/i.test(bytes.toString("utf8"))) return null;
  return createHash("sha256").update(bytes).digest("hex");
}

const offline = new AsyncLocalStorage();
export const offlineGit = operation => offline.run(true, operation);

export function gitEnvironment(source, platform = process.platform) {
  const normalize = platform === "win32" ? (name) => name.toUpperCase() : (name) => name;
  const allowed = new Map([...runtime, ...(platform === "win32" ? windows : []), ...selectors].map((name) => [normalize(name), name]));
  const present = new Map();
  // Inspect names only. Refuse overrides and ambiguous aliases before any value read.
  for (const key of Object.keys(source)) {
    const name = normalize(key);
    if (refused.has(name)) throw new Error(`Unsupported Git environment override: ${key}`);
    if (!allowed.has(name)) continue;
    if (present.has(name)) throw new Error(`Ambiguous Git environment aliases: ${allowed.get(name)}`);
    present.set(name, key);
  }
  const env = {};
  for (const [name, key] of present) env[allowed.get(name)] = source[key];
  if (offline.getStore()) {
    env.GIT_NO_LAZY_FETCH = "1";
    env.GIT_ALLOW_PROTOCOL = "";
    env.GIT_TERMINAL_PROMPT = "0";
  }
  env.GIT_NO_REPLACE_OBJECTS = "1";
  env.GIT_OPTIONAL_LOCKS = "0";
  env.LC_ALL = "C";
  // Windows injects these names into child processes unless they are explicitly blank.
  if (platform === "win32") for (const name of windowsProcessBaseline) env[name] = "";
  return env;
}

function standardGit(env) {
  const windows = process.platform === "win32";
  const name = windows ? "git.exe" : "git";
  const present = file => lstatSync(file, { throwIfNoEntry: false });
  if (windows && (present(path.join(process.cwd(), "git.com")) || present(path.join(process.cwd(), name)))) return false;
  for (const dir of (env.PATH ?? "").split(path.delimiter)) {
    if (!path.isAbsolute(dir)) return false;
    if (windows && present(path.join(dir, "git.com"))) return false;
    const file = path.join(dir, name);
    const info = statSync(file, { throwIfNoEntry: false });
    if (!info?.isFile()) continue;
    try { accessSync(file, constants.X_OK); } catch { continue; }
    const executable = realpathSync(file);
    if (windows) {
      const standard = path.join(path.parse(process.execPath).root, "Program Files", "Git");
      return ["cmd", "bin", "mingw64/bin"].some(bin => executable.toLowerCase() === path.join(standard, bin, name).toLowerCase());
    }
    if (executable === realpathSync("/usr/bin/git")) return true;
    if (process.platform !== "darwin" || !/^\/(?:opt\/homebrew|usr\/local)\/Cellar\/git\/[^/]+\/bin\/git$/.test(executable)) return false;
    return [executable, path.dirname(executable), path.dirname(path.dirname(executable))]
      .every(file => (statSync(file).mode & 0o022) === 0);
  }
  return false;
}

function configDigest(common, inspect = false, file = path.join(common, "config")) {
  const before = lstatSync(file, { bigint: true });
  if (!before.isFile() || (inspect && before.size > 1048576n)) return null;
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const witness = stat => [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
    if (witness(before) !== witness(fstatSync(fd, { bigint: true }))) return null;
    const bytes = Buffer.alloc(inspect ? Number(before.size) : 65536);
    const hash = createHash("sha256");
    let remaining = before.size;
    while (remaining > 0n) {
      const length = remaining < BigInt(bytes.length) ? Number(remaining) : bytes.length;
      const count = readSync(fd, bytes, inspect ? bytes.length - Number(remaining) : 0, length, null);
      if (!count) return null;
      if (!inspect) hash.update(bytes.subarray(0, count));
      remaining -= BigInt(count);
    }
    if (witness(before) !== witness(fstatSync(fd, { bigint: true })) ||
        witness(before) !== witness(lstatSync(file, { bigint: true }))) return null;
    if (!inspect) return hash.digest("hex");
    return simpleConfig(bytes.toString("utf8")) ? hash.update(bytes).digest("hex") : null;
  } finally { closeSync(fd); }
}

function topologyFile(file) {
  const entry = lstatSync(file, { throwIfNoEntry: false });
  if (!entry) return null;
  const physical = realpathSync(file);
  const digest = configDigest(path.dirname(physical), false, physical);
  requireThat(digest, "Git topology file could not be verified");
  return [physical, digest];
}

// Unknown layouts and configurations remain under Git's live verification.
export function inspectImmutableStore(repo, env) {
  try {
    const global = isolatedConfig(env);
    if (global === null) return null;
    if (!standardGit(env) || !path.isAbsolute(repo) || realpathSync(repo) !== repo) return null;
    const marker = path.join(repo, ".git");
    const markerStat = lstatSync(marker);
    if (markerStat.isSymbolicLink()) return null;
    let gitDir;
    if (markerStat.isDirectory()) gitDir = marker;
    else if (markerStat.isFile()) {
      const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readFileSync(marker, "utf8"));
      if (!match) return null;
      gitDir = path.resolve(repo, match[1]);
    } else return null;
    if (realpathSync(gitDir) !== gitDir || !lstatSync(path.join(gitDir, "HEAD")).isFile()) return null;
    let common = gitDir;
    try { common = path.resolve(gitDir, readFileSync(path.join(gitDir, "commondir"), "utf8").trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    if (realpathSync(common) !== common || !lstatSync(path.join(common, "objects")).isDirectory()) return null;
    const config = configDigest(common, true);
    if (!config) return null;
    const absent = file => { try { lstatSync(file); return false; } catch (error) { if (error.code === "ENOENT") return true; throw error; } };
    if (!absent(path.join(gitDir, "shallow")) || !absent(path.join(common, "shallow"))) return null;
    if (!absent(path.join(gitDir, "config.worktree"))) return null;
    if (!absent(path.join(common, "objects/info/alternates")) || !absent(path.join(common, "objects/info/http-alternates")) || !absent(path.join(common, "info/grafts"))) return null;
    try { if (readdirSync(path.join(common, "refs/replace")).length) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    try { if (readFileSync(path.join(common, "packed-refs"), "utf8").includes("refs/replace/")) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const identity = file => {
      const { dev, ino } = statSync(file, { bigint: true });
      return `${dev}:${ino}`;
    };
    return { key: JSON.stringify([repo, gitDir, common, identity(repo), identity(gitDir),
      identity(path.join(common, "objects")), "sha1", config, global]), gitDir, common };
  } catch { return null; }
}

// Recheck all live attribute locations that can affect changed paths. Tree
// inventories must also contain no attributes, including nested ones.
export function inspectAttributeFree(repo, env, before, after) {
  const store = inspectSimpleRoot(repo, env);
  if (!store) return null;
  try {
    const indexPath = path.join(store.gitDir, "index");
    const indexStat = lstatSync(indexPath, { bigint: true });
    if (!indexStat.isFile() || indexStat.size > 32n * 1024n * 1024n) return null;
    let index, fd;
    try {
      fd = openSync(indexPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const opened = fstatSync(fd, { bigint: true });
      if (opened.dev !== indexStat.dev || opened.ino !== indexStat.ino || opened.size !== indexStat.size) return null;
      index = Buffer.alloc(Number(indexStat.size));
      let offset = 0;
      while (offset < index.length) { const n = readSync(fd, index, offset, index.length - offset, null); if (!n) return null; offset += n; }
      const readStat = fstatSync(fd, { bigint: true });
      if (readStat.size !== indexStat.size || readStat.mtimeNs !== indexStat.mtimeNs || readStat.ctimeNs !== indexStat.ctimeNs) return null;
    } finally { if (fd !== undefined) closeSync(fd); }
    const indexAfter = lstatSync(indexPath, { bigint: true });
    if (index.length < 32 || index.toString("ascii", 0, 4) !== "DIRC" || index.readUInt32BE(4) !== 2 ||
        index.readUInt32BE(8) > Math.floor((index.length - 32) / 64) ||
        !createHash("sha1").update(index.subarray(0, -20)).digest().equals(index.subarray(-20)) ||
        index.includes(Buffer.from(".gitattributes")) || index.includes(Buffer.from("link")) ||
        indexStat.dev !== indexAfter.dev || indexStat.ino !== indexAfter.ino || indexStat.size !== indexAfter.size ||
        indexStat.mtimeNs !== indexAfter.mtimeNs || indexStat.ctimeNs !== indexAfter.ctimeNs) return null;
    const names = new Set([...before.keys(), ...after.keys()]);
    if ([...names].some(name => name.split("/").some(part => !part || part === "." || part === "..") || name.split("/").at(-1) === ".gitattributes")) return null;
    if (!path.isAbsolute(env.HOME ?? "") || env.XDG_CONFIG_HOME && !path.isAbsolute(env.XDG_CONFIG_HOME)) return null;
    const files = new Set([path.join(repo, ".gitattributes"), path.join(store.gitDir, "info/attributes"), path.join(store.common, "info/attributes"),
      path.join(env.HOME, ".config/git/attributes"), ...(env.XDG_CONFIG_HOME ? [path.join(env.XDG_CONFIG_HOME, "git/attributes")] : [])]);
    const changed = [];
    for (const name of names) {
      if (before.get(name)?.oid === after.get(name)?.oid && before.get(name)?.mode === after.get(name)?.mode) continue;
      changed.push(name);
      let dir = path.dirname(name);
      while (dir !== ".") { files.add(path.join(repo, dir, ".gitattributes")); dir = path.dirname(dir); }
    }
    for (const file of files) { try { lstatSync(file); return null; } catch (error) { if (error.code !== "ENOENT" && error.code !== "ENOTDIR") return null; } }
    if (!changed.length || changed.length > 512 || changed.reduce((sum, name) => sum + Buffer.byteLength(name) + 1, 0) > 65536) return null;
    // Git may have a compiled-in system attributes path. Ask Git live rather
    // than assuming a platform-specific location for that mutable source.
    if (execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo,
      "check-attr", "--all", "-z", "--", ...changed], { env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 65536 }).length) return null;
    return store;
  } catch { return null; }
}

// Only a simple standalone repository with a fully understood configuration
// can stand in for Git's live workspace-root query. All other layouts use Git.
export function inspectSimpleRoot(repo, env) {
  const store = inspectImmutableStore(repo, env);
  if (!store) return null;
  try {
    const marker = path.join(repo, ".git");
    let gitDir = marker;
    if (!lstatSync(marker).isDirectory()) {
      const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readFileSync(marker, "utf8"));
      if (!match) return null;
      gitDir = path.resolve(repo, match[1]);
      if (path.resolve(gitDir, readFileSync(path.join(gitDir, "gitdir"), "utf8").trim()) !== marker) return null;
    }
    const head = readFileSync(path.join(gitDir, "HEAD"), "utf8");
    if (!/^(?:ref: refs\/[A-Za-z0-9._/-]+|[a-f0-9]{40})\r?\n$/.test(head) ||
        /\.\.|\/\/|(?:^|\/)\.|\.lock(?:\/|\r?$)|[/.]\r?$/m.test(head)) return null;
    return store;
  } catch { return null; }
}

const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const decode = (bytes, message) => {
  try { return decoder.decode(bytes); } catch { throw new Error(message); }
};
export const childEnv = () => gitEnvironment(process.env);

const snapshots = new AsyncLocalStorage();
const openSnapshot = () => {
  const state = snapshots.getStore();
  if (state?.invalid) throw new Error("Git object topology or configuration changed");
  return state?.closed ? undefined : state;
};

export function withGitSnapshot(operation) {
  if (snapshots.getStore()) return operation();
  const state = { reads: new Map(), bindings: new Map(), bytes: 0, closed: false };
  const close = () => {
    state.closed = true;
    state.reads.clear();
    state.bindings.clear();
    state.bytes = 0;
  };
  return snapshots.run(state, () => {
    let pending = false;
    try {
      const result = operation();
      if (result instanceof Promise) {
        pending = true;
        return result.then(value => { openSnapshot(); return value; }).finally(close);
      }
      openSnapshot();
      return result;
    } finally { if (!pending) close(); }
  });
}

export const scopedGit = operation => (...args) => withGitSnapshot(() => operation(...args));
export const immutableReads = {
  has: key => openSnapshot()?.reads.has(key) ?? false,
  get: key => {
    const bytes = openSnapshot()?.reads.get(key);
    return bytes && Buffer.from(bytes);
  },
};

function bindStore(repo, key, message = "Git object topology or configuration changed") {
  const state = openSnapshot();
  if (!state) return;
  if (state.bindings.has(repo) && state.bindings.get(repo) !== key) {
    state.reads.clear();
    state.bindings.clear();
    state.bytes = 0;
    state.invalid = true;
    throw new Error(message);
  }
  state.bindings.set(repo, key);
}

function checkedStore(repo, env) {
  const state = openSnapshot();
  if (!state) return null;
  const store = inspectSimpleRoot(repo, env);
  if (store) bindStore(repo, store.key);
  else if (state.bindings.has(repo) && state.bindings.get(repo) !== null) {
    const previous = state.bindings.get(repo);
    if (!previous.startsWith("git:")) bindStore(repo, null);
  }
  return store;
}

export function rememberImmutable(key, bytes) {
  const state = openSnapshot();
  const charge = key ? Buffer.byteLength(key) + bytes.length : 0;
  if (!state || !charge || charge > 8 * 1024 * 1024) return;
  const { reads } = state;
  if (reads.has(key)) state.bytes -= Buffer.byteLength(key) + reads.get(key).length;
  reads.delete(key);
  reads.set(key, Buffer.from(bytes));
  state.bytes += charge;
  while (reads.size > 4096 || state.bytes > 32 * 1024 * 1024) {
    const [oldest, value] = reads.entries().next().value;
    state.bytes -= Buffer.byteLength(oldest) + value.length;
    reads.delete(oldest);
  }
}
export const fullOid = value => /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value ?? "");
function immutableArgs(args) {
  if (args[0] === "cat-file" && ["-s", "blob"].includes(args[1]) && args.length === 3) return fullOid(args[2]);
  if (args[0] === "rev-parse" && args.length === 3 && args[1] === "--verify") return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{commit\}$/.test(args[2]);
  if (args[0] === "rev-parse" && args.length === 2) return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{tree\}$/.test(args[1]);
  if (args[0] === "ls-tree") { const index = args.indexOf("--full-tree"); return index > 0 && fullOid(args[index + 1]); }
  if (args[0] === "merge-base" && args[1] === "--is-ancestor" && args.length === 4) return fullOid(args[2]) && fullOid(args[3]);
  if (args[0] === "diff-tree" && args.slice(1, 6).join(" ") === "--no-commit-id --no-renames --name-only -r -z" && args.length === 8) return fullOid(args[6]) && fullOid(args[7]);
  if (args[0] === "rev-list") {
    const revision = args.at(-1);
    return (args.length === 5 && args.slice(1, 4).join(" ") === "--parents -n 1" && fullOid(revision)) ||
      ([2, 4].includes(args.length) && /^(?:[a-f0-9]{40}|[a-f0-9]{64})\.\.(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision) &&
        (args.length === 2 || args[1] === "--reverse" && args[2] === "--max-count=17"));
  }
  return false;
}
export function runGit(repo, maxBuffer, args) {
  const env = childEnv();
  const store = immutableArgs(args) && checkedStore(repo, env);
  const key = store && `${store.key}\0${JSON.stringify(args)}`;
  if (key && immutableReads.has(key)) {
    const bytes = immutableReads.get(key);
    if (bytes.length > maxBuffer) { const error = new Error("Git output exceeds its bound"); error.code = "ENOBUFS"; throw error; }
    return bytes;
  }
  const result = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, ...args], { env, stdio: ["ignore", "pipe", "pipe"], maxBuffer });
  if (key && checkedStore(repo, env)?.key === store.key) rememberImmutable(key, result);
  return result;
}
export function prefetchBlobs(repo, oids, sizes, byteLimit) {
  const env = childEnv();
  const store = checkedStore(repo, env);
  if (!store) return;
  const pending = [...new Set(oids)].filter(oid => fullOid(oid) && !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`));
  if (pending.length < 2) return;
  const limit = pending.reduce((sum, oid) => sum + sizes.get(oid) + 128, 0);
  requireThat(Number.isSafeInteger(limit) && limit <= byteLimit + pending.length * 128, "Planning batch limit exceeded");
  const output = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch"],
    { env, input: Buffer.from(pending.join("\n") + "\n"), maxBuffer: limit, stdio: ["pipe", "pipe", "pipe"] });
  if (checkedStore(repo, env)?.key !== store.key) return;
  let position = 0;
  const bodies = [];
  for (const oid of pending) {
    const end = output.indexOf(10, position);
    requireThat(end >= 0, "Malformed Git batch header");
    const expected = sizes.get(oid);
    requireThat(output.toString("ascii", position, end) === `${oid} blob ${expected}`, "Git batch object identity differs");
    position = end + 1;
    requireThat(position + expected < output.length && output[position + expected] === 10, "Incomplete Git batch object");
    const slice = output.subarray(position, position + expected);
    requireThat(createHash(oid.length === 40 ? "sha1" : "sha256").update(`blob ${expected}\0`).update(slice).digest("hex") === oid, "Git batch object content differs");
    bodies.push([oid, slice]);
    position += expected + 1;
  }
  requireThat(position === output.length, "Unexpected Git batch output");
  for (const [oid, bytes] of bodies) rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`, bytes);
}
export function prefetchSizes(repo, entries, fileLimit) {
  const env = childEnv();
  const store = checkedStore(repo, env);
  if (!store) return;
  const oids = [...new Set(entries.filter(entry => entry.type === "blob" && fullOid(entry.oid)).map(entry => entry.oid))]
    .filter(oid => !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`));
  if (oids.length < 2 || oids.length > fileLimit) return;
  const bytes = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch-check"],
    { env, input: Buffer.from(oids.join("\n") + "\n"), maxBuffer: oids.length * 128, stdio: ["pipe", "pipe", "pipe"] });
  if (checkedStore(repo, env)?.key !== store.key) return;
  const lines = decode(bytes, "Git output is not valid UTF-8").split("\n");
  requireThat(lines.length === oids.length + 1 && lines.pop() === "", "Malformed Git batch inventory");
  const sizes = oids.map((oid, index) => {
    const match = /^([a-f0-9]+) blob (\d+)$/.exec(lines[index]);
    requireThat(match && match[1] === oid && Number.isSafeInteger(Number(match[2])), "Invalid Git batch object");
    return [oid, Buffer.from(`${match[2]}\n`)];
  });
  for (const [oid, size] of sizes) rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`, size);
}
const gitBytes = (repo, ...args) => runGit(repo, 64 * 1024 * 1024, args);
export const git = (repo, ...args) => decode(gitBytes(repo, ...args), "Git output is not valid UTF-8");

export function verifyCommit(repo, value) {
  requireThat(fullOid(value), "Expected a full literal commit SHA");
  if (inspectImmutableStore(repo, childEnv())) {
    requireThat(value.length === 40, "Expected a full literal commit SHA");
    requireThat(git(repo, "rev-parse", "--verify", `${value}^{commit}`).trim() === value, "Commit identity mismatch");
    return value;
  }
  let output;
  try {
    output = git(repo, "rev-parse", "--show-object-format", "--verify", `${value}^{commit}`);
  } catch (error) {
    const format = error.stdout?.toString().trim();
    if (format === "sha1" || format === "sha256") {
      requireThat(value.length === (format === "sha1" ? 40 : 64), "Expected a full literal commit SHA");
    }
    throw error;
  }
  const [format, oid, end, extra] = output.split(/\r?\n/);
  requireThat(value.length === (format === "sha1" ? 40 : format === "sha256" ? 64 : 0), "Expected a full literal commit SHA");
  requireThat(oid === value && end === "" && extra === undefined, "Commit identity mismatch");
  return value;
}

export function repositoryTopology(repo, { rejectEmptyGrafts = false } = {}) {
  const env = childEnv();
  const simple = inspectSimpleRoot(repo, env);
  if (simple) {
    bindStore(repo, simple.key);
    const recheck = (message) => {
      const current = inspectSimpleRoot(repo, childEnv())?.key ?? null;
      bindStore(repo, current, message);
      requireThat(current === simple.key, message ?? "Git object topology or configuration changed");
    };
    return { ...simple, objects: path.join(simple.common, "objects"), format: "sha1", recheck };
  }
  requireThat(path.isAbsolute(repo) && realpathSync(repo) === repo, "Expected an absolute canonical repository-root path");
  const selectors = [["--show-toplevel"], ["--git-dir"], ["--git-common-dir"], ["--git-path", "objects"],
    ["--git-path", "info/grafts"], ["--git-path", "shallow"], ["--show-object-format"]];
  const observe = (...args) => git(repo, "rev-parse", "--path-format=absolute", ...args).replace(/\r?\n$/, "");
  const fields = observe(...selectors.flat()).split(/\r?\n/);
  const [root, gitDir, common, objects, grafts, shallow, format] = fields.length === selectors.length
    ? fields : selectors.map(args => observe(...args));
  requireThat([root, gitDir, common, objects, grafts, shallow].every(value => path.isAbsolute(value)) &&
    ["sha1", "sha256"].includes(format), "Invalid Git repository topology");
  requireThat(realpathSync(root) === repo, "Expected an absolute canonical repository-root path");
  const optional = (read, file) => {
    try { return read(file); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  };
  const directory = file => {
    const physical = realpathSync(file);
    const stat = statSync(physical, { bigint: true });
    requireThat(stat.isDirectory(), "Invalid Git object topology directory");
    return [physical, String(stat.dev), String(stat.ino)];
  };
  const marker = path.join(repo, ".git");
  const inspect = () => {
    const gitDirectory = directory(gitDir);
    const [commonDir, ...commonIdentity] = directory(common);
    const [physical, ...objectIdentity] = directory(objects);
    const replaced = lstatSync(path.join(commonDir, "reftable"), { throwIfNoEntry: false })
      ? git(repo, "for-each-ref", "--format=%(refname)", "refs/replace/").trim()
      : optional(readdirSync, path.join(commonDir, "refs", "replace"))?.length ||
        optional(file => readFileSync(file, "utf8"), path.join(commonDir, "packed-refs"))?.includes("refs/replace/");
    requireThat(!replaced, "Git replace refs are unsupported; preserve work and use an unmodified object graph");
    if (rejectEmptyGrafts) requireThat(!lstatSync(grafts, { throwIfNoEntry: false }), "Git grafts are unsupported");
    else {
      let bytes;
      try { bytes = readFileSync(grafts); }
      catch (error) { requireThat(error.code === "ENOENT", "Git graft file is unreadable"); }
      requireThat(!bytes || !bytes.toString("utf8").trim(), "Git graft files are unsupported; preserve work and use an unmodified object graph");
    }
    return "git:" + JSON.stringify([directory(root), gitDirectory, commonDir, ...commonIdentity,
      physical, ...objectIdentity, format, lstatSync(marker).isDirectory() ? directory(marker) : topologyFile(marker),
      topologyFile(path.join(gitDirectory[0], "commondir")), topologyFile(path.join(commonDir, "config")),
      topologyFile(grafts), topologyFile(shallow), topologyFile(path.join(physical, "info", "alternates")),
      topologyFile(path.join(physical, "info", "http-alternates"))]);
  };
  const key = inspect();
  bindStore(repo, key);
  const recheck = (message) => {
    const current = inspect();
    bindStore(repo, current, message);
    requireThat(current === key, message ?? "Git object topology or configuration changed");
  };
  return { common: realpathSync(common), objects, format, key, recheck };
}

// Both batch results are private to this read of a single committed inventory.
// The caller supplies literal blob IDs from the selected tree and checks budgets
// between the metadata and body requests. The body hash binds bytes to those IDs.
export function readPlanningBatch(repo, ref, ids, checkSizes, checkpoint) {
  if (!fullOid(ref)) return null;
  const marker = path.join(repo, ".git");
  const markerInfo = lstatSync(marker, { throwIfNoEntry: false });
  if (!markerInfo || markerInfo.isSymbolicLink()) return null;
  const oids = [...new Set(ids)];
  requireThat(oids.length > 1 && oids.length <= planningLimits.files && oids.every(fullOid), "Expected bounded literal Git object IDs");
  const observed = checkpoint ?? repositoryTopology(repo);
  const { objects, format } = observed;
  if (!objects || oids.some(oid => oid.length !== ref.length) ||
      format !== (ref.length === 40 ? "sha1" : "sha256")) return null;
  const objectPath = path.normalize(objects);
  if (realpathSync(objectPath) !== objectPath) return null;
  const recheck = () => observed.recheck("Git object store identity changed");
  const env = childEnv();
  const input = Buffer.from(oids.join("\n") + "\n");
  const read = (command, maxBuffer) => execFileSync("git", [
    "--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", command,
  ], { env, input, maxBuffer, stdio: ["pipe", "pipe", "pipe"] });
  recheck();
  const lines = decode(read("--batch-check", oids.length * 128), "Git output is not valid UTF-8").split("\n");
  recheck();
  requireThat(lines.length === oids.length + 1 && lines.pop() === "", "Malformed Git batch inventory");
  const sizes = new Map(oids.map((oid, index) => {
    const match = /^([a-f0-9]+) blob (\d+)$/.exec(lines[index]);
    const size = Number(match?.[2]);
    requireThat(match?.[1] === oid && Number.isSafeInteger(size), "Invalid Git batch object");
    return [oid, size];
  }));
  checkSizes(sizes);
  const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  requireThat(total <= planningLimits.bytes, "Planning batch limit exceeded");
  recheck();
  const limit = total + oids.length * 128;
  const output = read("--batch", limit);
  let position = 0;
  const bodies = new Map(oids.map(oid => {
    const end = output.indexOf(10, position);
    const size = sizes.get(oid);
    requireThat(end >= position && output.subarray(position, end).equals(Buffer.from(`${oid} blob ${size}`)), "Git batch object identity differs");
    const start = end + 1;
    requireThat(start + size < output.length && output[start + size] === 10, "Incomplete Git batch object");
    const bytes = output.subarray(start, start + size);
    requireThat(createHash(oid.length === 40 ? "sha1" : "sha256").update(`blob ${size}\0`).update(bytes).digest("hex") === oid,
      "Git batch object content differs");
    position = start + size + 1;
    return [oid, bytes];
  }));
  requireThat(position === output.length, "Unexpected Git batch output");
  recheck();
  return oid => bodies.get(oid);
}

export function gitReportedPath(repo, ...args) {
  const observed = git(repo, "rev-parse", ...args).trim();
  return process.platform === "win32" ? path.normalize(observed) : observed;
}
