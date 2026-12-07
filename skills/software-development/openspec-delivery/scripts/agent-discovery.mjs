import { spawnSync } from "node:child_process";
import { accessSync, constants, lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { disjoint, trustedHostPath } from "./agent-configuration.mjs";
import { absolute, clients } from "./role-config.mjs";
import { reportedVersion } from "./runtime-version.mjs";

const programs = Object.freeze({
  ...clients,
  bubblewrap: { command: "bwrap" }, openspec: { command: "openspec" },
});

const windowsEntries = [".exe", ".cmd", ".ps1", ".bat"];
// Exact supervisor source verified by the distribution tests.
const windowsSupervisor = String.raw`"""Native supervisor for one disposable review packet."""
import base64
import ctypes
import errno
import json
import os
import signal
from subprocess import PIPE, Popen, TimeoutExpired, list2cmdline
import sys
import threading
import time

SETTLEMENT_SECONDS = 2


def capture_pipes(worker, spec):
    exceeded = threading.Event()
    captured = {}
    threads = []

    def drain(name):
        output = bytearray()
        limit = spec[name + "Limit"]
        with getattr(worker, name) as pipe:
            while True:
                chunk = pipe.read1(65536)
                if not chunk:
                    break
                remaining = limit - len(output)
                output.extend(chunk[:remaining])
                if len(chunk) > remaining:
                    exceeded.set()
        captured[name] = base64.b64encode(output).decode("ascii")

    def deliver():
        try:
            with worker.stdin:
                worker.stdin.write(base64.b64decode(spec["input"]))
        except OSError:
            pass

    for target, args in [(deliver, ()), (drain, ("stdout",)), (drain, ("stderr",))]:
        thread = threading.Thread(target=target, args=args, daemon=True)
        thread.start()
        threads.append(thread)
    return captured, threads, exceeded


def settle(worker, active, threads):
    # Windows may report an empty Job before its leader handle is signaled.
    # Pipe EOF is a separate observation and may arrive after the leader exits.
    try:
        worker.wait(timeout=SETTLEMENT_SECONDS)
    except TimeoutExpired:
        pass
    tree_deadline = time.monotonic() + SETTLEMENT_SECONDS
    while active(worker) and time.monotonic() < tree_deadline:
        time.sleep(0.01)
    drain_deadline = time.monotonic() + SETTLEMENT_SECONDS
    for thread in threads:
        thread.join(max(0, drain_deadline - time.monotonic()))
    code = worker.poll()
    return code, code is not None and not active(worker) and not any(thread.is_alive() for thread in threads)


def supervise(spec, canceled, spawn, active, kill, *, descendant_grace=0):
    deadline = time.monotonic() + spec["timeoutMs"] / 1000
    if canceled.is_set() or time.monotonic() >= deadline:
        return dict(outcome="canceled", quiescent=True, code=None, signal=None, stdout="", stderr="")
    worker = spawn(spec)
    captured, threads, exceeded = capture_pipes(worker, spec)
    outcome = None
    grace_deadline = deadline
    try:
        while True:
            code = worker.poll()
            if code is not None:
                grace_deadline = min(grace_deadline, time.monotonic() + descendant_grace)
            living = active(worker)
            now = time.monotonic()
            if canceled.is_set():
                outcome = "canceled"
            elif exceeded.is_set():
                outcome = "capture-quota"
            elif now >= deadline:
                outcome = "timeout"
            elif code is not None:
                if not living:
                    break
                if now >= grace_deadline:
                    outcome = "surviving-descendants"
            if outcome:
                break
            canceled.wait(max(0, min(0.01, grace_deadline - now)))
    finally:
        if outcome or worker.poll() is None:
            kill(worker)
        code, quiescent = settle(worker, active, threads)
    quiescent = quiescent and {"stdout", "stderr"} <= captured.keys()
    return dict(outcome=outcome or ("capture-quota" if exceeded.is_set() else "exit"), quiescent=quiescent,
                code=code if code is not None and code >= 0 else None,
                signal=signal.Signals(-code).name if code is not None and code < 0 else None,
                stdout=captured.get("stdout", ""), stderr=captured.get("stderr", ""))


def start_worker(spec, *, batch=False, **kwargs):
    argv = spec["argv"]
    executable = None
    if batch:
        executable, *arguments = argv
        argv = list2cmdline([executable]) + " " + " ".join(arguments)
    return Popen(argv, executable=executable, cwd=spec["cwd"], env=spec["env"],
                 stdin=PIPE, stdout=PIPE, stderr=PIPE, **kwargs)


def windows_run(spec, canceled, *, batch=False, on_start=None):
    import _winapi
    from ctypes import wintypes

    class BasicLimits(ctypes.Structure):
        _fields_ = [("time", ctypes.c_longlong * 2), ("flags", wintypes.DWORD),
                    ("working_set", ctypes.c_size_t * 2), ("active_limit", wintypes.DWORD),
                    ("affinity", ctypes.c_size_t), ("priority", wintypes.DWORD),
                    ("scheduling", wintypes.DWORD)]

    class ExtendedLimits(ctypes.Structure):
        _fields_ = [("basic", BasicLimits), ("io", ctypes.c_ulonglong * 6), ("memory", ctypes.c_size_t * 4)]

    class ProcessIdList(ctypes.Structure):
        _fields_ = [("assigned", wintypes.DWORD), ("returned", wintypes.DWORD),
                    ("pids", ctypes.c_size_t * 4096)]

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)

    def bind(name, result, *arguments):
        fn = getattr(kernel, name)
        fn.restype = result
        fn.argtypes = arguments
        return fn

    handle = wintypes.HANDLE
    dword = wintypes.DWORD
    ptr = ctypes.c_void_p
    create = bind("CreateJobObjectW", handle, ptr, wintypes.LPCWSTR)
    close = bind("CloseHandle", wintypes.BOOL, handle)
    assign = bind("AssignProcessToJobObject", wintypes.BOOL, handle, handle)
    resume = bind("ResumeThread", dword, handle)
    terminate = bind("TerminateJobObject", wintypes.BOOL, handle, wintypes.UINT)
    set_info = bind("SetInformationJobObject", wintypes.BOOL, handle, ctypes.c_int, ptr, dword)
    query = bind("QueryInformationJobObject", wintypes.BOOL, handle, ctypes.c_int, ptr, dword, ptr)
    open_process = bind("OpenProcess", handle, dword, wintypes.BOOL, dword)
    in_job = bind("IsProcessInJob", wintypes.BOOL, handle, handle, ctypes.POINTER(wintypes.BOOL))
    wait = bind("WaitForSingleObject", dword, handle, dword)
    process_access = 0x00100000 | 0x1000  # SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION

    def check(ok):
        if not ok:
            raise ctypes.WinError(ctypes.get_last_error())

    job = create(None, None)
    check(job)
    try:
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # KILL_ON_JOB_CLOSE. No breakaway flag.
        check(set_info(job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
        create_process = _winapi.CreateProcess

        def joined_process(*args):
            process, thread, pid, tid = create_process(*args)
            try:
                check(assign(job, process))
                if on_start is not None:
                    on_start(pid)
                check(resume(thread) != 0xffffffff)
                return process, thread, pid, tid
            except BaseException:
                _winapi.TerminateProcess(process, 1)
                _winapi.WaitForSingleObject(process, 2000)
                _winapi.CloseHandle(thread)
                _winapi.CloseHandle(process)
                raise

        def spawn(payload):
            _winapi.CreateProcess = joined_process
            try:
                return start_worker(payload, batch=batch, creationflags=0x00000004 | 0x08000000)
            finally:
                _winapi.CreateProcess = create_process

        def job_pids():
            members = ProcessIdList()
            # JobObjectBasicProcessIdList. A capped or partial list cannot show settlement.
            check(query(job, 3, ctypes.byref(members), ctypes.sizeof(members), None))
            if members.returned != members.assigned or members.returned > len(members.pids):
                raise OSError("Incomplete Windows Job process ID list")
            pids = set(members.pids[:members.returned])
            if len(pids) != members.returned or any(not 0 < pid <= 0xffffffff for pid in pids):
                raise OSError("Invalid Windows Job process ID list")
            return pids

        def active(worker):
            if worker.poll() is None:
                return True
            pids = job_pids() - {worker.pid}
            if not pids:
                return False
            handles = []
            exited = {worker.pid}
            try:
                for pid in pids:
                    process = open_process(process_access, False, pid)
                    if not process:
                        error = ctypes.get_last_error()
                        if error == 87:  # ERROR_INVALID_PARAMETER for a vanished nonzero PID.
                            continue
                        if error == 5:  # ERROR_ACCESS_DENIED can occur during process rundown.
                            return True
                        raise ctypes.WinError(error)
                    handles.append(process)
                    member = wintypes.BOOL()
                    check(in_job(process, job, ctypes.byref(member)))
                    if not member.value:
                        continue
                    status = wait(process, 0)
                    if status == 0x102:  # WAIT_TIMEOUT
                        return True
                    check(status != 0xffffffff)  # WAIT_FAILED
                    if status != 0:  # WAIT_OBJECT_0
                        raise OSError("Unexpected Windows process wait status")
                    exited.add(pid)
                # A child can spawn between the first enumeration and its exit.
                # Confirm that only exited members remain, holding their handles
                # to pin their identities until the second enumeration.
                return not job_pids().issubset(exited)
            finally:
                for process in handles:
                    close(process)

        def kill(_worker):
            check(terminate(job, 1))

        return supervise(spec, canceled, spawn, active, kill, descendant_grace=0.250)
    finally:
        close(job)


def macos_run(spec, canceled):
    def spawn(payload):
        return start_worker(payload, start_new_session=True)

    if spec.get("noFork"):
        # The leader applies the hard process-creation limit before exec. Use
        # the original Popen child for custody: Darwin group signals can fail
        # with EPERM as the leader exits, independently of wait and pipe EOF.
        spec = {**spec, "argv": [sys.executable, "-I", "-B", __file__, "--macos-leader", *spec["argv"]]}

        def kill_child(worker):
            if worker.poll() is None:
                worker.kill()

        return supervise(spec, canceled, spawn, lambda worker: worker.poll() is None, kill_child)

    # Groups alone are only sufficient for fixtures whose child behavior is controlled.
    def active(worker):
        try:
            os.killpg(worker.pid, 0)
            return True
        except ProcessLookupError:
            return False

    def kill(worker):
        try:
            os.killpg(worker.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass

    return supervise(spec, canceled, spawn, active, kill)


def macos_no_fork():
    import resource

    if sys.platform != "darwin" or os.getuid() == 0 or os.geteuid() == 0:
        raise OSError("macOS process-creation limit requires an unprivileged native process")
    resource.setrlimit(resource.RLIMIT_NPROC, (0, 0))
    if resource.getrlimit(resource.RLIMIT_NPROC) != (0, 0):
        raise OSError("macOS process-creation limit was not applied")


def macos_probe():
    macos_no_fork()
    for start in [os.fork, lambda: os.posix_spawn("/usr/bin/true", ["/usr/bin/true"], {})]:
        try:
            pid = start()
        except OSError as error:
            if error.errno == errno.EAGAIN:
                continue
            raise
        if pid == 0:
            os._exit(1)
        os.waitpid(pid, 0)
        raise OSError("macOS allowed child creation under RLIMIT_NPROC=0")
    print("macos-nproc-zero", flush=True)


def main():
    if sys.argv[1:] == ["--macos-probe"]:
        macos_probe()
        return
    if sys.argv[1:2] == ["--macos-leader"]:
        macos_no_fork()
        os.execv(sys.argv[2], sys.argv[2:])
    spec = json.loads(sys.stdin.buffer.readline())
    canceled = threading.Event()
    shim_probe = sys.argv[1:] == ["--windows-shim-version"]
    if shim_probe and sys.platform != "win32":
        raise OSError("Windows job supervision is unavailable")

    def control():
        sys.stdin.buffer.read(1)
        canceled.set()

    if not shim_probe:
        threading.Thread(target=control, daemon=True).start()
    if sys.platform == "linux":
        # The existing kernel subreaper also observes descendants that leave the
        # leader's process group, without changing the implementer supervisor.
        sys.path.insert(0, os.path.dirname(__file__))
        from importlib import import_module
        run = import_module("bounded-worker").run
        result = run(spec, observe=lambda *_: "canceled" if canceled.is_set() else None)
    elif sys.platform == "win32":
        result = windows_run(spec, canceled, batch=shim_probe and spec.get("batch") is True)
    elif sys.platform == "darwin":
        result = macos_run(spec, canceled)
    else:
        raise OSError("unsupported supervisor platform")
    print(json.dumps(result), flush=True)
    # The daemon control thread may be blocked on stdin at interpreter exit.
    os._exit(0)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, AttributeError, RuntimeError) as error:
        print(json.dumps(dict(error=type(error).__name__)), flush=True)
        os._exit(1)
`;

function* executableCandidates(name, searchPath, extensions = [""]) {
  for (const entry of searchPath.split(path.delimiter)) {
    if (!absolute(entry)) continue;
    for (const extension of extensions) {
      const filename = path.join(entry, name + extension);
      try {
        const file = extension ? realpathSync.native(filename) : realpathSync(filename);
        if (!lstatSync(file).isFile()) continue;
        if (extension && path.extname(file).toLowerCase() !== extension) continue;
        accessSync(file, constants.X_OK);
        const shim = extension !== "" && extension !== ".exe";
        yield { file, shim, trusted: trustedHostPath(entry) !== null && trustedHostPath(filename) !== null &&
          trustedHostPath(file) === file };
      } catch { /* An unreadable path does not establish executable presence. */ }
    }
  }
}

function findExecutable(name, searchPath, extensions) {
  return executableCandidates(name, searchPath, extensions).next().value ?? null;
}

export function resolveInstalledExecutable(name, { searchPath = process.env.PATH ?? "", excluded = [] } = {}) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Invalid installed program name");
  const extensions = process.platform === "win32" ? [".exe"] : [""];
  const match = findExecutable(name, searchPath, extensions);
  if (!match?.trusted ||
      !excluded.every((root) => disjoint(root, match.file))) {
    throw new Error("Trusted native executable unavailable for " + name);
  }
  return match.file;
}

export function resolveNativePython({ excluded = [] } = {}) {
  const name = process.platform === "win32" ? "python" : "python3";
  if (process.platform !== "darwin") return resolveInstalledExecutable(name, { excluded });
  try { return resolveInstalledExecutable(name, { excluded }); }
  catch { return resolveInstalledExecutable(name, { searchPath: "/usr/bin", excluded }); }
}

function versionCommand(file, windows) {
  const extension = path.extname(file).toLowerCase();
  if (!windows || !windowsEntries.slice(1).includes(extension)) return { executable: file, args: ["--version"] };
  const system = process.env.SystemRoot;
  if (!system || !absolute(system)) return null;
  if (extension === ".ps1") {
    const executable = trustedHostPath(path.join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"));
    return executable && { executable, args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-InputFormat", "None", "-File", file, "--version"] };
  }
  // CMD expands percent and command metacharacters even on otherwise valid
  // Windows paths. Refuse ambiguous paths and pass only the fixed probe.
  if (/[\x00-\x1f&|<>^%!"]/.test(file)) return null;
  const executable = trustedHostPath(path.join(system, "System32", "cmd.exe"));
  return executable && { executable, args: ["/d", "/s", "/v:off", "/c", `""${file}" --version"`], batch: true };
}

function observeWindowsShim(command, options) {
  try {
    const python = resolveInstalledExecutable("python");
    const { cwd, env, timeout, maxBuffer } = options;
    const spec = { argv: [command.executable, ...command.args], cwd, env, timeoutMs: timeout,
      stdoutLimit: maxBuffer, stderrLimit: maxBuffer, input: "", batch: command.batch ?? false };
    const result = spawnSync(python, ["-I", "-B", "-c", windowsSupervisor, "--windows-shim-version"], {
      cwd, env: { SystemRoot: env.SystemRoot }, input: JSON.stringify(spec) + "\n",
      windowsHide: true, timeout: timeout + 15000, maxBuffer: 16384, encoding: "utf8",
    });
    if (result.status !== 0 || result.error) return null;
    const observed = JSON.parse(result.stdout);
    if (observed.outcome !== "exit" || observed.quiescent !== true || observed.code !== 0) return null;
    return { status: 0, stdout: Buffer.from(observed.stdout, "base64").toString("utf8") };
  } catch {
    return null;
  }
}

export function observeVersion(file, { run, searchPath = process.env.PATH ?? "", client } = {}) {
  const directories = (process.platform === "win32" ? searchPath.split(path.delimiter) :
    [...searchPath.split(path.delimiter), "/usr/bin", "/bin"]).flatMap((entry) => {
    const directory = trustedHostPath(entry);
    return directory && lstatSync(directory, { throwIfNoEntry: false })?.isDirectory() ? [directory] : [];
  });
  const safePath = [...new Set(directories)].join(path.delimiter) || "/nonexistent";
  const env = { PATH: safePath, HOME: "/nonexistent", XDG_CONFIG_HOME: "/nonexistent",
    XDG_DATA_HOME: "/nonexistent", XDG_CACHE_HOME: "/nonexistent", XDG_STATE_HOME: "/nonexistent",
    LC_ALL: "C", CI: "1", NO_COLOR: "1", DISABLE_TELEMETRY: "1", DISABLE_AUTOUPDATER: "1" };
  const windows = process.platform === "win32";
  if (windows) Object.assign(env, { SystemRoot: process.env.SystemRoot, WINDIR: process.env.SystemRoot,
    PSModulePath: path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "Modules"),
    USERPROFILE: path.join(path.parse(file).root, "Nonexistent"),
    APPDATA: path.join(path.parse(file).root, "Nonexistent"), LOCALAPPDATA: path.join(path.parse(file).root, "Nonexistent") });
  const command = versionCommand(file, windows);
  if (!command) return null;
  const ps1 = windows && path.extname(file).toLowerCase() === ".ps1";
  const options = { cwd: path.parse(file).root, env, windowsHide: windows,
    windowsVerbatimArguments: command.batch, timeout: ps1 ? 5000 : 1800, killSignal: "SIGKILL",
    maxBuffer: 4096, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] };
  const result = !run && windows && windowsEntries.slice(1).includes(path.extname(file).toLowerCase()) ?
    observeWindowsShim(command, options) : (run ?? spawnSync)(command.executable, command.args, options);
  if (result?.status !== 0 || result.error) return null;
  return reportedVersion(result.stdout, client);
}

export function detectAgents(options = {}) {
  const { searchPath = process.env.PATH ?? "" } = options;
  const windows = process.platform === "win32";
  const observed = (match, client) => ({ ...match,
    version: match.trusted ? observeVersion(match.file, { ...options, client, searchPath }) : null });
  const observe = (command, client) => {
    const native = findExecutable(command, searchPath, windows ? [".exe"] : [""]);
    if (native) return observed(native, client);
    if (!windows) return null;
    let untrusted = null;
    for (const match of executableCandidates(command, searchPath, windowsEntries.slice(1))) {
      if (!match.trusted) {
        untrusted ??= { ...match, version: null };
        continue;
      }
      const result = observed(match, client);
      if (result.version !== null) return result;
    }
    return untrusted;
  };
  return Object.entries(programs).map(([client, program]) => {
    let { command } = program;
    let match = observe(command, client);
    if ((!match || match.shim && match.version === null) && program.fallbackCommand) {
      const fallback = observe(program.fallbackCommand, client);
      if (fallback) {
        command = program.fallbackCommand;
        match = fallback;
      }
    }
    const version = match?.version ?? null;
    const executable = match && (!match.shim || version !== null) ? match.file : null;
    const capability = executable ? "unknown" : "unavailable";
    return { client, command, status: executable ? "present" : "unavailable", executable,
      version,
      ...(match && !match.trusted ? { versionProbe: "untrusted-path" } : {}),
      authReadiness: capability, containment: capability, models: capability, reasoningEfforts: capability };
  });
}
