import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readlinkSync, readSync, realpathSync, renameSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { absolute, need, validatePin } from "./role-config.mjs";

export const hashBytes = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const jsonBytes = (value) => Buffer.from(JSON.stringify(value, null, 2) + "\n");

export function recordsComponent(value) {
  need(typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,199}$/i.test(value) && !value.endsWith(".") &&
    !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(value), "Unsafe project or change identifier");
  return value;
}

function beneath(paths, root, candidate) {
  const rel = paths.relative(root, candidate);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + paths.sep) && !paths.isAbsolute(rel));
}

export function resolveRecordsLayout({ project, change, repo, configRoot, recordsRoot, cacheRoot, hostConfig,
  platform = process.platform, env = process.env, home = os.homedir(), legacyRoots = [],
  exists = (file) => Boolean(lstatSync(file, { throwIfNoEntry: false })), warn = (message) => process.emitWarning(message) } = {}) {
  recordsComponent(project);
  if (change !== undefined) recordsComponent(change);
  const windows = platform === "win32", paths = windows ? path.win32 : path.posix;
  const value = (file) => {
    need(typeof file === "string" && paths.isAbsolute(file) && !/[\x00-\x1f\x7f]/.test(file) &&
      (!windows || /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+)/i.test(file)) &&
      (!windows || !/^[\\/]{2}[?.][\\/]/.test(file)), "Expected an absolute records path");
    const normalized = paths.resolve(file);
    need(!windows || !normalized.slice(paths.parse(normalized).root.length).split(paths.sep)
      .some((part) => /[<>:"|?*]|[ .]$/.test(part)), "Unsafe Windows records path");
    return normalized;
  };
  const localDrive = (file) => typeof file === "string" && /^[a-z]:[\\/]/i.test(file);
  const profile = env.USERPROFILE || home;
  const selectDefault = (candidate, fallback) => candidate || fallback;
  const roaming = selectDefault(env.APPDATA, paths.join(profile, "AppData", "Roaming"));
  const local = selectDefault(env.LOCALAPPDATA, paths.join(profile, "AppData", "Local"));
  const profiles = windows ? [profile, roaming, local].filter(localDrive).map(value) : [];
  const drives = [...new Set(profiles.map((item) => paths.parse(item).root))];
  const publicRoots = (windows ? [env.PUBLIC, env.ProgramData, env.SystemRoot, ...drives.flatMap((drive) =>
    ["Users\\Public", "ProgramData", "Windows", "Program Files", "Program Files (x86)"].map((item) => paths.join(drive, item)))] : [])
    .filter(localDrive).map(value);
  const guarded = (file, explicit) => {
    const root = value(file);
    need(!windows || explicit || (localDrive(root) && profiles.some((p) => p !== paths.parse(p).root &&
      publicRoots.every((item) => !beneath(paths, p, item)) && beneath(paths, p, root)) &&
      publicRoots.every((p) => !beneath(paths, p, root) && !beneath(paths, root, p))), "Unpinned Windows path is outside the private profile");
    return root;
  };
  const namespaced = (base, suffix) => paths.join(value(base), "openspec-delivery", project, ...(suffix ? [suffix] : []));
  const root = (explicit, override, xdg, fallback) => guarded(
    explicit ?? override ?? (xdg ? namespaced(xdg) : fallback()), explicit !== undefined);
  const config = root(configRoot, env.OPENSPEC_DELIVERY_CONFIG_ROOT, env.XDG_CONFIG_HOME,
    () => namespaced(windows ? roaming : paths.join(home, ".config")));
  const state = root(recordsRoot, env.OPENSPEC_DELIVERY_RECORDS_ROOT, env.XDG_STATE_HOME,
    () => windows ? namespaced(local, "state") : namespaced(paths.join(home, ".local", "state")));
  const cache = root(cacheRoot, env.OPENSPEC_DELIVERY_CACHE_ROOT, env.XDG_CACHE_HOME,
    () => windows ? namespaced(local, "cache") : namespaced(paths.join(home, ".cache")));
  const apart = (a, b) => !beneath(paths, a, b) && !beneath(paths, b, a);
  need(apart(config, state) && apart(config, cache) && apart(state, cache), "Config, records and cache must be separate");
  if (repo) need([config, state, cache].every((item) => apart(value(repo), item)), "Records layout overlaps the working tree");
  const configuredHost = hostConfig ?? env.OPENSPEC_DELIVERY_HOST_CONFIG;
  const defaultHost = paths.join(config, "host.json");
  const legacy = [...new Set([state, paths.join(home, "verification-records", project), ...legacyRoots.map(value)])]
    .map((dir) => paths.join(dir, "host-configs"));
  const host = configuredHost === undefined ? defaultHost : guarded(configuredHost, hostConfig !== undefined);
  if (repo) need(apart(value(repo), host), "Host configuration overlaps the working tree");
  if (hostConfig === undefined) {
    need(apart(state, host) && apart(cache, host), "Host configuration in ephemeral records or cache requires --host-config");
    if (configuredHost === undefined && !exists(defaultHost)) {
      for (const dir of legacy.filter(exists)) warn(`Legacy host configurations found at ${dir}; select the existing file with --host-config.`);
    }
  } else if (!apart(state, host) || !apart(cache, host) || paths.basename(paths.dirname(host)).toLowerCase() === "host-configs") {
    warn(`Using pinned legacy host configuration at ${host}; it will be retained in place.`);
  }
  return { config, state, cache, hostConfig: host, changes: paths.join(state, "changes"),
    records: change === undefined ? undefined : paths.join(state, "changes", change),
    worktrees: paths.join(cache, "worktrees"), trash: paths.join(cache, "trash") };
}

// Inspect every component before using a root. Missing components can be
// created one at a time without accepting a preexisting symbolic link.
export function recordsPath(file, { create = false, privateDirectory = false } = {}) {
  need(typeof file === "string" && path.isAbsolute(file) && file === path.normalize(file), "Expected a normalized records directory");
  const root = path.parse(file).root;
  const systemUid = process.platform === "win32" ? null : lstatSync(root).uid;
  let current = root;
  for (const name of path.relative(root, file).split(path.sep).filter(Boolean)) {
    current = path.join(current, name);
    let info = lstatSync(current, { throwIfNoEntry: false });
    if (!info && create) {
      try { mkdirSync(current, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; }
      info = lstatSync(current);
    }
    if (!info) return null;
    need(info.isDirectory() && !info.isSymbolicLink() && path.relative(realpathSync(current), current) === "",
      "Records path contains an alias or non-directory");
    if (privateDirectory && process.platform !== "win32") {
      need((info.uid === systemUid || info.uid === process.getuid()) &&
        ((info.mode & 0o022) === 0 || info.uid === systemUid && (info.mode & 0o1000)), "Records ancestor is writable by other users");
    }
  }
  const stat = lstatSync(file);
  if (privateDirectory) need(privatePath(file, stat) &&
    (process.platform === "win32" || (stat.mode & 0o7777) === 0o700), "Records directory must be private");
  return stat;
}

function retryRename(error, platform, attempt) {
  return platform === "win32" && attempt < 3 && ["EPERM", "EBUSY", "EACCES"].includes(error.code);
}

export async function renameRecordsFile(from, to, { platform = process.platform, move = rename, wait = delay } = {}) {
  for (let attempt = 0; ; attempt++) {
    try { return await move(from, to); }
    catch (error) {
      if (!retryRename(error, platform, attempt)) throw error;
      await wait(25 * 2 ** attempt);
    }
  }
}

export function renameRecordsFileSync(from, to, verify = () => {}) {
  for (let attempt = 0; ; attempt++) {
    verify();
    try { return renameSync(from, to); }
    catch (error) {
      if (!retryRename(error, process.platform, attempt)) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * 2 ** attempt);
    }
  }
}

export function requireLongPaths(readConfig, platform = process.platform) {
  if (platform === "win32") need(readConfig() === "true", "Set git config core.longpaths=true before creating a worktree");
}

export async function scratchQuarantine(trash, change, now = Date.now()) {
  recordsComponent(change);
  recordsPath(trash, { create: true, privateDirectory: true });
  const parent = path.join(trash, `obsolete-${change}-${now}-${randomUUID()}`);
  mkdirSync(parent, { mode: 0o700 });
  const { dev, ino } = recordsPath(parent, { privateDirectory: true });
  await writeFile(path.join(parent, "quarantine.json"), jsonBytes({
    schemaVersion: 1, change, at: new Date(now).toISOString(), device: String(dev), inode: String(ino),
  }), { flag: "wx", mode: 0o600 });
  return parent;
}

export function disjoint(a, b) {
  const outside = (root, file) => {
    const rel = path.relative(root, file);
    return rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel);
  };
  return outside(a, b) && outside(b, a);
}

const windowsAclScript = String.raw`
$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$user = $identity.User
$privateOwners = @($user.Value, $identity.Owner.Value)
$trusted = @($user.Value, 'S-1-5-18', 'S-1-5-32-544', 'S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464')
function Test-PathAccess([bool]$privateOnly, [string[]]$paths) {
  if ($paths.Count -lt 1 -or $paths.Count -gt 2) { return $false }
  $protected = if ($privateOnly) { 0x1f01ff } else { 0x0d0156 }
  foreach ($file in $paths) {
    $attributes = [IO.File]::GetAttributes($file)
    if (($attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { return $false }
    $isDir = ($attributes -band [IO.FileAttributes]::Directory) -ne 0
    $acl = if ($isDir) { [IO.Directory]::GetAccessControl([IO.DirectoryInfo]::new($file).FullName) } else { [IO.File]::GetAccessControl($file) }
    $descriptor = [Security.AccessControl.RawSecurityDescriptor]::new($acl.GetSecurityDescriptorBinaryForm(), 0)
    if ($null -eq $descriptor.DiscretionaryAcl) { return $false }
    $owner = $acl.GetOwner([Security.Principal.SecurityIdentifier])
    if ($owner.Value -notin $trusted -or ($privateOnly -and $owner.Value -notin $privateOwners)) { return $false }
    foreach ($rule in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
      if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted -and
          (([int]$rule.FileSystemRights -band $protected) -ne 0)) { return $false }
    }
  }
  return $true
}
$utf8 = [Text.UTF8Encoding]::new($false)
$reader = [IO.StreamReader]::new([Console]::OpenStandardInput(), $utf8)
$writer = [IO.StreamWriter]::new([Console]::OpenStandardOutput(), $utf8)
$writer.AutoFlush = $true
while ($null -ne ($line = $reader.ReadLine())) {
  try {
    $parts = $line.Split(' ')
    if ($parts.Length -lt 2 -or $parts.Length -gt 3 -or ($parts[0] -ne '0' -and $parts[0] -ne '1')) {
      $writer.WriteLine('deny')
      continue
    }
    $paths = [string[]]::new($parts.Length - 1)
    for ($i = 1; $i -lt $parts.Length; $i++) { $paths[$i - 1] = $utf8.GetString([Convert]::FromBase64String($parts[$i])) }
    $allowed = Test-PathAccess ($parts[0] -eq '1') $paths
    if ($allowed -eq $true) { $writer.WriteLine('allow') } else { $writer.WriteLine('deny') }
  } catch { $writer.WriteLine('deny') }
}
`;

const aclStartupTimeoutMs = 20000;
const aclTimeoutMs = 10000;
const aclEnvironment = (system) => ({
  SystemRoot: system,
  WINDIR: system,
  PSModulePath: path.join(system, "System32", "WindowsPowerShell", "v1.0", "Modules"),
});

// Reuse the native reader, never a permission decision. Each
// request reopens the named path and evaluates its current security descriptor.
function serveWindowsAcl(system) {
  const powershell = path.join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const child = spawn(powershell, ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", windowsAclScript], {
    env: aclEnvironment(system), stdio: ["pipe", "pipe", "ignore"], windowsHide: true,
  });
  let pending;
  let failed = false;
  let warmed = false;
  const complete = (result) => {
    if (!pending) return;
    clearTimeout(pending.timer);
    if (result === 1 || result === -1) warmed = true;
    Atomics.store(pending.status, 0, result);
    Atomics.notify(pending.status, 0);
    pending = undefined;
  };
  const fail = () => {
    failed = true;
    complete(-2);
    child.kill();
  };
  child.once("error", fail);
  child.once("close", fail);
  child.stdin.on("error", fail);
  parentPort.once("close", () => child.stdin.end());
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (!pending || !["allow", "deny"].includes(line)) fail();
    else complete(line === "allow" ? 1 : -1);
  });
  parentPort.on("message", ({ status, query }) => {
    if (failed || pending) {
      Atomics.store(status, 0, -2);
      Atomics.notify(status, 0);
      return;
    }
    pending = { status, timer: setTimeout(fail, warmed ? aclTimeoutMs : aclStartupTimeoutMs) };
    const encoded = query.paths.map((entry) => Buffer.from(entry, "utf8").toString("base64")).join(" ");
    child.stdin.write(`${query.privateOnly ? "1" : "0"} ${encoded}\n`);
  });
}

if (process.platform === "win32" && !isMainThread && absolute(workerData?.windowsAclSystem)) {
  serveWindowsAcl(workerData.windowsAclSystem);
}

let windowsAcl;
function windowsPathAccess(file, privateOnly = false, parent) {
  const system = process.env.SystemRoot;
  if (!absolute(system) || !absolute(file) || (parent && !absolute(parent))) return false;
  try {
    if (windowsAcl?.system !== system) {
      windowsAcl?.worker.terminate();
      const worker = new Worker(new URL(import.meta.url), { workerData: { windowsAclSystem: system }, execArgv: [] });
      worker.on("error", () => { if (windowsAcl?.worker === worker) windowsAcl = undefined; });
      worker.on("exit", () => { if (windowsAcl?.worker === worker) windowsAcl = undefined; });
      worker.unref();
      windowsAcl = { system, worker, warmed: false };
    }
    const status = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
    const paths = (parent ? [file, parent] : [file]).map((entry) => path.toNamespacedPath(entry));
    const { worker, warmed } = windowsAcl;
    worker.postMessage({ status, query: { paths, privateOnly } });
    Atomics.wait(status, 0, 0, (warmed ? aclTimeoutMs : aclStartupTimeoutMs) + 500);
    const result = Atomics.load(status, 0);
    if (result === 1 || result === -1) {
      if (windowsAcl?.worker === worker) windowsAcl.warmed = true;
    } else if (result === 0 || result === -2) {
      windowsAcl = undefined;
      worker.terminate();
    }
    return result === 1;
  } catch {
    return false;
  }
}

export function privatePath(file, stat = lstatSync(file)) {
  if (process.platform === "win32") return !stat.isSymbolicLink() && windowsPathAccess(file, true);
  return stat.uid === process.getuid() && !(stat.mode & 0o077);
}

const createPrivateDirectoryScript = String.raw`
$ErrorActionPreference = 'Stop'
$file = $env:DIRECT_REVIEW_ACL_PATH
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetOwner($user)
$acl.SetAccessRuleProtection($true, $false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $user, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
$null = [IO.Directory]::CreateDirectory($file, $acl)
`;

const canonicalHostPath = (file) => process.platform === "win32" ? realpathSync.native(file) : realpathSync(file);

export function privateTemporaryDirectory(prefix) {
  const temp = canonicalHostPath(os.tmpdir());
  need(/^[a-z][a-z0-9-]*-$/i.test(prefix), "Invalid private directory prefix");
  if (process.platform !== "win32") return mkdtempSync(path.join(temp, prefix));
  const system = process.env.SystemRoot;
  need(absolute(system), "Windows system directory is unavailable");
  const parent = windowsPathAccess(temp) ? temp : canonicalHostPath(path.join(os.userInfo().homedir, "AppData", "Local"));
  need(windowsPathAccess(parent), "Disposable directory parent is not trusted");
  const directory = path.join(parent, prefix + randomUUID());
  const powershell = path.join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const result = spawnSync(powershell, ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", createPrivateDirectoryScript], {
    env: { ...aclEnvironment(system), DIRECT_REVIEW_ACL_PATH: path.toNamespacedPath(directory) },
    stdio: "ignore", windowsHide: true, timeout: aclStartupTimeoutMs,
  });
  need(!result.error && result.status === 0 && canonicalHostPath(directory) === directory &&
    lstatSync(directory).isDirectory() && privatePath(directory), "Could not create an owner-private disposable directory");
  return directory;
}

function localIdentitySources() {
  const config = readFileSync("/etc/nsswitch.conf", "utf8").split("\n").map(line => line.split("#")[0].trim());
  if (config.some(line => /^initgroups\b/i.test(line))) return false;
  let systemd = false;
  for (const database of ["passwd", "group"]) {
    const rows = config.filter(line => line.split(/[\s:]/)[0].toLowerCase() === database);
    if (rows.length !== 1 || !/^(passwd|group)\s*:\s*files(?:\s+systemd)?$/.test(rows[0])) return false;
    systemd ||= rows[0].endsWith("systemd");
  }
  if (!systemd) return true;
  // DynamicUser allocates outside the normal login range. Other userdb providers
  // and membership drop-ins can supplement the local files.
  for (const dir of ["/run/systemd/userdb", "/etc/userdb", "/run/userdb", "/usr/local/lib/userdb", "/usr/lib/userdb"]) {
    try {
      if (readdirSync(dir).some(name => dir !== "/run/systemd/userdb" || name !== "io.systemd.DynamicUser")) return false;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return true;
}

function identityRows(text, count) {
  const names = new Set();
  const ids = new Set();
  const numeric = value => /^(0|[1-9]\d*)$/.test(value) && Number(value) < 4294967295;
  return text.replace(/\n$/, "").split("\n").map(line => {
    const fields = line.split(":");
    const [name, , id, group] = fields;
    const validName = value => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*\$?$/.test(value);
    need(fields.length === count && !/[\0\r\uFFFD]/.test(line) && validName(name) && numeric(id) &&
      !names.has(name) && !ids.has(id) &&
      (count === 7 ? numeric(group) : !group || group.split(",").every(validName)), "Ambiguous local identities");
    names.add(name);
    ids.add(id);
    return fields;
  });
}

function privateGroupId(uid) {
  try {
    if (!localIdentitySources()) return null;
    const users = identityRows(readFileSync("/etc/passwd", "utf8"), 7);
    const groups = identityRows(readFileSync("/etc/group", "utf8"), 4);
    const user = users.find(row => Number(row[2]) === uid);
    if (!user || users.some(row => row !== user && row[3] === user[3])) return null;
    const group = groups.find(row => row[2] === user[3]);
    if (!group || group[3] && group[3] !== user[0]) return null;
    const gid = Number(group[2]);
    return gid >= 61184 && gid <= 65519 ? null : gid;
  } catch {
    return null;
  }
}

// On Linux the group bits may be an ACL mask covering additional named writers.
export function hasPlainMode(listing) {
  return /^[-d][rwxstST-]{9}\.? /.test(listing);
}

function plainPermissions(file) {
  const result = spawnSync("/bin/ls", ["-ldn", file], {
    env: { LC_ALL: "C" }, encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "pipe"],
  });
  return !result.error && result.status === 0 && !result.stderr && hasPlainMode(result.stdout);
}

export function trustedHostPath(file) {
  if (!absolute(file)) return null;
  if (process.platform === "win32") {
    try {
      const resolved = path.normalize(realpathSync.native(file));
      return windowsPathAccess(resolved, false, path.dirname(resolved)) ? resolved : null;
    } catch {
      return null;
    }
  }
  const uid = process.getuid();
  const systemUid = lstatSync(path.parse(file).root).uid;
  let privateGid;
  const resolve = (entry, links, ancestor = false) => {
    const parent = path.dirname(entry);
    const directory = parent === entry ? { file: entry } : resolve(parent, links, true);
    if (!directory) return null;
    const name = path.basename(entry);
    if (name === "..") return resolve(path.dirname(directory.file), links, ancestor);
    if (name === ".") return resolve(directory.file, links, ancestor);
    const candidate = parent === entry ? entry : path.join(directory.file, name);
    const info = lstatSync(candidate);
    if (info.uid !== systemUid && info.uid !== uid) return null;
    if (info.isSymbolicLink()) {
      if (links.has(candidate) || links.size >= 40) return null;
      // Validate components before ".." too, including nested symlinks.
      const target = readlinkSync(candidate);
      const next = path.isAbsolute(target) ? target : directory.file + "/" + target;
      return resolve(next.replace(/\/{2,}/g, "/"), new Set([...links, candidate]), ancestor);
    }
    // A root-owned sticky ancestor cannot be used by another UID to replace a trusted child.
    const stickyAncestor = ancestor && info.isDirectory() && info.uid === systemUid && (info.mode & 0o1000);
    if (!info.isDirectory() && (ancestor || !info.isFile())) return null;
    if (!stickyAncestor && (info.mode & 0o002)) return null;
    if (!stickyAncestor && (info.mode & 0o020)) {
      if (info.uid !== uid || !plainPermissions(candidate)) return null;
      if (directory.privateRoot) {
        if ((info.isFile() && info.nlink !== 1) || !plainPermissions(directory.privateRoot)) return null;
      } else {
        if (privateGid === undefined) privateGid = privateGroupId(uid);
        if (privateGid !== info.gid || directory.groups?.some(gid => gid !== privateGid)) return null;
      }
    }
    const result = { ...directory, file: candidate };
    if (ancestor && info.uid === uid && !(info.mode & 0o077)) result.privateRoot = candidate;
    if (ancestor && (info.mode & 0o077) === 0o050) result.groups = [...(directory.groups ?? []), info.gid];
    return result;
  };
  try {
    const resolved = resolve(file, new Set())?.file;
    return resolved === realpathSync(file) ? resolved : null;
  } catch {
    return null;
  }
}

export function inspectPinnedFile(input, { executable = false, excluded = [], read = false, discover = false, runtime = false } = {}) {
  const discovering = discover && !Object.hasOwn(input, "sha256");
  const pin = discovering ? input : validatePin(input);
  if (discover) need(trustedHostPath(pin.path) === pin.path, "Untrusted discovery path");
  need(realpathSync(pin.path) === pin.path && excluded.every((root) => disjoint(root, pin.path)), "Unsafe or overlapping pinned file");
  const parent = lstatSync(path.dirname(pin.path));
  const owners = [lstatSync(path.parse(pin.path).root).uid, process.getuid?.()];
  need(process.platform === "win32" ? trustedHostPath(pin.path) === pin.path :
    owners.includes(parent.uid) && !(parent.mode & 0o022), "Untrusted pin directory");
  const fd = openSync(pin.path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  const hash = createHash("sha256");
  const chunks = [];
  try {
    const before = fstatSync(fd);
    need(before.isFile() && (process.platform === "win32" || owners.includes(before.uid) && !(before.mode & 0o022)) &&
      before.size > 0 && before.size <= (executable || runtime ? 512 * 1024 * 1024 : 64 * 1024) &&
      (executable ? process.platform === "win32" || before.mode & 0o111 : before.nlink === 1), "Untrusted pinned file");
    const buffer = Buffer.alloc(64 * 1024);
    let remaining = before.size;
    while (remaining) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, remaining), null);
      need(count, "Pinned file changed during read");
      const bytes = buffer.subarray(0, count);
      hash.update(bytes);
      if (read) chunks.push(Buffer.from(bytes));
      remaining -= count;
    }
    const after = lstatSync(pin.path);
    need(realpathSync(pin.path) === pin.path && after.dev === before.dev && after.ino === before.ino &&
      after.size === before.size && after.ctimeMs === before.ctimeMs, "Pinned file changed during read");
    const sha256 = hash.digest("hex");
    if (discovering) return { path: pin.path, sha256 };
    need(sha256 === pin.sha256, executable ? "Executable SHA-256 pin mismatch" : "Configuration SHA-256 pin mismatch");
    if (discover) return pin;
    return read ? Buffer.concat(chunks) : undefined;
  } finally { closeSync(fd); }
}

const utf8 = (bytes) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);

export function parseStrictJson(bytes) {
  const input = utf8(bytes);
  // Walk the JSON grammar before JSON.parse, comparing decoded member names.
  const token = /[\x20\t\r\n]*("(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[{}\[\]:,]|true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
  let next;
  const advance = () => { next = token.exec(input)?.[1]; };
  const fail = () => { throw new Error("Invalid or duplicate JSON fields"); };
  function value(depth) {
    if (!next || depth > 64) fail();
    const opening = next;
    advance();
    if (opening === "{" || opening === "[") {
      const close = opening === "{" ? "}" : "]";
      const seen = new Set();
      if (next !== close) {
        for (;;) {
          if (opening === "{") {
            if (!next?.startsWith('"')) fail();
            const key = JSON.parse(next);
            if (seen.has(key)) fail();
            seen.add(key);
            advance();
            if (next !== ":") fail();
            advance();
          }
          value(depth + 1);
          if (next !== ",") break;
          advance();
        }
      }
      if (next !== close) fail();
      advance();
    } else if (/^[\]}:,]$/.test(opening)) fail();
  }
  advance();
  value(0);
  if (next !== undefined) fail();
  try { return JSON.parse(input); } catch { return fail(); }
}
