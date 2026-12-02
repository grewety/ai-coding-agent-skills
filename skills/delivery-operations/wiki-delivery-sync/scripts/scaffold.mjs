import { createHash } from "node:crypto";
import { closeSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter, projectRepository, resumeLine, slugPattern } from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.dirname(moduleDir);
const scriptNames = ["lib.mjs", "wiki.mjs", "wiki-check.mjs", "wiki-overlap.mjs", "wiki-wave.mjs", "wiki-wave-recap.mjs", "scaffold.mjs"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

function nodeInfo(file) {
  try { return lstatSync(file, { bigint: true }); } catch (error) { if (error.code === "ENOENT") return null; throw error; }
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
    "projects/wiki/TRAIN.md": text([
      "# Wiki release train",
      "[Project](PROJECT.md)",
      resumeLine("wiki"),
      "For a bounded train, explicitly request `/release-train-supervisor wave-train <project>` or `$release-train-supervisor wave-train <project>` for an eligible non-wiki project.",
      "```dataview\nLIST FROM \"projects/wiki/briefs/now\"\n```",
      "```dataview\nLIST FROM \"projects/wiki/briefs/shipped\"\n```",
    ].join("\n\n")),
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

function sameNode(left, right) {
  return Boolean(left && right && left.dev === right.dev && left.ino === right.ino);
}

function assertDirectory(directory, expected) {
  if (!sameNode(nodeInfo(directory), expected) || realpathSync(directory) !== directory) {
    throw new Error("Scaffold directory changed");
  }
}

// Each generation owns its descriptor. An owner releases it by recording
// completion on that descriptor, so release never mutates a successor's name.
function acquireScaffoldLock(root) {
  if (nodeInfo(safeTarget(root, ".wiki-scaffold.lock"))) throw new Error("Reconcile the legacy scaffold lock before continuing");
  const state = git(root, ["rev-parse", "--absolute-git-dir"]);
  if (state.status !== 0) throw new Error("Unable to locate scaffold lock directory");
  const admin = path.resolve(state.stdout.trim());
  if (!nodeInfo(admin)?.isDirectory() || realpathSync(admin) !== admin) throw new Error("Unsafe Git administration directory");
  const prefix = "wiki-scaffold-generation-";
  let latest = 0n;
  for (const name of readdirSync(admin)) {
    if (!name.startsWith(prefix)) continue;
    const number = name.slice(prefix.length);
    if (!/^[1-9][0-9]*$/.test(number)) throw new Error("Invalid scaffold lock generation");
    const generation = BigInt(number);
    if (generation > latest) latest = generation;
  }
  if (latest) {
    const previous = path.join(admin, prefix + latest);
    if (!nodeInfo(previous)?.isFile() || readFileSync(previous, "utf8") !== "released\n") {
      throw new Error("Scaffold lock is held or requires reconciliation");
    }
  }
  const record = path.join(admin, prefix + (latest + 1n));
  const fd = openSync(record, "wx", 0o600);
  return {
    assertHeld() {
      if (!sameNode(nodeInfo(record), fstatSync(fd, { bigint: true }))) throw new Error("Scaffold lock ownership changed");
    },
    close(release) {
      try {
        if (release) writeFileSync(fd, "released\n");
      } finally {
        closeSync(fd);
      }
    },
  };
}

function createFile(root, rootIdentity, name, bytes, beforeWrite) {
  assertDirectory(root, rootIdentity);
  const parents = [[root, rootIdentity]];
  let parent = root;
  for (const component of name.split("/").slice(0, -1)) {
    assertDirectory(parent, parents.at(-1)[1]);
    const directory = path.join(parent, component);
    try { mkdirSync(directory); } catch (error) { if (error.code !== "EEXIST") throw error; }
    const info = nodeInfo(directory);
    if (!info?.isDirectory() || realpathSync(directory) !== directory) throw new Error(`Unsafe path: ${name}`);
    parents.push([directory, info]);
    parent = directory;
  }
  const target = safeTarget(root, name);
  const mode = name.startsWith("_meta/") || name === "local.md" ? 0o600 : name === ".githooks/pre-commit" ? 0o755 : 0o644;
  let fd;
  try {
    fd = openSync(target, "wx", mode);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error(`File changed at creation: ${name}`);
    throw error;
  }
  try {
    for (const [directory, info] of parents) assertDirectory(directory, info);
    if (!sameNode(nodeInfo(target), fstatSync(fd, { bigint: true }))) throw new Error(`File changed at creation: ${name}`);
    beforeWrite();
    writeFileSync(fd, bytes);
  } finally {
    closeSync(fd);
  }
}

function verifySources(root, expectedSources) {
  for (const [name, expected] of Object.entries(expectedSources)) {
    const file = safeTarget(root, name);
    const info = nodeInfo(file);
    if ((info && (!info.isFile() || hash(readFileSync(file)) !== expected)) || (!info && expected !== null)) {
      throw new Error(`Scaffold source changed after read: ${name}`);
    }
  }
}

function stageBinding(root, bytes, beforeWrite) {
  const temp = realpathSync(tmpdir());
  const relative = path.relative(root, temp);
  const enclosing = git(temp, ["rev-parse", "--is-inside-work-tree"]);
  if (!relative || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`)) ||
      enclosing.status !== 128) {
    throw new Error("Private binding proposal requires a temporary directory outside Git worktrees");
  }
  const directory = mkdtempSync(path.join(temp, "wiki-binding-"));
  const info = nodeInfo(directory);
  if (!info?.isDirectory() || (process.platform !== "win32" && (info.mode & 0o077n) !== 0n)) {
    throw new Error("Private binding proposal requires a private temporary directory");
  }
  createFile(directory, info, "local.md", bytes, beforeWrite);
  return path.join(directory, "local.md");
}

function execute(root, files, options, hooks) {
  verifyRoot(root);
  const changes = options.expectedChanges ?? inspect(root, files);
  if (options.dryRun) return { dryRun: true, changes };
  if (changes.some((item) => item.action === "replace") && !options.confirm) throw new Error("Confirm changes to existing vault files after preview");
  if (changes.length === 0) return { dryRun: false, changes };
  const rootIdentity = nodeInfo(root);
  const expectedSources = options.expectedSources ?? {};
  hooks.beforeLock?.();
  assertDirectory(root, rootIdentity);
  const lock = acquireScaffoldLock(root);
  let completed = false, started = false;
  try {
    verifySources(root, expectedSources);
    if (JSON.stringify(inspect(root, files)) !== JSON.stringify(changes)) throw new Error("Vault changed after preview");
    // Resolve every replacement prerequisite before creating any files. In
    // particular, a new runtime script must never outlive a refused manifest replacement.
    const replacement = changes.find((item) => item.action === "replace");
    if (replacement) {
      hooks.beforeReplacement?.(replacement.path);
      if (options.proposeBinding && replacement.path === "_meta/local.md") {
        hooks.beforeCreate?.("private-binding");
        lock.assertHeld();
        assertDirectory(root, rootIdentity);
        verifySources(root, expectedSources);
        privateSafe(root);
        const pending = stageBinding(root, files[replacement.path], () => lock.assertHeld());
        throw new Error(`Atomic conditional replacement unavailable: ${replacement.path}. Merge the proposed binding from "${pending}", then rerun project-add.`);
      }
      throw new Error(`Atomic conditional replacement unavailable: ${replacement.path}`);
    }
    for (const item of changes) {
      hooks.beforeCreate?.(item.path);
      lock.assertHeld();
      if (item.path === "_meta/local.md") privateSafe(root);
      started = true;
      createFile(root, rootIdentity, item.path, files[item.path], () => lock.assertHeld());
    }
    completed = true;
  } finally {
    lock.close(completed || !started);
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
  // Initialization never replaces unrelated pre-existing content; an incomplete .gitignore requires manual merge.
  const expectedChanges = inspect(root, files);
  const collisions = expectedChanges.filter((item) => item.action === "replace");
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
  const waveScript = "scripts/wiki-wave.mjs";
  const recapScript = "scripts/wiki-wave-recap.mjs";
  const owned = Object.keys(previous ?? {}).sort();
  const current = names.slice().sort();
  const legacy = current.filter((name) => name !== recapScript);
  const preWave = legacy.filter((name) => name !== waveScript);
  const owns = (inventory) => owned.length === inventory.length && owned.every((name, index) => name === inventory[index]);
  if (!owns(preWave) && !owns(legacy) && !owns(current)) {
    throw new Error("Ambiguous runtime ownership");
  }
  for (const name of names.filter((name) => !owned.includes(name))) {
    if (nodeInfo(safeTarget(root, name))) throw new Error(`Unowned runtime path: ${name}`);
  }
  for (const name of owned) {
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
      if (/^(?:null|~)$/i.test(value)) value = null;
      else if (value.startsWith('"')) value = JSON.parse(value);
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
  const expectedSources = { "_meta/local.md": hash(Buffer.from(localContents)) };
  const files = {
    [`${base}/PROJECT.md`]: text(`---\ntype: project\nrepo: ${repository}\nrepository: ${repository}\nproject_key: ${project}\n---\n# ${project}\n\n[Train](TRAIN.md) · [Vault home](../../index.md)`),
    [`${base}/TRAIN.md`]: text([
      `# ${project} release train`,
      "[Project](PROJECT.md)",
      resumeLine(project),
      `For a bounded train, explicitly request \`/release-train-supervisor wave-train ${project}\` or \`$release-train-supervisor wave-train ${project}\`. Plain Supervisor resume stays manual. This guidance grants no authority.`,
      `\`\`\`dataview\nLIST FROM "projects/${project}/briefs/now"\n\`\`\``,
      `\`\`\`dataview\nLIST FROM "projects/${project}/briefs/shipped"\n\`\`\``,
    ].join("\n\n")),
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
      if (name === "PROJECT.md") {
        const contents = readFileSync(target);
        if (projectRepository(parseFrontmatter(contents.toString("utf8")).data, project) !== repository) {
          throw new Error("PROJECT.md disagrees with private binding");
        }
        expectedSources[relative] = hash(contents);
      }
      delete files[relative];
    }
  }
  const expectedChanges = inspect(root, files);
  if (expectedChanges.some((entry) => entry.action === "replace" && entry.path !== "_meta/local.md")) throw new Error("Existing project files require reconciliation");
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources,
    proposeBinding: true,
  }, hooks);
  return { ...result, targetRepository: "preview only; no repository files changed" };
}
