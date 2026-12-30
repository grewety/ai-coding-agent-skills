import fs from "node:fs";
import path from "node:path";
import { hostname } from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { execute, processIdentity } from "./agent-adapters.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { inspectRoot, id, readCheckpoint, requireEvidence as check } from "./runner-custody.mjs";
import { readBytes, parseRecordJson, publishBytes, sameNode } from "./record-io.mjs";
import { syncDirectory } from "./wave-train-lifecycle.mjs";

const script = fileURLToPath(import.meta.url);
export const shell = () => path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
export const python = () => "/usr/bin/python3";
const windows = process.platform === "win32";
export const mono = () => Number(process.hrtime.bigint() / 1000000n);
export function machine() {
  const probe = (file, args) => execFileSync(file, args, { timeout: 5000, windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" }).trim();
  const boot_id = windows ? probe(shell(), ["-NoProfile", "-NonInteractive", "-Command",
    "(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().Ticks"]) :
    process.platform === "darwin" ? probe("/usr/sbin/sysctl", ["-n", "kern.bootsessionuuid"]) :
      fs.readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
  check(boot_id && hostname());
  const machineId = process.platform === "linux" ? fs.readFileSync("/etc/machine-id", "utf8").trim() : hostname();
  check(machineId);
  return { boot_id, host_id: hash(JSON.stringify([process.platform, hostname(), machineId,
    process.env.WSL_DISTRO_NAME, boot_id])) };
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
until=time.monotonic()+15
while not os.path.exists(marker("go.json")):
  if time.monotonic()>until or os.path.exists(marker("stop.json")):
    sys.exit(125)
  time.sleep(.025)
with open(marker("go.json")) as f:
  request=json.load(f)
with open(marker("work.log"),"xb") as log:
  p=subprocess.Popen(request["argv"],cwd=request["cwd"],start_new_session=True,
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

export async function linuxWorkload(directory, command, authorize) {
  inspectRoot(directory);
  const child = spawn(python(), ["-I", "-c", supervise, directory], {
    stdio: "ignore", cwd: directory, detached: true });
  let ended = false;
  const done = new Promise(resolve => {
    child.once("error", () => resolve(false));
    child.once("exit", code => resolve(code === 0));
  });
  done.then(() => { ended = true; });
  const until = mono() + 10000;
  while (!record(path.join(directory, "ready.json"))) {
    check(!ended && mono() < until);
    await wait(25);
  }
  check(record(path.join(directory, "ready.json")).pid === child.pid);
  const identity = processIdentity(child.pid);
  check(identity && identity.group === child.pid);
  save(path.join(directory, "containment.json"), { kind: "subreaper", ...identity });
  await authorize();
  check(processIdentity(child.pid)?.start === identity.start);
  save(path.join(directory, "go.json"), command);
  check(await done);
  const evidence = record(path.join(directory, "empty.json"));
  check(evidence.pid === child.pid && Number.isInteger(evidence.code));
  return evidence;
}

export async function terminate(directory, handle, host) {
  if (handle.kind === "subreaper") {
    check(process.platform === "linux" && processIdentity(handle.pid)?.start === handle.start);
    const stop = path.join(directory, "stop.json");
    if (!record(stop)) save(stop, { requested: true });
    return;
  }
  check(await host.verifyContainment(handle) === true);
  if (handle.kind === "core") {
    check(id(handle.terminal));
    await execute(host.hc, ["kill", handle.terminal], { cwd: directory, timeout: 5000 });
  } else {
    check(windows && handle.kind === "windows" && processIdentity(handle.pid)?.start === handle.start);
    await execute(path.join(process.env.SystemRoot, "System32", "taskkill.exe"),
      ["/pid", String(handle.pid), "/t", "/f"], { cwd: directory, timeout: 5000 });
  }
  check(await host.treeEmpty(handle) === true);
}

async function wrapper(root, key, launch, pin, state) {
  const { wrapperContext } = await import("./runner-tick.mjs");
  const slot = readCheckpoint(inspectRoot(root), "slot", key);
  const directory = inspectRoot(launchDir(root, slot));
  check(slot.state === "launching" && slot.launch_id === launch && slot.host_id === machine().host_id);
  const owner = { launch_id: launch, pid: process.pid, start_token: processIdentity(process.pid).start,
    host_id: slot.host_id, boot_id: slot.boot_id };
  claimLaunch(directory, owner);
  const { authorize, host, member } = await wrapperContext(root, slot, pin, state);
  const request = { ...owner, change_id: key, head: slot.head, operation: slot.tick.operation,
    planCommit: slot.planCommit, planDigest: slot.planDigest, directory, member };
  const command = await host.prepareTick(request);
  check(command.cwd === member.worktree && Array.isArray(command.argv) &&
    command.argv.every(arg => typeof arg === "string") && path.isAbsolute(command.argv[0]));
  let evidence;
  if (process.platform === "linux" && !command.containment) {
    evidence = await linuxWorkload(directory, { argv: command.argv, cwd: command.cwd }, authorize);
  } else {
    // Qualified adapters create a suspended job or a verified Core terminal.
    const handle = command.containment;
    check(handle && ["windows", "core"].includes(handle.kind) && await host.verifyContainment(handle) === true);
    save(path.join(directory, "containment.json"), handle);
    await authorize();
    evidence = await host.runContained(handle, request, path.join(directory, "work.log"));
    check(await host.treeEmpty(handle) === true);
  }
  check(Number.isInteger(evidence.code));
  const result = evidence.code === 0 && !evidence.stopped ? await host.captureTick(request, evidence) : null;
  save(path.join(directory, "result.json"), { ...owner, operation: slot.tick.operation, head: slot.head,
    change_id: key, wave_id: slot.wave_id, planCommit: slot.planCommit, planDigest: slot.planDigest,
    code: evidence.code, stopped: Boolean(evidence.stopped), result });
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  wrapper(...process.argv.slice(2)).catch(() => { process.exitCode = 1; });
}
