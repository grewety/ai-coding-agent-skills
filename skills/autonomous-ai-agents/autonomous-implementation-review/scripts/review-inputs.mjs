import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, readSync, realpathSync, statSync } from "node:fs";
import { chmod, lstat, mkdir, opendir, readdir } from "node:fs/promises";
import path from "node:path";
import { readGitText as readText, relocatedPlan, reviewDiff, simpleGitConfig } from "./review-direct-supervisor.mjs";
import { hashBytes as hash, parseStrictJson, privatePath } from "./agent-configuration.mjs";
import { need, object as plain } from "./role-config.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { intentAdrAdopted, planningBudget, planningLayout, validatePlanningInputs, verifyAdrInventory } from "./planning-inventory.mjs";
import { directReviewAdopted, readLowTouchPolicy, readReviewProofLevel, sha256Value as digest } from "./low-touch-policy.mjs";
import { checkExportHostPaths, normalizeTasks, readClosed, safePath, validateRequest, writeClosed,
  readReviewBlobBatch, reviewGitRoots, snapshotGitBytes, withReviewGitSnapshot } from "./worker-handoff.mjs";
import { fixInputValidators, createCandidatePlanExporter, deduplicateAttachments, packetize } from "./orchestration-core.mjs";
import { amendmentRepair, createReviewValidation, fileLimit, maxPackets, scanExport, sha, totalLimit, planningPrefix, absolute, canonical, equal, fields, jsonBytes, relative, replyLimit, separate, text, utf8, uuid, within } from "./review-schemas.mjs";
import { localFixInputs, bytesIn, cacheableGit, changedPathsBetween, exportable, exportPath, reviewManifest,
  testContextEntries, testContextNotices,
  parseReviewDiff, parseReviewTree, parseWorktreeRoots, reviewDiffFilters } from "./run-implementer.mjs";

export { bytesIn, cacheableGit, changedPathsBetween, exportable, exportPath, reviewManifest,
  parseReviewDiff, parseReviewTree, parseWorktreeRoots, reviewDiffFilters };
export { createCandidatePlanExporter, deduplicateAttachments, relocatedPlan, scanExport, packetize };
export { normalizeTasks } from "./worker-handoff.mjs";

export { need, hash, digest, plain, parseStrictJson };
export { planningPrefix, absolute, canonical, equal, fields, jsonBytes, relative, replyLimit, separate, text, utf8, uuid, within };
export { fileLimit, maxPackets, sha, totalLimit };

export function createFixInputValidators(options) {
  return fixInputValidators(git, options);
}

export function amendmentPackage() {
  const sources = ["orchestration-core", "review-schemas", "review-inputs", "review-candidate"];
  return hash(jsonBytes(sources.map(name => hash(readFileSync(new URL("./" + name + ".mjs", import.meta.url))))));
}

export function amendmentPolicy(source) {
  const markers = source.split(/\r?\n/).slice(0, 12).filter(line => line.startsWith("<!-- openspec-charter-amendment:"));
  need(markers.length === 1 && markers[0] === "<!-- openspec-charter-amendment: v1 " + amendmentPackage() + " -->",
    "Missing integrated charter amendment package");
}

export async function readJson(filename, limit = totalLimit, sealed = false) {
  return parseStrictJson(await readClosed(filename, limit, sealed));
}

const regular = (entry) => ["100644", "100755"].includes(entry?.mode);
const gitText = (workspace, ...args) => utf8(git(workspace, ...args));
const commitText = (workspace, commit) => gitText(workspace, "rev-parse", "--verify", commit + "^{commit}");
const gitMarker = (workspace) => path.join(workspace, ".git");
const gitKey = (store, args) => store && `${store}\0${JSON.stringify(args)}`;
const objectOverrides = ["info/grafts", "objects/info/alternates", "objects/info/http-alternates"];

let windowsGitVerification;

function gitDirectoryFromMarker(workspace, marker) {
  const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readText(marker));
  return match ? path.resolve(workspace, match[1]) : null;
}

const statIfPresent = (file) => lstatSync(file, { throwIfNoEntry: false });

// Recheck physical identity and mutable topology before reusing cached objects.
export function inspectLocalStore(workspace) {
  try {
    if (realpathSync(workspace) !== workspace) return null;
    const marker = gitMarker(workspace);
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
    const marker = gitMarker(workspace);
    const directory = lstatSync(marker).isDirectory();
    const dir = directory ? marker : gitDirectoryFromMarker(workspace, marker);
    if (!dir || (!directory && path.resolve(dir, readText(path.join(dir, "gitdir")).trim()) !== marker)) return null;
    const head = readText(path.join(dir, "HEAD"));
    if (!/^(?:ref: refs\/[A-Za-z0-9._/-]+|[a-f0-9]{40})\r?\n$/.test(head) ||
        /\.\.|\/\/|(?:^|\/)\.|\.lock(?:\/|\r?$)|[/.]\r?$/m.test(head)) return null;
    return store;
  } catch { return null; }
}

function reviewBlobs(workspace, entries, limit = fileLimit, eligible = new Set()) {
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
    if (!regular(entry)) continue;
    const bound = eligible.has(entry) ? totalLimit : limit;
    if (found.has(entry.oid)) {
      need(found.get(entry.oid).length <= bound, "Whole-file export limit exceeded");
      continue;
    }
    const bytes = snapshotGitBytes(key(entry.oid));
    if (bytes) {
      need(bytes.length <= bound, "Whole-file export limit exceeded");
      found.set(entry.oid, bytes);
      remaining -= bytes.length;
    } else requests.set(entry.oid, Math.min(requests.get(entry.oid) ?? bound, bound));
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

function gitConfigHash(configFile) {
  const before = lstatSync(configFile, { bigint: true, throwIfNoEntry: false });
  if (!before) return null;
  need(before.isFile(), "Expected a regular Git config");
  let fd;
  try {
    fd = openSync(configFile, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  try {
    const verify = () => {
      const current = fstatSync(fd, { bigint: true });
      need(current.isFile() && current.dev === before.dev && current.ino === before.ino &&
        current.size === before.size && current.mtimeNs === before.mtimeNs && current.ctimeNs === before.ctimeNs,
        "Git config changed during verification");
    };
    verify();
    need(before.size <= 1024n * 1024n, "Git config exceeds 1 MiB");
    const bytes = Buffer.alloc(Number(before.size));
    for (let offset = 0; offset < bytes.length;) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset);
      need(count > 0, "Incomplete Git config read");
      offset += count;
    }
    verify();
    return hash(bytes);
  } finally {
    closeSync(fd);
  }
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
  const configHash = gitConfigHash(path.join(common, "config"));
  return { identity: JSON.stringify([root, gitDir, common, objects, String(dev), String(ino), format, configHash]), format };
}

export async function verifiedGitRoot(workspace, readGit = git) {
  await safePath(workspace);
  await safePath(gitMarker(workspace));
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
  return parseWorktreeRoots(workspace, common, listing, windows);
}

export function tree(workspace, ref, paths = []) {
  const args = ["ls-tree", "-r", "-z", "--full-tree", ref, "--"];
  const store = paths.length && sha(ref) && verifiedStore(workspace);
  const complete = paths.every(name => relative(name) && /^[A-Za-z0-9._/-]+$/.test(name)) &&
    snapshotGitBytes(gitKey(store, args));
  const entries = utf8(complete || git(workspace, ...args, ...paths)).split("\0").filter(Boolean);
  return parseReviewTree(entries, complete, paths);
}

function blob(workspace, entry, name, inventory) {
  need(regular(entry), "Expected regular Git export file");
  const bytes = (inventory ?? reviewBlobs(workspace, [entry])).get(entry.oid);
  need(bytes, "Missing verified Git blob for export path");
  need(bytes.length <= fileLimit, "Whole-file export limit exceeded");
  scanExport(name, bytes);
  return bytes;
}

export function changedEntries(workspace, base, target, oldTree, newTree, change) {
  const options = ["--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%", "--diff-algorithm=myers", "--no-indent-heuristic"];
  const filters = reviewDiffFilters(oldTree, newTree, change);
  const readDiff = (...flags) => utf8(reviewDiff(workspace, ["diff", ...options, ...flags, base, target, "--", ...filters],
    base, target, oldTree, newTree, verifiedStore, git));
  const raw = readDiff("--raw", "-z").split("\0");
  const entries = parseReviewDiff(raw, oldTree, newTree);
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
  const isExactCommit = (commit) => commitText(workspace, commit).trim() === commit;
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
  if (mode === "approach" && (request.snapshot.correction?.amendment || amendmentRepair(request.snapshot.record))) {
    amendmentPolicy(rootContract);
  }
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

const { targetedFixInputs, fixPaths, fixPostimages } = createFixInputValidators({
  planningPrefix, tree, blob, reviewBlobs, normalizeTasks, changedPathsBetween,
});

const addCandidatePlan = createCandidatePlanExporter({ planFiles, relocatedPlan, git, sha, tree, blob });

const localPath = ".agents/skills/review-local/SKILL.md";

// A closed YAML subset and finite convention vocabulary keep repository prose
// from acquiring instruction authority through a nominally allowed section.
const conventions = new Map([
  ["testing", ["table-driven cases", "public API tests", "deterministic fixtures"]],
  ["comments", ["rationale for workarounds", "public API documentation", "invariant comments"]],
  ["logging", ["structured events", "correlation IDs", "redacted fields"]],
  ["domain-style", ["domain terminology", "explicit units", "UTC timestamps"]],
]);

function localCheck(valid, reason) {
  if (!valid) throw Object.assign(new Error("Invalid review-local: " + reason), {
    code: "invalid-review-local", path: localPath, reason,
  });
}

export function validateReviewLocal(name, bytes) {
  localCheck(name === localPath, "noncanonical path");
  localCheck(bytes.length <= 8192, "oversized blob");
  const source = utf8(bytes);
  localCheck(bytes.equals(Buffer.from(source)) && !/\r(?!\n)/.test(source), "invalid encoding");
  const [start, specializes, declaration, end, ...body] = source.replaceAll("\r\n", "\n").split("\n");
  localCheck(start === "---" && end === "---" && specializes === "specializes: autonomous-implementation-review",
    "invalid frontmatter");
  const match = /^categories: \[([a-z-]+(?:, [a-z-]+)*)\]$/.exec(declaration);
  localCheck(match, "expected categories list");
  const categories = match[1].split(", ");
  localCheck(new Set(categories).size === categories.length && categories.every(key => conventions.has(key)),
    "unknown or duplicate category");
  const lines = body.filter(Boolean);
  for (const key of categories) {
    localCheck(lines.shift() === "## " + key, "missing or unexpected section");
    const allowed = new Set(conventions.get(key));
    localCheck(lines[0]?.startsWith("- "), "empty section");
    while (lines[0]?.startsWith("- ")) {
      localCheck(allowed.delete(lines.shift().slice(2)), "forbidden or duplicate convention");
    }
  }
  localCheck(!lines.length, "undeclared section or directive");
  return { path: name, sha256: hash(bytes) };
}

function reviewLocal(workspace, commit, target, addCommon) {
  try {
    const paths = localPath.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/"));
    let oid;
    for (const name of paths) {
      const listing = gitText(workspace, "ls-tree", "-z", "--full-tree", commit, "--", name);
      if (!listing) return;
      const match = /^(\d+) (\w+) ([a-f0-9]+)\t([^\0]+)\0$/.exec(listing);
      localCheck(match && match[4] === name, "ambiguous tree entry");
      const [, mode, type, id] = match;
      if (name === localPath) {
        localCheck(commit !== target, "Cannot load review-local from candidate target");
        localCheck(mode === "100644" && type === "blob", "expected regular blob");
        oid = id;
      } else localCheck(mode === "040000" && type === "tree", "unsafe parent");
    }
    localCheck(Number(gitText(workspace, "cat-file", "-s", oid)) <= 8192, "oversized blob");
    const bytes = reviewBlobs(workspace, [{ mode: "100644", oid }], 8192).get(oid);
    const evidence = validateReviewLocal(localPath, bytes);
    addCommon("diff/review-local.md", bytes);
    return evidence;
  } catch (error) {
    if (error.code === "invalid-review-local") throw error;
    localCheck(false, "unreadable Git evidence");
  }
}

function annotateSection(section, entry) {
  const anchors = [];
  let old, next, oldEnd, newEnd, changed, markerAllowed;
  let preimage = false, postimage = false;
  const complete = () => need(old === undefined || changed && old === oldEnd && next === newEnd,
    "Inconsistent diff hunk");
  const lines = section.split("\n");
  need(lines.pop() === "", "Unterminated diff section");
  const rendered = lines.map(line => {
    if (line.startsWith("@@")) {
      complete();
      need(preimage === postimage, "Incomplete diff hunk metadata");
      const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/.exec(line);
      need(header, "Malformed diff hunk header");
      old = Number(header[1]);
      next = Number(header[3]);
      const removed = Number(header[2] ?? 1);
      const added = Number(header[4] ?? 1);
      need((!removed || old > 0 && entry.status !== "A") && (!added || next > 0 && entry.status !== "D") &&
        (oldEnd === undefined || old >= oldEnd && next >= newEnd), "Invalid diff hunk range");
      oldEnd = old + removed;
      newEnd = next + added;
      need(Number.isSafeInteger(oldEnd) && Number.isSafeInteger(newEnd), "Invalid diff hunk counters");
      markerAllowed = changed = false;
      return line;
    }
    if (old === undefined) {
      if (line.startsWith("--- ") && !preimage) preimage = true;
      else if (line.startsWith("+++ ") && preimage && !postimage) postimage = true;
      else need(!/^[+ -]/.test(line) && !preimage, "Missing diff hunk header");
      return line;
    }
    if (line === "\\ No newline at end of file") {
      need(markerAllowed, "Misplaced no-newline marker");
      markerAllowed = false;
      return line;
    }
    need(/^[+ -]/.test(line), "Malformed diff hunk body");
    markerAllowed = true;
    changed ||= line[0] !== " ";
    const sides = [];
    if (line[0] !== "+") sides.push("OLD:" + old++);
    if (line[0] !== "-") sides.push("NEW:" + next++);
    need(old <= oldEnd && next <= newEnd, "Inconsistent diff hunk counts");
    const token = "[" + sides.join(",") + "]";
    anchors.push(token);
    return token + " " + line;
  });
  complete();
  need(!preimage || old !== undefined, "Missing diff hunk");
  return { patch: rendered.join("\n") + "\n", anchors };
}

export function annotatePacket(part, entries, limit) {
  const sections = part.diff.split(/(?=^diff --git )/m).filter(Boolean);
  need(sections.length === part.units.length, "Missing diff unit");
  const index = new Map();
  const patch = sections.map((section, i) => {
    const unit = part.units[i];
    const entry = entries[unit.file];
    need(entry && hash(section) === unit.sha256, "Diff unit identity mismatch");
    const rendered = annotateSection(section, entry);
    for (const name of entry.paths) {
      if (!index.has(name)) index.set(name, new Set());
      for (const token of rendered.anchors) {
        const side = token.includes("NEW:") ? "target/" : "base/";
        if (name.startsWith(side)) index.get(name).add(token);
      }
    }
    return rendered.patch;
  }).join("");
  need(Buffer.byteLength(patch) <= limit, "Annotated diff exceeds packet limit");
  return { patch, anchorIndex: Object.fromEntries([...index].map(([name, tokens]) => [name, [...tokens]])) };
}

function annotatedPackets(diff, entries, request, files, common, local, remember) {
  const { diffBytes } = request.limits;
  const packets = [];
  let current;
  function fit(previous, section, unit) {
    const raw = (previous?.raw ?? "") + section;
    if (Buffer.byteLength(raw) > diffBytes) return;
    const paths = [...new Set([...(previous?.paths ?? common), ...(unit ? entries[unit.file].paths : [])])];
    if (paths.length + 2 > 96) return;
    const units = [...(previous?.units ?? []), ...(unit ? [unit] : [])];
    const { patch, anchorIndex } = annotatePacket({ diff: raw, units }, entries, Infinity);
    const bytes = Buffer.from(patch);
    if (bytes.length > diffBytes) return;
    const grounding = { diffProtocol: request.diffProtocol, patchSha256: hash(bytes),
      anchorIndex, ...(local && { reviewLocal: local }) };
    const json = jsonBytes(grounding);
    if (bytesIn(files, paths, bytes.length + json.length) > 512 * 1024) return;
    return { raw, paths, units, bytes, json, grounding };
  }
  function flush() {
    need(current, "Whole packet Read budget exceeded");
    need(packets.length < maxPackets, "Diff packet count limit exceeded");
    const prefix = `diff/packet-${packets.length + 1}`;
    const { paths, units, bytes, json, grounding } = current;
    paths.push(remember(prefix + ".json", json), remember(prefix + ".patch", bytes));
    packets.push({ paths: paths.sort(), units, grounding, groundingSha256: hash(json) });
    current = undefined;
  }

  // Reuse raw section validation and identity without applying a raw packet budget.
  const [whole] = packetize(diff, entries, Infinity);
  const sections = diff.split(/(?=^diff --git )/m).filter(Boolean);
  if (!sections.length) current = fit(undefined, "");
  for (const [file, section] of sections.entries()) {
    const combined = fit(current, section, whole.units[file]);
    if (combined) {
      current = combined;
      continue;
    }
    if (current) {
      flush();
      current = fit(undefined, section, whole.units[file]);
      if (current) continue;
    }
    // Validate ranges across boundaries, then take the largest fitting hunk prefix.
    annotateSection(section, entries[file]);
    const [header, ...hunks] = section.split(/(?=^@@ )/m);
    need(hunks.length, "Whole packet Read budget exceeded");
    const parts = [];
    for (let start = 0; start < hunks.length;) {
      let low = start, high = hunks.length;
      while (low < high) {
        const end = Math.ceil((low + high) / 2);
        const fragment = header + hunks.slice(start, end).join("");
        const trial = fit(undefined, fragment, { file, part: parts.length, parts: 0, sha256: hash(fragment) });
        if (trial) {
          current = trial;
          low = end;
        } else high = end - 1;
      }
      need(current, "Annotated diff hunk exceeds packet limit");
      parts.push(current.units[0]);
      start = low;
      if (start < hunks.length) flush();
    }
    for (const unit of parts) unit.parts = parts.length;
  }
  flush();
  return packets;
}

export const buildExport = snapshot(buildReviewExport);

async function buildReviewExport(request) {
  validateReviewRequest(request);
  const { worker: w, standalone, mode, snapshot: s, attachments } = request;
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
  for (const name of Object.keys(attachments).sort()) {
    addCommon("context/" + name, await readApproved(workspace, name, attachments[name]));
  }
  let packets, local, deduplicatedAttachments = [];
  const candidate = mode === "candidate";
  if (candidate) {
    const { base, target, plan, planDigest, prFix, localFix, gates } = s;
    await verifiedGitRoot(workspace);
    for (const commit of [base, target, plan]) {
      need(commitText(workspace, commit).trimEnd() === commit, "Expected exact Git commit");
    }
    for (const ref of [base, plan]) git(workspace, "merge-base", "--is-ancestor", ref, target);
    if (request.diffProtocol) {
      const source = policy ? request.policy.parent : base;
      local = reviewLocal(workspace, source, target, addCommon);
    }
    const [oldTree, newTree, frozenTree] = [base, target, plan].map((ref) => tree(workspace, ref));
    const { diff, entries } = changedEntries(workspace, base, target, oldTree, newTree, custom ? change : undefined);
    const changedPaths = entries.flatMap(({ paths }) => paths);
    const impacted = prFix?.impacted ?? localFix?.impacted ?? [];
    const sourceEntry = (name) => (name.startsWith("base/") ? oldTree : newTree).get(exportPath(name));
    const needed = [...(standalone ? [] : Object.keys(inputs).map(name => frozenTree.get(name))),
      ...changedPaths.map(sourceEntry), ...impacted.map(name => newTree.get(name))];
    const eligible = testContextEntries(entries, oldTree, newTree, s);
    const inventory = reviewBlobs(workspace, needed, fileLimit, eligible);
    if (policy?.intentAdr) verifyAdrInventory(layout, [...frozenTree.keys()], name => {
      const entry = frozenTree.get(name);
      return utf8(blob(workspace, entry, name, inventory.has(entry?.oid) ? inventory : undefined));
    });
    if (!standalone) addCandidatePlan({ request, workspace, change, w, s, frozenTree, newTree, oldTree, common, remember, custom });
    need(hash(diff) === s.diffSha256, "Approved diff hash mismatch");
    if (prFix?.acceptance) targetedFixInputs(request, oldTree, newTree, entries, diff, files)
      .forEach(([name, bytes]) => addCommon(name, bytes));
    if (localFix) {
      const parents = gitText(workspace, "rev-list", "--parents", "-n", "1", target).trim().split(" ");
      localFixInputs(request, oldTree, newTree, entries, diff, files, parents, { fixPaths, fixPostimages, text });
    }
    const notices = testContextNotices({
      entries, diff, eligible, needed, inventory, sourceEntry, totalLimit, annotateSection,
      checkSourcePaths: files => checkExportHostPaths({ files }, [workspace, ...w.evidenceRoots]),
    });
    for (const name of changedPaths) {
      remember(name, notices.get(name) ?? blob(workspace, sourceEntry(name), exportPath(name), inventory));
    }
    for (const name of impacted) {
      need(exportable(name, change), "Excluded PR-fix impacted path");
      addCommon("target/" + name, blob(workspace, newTree.get(name), name, inventory));
    }
    deduplicatedAttachments = deduplicateAttachments(request, files, common);
    const { acceptance, outcome, scope, nonGoals } = w;
    addContext({ base, target, plan, planDigest, acceptance, outcome, scope, nonGoals, gates });
    if (request.diffProtocol) {
      packets = annotatedPackets(diff, entries, request, files, common, local, remember);
    } else packets = packetize(diff, entries, request.limits.diffBytes, (paths, patch) => {
      const assigned = [...new Set([...common, ...paths])];
      return assigned.length < 96 && bytesIn(files, assigned, Buffer.byteLength(patch)) <= 512 * 1024;
    }).map((part, index) => {
      const prefix = `diff/packet-${index + 1}`;
      const paths = new Set([...common, ...part.paths]);
      const packet = { paths: [], units: part.units };
      paths.add(remember(prefix + ".patch", Buffer.from(part.diff)));
      packet.paths = [...paths].sort();
      return packet;
    });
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
    if (s.correction?.amendment || amendmentRepair(s.record)) {
      const amendment = s.correction?.amendment ?? s.record.entries.at(-1).receipt.identity.correction.amendment;
      need(custom && amendment.successorSha256 === hash(jsonBytes({ inputs, modes })),
        "Exported planning inventory differs from the charter amendment");
    }
    addContext({ charter, ledger, goal, binding, budget, cumulativeCycles,
      ...(request.receiptSchemaVersion === 2 ? { correction: s.correction } : {}) });
    packets = [{ paths: common.sort(), units: [] }];
  }
  const result = reviewManifest(request, files, packets, deduplicatedAttachments, custom);
  if (request.diffProtocol) result.manifest.diffProtocol = request.diffProtocol;
  return result;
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
