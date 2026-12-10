import { createHash, randomBytes } from "node:crypto";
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
  readdirSync,
  realpathSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const ulidPattern = /^[0-7][0-9a-hjkmnp-tv-z]{25}$/;
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const yearMonthPattern = /^\d{4}-\d{2}$/;
export const lanes = ["now", "next", "later", "parked"];
export const laneTitle = { now: "Now", next: "Next", later: "Later", parked: "Parked" };
export const wikiSubcommands = ["init", "project-add", "upgrade", "env-probe", "brief-new", "brief-claim", "brief-move", "brief-ship", "issue-intake", "log-new", "runtime-state", "view", "recap", "reconcile", "overlap-check", "wave-plan", "budget-status", "circuit-record", "circuit-reset", "wave-recap", "heartbeat", "portfolio-digest", "doctor"];
export const issueBodyHashPattern = /^[a-f0-9]{64}$/;

export function parseTrustedApprovers(data) {
  const approvers = new Map();
  if (!Object.hasOwn(data, "trusted_approvers")) return approvers;
  const value = data.trusted_approvers;
  const entries = Array.isArray(value) && value.length ? value : String(value).split(",");
  const logins = new Set();
  for (const entry of entries) {
    const match = /^(["']?)([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?):([1-9][0-9]*)\1$/i.exec(entry.trim());
    const id = Number(match?.[3]);
    const login = match?.[2].toLowerCase();
    if (!match || !Number.isSafeInteger(id) || logins.has(login) || approvers.has(id)) {
      throw new Error("trusted_approvers must list unique <login>:<positive numeric user ID> entries");
    }
    approvers.set(id, login);
    logins.add(login);
  }
  return approvers;
}

export function validCalendarDate(value) {
  if (typeof value !== "string" || !datePattern.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function validChangeId(id) {
  return typeof id === "string" && slugPattern.test(id.slice(0, -27)) && id.at(-27) === "-" && ulidPattern.test(id.slice(-26));
}

export function matchesBriefIdentity({ file, data }, project, lane) {
  return data.type === "brief" && validChangeId(data.change_id) && data.project === project && data.lane === lane &&
    data.slug === data.change_id.slice(0, -27) && path.basename(file) === `${data.change_id}.md`;
}

export function briefIdClaims({ file, data }) {
  return new Set([data.change_id, path.basename(file, ".md")].filter(validChangeId));
}

export function sha256Hex(content) {
  return createHash("sha256").update(content).digest("hex");
}

const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";

export function vaultRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
}

export function resumeLine(project) {
  return `Act as Supervisor for projects/${project} per AGENTS.md. Reconcile live state, resume monitoring if work is in flight, or present the next Decision Card.`;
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

function regularIdentity(stat) {
  if (!stat.isFile()) throw new Error("Expected a regular brief file");
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}

export function fileSnapshot(file) {
  const identity = regularIdentity(lstatSync(file, {bigint: true}));
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    if (regularIdentity(fstatSync(fd, {bigint: true})) !== identity) throw new Error("Brief source identity changed");
    const bytes = readFileSync(fd);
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

export function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return { data: {}, body: normalized };
  const end = normalized.indexOf("\n---\n", 4);
  if (end < 0) throw new Error("Unclosed frontmatter");
  const data = {};
  let inApproverList = false;
  for (const line of normalized.slice(4, end).split("\n")) {
    if (!line.trim()) continue;
    if (inApproverList && /^\s*-\s/.test(line)) {
      data.trusted_approvers.push(line.trim().slice(1).trim());
      continue;
    }
    const match = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!match) throw new Error(`Malformed frontmatter line: ${line}`);
    if (Object.hasOwn(data, match[1])) throw new Error(`Duplicate frontmatter key: ${match[1]}`);
    let value = match[2].trim();
    inApproverList = match[1] === "trusted_approvers" && !value;
    if (inApproverList) value = [];
    else if (match[1] === "trusted_approvers" && /^\[.*\]$/.test(value)) value = value.slice(1, -1).split(",");
    else if (value === "null" || value === "~" || value === "") value = null;
    else if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[match[1]] = value;
  }
  return { data, body: normalized.slice(end + 5) };
}

export function projectPlaybook(text) {
  const { data, body } = parseFrontmatter(text);
  const companions = String(data.parallel_companions ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const section = body.match(/^##\s+Parallelism & Conflict Playbook\s*#*\s*$([\s\S]*?)(?=^#{1,2}\s|$(?![\s\S]))/m);
  const missing = companions.filter((p) => {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !section || !new RegExp(`(?<![A-Za-z0-9._/-])${escaped}(?![A-Za-z0-9._/-])`).test(section[1]);
  });
  return { data, companions, missing, hasSection: Boolean(section) };
}

export function formatYamlScalar(value) {
  if (value == null) return "null";
  const text = String(value);
  if (/[:#[\]{}&*!|>'"%@`,]/.test(text) || /^\s|\s$/.test(text)) {
    return JSON.stringify(text);
  }
  return text;
}

export function upsertField(text, key, value) {
  const normalized = text.replace(/\r\n/g, "\n");
  const rendered = formatYamlScalar(value);
  const pattern = new RegExp(`^(${key}:\\s*).*$`, "m");
  if (pattern.test(normalized)) return normalized.replace(pattern, `$1${rendered}`);
  return normalized.replace(/\n---\n/, `\n${key}: ${rendered}\n---\n`);
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function monthUtc(date = todayUtc()) {
  return date.slice(0, 7);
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

export function markdownOutsideCode(text) {
  const lines = text.split("\n");
  let fenced = false;
  return lines.map((line) => {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      return "";
    }
    if (fenced) return "";
    return line.replace(/`[^`]*`/g, "");
  });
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
  const status = git(wt.path, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"], { allowFailure: true });
  return status.status === 0 ? { ...identity, flag: status.stdout.trim() ? "dirty" : "clean" } : null;
}

export function discoverWorktrees(repoRoot) {
  const res = git(repoRoot, ["worktree", "list", "--porcelain", "-z"], { allowFailure: true });
  if (res.status !== 0) throw new Error("Worktree inventory unavailable");
  const blocks = res.stdout.split("\0\0").filter(Boolean);
  const entries = [];
  for (const [index, block] of blocks.entries()) {
    const [location, ...fields] = block.split("\0");
    const worktreePath = location.slice("worktree ".length);
    if (!location.startsWith("worktree ") || !path.isAbsolute(worktreePath)) throw new Error("Worktree inventory unavailable");
    if (fields.includes("bare")) continue;
    let head;
    let branch = null;
    let prunable = false;
    for (const field of fields) {
      if (field.startsWith("HEAD ")) {
        const value = field.slice("HEAD ".length);
        if (/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)) head = /^0+$/.test(value) ? null : value;
      }
      else if (field.startsWith("branch refs/heads/")) branch = field.slice("branch refs/heads/".length);
      else if (field === "prunable" || field.startsWith("prunable ")) prunable = true;
    }
    if (head === undefined) throw new Error("Worktree inventory unavailable");
    entries.push({
      path: worktreePath,
      head,
      branch,
      prunable,
      isPrimary: index === 0,
    });
  }
  if (!entries.length) throw new Error("Worktree inventory unavailable");
  return entries;
}


export const wikiGitHubHost = /^(?:github\.com|[a-z0-9-]+\.ghe\.com)$/;
export const wikiGitObjectId = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;

const codes = Object.freeze({
  "already-published": 1, claimed: 2, "foreign-claim": 3, "owner-mismatch": 4,
  "pending-unverifiable": 5, "dependency-blocked": 6, "ttl-invalid": 7,
  "cas-conflict": 8, "claim-lost": 9, "needs-operator-card": 10,
});

export class ClaimRefusal extends Error {
  constructor(result, detail) {
    super([result, detail].filter(Boolean).join(" - "));
    this.result = result;
    this.exitCode = codes[result];
  }
}

export function refuse(result, detail) {
  throw new ClaimRefusal(result, detail);
}

export function requireEvidence(ok, detail) {
  if (!ok) refuse("pending-unverifiable", detail);
}

export function githubIdentity(value) {
  const match = /^(?:https:\/\/|ssh:\/\/git@|git@)(github\.com|[a-z0-9-]+\.ghe\.com)(?:\/|:)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/i.exec(value ?? "");
  return match && { host: match[1].toLowerCase(), repository: match[2].toLowerCase() };
}

export function apiResponse(host, endpoint, { pages = false, missing = false } = {}) {
  requireEvidence(wikiGitHubHost.test(host), "Unsupported GitHub host");
  const args = ["api", "--hostname", host, "--method", "GET"];
  if (pages) args.push("--paginate", "--slurp");
  else args.push("--include");
  const response = spawnSync("gh", [...args, endpoint], {
    encoding: "utf8", timeout: 30_000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" },
  });
  const output = response.stdout ?? "";
  if (response.status !== 0) {
    if (missing && /^HTTP\/\S+ 404\b/.test(output)) return { missing: true };
    refuse("pending-unverifiable", "GitHub evidence is unavailable");
  }
  const divider = /\r?\n\r?\n/.exec(output);
  requireEvidence(pages || divider, "GitHub response headers are unavailable");
  const headers = pages ? "" : output.slice(0, divider.index);
  const text = pages ? output : output.slice(divider.index + divider[0].length);
  try {
    const data = JSON.parse(text);
    if (pages && (!Array.isArray(data) || !data.every(Array.isArray))) throw new Error();
    const date = /^date:\s*([^\r\n]+)\r?$/im.exec(headers)?.[1];
    return { data: pages ? data.flat() : data, time: date ? Date.parse(date) : null };
  } catch {
    refuse("pending-unverifiable", "GitHub returned incomplete evidence");
  }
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
    const matcher = rule?.conditions?.ref_name;
    requireEvidence(rule?.id === id && rule.target === "branch" && rule.enforcement === "active" &&
      Array.isArray(matcher?.include) && matcher.include.includes("refs/heads/claims") &&
      Array.isArray(matcher.exclude) && matcher.exclude.length === 0 &&
      Array.isArray(rule.bypass_actors) && rule.bypass_actors.length === 0 && rule.current_user_can_bypass === "never" &&
      Array.isArray(rule.rules) && rule.rules.length > 0 && rule.rules.every((item) => types.includes(item?.type)) &&
      effective.filter((row) => row.ruleset_id === id).every(({ type }) => rule.rules.some((item) => item.type === type)),
    "Ruleset applicability, bypass or rules are unverifiable");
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
export const wikiClaimFreshness = 15 * 60_000;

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

export const operatorHandle = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const repositoryName = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function parseRoster(value) {
  const handles = String(value ?? "").split(",").map((handle) => handle.trim());
  requireEvidence(handles.every((handle) => operatorHandle.test(handle)) &&
    handles.length === new Set(handles.map((handle) => handle.toLowerCase())).size, "Shared owner roster is missing or malformed");
  return new Set(handles);
}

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
  return { prefix, repository, host, project, roster, file, sharedProfile, base };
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
