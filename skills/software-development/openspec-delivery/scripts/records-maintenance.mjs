import { execFileSync } from "node:child_process";
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readlinkSync, realpathSync, rmSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { disjoint, parseStrictJson, privatePath, recordsComponent, recordsPath, renameRecordsFile, renameRecordsFileSync, resolveRecordsLayout,
  scratchQuarantine } from "./agent-configuration.mjs";
import { retirementInventory } from "./change-workspace.mjs";
import { git as guardedGit, gitEnvironment } from "./git-environment.mjs";
import { readBounded, readJson, scopedPath, sha256, verifyRepresentation } from "./evidence-retention.mjs";
import { repository, commit, committedDocument } from "./change-guard.mjs";
import { capabilitySpec, planningLayout, validCapabilityPath } from "./planning-inventory.mjs";
import { captureCommand } from "./evidence-cli.mjs";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const day = 86_400_000;
const oid = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const quarantineName = /^obsolete-(.+)-(\d{13})-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
const git = (repo, ...args) => execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, ...args], {
  env: gitEnvironment(process.env), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8 * 1024 * 1024,
}).trimEnd();

const requirementMark = /^### Requirement: (\S.*)$/;
const operationMark = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/;

// Match only real headings. Fenced examples may contain OpenSpec-like headings.
function headings(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const found = [];
  let fence = null;
  let comment = false;
  for (const [index, line] of lines.entries()) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (line.trimStart().startsWith("<!--")) { comment = !line.includes("-->"); continue; }
    if (mark) { fence = mark[1]; continue; }
    if (/^#{1,3} /.test(line)) found.push({ index, heading: line.trimEnd() });
  }
  need(!fence && !comment, "Unclosed Markdown block");
  return found.map(({ index, heading }, i) => ({ heading, body: lines.slice(index + 1, found[i + 1]?.index)
    .join("\n").replace(/^\n+|\n+$/g, "").trimEnd() }));
}

function specIdentity(source, capability) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  need(match, "Missing current-spec identity frontmatter");
  const entries = new Map();
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([a-z_]+):[ \t]+([a-z0-9/-]+)(?:[ \t]+#.*)?[ \t]*$/.exec(line.trimEnd());
    need(field && !entries.has(field[1]), "Invalid or duplicate current-spec metadata field");
    entries.set(field[1], field[2]);
  }
  need(entries.size === 3 && entries.get("metadata_version") === "1" && entries.get("artifact") === "spec" &&
    entries.get("capability") === capability, "Current-spec identity metadata does not match the capability");
  return match[0].length;
}

function currentSpec(source, capability) {
  const requirements = new Map();
  for (const section of headings(source.slice(specIdentity(source, capability)))) {
    const req = requirementMark.exec(section.heading);
    if (!req) continue;
    need(section.body && !requirements.has(req[1]), `Empty or duplicate current requirement: ${req[1]}`);
    requirements.set(req[1], section.body);
  }
  // A valid capability may have its last requirement removed.
  return requirements;
}

// Run after native promotion, while the pre-promotion HEAD still identifies
// the authoritative delta inventory and which current specs already existed.
export function stampPromotedSpecs({ repo, change, base }) {
  repository(scopedPath(repo));
  const { specs } = planningLayout(change);
  const verifyHead = () => need(guardedGit(repo, "rev-parse", "HEAD").trim() === base, "Promotion base differs from HEAD");
  commit(repo, base);
  verifyHead();
  const tracked = (root) => guardedGit(repo, "ls-tree", "-r", "--name-only", "-z", "--full-tree", base, "--", root)
    .split("\0").filter(Boolean);
  const existing = new Set(tracked("openspec/specs"));
  const deltas = tracked(specs).filter((file) => file.endsWith("/spec.md"));
  need(deltas.length > 0, "No committed delta specs to promote");
  const staged = [];
  const limit = 45_000;
  for (const delta of deltas) {
    const capability = capabilitySpec(specs, delta);
    need(capability, "Invalid promoted capability path");
    const relative = `openspec/specs/${capability}/spec.md`;
    const file = scopedPath(path.join(repo, relative));
    need(lstatSync(file).nlink === 1, "Promoted spec is not an exclusive regular file");
    const bytes = readBounded(file, limit);
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (existing.has(relative) || /^(?:\s*\uFEFF)?\s*---/.test(source)) {
      specIdentity(source, capability);
      continue;
    }
    need(/^# \S/.test(source), "Expected a promoted spec with a Markdown title");
    const header = Buffer.from(`---\nmetadata_version: 1\nartifact: spec\ncapability: ${capability}\n---\n`);
    const content = Buffer.concat([header, bytes]);
    need(content.length <= limit, "Promoted spec exceeds its byte limit");
    checkPromotion({ capability, delta: committedDocument(repo, base, delta), current: header.toString() + source });
    staged.push({ file, relative, bytes, content });
  }
  for (const { file, bytes, content } of staged) {
    const temporary = path.join(path.dirname(file), `.spec-${randomUUID()}.tmp`);
    scopedPath(temporary, true);
    const fd = openSync(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL |
      (constants.O_NOFOLLOW ?? 0), 0o600);
    try {
      try {
        const info = fstatSync(fd);
        need(info.isFile() && info.nlink === 1, "Promoted spec staging requires an exclusive regular file");
        for (let offset = 0; offset < content.length;) {
          const written = writeSync(fd, content, offset, content.length - offset);
          need(written > 0, "Promoted spec staging write did not progress");
          offset += written;
        }
      } finally { closeSync(fd); }
      renameRecordsFileSync(temporary, file, () => {
        verifyHead();
        need(lstatSync(file).nlink === 1 && readBounded(file, limit).equals(bytes), "Promoted spec changed during stamping");
      });
    } finally {
      try { unlinkSync(temporary); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
  return { stamped: staged.map(({ relative }) => relative) };
}

function operations(source) {
  const results = [];
  let action = null;
  for (const section of headings(source)) {
    const operation = operationMark.exec(section.heading);
    if (operation) {
      action = operation[1];
      if (action === "RENAMED") {
        const lines = section.body.split("\n").filter((line) => line.trim());
        need(lines.length > 0 && lines.length % 2 === 0, "Incomplete requirement rename");
        for (let i = 0; i < lines.length; i += 2) {
          const from = /^[-*] FROM: `?### Requirement: ([^`]+)`?$/.exec(lines[i])?.[1]?.trim();
          const to = /^[-*] TO: `?### Requirement: ([^`]+)`?$/.exec(lines[i + 1])?.[1]?.trim();
          need(from && to && from !== to, "Invalid FROM/TO requirement rename");
          results.push({ action, name: from, to });
        }
      } else need(!section.body.trim(), `Unexpected text in ${action} Requirements section`);
    } else {
      const req = requirementMark.exec(section.heading);
      if (req) {
        need(action && action !== "RENAMED" && (action === "REMOVED" || section.body), `Invalid delta requirement: ${req[1]}`);
        results.push({ action, name: req[1], body: section.body });
      } else if (section.heading.startsWith("## ")) action = null;
    }
  }
  need(results.length > 0 && new Set(results.map(({ name, action }) => `${action}:${name}`)).size === results.length,
    "Empty or duplicate delta requirements");
  return results;
}

export function checkPromotion({ capability, delta, current, previous }) {
  need(validCapabilityPath(capability), "Invalid capability path");
  const actual = currentSpec(current, capability);
  const changes = operations(delta);
  const renamedTo = new Map(changes.filter(({ action }) => action === "RENAMED").map((entry) => [entry.to, entry.name]));
  const renamedFrom = new Set(renamedTo.values());
  const replaced = new Set(changes.filter(({ action }) => action === "MODIFIED").map(({ name }) => name));
  const parent = renamedTo.size ? currentSpec(previous, capability) : null;
  need(renamedTo.size === renamedFrom.size && changes.filter(({ action }) => action === "RENAMED").length === renamedTo.size,
    "Ambiguous requirement rename");
  for (const { action, name, body, to } of changes) {
    if (action === "ADDED" || action === "MODIFIED") {
      need(actual.get(name) === body, `Requirement ${name} is missing or differs from the delta`);
    } else {
      need(!actual.has(name), `Requirement ${name} still exists`);
      if (action === "RENAMED") need(parent.has(name) && actual.has(to) &&
        (replaced.has(to) || actual.get(to) === parent.get(name)), `Renamed requirement ${to} differs from its source`);
    }
  }
  return changes.length;
}

export function archivePromotionState({ capability, delta, current, previous }) {
  const changes = operations(delta);
  if (current === undefined) {
    need(changes.every(({ action }) => action === "ADDED"), "A missing current spec can only receive added requirements");
    return "pending";
  }
  const actual = currentSpec(current, capability);
  const prior = previous === undefined ? null : currentSpec(previous, capability);
  try {
    checkPromotion({ capability, delta, current, previous });
    return "promoted";
  } catch {
    // Proceed only when the entire delta can still be applied to its expected preimages.
    const pending = changes.every(({ action, name, to }) => {
      if (action === "ADDED") return !actual.has(name);
      if (action === "RENAMED" && actual.has(to)) return false;
      return actual.has(name) && prior?.get(name) === actual.get(name);
    });
    need(pending, `Partially promoted, conflicting or unpinned delta: ${capability}`);
    return "pending";
  }
}

function archiveSpecTree(root) {
  function visit(file) {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat) return null;
    scopedPath(file);
    if (stat.isDirectory()) return readdirSync(file).sort().map((name) => [name, visit(path.join(file, name))]);
    need(stat.isFile(), "Unsupported entry in current spec tree");
    return sha256(readBounded(file));
  }
  return JSON.stringify(visit(root));
}

export async function archiveChange({ repo, change, base, promotionBase }, run = captureCommand) {
  repository(scopedPath(repo));
  const { directory, specs } = planningLayout(change);
  const assertClean = () => {
    need(guardedGit(repo, "rev-parse", "HEAD").trim() === base &&
      !guardedGit(repo, "status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none") &&
      !guardedGit(repo, "status", "--porcelain", "--ignored=matching", "--untracked-files=all", "--", "openspec"),
    "Archive requires a clean checkout at the pinned HEAD");
  };
  commit(repo, base);
  assertClean();
  if (promotionBase !== undefined) {
    commit(repo, promotionBase);
    guardedGit(repo, "merge-base", "--is-ancestor", promotionBase, base);
  }
  need(lstatSync(scopedPath(path.join(repo, directory))).isDirectory(), "Missing active change");
  const archiveRoot = path.join(repo, "openspec", "changes", "archive");
  const archives = () => {
    if (!lstatSync(archiveRoot, { throwIfNoEntry: false })) return [];
    scopedPath(archiveRoot);
    return readdirSync(archiveRoot).filter((entry) => entry.endsWith(`-${change}`));
  };
  need(archives().length === 0, "Change already has an archive");
  const tracked = (root, revision = base) => guardedGit(repo, "ls-tree", "-r", "--name-only", "-z", revision, "--", root)
    .split("\0").filter(Boolean);
  const currentFiles = new Set(tracked("openspec/specs"));
  const priorFiles = new Set(promotionBase === undefined ? [] : tracked("openspec/specs", promotionBase));
  const states = tracked(specs).filter((file) => file.endsWith("/spec.md")).map((file) => {
    const capability = capabilitySpec(specs, file);
    need(capability, "Invalid archive capability path");
    const current = `openspec/specs/${capability}/spec.md`;
    const destination = path.join(repo, current);
    if (lstatSync(destination, { throwIfNoEntry: false })) {
      const info = lstatSync(scopedPath(destination));
      need(info.isFile() && info.nlink === 1, "Archive destination must be an exclusive regular spec");
    }
    let parent = path.dirname(destination);
    while (!lstatSync(parent, { throwIfNoEntry: false })) parent = path.dirname(parent);
    need(lstatSync(scopedPath(parent)).isDirectory(), "Archive spec parent is not a canonical directory");
    const delta = committedDocument(repo, base, file);
    const before = currentFiles.has(current) ? committedDocument(repo, base, current) : undefined;
    const previous = priorFiles.has(current) ? committedDocument(repo, promotionBase, current) : undefined;
    const state = archivePromotionState({ capability, delta, current: before, previous });
    return { capability, delta, before, state, destination };
  });
  const skipSpecs = states.every(({ state }) => state === "promoted");
  need(skipSpecs || states.every(({ state }) => state === "pending"), "Reconcile partially promoted capabilities before archive");
  const execute = async (argv) => {
    const result = await run({ argv, cwd: repo, revision: base, scope: "archive", environmentScope: "local", timeoutMs: 120000 });
    need(result.exitStatus === 0, `Archive command failed: ${argv.join(" ")}`);
    return result;
  };
  const { stdout } = await execute(["openspec", "context", "--json"]);
  const { root } = JSON.parse(verifyRepresentation(stdout));
  need(root?.source === "nearest" && root.role === "openspec_root" && scopedPath(path.normalize(root.path)) === repo,
    "OpenSpec archive must resolve to the pinned local checkout");
  const strict = ["openspec", "validate", "--all", "--strict"];
  const metadata = ["npm", "run", "validate:openspec", "--", "--require-issue"];
  await execute(strict);
  await execute(metadata);
  assertClean();
  const specsBefore = skipSpecs ? archiveSpecTree(path.join(repo, "openspec", "specs")) : null;
  await execute(["openspec", "archive", change, "--yes", ...(skipSpecs ? ["--skip-specs"] : [])]);
  const [archived, duplicate] = archives();
  need(!lstatSync(path.join(repo, directory), { throwIfNoEntry: false }) && archived && !duplicate &&
    /^\d{4}-\d{2}-\d{2}-/.test(archived) && lstatSync(scopedPath(path.join(archiveRoot, archived))).isDirectory(),
  "Native archive did not produce the expected canonical relocation");
  const { stamped } = skipSpecs ? { stamped: [] } : stampPromotedSpecs({ repo, change, base });
  await execute(strict);
  await execute(metadata);
  if (skipSpecs) {
    need(specsBefore === archiveSpecTree(path.join(repo, "openspec", "specs")), "Skip-specs archive changed current spec bytes");
  } else {
    for (const { capability, delta, before, destination } of states) {
      checkPromotion({ capability, delta, previous: before,
        current: new TextDecoder("utf-8", { fatal: true }).decode(readBounded(destination, 45_000)) });
    }
  }
  return { ok: true, change, base, skipSpecs, stamped, archive: `openspec/changes/archive/${archived}` };
}

export function repositoryRecords({ repo, project, change, configRoot, recordsRoot, cacheRoot, hostConfig }) {
  const primary = git(repo, "worktree", "list", "--porcelain", "-z").split("\0")[0].slice("worktree ".length);
  const layout = resolveRecordsLayout({ repo, project: project ?? path.basename(primary), change,
    configRoot, recordsRoot, cacheRoot, hostConfig });
  for (const root of [layout.config, layout.state, layout.cache]) recordsPath(root);
  const checkoutRoots = git(repo, "worktree", "list", "--porcelain", "-z").split("\0")
    .filter((line) => line.startsWith("worktree ")).map((line) => path.normalize(line.slice(9)));
  const commonDirectory = git(repo, "rev-parse", "--path-format=absolute", "--git-common-dir");
  need([layout.config, layout.state, layout.hostConfig].every((item) =>
    [...checkoutRoots, commonDirectory].every((root) => disjoint(root, item))) &&
    [path.normalize(primary), commonDirectory].every((root) => disjoint(root, layout.cache)) &&
    checkoutRoots.every((root) => disjoint(root, layout.cache) || path.dirname(root) === layout.worktrees),
  "Records layout overlaps a checkout or Git metadata");
  return layout;
}

function isActive(repo, change, worktreeEntries, branchRefs) {
  const refs = [`change/${change}`, `closure/${change}`, change];
  if (branchRefs.some((ref) => refs.some((name) => ref === `refs/heads/${name}` ||
    ref.startsWith("refs/remotes/") && ref.slice("refs/remotes/".length).split("/").slice(1).join("/") === name))) return true;
  for (const entry of worktreeEntries) {
    const [worktree] = entry.split("\0");
    const checkout = path.normalize(worktree.slice("worktree ".length));
    if (path.basename(checkout) === change || path.basename(checkout).startsWith(change + "-")) return true;
    if (entry.split("\0").includes("bare")) continue;
    try {
      // A stale or inaccessible registration cannot prove that the change is idle.
      if (!recordsPath(checkout) || realpathSync(git(checkout, "rev-parse", "--show-toplevel")) !== checkout) return true;
      let planning = checkout;
      for (const name of ["openspec", "changes", change]) {
        planning = path.join(planning, name);
        const info = lstatSync(planning, { throwIfNoEntry: false });
        if (!info) break;
        if (!info.isDirectory() || name === change) return true;
      }
      const head = git(checkout, "rev-parse", "--verify", "HEAD");
      if (!oid.test(head) || git(repo, "ls-tree", head, "--", `openspec/changes/${change}`)) return true;
    } catch { return true; }
  }
  return false;
}

function shipmentTime(repo, tip, change, now) {
  if (git(repo, "ls-tree", tip, "--", `openspec/changes/${change}`)) return null;
  const archives = git(repo, "ls-tree", "-z", "--name-only", tip, "openspec/changes/archive/").split("\0")
    .filter((name) => /^openspec\/changes\/archive\/\d{4}-\d{2}-\d{2}-/.test(name) && name.slice(36) === change);
  if (archives.length !== 1) return null;
  const archive = archives[0];
  const receipt = `${archive}/evidence/receipt.json`;
  if (!/^100644 blob /.test(git(repo, "ls-tree", tip, "--", receipt)) ||
      !/^100644 blob /.test(git(repo, "ls-tree", tip, "--", `${archive}/tasks.md`))) return null;
  const tasks = git(repo, "show", `${tip}:${archive}/tasks.md`);
  if (!/^\s*- \[[xX]\] /m.test(tasks) || /^\s*- \[ \] /m.test(tasks)) return null;
  const blob = git(repo, "show", `${tip}:${receipt}`);
  const proof = parseStrictJson(Buffer.from(blob));
  const { schemaVersion, change: receiptChange, integrated, mergedCommit, verified } = proof;
  const merged = integrated ?? mergedCommit;
  if (![1, 2].includes(schemaVersion) || receiptChange !== change || !oid.test(merged ?? "")) return null;
  git(repo, "merge-base", "--is-ancestor", merged, tip);
  if (verified !== undefined) {
    if (!oid.test(verified)) return null;
    git(repo, "merge-base", "--is-ancestor", merged, verified);
    git(repo, "merge-base", "--is-ancestor", verified, tip);
  }
  // Use the protected target's first-parent archive introduction, which can
  // only move the retention clock later than the implementation merge.
  const rows = git(repo, "log", "--first-parent", "--diff-filter=A", "--format=%H %ct", tip, "--", receipt).split("\n");
  if (rows.length !== 1) return null;
  const [closure, seconds] = rows[0].split(" ");
  if (!oid.test(closure ?? "") || !/^\d+$/.test(seconds ?? "")) return null;
  if (git(repo, "show", `${closure}:${receipt}`) !== blob) return null;
  git(repo, "merge-base", "--is-ancestor", verified ?? merged, closure);
  const milliseconds = Number(seconds) * 1000;
  return Number.isSafeInteger(milliseconds) && milliseconds > 0 && milliseconds <= now ? milliseconds : null;
}

function inspectedTree(root, protectedPaths) {
  need(recordsPath(root, { privateDirectory: true }), "Retained entry is not a private directory");
  const rows = [];
  function visit(file, topDevice) {
    const info = lstatSync(file);
    const link = info.isSymbolicLink() ? readlinkSync(file) : null;
    const target = link === null ? null : path.resolve(path.dirname(file), link);
    const relative = target === null ? null : path.relative(root, target);
    const inside = relative !== null && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
    need(info.dev === topDevice && (inside || info.isDirectory() || info.isFile() && info.nlink === 1) &&
      protectedPaths.every((item) => disjoint(item, file)), "External alias, mount, special file or config in retained entry");
    need(process.platform === "win32" || info.uid === process.getuid() && (link !== null || (info.mode & 0o022) === 0),
      "Retained entry is writable by other users");
    if (info.isDirectory()) need(path.relative(realpathSync(file), file) === "", "Retained entry is not canonical");
    rows.push([file, info.dev, info.ino, info.mode, info.size, info.mtimeMs, info.ctimeMs, link]);
    if (info.isDirectory()) for (const name of readdirSync(file).sort()) {
      need(name.toLowerCase() !== "host-configs", "Legacy host configurations are protected");
      visit(path.join(file, name), topDevice);
    }
  }
  visit(root, lstatSync(root).dev);
  return JSON.stringify(rows);
}

function quarantineAge(file, match) {
  const current = recordsPath(file, { privateDirectory: true });
  const marker = path.join(file, "quarantine.json");
  const info = lstatSync(marker);
  need(privatePath(marker, info) && (process.platform === "win32" || (info.mode & 0o7777) === 0o600),
    "Quarantine marker must be private");
  const data = parseStrictJson(readBounded(marker, 4096));
  const age = Number(match[2]);
  need(data.schemaVersion === 1 && data.change === match[1] && data.at === new Date(age).toISOString() &&
    data.device === String(current.dev) && data.inode === String(current.ino), "Quarantine identity differs");
  return age;
}

export function pruneRecords({ repo, target, ttlDays = 7, dryRun = false, ...input }, now = Date.now()) {
  need(typeof dryRun === "boolean" && Number.isSafeInteger(ttlDays) && ttlDays > 0 && ttlDays <= 36500, "Invalid TTL or dry-run option");
  need(recordsPath(repo) && realpathSync(git(repo, "rev-parse", "--show-toplevel")) === repo, "Prune requires a canonical checkout root");
  need(!git(repo, "for-each-ref", "--format=%(refname)", "refs/replace/") &&
    !lstatSync(git(repo, "rev-parse", "--path-format=absolute", "--git-path", "info/grafts"), { throwIfNoEntry: false }),
  "Prune requires an unmodified Git graph");
  const layout = repositoryRecords({ repo, ...input });
  const tracking = target ?? git(repo, "symbolic-ref", "-q", "refs/remotes/origin/HEAD");
  need(/^refs\/remotes\/[^/]+\/.+/.test(tracking) && !tracking.endsWith("/HEAD") &&
    git(repo, "check-ref-format", tracking) === "", "Prune requires a protected remote-tracking target");
  const tip = git(repo, "show-ref", "--verify", "--hash", tracking);
  need(oid.test(tip), "Prune target is unavailable");
  const activity = () => ({
    worktrees: git(repo, "worktree", "list", "--porcelain", "-z").split("\0\0").filter(Boolean),
    branches: git(repo, "for-each-ref", "--format=%(refname)", "refs/heads/", "refs/remotes/").split("\n"),
  });
  const active = (change, scan) => isActive(repo, change, scan.worktrees, scan.branches);
  const initial = activity(), cutoff = now - ttlDays * day;
  const protectedPaths = [layout.config, layout.hostConfig];
  const entries = [];
  for (const [root, kind] of [[layout.trash, "scratch"], [layout.changes, "records"]]) {
    if (!recordsPath(root, { privateDirectory: true })) continue;
    for (const name of readdirSync(root).sort()) {
      const file = path.join(root, name);
      const entry = { path: file, kind, state: "protected" };
      entries.push(entry);
      try {
        const match = kind === "scratch" ? quarantineName.exec(name) : null;
        if (kind === "scratch" && !match) throw new Error("Unrecognized quarantine name");
        const change = recordsComponent(match?.[1] ?? name);
        entry.change = change;
        need(!active(change, initial), "Change is active");
        const shipped = shipmentTime(repo, tip, change, now);
        need(shipped !== null, "Shipment is unverified");
        const age = match ? Math.max(shipped, quarantineAge(file, match)) : shipped;
        need(age <= cutoff, "Within retention period");
        const before = inspectedTree(file, protectedPaths);
        if (dryRun) { entry.state = "eligible"; continue; }
        need(git(repo, "show-ref", "--verify", "--hash", tracking) === tip && !active(change, activity()) &&
          recordsPath(root, { privateDirectory: true }) && inspectedTree(file, protectedPaths) === before,
        "Retention evidence changed during prune");
        rmSync(file, { recursive: true });
        entry.state = "removed";
      } catch (error) {
        entry.reason = error.message;
      }
    }
  }
  return { ok: true, dryRun, ttlDays, target: tracking, tip, entries };
}

const exists = (file) => lstatSync(file, { throwIfNoEntry: false });

async function quarantineDetachedClone({ repo, source, change, target, writers, layout, now, apply, keepWorktree }) {
  const workspace = path.join(layout.worktrees, `${change}-candidate`);
  const marker = path.join(layout.worktrees, `.${change}-candidate.auto-detached.json`);
  if (!exists(workspace) && !exists(marker)) return null;
  const stat = recordsPath(workspace, { privateDirectory: true });
  const info = lstatSync(marker);
  need(stat && info.isFile() && info.nlink === 1 && privatePath(marker, info) &&
    (process.platform === "win32" || (info.mode & 0o7777) === 0o600), "Cached review clone ownership is unverified");
  const saved = parseStrictJson(readBounded(marker, 65_536));
  need(saved.workspace === workspace && saved.source === source && saved.change === change &&
    saved.device === String(stat.dev) && saved.inode === String(stat.ino) && oid.test(saved.target ?? ""), "Cached review clone identity differs");
  need(recordsPath(path.join(workspace, ".git")) &&
    realpathSync(git(workspace, "rev-parse", "--show-toplevel")) === workspace &&
    realpathSync(git(workspace, "rev-parse", "--path-format=absolute", "--git-common-dir")) === path.join(workspace, ".git") &&
    git(workspace, "rev-parse", "HEAD") === saved.target && git(workspace, "branch", "--show-current") === "" &&
    !git(workspace, "status", "--porcelain=v1", "--untracked-files=no", "--ignore-submodules=none"),
  "Cached review clone is no longer an unmodified detached checkout");
  git(repo, "merge-base", "--is-ancestor", saved.target, target);
  if (keepWorktree) return { workspace, state: "retained", reason: "OPERATOR_KEEP_WORKTREE" };
  need(writers?.verified === true && typeof writers.reference === "string" && writers.reference.trim() &&
    Array.isArray(writers.idle) && writers.idle.includes(workspace), "Cached review clone writer settlement is unverified");
  if (!apply) return { workspace, state: "eligible", reason: null };
  const quarantine = await scratchQuarantine(layout.trash, change, now);
  need(lstatSync(quarantine).dev === stat.dev, "Cached review clone crosses filesystems");
  await renameRecordsFile(workspace, path.join(quarantine, "review-workspace"));
  await renameRecordsFile(marker, path.join(quarantine, "review-workspace.json"));
  need(!exists(workspace) && !exists(marker), "Cached review clone retirement is incomplete");
  return { workspace, quarantine, state: "removed", reason: null };
}

async function quarantineWorktree(repo, item, layout, change, now) {
  const { workspace, head } = item;
  need(path.dirname(workspace) === layout.worktrees && recordsPath(layout.worktrees, { privateDirectory: true }),
    "Cached worktree parent must be private");
  const stat = recordsPath(workspace);
  const owned = stat && (process.platform === "win32" ? privatePath(workspace, stat) :
    stat.uid === process.getuid() && (stat.mode & 0o022) === 0);
  need(owned && git(workspace, "rev-parse", "HEAD") === head && git(workspace, "branch", "--show-current") === "",
    "Cached worktree identity changed");
  const quarantine = await scratchQuarantine(layout.trash, change, now);
  const contents = path.join(quarantine, "contents");
  recordsPath(contents, { create: true, privateDirectory: true });
  need(lstatSync(contents).dev === stat.dev, "Cached worktree crosses filesystems");
  const untracked = git(workspace, "ls-files", "--others", "--directory", "-z").split("\0").filter(Boolean);
  for (const entry of untracked) {
    const relative = entry.replace(/\/$/, "");
    need(relative.split("/").every((part) => part && ![".", "..", ".git"].includes(part.toLowerCase())) &&
      !path.isAbsolute(relative) && !relative.includes("\\"), "Unverified untracked path in cached worktree");
    const from = path.join(workspace, relative), to = path.join(contents, relative);
    need(recordsPath(path.dirname(from)) && !exists(to) && lstatSync(from).dev === stat.dev,
      "Untracked path is unavailable or crosses filesystems");
    recordsPath(path.dirname(to), { create: true, privateDirectory: true });
    await renameRecordsFile(from, to);
  }
  need(!git(workspace, "status", "--porcelain=v1", "--untracked-files=all", "--ignored", "--ignore-submodules=none"),
    "Cached worktree changed during quarantine");
  git(repo, "worktree", "remove", "--", workspace);
  need(!exists(workspace), "Cached worktree path remains after removal");
  return { ...item, state: "removed", quarantine };
}

// Called only after protected archive, receipt and issue acceptance readback.
export async function finishScratch({ repo, source, repository, change, target, ownership, writers, keepWorktree,
  recordsLayout, apply, now }) {
  const layout = repositoryRecords({ ...recordsLayout, repo, change });
  const options = { repo, repository, change, target, ownership, writers, keepWorktree, scratchRoot: layout.worktrees };
  if (!recordsPath(layout.worktrees, { privateDirectory: true })) return retirementInventory(options);
  const gateRoots = readdirSync(layout.worktrees).filter((name) => name.startsWith(`${change}-gates-`));
  need(keepWorktree || gateRoots.length === 0, "Unsettled gate scratch requires verified evidence before retirement");
  // Read back clone identity before moving it, and verify registered ownership separately.
  const clone = await quarantineDetachedClone({ repo, source, change, target, writers, layout, now, apply: false, keepWorktree });
  const inventory = retirementInventory(options);
  if (!apply || inventory.some(({ state }) => state === "blocked")) return clone ? [...inventory, clone] : inventory;
  const results = [];
  for (const item of inventory) {
    if (item.quarantine && item.state === "eligible") {
      const removed = await quarantineWorktree(repo, item, layout, change, now);
      const current = retirementInventory(options).find(({ workspace }) => workspace === item.workspace);
      need(current?.state === "removed", "Cached worktree registration remains after removal");
      results.push(removed);
    } else results.push(item);
  }
  if (clone) results.push(await quarantineDetachedClone({ repo, source, change, target, writers, layout, now, apply, keepWorktree }));
  return results;
}

export async function runDeliveryCli(deliveryCommand, argv) {
  try {
    const [command, ...args] = argv;
    const recordsCommand = ["records-paths", "prune"].includes(command);
    const watchCommand = command === "pr-watch";
    const pathOptions = ["repo", "target", "project", "change", "config-root", "records-root", "cache-root", "host-config", "ttl-days"];
    const { values } = parseArgs({ args, options: { input: { type: "string", multiple: true }, json: { type: "boolean" },
      "settle-all": { type: "boolean" }, ...(watchCommand ? { repo: { type: "string", multiple: true }, help: { type: "boolean" } } : {}),
      ...(recordsCommand ? { "dry-run": { type: "boolean" },
        ...Object.fromEntries(pathOptions.map((key) => [key, { type: "string" }])) } : {}) } });
    if (watchCommand && values.help) {
      writeFileSync(1, "Usage: delivery-cli.mjs pr-watch --input <file> [--repo <owner/repo>] [--settle-all] [--json]\n" +
        "Poll an existing pull request read-only at the exact head. Input supplies number, head, timeoutMs, intervalMs, " +
        "repository (or --repo), and requiredChecks when settling all checks.\n");
      return;
    }
    need(values.input ? values.input.length === 1 : recordsCommand, "Expected one --input JSON file");
    need(!values["settle-all"] || command === "pr-watch", "--settle-all is only valid for pr-watch");
    const input = values.input ? readJson(values.input[0]) : {};
    if (watchCommand && values.repo) {
      const [repository] = values.repo;
      need(values.repo.length === 1 && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) &&
        (input.repository === undefined || typeof input.repository === "string" &&
          input.repository.toLowerCase() === repository.toLowerCase()),
        "Conflicting PR repository selection");
      input.repository ??= repository;
    }
    if (recordsCommand) {
      for (const key of pathOptions) if (values[key] !== undefined) {
        const field = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        input[field] = key === "ttl-days" ? Number(values[key]) : values[key];
      }
      if (values["dry-run"]) input.dryRun = true;
      need(command === "prune" || !values["dry-run"] && values["ttl-days"] === undefined, "TTL and dry-run are prune options");
      input.repo ??= realpathSync(process.cwd());
    }
    need(!values["settle-all"] || input.settleAll !== false, "Conflicting settle-all selection");
    if (values["settle-all"]) input.settleAll = true;
    const result = await deliveryCommand(command, input);
    writeFileSync(1, `${JSON.stringify(result)}\n`);
    if (result.ok === false || command === "pr-watch" &&
        (result.state === "timeout" || input.settleAll && result.state !== "complete")) process.exitCode = 1;
  } catch (error) {
    writeFileSync(1, `${JSON.stringify({ schemaVersion: 1, ok: false, error: error.message })}\n`);
    process.exitCode = 1;
  }
}

export function archivePattern(change) {
  return new RegExp(`^openspec/changes/archive/\\d{4}-\\d{2}-\\d{2}-${change}/`);
}

const sameEntry = (a, b) => Boolean(a && b && a.oid === b.oid && a.mode === b.mode && a.type === b.type);
const isEvidence = (relative) => relative.startsWith("evidence/") && /\.(?:json|md|txt|log)$/.test(relative);
export const isRegular = (entry) => entry?.mode === "100644" && entry.type === "blob";
export function archivesIn(tree, change) {
  const pattern = archivePattern(change);
  return [...new Set([...tree.keys()].filter((file) => pattern.test(file)).map((file) => file.match(pattern)[0]))];
}
// One commit edge may only add new evidence or move the package into one archive.
export function verifyArchiveEdge(before, after, change, label) {
  const active = `${planningLayout(change).directory}/`;
  const pattern = archivePattern(change);
  for (const file of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(file);
    const current = after.get(file);
    if (sameEntry(old, current)) continue;
    const reject = () => { throw new Error(`Unverified target content: ${file} (${label})`); };
    if (file.startsWith(active)) {
      const relative = file.slice(active.length);
      if (!current) {
        need(archivesIn(after, change).some((prefix) => sameEntry(old, after.get(prefix + relative))), `Unverified target content: ${file} (${label})`);
        continue;
      }
      need(!old && isRegular(current) && isEvidence(relative), `Unverified target content: ${file} (${label})`);
      continue;
    }
    const archive = pattern.test(file) ? file.match(pattern)[0] : null;
    if (!archive) reject();
    const relative = file.slice(archive.length);
    need(!old, `Unverified target content: ${file} (${label})`);
    need((isRegular(current) && isEvidence(relative)) || sameEntry(current, before.get(active + relative)), `Unverified target content: ${file} (${label})`);
  }
}
