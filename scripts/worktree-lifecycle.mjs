#!/usr/bin/env node
import { lstatSync, readdirSync, realpathSync, symlinkSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { git } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";

const exists = file => lstatSync(file, { throwIfNoEntry: false });
const samePath = (a, b) => path.relative(a, b) === "";
const windows = process.platform === "win32";

export function within(root, file) {
  const relative = path.relative(root, file);
  return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

// Inspect parents before children so resolving a path never traverses a link.
export function checkedPath(absolute, { allowMissing = false } = {}) {
  const root = path.parse(absolute).root;
  let current = root;
  for (const component of path.relative(root, absolute).split(path.sep).filter(Boolean)) {
    current = path.join(current, component);
    const info = exists(current);
    if (!info && allowMissing) return undefined;
    if (!info || info.isSymbolicLink() || !samePath(current, realpathSync(current))) {
      throw new Error(`Missing or linked path: ${current}`);
    }
  }
  return lstatSync(absolute);
}

export function checkoutRoot(input) {
  if (!input) throw new Error("A checkout path is required");
  const repo = path.resolve(input);
  if (!checkedPath(repo).isDirectory() || !samePath(repo, git(repo, "rev-parse", "--show-toplevel").trimEnd())) {
    throw new Error("Expected an exact Git checkout root");
  }
  return repo;
}

function gitDir(repo, option) {
  const directory = path.resolve(git(repo, "rev-parse", "--path-format=absolute", option).trimEnd());
  if (!checkedPath(directory).isDirectory()) throw new Error("Invalid Git directory");
  return directory;
}

function lifecyclePaths(repoInput, worktreeInput, creating) {
  const repo = checkoutRoot(repoInput);
  const common = gitDir(repo, "--git-common-dir");
  if (!samePath(common, gitDir(repo, "--git-dir"))) throw new Error("Expected the primary Git checkout");
  if (!worktreeInput) throw new Error("A worktree path is required");
  const worktree = path.resolve(worktreeInput);
  if ([repo, common].some(root => within(root, worktree) || within(worktree, root))) {
    throw new Error("Primary and linked worktree paths must be disjoint");
  }
  const current = checkedPath(worktree, { allowMissing: creating });
  if (creating && current) throw new Error(`Worktree destination already exists: ${worktree}`);
  return { repo, worktree, common };
}

function checkBranch(repo, branch) {
  if (!branch || branch.startsWith("-") || branch === "HEAD") throw new Error("Expected a literal branch name");
  git(repo, "check-ref-format", `refs/heads/${branch}`);
}

function clean(repo, allowedLink = false) {
  const exceptLink = allowedLink ? ["--", ".", ":(top,exclude,literal)node_modules"] : [];
  if (allowedLink && git(repo, "ls-files", "-z", "--", "node_modules")) {
    throw new Error("Worktree node_modules is tracked");
  }
  if (git(repo, "status", "--porcelain=v1", "--untracked-files=all", "--ignore-submodules=none", ...exceptLink)) {
    throw new Error(`Checkout must be clean: ${repo}`);
  }
}

function prepareFastForward(repo, skip) {
  if (skip || !git(repo, "remote").split(/\r?\n/).includes("origin")) return () => {};
  clean(repo);
  if (git(repo, "branch", "--show-current").trimEnd() !== "main") {
    throw new Error("Check out primary main or use --skip-ff");
  }
  git(repo, "rev-parse", "--verify", "refs/remotes/origin/main^{commit}");
  return () => {
    clean(repo);
    if (git(repo, "branch", "--show-current").trimEnd() !== "main") {
      throw new Error("Primary branch changed before fast-forward");
    }
    git(repo, "merge", "--ff-only", "refs/remotes/origin/main");
  };
}

function hasRef(repo, ref) {
  return git(repo, "for-each-ref", "--format=%(refname)", ref).split(/\r?\n/).includes(ref);
}

function assertMerged(repo, branch, integration) {
  const target = git(repo, "rev-parse", "--verify", `${integration}^{commit}`).trimEnd();
  try {
    git(repo, "merge-base", "--is-ancestor", `refs/heads/${branch}`, target);
  } catch (error) {
    if (error.status !== 1) throw error;
    throw new Error(`${branch} is not an ancestor of ${integration}. For a verified squash merge, retry with --force-branch.`);
  }
}

function dependencyDirectory(repo) {
  const target = path.join(repo, "node_modules");
  const info = checkedPath(target, { allowMissing: true });
  if (!info) return null;
  if (!info.isDirectory()) throw new Error("Primary node_modules must be a real directory");
  return target;
}

export function createWorktree({
  repo: repoInput, worktree: worktreeInput, branch, base = "main", skipFf = false, linkNodeModules,
}) {
  const { repo, worktree } = lifecyclePaths(repoInput, worktreeInput, true);
  clean(repo);
  checkBranch(repo, branch);
  const resolveBase = () => git(repo, "rev-parse", "--verify", "--end-of-options", `${base}^{commit}`).trimEnd();
  resolveBase();
  const target = linkNodeModules === false ? null : dependencyDirectory(repo);
  if (linkNodeModules === true && !target) throw new Error("Primary node_modules is missing");
  const fastForward = prepareFastForward(repo, skipFf);
  fastForward();
  clean(repo);
  const commit = resolveBase();
  if (target && git(repo, "ls-tree", "-z", commit, "--", "node_modules")) {
    throw new Error("Worktree base already contains node_modules");
  }
  git(repo, "worktree", "add", "-b", branch, "--", worktree, commit);
  if (target) {
    checkoutRoot(worktree);
    const link = path.join(worktree, "node_modules");
    if (exists(link)) throw new Error("Worktree created, but node_modules already exists in the checkout");
    symlinkSync(target, link, windows ? "junction" : "dir");
  }
  return { ok: true, action: "create", repo, worktree, branch, linkedNodeModules: Boolean(target) };
}

function packageWitness(target) {
  if (!target) return null;
  const file = path.join(target, "yaml", "package.json");
  const info = checkedPath(file);
  if (!(info.isFile() && info.size > 0)) throw new Error("Expected a nonempty primary yaml package manifest");
  return { dev: info.dev, ino: info.ino, size: info.size, mtimeMs: info.mtimeMs };
}

function checkRemovalTree(directory, link) {
  for (const name of readdirSync(directory)) {
    const file = path.join(directory, name);
    if (samePath(file, link)) continue;
    const info = lstatSync(file);
    if (info.isSymbolicLink() || !samePath(file, realpathSync(file))) {
      throw new Error(`Refusing to remove a checkout containing another linked path: ${file}`);
    }
    if (info.isDirectory()) checkRemovalTree(file, link);
  }
}

export function retireWorktree({
  repo: repoInput, worktree: worktreeInput, branch, skipFf = false, deleteBranch, forceBranch = false,
  unlink = unlinkSync,
}) {
  const { repo, worktree, common } = lifecyclePaths(repoInput, worktreeInput, false);
  const registered = git(repo, "worktree", "list", "--porcelain", "-z").split("\0");
  if (!registered.some(field => field.startsWith("worktree ") && samePath(worktree, field.slice(9))) ||
      checkoutRoot(worktree) !== worktree || !samePath(gitDir(worktree, "--git-common-dir"), common)) {
    throw new Error("Expected a registered linked worktree of the primary checkout");
  }
  const detected = git(worktree, "branch", "--show-current").trimEnd();
  if (branch !== undefined && branch !== detected) throw new Error("Requested branch does not match the worktree");
  branch = detected;
  const deleting = deleteBranch ?? Boolean(branch);
  if (deleting) checkBranch(repo, branch);
  if (forceBranch && !deleting) throw new Error("--force-branch requires branch deletion");

  const link = path.join(worktree, "node_modules");
  const info = exists(link);
  if (info && !info.isSymbolicLink()) throw new Error("Worktree node_modules is not a symlink or junction");
  const target = dependencyDirectory(repo);
  if (info && (!target || !samePath(realpathSync(link), target))) {
    throw new Error("Worktree node_modules does not point to the primary dependency directory");
  }
  const before = packageWitness(target);
  const remoteMain = "refs/remotes/origin/main";
  const primaryMain = "refs/heads/main";
  const useRemote = !skipFf && git(repo, "remote").split(/\r?\n/).includes("origin") && hasRef(repo, remoteMain);
  const fastForward = prepareFastForward(repo, !useRemote);
  const usePrimaryMain = useRemote || hasRef(repo, primaryMain);
  if (deleting && !forceBranch) {
    assertMerged(repo, branch, useRemote ? remoteMain : usePrimaryMain ? primaryMain : "HEAD");
  }
  clean(worktree, Boolean(info));
  checkRemovalTree(worktree, link);
  if (info) unlink(link);
  if (exists(link)) throw new Error("Worktree node_modules still exists after unlink");
  git(repo, "worktree", "remove", "--", worktree);
  git(repo, "worktree", "prune");
  fastForward();
  if (deleting) {
    // Make Git's second ancestry check use the same local integration branch,
    // even when the topic has an upstream or primary HEAD is on another branch.
    const upstream = forceBranch ? [] : [
      "-c", `branch.${branch}.remote=.`, "-c", `branch.${branch}.merge=${usePrimaryMain ? primaryMain : "HEAD"}`,
    ];
    git(repo, ...upstream, "branch", forceBranch ? "-D" : "-d", "--", branch);
  }
  if (JSON.stringify(before) !== JSON.stringify(packageWitness(dependencyDirectory(repo)))) {
    throw new Error("Primary yaml package integrity changed during retirement");
  }
  return { ok: true, action: "retire", repo, worktree, branch: branch || null, deletedBranch: deleting };
}

const usage = `Usage: node scripts/worktree-lifecycle.mjs <create|retire> --repo <path> --worktree <path> [options]

Shared options
  --repo <path>          Primary Git checkout
  --worktree <path>      Linked worktree path
  --branch <name>        New branch (create) or expected branch (retire)
  --skip-ff              Skip fast-forwarding primary main from origin/main
  --json                 Print the result as JSON
  --help, -h             Show this help

Create options
  --base <revision>      Starting revision (default: main)
  --link-node-modules    Require a link to primary node_modules (automatic when available)
  --no-link-node-modules Skip creating the dependency link

Retire options
  --delete-branch        Delete the branch (default for a branch checkout)
  --no-delete-branch     Keep the branch
  --force-branch         Allow deletion of an unmerged branch when deleting
`;

const commonOptions = {
  repo: { type: "string" },
  worktree: { type: "string" },
  branch: { type: "string" },
  "skip-ff": { type: "boolean" },
  json: { type: "boolean" },
  help: { type: "boolean", short: "h" },
};

const createOptions = { ...commonOptions, base: { type: "string" }, "link-node-modules": { type: "boolean" } };

function hasActionHelp(args) {
  // Stop even if `--` follows a string option. Strict parsing rejects it as an ambiguous value.
  const terminator = args.indexOf("--");
  const end = terminator === -1 ? args.length : terminator;
  for (let index = 0; index < end; index++) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") return true;
    // Both actions reserve known string-option values before strict parsing.
    if (arg.startsWith("--") && createOptions[arg.slice(2)]?.type === "string") index++;
  }
  return false;
}

function main([action, ...args]) {
  if (action === "--help" || action === "-h") return console.log(usage.trimEnd());
  if (action !== "create" && action !== "retire") {
    throw new Error("Usage: worktree-lifecycle.mjs <create|retire> --repo <path> --worktree <path>");
  }
  if (hasActionHelp(args)) return console.log(usage.trimEnd());
  const options = action === "create"
    ? createOptions
    : { ...commonOptions, "delete-branch": { type: "boolean" }, "force-branch": { type: "boolean" } };
  const { values } = parseArgs({ args, options, allowNegative: true });
  if (values.help) return console.log(usage.trimEnd());
  const shared = { repo: values.repo, worktree: values.worktree, branch: values.branch, skipFf: values["skip-ff"] };
  const result = action === "create"
    ? createWorktree({ ...shared, base: values.base, linkNodeModules: values["link-node-modules"] })
    : retireWorktree({ ...shared, deleteBranch: values["delete-branch"], forceBranch: values["force-branch"] });
  console.log(values.json ? JSON.stringify(result) : `${action === "create" ? "Created" : "Retired"} ${result.worktree}`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) {
    console.error(process.argv.includes("--json") ? JSON.stringify({ ok: false, error: error.message }) : error.message);
    process.exitCode = 1;
  }
}
