import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  linkSync,
  mkdirSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  slugPattern, lanes, validCalendarDate, sha256Hex, wikiGitHubHost, wikiGitObjectId, refuse, requireEvidence, githubIdentity,
  wikiClaimFreshness, parseRoster, parseApiResponse, parseWorktrees, validateRuleset,
} from "./wiki-publication-evidence.mjs";
import { parseFrontmatter, upsertField } from "./wiki-help.mjs";

export {
  formatYamlScalar, markdownOutsideCode, parseFrontmatter, parseTrustedApprovers, projectPlaybook, resumeLine,
  upsertField,
} from "./wiki-help.mjs";
export {
  slugPattern, ulidPattern, datePattern, yearMonthPattern, lanes, validCalendarDate, validChangeId,
  matchesBriefIdentity, briefIdClaims, sha256Hex, wikiGitHubHost, wikiGitObjectId, ClaimRefusal, refuse,
  requireEvidence, githubIdentity, wikiClaimFreshness, operatorHandle, parseRoster, parseApiResponse,
  parseWorktrees, validateRuleset,
} from "./wiki-publication-evidence.mjs";

export const laneTitle = { now: "Now", next: "Next", later: "Later", parked: "Parked", contributed: "Contributed" };
export const wikiSubcommands = ["local-config", "fleet-status", "train-pause", "train-resume", "inbox-submit", "inbox-drain", "broadcast-release", "init", "project-add", "upgrade", "env-probe", "brief-new", "brief-claim",
  "brief-review-hash", "brief-review-record", "brief-audit", "brief-drop", "brief-reprioritize", "brief-move", "brief-ship", "issue-intake", "log-new", "runtime-state", "view", "context", "pitfalls", "recap", "reconcile", "overlap-check", "wave-plan", "budget-status", "circuit-record", "circuit-reset", "retro-note", "wave-recap", "heartbeat", "portfolio-digest", "skill-doctor", "doctor"];
export const issueBodyHashPattern = /^[a-f0-9]{64}$/;
export const pitfallsPath = "runbooks/pitfalls.md";

const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";

export function standaloneRoots(project, { paths, windows, get, absolute, home }) {
  const profile = get("USERPROFILE") ?? home;
  const join = (...parts) => paths.join(...parts);
  const namespace = (base, ...suffix) => absolute(base) ? join(base, "openspec-delivery", project, ...suffix) : null;
  const defaultRoot = (xdg, fallback, ...suffix) => absolute(get(xdg)) ? namespace(get(xdg)) : namespace(fallback, ...suffix);
  const local = get("LOCALAPPDATA") ?? join(profile, "AppData", "Local");
  const configRoot = defaultRoot("XDG_CONFIG_HOME", windows ?
    get("APPDATA") ?? join(profile, "AppData", "Roaming") : join(home, ".config"));
  const recordsRoot = windows ? defaultRoot("XDG_STATE_HOME", local, "state") :
    defaultRoot("XDG_STATE_HOME", join(home, ".local", "state"));
  const cacheDefault = windows ? defaultRoot("XDG_CACHE_HOME", local, "cache") : defaultRoot("XDG_CACHE_HOME", join(home, ".cache"));
  const override = (key, fallback) => {
    const value = get(key) || fallback;
    return absolute(value) ? paths.normalize(value) : null;
  };
  const cache = override("OPENSPEC_DELIVERY_CACHE_ROOT", cacheDefault);
  return {
    configRoot: override("OPENSPEC_DELIVERY_CONFIG_ROOT", configRoot),
    recordsRoot: override("OPENSPEC_DELIVERY_RECORDS_ROOT", recordsRoot),
    worktreesRoot: cache ? join(cache, "worktrees") : null,
  };
}

export function vaultRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
}

// Crockford ULID, same widths as change-name.mjs: 48-bit time, 80-bit entropy.
export function generateChangeId(slug, timestamp = Date.now(), entropy = randomBytes(10)) {
  if (!slugPattern.test(slug) || slug.length > 173 || slug === "archive" || slug === "shipped" || lanes.includes(slug)) {
    throw new Error("Expected a lowercase kebab-case slug of 1-173 characters");
  }
  if (!Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp > 0xffffffffffff) {
    throw new Error("Invalid ULID timestamp");
  }
  if (!(entropy instanceof Uint8Array) || entropy.length !== 10) {
    throw new Error("ULID entropy must contain 10 bytes");
  }
  let randomness = 0n;
  for (const byte of entropy) randomness = (randomness << 8n) | BigInt(byte);
  return `${slug}-${encode(BigInt(timestamp), 10)}${encode(randomness, 16)}`;
}

function encode(value, length) {
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result = alphabet[Number(value & 31n)] + result;
    value >>= 5n;
  }
  return result;
}

export function readText(file) {
  return readFileSync(file, "utf8");
}

// Replace only the selected scalar lines. Preserve mixed line endings, BOM and the exact body.
export function rewriteHeader(bytes, fields, format = String) {
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const lines = text.split(/(?<=\n)/);
  let close = lines.findIndex((line, i) => i > 0 && /^---[ \t]*(?:\r?\n)?$/.test(line));
  if (close < 0) throw new Error("Missing frontmatter");
  const newline = lines[0].endsWith("\r\n") ? "\r\n" : "\n";
  for (const [key, value] of Object.entries(fields)) {
    const pos = lines.findIndex((line, i) => i < close && line.split(":", 1)[0].trimEnd() === key);
    const line = key + ": " + format(value);
    if (pos === -1) {
      lines.splice(close, 0, line + newline);
      close++;
    } else {
      lines[pos] = line + (lines[pos].endsWith("\r\n") ? "\r\n" : "\n");
    }
  }
  const updated = lines.join("");
  parseFrontmatter(updated);
  return Buffer.from(updated);
}

function regularIdentity(stat) {
  if (!stat.isFile()) throw new Error("Expected a regular brief file");
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}

export function readBoundedRegular(file, maximum) {
  return fileSnapshot(file, maximum).bytes;
}

function readSnapshotBytes(fd, size) {
  const buffer = Buffer.alloc(size + 1);
  let length = 0;
  while (length < buffer.length) {
    const read = readSync(fd, buffer, length, buffer.length - length, null);
    if (!read) break;
    length += read;
  }
  if (length !== size) throw new Error("File size changed while reading");
  return buffer.subarray(0, length);
}

export function fileSnapshot(file, maximum = Infinity) {
  const initial = lstatSync(file, {bigint: true});
  const identity = regularIdentity(initial);
  if (Number(initial.size) > maximum) throw new Error("File exceeds read limit");
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (regularIdentity(fstatSync(fd, {bigint: true})) !== identity) throw new Error("Brief source identity changed");
    const bytes = maximum === Infinity ? readFileSync(fd) : readSnapshotBytes(fd, Number(initial.size));
    if (regularIdentity(fstatSync(fd, {bigint: true})) !== identity ||
        regularIdentity(lstatSync(file, {bigint: true})) !== identity) throw new Error("Brief source identity changed");
    return { identity, digest: sha256Hex(bytes), bytes };
  } finally { closeSync(fd); }
}

export function assertFileSnapshot(file, prior) {
  const current = fileSnapshot(file);
  if (current.identity !== prior.identity || current.digest !== prior.digest) throw new Error("Brief source identity or content changed");
}

function stagedSnapshot(file) {
  const stat = lstatSync(file, {bigint: true});
  regularIdentity(stat);
  return {dev:stat.dev, ino:stat.ino, digest:sha256Hex(readFileSync(file))};
}

const WIN_RENAME_ERROR_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);

export function sleepSync(ms) {
  if (ms <= 0) return;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function renameWithRetry(
  from,
  to,
  {
    platform = process.platform,
    renameImpl = renameSync,
    unlinkImpl = unlinkSync,
    sleepImpl = sleepSync,
    maxRetries = 5,
    baseDelayMs = 15,
    cleanupSource = true,
    beforeAttempt = () => {},
  } = {},
) {
  let attempt = 0;
  while (true) {
    try {
      beforeAttempt();
      renameImpl(from, to);
      return;
    } catch (error) {
      const transientWinLock = platform === "win32" && WIN_RENAME_ERROR_CODES.has(error?.code);
      if (!transientWinLock || attempt >= maxRetries) {
        try {
          if (cleanupSource) unlinkImpl(from);
        } catch {
          // Ignore cleanup errors when temporary file was already moved/removed.
        }
        throw error;
      }
      attempt += 1;
      sleepImpl(baseDelayMs * attempt);
    }
  }
}

export function atomicWrite(file, content, options) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${randomBytes(12).toString("hex")}.tmp`);
  writeFileSync(tmp, Buffer.isBuffer(content) || content.endsWith("\n") ? content : `${content}\n`, { flag: "wx" });
  const staged = options?.captureIdentity ? stagedSnapshot(tmp) : null;
  if (options?.createOnly) {
    try { linkSync(tmp, file); }
    finally { unlinkSync(tmp); }
  } else {
    renameWithRetry(tmp, file, options);
  }
  if (staged) {
    const published = fileSnapshot(file);
    const current = lstatSync(file, {bigint: true});
    if (current.dev !== staged.dev || current.ino !== staged.ino || published.digest !== staged.digest ||
        regularIdentity(current) !== published.identity) throw new Error("Staged brief ownership changed during write");
    return published;
  }
}

function validUpstreamRepository(repo) {
  return typeof repo === "string" && /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_.-]{1,100}$/i.test(repo) &&
    !/\/\.{1,2}$/.test(repo);
}

export function mergeTarget(data) {
  const { merge_authority: authority = "operator", upstream_repository: repo, upstream_branch: branch } = data;
  if (authority === "operator" && repo === undefined && branch === undefined) return null;
  if (authority !== "external") throw new Error("Upstream fields require merge_authority: external");
  const fork = data.repo ?? data.repository;
  if (!validUpstreamRepository(repo) || !fork || repo.toLowerCase() === fork.toLowerCase()) {
    throw new Error("Expected a distinct upstream_repository (owner/name)");
  }
  if (branch !== undefined && (typeof branch !== "string" || !/^[a-z0-9_][a-z0-9._/-]*$/i.test(branch) ||
      branch.includes("..") || branch.split("/").some(part => !part || /^\.|\.$|\.lock$/.test(part)) || branch === "HEAD")) {
    throw new Error("Invalid upstream_branch");
  }
  return { repo, branch };
}

export function validateContribution(data, lane, target) {
  const waiting = lane === "contributed";
  if (!waiting && data.status === "contributed") {
    throw new Error("Move active submissions to briefs/contributed with external authority. See references/bootstrap-and-migration.md#add-the-contribution-lane");
  }
  const historical = lane === "parked" && data.status === "parked" && Object.hasOwn(data, "upstream_pr");
  if (waiting || Object.hasOwn(data, "upstream_pr")) {
    const match = typeof data.upstream_pr === "string" && /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/([1-9]\d*)$/.exec(data.upstream_pr);
    const repository = match?.[1];
    const allowed = target ? repository?.toLowerCase() === target.repo.toLowerCase() :
      historical && validUpstreamRepository(repository);
    if (!allowed || !Number.isSafeInteger(Number(match[2])) ||
        !["now", "parked", "contributed", "shipped"].includes(lane)) {
      throw new Error(historical && !target ? "Expected a GitHub pull request URL for historical upstream_pr" :
        "Expected an external upstream_pr matching upstream_repository in an eligible lane");
    }
  }
  if (waiting) {
    if (data.status !== "contributed" || !validCalendarDate(data.contributed_date) ||
        typeof data.contributed_commit !== "string" || !/^[a-f0-9]{40}$/i.test(data.contributed_commit) || /^0+$/.test(data.contributed_commit)) {
      throw new Error("Expected status contributed, valid contributed_date and full contributed_commit SHA");
    }
  } else if (!historical && (Object.hasOwn(data, "contributed_date") || Object.hasOwn(data, "contributed_commit"))) {
    throw new Error("Contribution status, date and commit belong only in briefs/contributed");
  }
}

export function projectRepository(data, project) {
  const repo = data.repo ?? data.repository ?? null;
  if ((data.repo && data.repository && data.repo !== data.repository) || (data.project_key && data.project_key !== project)) throw new Error("Contradictory project identity");
  return repo;
}

export function safeVaultPath(root, relative) {
  assertUnlinkedPath(root);
  const canonicalRoot = realpathSync.native(root);
  if ((process.platform !== "win32" && !sameNativePath(canonicalRoot, root)) || path.isAbsolute(relative) || relative.split(/[\\/]/).some((part) => !part || part === "." || part === "..")) throw new Error("Unsafe vault path");
  // Callers construct relative paths from the original root, which may use an unlinked Windows alias.
  let current = path.resolve(root);
  for (const part of relative.split(/[\\/]/)) {
    current = path.join(current, part);
    try { if (lstatSync(current).isSymbolicLink()) throw Object.assign(new Error("Symbolic link in vault path"), { code: "WIKI_SYMLINK" }); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return current;
}

export function nativePathKey(value, paths = path) {
  const canonical = paths.resolve(value);
  return paths === path.win32 ? canonical.replace(/^[a-z](?=:)/,(drive)=>drive.toUpperCase()) : canonical;
}

export function assertUnlinkedPath(absolute, paths = path, lstat = lstatSync) {
  if (!paths.isAbsolute(absolute) || absolute.split(paths === path.win32 ? /[/\\]/ : "/")
    .some((part)=>part==="."||part==="..")) {
    throw Object.assign(new Error("Expected an absolute path without traversal"), { code: "WIKI_INVALID_PATH" });
  }
  const resolved=paths.resolve(absolute);
  const root=paths.parse(resolved).root;
  let current=root;
  for (const component of ["",...resolved.slice(root.length).split(paths.sep).filter(Boolean)]) {
    current=paths.join(current,component);
    if (lstat(current).isSymbolicLink()) {
      throw Object.assign(new Error("Symbolic link or junction in checkout path"),{code:"WIKI_SYMLINK"});
    }
  }
}

export function sameNativePath(left, right, paths = path) {
  return typeof left === "string" && typeof right === "string" && nativePathKey(left, paths) === nativePathKey(right, paths);
}

export function moveFile(root, from, to, options) {
  safeVaultPath(root, path.relative(root, from));
  safeVaultPath(root, path.relative(root, to));
  if (sameNativePath(from, to)) return;
  if (existsSync(to)) throw new Error(`Destination already exists: ${path.relative(root, to)}`);
  mkdirSync(path.dirname(to), { recursive: true });
  const relFrom = path.relative(root, from);
  const relTo = path.relative(root, to);
  const source = options?.source ?? fileSnapshot(from);
  const beforeAttempt = () => {
    options?.beforeAttempt?.();
    safeVaultPath(root, relFrom);
    safeVaultPath(root, relTo);
    assertFileSnapshot(from, source);
    if (existsSync(to)) throw new Error(`Destination already exists: ${relTo}`);
  };
  const tracked = git(root, ["ls-files", "--error-unmatch", "--", relFrom], { allowFailure: true });
  if (tracked.status === 0) {
    beforeAttempt();
    git(root, ["mv", "--", relFrom, relTo]);
    return;
  }
  renameWithRetry(from, to, {
    ...options,
    cleanupSource: false,
    beforeAttempt,
  });
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

export function withLock(root, fn) {
  const lock = path.join(root, ".wiki.lock");
  let fd;
  try {
    fd = openSync(lock, "wx");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    if (lstatSync(lock).isSymbolicLink()) throw new Error("Unsafe wiki lock");
    const pid = Number(readText(lock));
    if (!Number.isInteger(pid) || pid <= 0 || pidAlive(pid)) {
      throw new Error("Another wiki mutation holds .wiki.lock");
    }
    unlinkSync(lock);
    fd = openSync(lock, "wx");
  }
  try {
    writeFileSync(fd, String(process.pid));
    return fn();
  } finally {
    closeSync(fd);
    try {
      unlinkSync(lock);
    } catch {
      // The lock is already gone if the process was interrupted after rename.
    }
  }
}

export function localGitEnv() {
  // Wiki Git callers inspect or edit local state. GitHub operations use gh separately.
  return { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" };
}

export function git(cwd, args, { allowFailure = false, maxBuffer = 1024 * 1024, env } = {}) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer, env: { ...localGitEnv(), ...env }, stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    throw new Error((result.stderr || result.stdout || `git ${args.join(" ")} failed`).trim());
  }
  return result;
}

export function scannedFiles(root) {
  // Staged metadata adds up to 74 bytes to each filename record, including
  // SHA-256 object IDs. Preserve the old filename inventory's 1 MiB capacity.
  const index = git(root, ["ls-files", "-z", "--stage"], { maxBuffer: 64 * 1024 * 1024 }).stdout.split("\0").filter(Boolean);
  const others = git(root, ["ls-files", "-z", "--others", "--exclude-standard"]).stdout.split("\0").filter(Boolean);
  const files = new Set(others);
  const indexedSymlinks = new Set();
  for (const entry of index) {
    const file = entry.slice(entry.indexOf("\t") + 1);
    files.add(file);
    if (entry.startsWith("120000 ")) indexedSymlinks.add(file);
  }
  return { files: [...files].sort(), indexedSymlinks };
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function monthUtc(date = todayUtc()) {
  return date.slice(0, 7);
}

export function nextPromotionPolicy(profile) {
  if (!Object.hasOwn(profile, "next_promotion_policy")) {
    return { nextPromotionPolicy: "concurrent", source: "default" };
  }
  const value = profile.next_promotion_policy;
  if (value !== "concurrent" && value !== "after-wave") {
    throw new Error("next_promotion_policy must be concurrent or after-wave");
  }
  return { nextPromotionPolicy: value, source: "PROJECT.md" };
}

export function projectNames(root, onInvalid = (name) => { throw new Error(`Invalid project directory name: ${name}`); }) {
  const base = safeVaultPath(root, "projects");
  try {
    return readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .filter((name) => {
        if (slugPattern.test(name)) return true;
        onInvalid(name);
        return false;
      })
      .sort();
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

const gitPathTerminator = process.platform === "win32" ? /\r?\n$/ : /\n$/;

export function gitAbsolutePath(root, option) {
  const result = git(root, ["rev-parse", "--path-format=absolute", option], { allowFailure: true });
  if (result.status !== 0) return null;
  const observed=result.stdout.replace(gitPathTerminator,"");
  assertUnlinkedPath(observed);
  return realpathSync(observed);
}

export function gitCheckoutPaths(root) {
  const result = git(root, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir",
    "--absolute-git-dir"], { allowFailure: true });
  if (result.status !== 0) return null;
  const names = result.stdout.replace(gitPathTerminator, "").split(/\r?\n/);
  if (names.length > 3) {
    // POSIX checkout paths can contain newlines. Preserve single-field readback there.
    const top = gitAbsolutePath(root, "--show-toplevel");
    const common = gitAbsolutePath(root, "--git-common-dir");
    const directory = gitAbsolutePath(root, "--absolute-git-dir");
    return top && common && directory ? { top, common, directory } : null;
  }
  if (names.length !== 3 || names.some((name) => !path.isAbsolute(name))) return null;
  const [top, common, directory] = names.map((name) => {
    assertUnlinkedPath(name);
    return realpathSync(name);
  });
  return { top, common, directory };
}

export function verifyRegisteredWorktree(wt, common, { checkoutPaths, primaryStatus = false } = {}) {
  if (wt.prunable) return null;
  try {
    assertUnlinkedPath(wt.path);
    const root = path.resolve(wt.path);
    const observed = checkoutPaths ?? gitCheckoutPaths(root);
    if (!observed || !sameNativePath(realpathSync(root), root) || !sameNativePath(observed.top, root) ||
        !sameNativePath(observed.common, common)) return null;
    if (lstatSync(path.join(root, ".git")).isSymbolicLink()) return null;
    const { directory } = observed;
    if (wt.isPrimary ? !sameNativePath(directory, common) : !directory || !sameNativePath(path.dirname(directory), path.join(common, "worktrees"))) return null;
    if (!wt.isPrimary) {
      const registration = path.join(directory, "gitdir");
      if (!lstatSync(registration).isFile()) return null;
      const pointer = readText(registration).replace(gitPathTerminator, "");
      if (!sameNativePath(path.resolve(directory, pointer), path.join(root, ".git"))) return null;
    }
    if (primaryStatus && wt.isPrimary && wt.head && wt.branch) {
      const status = git(root, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v2",
        "--branch", "--untracked-files=all", "--ignore-submodules=none"], { allowFailure: true });
      if (status.status !== 0) return null;
      const [oid, branch, ...entries] = status.stdout.trimEnd().split(/\r?\n/);
      if (oid !== `# branch.oid ${wt.head}` || branch !== `# branch.head ${wt.branch}`) return null;
      return { head: wt.head, dirty: entries.some((entry) => !entry.startsWith("# ")) };
    }
    const branchResult = git(root, ["symbolic-ref", "--quiet", "HEAD"], { allowFailure: true });
    if (branchResult.status !== 0 && branchResult.status !== 1) return null;
    const branch = branchResult.status === 0 ? branchResult.stdout.trim().replace(/^refs\/heads\//, "") : null;
    if (branch !== wt.branch) return null;
    const headResult = git(root, ["rev-parse", "--verify", "HEAD"], { allowFailure: true });
    const head = headResult.status === 0 ? headResult.stdout.trim() : null;
    if (head !== wt.head || (head === null && !wt.branch)) return null;
    return { head };
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  }
}

export function observeRegisteredWorktree(wt, common) {
  const identity = verifyRegisteredWorktree(wt, common);
  if (!identity) return null;
  const status = git(wt.path, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain", "--untracked-files=all"], { allowFailure: true });
  return status.status === 0 ? { ...identity, flag: status.stdout.trim() ? "dirty" : "clean" } : null;
}

export function discoverWorktrees(repoRoot) {
  const res = git(repoRoot, ["worktree", "list", "--porcelain", "-z"], { allowFailure: true });
  if (res.status !== 0) throw new Error("Worktree inventory unavailable");
  return parseWorktrees(res.stdout);
}

export function decodePages(stdout) {
  const pages = [];
  let start, depth = 0, quoted = false;
  for (let i = 0; i < stdout.length; i++) {
    const char = stdout[i];
    if (!depth) {
      if (" \t\r\n".includes(char)) continue;
      if (char !== "[") throw new SyntaxError("Expected a GitHub page array");
      start = i;
    }
    if (quoted && char === "\\") i++;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === "[") depth++;
    else if (!quoted && char === "]" && --depth === 0) {
      pages.push(JSON.parse(stdout.slice(start, i + 1)));
    }
  }
  if (depth) throw new SyntaxError("Incomplete GitHub page");
  // A lone [] is one empty page. Only unwrap a nonempty collection of pages.
  if (pages.length === 1 && pages[0].some(Array.isArray)) {
    if (!pages[0].every(Array.isArray)) throw new SyntaxError("Invalid GitHub page collection");
    return pages[0];
  }
  return pages;
}

export function apiResponse(host, endpoint, { pages = false, missing = false } = {}) {
  requireEvidence(wikiGitHubHost.test(host), "Unsupported GitHub host");
  const args = ["api", "--hostname", host, "--method", "GET"];
  if (pages) args.push("--paginate");
  else args.push("--include");
  const response = spawnSync("gh", [...args, endpoint], {
    encoding: "utf8", timeout: 30_000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" },
  });
  if (!pages) return parseApiResponse(response, false, missing);
  requireEvidence(!response.error && response.status === 0, "GitHub evidence is unavailable");
  let decoded;
  try {
    decoded = decodePages(response.stdout);
  } catch {
    refuse("pending-unverifiable", "GitHub returned incomplete evidence");
  }
  requireEvidence(decoded.length > 0, "GitHub returned no evidence pages");
  return { data: decoded.flat(), time: null };
}

export function githubClaimProtection({ host, repository }, api = apiResponse) {
  const base = "repos/" + repository;
  const read = (suffix) => {
    try { return api(host, base + suffix); }
    catch (error) {
      if (error.result) throw error;
      refuse("pending-unverifiable", "GitHub protection evidence is unavailable");
    }
  };
  const { data: branch, time } = read("/branches/claims");
  requireEvidence(branch?.name === "claims" && branch.protected === true && wikiGitObjectId.test(branch.commit?.sha), "Claims branch is not verified as protected");
  const effective = read("/rules/branches/claims").data;
  const types = ["deletion", "non_fast_forward"];
  requireEvidence(Array.isArray(effective) && effective.length >= types.length &&
    types.every((type) => effective.some((row) => row?.type === type)) &&
    effective.every((row) => types.includes(row?.type) && row.ruleset_source_type === "Repository" &&
      Number.isSafeInteger(row.ruleset_id) && row.ruleset_id > 0),
  "Exact append-only branch rules could not be verified");
  for (const id of new Set(effective.map((row) => row.ruleset_id))) {
    const rule = read("/rulesets/" + id).data;
    validateRuleset(rule, id, types, effective);
  }
  if (branch.protection?.enabled !== false) {
    const classic = read("/branches/claims/protection").data;
    requireEvidence(typeof classic?.url === "string" &&
      classic.url.toLowerCase().endsWith("/" + base.toLowerCase() + "/branches/claims/protection") &&
      typeof classic.enforce_admins?.enabled === "boolean" &&
      classic.required_status_checks == null && classic.required_pull_request_reviews == null,
    "Classic branch protection requirements are unverifiable");
  }
  return { oid: branch.commit.sha, time };
}

export const wikiClaimBranch = "refs/heads/claims";
export function privateFile(directory, name) {
  const file = path.join(directory, name);
  try {
    assertUnlinkedPath(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  return file;
}

export function readPrivate(directory, name) {
  const file = privateFile(directory, name);
  if (!existsSync(file)) return null;
  const stat = lstatSync(file);
  requireEvidence(stat.isFile() && stat.size <= 1024 * 1024, "Invalid local claim evidence");
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    refuse("pending-unverifiable", "Unreadable local claim evidence");
  }
}

export function savePrivate(directory, name, value) {
  atomicWrite(privateFile(directory, name), JSON.stringify(value));
}

export function gitValue(root, args) {
  const result = git(root, args, { allowFailure: true });
  return result.status === 0 ? result.stdout.trim() : null;
}

export function runGit(root, args, env, input) {
  return spawnSync("git", args, { cwd: root, env, input, encoding: "utf8", timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
}

function networkGit(root, args, allowFile = false) {
  const env = {
    ...localGitEnv(), GIT_ALLOW_PROTOCOL: allowFile ? "file" : "https:ssh",
    GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "Never", LC_ALL: "C",
  };
  return runGit(root, args, env);
}

function checkClock(remoteTime, now, override) {
  if (!Number.isFinite(remoteTime)) {
    requireEvidence(override === true, "Remote clock is unavailable; an explicit clock override is required");
  } else {
    requireEvidence(Math.abs(now - remoteTime) <= wikiClaimFreshness, "Remote clock exceeds the 15 minute skew tolerance");
  }
}

export function openLedger(root, fixture = {}) {
  const top = gitValue(root, ["rev-parse", "--show-toplevel"]);
  requireEvidence(top && sameNativePath(realpathSync.native(top), realpathSync.native(root)), "Wiki claims require the canonical vault root");
  const common = gitValue(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  requireEvidence(common && path.isAbsolute(common), "Git common directory is unavailable");
  assertUnlinkedPath(common);
  const configuredRemote = gitValue(root, ["config", "--get-all", "wiki.claimRemote"]);
  const remote = configuredRemote ?? "origin";
  requireEvidence(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(remote), "Invalid canonical claim remote");
  const fetchUrl = gitValue(root, ["remote", "get-url", "--all", remote]);
  const pushUrl = gitValue(root, ["remote", "get-url", "--all", "--push", remote]);
  const identity = githubIdentity(fetchUrl);
  const pushIdentity = githubIdentity(pushUrl);
  if (!fixture.protection) {
    requireEvidence(identity && pushIdentity && identity.host === pushIdentity.host &&
      identity.repository === pushIdentity.repository, "Canonical fetch and push must name the same GitHub repository");
  } else {
    requireEvidence(fetchUrl && fetchUrl === pushUrl && !/[\r\n]/.test(fetchUrl), "Fixture remotes must match");
  }
  const key = sha256Hex(identity ? identity.host + "/" + identity.repository : fetchUrl).slice(0, 40);
  const directory = privateFile(realpathSync.native(common), path.join("wiki-claims", key));
  const namespace = "refs/wiki-claims/" + key;
  return { root, remote, identity, directory, namespace, fixture,
    gitValue, readPrivate, savePrivate,
    now: fixture.now ?? Date.now, api: fixture.api ?? apiResponse,
    network: (args) => args[0] === "push" && fixture.protection && fixture.push
      ? fixture.push(args) : networkGit(root, args, Boolean(fixture.protection)),
  };
}

export function readSnapshot(ledger, { fresh = true } = {}) {
  const data = readPrivate(ledger.directory, "snapshot.json");
  requireEvidence(data?.schema === 1 && wikiGitObjectId.test(data.oid) && wikiGitObjectId.test(data.sharedOid) &&
    Number.isFinite(data.observedAt) && (!fresh || Math.abs(ledger.now() - data.observedAt) <= wikiClaimFreshness) &&
    gitValue(ledger.root, ["rev-parse", "--verify", ledger.namespace + "/mirror"]) === data.oid &&
    gitValue(ledger.root, ["rev-parse", "--verify", ledger.namespace + "/main"]) === data.sharedOid,
  "Claim mirror or shared-branch observation is missing or stale");
  return data;
}

export function observeProtection(ledger, options) {
  const protection = ledger.fixture.protection
    ? ledger.fixture.protection(ledger)
    : githubClaimProtection(ledger.identity, ledger.api);
  requireEvidence(protection && wikiGitObjectId.test(protection.oid), "Protection of the claim ledger is unverifiable");
  checkClock(protection.time, ledger.now(), options["clock-override"]);
  return protection;
}

export function onlineSnapshot(ledger, options) {
  const existing = readPrivate(ledger.directory, "snapshot.json");
  let protection = observeProtection(ledger, options);
  const branch = ledger.fixture.defaultBranch ?? ledger.api(ledger.identity.host, "repos/" + ledger.identity.repository).data?.default_branch;
  requireEvidence(typeof branch === "string" && branch.length > 0 &&
    gitValue(ledger.root, ["check-ref-format", "refs/heads/" + branch]) !== null, "Canonical default branch is unverifiable");
  const incoming = ledger.namespace + "/incoming";
  const shared = ledger.namespace + "/incoming-main";
  const result = ledger.network(["fetch", "--no-write-fetch-head", "--no-tags", "--no-recurse-submodules", "--refmap=", "--",
    ledger.remote, "+" + wikiClaimBranch + ":" + incoming, "+refs/heads/" + branch + ":" + shared]);
  requireEvidence(result.status === 0, "Claim or default branch fetch failed");
  const tip = gitValue(ledger.root, ["rev-parse", "--verify", incoming]);
  const sharedOid = gitValue(ledger.root, ["rev-parse", "--verify", shared]);
  if (tip !== protection.oid) protection = observeProtection(ledger, options);
  requireEvidence(wikiGitObjectId.test(tip) && wikiGitObjectId.test(sharedOid) && tip === protection.oid, "Claim branch moved during protection readback");
  if (existing?.oid && (!wikiGitObjectId.test(existing.oid) || !isAncestor(ledger.root, existing.oid, tip))) {
    refuse("claim-lost", "Claim ledger was rewound or replaced");
  }
  // Pin both verified objects before making the common snapshot visible.
  git(ledger.root, ["update-ref", ledger.namespace + "/mirror", tip]);
  git(ledger.root, ["update-ref", ledger.namespace + "/main", sharedOid]);
  const snapshot = {
    schema: 1, oid: tip, sharedOid, observedAt: ledger.now(),
    remoteTime: Number.isFinite(protection.time) ? protection.time : null,
    clockOverride: !Number.isFinite(protection.time) && options["clock-override"] === true,
  };
  savePrivate(ledger.directory, "snapshot.json", snapshot);
  return snapshot;
}

export function withLedgerLock(ledger, callback) {
  mkdirSync(ledger.directory, { recursive: true, mode: 0o700 });
  assertUnlinkedPath(ledger.directory);
  return withLock(ledger.directory, callback);
}

export function claimSnapshot(root, options = {}, fixture) {
  const ledger = openLedger(root, fixture);
  const snapshot = options.online
    ? withLedgerLock(ledger, () => onlineSnapshot(ledger, options))
    : readSnapshot(ledger);
  return { ledger, snapshot };
}

export function isAncestor(root, base, tip) {
  const { status } = git(root, ["merge-base", "--is-ancestor", base, tip], { allowFailure: true });
  requireEvidence(status === 0 || status === 1, "Git ancestry is unverifiable");
  return status === 0;
}

export function treeEntries(root, oid, prefix) {
  const listing = git(root, ["ls-tree", "-r", "-z", "--full-tree", oid, "--", prefix], { maxBuffer: 16 * 1024 * 1024 });
  return listing.stdout.split("\0").filter(Boolean).map((line) => {
    const match = /^([0-7]{6}) (blob|commit) ([a-f0-9]+)\t([^\0]+)$/.exec(line);
    requireEvidence(match && wikiGitObjectId.test(match[3]), "Unverifiable Git tree entry");
    return { mode: match[1], oid: match[3], file: match[4] };
  });
}

const repositoryName = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function requireCard(options, expected) {
  if (options.confirm !== true || !options.card) refuse("needs-operator-card", "Generate and explicitly confirm a current operator card");
  const file = path.resolve(options.card);
  assertUnlinkedPath(file);
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size > 64 * 1024) refuse("needs-operator-card", "Operator card is missing or invalid");
  let card;
  try {
    card = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    refuse("needs-operator-card", "Operator card is unreadable");
  }
  if (JSON.stringify(card) !== JSON.stringify(expected)) refuse("needs-operator-card", "Operator card is stale or mismatched");
}


export function targetProject(ledger, snapshot, project, { allowFirstRoster = false } = {}) {
  requireEvidence(slugPattern.test(project ?? ""), "Invalid project");
  const prefix = "projects/" + project;
  const file = prefix + "/PROJECT.md";
  const entries = treeEntries(ledger.root, snapshot.sharedOid, file);
  let sharedProfile = null;
  if (entries.length || !allowFirstRoster) {
    requireEvidence(entries.length === 1 && entries[0].file === file && entries[0].mode === "100644",
      "Canonical project profile is unverified");
    sharedProfile = git(ledger.root, ["cat-file", "blob", entries[0].oid]).stdout;
  }
  const base = sharedProfile ?? fileSnapshot(safeVaultPath(ledger.root, file)).bytes.toString("utf8");
  const { data } = parseFrontmatter(base);
  requireEvidence(data.project_key === undefined || data.project_key === project, "Wrong project identity");
  const repository = projectRepository(data, project);
  const host = data.repository_host ?? "github.com";
  requireEvidence(repositoryName.test(repository ?? "") && wikiGitHubHost.test(host), "Target repository identity is unverified");
  const roster = allowFirstRoster && (sharedProfile === null || !Object.hasOwn(data, "owners"))
    ? null : parseRoster(data.owners);
  return { prefix, repository, target: mergeTarget(data), host, project, roster, file, sharedProfile, base };
}

export function selectedOperator(project, options) {
  const owner = options.owner ?? process.env.WIKI_OPERATOR;
  if (!project.roster?.has(owner)) refuse("owner-mismatch", "Operator must match a handle on the shared roster");
  return owner;
}

export function rosterEdit({ snapshot, project }, options, owners, confirmed) {
  const proposedRoster = parseRoster(owners);
  const operator = project.roster ? selectedOperator(project, options) :
    options.owner ?? process.env.WIKI_OPERATOR ?? confirmed?.operator;
  if (!project.roster && !proposedRoster.has(operator)) {
    refuse("owner-mismatch", "The first roster must include the confirming operator");
  }
  const normalized = project.base.replace(/\r\n/g, "\n");
  const end = normalized.indexOf("\n---\n", 4) + 5;
  requireEvidence(normalized.startsWith("---\n") && end > 4, "Project profile frontmatter is missing");
  const listedOwners = [...proposedRoster].join(",");
  const proposed = upsertField(normalized.slice(0, end), "owners", listedOwners) + normalized.slice(end);
  const card = {
    schema: 1, operation: "roster", project: project.project, operator,
    ledger_oid: snapshot.oid, shared_oid: snapshot.sharedOid,
    profile_sha256: project.sharedProfile === null ? "absent" : sha256Hex(project.sharedProfile),
    owners: listedOwners,
  };
  if (project.sharedProfile === null) card.proposed_profile_sha256 = sha256Hex(proposed);
  return { card, proposed };
}

export function runRosterAction(context, action, options) {
  const { ledger, snapshot, project } = context;
  const { file, sharedProfile } = project;
  const cardFile = "roster-" + project.project + ".json";
  const stored = action === "verify" ? readPrivate(ledger.directory, cardFile) : null;
  if (action === "verify" && !stored) refuse("needs-operator-card", "Roster publication requires a confirmed roster card");
  const { card, proposed } = rosterEdit(context, options, stored?.owners ?? options.owners, stored);
  if (action === "card") return card;
  if (action === "verify") {
    if (!project.roster || options.card || options.confirm) requireCard(options, card);
    if (JSON.stringify(stored) !== JSON.stringify(card)) refuse("needs-operator-card", "Roster card is stale");
    const head = gitValue(ledger.root, ["rev-parse", "HEAD"]);
    const entries = head ? treeEntries(ledger.root, head, file) : [];
    if (entries.length !== 1 || entries[0].file !== file || entries[0].mode !== "100644" ||
        !isAncestor(ledger.root, snapshot.sharedOid, head) ||
        git(ledger.root, ["cat-file", "blob", entries[0].oid]).stdout.replace(/\r\n/g, "\n") !== proposed) {
      refuse("cas-conflict", "Commit the exact roster edit against the verified shared profile before publication");
    }
    return { result: "verified-roster-publication", sharedOid: snapshot.sharedOid, file };
  }
  requireCard(options, card);
  const target = safeVaultPath(ledger.root, file);
  const original = fileSnapshot(target);
  const originalText = original.bytes.toString("utf8");
  requireEvidence(sharedProfile === null ? originalText === project.base :
    [sharedProfile.replace(/\r\n/g, "\n"), proposed].includes(originalText.replace(/\r\n/g, "\n")),
  "Working project profile differs from the verified roster edit");
  savePrivate(ledger.directory, cardFile, card);
  atomicWrite(target, proposed, { beforeAttempt() {
    assertFileSnapshot(target, original);
  } });
  return { result: "roster", file, sharedOid: snapshot.sharedOid };
}
