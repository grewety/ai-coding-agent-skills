import { lstatSync, mkdirSync, readSync } from "node:fs";
import path from "node:path";
import { discoverWorktrees, git, gitAbsolutePath, sameNativePath, validChangeId, verifyRegisteredWorktree } from "./lib.mjs";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

const limit = 16 * 1024;
const fields = new Set(["worktree_head", "prs", "checks", "orca_run", "herdr_run", "next_action"]);

function validate(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Expected a runtime state JSON object");
  for (const [field, value] of Object.entries(state)) {
    if (!fields.has(field) || typeof value !== "string" || /[\x00-\x1f\x7f]/.test(value)) {
      throw new Error("Runtime state accepts only the documented single-line observation fields");
    }
  }
  if (state.worktree_head !== undefined && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(state.worktree_head)) {
    throw new Error("Runtime worktree_head must be a full Git object ID");
  }
  return state;
}

function recordPath(recordsRoot, id, write) {
  if (!recordsRoot) return null;
  if (!validChangeId(id)) throw new Error("Invalid runtime change ID");
  const root = path.normalize(recordsRoot);
  verifyPrivateDirectory(root);
  const parentGit = git(root, ["rev-parse", "--show-toplevel"], { allowFailure: true });
  if (parentGit.status === 0 || !/not a git repository/i.test(parentGit.stderr)) {
    throw new Error("Runtime records root must be outside Git worktrees");
  }
  let directory = root;
  for (const segment of ["changes", id]) {
    directory = path.join(directory, segment);
    if (write) {
      try { mkdirSync(directory, { mode: 0o700 }); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    } else if (!lstatSync(directory, { throwIfNoEntry: false })) return null;
    verifyPrivateDirectory(directory);
  }
  return path.join(directory, "runtime-state.json");
}

export function readRuntime(recordsRoot, project, id) {
  const file = recordPath(recordsRoot, id, false);
  return file ? readRecord(file, project, id) : null;
}

function readRecord(file, project, id) {
  const bytes = readBytes(file, limit, { missing: true });
  if (!bytes) return null;
  const record = JSON.parse(bytes.toString("utf8"));
  if (record.schemaVersion !== 1 || record.project !== project || record.change_id !== id) {
    throw new Error("Runtime record identity disagrees with the selected brief");
  }
  return validate(record.state);
}

export function storeRuntime(recordsRoot, project, id) {
  if (!recordsRoot) throw new Error("Set RECORDS_ROOT or pass --records-root to record runtime state");
  const buffer = Buffer.alloc(limit + 1);
  let size = 0;
  while (size < buffer.length) {
    const count = readSync(0, buffer, size, buffer.length - size, null);
    if (!count) break;
    size += count;
  }
  if (size > limit) throw new Error("Runtime input exceeds 16 KiB");
  const state = validate(JSON.parse(buffer.subarray(0, size).toString("utf8")));
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, project, change_id: id, state }) + "\n");
  if (bytes.length > limit) throw new Error("Runtime record exceeds 16 KiB");
  const file = recordPath(recordsRoot, id, true);
  publishBytes(file, bytes, {
    replace: true,
    beforePublish() {
      verifyPrivateDirectory(path.dirname(file));
      readRecord(file, project, id);
    },
  });
}

export function checkoutInventory(root) {
  const common = gitAbsolutePath(root, "--git-common-dir");
  if (!common || !sameNativePath(gitAbsolutePath(root, "--show-toplevel"), root)) throw new Error("Select an exact Git checkout root");
  const worktrees = discoverWorktrees(root);
  const selected = worktrees.find(({ path: entry }) => sameNativePath(entry, root));
  if (!selected || !verifyRegisteredWorktree(selected, common)) throw new Error("Selected worktree registration is stale or unverified");
  return { common, worktrees };
}

export function primaryCheckoutProblems({ common, worktrees }, label) {
  const problems = [];
  const primary = worktrees.find(({ isPrimary }) => isPrimary);
  if (!primary || primary.branch !== "main" || !primary.head) {
    problems.push(`${label} primary checkout must be on main with a commit`);
  }
  for (const worktree of worktrees) {
    if (!verifyRegisteredWorktree(worktree, common)) {
      problems.push(`${label} stale or orphaned worktree registration: ${worktree.path}; inspect git worktree list`);
    }
  }
  if (primary && !problems.length) {
    const result = git(primary.path, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none"], { allowFailure: true });
    if (result.status !== 0) problems.push(`${label} primary checkout status unavailable: ${primary.path}`);
    else if (result.stdout) problems.push(`${label} primary checkout dirty: ${primary.path}; settle tracked and untracked changes`);
  }
  return problems;
}
