import { lstatSync, mkdirSync, readSync, realpathSync } from "node:fs";
import path from "node:path";
import { discoverWorktrees, git, gitCheckoutPaths, sameNativePath, validChangeId, verifyRegisteredWorktree } from "./lib.mjs";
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
  if (!path.isAbsolute(recordsRoot)) throw new Error("Runtime records root must be an absolute path");
  const root = path.normalize(recordsRoot);
  if (!sameNativePath(root, realpathSync.native(root))) throw new Error("Runtime records root must use its canonical path");
  verifyPrivateDirectory(root);
  const parentGit = git(root, ["rev-parse", "--show-toplevel"], {
    allowFailure: true, env: { LC_ALL: "C", LANGUAGE: "" },
  });
  if (parentGit.status !== 128 || !/not a git repository/i.test(parentGit.stderr)) {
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

export function canonicalCheckoutRoot(root) {
  if (lstatSync(path.resolve(root)).isSymbolicLink()) throw new Error("Symbolic link or junction in checkout root");
  return realpathSync.native(root);
}

export function checkoutInventory(root, { verifySelected = true } = {}) {
  root = canonicalCheckoutRoot(root);
  const observed = gitCheckoutPaths(root);
  if (!observed || !sameNativePath(observed.top, root)) throw new Error("Select an exact Git checkout root");
  const { common } = observed;
  const worktrees = discoverWorktrees(root);
  const selected = worktrees.find(({ path: entry }) => sameNativePath(entry, root));
  if (!selected || (verifySelected && !verifyRegisteredWorktree(selected, common))) throw new Error("Selected worktree registration is stale or unverified");
  return { root, common, worktrees, ...(!verifySelected && { checkoutPaths: observed }) };
}

export function primaryCheckoutProblems({ root, common, worktrees, checkoutPaths }, label, { product = false } = {}) {
  const problems = [];
  const primary = worktrees.find(({ isPrimary }) => isPrimary);
  let branch = "main";
  if (product && primary) {
    const ref = git(primary.path, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"], { allowFailure: true });
    const target = ref.stdout.trim();
    const prefix = "refs/remotes/origin/";
    if (ref.status === 0 && target.startsWith(prefix) && target !== prefix + "HEAD" &&
        git(primary.path, ["rev-parse", "--verify", "--quiet", `${target}^{commit}`], { allowFailure: true }).status === 0) {
      branch = target.slice(prefix.length);
    } else if (ref.status !== 1 ||
        git(primary.path, ["show-ref", "--verify", "--quiet", "refs/remotes/origin/HEAD"], { allowFailure: true }).status !== 1) {
      problems.push(`${label} origin/HEAD does not resolve to a verified remote-tracking branch`);
    }
  }
  if (!primary || primary.branch !== branch || !primary.head) {
    problems.push(`${label} primary checkout must be on ${branch} with a commit`);
  }
  let primaryDirty;
  for (const worktree of worktrees) {
    const observed = verifyRegisteredWorktree(worktree, common, {
      checkoutPaths: checkoutPaths && sameNativePath(worktree.path, root) ? checkoutPaths : undefined,
      primaryStatus: Boolean(checkoutPaths) && worktree === primary && !problems.length,
    });
    if (!observed) {
      problems.push(`${label} stale or orphaned worktree registration: ${worktree.path}; inspect git worktree list`);
    }
    if (worktree === primary) primaryDirty = observed?.dirty;
  }
  if (primaryDirty) problems.push(`${label} primary checkout dirty: ${primary.path}; settle tracked and untracked changes`);
  if (primary && !problems.length && primaryDirty === undefined) {
    const result = git(primary.path, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status",
      "--porcelain", "--untracked-files=all", "--ignore-submodules=none"], { allowFailure: true });
    if (result.status !== 0) problems.push(`${label} primary checkout status unavailable: ${primary.path}`);
    else if (result.stdout) problems.push(`${label} primary checkout dirty: ${primary.path}; settle tracked and untracked changes`);
  }
  return problems;
}
