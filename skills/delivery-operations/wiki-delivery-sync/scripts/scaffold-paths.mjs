import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { text } from "./wiki-help.mjs";
import { assertUnlinkedPath, readText, localGitEnv, sameNativePath, slugPattern } from "./lib.mjs";

export function nodeInfo(file) {
  try { return lstatSync(file, { bigint: true }); } catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export function safeTarget(root, name) {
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

export function git(root, args, encoding = "utf8") {
  const result = spawnSync("git", ["-C", root, ...args], { encoding, env: localGitEnv(), stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) throw result.error;
  return result;
}

export function verifyRoot(root) {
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

export function sameNode(left, right) {
  return Boolean(left && right && left.dev === right.dev && left.ino === right.ino);
}

export function portableAbsolute(value) { return typeof value === "string" && (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)); }

export function validateProject(project, repository, repositoryRoot) {
  if (!slugPattern.test(project ?? "") || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository ?? "")) throw new Error("Invalid project identity");
  if (!portableAbsolute(repositoryRoot) || /[\r\n`]/.test(repositoryRoot)) throw new Error("Repository root must be an absolute path");
}

function validateStoreId(id) {
  if (typeof id !== "string" || id.length > 128 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error("Invalid openspec_store ID");
  }
}

export function storeSettings(profile, binding = {}) {
  const { openspec_mode: mode, openspec_store: publicId } = profile;
  const { openspec_store: privateId, openspec_store_root: root } = binding;
  if (Object.hasOwn(profile, "openspec_store_root")) throw new Error("openspec_store_root must stay private");
  if (mode !== undefined && !["external-store", "in-repo"].includes(mode)) throw new Error("Invalid openspec_mode");
  for (const id of [publicId, privateId]) if (id !== undefined) validateStoreId(id);
  if (publicId && privateId && publicId !== privateId) throw new Error("Conflicting OpenSpec store declaration: PROJECT.md openspec_store disagrees with private binding");
  const openspecStoreId = publicId ?? privateId;
  const externalStore = Boolean(openspecStoreId || root !== undefined || mode === "external-store");
  if (externalStore && mode === "in-repo") throw new Error("in-repo mode conflicts with external store");
  return { externalStore, openspecStoreId, openspecStoreRoot: root };
}

function listStores() {
  const args = ["store", "list", "--json"];
  const env = { OPENSPEC_TELEMETRY: "0", DO_NOT_TRACK: "1", CI: "1" };
  for (const key of ["PATH", "SystemRoot", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME", "XDG_DATA_HOME"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const options = { env, encoding: "utf8", shell: false, windowsHide: true, timeout: 10000 };
  // Bypass the Windows npm shim.
  if (process.platform === "win32") {
    for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
      if (!path.isAbsolute(dir)) continue;
      const native = path.join(dir, "openspec.exe");
      if (nodeInfo(native)?.isFile()) return spawnSync(native, args, options);
      const cli = path.join(dir, "node_modules/@fission-ai/openspec/bin/openspec.js");
      if (nodeInfo(path.join(dir, "openspec.cmd"))?.isFile() && nodeInfo(cli)?.isFile()) {
        return spawnSync(process.execPath, [cli, ...args], options);
      }
    }
  }
  return spawnSync("openspec", args, options);
}

function checkStorePath(root, ...parents) {
  if (typeof root !== "string" || !path.isAbsolute(root) || /[\0\r\n`]/.test(root) ||
      (process.platform === "win32" && !/^(?:[a-z]:[\\/]|\\\\)/i.test(root))) {
    throw new Error("Expected an absolute openspec_store_root");
  }
  for (const parent of parents) {
    if (!parent) continue;
    for (const relative of [path.relative(parent, root), path.relative(root, parent)]) {
      if (!relative || (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..")) {
        throw new Error("OpenSpec store root collides with repository or vault");
      }
    }
  }
}

// Dependency-free OpenSpec YAML subset.
export function parseConfig(source) {
  function invalid() {
    throw new Error("Invalid OpenSpec YAML");
  }
  function put(map, key, value) {
    if (typeof key !== "string" || Object.hasOwn(map, key)) invalid();
    map[key] = value;
  }
  function scalar(raw) {
    if (raw.startsWith('"')) return JSON.parse(raw);
    if (raw.startsWith("'")) {
      if (!/^'(?:[^']|'')*'$/.test(raw)) invalid();
      return raw.slice(1, -1).replaceAll("''", "'");
    }
    if (!raw || /^(?:null|~)$/i.test(raw)) return null;
    if (/^(?:true|false)$/i.test(raw)) return raw.toLowerCase() === "true";
    if (/^[-+]?\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
    if (/^[!&*%@]|:\s|:$/.test(raw)) invalid();
    return raw;
  }
  function flow(input) {
    let rest = input.trim();
    function take(token) {
      if (!rest.startsWith(token)) return false;
      rest = rest.slice(token.length).trimStart();
      return true;
    }
    function atom(key) {
      const match = /^(?:"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^"'\[\]{},][^\[\]{},]*)/.exec(rest);
      if (!match) invalid();
      const raw = key && !/^['"]/.test(rest) ? match[0].split(":")[0] : match[0];
      if (!raw.trim() || (key && !/^['"]/.test(raw) && !/^:\s/.test(rest.slice(raw.length)))) invalid();
      take(raw);
      return scalar(raw.trim());
    }
    function value() {
      const list = take("[");
      if (!list && !take("{")) return atom(false);
      const result = list ? [] : Object.create(null);
      const end = list ? "]" : "}";
      while (!take(end)) {
        if (list) result.push(value());
        else {
          const key = atom(true);
          if (!take(":")) invalid();
          put(result, key, value());
        }
        if (!take(",") && !rest.startsWith(end)) invalid();
      }
      return result;
    }
    const result = value();
    if (rest) invalid();
    return result;
  }

  function literal(marker, lines) {
    const indent = lines.find(line => line.trim())?.search(/\S/);
    if (indent === undefined) return "";
    let body = lines.map(line => {
      if (line.trim() && line.search(/\S/) < indent) invalid();
      return line.slice(indent);
    }).join("\n");
    if (marker[0] === ">") body = body.replace(/(\S)\n(?=\S)/g, "$1 ");
    if (marker[1] === "+") return body + (rows[index] ? "\n" : "");
    return body.trimEnd() + (marker[1] === "-" || (!rows[index] && !/\n$/.test(source)) ? "" : "\n");
  }
  const rows = [];
  let literalIndent = -1;
  let depth = 0;
  for (const line of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const indent = line.match(/^ */)[0].length;
    if (literalIndent >= 0 && (!line.trim() || indent > literalIndent)) {
      rows.at(-1).literal.push(line);
      continue;
    }
    if (!line.trim()) continue;
    literalIndent = -1;
    if (line[indent] === "\t") invalid();
    let raw = line.trim();
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === "#" && (!i || /\s/.test(raw[i - 1]))) {
        raw = raw.slice(0, i).trimEnd();
        break;
      }
      if ((ch === '"' || ch === "'") && (!i || /[\s:[{,]/.test(raw[i - 1]))) {
        const quoted = /^(?:"(?:\\.|[^"\\])*"|'(?:''|[^'])*')/.exec(raw.slice(i));
        if (!quoted) invalid();
        i += quoted[0].length - 1;
      } else if (ch === "[" || ch === "{") depth++;
      else if (ch === "]" || ch === "}") depth--;
    }
    if (!raw || (raw === "---" && !rows.length)) continue;
    if (rows.at(-1)?.continued) {
      rows.at(-1).raw += " " + raw;
      rows.at(-1).continued = depth > 0;
      continue;
    }
    if (/:\s+[|>][-+0-9]*$/.test(raw)) literalIndent = indent;
    const item = /^- +(?=[\w'".-]+:(?:\s|$))/.exec(raw);
    if (item) rows.push({ indent, raw: "-" });
    const offset = item?.[0].length ?? 0;
    rows.push({ indent: indent + offset, raw: raw.slice(offset), continued: depth > 0, literal: [] });
  }
  if (depth) invalid();
  let index = 0;
  function block(indent) {
    const list = /^-(?: |$)/.test(rows[index].raw);
    const result = list ? [] : Object.create(null);
    while (rows[index]?.indent === indent) {
      const raw = rows[index].raw;
      if (!list && /^-(?: |$)/.test(raw)) invalid();
      const match = (list ? /^(-)(?: |$)(.*)$/ : /^([^:]+):(?: |$)(.*)$/).exec(raw);
      if (!match) {
        if (list) break;
        invalid();
      }
      index++;
      const next = rows[index];
      const text = match[2].trim();
      const child = next && (next.indent > indent ||
        (!list && next.indent === indent && /^-(?: |$)/.test(next.raw)));
      if (/^[|>]/.test(text) && !/^[|>][+-]?$/.test(text)) invalid();
      const value = /^[|>]/.test(text) ? literal(text, rows[index - 1].literal) :
        !text && child ? block(next.indent) :
        /^[{[]/.test(text) ? flow(text) : scalar(text);
      if (list) result.push(value);
      else put(result, scalar(match[1].trim()), value);
    }
    return result;
  }
  if (!rows.length) return {};
  if (rows.length === 1 && rows[0].raw.startsWith("{")) return flow(rows[0].raw);
  const result = block(rows[0].indent);
  if (index !== rows.length || Array.isArray(result)) invalid();
  return result;
}

// Select declarations independently of prose and rules.
export function configFields(source, health) {
  const planning = health === "planning";
  if (planning && /^\s*\{/.test(source)) return parseConfig(source);
  if (!health && !/\bstore\b/.test(source)) return {};
  const rows = [];
  let keep = false;
  let found = false;
  for (const line of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (!line.trim() || /^\s*#/.test(line)) {
      if (keep && planning) rows.push(line);
      continue;
    }
    if (health && /^ *\t/.test(line)) throw new Error("Invalid indentation");
    if (!/^\s/.test(line) && !(found && /^- /.test(line))) {
      if (!found && /^---(?:\s+#.*)?$/.test(line)) continue;
      const match = /^(?:([\w-]+)|"([\w-]+)"|'([\w-]+)')\s*:(.*)$/.exec(line);
      if (!match) {
        if (health || /^["']?store\b/.test(line) || /^\{.*\bstore["']?\s*:/.test(line)) {
          throw new Error("Invalid top-level mapping");
        }
        keep = false;
        continue;
      }
      found = true;
      const key = match[1] ?? match[2] ?? match[3];
      const selected = ["presets", "lifecycle"].includes(key);
      keep = planning ? selected : key === "store" || (health && key === "references");
      if (selected && health === true) rows.push(key + ":");
    } else if (!found) throw new Error("Invalid top-level indentation");
    if (keep) rows.push(line);
  }
  return parseConfig(rows.join("\n"));
}

export function readConfig(root, health = false) {
  for (const name of ["openspec/config.yaml", "openspec/config.yml"]) {
    const file = safeTarget(root, name);
    const info = nodeInfo(file);
    if (!info) continue;
    if (!info.isFile() || info.size > 1048576) throw new Error("Unsafe OpenSpec config");
    return configFields(readText(file), health);
  }
  return {};
}

function declaration(value, pointer) {
  const entry = typeof value === "string" ? { id: value } : value;
  const optional = pointer ? "checkout" : "remote";
  validateStoreId(entry?.id);
  if (Object.keys(entry).some(key => key !== "id" && key !== optional) ||
      (Object.hasOwn(entry, optional) && (pointer ?
        !["shared", "dedicated"].includes(entry.checkout) : typeof entry.remote !== "string"))) {
    throw new Error("Invalid OpenSpec declaration");
  }
  return entry;
}

function dedicatedRoot(repo, id) {
  try {
    const file = safeTarget(repo, "openspec/.local/store-checkout.yaml");
    const info = nodeInfo(file);
    if (!info?.isFile() || info.size > 65536) throw new Error("Missing or unsafe binding");
    const data = parseConfig(readText(file));
    if ((data.version !== undefined && data.version !== 1) || data.store !== id ||
        typeof data.path !== "string" || !path.isAbsolute(data.path) ||
        typeof data.project !== "string" || !path.isAbsolute(data.project) ||
        !sameNativePath(canonicalCheckoutPath(data.project), realpathSync.native(repo))) {
      throw new Error("Binding store, path or project mismatch");
    }
    return data.path;
  } catch {
    throw new Error("Invalid dedicated store-checkout.yaml for this project. Check worktree-lifecycle.mjs and --store " + id);
  }
}

function registry(runner) {
  let stores;
  return function registered(id) {
    if (!stores) {
      stores = [];
      try {
        const result = runner();
        if (!result.error && result.status === 0) {
          const rows = JSON.parse(result.stdout).stores;
          if (Array.isArray(rows)) stores = rows;
        }
      } catch { /* No verified registry snapshot. */ }
    }
    const matches = stores.filter(entry => entry?.id === id);
    if (matches.length !== 1 || matches[0].available === false) {
      throw new Error("Cannot resolve unique OpenSpec store " + id + " via openspec store list --json");
    }
    return matches[0].root;
  };
}

function hasPlanningShape(repo) {
  const dirs = ["specs", "changes"].map(name => safeTarget(repo, "openspec/" + name));
  return dirs.some(dir => {
    return nodeInfo(dir)?.isDirectory() && !nodeInfo(safeTarget(dir, ".openspec-store/store.yaml"));
  });
}

export function resolveStore(vault, profile, binding, runner = listStores) {
  const settings = storeSettings(profile, binding);
  const repo = binding?.repository_root;
  const info = repo && path.isAbsolute(repo) ? nodeInfo(repo) : null;
  if (info?.isSymbolicLink()) {
    throw Object.assign(new Error("Symbolic link or junction in checkout path"), { code: "WIKI_SYMLINK" });
  }
  if (info?.isDirectory()) {
    // A local repository may live below a system alias such as macOS /var.
    if (repo.split(path.sep === "\\" ? /[/\\]/ : "/").some(part => part === "." || part === "..")) {
      throw Object.assign(new Error("Expected an absolute path without traversal"), { code: "WIKI_INVALID_PATH" });
    }
    safeTarget(repo, "openspec/config.yaml");
    safeTarget(repo, "openspec/config.yml");
    if (!hasPlanningShape(repo)) {
      let pointer;
      try {
        const config = readConfig(repo);
        if (Object.hasOwn(config, "store")) pointer = declaration(config.store, true);
      } catch {
        const message = "root_pointer_invalid (malformedPointer): Invalid OpenSpec store pointer";
        throw Object.assign(new Error(message), { code: "root_pointer_invalid" });
      }
      if (pointer) {
        if ((settings.openspecStoreId && settings.openspecStoreId !== pointer.id) || profile.openspec_mode === "in-repo") {
          throw new Error("Conflicting OpenSpec store declaration");
        }
        settings.externalStore = true;
        settings.openspecStoreId = pointer.id;
        settings.checkout = pointer.checkout ?? "shared";
        if (settings.checkout === "dedicated") {
          const root = dedicatedRoot(repo, pointer.id);
          if (settings.openspecStoreRoot !== undefined && !sameNativePath(root, settings.openspecStoreRoot)) {
            throw new Error("Conflicting OpenSpec store declaration for dedicated checkout");
          }
          settings.openspecStoreRoot = root;
        }
      }
    }
    safeTarget(repo, "openspec/.local/store-checkout.yaml");
  }
  if (settings.externalStore) {
    if (info?.isDirectory()) assertUnlinkedPath(repo);
    const id = settings.openspecStoreId;
    if (!id && settings.openspecStoreRoot === undefined) throw new Error("External store requires openspec_store or openspec_store_root");
    const selected = settings.openspecStoreRoot === undefined ? registry(runner)(id) : settings.openspecStoreRoot;
    const verified = verifyStore(selected, id, binding, vault);
    settings.openspecStoreRoot = verified.root;
    settings.openspecStoreId = verified.id;
  }
  return settings;
}

export function inspectRelationshipHealth(vault, binding, settings, runner = listStores) {
  const repo = binding.repository_root;
  const issues = [];
  const report = (code, message) => issues.push({ code, message: code + " " + message });
  let config = {};
  try {
    config = readConfig(repo, true);
    if (Object.hasOwn(config, "store")) {
      declaration(config.store, true);
      if (hasPlanningShape(repo)) {
        report("root_pointer_ignored", "bothShapesPointer: local planning takes precedence");
      } else {
        const inert = ["references", "presets", "lifecycle"].filter(key => Object.hasOwn(config, key));
        if (inert.length) report("pointer_declarations_inert", "inertPointerDeclarations: " + inert.join(", "));
      }
    }
  } catch {
    report("root_pointer_invalid", "malformedPointer: unparseable OpenSpec config or invalid store");
  }
  if (settings.externalStore) {
    try { config = readConfig(settings.openspecStoreRoot, true); }
    catch {
      report("root_pointer_invalid", "malformedPointer: unparseable governing store config");
      return issues;
    }
  }
  const registered = registry(runner);
  if (Object.hasOwn(config, "references")) {
    if (!Array.isArray(config.references)) report("reference_invalid", "Invalid OpenSpec references list");
    else for (const reference of config.references) {
      let id;
      try { id = declaration(reference, false).id; }
      catch {
        report("reference_invalid", "Invalid OpenSpec reference declaration");
        continue;
      }
      if (id === settings.openspecStoreId) continue;
      try { verifyStore(registered(id), id, binding, vault); }
      catch { report("reference_unavailable", "Unavailable OpenSpec reference: " + id); }
    }
  }
  return issues;
}

function verifyStore(root, id, binding, vault) {
  checkStorePath(root, binding?.repository_root, vault);
  let canonical;
  try { canonical = canonicalCheckoutPath(root); }
  catch (error) { throw new Error(`Unsafe or missing OpenSpec store root (${error.message})`); }
  if (!canonical) throw new Error("Invalid OpenSpec store root directory");
  let repositoryRoot = binding?.repository_root;
  if (repositoryRoot) {
    try { repositoryRoot = realpathSync.native(repositoryRoot); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      repositoryRoot = path.resolve(repositoryRoot);
    }
  }
  checkStorePath(canonical, repositoryRoot, realpathSync.native(vault));
  const file = safeTarget(canonical, ".openspec-store/store.yaml");
  const info = nodeInfo(file);
  if (!info?.isFile() || info.size > 65536) throw new Error("Invalid OpenSpec store metadata");
  let actual;
  try {
    const ids = readText(file).replace(/^\uFEFF/, "").split(/\r?\n/)
      .filter(line => /^(?:id|"id"|'id')\s*:/.test(line));
    if (ids.length !== 1) throw new Error("Expected one store ID");
    actual = parseConfig(ids[0]).id;
    validateStoreId(actual);
  } catch { throw new Error("OpenSpec store metadata ID mismatch"); }
  if (id && actual !== id) throw new Error("OpenSpec store metadata ID mismatch");
  return { root: canonical, id: actual };
}

export function mergeStoreOptions(binding, { openspecStore, openspecStoreRoot }) {
  for (const [key, value] of [["openspec_store", openspecStore], ["openspec_store_root", openspecStoreRoot]]) {
    if (value === undefined) continue;
    if (binding[key] !== undefined && binding[key] !== value) throw new Error(`Conflicting ${key} binding`);
    binding[key] = value;
  }
}

export function readBindings(contents, vault) {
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
      const match = /^(  - |    )([a-z_][a-z_0-9]*):\s*(.+)$/.exec(line);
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
  const optional = new Set(["openspec_store", "openspec_store_root", "repository_host", "trusted_lifecycle_sha256", "lifecycle_policy"]);
  if (!Array.isArray(projects) || projects.some(entry => !entry ||
      Object.keys(entry).filter(key => !optional.has(key)).sort().join(",") !== "project_key,project_path,repository,repository_root")) {
    throw new Error("Invalid private bindings");
  }
  const seen = new Set();
  for (const entry of projects) {
    validateProject(entry.project_key, entry.repository, entry.repository_root);
    if ("openspec_store" in entry) validateStoreId(entry.openspec_store);
    if ("openspec_store_root" in entry) {
      checkStorePath(entry.openspec_store_root, entry.repository_root, vault);
      try { assertUnlinkedPath(entry.openspec_store_root); }
      catch (error) {
        // Resolution checks existence for the selected project, including registry roots.
        if (error.code !== "ENOENT") throw error;
      }
    }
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

export function boundRepository(root, repository, host) {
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

export function verifiedProjectBinding(root, { project, repository, repositoryRoot, repositoryHost }) {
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

const scriptsV16 = ["lib.mjs", "wiki.mjs", "wiki-check.mjs", "wiki-overlap.mjs", "wiki-wave.mjs", "wiki-wave-recap.mjs", "scaffold.mjs"];
export const claimsPath = "scripts/wiki-claims.mjs";
const hygieneScripts = ["record-io.mjs", "wiki-help.mjs", "wiki-runtime.mjs", "wiki-transition.mjs"];
const extractedScripts = ["scaffold-paths.mjs", "wiki-briefs.mjs", "wiki-publication-evidence.mjs"];
const envProbeScript = "wiki-env-probe.mjs";
const portfolioScript = "wiki-portfolio.mjs";
const heartbeatScript = "wiki-heartbeat.mjs";
export const issueIntakeScript = "wiki-issue-intake.mjs";
export const scriptNames = [...scriptsV16, "bootstrap.mjs", "wiki-claims.mjs", ...hygieneScripts, ...extractedScripts, envProbeScript, portfolioScript, heartbeatScript, issueIntakeScript];
export const bootstrapPath = "scripts/bootstrap.mjs";
export const runtimeV16 = [...scriptsV16.map((name) => `scripts/${name}`), "assets/pre-commit", ".githooks/pre-commit"];
export const runtimePreClaims = [...runtimeV16, bootstrapPath];
export const runtimePreHygiene = [...runtimePreClaims, claimsPath];
export const runtimePreExtraction = [...runtimePreHygiene, ...hygieneScripts.map((name) => `scripts/${name}`)];
export const runtimePreEnvProbe = [...runtimePreExtraction, ...extractedScripts.map((name) => `scripts/${name}`)];
export const runtimePrePortfolio = [...runtimePreEnvProbe, `scripts/${envProbeScript}`];
export const runtimePreHeartbeat = [...runtimePrePortfolio, `scripts/${portfolioScript}`];
export const runtimePreIssueIntake = [...runtimePreHeartbeat, `scripts/${heartbeatScript}`];
export const runtimeNames = [...runtimePreIssueIntake, `scripts/${issueIntakeScript}`];
export const runtimePreRecap = runtimeV16.filter((name) => name !== "scripts/wiki-wave-recap.mjs");
export const runtimePreWave = runtimePreRecap.filter((name) => name !== "scripts/wiki-wave.mjs");
export const ownershipPath = "scripts/runtime-manifest.json";

const portablePath = (name) => typeof name === "string" &&
  Buffer.from(name).toString("utf8") === name &&
  name.split("/").every((part) => part && part !== "." && part !== ".." && !/[\\:\x00-\x1f\x7f]/.test(part));

export function canonicalBaseline(entries) {
  const seen = new Set();
  for (const { path: name, sha256 } of entries) {
    if (!portablePath(name) || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256) || seen.has(name)) {
      throw new Error("Invalid or duplicate baseline entry");
    }
    seen.add(name);
  }
  // UTF-8 byte order preserves Unicode code point order for well-formed strings.
  const manifest = entries.map(({ path, sha256 }) => ({ path, sha256 }))
    .sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  const baseline_revision = createHash("sha256").update(manifest.map(({ path, sha256 }) => `${path}\0${sha256}\n`).join("")).digest("hex");
  return { manifest, baseline_revision };
}

const hexHash = /^[a-f0-9]{64}$/;

function historicalStarterPath(name) {
  return name !== ownershipPath && !/(?:^|\/)local\.md$/.test(name) &&
    (!name.startsWith("_meta/") || name === "_meta/voice.md") &&
    (!name.startsWith("projects/") || name.startsWith("projects/wiki/")) &&
    name.split("/").every((part) => !part.startsWith(".") || [".gitignore", ".githooks", ".gitkeep"].includes(part));
}

export function parseBaselineGeneration(bytes, index, previousHash) {
  const record = JSON.parse(bytes.toString("utf8"));
  const { manifest, baseline_revision } = canonicalBaseline(record.manifest);
  const validDate = (value) => typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && new Date(value).toISOString() === value;
  const event = index === 1 ? ["init", "established"] : ["upgrade"];
  if (record.schemaVersion !== 1 || typeof record.skill_version !== "string" ||
      !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(record.skill_version) ||
      !event.includes(record.event) || !validDate(record.recorded_at) ||
      record.previous_sha256 !== previousHash ||
      baseline_revision !== record.baseline_revision ||
      manifest.length === 0 || manifest.some(({ path }) => !historicalStarterPath(path)) ||
      !Array.isArray(record.customizations) || record.customizations.some((entry, i, entries) =>
        !manifest.some(({ path }) => path === entry.path) ||
        (record.skill_version === "1.6.0" ? runtimeV16 :
          manifest.some(({ path }) => path === `scripts/${issueIntakeScript}`) ? runtimeNames :
            manifest.some(({ path }) => path === "scripts/scaffold-paths.mjs") ? runtimePreIssueIntake :
            manifest.some(({ path }) => path === "scripts/wiki-runtime.mjs") ? runtimePreExtraction :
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
  return canonical;
}

export function parseRuntimeOwnership(manifestBytes, recorded) {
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
  const inventories = [runtimePreWave, runtimePreRecap, runtimeV16, runtimePreClaims, runtimePreHygiene, runtimePreExtraction,
    runtimePreEnvProbe, runtimePrePortfolio, runtimePreHeartbeat, runtimePreIssueIntake, runtimeNames];
  // A reconciled vault can retain its baseline-verified bootstrap while restoring
  // a pre-wave or pre-recap runtime. Historical manifests never claim it.
  if (recorded?.manifest.some(({ path, sha256 }) => path === bootstrapPath && sha256 === previous[bootstrapPath])) {
    inventories.push([...runtimePreWave, bootstrapPath], [...runtimePreRecap, bootstrapPath]);
  }
  if (!inventories.some(owns)) {
    throw new Error("Ambiguous runtime ownership");
  }
  return { previous, owned };
}
