#!/usr/bin/env node
import {
  chmodSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync,
  renameSync, rmdirSync, rmSync, symlinkSync, unlinkSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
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
export function checkedPath(absolute, { allowMissing = false, bigint = false } = {}) {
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
  return lstatSync(absolute, { bigint });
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

function isRegistered({ repo, worktree }) {
  const registered = git(repo, "worktree", "list", "--porcelain", "-z").split("\0");
  return registered.some(field => field.startsWith("worktree ") && samePath(worktree, field.slice(9)));
}

function linkedBranch({ repo, worktree, common }, expected) {
  if (!isRegistered({ repo, worktree }) ||
      checkoutRoot(worktree) !== worktree || !samePath(gitDir(worktree, "--git-common-dir"), common)) {
    throw new Error("Expected a registered linked worktree of the primary checkout");
  }
  const branch = git(worktree, "branch", "--show-current").trimEnd();
  if (expected !== undefined && expected !== branch) throw new Error("Requested branch does not match the worktree");
  return branch;
}

const hookStages = ["after_create", "before_run", "after_run", "before_remove"];
const hookLimit = 64 * 1024;
const readerUrl = new URL("../skills/delivery-operations/wiki-delivery-sync/scripts/record-io.mjs", import.meta.url);
let readBytes;

async function prepareReader() {
  // Minimal archive checkouts can still import the synchronous path and Git helpers.
  if (exists(readerUrl)) ({ readBytes } = await import(readerUrl.href));
}

const hookKeys = (value, allowed) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).every(key => allowed.includes(key));
const argvString = value => typeof value === "string" && !value.includes("\0");

function boundedTimeout(value) {
  if (!Number.isInteger(value) || value < 1 || value > 300_000) {
    throw new Error("Hook timeout must be an integer from 1 to 300000 milliseconds");
  }
  return value;
}

function loadHooks(repo, worktree, { hooksFile, hookTimeoutMs } = {}) {
  if (!hooksFile) throw new Error("An explicit --hooks-file is required");
  const file = path.resolve(repo, hooksFile);
  const info = checkedPath(file);
  if (!info.isFile() || info.size > hookLimit) throw new Error("Expected a regular hooks file within the size limit");
  // Explicit absolute paths may also name a checked config outside either checkout.
  if (!path.isAbsolute(hooksFile) && !within(repo, file) && !within(worktree, file)) {
    throw new Error("A relative hooks file must stay inside the repository or worktree");
  }
  if (!readBytes) throw new Error("Lifecycle hooks require the checkout's bounded config reader");
  const config = JSON.parse(readBytes(file, hookLimit).toString("utf8"));
  if (!hookKeys(config, ["schemaVersion", "hooks"]) || config.schemaVersion !== 1 ||
      !hookKeys(config.hooks, hookStages)) throw new Error("Expected schemaVersion 1 and known lifecycle hook stages");
  const fallback = boundedTimeout(hookTimeoutMs ?? 30_000);
  return new Map(Object.entries(config.hooks).map(([stage, entry]) => {
    const hook = Array.isArray(entry) ? { command: entry[0], args: entry.slice(1) } : entry;
    if (!hookKeys(hook, ["command", "args", "timeoutMs"])) throw new Error(`Invalid hook for ${stage}`);
    const { command, args = [], timeoutMs = fallback } = hook;
    if (!argvString(command) || !command.trim() || !Array.isArray(args) || !args.every(argvString)) {
      throw new Error(`Expected a command and string arguments for ${stage}`);
    }
    const executable = command.split(/[\\/]/).at(-1);
    if (/^(?:(?:ba|da|z|k|c|tc|fi|a)?sh|busybox|cmd|powershell|pwsh)(?:\.exe)?$|\.(?:cmd|bat)$/i.test(executable)) {
      throw new Error(`Use a direct executable or a Node script for ${stage}`);
    }
    return [stage, { command, args, timeout: boundedTimeout(timeoutMs) }];
  }));
}

function invokeHook(hooks, stage, { worktree, branch, projectKey = "", changeId = "" }) {
  const hook = hooks.get(stage);
  if (!hook) return { ok: true, stage, status: "skipped" };
  if (!checkedPath(worktree).isDirectory()) throw new Error("Expected a worktree directory");
  const { command, args, timeout } = hook;
  const result = spawnSync(command, args, {
    cwd: worktree, shell: false, windowsHide: true, timeout, killSignal: "SIGKILL",
    maxBuffer: 2 * 1024 * 1024, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, DELIVERY_WORKTREE_PATH: worktree, DELIVERY_BRANCH: branch,
      DELIVERY_PROJECT_KEY: projectKey, DELIVERY_CHANGE_ID: changeId, DELIVERY_HOOK_STAGE: stage },
  });
  const diagnostic = { stage, exitCode: result.status, signal: result.signal,
    stdout: result.stdout, stderr: result.stderr };
  if (result.error || result.status !== 0) {
    const reason = result.error?.code ?? (result.signal || `exit ${result.status}`);
    throw Object.assign(new Error(`Lifecycle hook ${stage} failed (${reason}) in ${worktree}`),
      { hook: { ...diagnostic, code: result.error?.code ?? null } });
  }
  return { ok: true, status: "ran", ...diagnostic };
}

export function runWorktreeHook(options) {
  const { stage } = options;
  if (!hookStages.includes(stage)) throw new Error("Expected a known lifecycle hook stage");
  const paths = lifecyclePaths(options.repo, options.worktree, false);
  const branch = linkedBranch(paths, options.branch);
  const hooks = loadHooks(paths.repo, paths.worktree, options);
  return { action: "hook", ...paths, branch, ...invokeHook(hooks, stage, { ...options, ...paths, branch }) };
}

function checkBranch(repo, branch) {
  if (!branch || branch.startsWith("-") || branch === "HEAD") throw new Error("Expected a literal branch name");
  git(repo, "check-ref-format", `refs/heads/${branch}`);
}

function clean(repo, allowDependencies = false) {
  const exceptDependencies = allowDependencies ? ["--", ".", ":(top,exclude,literal)node_modules"] : [];
  if (allowDependencies && (git(repo, "ls-files", "-z", "--", "node_modules") ||
      git(repo, "ls-tree", "-z", "HEAD", "--", "node_modules"))) {
    throw new Error("Worktree node_modules is tracked");
  }
  if (git(repo, "status", "--porcelain=v1", "--untracked-files=all", "--ignore-submodules=none", ...exceptDependencies)) {
    throw new Error(`Checkout must be clean: ${repo}`);
  }
}

function prepareFastForward(repo, skip) {
  if (skip || !git(repo, "remote").split(/\r?\n/).includes("origin")) return () => false;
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
    return true;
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

const packageLimit = 1024 * 1024;
const packageName = /^(?:@[a-z\d][a-z\d._-]*\/)?[a-z\d][a-z\d._-]*$/i;
const installHint = "Run npm ci in the primary checkout.";

function runtimeDependencies(repo) {
  const file = path.join(repo, "package.json");
  const info = checkedPath(file, { allowMissing: true });
  if (!info) return [];
  if (!readBytes) throw new Error("Primary dependency manifest validation requires the checkout's bounded reader");
  if (!info.isFile() || info.size > packageLimit) {
    throw new Error("Expected a readable regular primary package.json within the size limit");
  }
  const config = JSON.parse(readBytes(file, packageLimit).toString("utf8"));
  const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
  if (!isObject(config) || (Object.hasOwn(config, "dependencies") && !isObject(config.dependencies))) {
    throw new Error("Expected primary package.json with an optional dependencies object");
  }
  return Object.keys(config.dependencies ?? {});
}

function verifyDependencies(repo, target) {
  const dependencies = runtimeDependencies(repo);
  if (!dependencies.length) {
    const entries = readdirSync(target);
    if (!entries.length) throw new Error(`Primary node_modules is empty. ${installHint}`);
    if (entries.includes("yaml")) dependencies.push("yaml");
  }
  for (const name of dependencies) {
    if (!packageName.test(name) || name.trim() !== name || name.includes("..") ||
        name.endsWith(".") || name.includes("./")) {
      throw new Error(`Invalid dependency name in primary package.json: ${JSON.stringify(name)}`);
    }
    const manifest = path.join(target, ...name.split("/"), "package.json");
    try {
      const info = checkedPath(manifest);
      if (!info.isFile() || info.size === 0) throw new Error("Expected a nonempty regular package manifest");
    } catch (error) {
      throw new Error(`Primary dependency ${name} is missing or incomplete. ${installHint} ${error.message}`, { cause: error });
    }
  }
}

function containedLinkTarget(file, root) {
  let target;
  try { target = realpathSync(file); }
  catch { throw new Error(`Refusing an unresolved dependency link: ${file}`); }
  if (!within(root, target)) throw new Error(`Dependency link escapes its allowed root: ${file}`);
  return target;
}

function dependencyEntries(root) {
  const entries = [];
  function walk(directory) {
    for (const name of readdirSync(directory)) {
      const file = path.join(directory, name);
      const info = lstatSync(file);
      if (info.isSymbolicLink()) {
        const target = containedLinkTarget(file, root);
        const targetInfo = checkedPath(target);
        if (!targetInfo.isDirectory() && !targetInfo.isFile()) throw new Error(`Unsupported link target: ${file}`);
        entries.push({ file, target, directory: targetInfo.isDirectory() });
        continue;
      }
      if (!samePath(file, realpathSync(file)) || (!info.isDirectory() && !info.isFile())) {
        throw new Error(`Unsupported dependency path: ${file}`);
      }
      entries.push({ file, directory: info.isDirectory() });
      if (info.isDirectory()) walk(file);
    }
  }
  walk(root);
  return entries;
}

function copyDependencies(source, destination, entries) {
  const stage = mkdtempSync(path.join(path.dirname(destination), ".node-modules-"));
  try {
    for (const { file, target, directory } of entries) {
      const relative = path.relative(source, file);
      const copy = path.join(stage, relative);
      if (target) {
        const mapped = path.relative(source, target);
        const linkTarget = windows && directory
          ? path.join(destination, mapped)
          : path.relative(path.dirname(copy), path.join(stage, mapped));
        symlinkSync(linkTarget || ".", copy, directory ? (windows ? "junction" : "dir") : "file");
      } else {
        const info = lstatSync(file);
        if (!samePath(file, realpathSync(file))) throw new Error(`Dependency path changed during copy: ${file}`);
        if (directory && info.isDirectory()) mkdirSync(copy);
        else if (!directory && info.isFile()) copyFileSync(file, copy, constants.COPYFILE_EXCL);
        else throw new Error(`Dependency path changed during copy: ${file}`);
      }
    }
    if (exists(destination)) throw new Error("Worktree node_modules appeared during copy");
    renameSync(stage, destination);
  } catch (error) {
    // The staging directory was created here, directly inside the verified worktree.
    try {
      const info = checkedPath(stage, { allowMissing: true });
      if (info) {
        if (!info.isDirectory()) throw new Error("Expected a staging directory");
        rmSync(stage, { recursive: true, maxRetries: 2 });
      }
    } catch (cleanupError) {
      throw new Error(`${error.message}. Could not clean up dependency staging at ${stage}: ${cleanupError.message}`,
        { cause: error });
    }
    throw error;
  }
}

export function createWorktree({
  repo: repoInput, worktree: worktreeInput, branch, base = "main", skipFf = false, linkNodeModules,
  copyNodeModules = false, runHooks = false, ...hookOptions
}) {
  if (copyNodeModules && linkNodeModules !== undefined) {
    throw new Error("--copy-node-modules is mutually exclusive with --link-node-modules and --no-link-node-modules");
  }
  const paths = lifecyclePaths(repoInput, worktreeInput, true);
  const { repo, worktree } = paths;
  const hooks = runHooks ? loadHooks(repo, worktree, hookOptions) : null;
  clean(repo);
  checkBranch(repo, branch);
  const resolveBase = () => git(repo, "rev-parse", "--verify", "--end-of-options", `${base}^{commit}`).trimEnd();
  resolveBase();
  const target = linkNodeModules === false ? null : dependencyDirectory(repo);
  if ((linkNodeModules === true || copyNodeModules) && !target) {
    throw new Error(`Primary node_modules is missing. ${installHint}`);
  }
  if (target) verifyDependencies(repo, target);
  let entries = copyNodeModules ? dependencyEntries(target) : null;
  const fastForward = prepareFastForward(repo, skipFf);
  if (fastForward() && target) {
    verifyDependencies(repo, target);
    if (copyNodeModules) entries = dependencyEntries(target);
  }
  clean(repo);
  const commit = resolveBase();
  if (target && git(repo, "ls-tree", "-z", commit, "--", "node_modules")) {
    throw new Error("Worktree base already contains node_modules");
  }
  git(repo, "worktree", "add", "-b", branch, "--", worktree, commit);
  if (target) {
    try {
      checkoutRoot(worktree);
      const link = path.join(worktree, "node_modules");
      if (exists(link)) throw new Error("node_modules already exists in the checkout");
      if (copyNodeModules) copyDependencies(target, link, entries);
      else symlinkSync(target, link, windows ? "junction" : "dir");
    } catch (error) {
      const action = copyNodeModules ? "copy" : "link";
      throw new Error(`Worktree ${worktree} and branch ${branch} were created, but dependency ${action} failed: ${error.message}`,
        { cause: error });
    }
  }
  const hook = hooks && invokeHook(hooks, "after_create",
    { ...hookOptions, worktree, branch: linkedBranch(paths, branch) });
  return { ok: true, action: "create", repo, worktree, branch, ...(hook && { hook }),
    linkedNodeModules: Boolean(target) && !copyNodeModules, copiedNodeModules: copyNodeModules };
}

function packageWitness(target, allowMissing = false) {
  if (!target) return null;
  const file = path.join(target, "yaml", "package.json");
  const info = checkedPath(file, { allowMissing });
  if (!info) return null;
  if (!(info.isFile() && info.size > 0)) throw new Error("Expected a nonempty primary yaml package manifest");
  return { dev: info.dev, ino: info.ino, size: info.size, mtimeMs: info.mtimeMs };
}

function dependencyDirectoryIdentity(target) {
  if (!target) return null;
  const { dev, ino } = checkedPath(target, { bigint: true });
  return `${dev}:${ino}`;
}

function removalIdentity(info) {
  const identity = `${info.dev}:${info.ino}:${info.birthtimeNs}`;
  return info.isDirectory() ? identity : `${identity}:${info.size}:${info.mtimeNs}`;
}

function checkRemovalTree(directory, options) {
  const { link, worktree, copiedRoot, containedLinks, inventory } = options;
  for (const name of readdirSync(directory)) {
    const file = path.join(directory, name);
    if (link && samePath(file, link)) continue;
    const info = lstatSync(file, { bigint: true });
    if (info.isSymbolicLink() && copiedRoot && within(copiedRoot, file)) {
      containedLinkTarget(file, worktree);
      containedLinks.push(file);
      continue;
    }
    if (info.isSymbolicLink() || !samePath(file, realpathSync(file))) {
      throw new Error(`Refusing to remove a checkout containing another linked path: ${file}`);
    }
    if (info.isDirectory()) checkRemovalTree(file, options);
    if (!copiedRoot || !within(copiedRoot, file)) inventory.set(file, removalIdentity(info));
  }
}

function waitForRetry(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function removeVerifiedWorktree(paths, branch, inventory, remove, removeDirectory, wait) {
  const { repo, worktree } = paths;
  const delays = [50, 100, 200, 400];
  let residual = false;
  for (let attempt = 0; ; attempt++) {
    try {
      if (attempt) {
        const registered = isRegistered(paths);
        if (residual && registered) throw new Error(`Worktree registration changed: ${worktree}`);
        residual = !registered;
        const root = checkedPath(worktree, { allowMissing: residual, bigint: true });
        if (!root) return;
        if (!root.isDirectory() || removalIdentity(root) !== inventory.get(worktree)) {
          throw new Error(`Worktree root changed: ${worktree}`);
        }
        if (registered) {
          linkedBranch(paths, branch);
          clean(worktree);
        }
        // Git may have removed any subset of the original entries, including .git.
        const remaining = new Map();
        checkRemovalTree(worktree, { worktree, inventory: remaining });
        for (const [file, identity] of remaining) {
          if (inventory.get(file) !== identity) throw new Error(`Worktree contents changed: ${file}`);
        }
        if (residual) {
          // Children precede parents. Never recursively delete an uninspected entry.
          for (const [file, identity] of remaining) {
            const info = checkedPath(file, { bigint: true });
            if (removalIdentity(info) !== identity) throw new Error(`Worktree entry changed: ${file}`);
            if (info.isDirectory()) {
              removeDirectory(file);
              continue;
            }
            // Check for a single-link regular file before chmod and recheck removalIdentity
            // afterward to detect concurrent swaps. The path-based chmod is not atomic.
            if (process.platform === "win32" && info.isFile() && info.nlink === 1n && !(info.mode & 0o200n)) {
              chmodSync(file, 0o666);
              const current = checkedPath(file, { bigint: true });
              if (removalIdentity(current) !== identity) throw new Error(`Worktree entry changed: ${file}`);
            }
            unlinkSync(file);
          }
          if (removalIdentity(checkedPath(worktree, { bigint: true })) !== inventory.get(worktree)) {
            throw new Error(`Worktree root changed: ${worktree}`);
          }
          removeDirectory(worktree);
          return;
        }
      }
      remove(repo, "worktree", "remove", "--", worktree);
      return;
    } catch (error) {
      const stderr = error?.stderr?.toString().trim() ?? "";
      if (!["EACCES", "EBUSY", "EPERM", "ENOTEMPTY"].includes(error?.code) &&
          !/(?:^|:\s*)(?:EACCES|EBUSY|EPERM|ENOTEMPTY|Permission denied|Directory not empty|Device or resource busy)$/im.test(stderr)) {
        throw error;
      }
      if (attempt === delays.length) {
        const detail = stderr || error?.message || String(error);
        const reason = `${error?.code ?? ""} ${detail}`.trim();
        const action = residual ? "Residual cleanup" : "Git worktree removal";
        throw new Error(`${action} for ${worktree} failed after ${attempt + 1} attempts: ${reason}`, { cause: error });
      }
      wait(delays[attempt]);
    }
  }
}

export function retireWorktree({
  repo: repoInput, worktree: worktreeInput, branch, skipFf = false, deleteBranch, forceBranch = false,
  removeCopiedNodeModules = false, unlink = unlinkSync, runHooks = false,
  remove = git, removeDirectory = rmdirSync, wait = waitForRetry, ...hookOptions
}) {
  const paths = lifecyclePaths(repoInput, worktreeInput, false);
  const { repo, worktree } = paths;
  branch = linkedBranch(paths, branch);
  const deleting = deleteBranch ?? Boolean(branch);
  if (deleting) checkBranch(repo, branch);
  if (forceBranch && !deleting) throw new Error("--force-branch requires branch deletion");

  let hook;
  if (runHooks) {
    hook = invokeHook(loadHooks(repo, worktree, hookOptions), "before_remove", { ...hookOptions, worktree, branch });
    linkedBranch(paths, branch);
  }
  const link = path.join(worktree, "node_modules");
  const info = exists(link);
  const copied = Boolean(info && removeCopiedNodeModules && info.isDirectory() && checkedPath(link).isDirectory());
  if (info?.isDirectory() && !copied) {
    const refusal = "Worktree node_modules is a real directory, not a symlink or junction. Use --remove-copied-node-modules to safely remove a verified untracked worktree directory.";
    let recovery = "";
    try {
      const primary = dependencyDirectory(repo);
      if (!primary || readdirSync(primary).length === 0) {
        recovery = " Primary node_modules is missing or empty. Run npm ci --offline in the primary checkout and use --copy-node-modules for sandboxed Drivers such as Windows Codex.";
      }
    } catch {
      // An unavailable inspection must preserve the original retirement refusal.
    }
    throw new Error(refusal + recovery);
  }
  if (info && !info.isSymbolicLink() && !copied) {
    throw new Error("Worktree node_modules is not a symlink or junction. Use --remove-copied-node-modules for a real directory.");
  }
  const target = dependencyDirectory(repo);
  if (info?.isSymbolicLink() && (!target || !samePath(realpathSync(link), target))) {
    throw new Error("Worktree node_modules does not point to the primary dependency directory");
  }
  const before = packageWitness(target, copied);
  const primaryDirectoryBefore = copied && !before && dependencyDirectoryIdentity(target);
  const remoteMain = "refs/remotes/origin/main";
  const primaryMain = "refs/heads/main";
  const useRemote = !skipFf && git(repo, "remote").split(/\r?\n/).includes("origin") && hasRef(repo, remoteMain);
  const fastForward = prepareFastForward(repo, !useRemote);
  const usePrimaryMain = useRemote || hasRef(repo, primaryMain);
  if (deleting && !forceBranch) {
    assertMerged(repo, branch, useRemote ? remoteMain : usePrimaryMain ? primaryMain : "HEAD");
  }
  clean(worktree, Boolean(info));
  const containedLinks = [];
  const inventory = new Map([[worktree, removalIdentity(checkedPath(worktree, { bigint: true }))]]);
  checkRemovalTree(worktree, { link: copied ? null : link, worktree, copiedRoot: copied ? link : null, containedLinks, inventory });
  if (copied) {
    for (const file of containedLinks) unlinkSync(file);
    if (!checkedPath(link).isDirectory()) throw new Error("Worktree node_modules changed before removal");
    rmSync(link, { recursive: true, maxRetries: 6, retryDelay: 50 });
    if (primaryDirectoryBefore && primaryDirectoryBefore !== dependencyDirectoryIdentity(dependencyDirectory(repo))) {
      throw new Error("Primary node_modules identity changed during copied dependency cleanup");
    }
  } else if (info) unlink(link);
  if (exists(link)) throw new Error("Worktree node_modules still exists after unlink");
  removeVerifiedWorktree(paths, branch, inventory, remove, removeDirectory, wait);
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
  if ((!copied || before) && JSON.stringify(before) !== JSON.stringify(packageWitness(dependencyDirectory(repo)))) {
    throw new Error("Primary yaml package integrity changed during retirement");
  }
  return { ok: true, action: "retire", repo, worktree, branch: branch || null, deletedBranch: deleting, ...(hook && { hook }) };
}

const usage = `Usage: node scripts/worktree-lifecycle.mjs <create|retire|hook> --repo <path> --worktree <path> [options]

Shared options
  --repo <path>          Primary Git checkout
  --worktree <path>      Linked worktree path
  --branch <name>        New branch (create) or expected branch (retire)
  --skip-ff              Skip fast-forwarding primary main from origin/main
  --json                 Print the result as JSON
  --help, -h             Show this help

Hook options
  --run-hooks            Opt into after_create or before_remove on create or retire
  --stage <stage>        Stage for hook: after_create, before_run, after_run, before_remove
  --hooks-file <path>    Explicit schemaVersion 1 JSON config (relative to --repo or absolute)
  --project-key <key>    Optional delivery project key
  --change-id <id>       Optional delivery change ID
  --hook-timeout-ms <ms> Default hook timeout (1-300000 ms, default 30000)

Create options
  --base <revision>      Starting revision (default: main)
  --link-node-modules    Require a link to primary node_modules (automatic when available)
  --no-link-node-modules Skip creating the dependency link
  --copy-node-modules    Copy primary node_modules into the worktree (exclusive with link options)

Retire options
  --remove-copied-node-modules Remove a verified untracked local node_modules directory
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

const hookOptions = {
  "hooks-file": { type: "string" }, "project-key": { type: "string" }, "change-id": { type: "string" },
  "hook-timeout-ms": { type: "string" },
};
const explicitHookOptions = { ...commonOptions, ...hookOptions, stage: { type: "string" } };
const lifecycleOptions = { ...commonOptions, ...hookOptions, "run-hooks": { type: "boolean" } };
const createOptions = {
  ...lifecycleOptions, base: { type: "string" }, "link-node-modules": { type: "boolean" },
  "copy-node-modules": { type: "boolean" },
};

function hasActionHelp(args) {
  // Stop even if `--` follows a string option. Strict parsing rejects it as an ambiguous value.
  const terminator = args.indexOf("--");
  const end = terminator === -1 ? args.length : terminator;
  for (let index = 0; index < end; index++) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") return true;
    // Reserve known string-option values before strict parsing.
    if (arg.startsWith("--") && (createOptions[arg.slice(2)] ?? explicitHookOptions[arg.slice(2)])?.type === "string") index++;
  }
  return false;
}

async function main([action, ...args]) {
  if (action === "--help" || action === "-h") return console.log(usage.trimEnd());
  if (!["create", "retire", "hook"].includes(action)) {
    throw new Error("Usage: worktree-lifecycle.mjs <create|retire|hook> --repo <path> --worktree <path>");
  }
  if (hasActionHelp(args)) return console.log(usage.trimEnd());
  const options = action === "create"
    ? createOptions
    : action === "hook" ? explicitHookOptions
    : { ...lifecycleOptions, "delete-branch": { type: "boolean" }, "force-branch": { type: "boolean" },
      "remove-copied-node-modules": { type: "boolean" } };
  const { values } = parseArgs({ args, options, allowNegative: true });
  if (values.help) return console.log(usage.trimEnd());
  if (action !== "hook" && !values["run-hooks"]) {
    const option = Object.keys(hookOptions).find(name => values[name] !== undefined);
    if (option) throw new Error(`--${option} requires --run-hooks on ${action}`);
  }
  const rawTimeout = values["hook-timeout-ms"];
  if (rawTimeout !== undefined && !/^\d+$/.test(rawTimeout)) throw new Error("Expected an integer --hook-timeout-ms");
  const shared = { repo: values.repo, worktree: values.worktree, branch: values.branch, skipFf: values["skip-ff"],
    runHooks: values["run-hooks"], hooksFile: values["hooks-file"], projectKey: values["project-key"],
    changeId: values["change-id"], hookTimeoutMs: rawTimeout === undefined ? undefined : Number(rawTimeout) };
  if (action === "hook" || shared.runHooks || (action === "create" && values["link-node-modules"] !== false)) {
    await prepareReader();
  }
  const result = action === "create"
    ? createWorktree({ ...shared, base: values.base, linkNodeModules: values["link-node-modules"],
      copyNodeModules: values["copy-node-modules"] })
    : action === "hook" ? runWorktreeHook({ ...shared, stage: values.stage })
    : retireWorktree({ ...shared, deleteBranch: values["delete-branch"], forceBranch: values["force-branch"],
      removeCopiedNodeModules: values["remove-copied-node-modules"] });
  if (values.json) return console.log(JSON.stringify(result));
  const hook = action === "hook" ? result : result.hook;
  if (hook?.stdout) process.stdout.write(hook.stdout);
  if (hook?.stderr) process.stderr.write(hook.stderr);
  console.log(action === "hook" ? `Hook ${result.stage}: ${result.status}` :
    `${action === "create" ? "Created" : "Retired"} ${result.worktree}`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); }
  catch (error) {
    if (process.argv.includes("--json")) {
      console.error(JSON.stringify({ ok: false, error: error.message, ...(error.hook && { hook: error.hook }) }));
    } else {
      console.error(error.message);
      const output = error.hook?.stderr?.trim() || error.hook?.stdout?.trim();
      if (output) console.error(output.length > 2048 ? `${output.slice(0, 2048)}…` : output);
    }
    process.exitCode = 1;
  }
} else {
  // Prepare the optional ESM dependency before exposing synchronous calls to importers.
  await prepareReader();
}
