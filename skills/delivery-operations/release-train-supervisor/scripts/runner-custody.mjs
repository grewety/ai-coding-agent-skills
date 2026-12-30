import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { isDeepStrictEqual as equal } from "node:util";
import { parseRecordJson, privateRecordsRoot, publishBytes, readBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";
import { syncDirectory } from "./wave-train-lifecycle.mjs";
import { refinery } from "./wave-train.mjs";

const maximum = 1024 * 1024;
const info = file => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
const sha256 = value => createHash("sha256").update(value).digest("hex");
export const count = n => Number.isSafeInteger(n) && n >= 0;
export const oid = s => typeof s === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(s) && !/^0+$/.test(s);
const digest = s => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
export const id = s => typeof s === "string" && /^[a-z0-9][a-z0-9-]{0,159}$/.test(s) &&
  !/^(?:con|prn|aux|nul|com\d|lpt\d|waves)$/.test(s);
const label = s => typeof s === "string" && /^[\x20-\x7e]{1,256}$/.test(s) && s.trim() === s;
const unique = (list, valid) => Array.isArray(list) && list.length > 0 &&
  list.every(valid) && new Set(list).size === list.length;
const object = value => value && Object.getPrototypeOf(value) === Object.prototype;
const fields = (value, names) => object(value) && equal(Object.keys(value).sort(), names.split(" ").sort());
const stamp = s => typeof s === "string" && Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString() === s.replace(/(:\d\d)Z$/, "$1.000Z");
export function requireEvidence(ok) {
  if (!ok) throw new Error("Unverified runner evidence");
}

function canonical(file) {
  return typeof file === "string" && path.isAbsolute(file) && path.resolve(file) === file &&
    !file.includes("\0") && (process.platform !== "win32" || /^[A-Za-z]:\\[^:]*$/.test(file));
}

function member(m) {
  return fields(m, "change_id worktree brief lane stage repository base initial_head max_attempts max_spend checks reviewer") &&
    id(m.change_id) && canonical(m.worktree) && canonical(m.brief) && ["next", "now"].includes(m.lane) &&
    id(m.stage) && typeof m.repository === "string" && /^[\w.-]+\/[\w.-]+$/.test(m.repository) &&
    id(m.base) && oid(m.initial_head) && count(m.max_attempts) && m.max_attempts > 0 &&
    count(m.max_spend) && m.max_spend > 0 && unique(m.checks, label) && id(m.reviewer);
}

export function validateWave(w) {
  requireEvidence(fields(w, "schema_version wave_id grant_id wave_ordinal members started_at closeout") &&
    w.schema_version === 1 && id(w.wave_id) && id(w.grant_id) && count(w.wave_ordinal) && w.wave_ordinal > 0 &&
    stamp(w.started_at) && Array.isArray(w.members) && w.members.every(member) &&
    unique(w.members.map(m => m.change_id), id) && unique(w.members.map(m => m.worktree), canonical) &&
    object(w.closeout) && Object.entries(w.closeout).every(([key, value]) => id(key) && digest(value)));
  return w;
}

function receipt(r, slot, verdicts) {
  return fields(r, "change_id planCommit planDigest head identity verdict evidence") &&
    ["change_id", "planCommit", "planDigest", "head"].every(k => slot[k] === r[k]) &&
    label(r.identity) && verdicts.includes(r.verdict) && digest(r.evidence);
}

export function validateSlot(s) {
  requireEvidence(fields(s, "schema_version change_id wave_id host_id boot_id pid start_token launch_id state stage head launched_at deadline_at last_tick_at attempts spend planCommit planDigest gates review") &&
    s.schema_version === 1 && id(s.change_id) && id(s.wave_id) && id(s.stage) && oid(s.head) &&
    stamp(s.last_tick_at) && count(s.attempts) && count(s.spend));
  if (s.state === "new") {
    requireEvidence([s.host_id, s.boot_id, s.pid, s.start_token, s.launch_id, s.launched_at, s.deadline_at,
      s.planCommit].every(v => v === null) && !s.attempts && !s.spend);
  } else {
    requireEvidence(s.attempts && label(s.host_id) && label(s.boot_id) && id(s.launch_id) &&
      stamp(s.launched_at) && stamp(s.deadline_at) && Date.parse(s.launched_at) < Date.parse(s.deadline_at) &&
      Date.parse(s.last_tick_at) >= Date.parse(s.launched_at) &&
      (s.state === "launching" ? s.pid === null && s.start_token === null :
        ["running", "exited"].includes(s.state) && count(s.pid) && s.pid > 0 && s.pid <= 2147483647 && label(s.start_token)));
  }
  if (s.planCommit === null) {
    requireEvidence(s.planDigest === null && s.gates === null && s.review === null);
  } else {
    requireEvidence(oid(s.planCommit) && digest(s.planDigest) &&
      (s.gates === "awaiting" ? s.review === null :
        Array.isArray(s.gates) && s.gates.every(r => receipt(r, s, ["pass", "fail"])) &&
        unique(s.gates.map(r => r.identity), label) && (s.review === "awaiting" ||
          receipt(s.review, s, ["approved", "findings"]))));
  }
  return s;
}

export function encodeCheckpoint(value) {
  (Object.hasOwn(value, "change_id") ? validateSlot : validateWave)(value);
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + "\n");
  requireEvidence(bytes.length <= maximum && equal(parseRecordJson(bytes), value));
  return bytes;
}

export function nativeMount(file, table) {
  const mounts = table.trim().split("\n").map(line => {
    const [left, right] = line.split(" - ");
    const point = left.split(" ")[4].replace(/\\([0-7]{3})/g, (_, n) => String.fromCharCode(parseInt(n, 8)));
    requireEvidence(right && point.startsWith("/"));
    return { point, right };
  }).filter(({ point }) => point === "/" || point === file || file.startsWith(point + "/"));
  return mounts.length > 0 && !/^\/mnt\/[a-z](?:\/|$)/i.test(file) &&
    mounts.every(({ right }) => !/^(?:9p|drvfs|ntfs3?|fuseblk) |drvfs/i.test(right));
}

function powerShell() {
  requireEvidence(canonical(process.env.SystemRoot));
  return path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

function mount(file) {
  if (process.platform === "linux") return nativeMount(file, fs.readFileSync("/proc/self/mountinfo", "utf8"));
  if (process.platform === "win32") {
    return run(powerShell(), ["-NoProfile", "-NonInteractive", "-Command",
      "[IO.DriveInfo]::new('" + file.slice(0, 3) + "').DriveFormat"]).trim() === "NTFS";
  }
  return process.platform === "darwin";
}

function directory(root, probes = {}) {
  requireEvidence(canonical(root) && (probes.mount ?? mount)(root) === true);
  const node = verifyPrivateDirectory(root, probes.acl);
  requireEvidence(process.platform === "win32" || (node.mode & 0o7777n) === 0o700n);
  return node;
}

export function inspectRoot(root) {
  const before = directory(root);
  requireEvidence(privateRecordsRoot(root) === root && sameNode(before, directory(root)));
  return root;
}

function parentGuard(root, folder, probes) {
  const parent = path.join(root, folder);
  const initial = [directory(root, probes), directory(parent, probes)];
  return () => requireEvidence(sameNode(initial[0], directory(root, probes)) &&
    sameNode(initial[1], directory(parent, probes)));
}

function privateBytes(file) {
  const before = info(file);
  requireEvidence(before?.isFile() && before.nlink === 1n &&
    (process.platform === "win32" || (before.mode & 0o7777n) === 0o600n));
  const data = readBytes(file, maximum, { ownerOnly: true });
  requireEvidence(sameNode(before, info(file)));
  return data;
}

function location(kind, key) {
  requireEvidence(id(key) && ["wave", "slot"].includes(kind));
  return kind === "wave" ? ["waves", key + ".json"] : [key, "runner-slot.json"];
}

export function readCheckpoint(root, kind, key, probes = {}) {
  const [folder, name] = location(kind, key);
  const check = parentGuard(root, folder, probes);
  const value = parseRecordJson(privateBytes(path.join(root, folder, name)));
  check();
  requireEvidence(kind === "wave" ? validateWave(value).wave_id === key : validateSlot(value).change_id === key);
  return value;
}

function advance(old, next, wave) {
  if (wave) {
    requireEvidence(equal({ ...next, closeout: old.closeout }, old) &&
      Object.entries(old.closeout).every(([k, v]) => next.closeout[k] === v));
  } else {
    requireEvidence(old.wave_id === next.wave_id && old.attempts <= next.attempts && old.spend <= next.spend &&
      Date.parse(old.last_tick_at) <= Date.parse(next.last_tick_at) &&
      (!old.planCommit || old.planCommit === next.planCommit && old.planDigest === next.planDigest));
  }
}

// Called only by the exclusive runner writer. Inspection never calls this path.
export function writeCheckpoint(root, value, probes = {}) {
  const bytes = encodeCheckpoint(value);
  const wave = !value.change_id;
  const kind = wave ? "wave" : "slot";
  const key = wave ? value.wave_id : value.change_id;
  const [folder, name] = location(kind, key);
  const check = parentGuard(root, folder, probes);
  const parent = path.join(root, folder);
  const target = path.join(parent, name);
  const previous = info(target);
  if (previous) {
    const old = readCheckpoint(root, kind, key, probes);
    advance(old, value, wave);
    if (equal(old, value)) return "unchanged";
  }
  const temp = path.join(parent, "." + randomUUID() + ".tmp");
  let owned;
  try {
    check();
    // record-io creates an exclusive sibling, loops over short writes, fsyncs
    // and closes it. Keep the final destination out of that publication path.
    (probes.publish ?? publishBytes)(temp, bytes, { beforePublish: check });
    const staged = info(temp);
    requireEvidence(privateBytes(temp).equals(bytes) && sameNode(staged, info(temp)));
    owned = staged;
    for (let attempt = 0;; attempt++) {
      check();
      requireEvidence(sameNode(owned, info(temp)) && privateBytes(temp).equals(bytes));
      const current = info(target);
      requireEvidence(previous ? sameNode(previous, current) && previous.ctimeNs === current.ctimeNs : !current);
      try {
        (probes.rename ?? fs.renameSync)(temp, target);
        break;
      } catch (error) {
        if ((probes.platform ?? process.platform) !== "win32" || attempt >= 3 ||
          !["EPERM", "EBUSY"].includes(error.code)) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * (attempt + 1));
      }
    }
    try {
      check();
      requireEvidence(sameNode(owned, info(target)) && privateBytes(target).equals(bytes));
      (probes.syncDirectory ?? syncDirectory)(parent);
      return "published";
    } catch { return "hold"; }
  } finally {
    if (owned && sameNode(owned, info(temp))) {
      check();
      if (sameNode(owned, info(temp)) && privateBytes(temp).equals(bytes) &&
        sameNode(owned, info(temp))) fs.unlinkSync(temp);
    }
  }
}

function run(tool, args, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(?:GIT_|GH_DEBUG$|NODE_OPTIONS$|NODE_PATH$)/i.test(k)));
  if (tool === "git") {
    env.GIT_CONFIG_NOSYSTEM = "1";
    env.GIT_CONFIG_GLOBAL = process.platform === "win32" ? "NUL" : os.devNull;
  }
  const result = spawnSync(tool, args, { cwd, windowsHide: true, timeout: 8000, maxBuffer: maximum,
    stdio: ["ignore", "pipe", "pipe"], env: { ...env, LC_ALL: "C", GIT_OPTIONAL_LOCKS: "0",
      GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0", GIT_ALLOW_PROTOCOL: "", GH_PROMPT_DISABLED: "1",
      GH_NO_UPDATE_NOTIFIER: "1", GH_NO_EXTENSION_UPDATE_NOTIFIER: "1", SSH_ASKPASS_REQUIRE: "never" } });
  requireEvidence(!result.error && result.status === 0);
  return new TextDecoder("utf8", { fatal: true }).decode(result.stdout);
}

export function doctor(root, execute = run, storage = inspectRoot, mounted = mount) {
  const attempt = probe => {
    try { return Boolean(probe()); } catch { return false; }
  };
  const checks = {};
  for (const tool of ["node", "git", "gh"]) {
    checks[tool] = attempt(() => execute(tool, ["--version"]).trim());
  }
  checks.gh_auth = checks.gh && attempt(() => {
    execute("gh", ["auth", "status", "--hostname", "github.com"]);
    return true;
  });
  checks.ssh_agent = attempt(() => execute("ssh-add", ["-l"]).trim());
  checks.native_mount = attempt(() => canonical(root) && mounted(root));
  checks.private_custody = checks.native_mount && attempt(() => storage(root) === root);
  return { ready: Object.values(checks).every(Boolean), checks };
}

export function ownerObservation(slot, execute = run) {
  validateSlot(slot);
  if (slot.state === "new") return "none";
  if (slot.host_id !== os.hostname() || slot.state === "launching") return "unknown";
  let boot, token;
  if (process.platform === "linux") {
    boot = fs.readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
    try {
      const stat = fs.readFileSync("/proc/" + slot.pid + "/stat", "utf8");
      const data = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
      requireEvidence(!["Z", "X"].includes(data[0]) && /^\d+$/.test(data[19]));
      token = data[19];
    } catch (error) {
      if (error.code !== "ENOENT" || !info("/proc/self/stat")) throw error;
    }
  } else if (process.platform === "darwin") {
    boot = execute("/usr/sbin/sysctl", ["-n", "kern.bootsessionuuid"]).trim();
    const rows = execute("/bin/ps", ["-axo", "pid=,lstart="]).trim().split("\n");
    requireEvidence(rows.some(row => row.trim().startsWith(process.pid + " ")));
    token = rows.map(row => row.trim()).find(row => row.startsWith(slot.pid + " "))?.replace(/^\d+\s+/, "");
  } else if (process.platform === "win32") {
    const values = execute(powerShell(), ["-NoProfile", "-NonInteractive", "-Command",
      "$ErrorActionPreference='Stop'; (Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().Ticks; " +
      "$p=Get-CimInstance Win32_Process -Filter 'ProcessId=" + slot.pid + "'; if ($p) {$p.CreationDate.ToUniversalTime().Ticks}"]);
    [boot, token] = values.trim().split(/\r?\n/);
  }
  if (boot !== slot.boot_id) return "unknown";
  if (token === slot.start_token) return "live";
  return slot.state === "exited" ? "exited" : "unknown";
}

export function readBrief(file) {
  requireEvidence(canonical(file) && mount(file));
  const source = new TextDecoder("utf8", { fatal: true }).decode(readBytes(file, maximum));
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source)?.[1];
  requireEvidence(header);
  const values = Object.create(null);
  for (const line of header.split(/\r?\n/)) {
    const match = /^([a-z][\w-]*):[ \t]*(.*)$/.exec(line);
    requireEvidence(match && !Object.hasOwn(values, match[1]));
    const scalar = match[2].trim();
    values[match[1]] = scalar.startsWith('"') ? JSON.parse(scalar) : scalar;
  }
  return { ...values, scope_paths: values.scope_paths.split(",").map(s => s.trim()) };
}

export function gitObservation(m, execute = run) {
  const cwd = m.worktree;
  requireEvidence(fs.realpathSync.native(cwd) === cwd && mount(cwd));
  const git = (...args) => execute("git", ["--no-optional-locks", "--no-replace-objects", "-c",
    "core.fsmonitor=false", "-c", "core.untrackedCache=false", ...args], cwd);
  const rev = (...args) => git("rev-parse", ...args).trim();
  const head = rev("--verify", "HEAD^{commit}");
  for (const dir of [rev("--absolute-git-dir"), rev("--path-format=absolute", "--git-common-dir")]) {
    const absolute = path.normalize(dir);
    requireEvidence(fs.realpathSync.native(absolute) === absolute && mount(absolute));
  }
  const branch = "change/" + m.change_id;
  const remote = git("remote", "get-url", "--all", "origin").trim();
  const origin = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(remote);
  requireEvidence(oid(head) && origin?.[1] === m.repository && path.normalize(rev("--show-toplevel")) === cwd &&
    git("symbolic-ref", "--short", "HEAD").trim() === branch);
  const busy = ["rebase-apply", "rebase-merge", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD",
    "sequencer", "index.lock"].some(marker => info(rev("--path-format=absolute", "--git-path", marker)));
  // A clean filter can execute arbitrary project code even in git status.
  requireEvidence(!/^filter\..+\.(clean|process)=/im.test(git("config", "--includes", "--list")));
  // Reject hidden changes and nested repositories before status can recurse.
  const entries = git("ls-files", "-v", "--stage", "-z");
  requireEvidence(entries.split("\0").every(item => !item || /^H (?:100644|100755|120000) [0-9a-f]+ 0\t/.test(item)));
  const raw = git("status", "--porcelain=v1", "--no-renames", "-z", "--untracked-files=all", "--ignore-submodules=none");
  requireEvidence(!raw || raw.endsWith("\0"));
  const dirty = raw.split("\0").slice(0, -1).map(entry => {
    requireEvidence(/^(?:[ MADT]{2}|\?\?) .+/s.test(entry) && !["DD", "AA"].includes(entry.slice(0, 2)));
    return entry.slice(3);
  });
  return { head, busy, dirty, git };
}

export function candidate(root, slot, git) {
  const folder = "openspec/changes/" + slot.change_id;
  if (!slot.planCommit) {
    return { pristine: git("ls-tree", slot.head, "--", folder) === "" &&
      !info(path.join(root, slot.change_id, "supervisor-decision.json")) };
  }
  const check = parentGuard(root, slot.change_id);
  const decision = parseRecordJson(privateBytes(path.join(root, slot.change_id, "supervisor-decision.json")));
  check();
  requireEvidence(decision.schema_version === 1 && label(decision.decision_id) && decision.change_id === slot.change_id &&
    ["approve", "approve-and-run"].includes(decision.action) && decision.planCommit === slot.planCommit &&
    decision.planDigest === slot.planDigest && stamp(decision.issued_at) && Date.parse(decision.issued_at) <= Date.now() &&
    (!Object.hasOwn(decision, "candidate") || decision.candidate === slot.head));
  git("merge-base", "--is-ancestor", slot.planCommit, slot.head);
  const files = sha => git("ls-tree", "-r", sha + ":" + folder).split("\n")
    .filter(line => !line.endsWith("\ttasks.md"));
  const tasks = sha => git("cat-file", "blob", sha + ":" + folder + "/tasks.md");
  const source = tasks(slot.head);
  const normalized = text => text.replace(/^(\s*[-*] )\[[xX]\]/gm, "$1[ ]");
  requireEvidence(equal(files(slot.planCommit), files(slot.head)) &&
    normalized(source) === normalized(tasks(slot.planCommit)));
  return { approved: true, head: slot.head, tasks: source };
}

export function lockObservation(root, m, wave, inspect = refinery) {
  const repository = sha256("network:github.com/" + m.repository.toLowerCase());
  const file = path.join(root, "refinery-" + repository + ".json");
  const check = () => {
    directory(root);
    requireEvidence(!info(file + ".update"));
    return info(file) ? parseRecordJson(privateBytes(file)) : null;
  };
  const initial = check();
  const result = inspect({ action: "inspect", repo: m.worktree, recordsRoot: root });
  requireEvidence(result.repository === repository && equal(initial, check()) && equal(initial, result.record));
  const claim = result.record;
  if (claim === null) return "clear";
  requireEvidence(claim.repository === repository);
  if (claim.released_at !== null) {
    requireEvidence(count(claim.released_at) && claim.released_at <= Date.now());
    return "clear";
  }
  const other = wave.members.find(item => item.change_id === claim.candidate);
  if (!other || other.change_id === m.change_id || other.repository !== m.repository ||
    sha256(other.worktree) !== claim.worktree || claim.acquired_at > Date.now()) return "held";
  const slot = readCheckpoint(root, "slot", other.change_id);
  return slot.wave_id === wave.wave_id && slot.head === claim.initial_head ? "other" : "held";
}

export function pages(fetch) {
  const values = [];
  const seen = new Set();
  let cursor = null, total;
  for (let page = 0; page < 50; page++) {
    const { nodes, pageInfo, totalCount } = fetch(cursor);
    total ??= totalCount;
    requireEvidence(count(total) && totalCount === total && Array.isArray(nodes) && nodes.length <= 100 &&
      nodes.every(item => item && typeof item.id === "string" && item.id));
    for (const node of nodes) {
      requireEvidence(!seen.has(node.id));
      seen.add(node.id);
      values.push(node);
    }
    if (pageInfo.hasNextPage === false) {
      requireEvidence(values.length === total);
      return values;
    }
    requireEvidence(pageInfo.hasNextPage === true && nodes.length && values.length < total &&
      typeof pageInfo.endCursor === "string" && pageInfo.endCursor && cursor !== pageInfo.endCursor);
    cursor = pageInfo.endCursor;
  }
  throw new Error("Pagination limit");
}

export function github(m, head, execute = run) {
  requireEvidence(member(m) && oid(head));
  const [owner, name] = m.repository.split("/");
  const branch = "change/" + m.change_id;
  const query = selection => {
    const source = 'query { repository(owner:' + JSON.stringify(owner) + ',name:' + JSON.stringify(name) +
      ') { nameWithOwner ' + selection + ' } }';
    const response = parseRecordJson(Buffer.from(execute("gh", ["api", "--hostname", "github.com", "graphql",
      "-f", "query=" + source])));
    requireEvidence(!response.errors && response.data.repository.nameWithOwner === m.repository);
    return response.data.repository;
  };
  const page = cursor => "first:100,after:" + JSON.stringify(cursor);
  const meta = "totalCount pageInfo { hasNextPage endCursor }";
  const identity = "id number state merged mergedAt mergeCommit { oid } headRefName headRefOid " +
    "headRepository { nameWithOwner } baseRefName isDraft mergeable mergeStateStatus reviewDecision";
  const matches = pages(cursor => query("pullRequests(" + page(cursor) +
    ",states:[OPEN,CLOSED,MERGED],headRefName:" + JSON.stringify(branch) + ") { " + meta +
    " nodes { " + identity + " } }").pullRequests);
  requireEvidence(matches.length <= 1);
  if (!matches.length) return { complete: true, pr: null };
  const pr = matches[0];
  requireEvidence(count(pr.number) && pr.number && pr.headRefName === branch && pr.headRefOid === head &&
    pr.headRepository.nameWithOwner === m.repository && pr.baseRefName === m.base);
  const select = extra => {
    const { pullRequest } = query("pullRequest(number:" + pr.number + ") { " + identity + " " + extra + " }");
    requireEvidence(Object.keys(pr).every(key => equal(pr[key], pullRequest[key])));
    return pullRequest;
  };
  const snapshot = { state: pr.state, head, merged: pr.merged, draft: pr.isDraft,
    merge: pr.mergeStateStatus, mergeable: pr.mergeable, review: pr.reviewDecision };
  if (pr.state === "MERGED") {
    snapshot.commit = select("").mergeCommit?.oid;
    requireEvidence(stamp(pr.mergedAt));
  } else if (pr.state === "OPEN") {
    requireEvidence(pr.mergedAt === null);
    const threads = pages(cursor => select("reviewThreads(" + page(cursor) + ") { " + meta +
      " nodes { id isResolved } }").reviewThreads);
    requireEvidence(threads.every(thread => typeof thread.isResolved === "boolean"));
    snapshot.unresolved = threads.filter(thread => !thread.isResolved).length;
    const checks = pages(cursor => {
      const commit = query("object(oid:" + JSON.stringify(head) + ") { ... on Commit { oid statusCheckRollup {" +
        " contexts(" + page(cursor) + ") { " + meta + " nodes { ... on CheckRun { id name status conclusion } " +
        "... on StatusContext { id context state } } } } } }").object;
      requireEvidence(commit.oid === head);
      return commit.statusCheckRollup.contexts;
    });
    snapshot.checks = checks.map(check => {
      if (check.context) return { name: check.context, verdict: check.state };
      requireEvidence(check.status === "COMPLETED" ? check.conclusion :
        ["IN_PROGRESS", "QUEUED", "WAITING", "PENDING", "REQUESTED"].includes(check.status) && check.conclusion === null);
      return { name: check.name, verdict: check.conclusion ?? "RUNNING" };
    });
    select("");
  }
  return { complete: true, pr: snapshot };
}
