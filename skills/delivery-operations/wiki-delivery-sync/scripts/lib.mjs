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
export const wikiSubcommands = ["init", "project-add", "upgrade", "brief-new", "brief-claim", "brief-move", "brief-ship", "log-new", "view", "recap", "reconcile", "overlap-check", "wave-plan", "wave-recap", "doctor"];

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
  if (options?.createOnly) {
    try { linkSync(tmp, file); }
    finally { unlinkSync(tmp); }
    return;
  }
  const staged = options?.captureIdentity ? stagedSnapshot(tmp) : null;
  renameWithRetry(tmp, file, options);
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

export function git(cwd, args, { allowFailure = false, maxBuffer = 1024 * 1024 } = {}) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer, env: localGitEnv(), stdio: ["ignore", "pipe", "pipe"] });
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
  for (const line of normalized.slice(4, end).split("\n")) {
    if (!line.trim()) continue;
    const match = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!match) throw new Error(`Malformed frontmatter line: ${line}`);
    if (Object.hasOwn(data, match[1])) throw new Error(`Duplicate frontmatter key: ${match[1]}`);
    let value = match[2].trim();
    if (value === "null" || value === "~" || value === "") value = null;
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

export function verifyRegisteredWorktree(wt, common) {
  if (wt.prunable) return null;
  try {
    assertUnlinkedPath(wt.path);
    const root = path.resolve(wt.path);
    if (!sameNativePath(realpathSync(root), root) || !sameNativePath(gitAbsolutePath(root, "--show-toplevel"), root) ||
        !sameNativePath(gitAbsolutePath(root, "--git-common-dir"), common)) return null;
    const directory = gitAbsolutePath(root, "--absolute-git-dir");
    if (wt.isPrimary ? !sameNativePath(directory, common) : !directory || !sameNativePath(path.dirname(directory), path.join(common, "worktrees"))) return null;
    if (!wt.isPrimary) {
      const pointer = readText(path.join(directory, "gitdir")).replace(gitPathTerminator, "");
      if (!sameNativePath(path.resolve(directory, pointer), path.join(root, ".git"))) return null;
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
  const { data: branch, time } = api(host, base + "/branches/claims");
  requireEvidence(branch?.name === "claims" && branch.protected === true && wikiGitObjectId.test(branch.commit?.sha), "Claims branch is not verified as protected");
  const effective = api(host, base + "/rules/branches/claims").data;
  const types = ["deletion", "non_fast_forward"];
  requireEvidence(Array.isArray(effective) && effective.length >= types.length &&
    types.every((type) => effective.some((row) => row?.type === type)) &&
    effective.every((row) => types.includes(row?.type) && row.ruleset_source_type === "Repository" &&
      Number.isSafeInteger(row.ruleset_id) && row.ruleset_id > 0),
  "Exact append-only branch rules could not be verified");
  for (const id of new Set(effective.map((row) => row.ruleset_id))) {
    const rule = api(host, base + "/rulesets/" + id).data;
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
    const classic = api(host, base + "/branches/claims/protection").data;
    requireEvidence(typeof classic?.url === "string" &&
      classic.url.toLowerCase().endsWith("/" + base.toLowerCase() + "/branches/claims/protection") &&
      typeof classic.enforce_admins?.enabled === "boolean" &&
      classic.required_status_checks == null && classic.required_pull_request_reviews == null,
    "Classic branch protection requirements are unverifiable");
  }
  return { oid: branch.commit.sha, time };
}
