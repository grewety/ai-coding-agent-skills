import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { execute, processIdentity } from "./agent-adapters.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { inspectRoot, powerShell, id, readCheckpoint, requireEvidence as check } from "./runner-custody.mjs";
import { readBytes, parseRecordJson, publishBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";
import { syncDirectory } from "./wave-train-lifecycle.mjs";

const script = fileURLToPath(import.meta.url);
export const shell = () => path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
export const python = () => "/usr/bin/python3";
const windows = process.platform === "win32";
export const mono = () => Number(process.hrtime.bigint() / 1000000n);
let identity;
export function machine() {
  if (identity) return identity;
  const probe = (file, args) => execFileSync(file, args, { timeout: 5000, windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" }).trim();
  let stable, boot_id;
  if (windows) {
    [stable, boot_id] = powerShell(String.raw`$ErrorActionPreference='Stop'
      (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Cryptography').MachineGuid
      (Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().Ticks`).trim().split(/\r?\n/);
    check(/^\d+$/.test(boot_id));
  } else if (process.platform === "darwin") {
    stable = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(probe("/usr/sbin/ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"]))?.[1];
    boot_id = probe("/usr/sbin/sysctl", ["-n", "kern.bootsessionuuid"]);
  } else {
    stable = fs.readFileSync("/etc/machine-id", "utf8").trim();
    boot_id = fs.readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
  }
  check(typeof stable === "string" && /^[a-f0-9]{32}$/i.test(stable.replaceAll("-", "")) &&
    !/^0+$/.test(stable.replaceAll("-", "")) && boot_id);
  const machine_id = hash(JSON.stringify([process.platform, stable, process.env.WSL_DISTRO_NAME]));
  identity = Object.freeze({ machine_id, boot_id, host_id: hash(machine_id + ":" + boot_id) });
  return identity;
}

export function record(file) {
  // publishBytes briefly owns two links. Wait for the publisher to remove
  // its staging name. Never read a linked payload or repair another writer.
  const info = () => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
  const first = info();
  if (!first) return null;
  for (let retry = 0; retry < 3 && first.nlink === 2n; retry++) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * (retry + 1));
    const current = info();
    check(sameNode(first, current));
    if (current.nlink === 1n) break;
  }
  const bytes = readBytes(file, 1048576, { ownerOnly: true });
  check(sameNode(first, info()));
  return parseRecordJson(bytes);
}

export function save(file, value, replace = false) {
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + "\n");
  check(bytes.length <= 1048576);
  publishBytes(file, bytes, { replace });
  syncDirectory(path.dirname(file));
}

export async function prepareGuard(root, guard) {
  const parent = fs.lstatSync(root, { bigint: true });
  inspectRoot(root);
  const verifyParent = () => check(sameNode(parent, verifyPrivateDirectory(root)));
  const leaf = () => fs.lstatSync(guard, { bigint: true, throwIfNoEntry: false });
  const retries = 5;
  for (let attempt = 0; ; attempt++) {
    if (attempt) await wait(10 * attempt);
    verifyParent();
    let before;
    let missingRead = false;
    let publishing = false;
    try {
      before = leaf();
      if (!before) {
        publishing = true;
        save(guard, { version: 1 });
        publishing = false;
      } else {
        check(before.isFile());
      }
      const value = record(guard);
      if (value !== null) {
        check(value?.version === 1);
        verifyParent();
        return true;
      }
      missingRead = true;
    } catch (error) {
      // A losing publisher can see the winner's staging link before EEXIST.
      // Retry the confined read, never accept the error itself as proof.
      const collision = publishing && (error.code === "EEXIST" ||
        error.message === "Redirected or missing directory");
      const linked = error.message.startsWith("Expected a confined regular file");
      const turnover = error.code === "ENOENT" || /^Record identity changed/.test(error.message) ||
        windows && error.code === "EBUSY";
      if (!collision && !linked && !turnover) throw error;
      if (attempt === retries && !turnover) throw error;
    }
    if (attempt === retries) {
      verifyParent();
      const current = leaf();
      // A stable JSON null or an outstanding hard link is invalid, not busy.
      if (current) {
        check(current.isFile() && current.nlink === 1n);
        check(!missingRead || !sameNode(before, current));
      }
      return false;
    }
  }
}

export function launchDir(root, slot) {
  check(id(slot.change_id) && id(slot.launch_id));
  return path.join(inspectRoot(path.join(root, slot.change_id)), slot.launch_id);
}

export function claimLaunch(directory, owner) {
  save(path.join(inspectRoot(directory), "claim.json"), owner);
}

export async function detach(root, slot, pin, state) {
  const child = spawn(process.execPath, [script, root, slot.change_id, slot.launch_id, pin, state],
    { cwd: root, detached: true, windowsHide: true, stdio: "ignore" });
  await new Promise((resolve, reject) => child.once("error", reject).once("spawn", resolve));
  child.unref();
}

// A dedicated subreaper adopts orphans even after setsid. Only waitpid ECHILD
// proves the workload drained. Never infer that from /proc enumeration.
const supervise = String.raw`
import os, ctypes, sys, json, time, signal, subprocess
libc = ctypes.CDLL(None, use_errno=True)
if libc.prctl(36, 1, 0, 0, 0) != 0:
  sys.exit(125)
directory = sys.argv[1]
def marker(name):
  return os.path.join(directory, name)
def publish(name, data):
  with open(marker(name+".tmp"), "x") as f:
    json.dump(data,f)
    f.flush()
    os.fsync(f.fileno())
  os.rename(marker(name+".tmp"),marker(name))
def children():
  with open("/proc/thread-self/children") as f:
    return [int(i) for i in f.read().split()]
def token(pid):
  with open("/proc/%d/stat"%pid) as f:
    return f.read().rsplit(")",1)[1].split()[19]
os.umask(0o077)
children()
if not hasattr(os,"pidfd_open") or not hasattr(signal,"pidfd_send_signal"):
  sys.exit(125)
publish("ready.json",{"pid":os.getpid()})
until=time.monotonic()+150
while not os.path.exists(marker("go.json")):
  if time.monotonic()>until or os.path.exists(marker("stop.json")):
    publish("empty.json",{"pid":os.getpid(),"code":125,"started":False,"stopped":True})
    sys.exit(0)
  time.sleep(.025)
with open(marker("go.json")) as f:
  request=json.load(f)
with open(marker("work.log"),"xb") as log:
  p=subprocess.Popen(request["argv"],cwd=request["cwd"],env=request.get("env"),start_new_session=True,
    stdin=subprocess.DEVNULL,stdout=log,stderr=log)
leader=token(p.pid)
code=None
stopped=False
while True:
  if os.path.exists(marker("stop.json")):
    stopped=True
    # Our own direct children cannot have their PIDs reused until we wait.
    for pid in children():
      try:
        stamp=token(pid)
        fd=os.pidfd_open(pid)
        try:
          if token(pid)!=stamp:
            sys.exit(125)
          if pid==p.pid and code is None and stamp==leader and os.getpgid(pid)==pid:
            os.killpg(pid,signal.SIGKILL)
          signal.pidfd_send_signal(fd,signal.SIGKILL)
        finally:
          os.close(fd)
      except ProcessLookupError:
        pass
  try:
    pid,status=os.waitpid(-1,os.WNOHANG)
  except ChildProcessError:
    break
  if pid==p.pid:
    code=os.waitstatus_to_exitcode(status)
    p.returncode=code
  if not pid:
    time.sleep(.05)
if code is None:
  sys.exit(125)
publish("empty.json",{"pid":os.getpid(),"code":code,"stopped":stopped})
`;

// The job handle belongs only to the monitoring PowerShell process. The
// worker is created suspended and cannot run before assignment succeeds.
const jobSource = String.raw`
using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class TickJob {
  [StructLayout(LayoutKind.Sequential)]
  struct Start {
    public int size;
    public IntPtr reserved, desktop, title;
    public int x, y, width, height, cols, rows, fill, flags;
    public short show, length;
    public IntPtr extra, input, output, error;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct ProcessInfo {
    public IntPtr process, thread;
    public uint pid, tid;
  }
  const string K = "kernel32.dll";
  [DllImport(K)] static extern IntPtr CreateJobObjectW(IntPtr attributes, IntPtr name);
  [DllImport(K)] static extern bool SetInformationJobObject(IntPtr job, int type, byte[] data, int size);
  [DllImport(K)] static extern bool QueryInformationJobObject(IntPtr job, int type, [Out] byte[] data, int size, IntPtr length);
  [DllImport(K)] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport(K)] static extern bool TerminateJobObject(IntPtr job, uint code);
  [DllImport(K)] static extern bool TerminateProcess(IntPtr process, uint code);
  [DllImport(K)] static extern uint ResumeThread(IntPtr thread);
  [DllImport(K)] static extern bool CloseHandle(IntPtr handle);
  [DllImport(K)] static extern bool GetExitCodeProcess(IntPtr process, out int code);
  [DllImport(K, CharSet=CharSet.Unicode, ExactSpelling=true)]
  static extern bool CreateProcessW(string file, StringBuilder line, IntPtr processSecurity,
    IntPtr threadSecurity, bool inherit, uint flags, IntPtr env, string cwd,
    ref Start info, out ProcessInfo child);
  static void Require(bool ok) {
    if (!ok) throw new InvalidOperationException("Windows Job custody unavailable");
  }
  static uint Active(IntPtr job) {
    var accounting = new byte[48];
    Require(QueryInformationJobObject(job, 1, accounting, accounting.Length, IntPtr.Zero));
    return BitConverter.ToUInt32(accounting, 40);
  }
  public static int Run(string file, string line, string cwd, string folder, bool probe) {
    var job = CreateJobObjectW(IntPtr.Zero, IntPtr.Zero);
    Require(job != IntPtr.Zero);
    var child = new ProcessInfo();
    try {
      var limits = new byte[IntPtr.Size == 8 ? 144 : 112];
      BitConverter.GetBytes(0x2000).CopyTo(limits, 16);
      Require(SetInformationJobObject(job, 9, limits, limits.Length));
      Require(Active(job) == 0);
      using (var input = new FileStream(Path.Combine(folder, "stdin"), FileMode.CreateNew,
        FileAccess.ReadWrite, FileShare.Read | FileShare.Inheritable))
      using (var log = new FileStream(Path.Combine(folder, "work.log"), FileMode.CreateNew,
        FileAccess.Write, FileShare.Read | FileShare.Inheritable)) {
        var info = new Start();
        info.size = Marshal.SizeOf(info);
        info.flags = 0x100;
        info.input = input.SafeFileHandle.DangerousGetHandle();
        info.output = info.error = log.SafeFileHandle.DangerousGetHandle();
        Require(CreateProcessW(file, new StringBuilder(line), IntPtr.Zero, IntPtr.Zero,
          true, 0x08000004, IntPtr.Zero, cwd, ref info, out child));
        if (!AssignProcessToJobObject(job, child.process)) {
          TerminateProcess(child.process, 125);
          throw new InvalidOperationException("Job assignment failed");
        }
        Require(Active(job) == 1);
        if (probe) Require(TerminateJobObject(job, 125));
        else Require(ResumeThread(child.thread) != UInt32.MaxValue);
        bool stopped = probe;
        while (Active(job) != 0) {
          if (!stopped && File.Exists(Path.Combine(folder, "stop.json"))) {
            Require(TerminateJobObject(job, 125));
            stopped = true;
          }
          Thread.Sleep(50);
        }
        int code;
        Require(GetExitCodeProcess(child.process, out code));
        return stopped ? 125 : code;
      }
    } finally {
      if (child.thread != IntPtr.Zero) CloseHandle(child.thread);
      if (child.process != IntPtr.Zero) CloseHandle(child.process);
      CloseHandle(job);
    }
  }
}
`;

const windowsMonitor = String.raw`
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
${jobSource}
'@
$dir=[Environment]::CurrentDirectory
function Publish($name,$data) {
  $temp=[IO.Path]::Combine($dir, $name + '.tmp')
  $bytes=[Text.Encoding]::UTF8.GetBytes(($data | ConvertTo-Json -Compress))
  $file=[IO.File]::Open($temp,'CreateNew','Write','None')
  try { $file.Write($bytes,0,$bytes.Length); $file.Flush($true) } finally { $file.Dispose() }
  [IO.File]::Move($temp,[IO.Path]::Combine($dir,$name))
}
if ($env:TICK_PROBE) {
  $file=$env:TICK_PROBE
  $code=[TickJob]::Run($file,('"'+$file+'" --version'),$dir,$dir,$true)
  if ($code -ne 125) { throw 'Probe failed' }
  'qualified'
  exit 0
}
Publish 'ready.json' @{pid=$PID}
$timer=[Diagnostics.Stopwatch]::StartNew()
$go=[IO.Path]::Combine($dir,'go.json')
$stop=[IO.Path]::Combine($dir,'stop.json')
while (![IO.File]::Exists($go)) {
  if ([IO.File]::Exists($stop) -or $timer.Elapsed.TotalSeconds -ge 150) {
    Publish 'empty.json' @{pid=$PID;code=125;stopped=$true;started=$false}
    exit 0
  }
  Start-Sleep -Milliseconds 50
}
$r=[IO.File]::ReadAllText($go) | ConvertFrom-Json
if ($null -ne $r.env) {
  foreach ($name in [Environment]::GetEnvironmentVariables().Keys) {
    [Environment]::SetEnvironmentVariable($name,$null)
  }
  foreach ($entry in $r.env.psobject.Properties) {
    [Environment]::SetEnvironmentVariable($entry.Name,$entry.Value)
  }
}
$code=[TickJob]::Run($r.argv[0],$r.line,$r.cwd,$dir,$false)
Publish 'empty.json' @{pid=$PID;code=$code;stopped=[IO.File]::Exists($stop)}
`;

function windowsArgs() {
  return ["-NoProfile", "-NonInteractive", "-Command", windowsMonitor];
}

function quoteWindows(arg) {
  check(!arg.includes("\0"));
  return '"' + arg.replace(/(\\*)"/g, '$1$1\\"').replace(/\\+$/, "$&$&") + '"';
}

const linuxProbe = String.raw`
import ctypes, os, signal
if ctypes.CDLL(None).prctl(36,1,0,0,0)!=0:
  raise RuntimeError()
with open("/proc/thread-self/children") as f:
  f.read()
fd=os.pidfd_open(os.getpid())
signal.pidfd_send_signal(fd,0)
os.close(fd)
print("qualified")
`;

export async function containment(host, root, platform = process.platform) {
  if (typeof host.prepareTick !== "function" || typeof host.captureTick !== "function") return null;
  const adapter = host.tickContainment ?? (platform === "darwin" ? "core" : null);
  if (adapter) {
    if (!["verifyContainment", "runContained", "treeEmpty"].every(k => typeof host[k] === "function")) return null;
    if (adapter === "core" && typeof host.hc === "string" && path.isAbsolute(host.hc)) return adapter;
    return adapter === "windows" && platform === "win32" ? adapter : null;
  }
  try {
    if (platform === "linux") {
      const probe = await execute(python(), ["-I", "-c", linuxProbe], { cwd: root, timeout: 5000 });
      return probe.trim() === "qualified" ? "subreaper" : null;
    }
    if (platform === "win32" && windows) {
      const folder = fs.mkdtempSync(path.join(root, "job-probe-"));
      try {
        inspectRoot(folder);
        const probe = await execute(shell(), windowsArgs(), { cwd: folder, timeout: 15000,
          env: { TICK_PROBE: process.execPath, PSModulePath: path.join(path.dirname(shell()), "Modules") } });
        return probe.trim() === "qualified" ? "job" : null;
      } finally {
        for (const name of ["stdin", "work.log"]) {
          const file = path.join(folder, name);
          if (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) fs.unlinkSync(file);
        }
        fs.rmdirSync(folder);
      }
    }
  } catch { /* Missing kernel support or an unqualified interpreter. */ }
  return null;
}

// Windows PowerShell can exit before executing -Command with DETACHED_PROCESS.
// Detach a Node parent instead so its hidden PowerShell child survives wrapper
// exit. Report the actual Job Object owner's PID before accepting ready.json.
function monitorJob() {
  check(windows && process.send && process.argv.length === 3);
  const child = spawn(shell(), windowsArgs(), {
    cwd: inspectRoot(process.cwd()), windowsHide: true, stdio: "ignore",
    env: { ...process.env, TICK_PROBE: "", PSModulePath: path.join(path.dirname(shell()), "Modules") },
  });
  // Keep the child referenced so Node stays alive after IPC disconnect until PowerShell exits.
  child.once("spawn", () => process.send(child.pid, error => {
    if (error) process.exitCode = 1;
    if (process.connected) process.disconnect();
  }));
  child.once("error", () => { process.exitCode = 1; });
  child.once("exit", code => { if (code !== 0) process.exitCode = 1; });
}

export async function nativeWorkload(directory, command, authorize) {
  inspectRoot(directory);
  const options = { cwd: directory, detached: true, windowsHide: true };
  const child = windows ? spawn(process.execPath, [script, "--monitor-job"],
    { ...options, stdio: ["ignore", "ignore", "ignore", "ipc"] }) :
    spawn(python(), ["-I", "-c", supervise, directory], { ...options, stdio: "ignore" });
  let monitorPid = windows ? null : child.pid;
  let badMessage = false;
  if (windows) child.once("message", pid => {
    if (Number.isSafeInteger(pid) && pid > 0) monitorPid = pid;
    else badMessage = true;
  });
  let ended = false;
  // On Windows, done tracks the Node monitor's exit. containment.json identifies the PowerShell Job owner.
  const done = new Promise(resolve => {
    child.once("error", () => resolve(false));
    child.once("exit", code => resolve(code === 0));
  });
  done.then(() => { ended = true; });
  const until = mono() + (windows ? 20000 : 10000);
  while (!monitorPid || !record(path.join(directory, "ready.json"))) {
    check(!badMessage && !ended && mono() < until);
    await wait(50);
  }
  check(record(path.join(directory, "ready.json")).pid === monitorPid);
  const identity = processIdentity(monitorPid);
  check(identity && identity.group === monitorPid);
  save(path.join(directory, "containment.json"), { kind: windows ? "job" : "subreaper", ...identity });
  try {
    await authorize();
    check(processIdentity(monitorPid)?.start === identity.start);
  } catch {
    const stop = path.join(directory, "stop.json");
    if (!record(stop)) save(stop, { requested: true });
    check(await done);
    const aborted = record(path.join(directory, "empty.json"));
    check(aborted.pid === monitorPid && aborted.started === false && aborted.stopped);
    return aborted;
  }
  save(path.join(directory, "go.json"), windows ? { ...command, line: command.argv.map(quoteWindows).join(" ") } : command);
  check(await done);
  const evidence = record(path.join(directory, "empty.json"));
  check(evidence.pid === monitorPid && Number.isInteger(evidence.code));
  return evidence;
}

export function validCore(handle, launch) {
  return typeof handle.terminal === "string" && /^t[0-9a-z]+$/.test(handle.terminal) &&
    [handle.server, handle.space, handle.attempt].every(value => typeof value === "string" && value.trim()) &&
    handle.attempt === launch;
}

export async function terminate(directory, handle, host, owner, signal) {
  if (["subreaper", "job"].includes(handle.kind)) {
    check((handle.kind === "job" ? windows : process.platform === "linux") &&
      processIdentity(handle.pid)?.start === handle.start);
    const stop = path.join(directory, "stop.json");
    if (!record(stop)) save(stop, { requested: true });
    return;
  }
  check(await host.verifyContainment(handle, owner) === true);
  signal?.throwIfAborted();
  if (handle.kind === "core") {
    check(validCore(handle, owner.launch_id));
    await execute(host.hc, ["kill", handle.terminal], { cwd: directory, timeout: windows ? 15000 : 5000, signal });
  } else {
    check(windows && handle.kind === "windows" && processIdentity(handle.pid)?.start === handle.start);
    await execute(path.join(process.env.SystemRoot, "System32", "taskkill.exe"),
      ["/pid", String(handle.pid), "/t", "/f"], { cwd: directory, timeout: 15000, signal });
  }
  // An accepted asynchronous kill is not an exit receipt. Reap checks again.
}

export async function adapterWorkload(host, handle, kind, request, authorize) {
  const { directory, launch_id } = request;
  check(handle && handle.kind === kind && (kind === "windows" || kind === "core" && validCore(handle, launch_id)) &&
    await host.verifyContainment(handle, request) === true);
  save(path.join(directory, "containment.json"), handle);
  try { await authorize(); }
  catch {
    await terminate(directory, handle, host, request);
    return { code: 125, started: false, stopped: true };
  }
  const evidence = await host.runContained(handle, request, path.join(directory, "work.log"));
  check(await host.treeEmpty(handle) === true);
  return evidence;
}

async function wrapper(root, key, launch, pin, state) {
  const { wrapperContext } = await import("./runner-tick.mjs");
  const slot = readCheckpoint(inspectRoot(root), "slot", key);
  const directory = inspectRoot(launchDir(root, slot));
  check(slot.state === "launching" && slot.launch_id === launch && slot.host_id === machine().host_id);
  const owner = { launch_id: launch, pid: process.pid, start_token: processIdentity(process.pid).start,
    host_id: slot.host_id, boot_id: slot.boot_id };
  claimLaunch(directory, owner);
  const binding = { ...owner, operation: slot.tick.operation, head: slot.head, change_id: key,
    wave_id: slot.wave_id, planCommit: slot.planCommit, planDigest: slot.planDigest };
  const abort = () => save(path.join(directory, "result.json"),
    { ...binding, code: 125, started: false, stopped: true, result: null });
  let context, command;
  try { context = await wrapperContext(root, slot, pin, state); }
  catch { return abort(); }
  const { authorize, host, member } = context;
  const request = { ...binding, directory, member, ...context.prepared };
  try {
    command = await host.prepareTick(request);
    check(command.cwd === member.worktree && Array.isArray(command.argv) &&
      command.argv.every(arg => typeof arg === "string") && path.isAbsolute(command.argv[0]));
  } catch (error) {
    // Only the native runner can prove no suspended adapter work exists.
    if (["job", "subreaper"].includes(slot.tick.containment)) return abort();
    throw error;
  }
  let evidence;
  if (["job", "subreaper"].includes(slot.tick.containment)) {
    check(!command.containment && slot.tick.containment === (windows ? "job" : "subreaper"));
    try { evidence = await nativeWorkload(directory, { argv: command.argv, cwd: command.cwd, ...(command.env && { env: command.env }) }, authorize); }
    catch (error) {
      if (!record(path.join(directory, "containment.json")) && !record(path.join(directory, "go.json"))) return abort();
      throw error;
    }
  } else {
    evidence = await adapterWorkload(host, command.containment, slot.tick.containment, request, authorize);
  }
  check(Number.isInteger(evidence.code));
  const result = evidence.code === 0 && !evidence.stopped ? await host.captureTick(request, evidence) : null;
  save(path.join(directory, "result.json"), { ...binding, code: evidence.code,
    started: evidence.started !== false, stopped: Boolean(evidence.stopped), result });
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  if (process.argv[2] === "--monitor-job") monitorJob();
  else wrapper(...process.argv.slice(2)).catch(() => { process.exitCode = 1; });
}
