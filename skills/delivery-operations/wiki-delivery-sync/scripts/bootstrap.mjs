#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { initOverview } from "./wiki-env-probe.mjs";
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assertUnlinkedPath, sameNativePath } from "./lib.mjs";
import { addProject, initVault, validateProject, verifyBoundRepository } from "./scaffold.mjs";

const wiki = fileURLToPath(new URL("wiki.mjs", import.meta.url));
const env = process.env;
const help = "Usage: delivery-wiki init [<dir> | --dir <dir>] [--dry-run] [--yes] [--no-hooks]\n" +
  "  [--project <key> --repository <owner/name> --repository-root <checkout> [--repository-host <host>]]";
const text = { type: "string" };
const flag = { type: "boolean" };

function nodeInfo(file) {
  try { return lstatSync(file, { bigint: true }); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}

function git(args, allowed = [0]) {
  const result = spawnSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (result.error || !allowed.includes(result.status)) {
    throw new Error(result.stderr?.trim() || result.error?.message || "Git command failed");
  }
  return result;
}

function targetState(root) {
  const parent = path.dirname(root);
  if (sameNativePath(parent, root) || !nodeInfo(parent)?.isDirectory()) {
    throw new Error("Select a vault with a canonical, existing parent directory");
  }
  assertUnlinkedPath(parent);
  const canonicalParent = realpathSync.native(parent);
  if (process.platform !== "win32" && !sameNativePath(canonicalParent, parent)) {
    throw new Error("Select a vault with a canonical, existing parent directory");
  }
  const info = nodeInfo(root);
  if (!info) return { root: path.join(canonicalParent, path.basename(root)), info, gitRoot: false };
  if (!info.isDirectory()) throw new Error("Select a canonical vault directory");
  assertUnlinkedPath(root);
  const canonical = realpathSync.native(root);
  if (process.platform !== "win32" && !sameNativePath(canonical, root)) throw new Error("Select a canonical vault directory");
  const gitEntry = nodeInfo(path.join(root, ".git"));
  if (gitEntry && (gitEntry.isSymbolicLink() || !gitEntry.isDirectory() && !gitEntry.isFile())) {
    throw new Error("Unsafe vault Git metadata");
  }
  const result = git(["-C", root, "rev-parse", "--show-toplevel"], [0, 128]);
  const top = result.status === 0 ? result.stdout.trim() : null;
  if (top !== null) assertUnlinkedPath(top);
  const gitRoot = top !== null && sameNativePath(realpathSync.native(top), canonical);
  if (!gitRoot && readdirSync(root).length) throw new Error("Select an empty directory or an existing Git vault");
  return { root: canonical, info, gitRoot };
}

function unchanged(first, current) {
  return sameNativePath(first.root, current.root) && first.gitRoot === current.gitRoot &&
    first.info?.dev === current.info?.dev && first.info?.ino === current.info?.ino;
}

function hookPlan(root) {
  const config = (...args) => git(["-C", root, "config", ...args], [0, 1]);
  const effective = config("--show-origin", "--get", "core.hooksPath");
  const originAndValue = effective.status === 0 ? effective.stdout.trimEnd() : null;
  if (originAndValue !== null && originAndValue.split("\t").at(-1) !== ".githooks") {
    throw new Error(`Incompatible effective core.hooksPath (${originAndValue}); use --no-hooks to preserve it`);
  }
  const extension = config("--local", "--bool", "--get", "extensions.worktreeConfig");
  const worktreeConfig = extension.status === 0 && extension.stdout.trim() === "true";
  const dirs = git(["-C", root, "rev-parse", "--path-format=absolute", "--absolute-git-dir", "--git-common-dir"]).stdout.trimEnd().split(/\r?\n/);
  const worktrees = git(["-C", root, "worktree", "list", "--porcelain", "-z"]).stdout.split("\0");
  if (!worktreeConfig && (dirs[0] !== dirs[1] || worktrees.filter((entry) => entry.startsWith("worktree ")).length > 1)) {
    throw new Error("Git configuration is shared with another worktree; use --no-hooks or separately authorize worktree configuration");
  }
  return { scope: worktreeConfig ? "--worktree" : "--local", originAndValue };
}

function projectOptions(values) {
  const project = values.project ?? env.DELIVERY_WIKI_PROJECT;
  const repository = values.repository ?? values.repo ?? env.DELIVERY_WIKI_REPO;
  const selectedRoot = values["repository-root"] ?? values["repo-root"] ?? env.DELIVERY_WIKI_REPO_ROOT;
  const repositoryHost = values["repository-host"] ?? values["repo-host"] ?? env.DELIVERY_WIKI_REPO_HOST;
  if ([project, repository, selectedRoot, repositoryHost].every((item) => item === undefined)) return null;
  if (!project || !repository || !selectedRoot) throw new Error("Provide the project key, repository and checkout root together");
  const repositoryRoot = path.resolve(selectedRoot);
  validateProject(project, repository, repositoryRoot);
  if (!verifyBoundRepository(repositoryRoot, repository, repositoryHost)) throw new Error("Repository identity could not be verified");
  return { project, repository, repositoryRoot, repositoryHost };
}

function contains(root, target) {
  const relative = path.relative(root, target);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep);
}

function scratchPrefix(root) {
  const temp = realpathSync.native(tmpdir());
  if (contains(root, temp)) throw new Error("Temporary root overlaps the selected vault");
  const prefix = "delivery-wiki-preview-";
  return path.join(temp, path.basename(root).toLowerCase().startsWith(prefix) ? "wiki-preview-" : prefix);
}

function previewScratch(initialProject, prefix) {
  const scratch = mkdtempSync(prefix);
  try {
    git(["init", "--quiet", "--template=", scratch]);
    return initVault(scratch, { dryRun: true, skipHooks: true, initialProject });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export async function bootstrap(args) {
  if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Install Node.js 22 or newer and retry");
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    dir: text, root: text, project: text, repository: text, repo: text, "repository-root": text, "repo-root": text,
    "repository-host": text, "repo-host": text, "dry-run": flag, "no-hooks": flag, yes: { ...flag, short: "y" },
    help: { ...flag, short: "h" },
  } });
  if (values.help) return console.log(help);
  if (positionals.length + Number(values.dir !== undefined) + Number(values.root !== undefined) > 1) {
    throw new Error("Supply one target vault directory");
  }
  if (["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES"].some((name) => env[name] !== undefined)) {
    throw new Error("Clear Git repository overrides before bootstrapping a vault");
  }
  git(["--version"]);
  const yes = values.yes || env.DELIVERY_WIKI_YES === "1";
  const dryRun = values["dry-run"] || env.DELIVERY_WIKI_DRY_RUN === "1";
  const skipHooks = values["no-hooks"] || env.DELIVERY_WIKI_NO_HOOKS === "1";
  const prompt = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stderr }) : null;
  try {
    let dir = values.dir ?? values.root ?? positionals[0] ?? env.DELIVERY_WIKI_DIR;
    if (!dir && prompt && !yes) dir = (await prompt.question("New delivery wiki directory: ")).trim();
    if (!dir) throw new Error("Set --dir or DELIVERY_WIKI_DIR to select a vault");
    const selectedRoot = path.resolve(dir);
    const project = projectOptions(values);
    const before = targetState(selectedRoot);
    const { root } = before;
    if (project && (contains(root, project.repositoryRoot) || contains(project.repositoryRoot, root))) {
      throw new Error("Vault and repository roots must not overlap");
    }
    const prefix = scratchPrefix(root);
    const initialProject = project && !nodeInfo(path.join(root, "_meta/local.md")) ? project : undefined;
    const inheritedHook = !skipHooks && !before.gitRoot ?
      git(["-C", path.dirname(root), "config", "--show-scope", "--show-origin", "--get-all", "core.hooksPath"], [0, 1]).stdout
        .trimEnd().split(/\r?\n/).filter((line) => /^(?:global|system|command)\t/.test(line)).at(-1)?.replace(/^\w+\t/, "") : null;
    if (inheritedHook && inheritedHook.split("\t").at(-1) !== ".githooks") {
      throw new Error(`Incompatible effective core.hooksPath (${inheritedHook}); use --no-hooks to preserve it`);
    }
    const hookPreview = skipHooks ? null : before.gitRoot ? hookPlan(root) :
      { scope: "--local", originAndValue: inheritedHook ?? null };
    const preview = before.gitRoot ? initVault(root, { dryRun: true, skipHooks: true, initialProject }) :
      previewScratch(initialProject, prefix);
    const projectPreview = project && !initialProject ? addProject(root, { ...project, dryRun: true }) : undefined;
    console.log(JSON.stringify({ root, gitInit: !before.gitRoot, hooks: hookPreview,
      ...(project ? { firstProject: { key: project.project, repository: `${project.repositoryHost ?? "github.com"}/${project.repository}`,
        checkout: project.repositoryRoot } } : {}), preview, projectPreview }, null, 2));
    if (dryRun) return;
    if (!yes) {
      if (!prompt) throw new Error("Confirmation requires a terminal or explicit --yes");
      if (!/^y(?:es)?$/i.test((await prompt.question("Apply the preview to the selected vault? [y/N] ")).trim())) return;
    }
    if (!unchanged(before, targetState(selectedRoot))) throw new Error("Vault changed after preview; preview again");
    if (JSON.stringify(projectOptions(values)) !== JSON.stringify(project)) throw new Error("Project binding changed; preview again");
    if (before.gitRoot && hookPreview && JSON.stringify(hookPlan(root)) !== JSON.stringify(hookPreview)) {
      throw new Error("Git hooks configuration changed; preview again");
    }
    if (!before.gitRoot) {
      if (!before.info) mkdirSync(root);
      git(["init", "--quiet", "--template=", root]);
    }
    const confirmed = before.gitRoot ? preview : initVault(root, { dryRun: true, skipHooks: true, initialProject });
    if (JSON.stringify(confirmed.changes) !== JSON.stringify(preview.changes) ||
        JSON.stringify(confirmed.projectPreview) !== JSON.stringify(preview.projectPreview) ||
        confirmed.baseline.baseline_revision !== preview.baseline.baseline_revision) {
      throw new Error("Initialization plan changed; preview again");
    }
    if (hookPreview && JSON.stringify(hookPlan(root)) !== JSON.stringify(hookPreview)) {
      throw new Error("Git hooks configuration changed; preview again");
    }
    initVault(root, { confirm: true, previewId: confirmed.previewId, skipHooks: true, initialProject });
    if (hookPreview) {
      if (JSON.stringify(hookPlan(root)) !== JSON.stringify(hookPreview)) throw new Error("Git hooks configuration changed; preview again");
      if (hookPreview.originAndValue === null) git(["-C", root, "config", hookPreview.scope, "--add", "core.hooksPath", ".githooks"]);
    }
    console.log(`Vault initialized at ${root}`);
    if (project) {
      const current = addProject(root, { ...project, dryRun: true });
      if (JSON.stringify(current.changes) !== JSON.stringify(initialProject ? [] : projectPreview.changes)) {
        throw new Error("Vault initialized. Project registration changed; run project-add to preview again");
      }
      const { project: key, repository, repositoryRoot, repositoryHost } = project;
      runWiki(["project-add", "--root", root, "--project", key, "--repository", repository, "--repository-root", repositoryRoot,
        ...(repositoryHost ? ["--repository-host", repositoryHost] : []), "--confirm"]);
    }
    if (!process.exitCode) console.log(initOverview(root));
  } finally {
    prompt?.close();
  }
}

export function runWiki(args) {
  const result = spawnSync(process.execPath, [wiki, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await bootstrap(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
