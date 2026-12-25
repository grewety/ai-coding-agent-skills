"""Persist the original bounded supervisor's identities and settlement outside the worker."""
import hashlib
import base64
import importlib.util
import json
import os
import signal
import stat
import sys
import threading
import time
import uuid

helper = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bounded-worker.py")
module_spec = importlib.util.spec_from_file_location("bounded_worker", helper)
bounded = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(bounded)


def identity(pid):
    if type(pid) is not int or pid <= 0:
        raise ValueError("invalid process ID")
    proc_root = "/proc"
    stat_path = os.path.join(proc_root, str(pid), "stat")
    canonical = os.path.realpath(stat_path)
    if os.path.commonpath((proc_root, canonical)) != proc_root or canonical != stat_path:
        raise ValueError("noncanonical process stat path")
    with open("/proc/sys/kernel/random/boot_id", encoding="ascii") as fd:
        boot = fd.read().strip()
    with os.fdopen(os.open(canonical, os.O_RDONLY | os.O_NOFOLLOW), encoding="ascii") as fd:
        # The process name may contain spaces and other delimiter-looking characters.
        tail = fd.read().rsplit(")", 1)[1].split()
    return {"pid": pid, "start": tail[19], "session": tail[3], "boot": boot,
            "namespace": str(os.stat("/proc/self/ns/pid").st_ino)}


def validate_directory_path(directory, message):
    # Hosts choose recordsRoot and tests use temporary directories. The caller's digest binds the intent.
    if (not isinstance(directory, str) or not os.path.isabs(directory)
            or os.path.normpath(directory) != directory
            or any(ord(character) < 32 or ord(character) == 127 for character in directory)):
        raise ValueError(message)
    # macOS system python3 can be 3.9, which lacks realpath(..., strict=True).
    os.lstat(directory)
    if os.path.realpath(directory) != directory:
        raise ValueError(message)


class Attempt:
    def __init__(self, directory, digest, core=False):
        validate_directory_path(directory, "noncanonical supervisor state directory")
        self.directory = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        state = os.fstat(self.directory)
        if state.st_uid != os.getuid() or stat.S_IMODE(state.st_mode) != 0o700:
            raise OSError("unsafe supervisor state directory")
        intent = "core-spawn.json" if core else "spawn.json"
        flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
        with os.fdopen(os.open(intent, flags, dir_fd=self.directory), "rb") as source:
            info = os.fstat(source.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > 1024 * 1024:
                raise ValueError("unsafe spawn intent")
            raw = source.read(1024 * 1024 + 1)
            if len(raw) != info.st_size:
                raise ValueError("spawn intent changed during read")
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError("spawn intent changed")
        self.spec = json.loads(raw)
        self.binding = self.spec.pop("binding")
        self.cancelled = False
        if core:
            self.receive_core_request()
            for signum in (signal.SIGHUP, signal.SIGTERM, signal.SIGINT):
                signal.signal(signum, self.cancel)
        self.limit = self.spec.pop("maxTurns")
        self.protocol = self.spec.pop("protocol", "codex")
        if self.protocol not in ("codex", "agy"):
            raise ValueError("unknown implementer stream protocol")
        deadline_ms = self.spec.pop("deadlineMs", None)
        if deadline_ms is not None:
            remaining = (deadline_ms - time.time_ns() // 1_000_000) / 1000
            self.spec["monotonicDeadline"] = time.monotonic() + remaining
        self.identity = identity(os.getpid())
        self.session = None
        self.turns = 0
        self.waiting = None
        self.unparsed = b""
        self.started = time.monotonic()
        self.save("supervisor.json", {"process": self.identity})

    def receive_core_request(self):
        socket = self.spec.pop("socket")
        socket_id = self.spec.pop("socketId")
        directory_id = self.spec.pop("directoryId")
        deadline = self.spec["deadlineMs"]
        if sys.platform != "linux" or os.environ.get("HC_TERMINAL_SOCKET") != socket:
            raise ValueError("unverified POSIX Core attachment")
        if any(key.startswith(("HC_", "HERDR_", "TMUX", "STY")) for key in self.spec["env"]):
            raise ValueError("nested multiplexer environment")

        def sealed(name):
            fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=self.directory)
            with os.fdopen(fd, "rb") as source:
                info = os.fstat(fd)
                if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                        or stat.S_IMODE(info.st_mode) != 0o400 or info.st_size > 256 * 1024):
                    raise ValueError("unsealed Core control")
                if info.st_nlink != 1:
                    raise FileNotFoundError("publication in progress")
                return json.load(source)

        while time.time_ns() // 1_000_000 < deadline:
            try:
                request = sealed("core-request.json")
                terminal = sealed("core-terminal.json")
                break
            except FileNotFoundError:
                time.sleep(0.05)
        else:
            raise TimeoutError("Core request unavailable")
        cwd = os.stat(".")
        endpoint = os.lstat(socket)
        if (os.getcwd() != self.spec["cwd"] or f"{cwd.st_dev}:{cwd.st_ino}" != directory_id
                or not stat.S_ISSOCK(endpoint.st_mode) or endpoint.st_uid != os.getuid()
                or os.path.realpath(socket) != socket or f"{endpoint.st_dev}:{endpoint.st_ino}" != socket_id
                or terminal["pid"] != os.getpid() or terminal["address"] != os.environ.get("HC_TERMINAL_ID")
                or terminal["owner"] != self.binding["nonce"] or request["binding"] != self.binding
                or request["prohibitMultiplexers"] is not True
                or hashlib.sha256(base64.b64decode(request["input"], validate=True)).hexdigest()
                != self.binding["requestSha256"]):
            raise ValueError("POSIX Core terminal or request changed")
        self.spec["input"] = request["input"]

    def save(self, name, record):
        record = {"binding": self.binding, **record}
        tmp = ".new-" + str(uuid.uuid4())
        with os.fdopen(os.open(tmp, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW,
                               0o600, dir_fd=self.directory), "wb") as handle:
            handle.write((json.dumps(record, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
            os.fchmod(handle.fileno(), 0o400)
            handle.flush()
            os.fsync(handle.fileno())
        os.link(tmp, name, src_dir_fd=self.directory, dst_dir_fd=self.directory, follow_symlinks=False)
        os.unlink(tmp, dir_fd=self.directory)
        os.fsync(self.directory)

    def start(self, pid):
        self.save("worker.json", {"process": identity(pid), "supervisor": self.identity})

    def delivered(self):
        self.save("delivered.json", {"supervisor": self.identity})

    def cancel(self, signum, frame):
        self.cancelled = True

    def observe(self, chunk=None):
        if self.cancelled:
            return "cancelled"
        if chunk is None:
            try:
                descriptor = os.open("cancel.json", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=self.directory)
            except FileNotFoundError:
                return None
            with os.fdopen(descriptor, "rb") as source:
                state = os.fstat(source.fileno())
                if not stat.S_ISREG(state.st_mode) or stat.S_IMODE(state.st_mode) != 0o400 or state.st_size > 4096:
                    return "control-failed"
                cancel = json.load(source)
            return "cancelled" if cancel == {"binding": self.binding, "process": self.identity} else "control-failed"
        complete = (self.unparsed + chunk).split(b"\n")
        self.unparsed = complete.pop()
        for line in complete:
            try:
                event = json.loads(line)
            except (ValueError, UnicodeError, RecursionError):
                continue
            if not isinstance(event, dict):
                continue
            agy = self.protocol == "agy"
            starts = event.get("event") == "init" if agy else event.get("type") == "thread.started"
            if starts and not self.session:
                session = event.get("conversation_id" if agy else "thread_id")
                if isinstance(session, str):
                    try:
                        if str(uuid.UUID(session)) == session:
                            self.session = session
                            self.save("session.json", {"session": session, "supervisor": self.identity})
                    except ValueError:
                        pass
            if agy:
                if event.get("event") == "result":
                    self.turns += 1
                    if self.turns > 1:
                        return "supervisor-turn-limit"
                continue
            if event.get("type") == "turn.started":
                self.turns += 1
                if self.turns > self.limit:
                    return "supervisor-turn-limit"
            if self.session and event.get("thread_id") == self.session:
                request = event.get("request_id")
                if (event.get("type") == "approval.requested" and event.get("kind") in ("approval", "credential")
                        and isinstance(request, str) and 0 < len(request) <= 256 and self.waiting is None):
                    self.waiting = request
                    self.save("wait.json", {"session": self.session, "kind": event["kind"], "request": request,
                                            "supervisor": self.identity})
                elif (event.get("type") == "approval.resolved" and self.waiting is not None and self.waiting == request
                        and event.get("decision") == "approved" and event.get("by") == "operator"):
                    self.save("resumed.json", {"session": self.session, "request": request, "supervisor": self.identity})
        return None

    def run(self):
        result = bounded.run(self.spec, self.start, self.delivered, self.observe)
        self.save("settlement.json", {"process": self.identity, "result": result,
                                      "elapsedMs": round((time.monotonic() - self.started) * 1000)})


class DirectoryChanged(ValueError):
    pass


def is_reparse_point(info):
    return bool(getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def core_directory(directory):
    info = os.lstat(directory)
    if not stat.S_ISDIR(info.st_mode) or is_reparse_point(info):
        raise DirectoryChanged("unsafe Windows supervisor directory")
    return info


def core_record(filename, limit, check_directory=None):
    if check_directory is not None:
        check_directory()
    observed = os.lstat(filename)
    if (not stat.S_ISREG(observed.st_mode) or observed.st_nlink != 1
            or is_reparse_point(observed)
            or observed.st_mode & 0o222 or observed.st_size > limit):
        raise ValueError("unsealed Core control record")
    with open(filename, "rb") as source:
        opened = os.fstat(source.fileno())
        if not os.path.samestat(observed, opened):
            raise ValueError("Core control record identity changed")
        raw = source.read(limit + 1)
        if len(raw) != opened.st_size or opened.st_mtime_ns != os.fstat(source.fileno()).st_mtime_ns:
            raise ValueError("Core control record changed during read")
        return raw


def core_attempt(directory, digest):
    if sys.platform != "win32":
        raise ValueError("unverified Windows supervisor directory")
    validate_directory_path(directory, "unverified Windows supervisor directory")
    initial_dir = core_directory(directory)

    def check_directory():
        if not os.path.samestat(initial_dir, core_directory(directory)):
            raise DirectoryChanged("Windows supervisor directory changed")

    armed_at = time.monotonic()
    raw = core_record(os.path.join(directory, "core-spawn.json"), 1024 * 1024, check_directory)
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError("Core spawn intent changed")
    spec = json.loads(raw)
    binding = spec.pop("binding")
    deadline = spec.pop("deadlineMs")
    request_path = os.path.join(directory, "core-request.json")
    while True:
        remaining = min(deadline - time.time_ns() // 1_000_000, spec["timeoutMs"])
        if remaining <= 0:
            raise TimeoutError("Core prompt was never delivered")
        try:
            request = json.loads(core_record(request_path, 256 * 1024, check_directory))
            break
        except FileNotFoundError:
            time.sleep(0.05)
    request_hash = hashlib.sha256(base64.b64decode(request["input"], validate=True)).hexdigest()
    if (request["binding"] != binding or request["prohibitMultiplexers"] is not True
            or request_hash != binding["requestSha256"]):
        raise ValueError("Core prompt identity changed")
    spec["input"] = request["input"]
    spec["timeoutMs"] = remaining
    win_helper = os.path.join(os.path.dirname(helper), "review-direct-supervisor.py")
    runtime = importlib.util.spec_from_file_location("windows_supervisor", win_helper)
    native = importlib.util.module_from_spec(runtime)
    runtime.loader.exec_module(native)
    canceled = threading.Event()
    done = threading.Event()
    cancel_path = os.path.join(directory, "core-cancel.json")

    def observe_cancel():
        warned = False
        while not done.wait(0.1):
            try:
                cancel = json.loads(core_record(cancel_path, 4096, check_directory))
                if cancel == {"binding": binding}:
                    canceled.set()
                    return
                if not warned:
                    print("Core cancellation binding differs", file=sys.stderr)
                    warned = True
            except FileNotFoundError:
                continue
            except DirectoryChanged:
                print("Core supervisor directory changed", file=sys.stderr)
                canceled.set()
                return
            except (ValueError, OSError):
                if not warned:
                    print("Core cancellation record is invalid or busy", file=sys.stderr)
                    warned = True

    observer = threading.Thread(target=observe_cancel, daemon=True)
    observer.start()
    pids = []
    try:
        result = native.windows_run(spec, canceled, on_start=pids.append)
    finally:
        done.set()
        observer.join()
    if not result["quiescent"] or len(pids) != 1:
        raise RuntimeError("Core process tree has no verified settlement")
    if result["outcome"] == "canceled":
        result["outcome"] = "cancelled"
    record = {"binding": binding, "requestSha256": request_hash, "result": result,
              "elapsedMs": round((time.monotonic() - armed_at) * 1000), "workerPid": pids[0]}
    temporary = os.path.join(directory, ".core-settlement-" + str(uuid.uuid4()))
    check_directory()
    with open(temporary, "xb") as output:
        output.write((json.dumps(record, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
        output.flush()
        os.fsync(output.fileno())
    os.chmod(temporary, 0o400)
    check_directory()
    os.rename(temporary, os.path.join(directory, "core-settlement.json"))


if __name__ == "__main__":
    try:
        if sys.argv[1:2] == ["--windows-core"]:
            core_attempt(sys.argv[2], sys.argv[3])
        elif sys.argv[1:2] == ["--posix-core"]:
            Attempt(sys.argv[2], sys.argv[3], core=True).run()
        else:
            Attempt(sys.argv[1], sys.argv[2]).run()
    except (OSError, ValueError, RuntimeError, RecursionError):
        sys.exit(1)
