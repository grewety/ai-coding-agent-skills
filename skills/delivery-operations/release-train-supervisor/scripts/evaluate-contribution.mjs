import { createHash, createPublicKey, verify } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { release } from "node:os";
import { fileURLToPath } from "node:url";
import { assertContainedPath, publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

const hash = data => createHash("sha256").update(data).digest("hex");
const canonical = value => JSON.stringify(value, Object.keys(value).sort());
const sha = /^[a-f0-9]{64}$/;
const caps = { cpu_ms: 60000, elapsed_ms: 120000, memory_bytes: 1073741824, log_bytes: 1048576 };
const providers = ["bwrap", "podman"];
const utf8 = buffer => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buffer);
class Hold extends Error {}
function check(condition, reason = "invalid-input") {
  if (!condition) throw new Hold(reason);
}

function exact(value, fields) {
  check(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key)));
  return value;
}

function signed(raw, key) {
  const record = exact(JSON.parse(raw), ["body", "signature"]);
  check(raw === JSON.stringify(record) && typeof record.body === "string" &&
    typeof record.signature === "string" && key.asymmetricKeyType === "ed25519", "signature");
  const signature = Buffer.from(record.signature, "base64");
  check(signature.toString("base64") === record.signature &&
    verify(null, Buffer.from(record.body), key, signature), "signature");
  const value = JSON.parse(record.body);
  check(record.body === canonical(value) && value.schema_version === 1 &&
    typeof value.expires_at === "string" && Date.parse(value.expires_at) > Date.now() &&
    new Date(value.expires_at).toISOString() === value.expires_at, "invalid-or-expired");
  return value;
}

export function authenticate(raw, key) {
  const g = exact(signed(raw, key), ["schema_version", "run_id", "expires_at", "question", "project",
    "repository", "snapshot_sha256", "commit_sha", "merge_base_sha", "argv", "provider", "runtime_sha256",
    "cleanup_policy_sha256", ...Object.keys(caps)]);
  for (const [field, upper] of Object.entries(caps)) {
    check(Number.isSafeInteger(g[field]) && g[field] > 0 && g[field] <= upper, "invalid-limit");
  }
  for (const field of Object.keys(g).filter(k => k !== "schema_version" && k !== "argv" && !(k in caps))) {
    check(typeof g[field] === "string" && g[field].trim() && g[field].isWellFormed() && !g[field].includes("\0"));
  }
  check(/^[a-f0-9]{32}$/.test(g.run_id) && providers.includes(g.provider) &&
    [g.snapshot_sha256, g.runtime_sha256, g.cleanup_policy_sha256].every(v => sha.test(v)) &&
    [g.commit_sha, g.merge_base_sha].every(v => /^[a-f0-9]{40}$/.test(v)));
  check(Array.isArray(g.argv) && g.argv.length > 0 && g.argv.every(arg =>
    typeof arg === "string" && arg.isWellFormed() && !arg.includes("\0")) &&
    /^\/(usr\/)?bin\/[a-zA-Z0-9._+-]+$/.test(g.argv[0]), "invalid-argv");
  return g;
}

function syncDir(dir) {
  if (process.platform !== "linux") return;
  // Only the two fixed production journals are opened by the evaluator.
  if (dir !== state + "/anchor" && dir !== state + "/history") {
    command("/usr/bin/sync", ["--", dir]);
    return;
  }
  const fd = dir === state + "/anchor"
    ? fs.openSync("/var/lib/contribution-evaluation/anchor", "r")
    : fs.openSync("/var/lib/contribution-evaluation/history", "r");
  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function create(dir, name, data) {
  publishBytes(assertContainedPath(dir, name), Buffer.from(data, "utf8"));
  syncDir(dir);
}

function binding(site) {
  return { host: site.host, provider: site.provider,
    key_sha256: hash(site.publicKey.export({ type: "spki", format: "der" })) };
}

export function initialize(site, raw) {
  check(site.establishment === "pending", "already-established");
  const request = signed(raw, site.publicKey);
  const expected = { schema_version: 1, action: "initialize", expires_at: request.expires_at, ...binding(site) };
  check(canonical(request) === canonical(expected), "initialization-binding");
  check([site.anchor, site.history].every(dir => !fs.readdirSync(dir).length), "already-established");
  create(site.anchor, "initialized", raw);
  create(site.history, "initialized", hash(raw));
}

const read = (dir, name) => utf8(readBytes(path.join(dir, name), 2 ** 21));

function verifyHistory(site, id, locked = false) {
  const { anchor, history } = site;
  const initial = read(anchor, "initialized");
  check(site.establishment === hash(initial) && read(history, "initialized") === site.establishment,
    "ledger-missing");
  const { body, signature } = JSON.parse(initial);
  const expected = { schema_version: 1, action: "initialize", expires_at: JSON.parse(body).expires_at, ...binding(site) };
  check(body === canonical(expected) && verify(null, Buffer.from(body), site.publicKey,
    Buffer.from(signature, "base64")), "ledger-binding");
  const entries = fs.readdirSync(anchor).filter(name => name !== "initialized" && !(locked && name === "lock"));
  const records = entries.filter(name => !name.endsWith(".proof"));
  check(entries.length === records.length * 2 && fs.readdirSync(history).length === records.length + 1,
    "ledger-inconsistent");
  for (const name of records) {
    check(/^[0-9a-f]{32}$/.test(name) && name !== id, "used-or-locked");
    const result = read(history, name);
    const record = JSON.parse(result);
    check(hash(result) === read(anchor, name + ".proof") &&
      record.run_id === name && record.grant === read(anchor, name) &&
      record.disposed === true, "unsettled-run");
  }
}

function inspect(site, grant, controls) {
  const observed = controls.inspect(grant);
  check(site.provider === grant.provider && Date.parse(grant.expires_at) > Date.now(), "grant-drift");
  for (const field of ["project", "repository", "snapshot_sha256", "commit_sha", "merge_base_sha",
    "provider", "runtime_sha256", "cleanup_policy_sha256"]) {
    check(observed[field] === grant[field], "binding-drift");
  }
}

export async function evaluate(site, mode, raw, controls, signal) {
  const g = authenticate(raw, site.publicKey);
  check(mode === "preflight" || mode === "run");
  const lock = path.join(site.anchor, "lock");
  if (mode === "preflight") {
    verifyHistory(site, g.run_id);
    inspect(site, g, controls);
    return { status: "ready" };
  }
  fs.mkdirSync(lock, { mode: 0o700 });
  try {
    // The exclusive directory remains on process death. Never break stale locks automatically.
    verifyHistory(site, g.run_id, true);
    inspect(site, g, controls);
    check(!signal?.aborted, "cancelled");
    const grant = hash(raw);
    create(site.anchor, g.run_id, grant);
    const result = { run_id: g.run_id, grant, commit_sha: g.commit_sha, merge_base_sha: g.merge_base_sha,
      snapshot_sha256: g.snapshot_sha256, runtime_sha256: g.runtime_sha256,
      cleanup_policy_sha256: g.cleanup_policy_sha256,
      provider: g.provider, operation: hash(JSON.stringify(g.argv)), status: "startup-failed",
      cpu_ms: 0, memory_bytes: 0, log_bytes: 0, elapsed_ms: 0, disposed: false };
    const logs = [];
    let reason;
    const controller = new AbortController();
    function stop(why) {
      reason ??= why;
      controller.abort();
    }
    const cancel = () => stop("cancelled");
    const monitor = {
      stop,
      signal: controller.signal,
      output(chunk) {
        const take = Math.min(chunk.length, g.log_bytes - result.log_bytes);
        if (take) logs.push(Buffer.from(chunk.subarray(0, take)));
        result.log_bytes += take;
        if (chunk.length > take) stop("log-limit");
      },
      usage(cpu, memory, oom) {
        result.cpu_ms = Math.max(result.cpu_ms, cpu);
        result.memory_bytes = Math.max(result.memory_bytes, memory);
        if (cpu >= g.cpu_ms) stop("cpu-limit");
        if (memory >= g.memory_bytes || oom) stop("memory-limit");
      },
    };
    signal?.addEventListener("abort", cancel, { once: true });
    let started, timer;
    try {
      await controls.prepare(g, monitor);
      inspect(site, g, controls);
      check(!controller.signal.aborted, "cancelled");
      started = performance.now();
      timer = setTimeout(() => stop("elapsed-limit"), g.elapsed_ms);
      result.exit = await controls.launch(g, monitor);
      result.status = result.exit === 0 ? "completed" : "failed";
    } catch (error) {
      if (error instanceof Hold) result.status = error.message;
    } finally {
      clearTimeout(timer);
      if (started !== undefined) {
        result.elapsed_ms = Math.ceil(performance.now() - started);
        if (result.elapsed_ms > g.elapsed_ms) stop("elapsed-limit");
      }
      try {
        result.disposed = await controls.dispose(g, monitor) === true;
      } catch {
        result.disposed = false;
      }
      signal?.removeEventListener("abort", cancel);
    }
    result.status = result.disposed ? reason ?? result.status : "cleanup-hold";
    const evidence = { ...result, log_base64: Buffer.concat(logs).toString("base64") };
    const pending = "." + g.run_id;
    create(site.history, pending, JSON.stringify(evidence));
    fs.renameSync(path.join(site.history, pending), path.join(site.history, g.run_id));
    syncDir(site.history);
    create(site.anchor, g.run_id + ".proof", hash(JSON.stringify(evidence)));
    return result;
  } finally {
    fs.rmdirSync(lock);
  }
}

export function requireLinux(platform) {
  check(platform === "linux", "unsupported-host");
}

const policy = "/etc/contribution-evaluation";
const state = "/var/lib/contribution-evaluation";
const runtime = policy + "/runtime";
const mirror = policy + "/objects.git";
const python = "/usr/bin/python3";
const engine = "/usr/bin/podman";
const sandbox = "/usr/bin/bwrap";
const groupRoot = "/sys/fs/cgroup/contribution-evaluation";
const clean = { PATH: "/usr/bin:/bin", LANG: "C" };
const engineEnv = () => ({ ...clean, HOME: state + "/engine", XDG_RUNTIME_DIR: "/run/user/" + process.getuid() });
const command = (file, args, env = clean) => execFileSync(file, args, {
  env, cwd: "/", timeout: 5000, maxBuffer: 16777216, stdio: ["ignore", "pipe", "ignore"],
});

function mountRows(raw) {
  const rows = raw.split(/\r?\n/).filter(Boolean).map(line => {
    const [pre, post] = line.split(" - ");
    const fields = pre.split(" ");
    check(fields.length >= 6 && fields[4] && /^\d+:\d+$/.test(fields[2]) && post, "invalid-mountinfo");
    const point = fields[4].replace(/\\([0-7]{3})/g, (_, oct) => String.fromCharCode(Number.parseInt(oct, 8)));
    return { point, device: fields[2], kind: post.split(" ")[0] };
  });
  check(rows.length, "empty-mountinfo");
  return rows;
}

export function parseMountPoints(raw) {
  return mountRows(raw).map(row => row.point);
}

const mountInfo = () => fs.readFileSync("/proc/self/mountinfo", "utf8");

// Only direct module tests supply collaborators. The CLI always uses this closed host binding.
const native = Object.freeze({
  policy, state, runtime, mirror, groupRoot, engine, sandbox, engineEnv, command, spawn,
  evaluator: fileURLToPath(import.meta.url),
  recordIO: fileURLToPath(new URL("./record-io.mjs", import.meta.url)),
  platform: process.platform, uid: () => process.getuid(), euid: () => process.geteuid(),
  machine: () => fs.readFileSync("/etc/machine-id", "utf8").trim(),
  controllers: () => fs.readFileSync("/sys/fs/cgroup/contribution-evaluation/cgroup.subtree_control", "utf8"),
  mountInfo, mounts: () => parseMountPoints(mountInfo()),
  namespace: ns => fs.readlinkSync("/proc/self/ns/" + ns),
  entries: fs.readdirSync, stat: fs.lstatSync, verifyPrivateDirectory, resourceGroup,
});

// Only this trusted, isolated bootstrap runs before the parent releases the signed argv.
// The runtime is pinned and contains no startup customizations or contribution files.
export const mountPolicy = String.raw`
def verify_mounts(lines):
  mounts = []
  for line in lines:
    if not line.strip():
      continue
    pre, post = line.split(" - ", 1)
    m = pre.split()
    mounts.append((m[2], m[3], m[4], m[5].split(","), post.split()[0]))
  ro_root = any(point == "/" and "ro" in opts for _, _, point, opts, _ in mounts)
  require(ro_root)
  host_tmpfs = set(sys.argv[3].split(","))
  work = False
  shm = False
  for dev, root, point, opts, kind in mounts:
    writable = "rw" in opts
    if writable and kind == "tmpfs":
      require(dev not in host_tmpfs)
    if point == "/work":
      require(not work and writable and root == "/" and kind == "tmpfs")
      work = True
    elif point == "/dev/shm":
      require(not shm and root == "/" and kind == "tmpfs")
      size = os.statvfs(point)
      require(size.f_blocks * size.f_frsize <= int(sys.argv[1]))
      shm = True
    elif writable and point == "/":
      require(ro_root and root == "/newroot" and kind == "tmpfs")
    elif writable:
      pseudo = root == "/" and point in ("/proc", "/dev", "/dev/pts", "/dev/mqueue") and kind in (
        "proc", "tmpfs", "devtmpfs", "devpts", "mqueue")
      device = point in ("/dev/null", "/dev/zero", "/dev/full", "/dev/random", "/dev/urandom", "/dev/tty")
      mask = point.startswith(("/proc/", "/sys/")) and kind == "devtmpfs" and root in ("/null", "/dev/null")
      require(pseudo or (device and stat.S_ISCHR(os.stat(point).st_mode)) or mask)
  require(work)
`;

export const bootstrap = String.raw`
import os, sys, resource, stat
def require(value):
  if not value:
    os._exit(125)
status = dict(line.split(":", 1) for line in open("/proc/self/status") if ":" in line)
require(status["NoNewPrivs"].strip() == "1")
for field in ("CapEff", "CapPrm", "CapBnd", "CapAmb"):
  require(int(status[field], 16) == 0)
require(os.getcwd() == "/work")
for ns, host in zip(("user", "mnt", "pid", "ipc", "uts", "net"), sys.argv[2].split(","), strict=True):
  require(os.readlink("/proc/self/ns/" + ns) != host)
require(os.statvfs("/src").f_flag & os.ST_RDONLY)
require(os.statvfs("/").f_flag & os.ST_RDONLY)
require(all(line.split(":")[0].strip() == "lo" for line in open("/proc/net/dev").readlines()[2:]))
work = os.statvfs("/work")
require(work.f_blocks * work.f_frsize <= int(sys.argv[1]))
${mountPolicy}
with open("/proc/self/mountinfo") as mounts:
  verify_mounts(mounts)
for fd in os.listdir("/proc/self/fd"):
  if int(fd) > 2:
    require(not os.path.exists("/proc/self/fd/" + fd))
resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
os.write(1, b"READY\n")
require(os.read(0, 1) == b"1")
os.dup2(os.open("/dev/null", os.O_RDONLY), 0)
os.execve(sys.argv[4], sys.argv[4:], {})
`;

export function providerArgs(g, source, name, namespaces, hostMounts) {
  const size = String(Math.floor(g.memory_bytes / 4096) * 4096);
  check(Number(size) > 0, "scratch-limit");
  const devices = mountRows(hostMounts).filter(row => row.kind === "tmpfs").map(row => row.device);
  const gate = ["-I", "-S", "-c", bootstrap, size, namespaces, [...new Set(devices)].join(","), ...g.argv];
  if (g.provider === "bwrap") {
    return ["--unshare-all", "--disable-userns", "--die-with-parent", "--new-session",
      "--cap-drop", "ALL", "--clearenv", "--ro-bind", runtime, "/", "--proc", "/proc",
      "--dev", "/dev", "--ro-bind", source, "/src", "--size", size, "--tmpfs", "/work",
      "--chdir", "/work", "--", python, ...gate];
  }
  check(g.provider === "podman", "unsupported-provider");
  return ["run", "--name=" + name, "--interactive", "--pull=never", "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true", "--network=none", "--read-only", "--read-only-tmpfs=false",
    "--image-volume=ignore", "--entrypoint=" + python, "--volume=" + source + ":/src:ro",
    "--tmpfs=/work:rw,nosuid,nodev,size=" + size, "--workdir=/work", "--cgroups=disabled",
    "--http-proxy=false", "--no-hosts", "--no-hostname", "--dns=none", "--log-driver=none", "--unsetenv-all",
    "--pid=private", "--ipc=private", "--shm-size=65536", "--uts=private", "--user=65534:65534",
    "sha256:" + g.runtime_sha256, ...gate];
}

export function materialize(head, load, destination) {
  let count = 0, bytes = 0;
  function object(type, oid) {
    check(++count <= 4096, "source-count");
    const data = load(type, oid);
    check(data.length <= 16777216, "object-limit");
    bytes += data.length;
    check(bytes <= 67108864 && createHash("sha1").update(type + " " + data.length + "\0")
      .update(data).digest("hex") === oid, "object-integrity");
    return data;
  }
  function visit(oid, dir, depth) {
    check(depth <= 32, "tree-depth");
    const tree = object("tree", oid);
    const names = new Set();
    for (let offset = 0; offset < tree.length;) {
      const end = tree.indexOf(0, offset);
      check(end > offset && end + 21 <= tree.length, "invalid-tree");
      const entry = utf8(tree.subarray(offset, end));
      const match = /^(40000|100644|100755) ([^/\\:\x00-\x1f]+)$/.exec(entry);
      check(match, "unsafe-entry");
      const [, mode, name] = match;
      const normalized = name.normalize("NFKC").toLowerCase();
      check(!names.has(normalized) && normalized !== ".git" && !/[. ]$/.test(normalized), "unsafe-path");
      names.add(normalized);
      const child = tree.subarray(end + 1, end + 21).toString("hex");
      offset = end + 21;
      const target = dir && path.join(dir, name);
      if (mode === "40000") {
        if (dir) fs.mkdirSync(target, { mode: 0o700 });
        visit(child, target, depth + 1);
        if (dir) fs.chmodSync(target, 0o555);
      } else {
        const data = object("blob", child);
        if (dir) {
          fs.writeFileSync(target, data, { flag: "wx" });
          fs.chmodSync(target, mode === "100755" ? 0o555 : 0o444);
        }
      }
    }
  }
  const commit = object("commit", head);
  const tree = /^tree ([0-9a-f]{40})\n/.exec(utf8(commit.subarray(0, 46)));
  check(tree, "commit-tree");
  visit(tree[1], destination, 0);
}

function git(tools, ...args) {
  const { mirror } = tools;
  return tools.command("/usr/bin/git", ["--no-pager", "--no-replace-objects", "--git-dir=" + mirror,
    "-c", "safe.directory=" + mirror, ...args], { ...clean, GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null", GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "", GIT_TERMINAL_PROMPT: "0" });
}

export function comparison(site, tools = native) {
  const { policy } = tools;
  const observation = signed(read(policy, "comparison.json"), site.publicKey);
  exact(observation, ["schema_version", "expires_at", "observed_at", "project", "repository",
    "snapshot_sha256", "commit_sha", "merge_base_sha", "base_sha"]);
  const age = Date.now() - Date.parse(observation.observed_at);
  check(age >= 0 && age <= 60000 && Date.parse(observation.expires_at) - Date.now() <= 60000, "stale-source");
  const head = utf8(git(tools, "rev-parse", "--verify", "refs/evaluation/head^{commit}")).trim();
  const base = utf8(git(tools, "rev-parse", "--verify", "refs/evaluation/base^{commit}")).trim();
  check(/^[0-9a-f]{40}$/.test(head) && /^[0-9a-f]{40}$/.test(base) &&
    observation.commit_sha === head && observation.base_sha === base &&
    utf8(git(tools, "merge-base", "--all", base, head)).trim() === observation.merge_base_sha &&
    hash(readBytes(path.join(policy, "snapshot.json"), 16777216)) === observation.snapshot_sha256, "comparison-drift");
  return observation;
}

export function sourceObject(type, oid, tools = native) {
  try {
    return git(tools, "cat-file", type, oid);
  } catch (error) {
    if (error.code === "ENOBUFS" || error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" ||
      /maxBuffer/i.test(error.message)) throw new Hold("object-limit");
    throw error;
  }
}

function trusted(target, tools) {
  check(fs.realpathSync.native(target) === target, "redirected-trust");
  for (let cursor = target; ; cursor = path.dirname(cursor)) {
    const stat = tools.stat(cursor);
    check(stat.uid === 0 && !(stat.mode & 0o022) && (stat.isDirectory() ||
      (cursor === target && stat.isFile() && stat.nlink === 1)), "trust-custody");
    if (cursor === path.dirname(cursor)) break;
  }
}

export function openSite(tools = native) {
  const { policy, state } = tools;
  requireLinux(tools.platform);
  check(tools.uid() > 0 && tools.uid() === tools.euid(), "privileged-host");
  for (const target of [state, policy, ...["operator.pem", "provider", "establishment"].map(f => path.join(policy, f))]) {
    trusted(target, tools);
  }
  const provider = read(policy, "provider").trim();
  const machine = tools.machine();
  check(/^[0-9a-f]{32}$/.test(machine), "host-identity");
  check(providers.includes(provider), "provider");
  const site = {
    host: hash(machine + ":" + tools.uid()),
    establishment: read(policy, "establishment").trim(),
    provider, publicKey: createPublicKey(read(policy, "operator.pem")),
    anchor: path.join(state, "anchor"), history: path.join(state, "history"),
  };
  for (const dir of [site.anchor, site.history, path.join(state, "scratch")]) tools.verifyPrivateDirectory(dir);
  return site;
}

export function treeDigest(directory, tools = native) {
  const digest = createHash("sha256");
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = assertContainedPath(dir, name);
      const stat = tools.stat(file);
      check((stat.isFile() || stat.isDirectory()) && !(stat.mode & 0o6022), "unsafe-tree");
      if (directory === tools.runtime) check(stat.uid === 0, "runtime-owner");
      digest.update(JSON.stringify([path.relative(directory, file), stat.mode,
        stat.isFile() ? hash(readBytes(file, 67108864)) : null]));
      if (stat.isDirectory()) walk(file);
    }
  }
  walk(directory);
  return digest.digest("hex");
}

function podman(tools, ...args) {
  return utf8(tools.command(tools.engine, args, tools.engineEnv())).trim();
}

export function qualified(site, tools = native) {
  const { policy, state, runtime, mirror, groupRoot, evaluator, recordIO } = tools;
  check(read(policy, "establishment").trim() === site.establishment &&
    read(policy, "provider").trim() === site.provider &&
    hash(createPublicKey(read(policy, "operator.pem")).export({ type: "spki", format: "der" })) ===
      binding(site).key_sha256, "trust-drift");
  const file = site.provider === "bwrap" ? tools.sandbox : tools.engine;
  const cleanup = path.join(policy, "cleanup");
  for (const target of [file, evaluator, recordIO, mirror, cleanup, path.join(policy, "qualification.json")]) {
    trusted(target, tools);
  }
  check(!(fs.statSync(file).mode & 0o6000), "privileged-binary");
  const q = signed(read(policy, "qualification.json"), site.publicKey);
  exact(q, ["schema_version", "expires_at", "host", "provider", "kernel", "runtime_sha256",
    "binary_sha256", "cleanup_policy_sha256", "probe_sha256", "evaluator_sha256", "record_io_sha256"]);
  check(q.host === site.host && q.provider === site.provider && q.kernel === release() &&
    q.binary_sha256 === hash(readBytes(file, 67108864)) &&
    q.evaluator_sha256 === hash(readBytes(evaluator, 46000)) &&
    q.record_io_sha256 === hash(readBytes(recordIO, 46000)) &&
    q.cleanup_policy_sha256 === hash(readBytes(cleanup, 65536)) &&
    sha.test(q.probe_sha256) && sha.test(q.runtime_sha256), "qualification-drift");
  const probe = readBytes(path.join(policy, "probe.json"), 65536);
  check(hash(probe) === q.probe_sha256, "probe-binding");
  const evidence = JSON.parse(utf8(probe));
  for (const field of ["namespaces", "mounts", "credentials", "network", "limits", "interruption", "disposal"]) {
    check(evidence[field] === true, "probe-incomplete");
  }
  check(fs.realpathSync.native(groupRoot) === groupRoot, "delegation-path");
  const delegated = tools.controllers();
  check(["cpu", "memory", "pids"].every(c => delegated.trim().split(" ").includes(c)), "missing-delegation");
  fs.accessSync(groupRoot, fs.constants.W_OK);
  if (site.provider === "bwrap") {
    trusted(runtime, tools);
    check(treeDigest(runtime, tools) === q.runtime_sha256, "runtime-drift");
  } else {
    tools.verifyPrivateDirectory(path.join(state, "engine"));
    check(podman(tools, "info", "--format", "{{.Host.Security.Rootless}}") === "true", "rootless-required");
    const id = podman(tools, "image", "inspect", "--format", "{{.Id}}", "sha256:" + q.runtime_sha256);
    check(id.replace(/^sha256:/, "") === q.runtime_sha256, "image-drift");
  }
  return q;
}

export function escapedExcerpt(evidence) {
  const bytes = Buffer.from(evidence.log_base64, "base64").subarray(0, 256);
  return Array.from(bytes, byte => "\\x" + byte.toString(16).padStart(2, "0")).join("");
}

export function resourceGroup(root, g) {
  const settings = { "cpu.max": "10000 10000", "memory.max": String(g.memory_bytes),
    "memory.swap.max": "0", "memory.oom.group": "1", "pids.max": "64" };
  // Pin kernel controls before launch. The synchronous sampler must never reopen a path.
  const readers = new Map();
  const writers = new Map();
  const streams = [];
  async function pin(file, writable) {
    const target = assertContainedPath(root, file);
    const info = fs.lstatSync(target);
    check(info.isFile() && info.nlink === 1 && fs.realpathSync.native(target) === target, "control-file");
    const flags = (writable ? fs.constants.O_WRONLY | fs.constants.O_TRUNC : fs.constants.O_RDONLY) |
      fs.constants.O_NOFOLLOW;
    const stream = writable ? fs.createWriteStream(target, { flags }) : fs.createReadStream(target, { flags });
    streams.push(stream);
    const [fd] = await once(stream, "open");
    const opened = fs.fstatSync(fd);
    check(opened.dev === info.dev && opened.ino === info.ino && opened.nlink === 1, "control-drift");
    (writable ? writers : readers).set(file, fd);
  }
  async function closeControls() {
    readers.clear();
    writers.clear();
    await Promise.all(streams.splice(0).map(async stream => {
      if (stream.closed) return;
      const closed = once(stream, "close");
      stream.destroy();
      await closed;
    }));
  }
  function write(file, value) {
    check(writers.has(file), "control-file");
    check(fs.writeSync(writers.get(file), value, 0, "utf8") === Buffer.byteLength(value), "control-write");
  }
  const buffer = Buffer.alloc(65536);
  function get(file) {
    check(readers.has(file), "control-file");
    const count = fs.readSync(readers.get(file), buffer, 0, buffer.length, 0);
    check(count < buffer.length, "control-size");
    return utf8(buffer.subarray(0, count)).trim();
  }
  const counter = (file, field) => {
    const row = get(file).split("\n").find(line => line.startsWith(field + " "));
    const value = Number(row?.split(" ")[1]);
    check(Number.isSafeInteger(value) && value >= 0, "resource-accounting");
    return value;
  };
  function verifyLimits() {
    for (const [file, limit] of Object.entries(settings)) check(get(file) === limit, "resource-drift");
    check(writers.has("cgroup.kill"), "kill-unavailable");
  }
  return {
    async setup() {
      try {
        for (const file of [...Object.keys(settings), "cgroup.kill"]) await pin(file, true);
        for (const file of [...Object.keys(settings), "cgroup.procs", "cpu.stat", "memory.peak",
          "memory.events", "cgroup.events"]) await pin(file, false);
        for (const [file, limit] of Object.entries(settings)) write(file, limit);
        verifyLimits();
      } catch (error) {
        await closeControls();
        throw error;
      }
    },
    attest() {
      verifyLimits();
      const pids = get("cgroup.procs").split("\n").filter(pid => /^[1-9][0-9]*$/.test(pid));
      const gates = pids.filter(pid => {
        try {
          const argv = fs.readFileSync("/proc/" + pid + "/cmdline", "utf8").split("\0");
          return argv[0] === python && argv[4] === bootstrap;
        } catch {
          return false;
        }
      });
      check(gates.length === 1, "group-proof");
    },
    sample(monitor) {
      const peak = Number(get("memory.peak"));
      check(Number.isSafeInteger(peak) && peak >= 0, "memory-accounting");
      monitor.usage(counter("cpu.stat", "usage_usec") / 1000, peak,
        counter("memory.events", "oom") > 0);
    },
    kill() {
      write("cgroup.kill", "1");
    },
    async settle(monitor) {
      try {
        this.kill();
        for (let i = 0; i < 100 && counter("cgroup.events", "populated"); i++) {
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        check(counter("cgroup.events", "populated") === 0, "group-busy");
        this.sample(monitor);
      } finally {
        await closeControls();
      }
      fs.rmdirSync(root);
    },
  };
}

// Out-of-group deadline enforcement survives loss or suspension of the Node controller.
const watchdog = String.raw`
import os, select, sys, time
root, cpu, elapsed = sys.argv[1:]
deadline = time.monotonic() + int(elapsed) / 1000
def stop(code):
  with open(root + "/cgroup.kill", "w") as kill:
    kill.write("1")
  sys.exit(code)
os.write(1, b"1")
while True:
  if select.select([0], [], [], 0.005)[0]:
    if os.read(0, 1) == b"D":
      sys.exit(0)
    stop(1)
  if time.monotonic() >= deadline:
    stop(2)
  with open(root + "/cpu.stat") as stats:
    if int(dict(line.split() for line in stats)["usage_usec"]) >= int(cpu) * 1000:
      stop(3)
`;

export async function guardedLaunch(g, source, name, group, monitor, releaseGate, tools = native) {
  const guard = tools.spawn(python, ["-I", "-S", "-c", watchdog, tools.groupRoot + "/" + name,
    String(g.cpu_ms), String(g.elapsed_ms)], { cwd: "/", env: clean, stdio: ["pipe", "pipe", "ignore"] });
  let finished = false;
  guard.stdin.on("error", () => {});
  const stopped = new Promise(resolve => {
    guard.once("error", () => resolve(1));
    guard.once("close", resolve);
  });
  const lost = stopped.then(code => {
    if (!finished) monitor.stop(code === 2 ? "elapsed-limit" : code === 3 ? "cpu-limit" : "watchdog-failure");
    return false;
  });
  try {
    const armed = await Promise.race([lost, new Promise(resolve => {
      guard.stdout.once("data", data => resolve(data.toString() === "1"));
    })]);
    check(armed && !monitor.signal.aborted, "watchdog-unavailable");
    return await containedProcess(g, source, name, group, monitor, releaseGate, tools);
  } finally {
    finished = true;
    guard.stdin.end("D");
    const code = await stopped;
    if (code !== 0) monitor.stop(code === 2 ? "elapsed-limit" : code === 3 ? "cpu-limit" : "watchdog-failure");
  }
}

export function containedProcess(g, source, name, group, monitor, releaseGate, tools = native) {
  // The trusted shell moves itself before exec. All variable inputs are positional arguments.
  const wrapper = 'printf "%s" "$$" > "$1/cgroup.procs" || exit 125; shift; exec "$@"';
  const launcher = g.provider === "bwrap" ? ["/usr/bin/setpriv", "--no-new-privs", sandbox] : [engine];
  const namespaces = ["user", "mnt", "pid", "ipc", "uts", "net"].map(tools.namespace).join(",");
  const child = tools.spawn("/bin/sh", ["-c", wrapper, "evaluation", tools.groupRoot + "/" + name,
    ...launcher, ...providerArgs(g, source, name, namespaces, tools.mountInfo())], {
    env: g.provider === "bwrap" ? clean : tools.engineEnv(), cwd: "/", stdio: ["pipe", "pipe", "pipe"],
  });
  let ready = false, failure, exited = false;
  const marker = Buffer.from("READY\n");
  let offset = 0;
  function terminate(error) {
    failure ??= error;
    if (!exited) child.kill("SIGKILL");
    try {
      group.kill();
    } catch {
      failure = new Hold("group-kill");
    }
  }
  const abort = () => terminate(new Hold("aborted"));
  monitor.signal.addEventListener("abort", abort, { once: true });
  const sampler = setInterval(() => {
    try {
      group.sample(monitor);
    } catch {
      terminate(new Hold("resource-accounting"));
    }
  }, 10);
  return new Promise((resolve, reject) => {
    const guard = setTimeout(() => terminate(new Hold("settlement-timeout")), g.elapsed_ms + 2000);
    child.once("error", () => terminate(new Hold("provider-failure")));
    child.once("exit", () => { exited = true; });
    child.stdin.on("error", () => terminate(new Hold("release-failure")));
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("error", () => terminate(new Hold("stream-failure")));
      stream.on("data", chunk => {
        if (ready || stream === child.stderr) return monitor.output(chunk);
        try {
          check(!failure && chunk.equals(marker.subarray(offset, offset + chunk.length)), "gate-output");
          offset += chunk.length;
          if (offset === marker.length) {
            group.attest();
            releaseGate();
            group.sample(monitor);
            check(!monitor.signal.aborted && !failure, "release-blocked");
            ready = true;
            child.stdin.end("1");
          }
        } catch {
          terminate(new Hold("prelaunch-proof"));
        }
      });
    }
    child.once("close", code => {
      clearTimeout(guard);
      clearInterval(sampler);
      monitor.signal.removeEventListener("abort", abort);
      if (failure || !ready) reject(failure ?? new Hold("provider-startup"));
      else resolve(code);
    });
  });
}

export function removeSource(source, tools = native) {
  const parent = path.dirname(source);
  const mounts = tools.mounts();
  check(!mounts.some(m => m === source || m.startsWith(source + "/")), "staging-mounted");
  function drop(dir) {
    fs.chmodSync(dir, 0o700);
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      const stat = fs.lstatSync(file);
      if (stat.isDirectory()) drop(file);
      else {
        check(stat.isFile() && stat.nlink === 1, "staging-drift");
        if (process.platform === "win32") fs.chmodSync(file, 0o600);
        fs.unlinkSync(file);
      }
    }
    fs.rmdirSync(dir);
  }
  drop(source);
  check(!tools.entries(parent).includes(path.basename(source)), "staging-remains");
}

function containerExists(name, tools) {
  try {
    podman(tools, "container", "exists", name);
    return true;
  } catch (error) {
    if (error.status === 1 && !error.signal) return false;
    throw error;
  }
}

export function linuxControls(site, tools = native) {
  let group, source, name, sealed, container = false;
  return {
    inspect() {
      const proof = qualified(site, tools);
      const current = comparison(site, tools);
      return { ...current, provider: proof.provider, runtime_sha256: proof.runtime_sha256,
        cleanup_policy_sha256: proof.cleanup_policy_sha256 };
    },
    async prepare(g) {
      name = "evaluation-" + g.run_id;
      const dir = path.join(tools.groupRoot, name);
      fs.mkdirSync(dir);
      group = tools.resourceGroup(dir, g);
      await group.setup();
      source = fs.mkdtempSync(path.join(tools.state, "scratch", name + "-"));
      materialize(g.commit_sha, (type, oid) => sourceObject(type, oid, tools), source);
      fs.chmodSync(source, 0o555);
      sealed = treeDigest(source, tools);
      if (g.provider === "podman") check(!containerExists(name, tools), "name-collision");
    },
    launch(g, monitor) {
      container = g.provider === "podman";
      const start = performance.now();
      return guardedLaunch(g, source, name, group, monitor, () => {
        check(treeDigest(source, tools) === sealed, "staging-drift");
        inspect(site, g, this);
        check(performance.now() - start < g.elapsed_ms, "elapsed-limit");
      }, tools);
    },
    async dispose(g, monitor) {
      let ok = true;
      if (group) {
        try {
          await group.settle(monitor);
        } catch {
          ok = false;
        }
      }
      if (container) {
        try {
          if (containerExists(name, tools)) podman(tools, "rm", "--force", "--time=0", name);
          if (containerExists(name, tools)) ok = false;
        } catch {
          ok = false;
        }
      }
      if (source && ok) {
        try {
          removeSource(source, tools);
        } catch {
          ok = false;
        }
      }
      return ok;
    },
  };
}

async function main(args) {
  const [mode, input] = args;
  check(args.length === 2 && ["--init-ledger", "--preflight", "--run"].includes(mode), "usage");
  const site = openSite();
  const raw = utf8(readBytes(input, 65536));
  if (mode === "--init-ledger") {
    initialize(site, raw);
    return { status: "initialized" };
  }
  const controller = new AbortController();
  for (const event of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(event, () => controller.abort());
  return evaluate(site, mode.slice(2), raw, linuxControls(site), controller.signal);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main(process.argv.slice(2));
    console.log(JSON.stringify(result));
    if (!["initialized", "ready", "completed"].includes(result.status)) process.exitCode = 1;
  } catch (error) {
    console.log(JSON.stringify({ status: "hold", reason: error instanceof Hold ? error.message : "unverified" }));
    process.exitCode = 1;
  }
}
