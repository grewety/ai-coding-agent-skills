// Shared Git execution contract. Configuration and runtime locations remain trusted.
import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, readSync, realpathSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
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
    if (section === "core" && !["repositoryformatversion", "filemode", "bare", "logallrefupdates", "hookspath"].includes(key)) return false;
    if (section === "core" && !["repositoryformatversion", "hookspath"].includes(key) && !["true", "false"].includes(value)) return false;
    if (section === "commit" && (key !== "gpgsign" || !["true", "false"].includes(value))) return false;
    if (section === "remote" && !["url", "fetch"].includes(key) || section === "branch" && !["remote", "merge"].includes(key)) return false;
    if (section === "core" && key === "repositoryformatversion") { if (value !== "0") return false; format = true; }
    if (section === "core" && key === "bare" && value !== "false") return false;
  }
  return format;
}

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
  env.GIT_NO_REPLACE_OBJECTS = "1";
  env.GIT_OPTIONAL_LOCKS = "0";
  env.LC_ALL = "C";
  // Windows injects these names into child processes unless they are explicitly blank.
  if (platform === "win32") for (const name of windowsProcessBaseline) env[name] = "";
  return env;
}

// The fast path is deliberately limited to the standard POSIX executable and
// explicit isolated global config. Unknown layouts and configurations use Git.
export function inspectImmutableStore(repo, env) {
  if (process.platform === "win32" || env.GIT_CONFIG_SYSTEM !== undefined || env.GIT_CONFIG_NOSYSTEM !== "1" ||
      !["", "/dev/null"].includes(env.GIT_CONFIG_GLOBAL)) return null;
  try {
    let first;
    for (const dir of (env.PATH ?? "").split(path.delimiter)) {
      if (!path.isAbsolute(dir)) return null;
      const file = path.join(dir, "git");
      try { accessSync(file, constants.X_OK); if (statSync(file).isFile()) { first = realpathSync(file); break; } } catch { /* next PATH entry */ }
    }
    if (!first || first !== realpathSync("/usr/bin/git") || !path.isAbsolute(repo) || realpathSync(repo) !== repo) return null;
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
    const config = readFileSync(path.join(common, "config"), "utf8");
    if (!simpleConfig(config)) return null;
    const absent = file => { try { lstatSync(file); return false; } catch (error) { if (error.code === "ENOENT") return true; throw error; } };
    if (!absent(path.join(gitDir, "shallow")) || !absent(path.join(common, "shallow"))) return null;
    if (!absent(path.join(common, "objects/info/alternates")) || !absent(path.join(common, "objects/info/http-alternates")) || !absent(path.join(common, "info/grafts"))) return null;
    try { if (readdirSync(path.join(common, "refs/replace")).length) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    try { if (readFileSync(path.join(common, "packed-refs"), "utf8").includes("refs/replace/")) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const stat = statSync(path.join(common, "objects"), { bigint: true });
    return { key: `${stat.dev}:${stat.ino}`, gitDir, common };
  } catch { return null; }
}

// Recheck all live attribute locations that can affect changed paths. Tree
// inventories must also contain no attributes, including nested ones.
export function inspectAttributeFree(repo, env, before, after) {
  const store = inspectImmutableStore(repo, env);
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

// Git subprocesses disable replacement objects, fsmonitor and hooks.
export const immutableReads = new Map();
let immutableBytes = 0;
export function rememberImmutable(key, bytes) {
  if (!key || bytes.length > 8 * 1024 * 1024) return;
  if (immutableReads.has(key)) immutableBytes -= immutableReads.get(key).length;
  immutableReads.delete(key); immutableReads.set(key, Buffer.from(bytes)); immutableBytes += bytes.length;
  while (immutableReads.size > 4096 || immutableBytes > 32 * 1024 * 1024) {
    const oldest = immutableReads.keys().next().value; immutableBytes -= immutableReads.get(oldest).length; immutableReads.delete(oldest);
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
  const store = immutableArgs(args) && inspectImmutableStore(repo, env);
  const key = store && `${store.key}\0${JSON.stringify(args)}`;
  if (key && immutableReads.has(key)) {
    const bytes = immutableReads.get(key);
    immutableReads.delete(key); immutableReads.set(key, bytes);
    if (bytes.length > maxBuffer) { const error = new Error("Git output exceeds its bound"); error.code = "ENOBUFS"; throw error; }
    return Buffer.from(bytes);
  }
  const result = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, ...args], { env, stdio: ["ignore", "pipe", "pipe"], maxBuffer });
  if (key && inspectImmutableStore(repo, env)?.key === store.key) rememberImmutable(key, result);
  return result;
}
export function prefetchBlobs(repo, oids, sizes, byteLimit) {
  const env = childEnv();
  const store = inspectImmutableStore(repo, env);
  if (!store) return;
  const pending = [...new Set(oids)].filter(oid => fullOid(oid) && !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`));
  if (pending.length < 2) return;
  const limit = pending.reduce((sum, oid) => sum + sizes.get(oid) + 128, 0);
  requireThat(Number.isSafeInteger(limit) && limit <= byteLimit + pending.length * 128, "Planning batch limit exceeded");
  const output = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch"],
    { env, input: Buffer.from(pending.join("\n") + "\n"), maxBuffer: limit, stdio: ["pipe", "pipe", "pipe"] });
  if (inspectImmutableStore(repo, env)?.key !== store.key) return;
  let position = 0;
  for (const oid of pending) {
    const end = output.indexOf(10, position);
    requireThat(end >= 0, "Malformed Git batch header");
    const expected = sizes.get(oid);
    requireThat(output.toString("ascii", position, end) === `${oid} blob ${expected}`, "Git batch object identity differs");
    position = end + 1;
    requireThat(position + expected < output.length && output[position + expected] === 10, "Incomplete Git batch object");
    const slice = output.subarray(position, position + expected);
    requireThat(createHash(oid.length === 40 ? "sha1" : "sha256").update(`blob ${expected}\0`).update(slice).digest("hex") === oid, "Git batch object content differs");
    rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`, slice);
    position += expected + 1;
  }
  requireThat(position === output.length, "Unexpected Git batch output");
}
export function prefetchSizes(repo, entries, fileLimit) {
  const env = childEnv();
  const store = inspectImmutableStore(repo, env);
  if (!store) return;
  const oids = [...new Set(entries.filter(entry => entry.type === "blob" && fullOid(entry.oid)).map(entry => entry.oid))]
    .filter(oid => !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`));
  if (oids.length < 2 || oids.length > fileLimit) return;
  const bytes = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch-check"],
    { env, input: Buffer.from(oids.join("\n") + "\n"), maxBuffer: oids.length * 128, stdio: ["pipe", "pipe", "pipe"] });
  if (inspectImmutableStore(repo, env)?.key !== store.key) return;
  const lines = decode(bytes, "Git output is not valid UTF-8").trimEnd().split("\n");
  requireThat(lines.length === oids.length, "Malformed Git batch inventory");
  for (const [index, oid] of oids.entries()) {
    const match = /^([a-f0-9]+) blob (\d+)$/.exec(lines[index]);
    requireThat(match && match[1] === oid && Number.isSafeInteger(Number(match[2])), "Invalid Git batch object");
    rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`, Buffer.from(`${match[2]}\n`));
  }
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

export function repositoryPaths(repo) {
  const [root, grafts, end, extra] = git(repo, "rev-parse", "--show-toplevel",
    "--git-path", "info/grafts").split(/\r?\n/);
  if (!root || !grafts || end !== "" || extra !== undefined) return null;
  return { root, grafts };
}

// Both batch results are private to this read of a single committed inventory.
// The caller supplies literal blob IDs from the selected tree and checks budgets
// between the metadata and body requests. The body hash binds bytes to those IDs.
export function readPlanningBatch(repo, ref, ids, checkSizes) {
  if (!fullOid(ref)) return null;
  const marker = path.join(repo, ".git");
  const markerInfo = lstatSync(marker, { throwIfNoEntry: false });
  if (!markerInfo || markerInfo.isSymbolicLink()) return null;
  const oids = [...new Set(ids)];
  requireThat(oids.length > 1 && oids.length <= planningLimits.files && oids.every(fullOid), "Expected bounded literal Git object IDs");
  const [root, objects, format, end, extra] = git(repo, "rev-parse", "--path-format=absolute",
    "--show-toplevel", "--git-path", "objects", "--show-object-format").split(/\r?\n/);
  if (!root || !objects || end !== "" || extra !== undefined ||
      oids.some(oid => oid.length !== ref.length) ||
      format !== (ref.length === 40 ? "sha1" : "sha256")) return null;
  const objectPath = path.normalize(objects);
  if (realpathSync(root) !== path.resolve(repo) || realpathSync(objectPath) !== objectPath) return null;
  const config = path.join(path.dirname(objectPath), "config");
  const witness = (file, directory = false) => {
    const info = lstatSync(file, { bigint: true, throwIfNoEntry: false });
    if (!info || info.isSymbolicLink()) return null;
    if (directory) return info.isDirectory() ? `${info.dev}:${info.ino}` : null;
    return [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join(":");
  };
  const directoryMarker = markerInfo.isDirectory();
  const gitMarker = witness(marker, directoryMarker), configWitness = witness(config);
  if (!gitMarker || !configWitness) return null;
  const store = () => {
    const info = lstatSync(objectPath, { bigint: true });
    requireThat(info.isDirectory(), "Git object store identity changed");
    return `${info.dev}:${info.ino}`;
  };
  const identity = store();
  const key = oid => JSON.stringify([root, objectPath, identity, format, ref, ["cat-file", "blob", oid]]);
  const env = childEnv();
  const input = Buffer.from(oids.join("\n") + "\n");
  const read = (command, maxBuffer) => execFileSync("git", [
    "--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", command,
  ], { env, input, maxBuffer, stdio: ["pipe", "pipe", "pipe"] });
  const lines = decode(read("--batch-check", oids.length * 128), "Git output is not valid UTF-8").split("\n");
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
    return [key(oid), bytes];
  }));
  requireThat(position === output.length, "Unexpected Git batch output");
  requireThat(realpathSync(root) === path.resolve(repo) && realpathSync(objectPath) === objectPath && store() === identity &&
    witness(marker, directoryMarker) === gitMarker && witness(config) === configWitness,
    "Git object store identity changed");
  return oid => bodies.get(key(oid));
}

export function gitReportedPath(repo, ...args) {
  const observed = git(repo, "rev-parse", ...args).trim();
  return process.platform === "win32" ? path.normalize(observed) : observed;
}
