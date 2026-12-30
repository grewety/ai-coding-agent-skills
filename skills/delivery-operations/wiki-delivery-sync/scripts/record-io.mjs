import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { MessagePort, Worker, isMainThread, parentPort, receiveMessageOnPort, workerData } from "node:worker_threads";
import { execFileSync, spawn } from "node:child_process";
import {
  closeSync, constants, fstatSync, fsyncSync, linkSync, lstatSync, mkdirSync, openSync, readdirSync,
  readSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeSync,
} from "node:fs";
import path from "node:path";
import { TextDecoder } from "node:util";

const noFollow = constants.O_NOFOLLOW ?? 0;
const nonblock = constants.O_NONBLOCK ?? 0;
const statOptions = { bigint: true, throwIfNoEntry: false };

function need(ok, message) {
  if (!ok) throw new Error(message);
}

function samePath(a, b) {
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function validPath(value) {
  return typeof value === "string" && value.trim().length > 0 && !value.includes("\0");
}

export function assertContainedPath(root, target, { allowRoot = false } = {}) {
  need(validPath(root) && validPath(target), "Expected valid paths for containment");
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(resolvedRoot, target);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if ((!allowRoot && rel === "") || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) {
    throw new Error("Expected a contained path");
  }
  return resolvedTarget;
}

function recordDirectory(file) {
  need(validPath(file) && path.isAbsolute(file) && samePath(path.resolve(file), file),
    "Expected an absolute normalized record path");
  return path.dirname(file);
}

export function sameNode(a, b) {
  return a && b && a.ino !== 0n && a.ino === b.ino && a.dev === b.dev;
}

function directoryIdentity(directory) {
  need(validPath(directory) && path.isAbsolute(directory) && path.normalize(directory) === directory,
    "Expected an absolute normalized directory");
  let current = directory;
  let identity;
  for (;;) {
    const info = lstatSync(current, statOptions);
    need(info?.isDirectory() && samePath(realpathSync.native(current), current),
      "Redirected or missing directory");
    identity ??= info;
    const parent = path.dirname(current);
    if (parent === current) return identity;
    current = parent;
  }
}

// Keep the record policy separate from the reviewer's access-mask policy.
// A second runspace watches the original parent handle even if an ACL read
// stalls or Node exits before the worker can drain the pipe.
const windowsAcl = String.raw`
$ErrorActionPreference = 'Stop'
$parent = [Diagnostics.Process]::GetProcessById(${process.pid})
$null = $parent.Handle
$state = [hashtable]::Synchronized(@{ started = $null })
$watch = [PowerShell]::Create()
$null = $watch.AddScript({
  param($parent, $state)
  try {
    while (!$parent.WaitForExit(250)) {
      $clock = $state.started
      if ($clock -and $clock.ElapsedMilliseconds -gt 20000) { break }
    }
  } finally { [Environment]::Exit(1) }
}).AddArgument($parent).AddArgument($state)
$null = $watch.BeginInvoke()

function Assert-PrivateRecord($dir, $leaf) {
  $directory = [IO.DirectoryInfo]::new($dir)
  for ($entry = $directory; $null -ne $entry; $entry = $entry.Parent) {
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected ancestor' }
  }
  $target = $directory
  if ($leaf) {
    $target = [IO.FileInfo]::new($leaf)
    if ($target.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected file' }
  }
  $acl = $target.GetAccessControl()
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $user = $identity.User.Value
  $owners = @($user, $identity.Owner.Value)
  $allowed = @($user, $identity.Owner.Value, 'S-1-5-18', 'S-1-5-32-544')
  if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin $owners) { throw 'Unexpected owner' }
  foreach ($rule in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $allowed) {
      throw 'Directory permits another principal'
    }
  }
}

$utf8 = [Text.UTF8Encoding]::new($false, $true)
while ($null -ne ($line = [Console]::ReadLine())) {
  $state.started = [Diagnostics.Stopwatch]::StartNew()
  $fields = $line.Split(' ')
  if ($fields.Count -notin @(2, 3) -or $fields[0] -notmatch '^[a-f0-9-]{36}$') { exit 1 }
  $dir = $utf8.GetString([Convert]::FromBase64String($fields[1]))
  $leaf = $null
  if ($fields.Count -eq 3) {
    $leaf = $utf8.GetString([Convert]::FromBase64String($fields[2]))
    if (!$leaf) { exit 1 }
  }
  $result = 'deny'
  try {
    Assert-PrivateRecord $dir $leaf
    $result = 'allow'
  } catch { $result = 'deny' }
  [Console]::WriteLine($fields[0] + ' ' + $result)
  [Console]::Out.Flush()
  $state.started = $null
}
[Environment]::Exit(0)
`;

const startupMs = 20_000;
const requestMs = 10_000;
const shutdownMs = 500;

// The parent blocks on a separate word per call. A late reply cannot change
// a timed-out decision, even if the worker has not finished shutting down.
function settle(status, value) {
  Atomics.compareExchange(status, 0, 0, value);
  Atomics.notify(status, 0);
}

function sharedWord() {
  return new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
}

function serveWindowsAcl(system, port = parentPort, launch = spawn, retired = sharedWord()) {
  const home = path.win32.join(system, "System32", "WindowsPowerShell", "v1.0");
  let child;
  let pending;
  let stopped = false;
  let killTimer;
  let output = "";
  function complete(value) {
    if (!pending) return;
    clearTimeout(pending.timer);
    settle(pending.status, value);
    pending = undefined;
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    // The caller can be blocked in Atomics.wait, unable to dispatch worker exit.
    // Publish retirement first so a post racing the drain can detect it too.
    Atomics.store(retired, 0, 1);
    complete(-2);
    if (port instanceof MessagePort) {
      let queued;
      while ((queued = receiveMessageOnPort(port))) {
        if (queued.message.status) settle(queued.message.status, -2);
      }
    }
    port.close();
    if (child) {
      killTimer = setTimeout(() => child.kill(), shutdownMs);
      child.stdin?.end();
    }
  }
  try {
    child = launch(path.win32.join(home, "powershell.exe"),
      ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", windowsAcl], {
        env: { SystemRoot: system, WINDIR: system, PSModulePath: path.win32.join(home, "Modules") },
        windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
      });
  } catch {
    return stop();
  }
  child.once("exit", stop);
  child.once("close", () => {
    stop();
    clearTimeout(killTimer);
  });
  child.on("error", stop);
  if (!child.stdin || !child.stdout) return stop();
  child.stdin.on("error", stop);
  child.stdout.on("error", stop);
  child.stdout.once("end", stop);
  port.once("close", stop);
  port.on("messageerror", stop);
  child.stdout.on("data", bytes => {
    if (!pending || output.length + bytes.length > 64) return stop();
    output += bytes.toString("latin1");
    if (!output.includes("\n")) return;
    const match = /^([a-f0-9-]+) (allow|deny)\r?\n$/.exec(output);
    if (!match || match[1] !== pending.id) return stop();
    output = "";
    complete(match[2] === "allow" ? 1 : -1);
  });
  port.on("message", ({ status, directory, file, timeout }) => {
    if (!status || stopped || pending) {
      if (status) settle(status, -2);
      return stop();
    }
    const id = randomUUID();
    pending = { id, status, timer: setTimeout(stop, timeout) };
    const fields = file ? [directory, file] : [directory];
    const encoded = fields.map(value => Buffer.from(value, "utf8").toString("base64"));
    child.stdin.write([id, ...encoded].join(" ") + "\n");
  });
}

function systemPath(system) {
  return validPath(system) && path.win32.isAbsolute(system);
}

if (process.platform === "win32" && !isMainThread && systemPath(workerData?.windowsAclSystem)) {
  serveWindowsAcl(workerData.windowsAclSystem, parentPort, spawn, workerData.retired);
}

function startReader(system, retired) {
  need(process.platform === "win32", "Windows ACL unavailable");
  return new Worker(new URL(import.meta.url), { workerData: { windowsAclSystem: system, retired }, execArgv: [] });
}

function createReader(start = startReader, wait = Atomics.wait) {
  let active;
  function retire(reader) {
    if (!reader || active !== reader) return;
    active = undefined;
    const timer = setTimeout(() => reader.worker.terminate(), 2 * shutdownMs);
    timer.unref();
    reader.worker.once("exit", () => clearTimeout(timer));
    if (Atomics.load(reader.retired, 0) !== 0) return;
    try {
      reader.worker.postMessage({ stop: true });
    } catch {
      reader.worker.terminate();
    }
  }
  return (directory, file = "", system = process.env.SystemRoot) => {
    if (!systemPath(system) || (active && active.system !== system)) {
      retire(active);
      return false;
    }
    try {
      if (active && Atomics.load(active.retired, 0) !== 0) retire(active);
      if (!active) {
        const retired = sharedWord();
        const worker = start(system, retired);
        const reader = { worker, system, retired, warmed: false };
        active = reader;
        worker.on("error", () => retire(reader));
        worker.on("exit", () => { if (active === reader) active = undefined; });
        worker.unref();
      }
      const status = sharedWord();
      const timeout = active.warmed ? requestMs : startupMs;
      if (Atomics.load(active.retired, 0) !== 0) {
        retire(active);
        return false;
      }
      active.worker.postMessage({ status, directory, file, timeout });
      // If the worker drained before this post, nobody else can wake us.
      if (Atomics.load(active.retired, 0) !== 0 || wait(status, 0, 0, timeout) === "timed-out") {
        settle(status, -2);
        retire(active);
        return false;
      }
      const value = Atomics.load(status, 0);
      if (value === 1 || value === -1) active.warmed = true;
      else retire(active);
      return value === 1;
    } catch {
      retire(active);
      return false;
    }
  };
}

const readAcl = createReader();
const testScope = new AsyncLocalStorage();
export async function withWindowsAclTransportForTests(transport, run) {
  need(!testScope.getStore() && typeof transport === "function", "Invalid or overlapping test transport");
  const scope = { transport };
  return testScope.run(scope, async () => {
    try {
      return await run({ createReader, serveWindowsAcl, verifyWindowsAcl });
    } finally {
      // Even work scheduled inside the callback loses the override on return.
      scope.transport = undefined;
    }
  });
}

function verifyWindowsAcl(directory, file = "") {
  const transport = testScope.getStore()?.transport;
  return transport ? transport(directory, file, readAcl) : readAcl(directory, file);
}

export function verifyPrivateDirectory(directory, verifyWindows = verifyWindowsAcl) {
  const identity = directoryIdentity(directory);
  if (process.platform === "win32") {
    need(verifyWindows?.(directory) === true, "Windows directory custody is unverified");
  } else {
    need(identity.uid === BigInt(process.getuid()) && (identity.mode & 0o077n) === 0n,
      "Expected an owner-private directory");
  }
  need(sameNode(identity, directoryIdentity(directory)), "Directory identity changed");
  return identity;
}

export function privateRecordsRoot(directory) {
  need(typeof directory === "string" && path.isAbsolute(directory), "Set an absolute RECORDS_ROOT outside Git");
  const root = path.normalize(directory);
  verifyPrivateDirectory(root);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  try {
    execFileSync("git", ["-C", root, "rev-parse", "--git-dir"], {
      env: { ...env, LC_ALL: "C", LANGUAGE: "" }, encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    if (error.status === 128 && /not a git repository/i.test(error.stderr)) return root;
    throw new Error("Cannot verify that RECORDS_ROOT is outside Git", { cause: error });
  }
  throw new Error("RECORDS_ROOT must be outside Git");
}

// Serialize read-modify-publish across processes. An interrupted writer leaves
// the guard in place until its owner reconciles the record and settles the writer.
export function withPrivateRecordUpdate(target, update) {
  const directory = recordDirectory(target);
  assertContainedPath(directory, target);
  const parent = verifyPrivateDirectory(directory);
  const guard = assertContainedPath(directory, target + ".update");
  try { mkdirSync(guard, { mode: 0o700 }); }
  catch (error) {
    if (error.code === "EEXIST") throw new Error("An outstanding private record update must be reconciled");
    throw error;
  }
  const identity = directoryIdentity(guard);
  try {
    need(sameNode(parent, directoryIdentity(directory)), "Record directory changed before updating");
    return update();
  } finally {
    need(sameNode(parent, directoryIdentity(directory)) && sameNode(identity, directoryIdentity(guard)),
      "Private record update guard changed");
    rmdirSync(guard);
  }
}

function leaf(file) {
  const info = lstatSync(file, statOptions);
  if (info?.isFile() && info.nlink > 1n) {
    throw new Error("Expected a confined regular file. If publication was interrupted, settle the writer and remove only its verified same-directory staging link after matching the file identities.");
  }
  if (info) need(info.isFile() && info.nlink === 1n &&
    samePath(realpathSync.native(file), file), "Expected a confined regular file");
  return info;
}

function sameBytesState(a, b) {
  return sameNode(a, b) && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}

export function readBytes(target, limit, { missing = false, ownerOnly = false } = {}) {
  need(Number.isSafeInteger(limit) && limit >= 0, "Expected a non-negative safe integer read limit");
  const directory = recordDirectory(target);
  const file = assertContainedPath(directory, target);
  const parent = directoryIdentity(directory);
  const initial = leaf(file);
  if (!initial && missing) return null;
  need(initial && initial.size <= BigInt(limit), "Missing or oversized record");
  if (ownerOnly) {
    const privateFile = process.platform === "win32" ? verifyWindowsAcl(directory, file) :
      initial.uid === BigInt(process.getuid()) && (initial.mode & 0o777n) === 0o600n;
    need(privateFile, "Unsafe claimant key permissions");
  }
  const fd = openSync(file, constants.O_RDONLY | noFollow | nonblock);
  try {
    const opened = fstatSync(fd, statOptions);
    need(opened.isFile() && opened.nlink === 1n && sameBytesState(initial, opened) &&
      sameBytesState(opened, leaf(file)) && sameNode(parent, directoryIdentity(directory)),
    "Record identity changed before reading");
    const bytes = Buffer.alloc(Number(opened.size) + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (!count) break;
      offset += count;
    }
    need(offset === Number(opened.size) && sameBytesState(opened, fstatSync(fd, statOptions)) &&
      sameBytesState(opened, leaf(file)) && sameNode(parent, directoryIdentity(directory)),
    "Record identity changed while reading");
    return bytes.subarray(0, offset);
  } finally {
    closeSync(fd);
  }
}

export function readPrivateJson(file, maximum) {
  const bytes = readBytes(file, maximum, { missing: true });
  return bytes ? parseRecordJson(bytes) : undefined;
}

export function parseRecordJson(bytes) {
  const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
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

export function unlinkPublishedStage(stage, target, expected, {
  platform = process.platform, remove = unlinkSync,
  wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms),
} = {}) {
  const directory = recordDirectory(target);
  const destination = assertContainedPath(directory, target);
  const temporary = assertContainedPath(directory, stage);
  need(samePath(recordDirectory(stage), directory), "Expected a same-directory staging link");
  need(!samePath(temporary, destination), "Expected a distinct staging link");
  const parent = directoryIdentity(directory);
  for (let attempt = 0; ; attempt++) {
    need(sameNode(parent, directoryIdentity(directory)), "Staging directory identity changed");
    const final = lstatSync(destination, statOptions);
    const staged = lstatSync(temporary, statOptions);
    need(sameNode(expected, final) && final.isFile() && samePath(realpathSync.native(destination), destination),
      "Published record identity changed");
    if (!staged && final.nlink === 1n) return;
    need(final.nlink === 2n && sameNode(expected, staged) && staged.isFile() && staged.nlink === 2n &&
      samePath(realpathSync.native(temporary), temporary),
      "Staging link identity changed after publication");
    need(sameNode(parent, directoryIdentity(directory)), "Staging directory identity changed");
    try { remove(temporary); }
    catch (error) {
      if (error.code === "ENOENT") continue;
      if (platform !== "win32" || attempt >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        throw new Error("Record was published. Settle the writer and remove only its same-identity staging link after verifying custody.", { cause: error });
      }
      wait(15 * (attempt + 1));
      continue;
    }
    need(sameNode(parent, directoryIdentity(directory)) && sameNode(expected, leaf(destination)),
      "Published record identity changed");
    return;
  }
}

export function recoverPublishedStage(target, pattern = /^\.[a-f0-9-]{36}\.pending$/, options) {
  const directory = recordDirectory(target);
  const file = assertContainedPath(directory, target);
  const parent = directoryIdentity(directory);
  const published = lstatSync(file, statOptions);
  if (!published) return false;
  need(published.isFile() && samePath(realpathSync.native(file), file), "Expected a confined regular file");
  if (published.nlink === 1n) return false;
  need(published.nlink === 2n && sameNode(parent, verifyPrivateDirectory(directory)),
    "Cannot verify the interrupted publication staging link");
  const staged = readdirSync(directory).filter(name => pattern.test(name))
    .map(name => assertContainedPath(directory, name)).filter(candidate =>
      sameNode(published, lstatSync(candidate, statOptions)));
  const current = lstatSync(file, statOptions);
  if (!staged.length && sameNode(published, current) && current.nlink === 1n) return false;
  need(staged.length === 1 && sameNode(parent, verifyPrivateDirectory(directory)),
    "Cannot verify the interrupted publication staging link");
  unlinkPublishedStage(staged[0], file, published, options);
  return true;
}

export function publishBytes(target, bytes, { replace = false, beforePublish } = {}) {
  const directory = recordDirectory(target);
  const file = assertContainedPath(directory, target);
  const parent = directoryIdentity(directory);
  const original = leaf(file);
  const temporary = assertContainedPath(directory, "." + randomUUID() + ".pending");
  const fd = openSync(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | noFollow, 0o600);
  let written;
  let linked = false;
  try {
    written = fstatSync(fd, statOptions);
    need(written.isFile() && sameNode(written, leaf(temporary)) &&
      sameNode(parent, directoryIdentity(directory)), "Staged record identity changed");
    let offset = 0;
    while (offset < bytes.length) {
      const count = writeSync(fd, bytes, offset, bytes.length - offset);
      need(count > 0, "Record write made no progress");
      offset += count;
    }
    fsyncSync(fd);
    written = fstatSync(fd, statOptions);
    beforePublish?.();
    need(sameNode(parent, directoryIdentity(directory)) && sameBytesState(written, leaf(temporary)) &&
      readBytes(temporary, bytes.length).equals(bytes), "Staged record changed before publication");
    if (replace) {
      const destination = leaf(file);
      need(original ? sameBytesState(original, destination) : !destination, "Destination changed");
      if (original) renameSync(temporary, file);
      else {
        linkSync(temporary, file);
        linked = true;
      }
    } else {
      linkSync(temporary, file);
      linked = true;
    }
  } finally {
    closeSync(fd);
    if (sameNode(parent, directoryIdentity(directory))) {
      if (linked) unlinkPublishedStage(temporary, file, written);
      else if (sameNode(written, lstatSync(temporary, statOptions))) unlinkSync(temporary);
    }
  }
}
