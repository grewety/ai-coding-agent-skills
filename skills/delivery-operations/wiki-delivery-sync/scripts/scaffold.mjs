import { createHash, randomBytes } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter, projectRepository, slugPattern } from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.dirname(moduleDir);
const scriptNames = ["lib.mjs", "wiki.mjs", "wiki-check.mjs", "wiki-overlap.mjs", "scaffold.mjs"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

function nodeInfo(file) {
  try { return lstatSync(file); } catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

function safeTarget(root, name) {
  const parts = name.split("/");
  if (!name || path.isAbsolute(name) || parts.some((part) => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("Unsafe vault path");
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const info = nodeInfo(current);
    if (info?.isSymbolicLink() || (info && index < parts.length - 1 && !info.isDirectory())) throw new Error(`Unsafe path: ${name}`);
  }
  return current;
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

function verifyRoot(root) {
  if (!path.isAbsolute(root) || !nodeInfo(root)?.isDirectory() || realpathSync(root) !== path.resolve(root)) throw new Error("Select a canonical vault directory");
  const result = git(root, ["rev-parse", "--show-toplevel"]);
  if (result.status !== 0 || path.resolve(result.stdout.trim()) !== root) throw new Error("Vault must be a Git root");
}

export function privateSafe(root, name = "_meta/local.md") {
  safeTarget(root, name);
  const tracked = git(root, ["ls-files", "--stage", "--", name]);
  const ignored = git(root, ["check-ignore", "--quiet", "--", name]);
  if (tracked.status !== 0 || tracked.stdout || ignored.status !== 0) throw new Error("Private note must be ignored and untracked");
}

function text(value) { return Buffer.from(value.endsWith("\n") ? value : `${value}\n`); }

export function starterFiles() {
  const files = {
    ".gitignore": text("/_meta/local.md\n/_meta/.local-tmp-*\n/.obsidian/\n/.wiki.lock\n/.wiki-scaffold.lock"),
    "README.md": text("# Delivery wiki\n\nCoordinate work across projects without duplicating OpenSpec tasks. Start with [the guide](docs/getting-started.md), then browse [the index](index.md). Private bindings stay local.\n\n```mermaid\nflowchart LR\n  R[Product repository] --> W[Delivery wiki] --> P[Private bindings]\n```\n\n```mermaid\nflowchart LR\n  I[Intent] --> B[Brief] --> S[OpenSpec plan] --> D[Delivery]\n```\n\n## Stage 1: One repository\n\n> Inspect this repository and propose OpenSpec setup. Preview changes and obtain confirmation before writing.\n\n## Stage 2: Delivery wiki\n\n> Inspect the selected vault and repository. Preview each root separately and ask for confirmation before writing. Preserve private bindings.\n\n## Stage 3: Optional review\n\n> Inspect reviewer options and propose qualification. Do not run external review or change profiles without separate authority."),
    "index.md": text("# Vault index\n\n[Active work](hot.md) · [Activity](log.md) · [Wiki project](projects/wiki/PROJECT.md) · [Decisions](decisions/index.md) · [Runbooks](runbooks/index.md) · [Glossary](GLOSSARY.md) · [Voice](_meta/voice.md)"),
    "hot.md": text("# Active delivery\n\n[Vault home](index.md)\n\n```dataview\nTABLE stage, status FROM \"projects\" WHERE type = \"brief\" AND endswith(file.folder, \"/briefs/now\")\n```"),
    "log.md": text("# Activity\n\n[Vault home](index.md)\n\n```dataview\nLIST FROM \"logs\" SORT file.name DESC\n```"),
    "GLOSSARY.md": text("# Glossary\n\n[Vault home](index.md)\n\nA brief records intent; native OpenSpec tasks track implementation."),
    "AGENTS.md": text("# Vault instructions\n\nRead [the index](index.md). Keep machine-local paths private. Obtain authority separately for each root and action. OpenSpec tasks are the sole mutable task authority."),
    "_meta/voice.md": text("# Voice\n\n[Vault home](../index.md)\n\nState observations and decisions plainly."),
    "decisions/index.md": text("# Decisions\n\n[Vault home](../index.md)"),
    "runbooks/index.md": text("# Runbooks\n\n[Vault home](../index.md) · [Adapters](adapters/README.md)"),
    "runbooks/adapters/README.md": text("# Optional adapters\n\n[Runbooks](../index.md)"),
    "projects/wiki/PROJECT.md": text("---\ntype: project\n---\n# Wiki project\n\n[Train](TRAIN.md) · [Vault home](../../index.md)"),
    "projects/wiki/TRAIN.md": text("# Wiki release train\n\n[Project](PROJECT.md)\n\nAct as Supervisor for projects/wiki per AGENTS.md. Reconcile live state, resume monitoring if work is in flight, or present the next Decision Card.\n\n```dataview\nLIST FROM \"projects/wiki/briefs/now\"\n```\n\n```dataview\nLIST FROM \"projects/wiki/briefs/shipped\"\n```"),
    "docs/getting-started.md": text("# Getting started\n\nThis vault coordinates projects; each repository keeps its own OpenSpec records. Machine-local bindings stay private. Start with the level of automation you need.\n\n```mermaid\nflowchart LR\n  R[Product repository] --> W[Delivery wiki]\n  W --> P[Private local bindings]\n```\n\n```mermaid\nflowchart LR\n  I[Intent] --> B[Brief] --> S[OpenSpec plan] --> D[Delivery]\n```\n\n## Stage 1: One repository\n\nAsk your agent: Inspect this repository and propose an OpenSpec setup. Preview changes and obtain confirmation before writing.\n\n## Stage 2: Delivery wiki\n\nAsk your agent: Inspect the selected vault and repository, preview each root separately, and ask for confirmation before registering the project. Preserve private bindings.\n\n## Stage 3: Optional review\n\nAsk your agent: Inspect available reviewer options and propose qualification. Do not run external review or change profiles without separate authority.\n\n[Vault index](../index.md)"),
    ".githooks/pre-commit": readFileSync(path.join(packageRoot, "assets/pre-commit")),
  };
  for (const name of scriptNames) files[`scripts/${name}`] = readFileSync(path.join(moduleDir, name));
  for (const lane of ["now", "next", "later", "parked", "shipped"]) files[`projects/wiki/briefs/${lane}/.gitkeep`] = Buffer.alloc(0);
  files["logs/.gitkeep"] = Buffer.alloc(0);
  files["assets/pre-commit"] = files[".githooks/pre-commit"];
  files["scripts/runtime-manifest.json"] = text(JSON.stringify(Object.fromEntries(
    [...scriptNames.map((name) => `scripts/${name}`), "assets/pre-commit", ".githooks/pre-commit"].map((name) => [name, hash(files[name])]),
  ), null, 2));
  return files;
}

function inspect(root, files) {
  return Object.entries(files).flatMap(([name, bytes]) => {
    const target = safeTarget(root, name), info = nodeInfo(target);
    if (info && !info.isFile()) throw new Error(`Not a regular file: ${name}`);
    const current = info ? readFileSync(target) : null;
    return current?.equals(bytes) ? [] : [{ path: name, action: info ? "replace" : "create", ...(current ? { beforeSha256: hash(current) } : {}) }];
  });
}

// Node does not expose directory-relative open or mkdir. Keep the descriptor
// traversal in one native process and pass file contents through standard input.
const directoryMutation = String.raw`
import base64
import errno
import json
import os
import sys

request = json.load(sys.stdin)
root, relative = request["root"], request["name"]
parts = relative.split("/")
if any(not part or part in (".", "..") or chr(92) in part for part in parts):
    raise ValueError("Unsafe scaffold name")
flags = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
directory = os.open(os.path.sep, flags)

def descend(part, create=False):
    global directory
    try:
        child = os.open(part, flags, dir_fd=directory)
    except FileNotFoundError:
        if not create:
            raise
        try:
            os.mkdir(part, dir_fd=directory)
        except FileExistsError:
            pass
        child = os.open(part, flags, dir_fd=directory)
    os.close(directory)
    directory = child

try:
    for part in filter(None, root.split(os.path.sep)[1:]):
        descend(part)
    actual = os.fstat(directory)
    if [str(actual.st_dev), str(actual.st_ino)] != request["rootIdentity"]:
        raise ValueError("Scaffold root changed")
    for part in parts[:-1]:
        descend(part, request["operation"] == "create")
    leaf = parts[-1]
    if request["operation"] == "unlock":
        held = os.stat(leaf, dir_fd=directory, follow_symlinks=False)
        if [str(held.st_dev), str(held.st_ino)] == request["lockIdentity"]:
            os.unlink(leaf, dir_fd=directory)
    else:
        handle = os.open(leaf, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW,
                         request["mode"], dir_fd=directory)
        with os.fdopen(handle, "wb") as stream:
            observed = os.fstat(stream.fileno())
            stream.write(base64.b64decode(request["bytes"], validate=True))
        print(json.dumps([str(observed.st_dev), str(observed.st_ino)]))
except OSError as error:
    print(json.dumps({"errno": error.errno, "exists": error.errno == errno.EEXIST}))
    sys.exit(1)
finally:
    os.close(directory)
`;

function mutateDirectory(root, rootIdentity, name, request) {
  const result = spawnSync("python3", ["-I", "-B", "-c", directoryMutation], {
    input: JSON.stringify({ root, rootIdentity, name, ...request }), encoding: "utf8",
  });
  if (result.error?.code === "ENOENT") throw new Error("Safe scaffold creation requires Python 3");
  if (result.error) throw result.error;
  const output = result.stdout ? JSON.parse(result.stdout) : null;
  if (result.status !== 0) {
    if (output?.exists) throw new Error(`File changed at creation: ${name}`);
    throw new Error(`Unsafe or unavailable scaffold directory: ${name}`);
  }
  return output;
}

function createFile(root, rootIdentity, name, bytes, hooks) {
  hooks.beforeCreate?.(name);
  const mode = name.startsWith("_meta/") || name === ".wiki-scaffold.lock" ? 0o600 : name === ".githooks/pre-commit" ? 0o755 : 0o644;
  return mutateDirectory(root, rootIdentity, name, { operation: "create", bytes: bytes.toString("base64"), mode });
}

function execute(root, files, options, hooks) {
  verifyRoot(root);
  const changes = options.expectedChanges ?? inspect(root, files);
  if (options.dryRun) return { dryRun: true, changes };
  if (changes.some((item) => item.action === "replace") && !options.confirm) throw new Error("Confirm changes to existing vault files after preview");
  if (changes.length === 0) return { dryRun: false, changes };
  if (process.platform !== "linux" && process.platform !== "darwin") throw new Error("Safe scaffold creation is unavailable on this platform");
  const stat = lstatSync(root, { bigint: true });
  const rootIdentity = [String(stat.dev), String(stat.ino)];
  hooks.beforeLock?.();
  const lock = ".wiki-scaffold.lock";
  const lockIdentity = createFile(root, rootIdentity, lock, Buffer.alloc(0), {});
  let completed = false, started = false;
  try {
    for (const [name, expected] of Object.entries(options.expectedSources ?? {})) {
      const file = safeTarget(root, name);
      const info = nodeInfo(file);
      if ((info && (!info.isFile() || hash(readFileSync(file)) !== expected)) || (!info && expected !== null)) {
        throw new Error(`Scaffold source changed after read: ${name}`);
      }
    }
    if (JSON.stringify(inspect(root, files)) !== JSON.stringify(changes)) throw new Error("Vault changed after preview");
    const replacement = changes.find((item) => item.action === "replace");
    if (replacement) {
      hooks.beforeReplacement?.(replacement.path);
      if (options.proposeBinding && replacement.path === "_meta/local.md") {
        const pending = `_meta/.local-tmp-${randomBytes(12).toString("hex")}`;
        privateSafe(root, pending);
        createFile(root, rootIdentity, pending, files[replacement.path], hooks);
        throw new Error(`Atomic conditional replacement unavailable: ${replacement.path}. Merge the proposed binding from ${pending}, then rerun project-add.`);
      }
      throw new Error(`Atomic conditional replacement unavailable: ${replacement.path}`);
    }
    for (const item of changes) {
      if (item.path === "_meta/local.md") privateSafe(root);
      started = true;
      createFile(root, rootIdentity, item.path, files[item.path], hooks);
    }
    completed = true;
  } finally {
    if (completed || !started) mutateDirectory(root, rootIdentity, lock, { operation: "unlock", lockIdentity });
  }
  return { dryRun: false, changes };
}

export function initVault(root, options = {}, hooks = {}) {
  verifyRoot(root);
  const current = git(root, ["config", "--local", "--get", "core.hooksPath"]);
  if (current.status !== 0 && current.status !== 1) throw new Error("Unable to inspect Git hooks configuration");
  if (current.status === 0 && current.stdout.trim() !== ".githooks") throw new Error("Existing Git hooks configuration requires reconciliation");
  const tracked = git(root, ["ls-files", "--stage", "--", "_meta/local.md"]);
  if (tracked.status !== 0 || tracked.stdout) throw new Error("Private note must be untracked");
  const files = starterFiles();
  const ignore = safeTarget(root, ".gitignore");
  let ignoreSha256 = null;
  if (nodeInfo(ignore)) {
    if (!nodeInfo(ignore).isFile()) throw new Error("Invalid .gitignore");
    const original = readFileSync(ignore);
    ignoreSha256 = hash(original);
    const old = original.toString("utf8");
    const required = ["/_meta/local.md", "/_meta/.local-tmp-*", "/.obsidian/", "/.wiki.lock", "/.wiki-scaffold.lock"];
    const missing = required.filter((line) => !old.split(/\r?\n/).includes(line));
    files[".gitignore"] = text(old + (old && !old.endsWith("\n") ? "\n" : "") + missing.join("\n"));
  }
  if (!nodeInfo(safeTarget(root, "_meta/local.md"))) files["_meta/local.md"] = text("---\nprojects: []\n---\n\n# Private bindings");
  // Initialization never replaces unrelated pre-existing content.
  const expectedChanges = inspect(root, files);
  const collisions = expectedChanges.filter((item) => item.action === "replace" && item.path !== ".gitignore");
  if (collisions.length) throw new Error(`Existing files require reconciliation: ${collisions.map((item) => item.path).join(", ")}`);
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources: { ".gitignore": ignoreSha256 },
  }, hooks);
  const gitConfig = current.status === 0 ? "configured" : "pending: set core.hooksPath=.githooks after inspecting local Git configuration";
  if (options.dryRun) return { ...result, gitConfig };
  privateSafe(root);
  const findings = checkVault(root);
  if (findings.length) throw new Error(`Strict wiki validation reported ${findings.length} finding(s); reconcile before continuing`);
  return { ...result, gitConfig };
}

export function upgradeVault(root, options = {}, hooks = {}) {
  verifyRoot(root);
  const manifestFile = safeTarget(root, "scripts/runtime-manifest.json");
  if (!nodeInfo(manifestFile)?.isFile()) throw new Error("Missing runtime ownership manifest");
  const manifestBytes = readFileSync(manifestFile);
  const previous = JSON.parse(manifestBytes);
  const all = starterFiles();
  const names = [...scriptNames.map((name) => `scripts/${name}`), "assets/pre-commit", ".githooks/pre-commit"];
  if (!previous || Object.keys(previous).sort().join("\n") !== names.slice().sort().join("\n")) throw new Error("Ambiguous runtime ownership");
  for (const name of names) {
    const target = safeTarget(root, name);
    if (!nodeInfo(target)?.isFile() || hash(readFileSync(target)) !== previous[name]) throw new Error(`Locally modified runtime: ${name}`);
  }
  const files = Object.fromEntries([...names, "scripts/runtime-manifest.json"].map((name) => [name, all[name]]));
  return execute(root, files, {
    ...options, expectedChanges: inspect(root, files),
    expectedSources: { ...previous, "scripts/runtime-manifest.json": hash(manifestBytes) },
  }, hooks);
}

export function portableAbsolute(value) { return typeof value === "string" && (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)); }

export function validateProject(project, repository, repositoryRoot) {
  if (!slugPattern.test(project ?? "") || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository ?? "")) throw new Error("Invalid project identity");
  if (!portableAbsolute(repositoryRoot) || /[\r\n`]/.test(repositoryRoot)) throw new Error("Repository root must be an absolute path");
}

export function readBindings(contents) {
  const front = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(contents.replace(/\r\n/g, "\n"));
  if (!front) throw new Error("Private bindings have an unsupported or ambiguous format");
  const lines = front[1].split("\n");
  let projects;
  if (/^projects: \[/.test(lines[0]) && lines.length === 1) {
    const value = lines[0].slice(10);
    projects = JSON.parse(value);
    if (JSON.stringify(projects) !== value) throw new Error("Private bindings must use canonical JSON");
  } else {
    if (lines.shift() !== "projects:") throw new Error("Private bindings have an unsupported or ambiguous format");
    projects = [];
    for (const line of lines) {
      const match = /^(  - |    )([a-z_]+):\s*(.+)$/.exec(line);
      if (!match) throw new Error("Invalid private bindings YAML");
      if (match[1] === "  - ") projects.push({});
      const entry = projects.at(-1);
      if (!entry || Object.hasOwn(entry, match[2])) throw new Error("Duplicate or misplaced private binding key");
      let value = match[3].trim();
      if (value.startsWith('"')) value = JSON.parse(value);
      else if (value.startsWith("'")) {
        if (!value.endsWith("'")) throw new Error("Invalid private binding scalar");
        value = value.slice(1, -1).replace(/''/g, "'");
      } else if (/[#{}\[\]&*!|>'"%@\x60]/.test(value)) throw new Error("Invalid private binding scalar");
      if (typeof value !== "string") throw new Error("Invalid private binding scalar");
      entry[match[2]] = value;
    }
  }
  if (!Array.isArray(projects) || projects.some((entry) => !entry || !["project_key,project_path,repository,repository_root", "project_key,project_path,repository,repository_host,repository_root"].includes(Object.keys(entry).sort().join(",")))) throw new Error("Invalid private bindings");
  const seen = new Set();
  for (const entry of projects) {
    validateProject(entry.project_key, entry.repository, entry.repository_root);
    if (Object.hasOwn(entry, "repository_host") && !validHost(entry.repository_host)) throw new Error("Invalid repository host");
    if (entry.project_path !== `projects/${entry.project_key}` || seen.has(entry.project_key.toLowerCase())) throw new Error("Conflicting private bindings");
    seen.add(entry.project_key.toLowerCase());
  }
  return projects;
}

function validHost(host) {
  return typeof host === "string" && host.length <= 253 &&
    host.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
}

function remoteIdentity(value, host) {
  const match = /^(?:https:\/\/([^\/:@]+)\/|ssh:\/\/git@([^\/:@]+)\/|git@([^\/:@]+):)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(value.trim());
  return match && (match[1] ?? match[2] ?? match[3]).toLowerCase() === host && match[4];
}

export function verifyBoundRepository(root, repository, host = "github.com") {
  if (!validHost(host) || !path.isAbsolute(root ?? "") || !nodeInfo(root)?.isDirectory() || realpathSync(root) !== path.resolve(root)) return false;
  const top = git(root, ["rev-parse", "--show-toplevel"]);
  const remote = git(root, ["remote", "get-url", "origin"]);
  return top.status === 0 && path.resolve(top.stdout.trim()) === root && remote.status === 0 && remoteIdentity(remote.stdout, host) === repository;
}

export function addProject(root, { project, repository, repositoryRoot, repositoryHost, ...options }, hooks = {}) {
  verifyRoot(root);
  validateProject(project, repository, repositoryRoot);
  const selectedHost = repositoryHost === undefined ? "github.com" : repositoryHost;
  if (!validHost(selectedHost)) throw new Error("Invalid repository host");
  if (!verifyBoundRepository(repositoryRoot, repository, selectedHost)) throw new Error("Repository identity could not be verified");
  if (root === repositoryRoot) throw new Error("Vault and repository roots must differ");
  privateSafe(root);
  const local = safeTarget(root, "_meta/local.md");
  if (!nodeInfo(local)?.isFile()) throw new Error("Missing private bindings");
  const localContents = readFileSync(local, "utf8");
  const bindings = readBindings(localContents);
  const existing = bindings.find((entry) => entry.project_key.toLowerCase() === project.toLowerCase());
  const binding = { repository, project_key: project, project_path: `projects/${project}`, repository_root: repositoryRoot, ...(repositoryHost ? { repository_host: selectedHost } : {}) };
  if (existing && Object.keys(binding).filter((key) => key !== "repository_host").some((key) => existing[key] !== binding[key])) throw new Error("Conflicting project binding");
  if (bindings.some((entry) => entry.repository.toLowerCase() === repository.toLowerCase() && (entry.repository_host ?? "github.com") === selectedHost && entry.project_key !== project)) throw new Error("Repository is already bound to another project");
  if (existing && existing.repository_host && existing.repository_host !== selectedHost) throw new Error("Conflicting repository host");
  const migrateHost = Boolean(existing && repositoryHost && !existing.repository_host);
  if (migrateHost) existing.repository_host = selectedHost;
  if (!existing) bindings.push(binding);
  const base = `projects/${project}`;
  const files = {
    [`${base}/PROJECT.md`]: text(`---\ntype: project\nrepo: ${repository}\nrepository: ${repository}\nproject_key: ${project}\n---\n# ${project}\n\n[Train](TRAIN.md) · [Vault home](../../index.md)`),
    [`${base}/TRAIN.md`]: text(`# ${project} release train\n\n[Project](PROJECT.md)\n\nAct as Supervisor for projects/${project} per AGENTS.md. Reconcile live state, resume monitoring if work is in flight, or present the next Decision Card.\n\n\`\`\`dataview\nLIST FROM \"projects/${project}/briefs/now\"\n\`\`\`\n\n\`\`\`dataview\nLIST FROM \"projects/${project}/briefs/shipped\"\n\`\`\``),
    "_meta/local.md": existing && !migrateHost ? Buffer.from(localContents) : Buffer.from(localContents.replace(/^---\r?\n[\s\S]*?\r?\n---/, () => `---\nprojects: ${JSON.stringify(bindings)}\n---`)),
  };
  for (const lane of ["now", "next", "later", "parked", "shipped"]) files[`${base}/briefs/${lane}/.gitkeep`] = Buffer.alloc(0);
  if (existing) {
    for (const name of ["PROJECT.md", "TRAIN.md"]) {
      const relative = `${base}/${name}`;
      const target = safeTarget(root, relative);
      const info = nodeInfo(target);
      if (!info) continue;
      if (!info.isFile()) throw new Error(`Not a regular file: ${relative}`);
      if (name === "PROJECT.md" && projectRepository(parseFrontmatter(readFileSync(target, "utf8")).data, project) !== repository) {
        throw new Error("PROJECT.md disagrees with private binding");
      }
      delete files[relative];
    }
  }
  const expectedChanges = inspect(root, files);
  if (expectedChanges.some((entry) => entry.action === "replace" && entry.path !== "_meta/local.md")) throw new Error("Existing project files require reconciliation");
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources: { "_meta/local.md": hash(Buffer.from(localContents)) },
    proposeBinding: true,
  }, hooks);
  return { ...result, targetRepository: "preview only; no repository files changed" };
}
