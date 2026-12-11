import { relocatedPlan } from "./review-direct-worktree.mjs";
import { reviewDiff } from "./review-direct-supervisor.mjs";
export { deduplicateAttachments, relocatedPlan, scanExport, packetize };
import { hashBytes as hash, privatePath } from "./agent-configuration.mjs";
import { need, object as plain } from "./role-config.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { customPlanningPath, intentAdrAdopted, planningBudget, planningLayout, validatePlanningInputs, verifyAdrInventory } from "./planning-inventory.mjs";
import { directReviewAdopted, readLowTouchPolicy, readReviewProofLevel, sha256Value as digest } from "./low-touch-policy.mjs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from "node:fs";
import { chmod, lstat, mkdir, opendir, readdir } from "node:fs/promises";
import path from "node:path";
import { normalizeTasks, readClosed, safePath, validateRequest, writeClosed, readReviewBlobBatch, reviewGitRoots, snapshotGitBytes, withReviewGitSnapshot } from "./worker-handoff.mjs";
import { createReviewValidation, createFixInputValidators, createCandidatePlanExporter, deduplicateAttachments, simpleGitConfig, scanExport, packetize } from "./review-preflight.mjs";
export { normalizeTasks } from "./worker-handoff.mjs";

export { need, hash, digest, plain };
export const sha = (s) => typeof s === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(s);
export const uuid = (s) => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
export const text = (s) => typeof s === "string" && s.trim().length > 0 && s.length <= 8192;
export const equal = (a, b) => canonical(a) === canonical(b);
export const canonical = (value) => JSON.stringify(value, (_, v) => plain(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
export const jsonBytes = (v) => Buffer.from(canonical(v) + "\n");
export const utf8 = (bytes) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
export const fileLimit = 128 * 1024;
export const replyLimit = 64 * 1024;
export const totalLimit = 8 * 1024 * 1024;
export const maxPackets = 32;

export function fields(value, allowed, label, optional = []) {
  need(plain(value) && allowed.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every((key) => allowed.includes(key) || optional.includes(key)), `Invalid ${label} schema`);
}

export function parseStrictJson(bytes) {
  const input = utf8(bytes);
  // Walk the JSON grammar before JSON.parse, comparing decoded member names.
  const token = /[\x20\t\r\n]*("(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[{}\[\]:,]|true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
  let next;
  const advance = () => { next = token.exec(input)?.[1]; };
  const fail = () => { throw new Error("Invalid or duplicate JSON fields"); };
  const consume = (expected) => {
    if (next !== expected) fail();
    advance();
  };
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
            consume(":");
          }
          value(depth + 1);
          if (next !== ",") break;
          advance();
        }
      }
      consume(close);
    } else if (/^[\]}:,]$/.test(opening)) fail();
  }
  advance();
  value(0);
  if (next !== undefined) fail();
  try { return JSON.parse(input); } catch { return fail(); }
}

export async function readJson(filename, limit = totalLimit, sealed = false) {
  return parseStrictJson(await readClosed(filename, limit, sealed));
}

export const relative = (name) => typeof name === "string" && name.length <= 768 &&
  name.split("/").every((part) => /^[a-zA-Z0-9_.@+-]+$/.test(part) && ![".", "..", ".git"].includes(part.toLowerCase()));
export const absolute = (name) => typeof name === "string" && path.isAbsolute(name) &&
  path.normalize(name) === name && !/[\x00-\x1f\x7f]/.test(name);
export const within = (root, name) => {
  const rel = path.relative(root, name);
  return !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep);
};
export const separate = (a, b) => !within(a, b) && !within(b, a);
const regular = (entry) => ["100644", "100755"].includes(entry?.mode);
const gitText = (workspace, ...args) => utf8(git(workspace, ...args));
const gitKey = (store, args) => store && `${store}\0${JSON.stringify(args)}`;
const exportPath = (name) => name.slice(name.indexOf("/") + 1);
const objectOverrides = ["info/grafts", "objects/info/alternates", "objects/info/http-alternates"];
function readText(file) {
  const fd = openSync(file, constants.O_RDONLY);
  try {
    const size = Math.min(fstatSync(fd).size || 65536, 65536);
    const chunks = [];
    for (;;) {
      const buffer = Buffer.allocUnsafe(size);
      const count = readSync(fd, buffer);
      if (!count) return Buffer.concat(chunks).toString("utf8");
      chunks.push(buffer.subarray(0, count));
    }
  } finally { closeSync(fd); }
}
const changedPathsBetween = (before, after) => [...new Set([...before.keys(), ...after.keys()])].filter((name) => {
  const left = before.get(name);
  const right = after.get(name);
  return left?.oid !== right?.oid || left?.mode !== right?.mode;
});

let windowsGitVerification;

function gitDirectoryFromMarker(workspace, marker) {
  const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readText(marker));
  return match ? path.resolve(workspace, match[1]) : null;
}

const statIfPresent = (file) => lstatSync(file, { throwIfNoEntry: false });

// Recheck physical identity and mutable topology before reusing cached objects.
function inspectLocalStore(workspace) {
  try {
    if (realpathSync(workspace) !== workspace) return null;
    const marker = path.join(workspace, ".git");
    const info = lstatSync(marker);
    if (info.isSymbolicLink()) return null;
    const gitDir = info.isDirectory() ? marker : info.isFile() ? gitDirectoryFromMarker(workspace, marker) : null;
    if (!gitDir || realpathSync(gitDir) !== gitDir || !lstatSync(path.join(gitDir, "HEAD")).isFile()) return null;
    let common = gitDir;
    try { common = path.resolve(gitDir, readText(path.join(gitDir, "commondir")).trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    if (realpathSync(common) !== common || !lstatSync(path.join(common, "objects")).isDirectory()) return null;
    if (statIfPresent(path.join(gitDir, "shallow"))) return null;
    const config = readText(path.join(common, "config"));
    if (!simpleGitConfig(config)) return null;
    if ([...objectOverrides, "shallow"].some((name) => statIfPresent(path.join(common, name)))) return null;
    try { if (readdirSync(path.join(common, "refs/replace")).length) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    try { if (readText(path.join(common, "packed-refs")).includes("refs/replace/")) return null; }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const objects = path.join(common, "objects");
    if (realpathSync(objects) !== objects) return null;
    const identities = [gitDir, common, objects].map(name => statSync(name, { bigint: true }));
    if (identities.some(stat => stat.ino === 0n)) return null;
    return JSON.stringify([workspace, gitDir, common, objects,
      identities.map(stat => `${stat.dev}:${stat.ino}`), "sha1", hash(config)]);
  } catch { return null; }
}

function verifiedStore(workspace) {
  const root = reviewGitRoots()?.get(workspace);
  if (!root?.simple) return null;
  return simpleRoot(workspace) === root.identity ? root.identity : null;
}

function simpleRoot(workspace) {
  const store = inspectLocalStore(workspace);
  if (!store) return null;
  try {
    if (process.platform === "win32") windowsGitExecutable(workspace, process.env.SystemRoot);
    const marker = path.join(workspace, ".git");
    const directory = lstatSync(marker).isDirectory();
    const dir = directory ? marker : gitDirectoryFromMarker(workspace, marker);
    if (!dir || (!directory && path.resolve(dir, readText(path.join(dir, "gitdir")).trim()) !== marker)) return null;
    const head = readText(path.join(dir, "HEAD"));
    if (!/^(?:ref: refs\/[A-Za-z0-9._/-]+|[a-f0-9]{40})\r?\n$/.test(head) ||
        /\.\.|\/\/|(?:^|\/)\.|\.lock(?:\/|\r?$)|[/.]\r?$/m.test(head)) return null;
    return store;
  } catch { return null; }
}

function cacheableGit(args) {
  const [command, flag, first, second] = args;
  if (command === "ls-tree") { const i = args.indexOf("--full-tree"); return i > 0 && sha(args[i + 1]); }
  if (command === "rev-parse" && flag === "--verify" && args.length === 3) return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{commit\}$/.test(first);
  if (command === "merge-base" && flag === "--is-ancestor" && args.length === 4) return sha(first) && sha(second);
  if (command === "rev-list" && args.length === 5 &&
      ["--parents -n 1", "-n 1 --parents"].includes(args.slice(1, 4).join(" "))) return sha(args[4]);
  return false;
}

function reviewBlobs(workspace, entries, limit = fileLimit) {
  const { identity, simple, format } = reviewGitRoots()?.get(workspace) ?? gitRoot(workspace);
  const witness = () => {
    const current = simple ? simpleRoot(workspace) : gitRoot(workspace, false).identity;
    need(current === identity, "Git object topology changed");
  };
  witness();
  const key = oid => simple && `${identity}\0blob\0${oid}`;
  const requests = new Map();
  const found = new Map();
  let remaining = totalLimit;
  for (const entry of entries) {
    if (!regular(entry) || found.has(entry.oid)) continue;
    const bytes = snapshotGitBytes(key(entry.oid));
    if (bytes) {
      need(bytes.length <= limit, "Whole-file export limit exceeded");
      found.set(entry.oid, bytes);
      remaining -= bytes.length;
    } else requests.set(entry.oid, limit);
  }
  for (const [oid, bytes] of readReviewBlobBatch(requests, format,
    (option, input, limit) => runGit(workspace, ["cat-file", option], input, limit), witness, remaining)) {
    snapshotGitBytes(key(oid), bytes);
    found.set(oid, bytes);
  }
  return found;
}

function windowsGitIdentity(searchPath) {
  for (const entry of searchPath.split(path.delimiter)) {
    if (!absolute(entry)) continue;
    let file;
    try {
      file = realpathSync(path.join(entry, "git.exe"));
      if (!lstatSync(file).isFile()) continue;
      accessSync(file, constants.X_OK);
    } catch { continue; }

    // Recheck ACL-relevant paths and the first PATH match before reuse.
    try {
      const directory = realpathSync(entry);
      const locations = new Set([file, path.dirname(file), directory, path.dirname(directory)]);
      const identity = [...locations].map((location) => {
        const stat = lstatSync(location, { bigint: true });
        need((location === file ? stat.isFile() : stat.isDirectory()) && stat.ino !== 0n && stat.ctimeNs > 0n,
          "Unverifiable Git executable or directory identity");
        return [location, stat.dev, stat.ino, stat.mode, stat.size, stat.birthtimeNs, stat.mtimeNs, stat.ctimeNs].map(String);
      });
      return { file, identity: JSON.stringify([entry, identity]) };
    } catch { return null; }
  }
  return null;
}

function windowsGitExecutable(workspace, systemRoot) {
  const searchPath = process.env.PATH ?? "";
  const root = realpathSync(workspace);
  const observed = windowsGitIdentity(searchPath);
  const verified = windowsGitVerification;
  if (verified && observed?.identity === verified.identity && searchPath === verified.searchPath &&
      systemRoot === verified.systemRoot && workspace === verified.workspace && root === verified.root &&
      performance.now() < verified.expires &&
      separate(workspace, observed.file) && separate(root, observed.file)) {
    return observed.file;
  }

  windowsGitVerification = undefined;
  const file = resolveInstalledExecutable("git", { searchPath, excluded: [workspace, root] });
  need(realpathSync(workspace) === root, "Git workspace changed during safety resolution");
  if (observed) {
    const confirmed = windowsGitIdentity(searchPath);
    need(confirmed?.identity === observed.identity && confirmed.file === file, "Git executable changed during safety resolution");
    windowsGitVerification = { identity: confirmed.identity, searchPath, systemRoot, workspace, root,
      expires: performance.now() + 10_000 };
  }
  return file;
}

function runGit(workspace, args, input, maxBuffer = totalLimit) {
  try {
    const windows = process.platform === "win32";
    const systemRoot = windows ? process.env.SystemRoot : undefined;
    const executable = windows ? windowsGitExecutable(workspace, systemRoot) : "/usr/bin/git";
    const disabled = windows ? "NUL" : "/dev/null";
    const settings = ["core.hooksPath=" + disabled, "core.quotePath=true", "core.fsmonitor=false",
      "core.untrackedCache=false", "diff.external=", "core.attributesFile=" + disabled];
    return execFileSync(executable, ["--no-pager", ...settings.flatMap((setting) => ["-c", setting]), ...args], {
      cwd: workspace, windowsHide: windows, env: {
        ...(windows ? { SystemRoot: systemRoot, PATH: path.dirname(executable),
          USERPROFILE: path.join(path.parse(workspace).root, "Nonexistent"),
          GIT_CONFIG_GLOBAL: disabled } : { PATH: "/usr/bin:/bin" }),
        HOME: "/nonexistent", XDG_CONFIG_HOME: "/nonexistent",
        GIT_CONFIG_NOSYSTEM: "1", GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1", GIT_NO_LAZY_FETCH: "1", LC_ALL: "C" },
      input, maxBuffer, timeout: 10000, stdio: [input ? "pipe" : "ignore", "pipe", "pipe"],
    });
  } catch { throw new Error("Git identity or bounded object read failed"); }
}

export function git(workspace, ...args) {
  const store = cacheableGit(args) && verifiedStore(workspace);
  const key = gitKey(store, args);
  const cached = snapshotGitBytes(key);
  if (cached) return cached;
  const bytes = runGit(workspace, args);
  if (key && verifiedStore(workspace) === store) snapshotGitBytes(key, bytes);
  return bytes;
}

function gitRoot(workspace, allowSimple = true, readGit = git) {
  const identity = allowSimple && simpleRoot(workspace);
  if (identity) return { identity, simple: true, format: "sha1" };
  const lines = utf8(readGit(workspace, "rev-parse", "--path-format=absolute", "--show-toplevel",
    "--git-dir", "--git-common-dir", ...["objects", ...objectOverrides].flatMap((name) => ["--git-path", name]),
    "--show-object-format")).split(/\r?\n/);
  const [root, gitDir, common, objects] = lines;
  const format = lines[7];
  need(lines.length === 9 && lines[8] === "" && path.normalize(root) === workspace &&
    lines.slice(1, 7).every(name => absolute(path.normalize(name))) &&
    ["sha1", "sha256"].includes(format), "Git workspace identity mismatch");
  need(!utf8(readGit(workspace, "for-each-ref", "--format=%(refname)", "refs/replace/")).trim(), "Unsupported Git replace references");
  need(!lines.slice(4, 7).some(statIfPresent), "Unsupported Git graft or alternate object store");
  const { dev, ino } = statSync(objects, { bigint: true });
  let configHash = null;
  try { configHash = hash(readFileSync(path.join(common, "config"))); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  return { identity: JSON.stringify([root, gitDir, common, objects, String(dev), String(ino), format, configHash]), format };
}

export async function verifiedGitRoot(workspace, readGit = git) {
  await safePath(workspace);
  await safePath(path.join(workspace, ".git"));
  const root = gitRoot(workspace, readGit === git, readGit);
  const roots = reviewGitRoots();
  if (roots) {
    const previous = roots.get(workspace);
    need(!previous || previous.identity === root.identity, "Git object topology changed");
    if (!previous && roots.size >= 4096) roots.delete(roots.keys().next().value);
    roots.set(workspace, root);
  }
}

export function reviewRepositoryRoots(workspace) {
  const windows = process.platform === "win32";
  const common = path.normalize(gitText(workspace, "rev-parse", "--path-format=absolute", "--git-common-dir")
    .replace(windows ? /\r?\n$/ : /\n$/, ""));
  need(absolute(common), "Invalid Git common directory");
  const listing = gitText(workspace, "worktree", "list", "--porcelain", "-z");
  need(listing.endsWith("\0\0"), "Invalid Git worktree listing");
  const roots = new Set([workspace, common]);
  for (const record of listing.slice(0, -2).split("\0\0")) {
    const [header] = record.split("\0", 1);
    need(header.startsWith("worktree "), "Invalid Git worktree header");
    const name = header.slice("worktree ".length);
    const checkout = windows ? name.replaceAll("/", "\\") : name;
    need(absolute(checkout), "Invalid Git worktree path");
    roots.add(checkout);
  }
  return [...roots];
}

export const planningPrefix = (change) => `openspec/changes/${change}/`;


export function tree(workspace, ref, paths = []) {
  const args = ["ls-tree", "-r", "-z", "--full-tree", ref, "--"];
  const store = paths.length && sha(ref) && verifiedStore(workspace);
  const complete = paths.every(name => relative(name) && /^[A-Za-z0-9._/-]+$/.test(name)) &&
    snapshotGitBytes(gitKey(store, args));
  const entries = utf8(complete || git(workspace, ...args, ...paths)).split("\0").filter(Boolean);
  const result = new Map();
  for (const entry of entries) {
    const match = /^(\d{6}) (blob|commit) ([a-f0-9]+)\t([^\n]+)$/.exec(entry);
    need(match && sha(match[3]), "Invalid Git tree entry");
    const [, mode, , oid, file] = match;
    need(!result.has(file), "Duplicate Git review path");
    if (!complete || paths.some(name => file === name || file.startsWith(name + "/"))) result.set(file, { mode, oid });
  }
  return result;
}

function blob(workspace, entry, name, inventory) {
  need(regular(entry), "Expected regular Git export file");
  const bytes = (inventory ?? reviewBlobs(workspace, [entry])).get(entry.oid);
  need(bytes, "Missing verified Git blob for export path");
  need(bytes.length <= fileLimit, "Whole-file export limit exceeded");
  scanExport(name, bytes);
  return bytes;
}

function exportable(name, change) {
  const prefix = planningPrefix(change);
  if (name.startsWith(prefix)) return customPlanningPath(name.slice(prefix.length));
  const archive = /^openspec\/changes\/archive\/\d{4}-\d{2}-\d{2}-([^/]+)\/(.+)$/.exec(name);
  return !archive || archive[1] !== change || customPlanningPath(archive[2]);
}

export function changedEntries(workspace, base, target, oldTree, newTree, change) {
  const options = ["--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%", "--diff-algorithm=myers", "--no-indent-heuristic"];
  const excluded = change ? changedPathsBetween(oldTree, newTree).filter((name) => !exportable(name, change)) : [];
  need(excluded.length <= 512 && excluded.reduce((n, name) => n + Buffer.byteLength(name) + 20, 0) <= 64 * 1024,
    "Excluded review diff inventory exceeds the bound");
  const filters = excluded.length ? [".", ...excluded.map((name) => ":(exclude,literal)" + name)] : [];
  const readDiff = (...flags) => utf8(reviewDiff(workspace, ["diff", ...options, ...flags, base, target, "--", ...filters],
    base, target, oldTree, newTree, verifiedStore, git));
  const raw = readDiff("--raw", "-z").split("\0");
  const entries = [];
  for (let i = 0; i < raw.length - 1;) {
    const header = /^:[0-7]{6} [0-7]{6} [a-f0-9]+ [a-f0-9]+ ([AMDRT])\d*$/.exec(raw[i++]);
    need(header, "Unsupported diff entry");
    const status = header[1];
    const before = raw[i++];
    const after = status === "R" ? raw[i++] : before;
    need(relative(before) && relative(after), "Unsafe changed path");
    entries.push({ status, before, after, paths: [
      ...(status === "A" ? [] : [`base/${before}`]),
      ...(status === "D" ? [] : [`target/${after}`]),
    ] });
    need((status === "A" || oldTree.has(before)) && (status === "D" || newTree.has(after)), "Diff tree mismatch");
  }
  const diff = readDiff("--patch", "--text", "--full-index", "--unified=3", "--src-prefix=a/", "--dst-prefix=b/");
  return { diff, entries };
}

export const validateReviewRequest = createReviewValidation({ plain, digest, maxPackets, validateRequest, validatePlanningInputs, sha, canonical });

async function walk(root, prefix = "", sealed = false) {
  const directory = path.join(root, prefix);
  await safePath(directory);
  if (sealed) await checkSealedDirectory(directory);
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix ? prefix + "/" + entry.name : entry.name;
    need(relative(name), "Unsafe export entry");
    if (entry.isDirectory()) {
      const nested = await walk(root, name, sealed);
      need(nested.length > 0, "Unexpected empty directory");
      paths.push(...nested);
    } else {
      need(entry.isFile(), "Unsafe export entry");
      paths.push(name);
    }
    need(paths.length <= 8192, "Export inventory limit exceeded");
  }
  return paths.sort();
}

async function readApproved(root, name, sha256) {
  const file = path.join(root, name);
  const bytes = await readClosed(file, fileLimit);
  need(hash(bytes) === sha256 && (await lstat(file)).nlink === 1, "Approved file identity mismatch");
  scanExport(name, bytes);
  return bytes;
}

// Read policy from the frozen parent or the independently bound draft parent.
const snapshot = (read) => (...args) => withReviewGitSnapshot(() => read(...args));
export const reviewPolicy = snapshot(readReviewPolicy);

async function readReviewPolicy(request) {
  const { worker: { identity: { workspace } }, policy: binding, mode } = request;
  if (mode === "approach" && !binding) return null;
  await verifiedGitRoot(workspace);
  const candidate = mode === "candidate";
  const ref = candidate ? request.snapshot.plan : binding.parent;
  const isExactCommit = (commit) => gitText(workspace, "rev-parse", "--verify", commit + "^{commit}").trim() === commit;
  if (candidate) need(sha(ref) && isExactCommit(ref), "Expected exact plan commit");
  const [head, ...parents] = gitText(workspace, "rev-list", "-n", "1", "--parents", ref).trim().split(" ");
  need(head === ref, "Invalid policy commit");
  if (candidate && parents.length !== 1) {
    need(!binding, "Expected one integrated plan parent");
    return null;
  }
  const parent = candidate ? parents[0] : binding.parent;
  const contracts = tree(workspace, parent, ["AGENTS.md", "CLAUDE.md"]);
  const entry = contracts.get("AGENTS.md") ?? contracts.get("CLAUDE.md");
  if (!entry) { need(!binding, "Missing integrated root policy"); return null; }
  need(regular(entry), "Expected regular root policy");
  const rootContract = utf8(reviewBlobs(workspace, [entry], 4 * 1024 * 1024).get(entry.oid));
  const markers = rootContract.split("\n");
  need(request.reviewProtocol !== "incremental-v1" || markers.includes("<!-- openspec-review-protocol: incremental-v1 -->"),
    "Integrated parent has not adopted the incremental review protocol");
  const policy = readLowTouchPolicy(rootContract);
  const intentAdr = intentAdrAdopted(rootContract);
  need(!intentAdr || policy, "Intent-Driven ADR custody requires bounded custom planning inventory");
  const directReviewer = Boolean(policy && directReviewAdopted(rootContract));
  const proofLevel = readReviewProofLevel(rootContract, directReviewer);
  if (!policy) { need(!binding, "Integrated parent has not adopted low-touch policy"); return null; }
  need(binding?.parent === parent && isExactCommit(binding.target),
    "Missing exact integrated policy binding");
  git(workspace, "merge-base", "--is-ancestor", parent, binding.target);
  if (mode === "approach") {
    const [draft, ...draftParents] = gitText(workspace, "rev-list", "--parents", "-n", "1", "HEAD").trim().split(" ");
    need(draft === parent || draftParents.length === 1 && draftParents[0] === parent,
      "Draft is not at the integrated parent or its frozen predecessor");
  }
  const selected = intentAdr ? { ...policy, intentAdr } : policy;
  if (!directReviewer) return selected;
  return { ...selected, directReviewer, ...(proofLevel ? { proofLevel } : {}),
    ...(markers.includes("<!-- openspec-proposal: propose-to-finish-ready -->") ? { fallbackAllowed: true } : {}) };
}

function chargePlan(budget, file, size, directories) {
  const parts = file.split("/");
  for (let i = file.startsWith("openspec/changes/") ? 3 : parts.length; i < parts.length; i++) {
    const directory = parts.slice(0, i).join("/");
    if (directories.has(directory)) continue;
    budget.add(directory, null);
    directories.add(directory);
  }
  budget.add(file, size);
}

async function customDraftFiles(workspace, layout) {
  const budget = planningBudget(true);
  const paths = [];
  const directories = new Set();
  const add = async (name) => {
    const file = path.join(workspace, name);
    await safePath(file);
    const info = await lstat(file);
    need(info.isFile(), "Expected a regular planning input");
    chargePlan(budget, name, info.size, directories);
    paths.push(name);
  };
  const walk = async (directory) => {
    const location = path.join(workspace, directory);
    await safePath(location);
    budget.add(directory, null);
    directories.add(directory);
    const handle = await opendir(location, { encoding: "buffer" });
    try {
      for (let entry; (entry = await handle.read());) {
        budget.visit();
        const member = utf8(entry.name);
        const name = directory + "/" + member;
        if (!layout.includes(name)) {
          need(member !== ".git", "Nested Git repository in planning inventory");
          continue;
        }
        if (entry.isDirectory() && !layout.required.includes(name)) await walk(name);
        else await add(name);
      }
    } finally { await handle.close(); }
  };
  await add("openspec/config.yaml");
  await walk(layout.directory);
  return paths;
}

export function planFiles(w, entries, frozen, expectedDigest = w.identity.planDigest, custom = false) {
  const { change, inputs, workspace } = w.identity;
  const layout = planningLayout(change, custom);
  const planning = [...entries.keys()].filter(layout.includes).sort();
  need(equal(planning, Object.keys(inputs).sort()), "Git planning inventory mismatch");
  const hasher = createHash("sha256");
  const files = new Map();
  const budget = planningBudget(custom);
  const directories = new Set();
  const inventory = reviewBlobs(workspace, planning.map(name => entries.get(name)));
  const tasks = planningPrefix(change) + "tasks.md";
  for (const name of planning) {
    const entry = entries.get(name);
    const raw = blob(workspace, entry, name, inventory);
    if (custom) chargePlan(budget, name, raw.length, directories);
    if (frozen) need(hash(raw) === inputs[name], "Frozen planning byte mismatch");
    files.set(name, raw);
    const bytes = name === tasks ? normalizeTasks(utf8(raw)) : raw;
    hasher.update(JSON.stringify([name, entry.mode, bytes.length]) + "\0").update(bytes).update("\0");
  }
  need(hasher.digest("hex") === expectedDigest, "Frozen Git plan digest mismatch");
  return files;
}

function localFixInputs(request, oldTree, newTree, entries, diff, files) {
  const { snapshot: { target, plan, localFix: { parent, impacted, declaration: attachment } }, worker: w } = request;
  const { change, workspace } = w.identity;
  const parents = gitText(workspace, "rev-list", "--parents", "-n", "1", target).trim().split(" ");
  need(equal(parents, [target, parent]), "Local fix is not a direct child of its reviewed parent");
  const names = fixPaths(w, oldTree, newTree, entries, impacted,
    "Local fix changed an unapproved path, mode, topology or more than three files",
    "Local fix impacted inventory conflicts with the diff");
  const declaration = parseStrictJson(files.get("context/" + attachment));
  fields(declaration, ["schemaVersion", "change", "plan", "parent", "head", "files", "edges", "impacted", "postimages", "dispositions"], "local fix declaration");
  const { schemaVersion, dispositions, head, edges, postimages } = declaration;
  need(schemaVersion === 1 && declaration.change === change && declaration.plan === plan &&
    declaration.parent === parent && head === target && equal(declaration.files, names) &&
    equal(edges, [{ revision: target, files: names, patch: diff }]) && equal(declaration.impacted, impacted) &&
    equal(postimages, fixPostimages(names, impacted, newTree)) &&
    Array.isArray(dispositions) && dispositions.length >= 1 && dispositions.length <= 2 &&
    dispositions.every((item) => {
      fields(item, ["finding", "disposition", "evidence"], "local fix disposition");
      return item.disposition === "fixed" && text(item.evidence);
    }), "Local fix declaration, postimages or dispositions differ from the packet");
}

const { targetedFixInputs, fixPaths, fixPostimages } = createFixInputValidators({
  planningPrefix, tree, blob, reviewBlobs, normalizeTasks, changedPathsBetween,
});

const addCandidatePlan = createCandidatePlanExporter({ planFiles, relocatedPlan, git, sha, tree, blob });

export const buildExport = snapshot(buildReviewExport);

async function buildReviewExport(request) {
  validateReviewRequest(request);
  const { worker: w, standalone, mode, snapshot: s, attachments, fileAcceptance, reviewProtocol } = request;
  const { workspace, change, inputs } = w.identity;
  await safePath(workspace);
  const policy = standalone ? null : await reviewPolicy(request);
  const custom = Boolean(policy);
  const layout = planningLayout(change, custom);
  if (!standalone) validatePlanningInputs(change, inputs, undefined, custom);
  if (custom) need(Object.keys(attachments).every((name) => exportable(name, change)),
    "Excluded planning paths cannot be attached to reviewer exports");
  const files = new Map();
  const common = [];
  const remember = (name, bytes) => {
    scanExport(name, bytes);
    files.set(name, bytes);
    need(files.size <= 512 && [...files.values()].reduce((n, b) => n + b.length, 0) <= totalLimit, "Export byte or file limit exceeded");
    return name;
  };
  const addCommon = (name, bytes) => common.push(remember(name, bytes));
  const addContext = (value) => addCommon("review-context.json", jsonBytes(value));
  const bytesIn = (paths, initial = 0) => paths.reduce((total, name) => total + files.get(name).length, initial);
  for (const name of Object.keys(attachments).sort()) {
    addCommon("context/" + name, await readApproved(workspace, name, attachments[name]));
  }
  let packets, deduplicatedAttachments = [];
  const candidate = mode === "candidate";
  if (candidate) {
    const { base, target, plan, planDigest, prFix, localFix, gates } = s;
    await verifiedGitRoot(workspace);
    for (const commit of [base, target, plan]) {
      need(gitText(workspace, "rev-parse", "--verify", commit + "^{commit}").trimEnd() === commit, "Expected exact Git commit");
    }
    git(workspace, "merge-base", "--is-ancestor", base, target);
    git(workspace, "merge-base", "--is-ancestor", plan, target);
    const oldTree = tree(workspace, base);
    const newTree = tree(workspace, target);
    const frozenTree = tree(workspace, plan);
    const { diff, entries } = changedEntries(workspace, base, target, oldTree, newTree, custom ? change : undefined);
    const changedPaths = entries.flatMap(({ paths }) => paths);
    const impacted = prFix?.impacted ?? localFix?.impacted ?? [];
    const sourceEntry = (name) => (name.startsWith("base/") ? oldTree : newTree).get(exportPath(name));
    const needed = [...(standalone ? [] : Object.keys(inputs).map(name => frozenTree.get(name))),
      ...changedPaths.map(sourceEntry), ...impacted.map(name => newTree.get(name))];
    const inventory = reviewBlobs(workspace, needed);
    if (policy?.intentAdr) verifyAdrInventory(layout, [...frozenTree.keys()], name => {
      const entry = frozenTree.get(name);
      return utf8(blob(workspace, entry, name, inventory.has(entry?.oid) ? inventory : undefined));
    });
    if (!standalone) addCandidatePlan({ request, workspace, change, w, s, frozenTree, newTree, oldTree, common, remember, custom });
    need(hash(diff) === s.diffSha256, "Approved diff hash mismatch");
    if (prFix?.acceptance) targetedFixInputs(request, oldTree, newTree, entries, diff, files)
      .forEach(([name, bytes]) => addCommon(name, bytes));
    if (localFix) localFixInputs(request, oldTree, newTree, entries, diff, files);
    for (const name of changedPaths) remember(name, blob(workspace, sourceEntry(name), exportPath(name), inventory));
    for (const name of impacted) {
      need(exportable(name, change), "Excluded PR-fix impacted path");
      addCommon("target/" + name, blob(workspace, newTree.get(name), name, inventory));
    }
    deduplicatedAttachments = deduplicateAttachments(request, files, common);
    const { acceptance, outcome, scope, nonGoals } = w;
    addContext({ base, target, plan, planDigest, acceptance, outcome, scope, nonGoals, gates });
    packets = packetize(diff, entries, request.limits.diffBytes, (paths, patch) => {
      const assigned = [...new Set([...common, ...paths])];
      return assigned.length < 96 && bytesIn(assigned, Buffer.byteLength(patch)) <= 512 * 1024;
    }).map((part, index) => ({
      paths: [...new Set([...common, ...part.paths, remember(`diff/packet-${index + 1}.patch`, Buffer.from(part.diff))])].sort(), units: part.units,
    }));
    if (prFix?.acceptance || localFix) need(packets.length === 1 && packets[0].units.length > 0,
      "Complete targeted PR-fix evidence must fit one packet");
  } else {
    const prefix = planningPrefix(change);
    const planning = custom ? await customDraftFiles(workspace, layout) : [...layout.required];
    for (const optional of custom ? [] : [prefix + "design.md", prefix + "specs"]) {
      try {
        await safePath(path.join(workspace, optional));
        if (optional.endsWith("/specs")) planning.push(...await walk(workspace, optional));
        else planning.push(optional);
      } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
    need(equal(Object.keys(inputs).sort(), planning.sort()), "Planning worktree inventory drift");
    const modes = {};
    for (const name of planning) {
      addCommon("plan/" + name, await readApproved(workspace, name, inputs[name]));
      if (custom) modes[name] = (await lstat(path.join(workspace, name))).mode & 0o100 ? "100755" : "100644";
    }
    if (policy?.intentAdr) verifyAdrInventory(layout, planning, (name) => utf8(files.get("plan/" + name)));
    if (custom) need(equal(modes, request.policy.planningModes), "Planning worktree file mode drift");
    const { charter, ledger, goal, binding, budget, cumulativeCycles } = s.record;
    addContext({ charter, ledger, goal, binding, budget, cumulativeCycles,
      ...(request.receiptSchemaVersion === 2 ? { correction: s.correction } : {}) });
    packets = [{ paths: common.sort(), units: [] }];
  }
  for (const entry of fileAcceptance ?? []) {
    need(packets[entry.packet - 1]?.paths.some((name) =>
      ["base/", "target/", "plan/"].some((prefix) => name === prefix + entry.path)),
    "File-specific acceptance is outside its packet");
  }
  if (packets.length > 1 && (custom || fileAcceptance)) {
    const reviewedPaths = new Set(packets.flatMap(({ paths }) => paths.filter((name) => /^(?:base|target|plan)\//.test(name))
      .map(exportPath)));
    need(w.acceptance.every((criterion) => criterion.split(/[^a-zA-Z0-9_./@+-]+/).every((token) => !reviewedPaths.has(token))),
      "File-specific acceptance must name an applicable packet, not global acceptance");
  }
  const manifest = { schemaVersion: 1, mode, requestSha256: hash(jsonBytes(request)),
    ...(candidate ? { deduplicatedAttachments } : {}),
    ...(reviewProtocol ? { reviewProtocol } : {}),
    files: [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([name, bytes]) => ({ name, bytes: bytes.length, sha256: hash(bytes) })), packets };
  need(packets.every(({ paths }) => paths.length <= 96 && bytesIn(paths) <= 512 * 1024),
    "Whole packet Read budget exceeded");
  return { manifest, files };
}

export async function protectedParent(directory) {
  await safePath(directory, true);
  const parent = path.dirname(directory);
  const info = await lstat(parent);
  need(process.platform === "win32" ? privatePath(parent, info) : info.uid === process.getuid() && (info.mode & 0o022) === 0,
    "Protected directory parent must be owned and non-writable by other users");
  return parent;
}

export async function newProtectedDirectory(directory, excluded) {
  need(absolute(directory) && excluded.every((root) => separate(root, directory)), "Protected directory overlaps another authority");
  await protectedParent(directory);
  await mkdir(directory, { mode: 0o700 });
}

export async function checkSealedDirectory(directory) {
  await safePath(directory);
  const st = await lstat(directory);
  need(st.isDirectory() && (process.platform === "win32" ? privatePath(directory, st) : st.uid === process.getuid() && (st.mode & 0o7777) === 0o500), "Directory is not sealed");
}

export const prepareExport = snapshot(prepareReviewExport);

async function prepareReviewExport(directory, request, expectedExport, inspect = () => {}) {
  const prepared = await buildExport(request);
  inspect(prepared);
  const manifestHash = hash(jsonBytes(prepared.manifest));
  if (expectedExport !== null) need(expectedExport === manifestHash, "Prepared manifest differs from retained identity");
  await newProtectedDirectory(directory, [request.worker.identity.workspace, ...request.worker.evidenceRoots]);
  for (const [name, bytes] of prepared.files) {
    const filename = path.join(directory, "files", name);
    await mkdir(path.dirname(filename), { recursive: true, mode: 0o700 });
    await writeClosed(filename, bytes, true);
  }
  await writeClosed(path.join(directory, "manifest.json"), jsonBytes(prepared.manifest), true);
  await sealDirectories(directory);
  await checkExport(directory, manifestHash, request);
  return manifestHash;
}

export async function sealDirectories(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) await sealDirectories(path.join(directory, entry.name));
  }
  if (process.platform !== "win32") await chmod(directory, 0o500);
}

export async function checkExport(directory, expected, request) {
  need(absolute(directory) && digest(expected) && separate(directory, request.worker.identity.workspace), "Missing independently retained export identity");
  const bytes = await readClosed(path.join(directory, "manifest.json"), totalLimit, true);
  const manifest = parseStrictJson(bytes);
  need(bytes.equals(jsonBytes(manifest)) && hash(bytes) === expected, "Export manifest drift");
  const rebuilt = await buildExport(request);
  need(equal(manifest, rebuilt.manifest), "Current approved inputs differ from export");
  const paths = await walk(directory, "", true);
  need(equal(paths, ["manifest.json", ...manifest.files.map(({ name }) => "files/" + name)].sort()), "Export inventory mismatch");
  for (const { name, sha256, bytes: size } of manifest.files) {
    const actual = await readClosed(path.join(directory, "files", name), fileLimit, true);
    need(hash(actual) === sha256 && actual.length === size, "Changed export bytes");
  }
  return rebuilt;
}
