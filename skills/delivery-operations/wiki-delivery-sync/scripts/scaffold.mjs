import { replaceProjects } from "./local-config.mjs";
import { installRuntime, mergeRecordsRoot, unchanged } from "./wiki-runtime.mjs";
import { readBytes } from "./record-io.mjs";
import { createHash } from "node:crypto";
import { closeSync, fstatSync, linkSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mergeTarget, projectNames, lanes, parseFrontmatter, projectRepository, resumeLine, sameNativePath } from "./lib.mjs";
import { starterDocuments, text, memoryExample } from "./wiki-help.mjs";
import { checkVault } from "./wiki-check.mjs";
import {
  boundRepository, canonicalBaseline, git, mergeStoreOptions, nodeInfo, ownershipPath, parseBaselineGeneration,
  parseRuntimeOwnership, privateSafe, readBindingDocument, readBindings, resolveStore, runtimeNames, safeTarget,
  sameNode, scriptNames, verifiedProjectBinding, verifyRoot,
} from "./scaffold-paths.mjs";

export { parseBaselineGeneration, parseRuntimeOwnership, canonicalBaseline, boundRepositoryState, portableAbsolute, privateSafe, readBindings, validateProject, verifyBoundRepository } from "./scaffold-paths.mjs";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.dirname(moduleDir);
const baselineDir = "_meta/baseline";
// The runtime also runs from starter ZIPs and vaults that do not contain SKILL.md.
const skillVersion = "1.52.0";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Return a private setup example only. Never read credentials or install a client plugin.
export function hindsightSnippet(root, role, project) {
  if (role !== "pairing" && role !== "supervisor") throw new Error("Unsupported memory role");
  root = verifyRoot(root);
  let target = root;
  const headers = { Authorization: "Bearer ${HINDSIGHT_API_KEY}" };
  let url = "<hindsight-origin>/mcp/";
  privateSafe(root);
  let bindings;
  try {
    bindings = readBindings(readFileSync(safeTarget(root, "_meta/local.md"), "utf8"), root);
  } catch {
    // JSON parser diagnostics can quote private note contents.
    throw new Error("Cannot verify private wiki bindings");
  }
  if (role === "supervisor") {
    if (project !== undefined || !nodeInfo(safeTarget(root, "projects/wiki/PROJECT.md"))?.isFile()) {
      throw new Error("Supervisor requires wiki scope");
    }
    headers["X-Bank-Id"] = "wiki-shared";
  } else {
    const selected = bindings.find(entry => entry.project_key === project);
    if (!selected) throw new Error("Select a bound project");
    const slug = entry => entry.repository.split("/")[1].toLowerCase();
    const bank = slug(selected);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(bank) || bank === "wiki-shared" ||
        bindings.some(entry => entry !== selected && slug(entry) === bank)) {
      throw new Error("Unsafe or ambiguous memory bank");
    }
    const profile = safeTarget(root, selected.project_path + "/PROJECT.md");
    if (projectRepository(parseFrontmatter(readFileSync(profile, "utf8")).data, project) !== selected.repository) {
      throw new Error("Project identity mismatch");
    }
    target = verifiedProjectBinding(root, {
      project, repository: selected.repository, repositoryRoot: selected.repository_root,
      repositoryHost: selected.repository_host,
    }).repository_root;
    url += bank + "/";
  }
  const directory = ".agents/plugins/local-memory";
  const tracked = git(target, ["ls-files", "--stage", "--", directory]);
  const ignored = git(target, ["check-ignore", "--quiet", "--", directory + "/"]);
  if (tracked.status !== 0 || tracked.stdout || ignored.status !== 0) throw new Error("Memory directory must be ignored and untracked");
  for (const name of ["mcp_config.json", ".mcp.json", "config.toml", "config.yaml"]) {
    privateSafe(target, directory + "/" + name);
  }
  return memoryExample(role, url, headers);
}

export function starterFiles() {
  const files = {
    ...starterDocuments(),
    ".githooks/pre-commit": readFileSync(path.join(packageRoot, "assets/pre-commit")),
  };
  for (const name of scriptNames) files[`scripts/${name}`] = readFileSync(path.join(moduleDir, name));
  for (const lane of [...lanes, "shipped"]) files[`projects/wiki/briefs/${lane}/.gitkeep`] = Buffer.alloc(0);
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

// A verified pointer permits only its own config and dedicated checkout metadata.
// Compare Git blobs with the resolved files so a replacement cannot mask a different pointer.
export function productStoreInventory(root, store, head) {
  const dir = safeTarget(root, "openspec");
  const present = nodeInfo(dir);
  if (present && !present.isDirectory()) throw new Error("Invalid product OpenSpec directory");
  const allowed = new Map();
  if (store.checkout) {
    const config = nodeInfo(safeTarget(root, "openspec/config.yaml")) ? "config.yaml" : "config.yml";
    const permit = name => {
      const file = safeTarget(root, "openspec/" + name);
      const info = nodeInfo(file);
      if (!info?.isFile() || info.size > 1048576n) throw new Error("Invalid pointer metadata");
      const source = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      allowed.set("openspec/" + name, source);
      return source;
    };
    permit(config);
    if (store.checkout === "dedicated") {
      permit(".local/store-checkout.yaml");
      if (nodeInfo(safeTarget(root, "openspec/.gitignore")) && permit(".gitignore").trim() !== ".local/") {
        throw new Error("Unexpected dedicated checkout ignore rules");
      }
    }
  }
  const unexpected = name => {
    if (name === ".local" && store.checkout === "dedicated") {
      const local = safeTarget(root, "openspec/.local");
      return readdirSync(local).some(entry => {
        if (entry === "store-checkout.yaml") return false;
        if (entry !== ".gitignore") return true;
        // Match the exact untracked marker written by worktree-lifecycle.
        try {
          return !readBytes(path.join(local, entry), 2).equals(Buffer.from("*\n"));
        } catch {
          return true;
        }
      });
    }
    return !allowed.has("openspec/" + name);
  };
  const stub = Boolean(present && (!store.checkout || readdirSync(dir).some(unexpected)));
  function conflict(args) {
    const result = git(root, args);
    if (result.status !== 0) throw new Error("Cannot verify product OpenSpec inventory");
    return result.stdout.split("\0").filter(Boolean).some(entry => {
      const match = /^100(?:644|755) (?:blob )?([0-9a-f]{40,64})(?: 0)?\t(.+)$/.exec(entry);
      if (!match || !allowed.has(match[2])) return true;
      const blob = git(root, ["cat-file", "blob", match[1]]);
      return blob.status !== 0 || blob.stdout.replace(/\r\n/g, "\n") !== allowed.get(match[2]);
    });
  }
  const indexed = conflict(["ls-files", "--stage", "-z", "--", "openspec"]);
  if (head !== undefined && !/^[0-9a-f]{40}$/.test(head)) throw new Error("Invalid inventory revision");
  const committed = head && conflict(["ls-tree", "-r", "-z", head, "--", "openspec"]);
  return { stub, conflict: indexed || Boolean(committed) };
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
    const canonical = parseBaselineGeneration(bytes, index, sources[`${baselineDir}/${index - 1}.json`] ?? null);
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

function assertDirectory(directory, expected) {
  if (!sameNode(nodeInfo(directory), expected) || !sameNativePath(realpathSync(directory), directory)) {
    throw new Error("Scaffold directory changed");
  }
}

// Each generation owns its descriptor. An owner releases it by recording
// completion on that descriptor, so release never mutates a successor's name.
export function acquireScaffoldLock(root) {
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

export function createPrivateMarker(root, rootIdentity, name, verify) {
  if (!/^[a-z][a-z0-9.-]*$/.test(name)) throw new Error("Invalid marker name");
  return createFile(root, rootIdentity, name, null, verify);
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
  const mode = bytes === null || name.startsWith("_meta/") || name === "local.md" ? 0o600 : name.startsWith(".githooks/pre-commit") ? 0o755 : 0o644;
  let fd, opened;
  try {
    fd = openSync(target, "wx", mode);
  } catch (error) {
    if (bytes === null && error.code === "EEXIST") return false;
    if (error.code === "EEXIST") throw new Error(`File changed at creation: ${name}`);
    throw error;
  }
  try {
    opened = fstatSync(fd, { bigint: true });
    for (const [directory, info] of parents) assertDirectory(directory, info);
    if (!sameNode(nodeInfo(target), opened)) throw new Error(`File changed at creation: ${name}`);
    beforeWrite(opened);
    if (bytes === null) return true;
    writeFileSync(fd, bytes);
  } catch (error) {
    if (bytes !== null || !opened) throw error;
    try {
      for (const [directory, info] of parents) assertDirectory(directory, info);
      const current = nodeInfo(target); // lstatSync and fstatSync both use { bigint: true } for size and timestamps.
      if (current?.isFile() && current.size === 0n && unchanged(opened, current)) unlinkSync(target);
    } catch { /* Preserve the verification failure. */ }
    throw error;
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

function execute(root, files, options, hooks, managed = false) {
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
    if (managed) {
      const hold = (sources) => {
        lock.assertHeld();
        assertDirectory(root, rootIdentity);
        verifySources(root, sources);
      };
      installRuntime(fileChanges, files, {
        hash, target: (name) => safeTarget(root, name),
        begin: () => { started = true; }, hold,
        verify: () => { hold(expectedSources); options.verifyPreview(); },
        stage(temporary, bytes, item) {
          if (item.action === "replace") hooks.beforeReplacement?.(item.path);
          else hooks.beforeCreate?.(item.path);
          createFile(root, rootIdentity, temporary, bytes, () => lock.assertHeld());
        },
      });
    } else if (replacement) {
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
    for (const item of managed ? [] : fileChanges) {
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
    const required = files[".gitignore"].toString("utf8").trimEnd().split("\n");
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
    files["_meta/local.md"] = text(`---\nprojects: ${JSON.stringify(bindings)}\n---\n\n# Private bindings

Optional Hindsight is off. Only a wiki Supervisor may use <hindsight-origin>/mcp/ with X-Bank-Id: wiki-shared.
Keep the credential in a local secret store. Use explicit tools only, with automatic recall and retention off.

## Async Decision Gate & Orchestrator

Hermes supervision is optional. Configure hermes_profile per product or add a separate line here matching "- wiki: <profile>" for the vault.`);
  } else if (initialProject) throw new Error("Existing private bindings require a separate project registration");
  // Initialization never replaces unrelated pre-existing content; an incomplete .gitignore requires manual merge.
  const expectedChanges = inspect(root, files);
  const collisions = expectedChanges.filter((item) => item.action === "replace");
  if (collisions.length) throw new Error(`Existing files require reconciliation: ${collisions.map((item) => item.path).join(", ")}`);
  const update = history.recorded ? null : baselineWrite(installed, {}, "init",
    hash(files[".gitignore"]) === installed.manifest.find(({ path }) => path === ".gitignore").sha256 ?
      [] : [{ path: ".gitignore", status: "differs", sha256: hash(files[".gitignore"]) }]);
  if (update) {
      requireTrackableBaseline(root, update.path);
      if (text(JSON.stringify(update.record, null, 2)).length > 16384) throw new Error("Baseline exceeds size limit");
    }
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
  const { previous, owned } = parseRuntimeOwnership(manifestBytes, recorded);
  for (const name of runtimeNames.filter((name) => !owned.includes(name))) {
    if (nodeInfo(safeTarget(root, name))) throw new Error(`Unowned runtime path: ${name}`);
  }
  for (const name of owned) {
    if (fileDigest(root, name) !== previous[name]) throw new Error(`Locally modified runtime: ${name}`);
  }
  return { owned, sources: { ...previous, [ownershipPath]: hash(manifestBytes) } };
}

function lifecyclePreview(root, establish, operation) {
  const all = starterFiles();
  const baseline = inspectBaseline(root, packageBaseline(all));
  const conflicts = [];
  let runtime;
  try {
    runtime = operation === "adopt" ? {
      owned: runtimeNames, sources: { [ownershipPath]: fileDigest(root, ownershipPath) },
    } : runtimeOwnership(root, baseline.recorded);
  } catch (error) {
    conflicts.push(error instanceof SyntaxError || error.code ? "Runtime ownership is unverifiable" : error.message);
  }
  for (const entry of baseline.report.differences) {
    entry.ownership = runtime?.owned.includes(entry.path) ? "runtime" :
      runtimeNames.includes(entry.path) ? "unverified runtime" : "unmanaged";
    if (entry.vaultState === "unverifiable") conflicts.push(`Unverifiable vault path: ${entry.path}`);
  }
  if (baseline.invalid) conflicts.push(baseline.conflict);
  if ((establish || operation === "adopt") && baseline.recorded) conflicts.push("A baseline is already recorded");

  const files = Object.fromEntries([...runtimeNames, ownershipPath].map((name) => [name, all[name]]));
  if (runtime && !operation && nodeInfo(safeTarget(root, "projects"))) {
    for (const project of projectNames(root)) {
      const keep = "projects/" + project + "/briefs/contributed/.gitkeep";
      if (!nodeInfo(safeTarget(root, keep))) files[keep] = Buffer.alloc(0);
    }
  }
  const changes = runtime ? inspect(root, files) : [];
  const { installed, recorded } = baseline.report;
  const advance = recorded && (installed.baseline_revision !== recorded.baseline_revision ||
    installed.skill_version !== recorded.skill_version || (operation === "replace" && changes.length > 0));
  if ((establish || advance) && Object.keys(baseline.sources).length >= 1024) {
    conflicts.push("Baseline history is full; reconcile before recording another generation");
  }
  const customizations = baseline.report.differences.filter(({ ownership, installedComparison }) =>
    ownership === "unmanaged" && ["missing", "differs"].includes(installedComparison))
    .map(({ path, installedComparison }) => ({ path, status: installedComparison,
      ...(installedComparison === "differs" ? { sha256: baseline.observed[path] } : {}) }));
  const expectedSources = { ...baseline.observed, ...runtime?.sources, ...baseline.sources };
  const previewId = conflicts.length ? null : hash(JSON.stringify({
    operation: operation ?? (establish ? "establish" : "upgrade"), root, installed, expectedSources, changes,
  }));
  return {
    baseline: baseline.report, conflicts, runtimeVerified: Boolean(runtime), files, changes, previewId, expectedSources, customizations,
    history: baseline.sources, event: establish || operation === "adopt" ? "established" : advance ? "upgrade" : null,
  };
}

export function inspectVaultBaseline(root) {
  root = verifyRoot(root);
  const { baseline, conflicts, runtimeVerified } = lifecyclePreview(root, false);
  return { ...baseline, runtimeVerified, conflicts };
}

export function adoptVault(root, options = {}, hooks = {}) {
  return applyLifecycle(root, options, hooks, "adopt");
}

function previewChecks(root, preview) {
  try {
    const findings = checkVault(root).map(({ file, line, severity, rule }) => ({ file, line, severity, rule }));
    // A vault manifest proves ownership, not permission to execute its scripts.
    // Compare literal rule IDs for these checks only. Changed semantics of
    // existing rules cannot be inferred from the previous source.
    const checkers = ["scripts/wiki-check.mjs", "scripts/wiki-check-hygiene.mjs",
      "scripts/wiki-review-gates.mjs", "scripts/wiki-markdown.mjs"];
    let previous = null;
    if (preview.runtimeVerified && preview.changes.some(change => checkers.includes(change.path))) {
      previous = checkers.map(name => {
        const file = safeTarget(root, name);
        return nodeInfo(file) ? readFileSync(file, "utf8") : "";
      }).join("\n");
    }
    const newRules = ["hindsight", "contribution", "brief-self-dependency", "brief-review", "custom-review-gates"].filter(rule =>
      previous !== null && !previous.includes(JSON.stringify(rule)) && !previous.includes("'" + rule + "'") && findings.some(item => item.rule === rule));
    return {
      findings, newRules,
      ...(findings.length && { warning: "Candidate strict checks may block pre-commit. Review findings, including any existing ones, before upgrading." }),
    };
  } catch {
    return { warning: "Candidate strict checks unavailable. Run the package wiki-check.mjs --strict before upgrading." };
  }
}

export function upgradeVault(root, options = {}, hooks = {}) {
  return applyLifecycle(root, options, hooks, options.replaceRuntime === true ? "replace" : undefined);
}

function applyLifecycle(root, options, hooks, operation) {
  root = verifyRoot(root);
  const { establish = false, dryRun = false, reportConflicts = establish } = options;
  if (operation && establish) throw new Error("Separate runtime installation from baseline establishment");
  const preview = lifecyclePreview(root, establish, operation);
  const { baseline, conflicts, files, changes, previewId, expectedSources, customizations, history, event } = preview;
  const baselineAction = !event || conflicts.length ? null : !operation && !establish && changes.length ? "after runtime reconciliation" : event;
  const recordPath = baselineAction ? `${baselineDir}/${Object.keys(history).length + 1}.json` : null;
  const result = { dryRun, baseline, conflicts, previewId, baselineAction,
    recordPath, changes: establish ? [] : changes, ...(baselineAction ? { customizations } : {}) };
  if (operation !== "adopt") {
    const rule = "/.agents/plugins/local-memory/";
    let covered = false;
    try {
      const ignore = safeTarget(root, ".gitignore");
      covered = nodeInfo(ignore)?.isFile() && readFileSync(ignore, "utf8").split(/\r?\n/).includes(rule);
    } catch {
      // Preserve baseline conflicts and preview output for unsafe or unreadable paths.
    }
    if (!covered) {
      result.hindsightNotice = `Before opting into Hindsight, review and add ${rule} to .gitignore or local Git excludes. Verify ignored and untracked status.`;
    }
  }
  if (dryRun && (reportConflicts || preview.runtimeVerified)) {
    if (operation !== "adopt" && !establish) result.checkPreview = previewChecks(root, preview);
    return result;
  }
  if (conflicts.length) throw new Error(`${conflicts.join("; ")}. Reconcile manually and preview again.`);
  const confirmation = establish ? options.confirmEstablishment : options.confirm;
  if (!operation && !options.previewId && !reportConflicts && confirmation && changes.some(({ action }) => action === "replace")) {
    throw new Error("Atomic conditional replacement unavailable. Reconcile the runtime, then confirm a fresh preview.");
  }
  if (!confirmation || !options.previewId) throw new Error("Confirm the corresponding dry-run preview before applying");
  const assertPreview = () => {
    if (lifecyclePreview(root, establish, operation).previewId !== previewId) throw new Error("Package or vault changed after preview");
  };
  if (previewId !== options.previewId) throw new Error("Package or vault changed after preview");
  if ((establish || operation === "adopt") && customizations.length && !options.acknowledgeCustomizations) {
    throw new Error("Acknowledge the reported unmanaged differences before establishing a baseline");
  }
  if (operation) {
    const update = event && baselineWrite(baseline.installed, history, event, customizations);
    if (update) requireTrackableBaseline(root, update.path);
    const after = { ...expectedSources };
    for (const [name, bytes] of Object.entries(files)) after[name] = hash(bytes);
    const applied = execute(root, files, {
      confirm: true, expectedChanges: changes, expectedSources,
      verifyPreview: assertPreview, baselineWrite: update,
      verifyBaselineWrite() {
        verifySources(root, after);
        if (JSON.stringify(baselineHistory(root).sources) !== JSON.stringify(history)) throw new Error("Baseline changed");
      },
    }, hooks, true);
    return { ...result, changes: applied.changes, recorded: update?.record };
  }
  if (!establish && changes.length) {
    // The portable scaffold has no compare-and-swap for existing file paths.
    // Keep ownership and runtime together, and require a fresh preview after manual reconciliation.
    execute(root, files, { confirm: options.confirm, expectedChanges: changes, expectedSources, verifyPreview: assertPreview }, hooks);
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

function registrationFiles(project, repository, store, topology = {}) {
  const settings = Object.entries(topology).filter(([, value]) => value !== undefined)
    .map(([key, value]) => key + ": " + (value === "null" ? JSON.stringify(value) : value) + "\n").join("");
  const base = `projects/${project}`;
  const files = {
    [`${base}/PROJECT.md`]: text(`---\ntype: project\nrepo: ${repository}\nrepository: ${repository}\nproject_key: ${project}\n${settings}${store ? `openspec_store: ${store === "null" ? JSON.stringify(store) : store}\n` : ""}---\n# ${project}\n\n[Train](TRAIN.md) · [Vault home](../../index.md)\n\n## Project policy\n\nVerify repository identity, custody and the applicable contributor instructions before dispatch.`),
    [`${base}/TRAIN.md`]: text([
      `# ${project} release train`,
      "[Project](PROJECT.md)",
      "## Train policy",
      resumeLine(project),
      `For a bounded train, explicitly request \`/release-train-supervisor wave-train ${project}\` or \`$release-train-supervisor wave-train ${project}\`. Plain Supervisor resume stays manual. This guidance grants no authority.`,
      "## Lanes",
      `\`\`\`dataview\nLIST FROM "projects/${project}/briefs/now"\n\`\`\``,
      `\`\`\`dataview\nLIST FROM "projects/${project}/briefs/contributed"\n\`\`\``,
      `\`\`\`dataview\nLIST FROM "projects/${project}/briefs/shipped"\n\`\`\``,
    ].join("\n\n")),
  };
  for (const lane of [...lanes, "shipped"]) files[`${base}/briefs/${lane}/.gitkeep`] = Buffer.alloc(0);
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
  const { bindings, declarations } = readBindingDocument(localContents, root);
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
  const selected = existing ?? binding;
  const previous = JSON.stringify(selected);
  mergeStoreOptions(selected, options);
  mergeRecordsRoot(selected, declarations.find(row => row.project_key === project), options.recordsRoot);
  let profile = {};
  const migrateHost = Boolean(existing && repositoryHost && !existing.repository_host);
  if (migrateHost) existing.repository_host = selectedHost;
  if (!existing && declarations.some(row => row.project_key === project)) throw new Error("Conflicting private bindings");
  if (!existing) declarations.push(binding);
  else {
    const declared = declarations.find(row => row.project_key === project);
    if (migrateHost) declared.repository_host = selectedHost;
    if (options.openspecStore !== undefined) declared.openspec_store = options.openspecStore;
    if (options.openspecStoreRoot !== undefined && !Object.hasOwn(declared, "openspec_store_root_" + process.platform)) {
      const scoped = !Object.hasOwn(declared, "openspec_store_root") &&
        Object.keys(declared).some(key => /_root_(win32|linux|darwin)$/.test(key));
      declared[scoped ? "openspec_store_root_" + process.platform : "openspec_store_root"] = options.openspecStoreRoot;
    }
  }
  const base = `projects/${project}`;
  const expectedSources = { "_meta/local.md": hash(Buffer.from(localContents)) };
  const topology = { merge_authority: options.mergeAuthority, upstream_repository: options.upstreamRepository,
    upstream_branch: options.upstreamBranch };
  mergeTarget({ repository, ...topology });
  const files = registrationFiles(project, repository, options.openspecStore, topology);
  files["_meta/local.md"] = existing && previous === JSON.stringify(selected) ? Buffer.from(localContents) :
    Buffer.from(replaceProjects(localContents, declarations));
  if (existing) {
    for (const name of ["PROJECT.md", "TRAIN.md"]) {
      const relative = `${base}/${name}`;
      const target = safeTarget(root, relative);
      const info = nodeInfo(target);
      if (!info) continue;
      if (!info.isFile()) throw new Error(`Not a regular file: ${relative}`);
      if (name === "PROJECT.md") {
        const contents = readFileSync(target);
        profile = parseFrontmatter(contents.toString("utf8")).data;
        mergeTarget(profile);
        if (Object.entries(topology).some(([key, value]) => value !== undefined && profile[key] !== value)) {
          throw new Error("Reconcile merge authority and upstream in existing PROJECT.md before registration");
        }
        if (options.openspecStore && !profile.openspec_store) {
          throw new Error("Reconcile openspec_store in existing PROJECT.md before registration");
        }
        if (projectRepository(profile, project) !== repository) {
          throw new Error("PROJECT.md disagrees with private binding");
        }
        expectedSources[relative] = hash(contents);
      }
      delete files[relative];
    }
  }
  resolveStore(root, profile, selected, hooks.listStores);
  const expectedChanges = inspect(root, files);
  rejectProjectCollisions(expectedChanges);
  const result = execute(root, files, {
    ...options, expectedChanges, expectedSources,
    proposeBinding: true,
  }, hooks);
  return { ...result, targetRepository: "preview only; no repository files changed" };
}
