import { createHash } from "node:crypto";
import { closeSync, fstatSync, linkSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertUnlinkedPath, localGitEnv, parseFrontmatter, projectRepository, resumeLine, sameNativePath, slugPattern } from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.dirname(moduleDir);
const scriptsV16 = ["lib.mjs", "wiki.mjs", "wiki-check.mjs", "wiki-overlap.mjs", "wiki-wave.mjs", "wiki-wave-recap.mjs", "scaffold.mjs"];
const claimsPath = "scripts/wiki-claims.mjs";
const hygieneScripts = ["record-io.mjs", "wiki-help.mjs", "wiki-runtime.mjs", "wiki-transition.mjs"];
const scriptNames = [...scriptsV16, "bootstrap.mjs", "wiki-claims.mjs", ...hygieneScripts];
const bootstrapPath = "scripts/bootstrap.mjs";
const runtimeV16 = [...scriptsV16.map((name) => `scripts/${name}`), "assets/pre-commit", ".githooks/pre-commit"];
const runtimePreClaims = [...runtimeV16, bootstrapPath];
const runtimePreHygiene = [...runtimePreClaims, claimsPath];
const runtimeNames = [...runtimePreHygiene, ...hygieneScripts.map((name) => `scripts/${name}`)];
const runtimePreRecap = runtimeV16.filter((name) => name !== "scripts/wiki-wave-recap.mjs");
const runtimePreWave = runtimePreRecap.filter((name) => name !== "scripts/wiki-wave.mjs");
const ownershipPath = "scripts/runtime-manifest.json";
const baselineDir = "_meta/baseline";
// The runtime also runs from starter ZIPs and vaults that do not contain SKILL.md.
const skillVersion = "1.10.0";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hexHash = /^[a-f0-9]{64}$/;
const portablePath = (name) => typeof name === "string" &&
  Buffer.from(name).toString("utf8") === name &&
  name.split("/").every((part) => part && part !== "." && part !== ".." && !/[\\:\x00-\x1f\x7f]/.test(part));

export function canonicalBaseline(entries) {
  const seen = new Set();
  for (const { path: name, sha256 } of entries) {
    if (!portablePath(name) || typeof sha256 !== "string" || !hexHash.test(sha256) || seen.has(name)) {
      throw new Error("Invalid or duplicate baseline entry");
    }
    seen.add(name);
  }
  // UTF-8 byte order preserves Unicode code point order for well-formed strings.
  const manifest = entries.map(({ path, sha256 }) => ({ path, sha256 }))
    .sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  const baseline_revision = hash(manifest.map(({ path, sha256 }) => `${path}\0${sha256}\n`).join(""));
  return { manifest, baseline_revision };
}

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

function git(root, args, encoding = "utf8") {
  const result = spawnSync("git", ["-C", root, ...args], { encoding, env: localGitEnv(), stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) throw result.error;
  return result;
}

function verifyRoot(root) {
  assertUnlinkedPath(root);
  if (!nodeInfo(root)?.isDirectory()) throw new Error("Select a canonical vault directory");
  const canonical = realpathSync.native(root);
  if (process.platform !== "win32" && !sameNativePath(canonical, root)) throw new Error("Select a canonical vault directory");
  const result = git(root, ["rev-parse", "--show-toplevel"]);
  if (result.status !== 0) throw new Error("Vault must be a Git root");
  const top = result.stdout.trim();
  assertUnlinkedPath(top);
  if (!sameNativePath(realpathSync.native(top), canonical)) throw new Error("Vault must be a Git root");
  return canonical;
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
  files[ownershipPath] = text(JSON.stringify(Object.fromEntries(
    runtimeNames.map((name) => [name, hash(files[name])]),
  ), null, 2));
  return files;
}

function packageBaseline(files) {
  return {
    schemaVersion: 1,
    skill_version: skillVersion,
    ...canonicalBaseline(Object.entries(files).filter(([name]) => name !== ownershipPath)
      .map(([name, bytes]) => ({ path: name, sha256: hash(bytes) }))),
  };
}

function fileDigest(root, name) {
  const file = safeTarget(root, name);
  const info = nodeInfo(file);
  if (!info) return null;
  if (!info.isFile()) throw new Error(`Not a regular file: ${name}`);
  return hash(readFileSync(file));
}

class BaselineConflict extends Error {}

function verifyTrackedGenerations(root, files) {
  const index = git(root, ["ls-files", "-z", "--stage", "--", baselineDir]);
  const head = git(root, ["rev-parse", "--verify", "--quiet", "HEAD"]);
  const committed = head.status === 0 ?
    git(root, ["ls-tree", "-r", "-z", head.stdout.trim(), "--", baselineDir]) : null;
  if (index.status !== 0 || ![0, 1].includes(head.status) || (committed && committed.status !== 0)) {
    throw new Error("Unable to verify tracked baseline history");
  }
  const available = new Set(files.map((file) => `${baselineDir}/${file}`));
  const tracked = new Map();
  for (const [output, pattern] of [
    [index.stdout, /^100(?:644|755) ([0-9a-f]{40,64}) 0\t(.+)$/],
    [committed?.stdout ?? "", /^100(?:644|755) blob ([0-9a-f]{40,64})\t(.+)$/],
  ]) {
    for (const entry of output.split("\0").filter(Boolean)) {
      const match = pattern.exec(entry);
      if (!match) throw new BaselineConflict("Invalid or unmerged Git baseline generation");
      const [, oid, name] = match;
      if (!available.has(name)) throw new BaselineConflict("Missing tracked baseline generation");
      if (!tracked.has(name)) tracked.set(name, new Set());
      tracked.get(name).add(oid);
    }
  }
  return tracked;
}

function historicalStarterPath(name) {
  return name !== ownershipPath && !/(?:^|\/)local\.md$/.test(name) &&
    (!name.startsWith("_meta/") || name === "_meta/voice.md") &&
    (!name.startsWith("projects/") || name.startsWith("projects/wiki/")) &&
    name.split("/").every((part) => !part.startsWith(".") || [".gitignore", ".githooks", ".gitkeep"].includes(part));
}

function baselineHistory(root) {
  const directory = safeTarget(root, baselineDir);
  const info = nodeInfo(directory);
  if (info && !info.isDirectory()) throw new Error("Invalid baseline directory");
  const files = info ? readdirSync(directory) : [];
  if (files.length > 1024) throw new Error("Baseline history exceeds its supported size");
  const tracked = verifyTrackedGenerations(root, files);
  const sources = {};
  let recorded = null;
  for (let index = 1; index <= files.length; index += 1) {
    const name = `${baselineDir}/${index}.json`;
    const file = safeTarget(root, name);
    const stat = nodeInfo(file);
    if (!stat?.isFile() || stat.size > 16384n) throw new Error("Missing or invalid baseline generation");
    const bytes = readFileSync(file);
    for (const oid of tracked.get(name) ?? []) {
      const blob = git(root, ["cat-file", "blob", oid], "buffer");
      if (blob.status !== 0) throw new BaselineConflict(`Tracked baseline evidence unavailable: ${name}`);
      if (!bytes.equals(blob.stdout)) {
        throw new BaselineConflict(`Tracked baseline generation differs from Git: ${name}`);
      }
    }
    const record = JSON.parse(bytes.toString("utf8"));
    const { manifest, baseline_revision } = canonicalBaseline(record.manifest);
    const validDate = (value) => typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && new Date(value).toISOString() === value;
    const event = index === 1 ? ["init", "established"] : ["upgrade"];
    if (record.schemaVersion !== 1 || typeof record.skill_version !== "string" ||
        !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(record.skill_version) ||
        !event.includes(record.event) || !validDate(record.recorded_at) ||
        record.previous_sha256 !== (sources[`${baselineDir}/${index - 1}.json`] ?? null) ||
        baseline_revision !== record.baseline_revision ||
        manifest.length === 0 || manifest.some(({ path }) => !historicalStarterPath(path)) ||
        !Array.isArray(record.customizations) || record.customizations.some((entry, i, entries) =>
          !manifest.some(({ path }) => path === entry.path) ||
          (record.skill_version === "1.6.0" ? runtimeV16 :
            manifest.some(({ path }) => path === "scripts/wiki-runtime.mjs") ? runtimeNames :
              manifest.some(({ path }) => path === claimsPath) ? runtimePreHygiene : runtimePreClaims).includes(entry.path) ||
          !["missing", "differs"].includes(entry.status) || entries.findIndex(({ path }) => path === entry.path) !== i ||
          (entry.sha256 !== undefined && (entry.status !== "differs" ||
            typeof entry.sha256 !== "string" || !hexHash.test(entry.sha256))))) {
      throw new Error("Invalid baseline evidence");
    }
    const canonical = { schemaVersion: 1, skill_version: record.skill_version, manifest, baseline_revision,
      event: record.event, recorded_at: record.recorded_at, previous_sha256: record.previous_sha256,
      customizations: record.customizations.map(({ path, status, sha256 }) =>
        ({ path, status, ...(sha256 !== undefined ? { sha256 } : {}) })) };
    if (!bytes.equals(text(JSON.stringify(canonical, null, 2)))) throw new Error("Noncanonical baseline evidence");
    sources[name] = hash(bytes);
    recorded = canonical;
  }
  // An empty directory can be left by interrupted staging before publication.
  return { recorded, sources };
}

function inspectBaseline(root, installed) {
  let history;
  try {
    history = baselineHistory(root);
  } catch (error) {
    history = { recorded: null, sources: {}, invalid: true,
      conflict: error instanceof BaselineConflict ? error.message : "Invalid baseline evidence" };
  }
  const { recorded, invalid } = history;
  const before = new Map(recorded?.manifest.map(({ path, sha256 }) => [path, sha256]));
  const after = new Map(installed.manifest.map(({ path, sha256 }) => [path, sha256]));
  const observed = {};
  const differences = [];
  for (const name of new Set([...after.keys(), ...before.keys()])) {
    let current;
    try { current = fileDigest(root, name); } catch { current = undefined; }
    observed[name] = current;
    const known = before.get(name);
    const candidate = after.get(name);
    const packageChange = !recorded ? "unknown" : !known ? "added" : !candidate ? "removed" :
      known === candidate ? "unchanged" : "changed";
    const vaultState = current === undefined ? "unverifiable" : current === null ? "missing" : !known ? "unknown" :
      current === known ? "baseline" : current === candidate ? "installed" :
      recorded.customizations.some(({ path, status, sha256 }) => path === name && status === "differs" && sha256 === current) ?
        "preserved difference" : "differs from baseline";
    differences.push({ path: name, ownership: "unmanaged", packageChange, vaultState,
      installedComparison: current === undefined ? "unverifiable" : !candidate ? "not in package" : current === null ? "missing" :
        current === candidate ? "matches" : "differs" });
  }
  return { ...history, observed, report: {
    status: invalid ? "invalid" : recorded ? "recorded" : "legacy",
    recorded, installed, differences,
    guidance: invalid ? "Reconcile unverifiable provenance manually before applying any upgrade." :
      recorded ? "Hashes describe template drift. Review differences and preserve unmanaged files. Historical template bytes may be unavailable." :
        "Historical baseline is unknown. Use a separate baseline-establishment preview; historical template bytes may be unavailable.",
  } };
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
  if (!sameNode(nodeInfo(directory), expected) || !sameNativePath(realpathSync(directory), directory)) {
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
  if (!nodeInfo(admin)?.isDirectory() || !sameNativePath(realpathSync(admin), admin)) throw new Error("Unsafe Git administration directory");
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
    if (!info?.isDirectory() || !sameNativePath(realpathSync(directory), directory)) throw new Error(`Unsafe path: ${name}`);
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

function requireTrackableBaseline(root, name) {
  if (git(root, ["check-ignore", "--quiet", "--", name]).status !== 1) {
    throw new BaselineConflict("Baseline record must be trackable in Git");
  }
}

// Publish only new generations, leaving every existing record untouched.
function publishBaseline(root, rootIdentity, name, bytes, beforePublish) {
  assertDirectory(root, rootIdentity);
  beforePublish();
  const meta = safeTarget(root, "_meta");
  try { mkdirSync(meta); } catch (error) { if (error.code !== "EEXIST") throw error; }
  const metaIdentity = nodeInfo(meta);
  assertDirectory(meta, metaIdentity);
  const directory = safeTarget(root, baselineDir);
  try { mkdirSync(directory); } catch (error) { if (error.code !== "EEXIST") throw error; }
  const directoryIdentity = nodeInfo(directory);
  if (!directoryIdentity?.isDirectory()) throw new Error("Unsafe baseline directory");
  const staging = mkdtempSync(path.join(meta, ".local-tmp-baseline-"));
  const stagingIdentity = nodeInfo(staging);
  const stagedFile = path.join(staging, "record");
  let published = false;
  try {
    writeFileSync(stagedFile, bytes, { flag: "wx", mode: 0o644 });
    assertDirectory(root, rootIdentity);
    assertDirectory(meta, metaIdentity);
    assertDirectory(directory, directoryIdentity);
    requireTrackableBaseline(root, name);
    beforePublish();
    assertDirectory(staging, stagingIdentity);
    linkSync(stagedFile, safeTarget(root, name));
    published = true;
  } finally {
    try {
      assertDirectory(staging, stagingIdentity);
      if (nodeInfo(stagedFile)) unlinkSync(stagedFile);
      rmdirSync(staging);
    } catch (error) {
      // Publication is the commit point. A scratch cleanup failure cannot undo it.
      if (!published) throw error;
    }
  }
}

function baselineWrite(installed, history, event, customizations) {
  const generations = Object.values(history);
  return {
    path: `${baselineDir}/${generations.length + 1}.json`,
    record: { ...installed, event, recorded_at: new Date().toISOString(),
      previous_sha256: generations.at(-1) ?? null, customizations },
  };
}

function execute(root, files, options, hooks) {
  root = verifyRoot(root);
  const fileChanges = options.expectedChanges ?? inspect(root, files);
  const changes = options.baselineWrite ? [...fileChanges, { path: options.baselineWrite.path, action: "create" }] : fileChanges;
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
    options.verifyPreview?.();
    if (JSON.stringify(inspect(root, files)) !== JSON.stringify(fileChanges)) throw new Error("Vault changed after preview");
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
    for (const item of fileChanges) {
      hooks.beforeCreate?.(item.path);
      lock.assertHeld();
      if (!started) options.verifyPreview?.();
      if (item.path === "_meta/local.md") privateSafe(root);
      started = true;
      createFile(root, rootIdentity, item.path, files[item.path], () => lock.assertHeld());
    }
    if (options.baselineWrite) {
      const { path: name, record } = options.baselineWrite;
      hooks.beforeCreate?.(name);
      lock.assertHeld();
      publishBaseline(root, rootIdentity, name, text(JSON.stringify(record, null, 2)), () => {
        lock.assertHeld();
        options.verifyBaselineWrite();
      });
    }
    completed = true;
  } finally {
    lock.close(completed || !started);
  }
  return { dryRun: false, changes };
}

function previewInit(root, { skipHooks = false, initialProject } = {}) {
  const current = git(root, ["config", "--local", "--get", "core.hooksPath"]);
  if (current.status !== 0 && current.status !== 1) throw new Error("Unable to inspect Git hooks configuration");
  if (!skipHooks && current.status === 0 && current.stdout.trim() !== ".githooks") throw new Error("Existing Git hooks configuration requires reconciliation");
  const tracked = git(root, ["ls-files", "--stage", "--", "_meta/local.md"]);
  if (tracked.status !== 0 || tracked.stdout) throw new Error("Private note must be untracked");
  const files = starterFiles();
  const installed = packageBaseline(files);
  const history = baselineHistory(root);
  const ownership = fileDigest(root, ownershipPath);
  if (ownership && !history.recorded) throw new Error("Existing runtime requires a separate baseline-establishment preview");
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
  let projectPreview;
  if (!nodeInfo(safeTarget(root, "_meta/local.md"))) {
    const bindings = [];
    if (initialProject) {
      const binding = verifiedProjectBinding(root, initialProject);
      const projectFiles = registrationFiles(binding.project_key, binding.repository);
      const overlaps = Object.keys(projectFiles).find((name) => Object.hasOwn(files, name));
      if (overlaps) throw new Error(`First project overlaps the starter project: ${overlaps}`);
      const changes = inspect(root, projectFiles);
      rejectProjectCollisions(changes);
      projectPreview = { dryRun: true, changes, targetRepository: "preview only; no repository files changed" };
      Object.assign(files, projectFiles);
      bindings.push(binding);
    }
    files["_meta/local.md"] = text(`---\nprojects: ${JSON.stringify(bindings)}\n---\n\n# Private bindings`);
  } else if (initialProject) throw new Error("Existing private bindings require a separate project registration");
  // Initialization never replaces unrelated pre-existing content; an incomplete .gitignore requires manual merge.
  const expectedChanges = inspect(root, files);
  const collisions = expectedChanges.filter((item) => item.action === "replace");
  if (collisions.length) throw new Error(`Existing files require reconciliation: ${collisions.map((item) => item.path).join(", ")}`);
  const update = history.recorded ? null : baselineWrite(installed, {}, "init",
    hash(files[".gitignore"]) === installed.manifest.find(({ path }) => path === ".gitignore").sha256 ?
      [] : [{ path: ".gitignore", status: "differs", sha256: hash(files[".gitignore"]) }]);
  if (update) requireTrackableBaseline(root, update.path);
  const expectedSources = { ".gitignore": ignoreSha256, [ownershipPath]: ownership, ...history.sources };
  const previewId = hash(JSON.stringify({
    operation: "init", root, installed, expectedSources, changes: expectedChanges,
    provenancePath: update?.path ?? null, hooksPath: current.stdout.trim(),
    ...(initialProject ? { privateBindingSha256: hash(files["_meta/local.md"]), projectPreview } : {}),
  }));
  const gitConfig = skipHooks ? "preserved" : current.status === 0 ? "configured" :
    "pending: set core.hooksPath=.githooks after inspecting local Git configuration";
  return { files, installed, history, expectedChanges, expectedSources, update, previewId, gitConfig, projectPreview };
}

export function initVault(root, options = {}, hooks = {}) {
  root = verifyRoot(root);
  const { files, installed, history, expectedChanges, expectedSources, update, previewId, gitConfig, projectPreview } = previewInit(root, options);
  if (!options.dryRun && (expectedChanges.length || update) && (options.confirm !== true || !options.previewId)) {
    throw new Error("Preview init, then confirm the vault write with its preview ID");
  }
  if (options.previewId !== undefined && options.previewId !== previewId) throw new Error("Vault or package changed after init preview");
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources,
    baselineWrite: update,
    verifyPreview() {
      try {
        if (previewInit(root, options).previewId === previewId) return;
      } catch (error) {
        if (error instanceof BaselineConflict) throw error;
        // A newly conflicting snapshot invalidates the authorized preview.
      }
      throw new Error("Vault changed after preview or installed package changed");
    },
    verifyBaselineWrite() {
      if (baselineHistory(root).recorded || inspect(root, files).length ||
          packageBaseline(starterFiles()).baseline_revision !== installed.baseline_revision) {
        throw new Error("Scaffold changed after preview");
      }
      privateSafe(root);
      if (checkVault(root).length) throw new Error("Strict wiki validation failed; reconcile before recording the baseline");
    },
  }, hooks);
  if (options.dryRun) return { ...result, gitConfig, previewId, baseline: installed, ...(projectPreview ? { projectPreview } : {}) };
  privateSafe(root);
  const findings = checkVault(root);
  if (findings.length) throw new Error(`Strict wiki validation reported ${findings.length} finding(s); reconcile before continuing`);
  return { ...result, gitConfig, previewId, baseline: history.recorded ?? update.record };
}

function runtimeOwnership(root, recorded) {
  const manifestFile = safeTarget(root, ownershipPath);
  const stat = nodeInfo(manifestFile);
  if (!stat?.isFile() || stat.size > 16384n) throw new Error("Missing or invalid runtime ownership manifest");
  const manifestBytes = readFileSync(manifestFile);
  const previous = JSON.parse(manifestBytes);
  if (!previous || typeof previous !== "object" || Array.isArray(previous) ||
      Object.values(previous).some((value) => typeof value !== "string" || !hexHash.test(value)) ||
      manifestBytes.toString("utf8").replace(/[ \r\n\t]/g, "") !== JSON.stringify(previous)) {
    throw new Error("Ambiguous runtime ownership");
  }
  const owned = Object.keys(previous ?? {}).sort();
  const owns = (inventory) => {
    const sorted = [...inventory].sort();
    return owned.length === sorted.length && owned.every((name, index) => name === sorted[index]);
  };
  const inventories = [runtimePreWave, runtimePreRecap, runtimeV16, runtimePreClaims, runtimePreHygiene, runtimeNames];
  // A reconciled vault can retain its baseline-verified bootstrap while restoring
  // a pre-wave or pre-recap runtime. Historical manifests never claim it.
  if (recorded?.manifest.some(({ path, sha256 }) => path === bootstrapPath && sha256 === previous[bootstrapPath])) {
    inventories.push([...runtimePreWave, bootstrapPath], [...runtimePreRecap, bootstrapPath]);
  }
  if (!inventories.some(owns)) {
    throw new Error("Ambiguous runtime ownership");
  }
  for (const name of runtimeNames.filter((name) => !owned.includes(name))) {
    if (nodeInfo(safeTarget(root, name))) throw new Error(`Unowned runtime path: ${name}`);
  }
  for (const name of owned) {
    if (fileDigest(root, name) !== previous[name]) throw new Error(`Locally modified runtime: ${name}`);
  }
  return { owned, sources: { ...previous, [ownershipPath]: hash(manifestBytes) } };
}

function lifecyclePreview(root, establish) {
  const all = starterFiles();
  const baseline = inspectBaseline(root, packageBaseline(all));
  const conflicts = [];
  let runtime;
  try {
    runtime = runtimeOwnership(root, baseline.recorded);
  } catch (error) {
    conflicts.push(error instanceof SyntaxError || error.code ? "Runtime ownership is unverifiable" : error.message);
  }
  for (const entry of baseline.report.differences) {
    entry.ownership = runtime?.owned.includes(entry.path) ? "runtime" :
      runtimeNames.includes(entry.path) ? "unverified runtime" : "unmanaged";
    if (entry.vaultState === "unverifiable") conflicts.push(`Unverifiable vault path: ${entry.path}`);
  }
  if (baseline.invalid) conflicts.push(baseline.conflict);
  if (establish && baseline.recorded) conflicts.push("A baseline is already recorded");

  const files = Object.fromEntries([...runtimeNames, ownershipPath].map((name) => [name, all[name]]));
  const changes = runtime ? inspect(root, files) : [];
  const { installed, recorded } = baseline.report;
  const advance = recorded && (installed.baseline_revision !== recorded.baseline_revision ||
    installed.skill_version !== recorded.skill_version);
  if ((establish || advance) && Object.keys(baseline.sources).length >= 1024) {
    conflicts.push("Baseline history is full; reconcile before recording another generation");
  }
  const customizations = baseline.report.differences.filter(({ ownership, installedComparison }) =>
    ownership === "unmanaged" && ["missing", "differs"].includes(installedComparison))
    .map(({ path, installedComparison }) => ({ path, status: installedComparison,
      ...(installedComparison === "differs" ? { sha256: baseline.observed[path] } : {}) }));
  const expectedSources = { ...baseline.observed, ...runtime?.sources, ...baseline.sources };
  const previewId = conflicts.length ? null : hash(JSON.stringify({
    operation: establish ? "establish" : "upgrade", root, installed, expectedSources, changes,
  }));
  return {
    baseline: baseline.report, conflicts, runtimeVerified: Boolean(runtime), files, changes, previewId, expectedSources, customizations,
    history: baseline.sources, event: establish ? "established" : advance ? "upgrade" : null,
  };
}

export function inspectVaultBaseline(root) {
  root = verifyRoot(root);
  const { baseline, conflicts, runtimeVerified } = lifecyclePreview(root, false);
  return { ...baseline, runtimeVerified, conflicts };
}

export function upgradeVault(root, options = {}, hooks = {}) {
  root = verifyRoot(root);
  const { establish = false, dryRun = false, reportConflicts = establish } = options;
  const preview = lifecyclePreview(root, establish);
  const { baseline, conflicts, files, changes, previewId, expectedSources, customizations, history, event } = preview;
  const baselineAction = !event || conflicts.length ? null : !establish && changes.length ? "after runtime reconciliation" : event;
  const recordPath = baselineAction ? `${baselineDir}/${Object.keys(history).length + 1}.json` : null;
  const result = { dryRun, baseline, conflicts, previewId, baselineAction,
    recordPath, changes: establish ? [] : changes, ...(baselineAction ? { customizations } : {}) };
  if (dryRun && (reportConflicts || preview.runtimeVerified)) return result;
  if (conflicts.length) throw new Error(`${conflicts.join("; ")}. Reconcile manually and preview again.`);
  const confirmation = establish ? options.confirmEstablishment : options.confirm;
  if (!options.previewId && !reportConflicts && confirmation && changes.some(({ action }) => action === "replace")) {
    throw new Error("Atomic conditional replacement unavailable. Reconcile the runtime, then confirm a fresh preview.");
  }
  if (!confirmation || !options.previewId) throw new Error("Confirm the corresponding dry-run preview before applying");
  const assertPreview = () => {
    if (lifecyclePreview(root, establish).previewId !== previewId) throw new Error("Package or vault changed after preview");
  };
  if (previewId !== options.previewId) throw new Error("Package or vault changed after preview");
  if (establish && customizations.length && !options.acknowledgeCustomizations) {
    throw new Error("Acknowledge the reported unmanaged differences before establishing a baseline");
  }
  if (!establish && changes.length) {
    // The portable scaffold has no compare-and-swap for existing file paths.
    // Keep ownership and runtime together, and require a fresh preview after manual reconciliation.
    execute(root, files, { ...options, expectedChanges: changes, expectedSources, verifyPreview: assertPreview }, hooks);
  }
  if (event) {
    const update = baselineWrite(baseline.installed, history, event, customizations);
    const applied = execute(root, {}, {
      baselineWrite: update, expectedSources, verifyPreview: assertPreview, verifyBaselineWrite: assertPreview,
    }, hooks);
    return { ...result, changes: applied.changes, recorded: update.record };
  }
  return result;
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
  return match && (match[1] ?? match[2] ?? match[3]).toLowerCase() === host ? match[4] : null;
}

export function boundRepositoryState(root, repository, host = "github.com") {
  return boundRepository(root, repository, host).state;
}

function boundRepository(root, repository, host) {
  try {
    return inspectBoundRepository(root, repository, host);
  } catch (error) {
    if (["EACCES", "EPERM"].includes(error.code)) return { state: "access denied" };
    if (["ENOENT", "ENOTDIR"].includes(error.code)) return { state: "missing path" };
    if (error.code === "WIKI_SYMLINK") return { state: "unsafe checkout path" };
    if (error.code === "WIKI_INVALID_PATH") return { state: "invalid binding" };
    throw error;
  }
}

function canonicalCheckoutPath(name) {
  assertUnlinkedPath(name);
  if (!nodeInfo(name)?.isDirectory()) return null;
  const canonical = realpathSync.native(name);
  if (process.platform !== "win32") return sameNativePath(canonical, name) ? canonical : null;

  const original = path.normalize(name);
  const originalRoot = path.parse(original).root;
  const canonicalRoot = path.parse(canonical).root;
  const originalParts = original.slice(originalRoot.length).split(path.sep).filter(Boolean);
  const canonicalParts = canonical.slice(canonicalRoot.length).split(path.sep).filter(Boolean);
  const unsafe = () => Object.assign(new Error("Checkout crosses a Windows volume or reparse point"), { code: "WIKI_SYMLINK" });
  if (!sameNativePath(originalRoot, canonicalRoot) || originalParts.length !== canonicalParts.length) throw unsafe();
  const volume = statSync(originalRoot, { bigint: true });
  let originalPrefix = originalRoot, canonicalPrefix = canonicalRoot;
  const shortName = /^[^ .\\/:*?"<>|+,;=\[\]]{1,8}(?:\.[^ .\\/:*?"<>|+,;=\[\]]{1,3})?$/u;
  for (const [index, spelling] of originalParts.entries()) {
    const expanded = canonicalParts[index];
    if (spelling.toUpperCase() !== expanded.toUpperCase() && !shortName.test(spelling)) throw unsafe();
    originalPrefix = path.join(originalPrefix, spelling);
    canonicalPrefix = path.join(canonicalPrefix, expanded);
    const entry = nodeInfo(originalPrefix);
    const followed = statSync(originalPrefix, { bigint: true });
    const canonicalEntry = nodeInfo(canonicalPrefix);
    // Some Windows volume mounts appear as directories in lstat. Check the
    // followed entry even when native realpath returns the same spelling.
    if (!entry?.isDirectory() || !canonicalEntry?.isDirectory() || followed.dev !== volume.dev ||
        !followed.ino || followed.ino === volume.ino || !sameNode(entry, followed) ||
        !sameNode(followed, canonicalEntry) || !sameNativePath(realpathSync.native(originalPrefix), canonicalPrefix)) {
      throw unsafe();
    }
  }
  return canonical;
}

function inspectBoundRepository(root, repository, host) {
  if (!validHost(host) || !root || !path.isAbsolute(root)) return { state: "invalid binding" };
  const canonicalRoot = canonicalCheckoutPath(root);
  if (!canonicalRoot) return { state: "missing or unsafe path" };
  const top = git(canonicalRoot, ["rev-parse", "--show-toplevel"]);
  const remote = git(canonicalRoot, ["remote", "get-url", "origin"]);
  if ([top, remote].some((result) => result.status !== 0 && /permission denied|access is denied|operation not permitted|dubious ownership/i.test(result.stderr))) {
    return { state: "access denied" };
  }
  const topPath = top.stdout.trim();
  if (top.status !== 0 || !path.isAbsolute(topPath)) return { state: "checkout identity unavailable" };
  if (!sameNativePath(canonicalCheckoutPath(topPath), canonicalRoot)) return { state: "checkout identity unavailable" };
  if (remote.status !== 0) return { state: "remote identity unavailable" };
  const observed=remoteIdentity(remote.stdout,host);
  const caseInsensitive=host==="github.com"||host.endsWith(".ghe.com");
  const matches=caseInsensitive ? observed?.toLowerCase()===repository.toLowerCase() : observed===repository;
  return matches ? { state: "verified", root: canonicalRoot } : { state: "repository identity mismatch" };
}

export function verifyBoundRepository(root, repository, host = "github.com") {
  return boundRepositoryState(root, repository, host) === "verified";
}

function verifiedProjectBinding(root, { project, repository, repositoryRoot, repositoryHost }) {
  validateProject(project, repository, repositoryRoot);
  const selectedHost = repositoryHost === undefined ? "github.com" : repositoryHost;
  if (!validHost(selectedHost)) throw new Error("Invalid repository host");
  const observation = boundRepository(repositoryRoot, repository, selectedHost);
  if (observation.state !== "verified") throw new Error(`Repository identity could not be verified (${observation.state})`);
  validateProject(project, repository, observation.root);
  const contains = (parent, child) => {
    const relative = path.relative(parent, child);
    return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep);
  };
  if (contains(root, observation.root) || contains(observation.root, root)) {
    throw new Error("Vault and repository roots must differ and cannot be nested");
  }
  return { repository, project_key: project, project_path: `projects/${project}`, repository_root: observation.root,
    ...(repositoryHost ? { repository_host: selectedHost } : {}) };
}

function registrationFiles(project, repository) {
  const base = `projects/${project}`;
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
  };
  for (const lane of ["now", "next", "later", "parked", "shipped"]) files[`${base}/briefs/${lane}/.gitkeep`] = Buffer.alloc(0);
  return files;
}

function rejectProjectCollisions(changes) {
  const collisions = changes.filter((entry) => entry.action === "replace" && entry.path !== "_meta/local.md");
  if (collisions.length) throw new Error(`Existing project files require reconciliation: ${collisions.map((entry) => entry.path).join(", ")}`);
}

export function addProject(root, { project, repository, repositoryRoot, repositoryHost, ...options }, hooks = {}) {
  root = verifyRoot(root);
  const binding = verifiedProjectBinding(root, { project, repository, repositoryRoot, repositoryHost });
  const selectedHost = repositoryHost ?? "github.com";
  privateSafe(root);
  const local = safeTarget(root, "_meta/local.md");
  if (!nodeInfo(local)?.isFile()) throw new Error("Missing private bindings");
  const localContents = readFileSync(local, "utf8");
  const bindings = readBindings(localContents);
  const existing = bindings.find((entry) => entry.project_key.toLowerCase() === project.toLowerCase());
  if (existing && ["repository", "project_key", "project_path"].some((key) => existing[key] !== binding[key])) {
    throw new Error("Conflicting project binding");
  }
  if (bindings.some((entry) => entry.repository.toLowerCase() === repository.toLowerCase() && (entry.repository_host ?? "github.com") === selectedHost && entry.project_key !== project)) throw new Error("Repository is already bound to another project");
  if (existing && existing.repository_host && existing.repository_host !== selectedHost) throw new Error("Conflicting repository host");
  if (existing && existing.repository_root !== binding.repository_root) {
    const stored = boundRepository(existing.repository_root, repository, selectedHost);
    if (stored.state !== "verified" || !sameNativePath(stored.root, binding.repository_root)) {
      throw new Error("Conflicting project binding");
    }
  }
  const migrateHost = Boolean(existing && repositoryHost && !existing.repository_host);
  if (migrateHost) existing.repository_host = selectedHost;
  if (!existing) bindings.push(binding);
  const base = `projects/${project}`;
  const expectedSources = { "_meta/local.md": hash(Buffer.from(localContents)) };
  const files = registrationFiles(project, repository);
  files["_meta/local.md"] = existing && !migrateHost ? Buffer.from(localContents) :
    Buffer.from(localContents.replace(/^---\r?\n[\s\S]*?\r?\n---/, () => `---\nprojects: ${JSON.stringify(bindings)}\n---`));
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
  rejectProjectCollisions(expectedChanges);
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources,
    proposeBinding: true,
  }, hooks);
  return { ...result, targetRepository: "preview only; no repository files changed" };
}
