import { checkoutInventory, recordsScalar, validRecordsRoot } from "./wiki-runtime.mjs";
import { homedir } from "node:os";
import { lstatSync, realpathSync, opendirSync, mkdtempSync, renameSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { assertUnlinkedPath, nativePathKey, parseFrontmatter, projectRepository, safeVaultPath, sha256Hex, slugPattern, standaloneRoots, vaultRoot } from "./lib.mjs";
import { nodeInfo, privateSafe, readBindingDocument, safeTarget, sameNode, verifyRoot } from "./scaffold-paths.mjs";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

export const credentialPrefix = /^(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA|eyJ)/i;

export const rootKey = /^(repository_root|openspec_store_root|records_root)(?:_(win32|linux|darwin))?$/;
export function parseProjects(lines) {
  let projects;
  if (/^projects: \[/.test(lines[0]) && lines.length === 1) {
    const value = lines[0].slice(10);
    projects = JSON.parse(value);
    if (JSON.stringify(projects) !== value) throw new Error("Private bindings must use canonical JSON");
  } else {
    if (lines.shift() !== "projects:") throw new Error("Private bindings have an unsupported or ambiguous format");
    projects = [];
    for (const line of lines) {
      const match = /^(  - |    )([a-z_][a-z_0-9]*):\s*(.*)$/.exec(line);
      if (!match) throw new Error("Invalid private bindings YAML");
      if (match[1] === "  - ") projects.push({});
      const entry = projects.at(-1);
      if (!entry || Object.hasOwn(entry, match[2])) throw new Error("Duplicate or misplaced private binding key");
      let value = match[3].trim();
      if (rootKey.exec(match[2])?.[1] === "records_root") {
        // Keep unavailable telemetry from invalidating other binding consumers.
        entry[match[2]] = recordsScalar(value);
        continue;
      }
      if (!value) throw new Error("Invalid private binding scalar");
      if (/^(?:null|~)$/i.test(value)) value = null;
      else if (rootKey.test(match[2]) && /^(?:true|false|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|0x[\da-f]+|0o[0-7]+|[-+]?\.inf|\.nan)$/i.test(value)) {
        throw new Error("Invalid private binding scalar");
      } else if (value.startsWith('"')) value = JSON.parse(value);
      else if (value.startsWith("'")) {
        if (!value.endsWith("'")) throw new Error("Invalid private binding scalar");
        value = value.slice(1, -1).replace(/''/g, "'");
      } else if (/[#{}\[\]&*!|>'"%@\x60]/.test(value)) throw new Error("Invalid private binding scalar");
      if (typeof value !== "string") throw new Error("Invalid private binding scalar");
      if (match[2] === "__proto__") throw new Error("Invalid private binding key");
      entry[match[2]] = value;
    }
  }
  const optional = new Set(["openspec_store", "repository_host", "trusted_lifecycle_sha256", "lifecycle_policy", "hermes_profile"]);
  if (!Array.isArray(projects) || projects.some(entry => !entry || (!recordsOnly(entry) &&
      Object.keys(entry).filter(key => !optional.has(key) && !rootKey.test(key)).sort().join(",") !== "project_key,project_path,repository"))) {
    throw new Error("Invalid private bindings");
  }
  return projects;
}

export function recordsOnly(row) {
  return row.project_key === "wiki" && [undefined, "projects/wiki"].includes(row.project_path) &&
    Object.keys(row).some(key => rootKey.exec(key)?.[1] === "records_root") &&
    Object.keys(row).every(key => ["project_key", "project_path"].includes(key) || rootKey.exec(key)?.[1] === "records_root");
}

// Mirrored in both portable packages. Compare identity before checking link custody.
function recordsIdentity(value, paths) {
  const resolved = paths.resolve(value);
  return paths === path && lstatSync(resolved, { throwIfNoEntry: false })
    ? nativePathKey(realpathSync.native(resolved), paths) : nativePathKey(resolved, paths);
}

function checkWikiBinding(row, repository, vault, paths, platform) {
  function check(ok) {
    if (!ok) throw new Error("Invalid wiki self-binding");
  }
  const fields = ["project_key", "project_path", "repository", "repository_host", "hermes_profile",
    "openspec_store", "trusted_lifecycle_sha256", "lifecycle_policy"];
  const active = name => row[Object.hasOwn(row, name + "_" + platform) ? name + "_" + platform : name];
  check(row.project_path === "projects/wiki" && typeof repository === "string" &&
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) && row.repository === repository);
  for (const [key, value] of Object.entries(row)) {
    if (fields.includes(key)) continue;
    check(/^(repository_root|openspec_store_root|records_root)(?:_linux|_darwin|_win32)?$/.test(key));
    if (!key.startsWith("records_root")) check(typeof value === "string" && value.trim());
  }
  if ("repository_host" in row) {
    const host = row.repository_host;
    check(typeof host === "string" && host.length <= 253 &&
      host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)));
  }
  if ("hermes_profile" in row) check(typeof row.hermes_profile === "string" &&
    /^[a-z0-9][a-z0-9_-]{0,63}$/.test(row.hermes_profile) && row.hermes_profile !== "default");
  if ("openspec_store" in row) check(typeof row.openspec_store === "string" &&
    row.openspec_store.length <= 128 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.openspec_store));
  const repo = active("repository_root");
  const store = active("openspec_store_root");
  const roots = [vault];
  for (const root of store === undefined ? [repo] : [repo, store]) {
    check(validRecordsRoot(root, paths) && paths.resolve(root) === root);
    for (const parent of roots) {
      for (const relative of [paths.relative(parent, root), paths.relative(root, parent)]) {
        check(paths.isAbsolute(relative) || relative.split(paths.sep)[0] === "..");
      }
    }
    if (platform === process.platform) {
      let current = paths.parse(root).root;
      for (const part of root.slice(current.length).split(paths.sep)) {
        current = paths.join(current, part);
        const info = lstatSync(current, { throwIfNoEntry: false });
        if (!info && root === store) break;
        check(info?.isDirectory());
      }
      if (root === repo) check(nativePathKey(realpathSync.native(root)) === nativePathKey(root));
    }
    roots.push(root);
  }
}

function nativeContext() {
  return { paths: path, platform: process.platform, windows: process.platform === "win32",
    home: homedir(), absolute: validRecordsRoot, get: key => process.env[key] };
}

function stateRoot(key, context) {
  return standaloneRoots(key, { ...context,
    get: name => name.startsWith("OPENSPEC_") ? undefined : context.get(name) }).recordsRoot;
}

// The caller owns vault verification and access. Fleet never consults global overrides.
export function selfRecords(vault, profile, declarations, settings, context = nativeContext(), explicit = []) {
  const { paths, platform } = context;
  requireValid(profile.type === "project" && (profile.project_key === undefined || profile.project_key === "wiki"));
  const repository = projectRepository(profile, "wiki");
  const rows = declarations.filter(row => row.project_key === "wiki");
  requireValid(rows.length <= 1);
  const row = rows[0] ?? {};
  if (rows.length && !recordsOnly(row)) {
    checkWikiBinding(row, repository, vault, paths, platform);
  }
  const legacy = stateRoot("wiki", context);
  const valid = value => validRecordsRoot(value, paths);
  const selected = explicit.filter(value => value !== undefined);
  for (const [source, key] of [[row, "records_root"], [settings, "wiki_records_root"]]) {
    if (!Object.keys(source).some(name => name === key || name.startsWith(key + "_"))) continue;
    const native = key + "_" + platform;
    const local = Object.hasOwn(source, native);
    const root = source[local ? native : key];
    requireValid(valid(root));
    selected.push(root);
    break;
  }
  if (selected.length) {
    requireValid(selected.every(value => valid(value) && paths.normalize(value) === value));
    const roots = selected.map(value => recordsIdentity(value, paths));
    if (roots.some(value => value !== roots[0])) throw new Error("records-root-ambiguous");
    if (platform === process.platform) for (const value of selected) {
      try {
        assertUnlinkedPath(value, paths, file => lstatSync(file, { throwIfNoEntry: false }) ?? { isSymbolicLink: () => false });
      } catch (error) {
        // Fleet needs the collision identity even when this vault cannot read the store.
        if (error.code === "WIKI_SYMLINK") Object.defineProperty(error, "canonicalRoot", { value: roots[0] });
        throw error;
      }
    }
    return { root: roots[0], legacy, provenance: "explicit" };
  }
  const id = settings.vault_id;
  if (Object.hasOwn(settings, "vault_id")) requireValid(typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id));
  const seed = id === undefined ? nativePathKey(vault, paths) : "wiki-vault-id\0" + id;
  const root = stateRoot("wiki-" + sha256Hex(seed).slice(0, 12), context);
  requireValid(valid(root));
  return { root, legacy, provenance: "default" };
}

export function wikiRecords(root, ...explicit) {
  const vault = realpathSync.native(root);
  const bytes = readBytes(safeVaultPath(vault, "projects/wiki/PROJECT.md"), 1024 * 1024);
  const profile = parseFrontmatter(new TextDecoder("utf8", { fatal: true }).decode(bytes)).data;
  const file = safeVaultPath(vault, note);
  let document = { settings: {}, declarations: [] };
  if (nodeInfo(file)) {
    if (nodeInfo(path.join(vault, ".git"))) privateSafe(vault);
    const contents = new TextDecoder("utf8", { fatal: true }).decode(readBytes(file, 1024 * 1024));
    const invalid = [];
    document = readBindingDocument(contents, vault, process.platform, invalid);
    requireValid(!invalid.includes("wiki"));
    requireValid(privateSettings(file, contents, document.settings));
  }
  return selfRecords(vault, profile, document.declarations, document.settings, nativeContext(),
    [...explicit, process.env.RECORDS_ROOT, process.env.OPENSPEC_DELIVERY_RECORDS_ROOT]);
}

export function legacyState(binding) {
  if (!binding.legacy || !path.relative(binding.root, binding.legacy)) return false;
  if (!lstatSync(binding.legacy, { throwIfNoEntry: false })) return false;
  assertUnlinkedPath(binding.legacy);
  const dir = opendirSync(binding.legacy);
  try { return Boolean(dir.readSync()); }
  finally { dir.closeSync(); }
}

// Observe only after all canonical vaults have participated in discovery.
export function fleetObservations() {
  const groups = new Map();
  const legacy = new Map();
  const key = value => {
    const file = path.resolve(value);
    const canonical = lstatSync(file, { throwIfNoEntry: false }) ? realpathSync.native(file) : file;
    return process.platform === "win32" ? canonical.toLowerCase() : canonical;
  };
  return {
    add(binding, alias, observe, collect) {
      const identity = binding.canonicalRoot ?? binding.root;
      if (!validRecordsRoot(identity)) return collect();
      observe("records_root", () => {
        const id = key(identity);
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push({ alias, observe, collect, reason: binding.reason });
        if (binding.legacy) legacy.set(path.resolve(binding.legacy), { binding, observe });
      });
    },
    finish(diagnostics) {
      for (const group of groups.values()) {
        for (const entry of group) {
          if (group.length === 1 && !entry.reason) {
            entry.collect();
            continue;
          }
          entry.observe("records_root", () => {
            throw new Error(entry.reason ?? "records-root-shared");
          });
          if (!entry.reason) diagnostics.at(-1).peers = group.filter(peer => peer !== entry).map(peer => peer.alias);
        }
      }
      for (const [id, { binding, observe }] of legacy) {
        if (observe("legacy", () => !groups.has(key(id)) && legacyState(binding))) {
          diagnostics.push({ project: "wiki", field: "records_root", severity: "advisory",
            reason: "legacy-wiki-records-unattributed" });
        }
      }
    },
  };
}

const note = "_meta/local.md";
const agents = ["agy", "codex", "claude", "claude-code", "grok", "grok-build", "hermes"];
const sharedEfforts = ["low", "medium", "high", "xhigh"];
const clientEfforts = new Map([
  ["claude", [...sharedEfforts, "max"]],
  ["agy", [...sharedEfforts, "max"]],
  ["codex", ["minimal", ...sharedEfforts]],
]);
const efforts = new Set([...clientEfforts.values()].flat());
const preset = ["agent", "model", "effort"];
const fields = new Map([
  ["roles.supervisor", [...preset, "profile", "zero_touch"]],
  ["roles.driver", preset],
  ["roles.planning", preset],
  ["roles.mechanical", preset],
  ["roles.reviewer.second_opinion", ["client", "model", "effort"]],
]);

function requireValid(condition) {
  if (!condition) throw new Error("Invalid private configuration (fail-closed)");
}

function token(key, value) {
  requireValid(typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(value) &&
    !credentialPrefix.test(value) && !value.includes("..") && !/^(?:true|false|null|[0-9]+(?:\.[0-9]+)?(?:e[+-]?[0-9]+)?)$/i.test(value));
  if (key === "agent") requireValid(agents.includes(value));
  if (key === "effort") requireValid(efforts.has(value));
  if (key === "profile") requireValid(value !== "default");
  return value;
}

function leaf(field, raw) {
  const key = field.split(".").at(-1);
  requireValid(fields.get(field.slice(0, -key.length - 1))?.includes(key));
  if (key === "zero_touch") {
    requireValid(raw === "true" || raw === "false");
    return raw === "true";
  }
  return token(key, raw);
}

function identifier(raw) {
  requireValid(slugPattern.test(token("wiki", raw)));
  return raw;
}

// Keep offsets into the original string so unrelated bytes survive every edit.
export function localSections(contents) {
  const header = /^---(\r?\n)([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents);
  requireValid(header);
  const [, newline, body] = header;
  const lines = body.split(/\r?\n/);
  const spans = new Map();
  const settings = {};
  let offset = 3 + newline.length;
  let index = 0;
  let projects;

  function consume() {
    const line = lines[index++];
    const end = offset + line.length;
    offset = end + (contents[end] === "\r" ? 2 : 1);
    return end;
  }

  function mapping(parent, depth) {
    const result = {};
    const indent = "  ".repeat(depth);
    while (index < lines.length && lines[index].startsWith(indent)) {
      const match = /^([a-z_]+):(?: (.+))?$/.exec(lines[index].slice(indent.length));
      requireValid(match && !Object.hasOwn(result, match[1]));
      const [, key, raw] = match;
      const name = parent + "." + key;
      const start = offset;
      const end = consume();
      if (raw === undefined) {
        requireValid(fields.has(name) || name === "roles.reviewer");
        result[key] = mapping(name, depth + 1);
      } else {
        result[key] = leaf(name, raw);
      }
      spans.set(name, { start, end });
    }
    requireValid(Object.keys(result).length);
    return result;
  }

  while (index < lines.length) {
    const first = index;
    const start = offset;
    const line = lines[index];
    const key = line.split(":")[0];
    requireValid(!spans.has(key));
    consume();
    if (/^(?:vault_id|wiki_records_root(?:_(?:linux|darwin|win32))?)$/.test(key)) {
      requireValid(line.startsWith(key + ":"));
      settings[key] = recordsScalar(line.slice(key.length + 1).trim());
    } else if (key === "projects") {
      while (index < lines.length && lines[index].startsWith(" ")) consume();
      projects = lines.slice(first, index);
    } else if (line === "roles:") {
      settings.roles = mapping("roles", 1);
    } else if (line === "downstream_wikis:") {
      const ids = new Set();
      while (index < lines.length && lines[index].startsWith("  - ")) {
        const id = identifier(lines[index].slice(4));
        requireValid(!ids.has(id));
        ids.add(id);
        consume();
      }
      requireValid(ids.size);
      settings.downstream_wikis = [...ids];
    } else if (line.startsWith("hub_wiki: ")) {
      settings.hub_wiki = identifier(line.slice(10));
    } else {
      requireValid(false);
    }
    const end = offset - (contents[offset - 2] === "\r" ? 2 : 1);
    spans.set(key, { start, end });
  }
  requireValid(projects);
  return { settings, projects, newline, spans };
}

export function replaceProjects(contents, declarations) {
  const { start, end } = localSections(contents).spans.get("projects");
  return contents.slice(0, start) + "projects: " + JSON.stringify(declarations) + contents.slice(end);
}

function setLeaf(contents, field, raw) {
  const value = leaf(field, raw);
  const { spans, newline } = localSections(contents);
  const parts = field.split(".");
  let depth = parts.length;
  while (depth && !spans.has(parts.slice(0, depth).join("."))) depth--;
  const existing = depth === parts.length;
  const span = spans.get(parts.slice(0, depth).join("."));
  const start = existing ? span.start : span?.end ?? 3 + newline.length;
  const lines = parts.map((part, i) => "  ".repeat(i) + part + ":");
  const block = lines.slice(existing ? depth - 1 : depth).join(newline) + " " + value;
  const replacement = existing ? block : depth ? newline + block : block + newline;
  return contents.slice(0, start) + replacement + contents.slice(existing ? span.end : start);
}

export const permissionRemedy = "Private settings require chmod 600 or a private Windows ACL.";

export function privateSettings(file, contents, settings, read = readBytes) {
  if (!Object.keys(settings).length) return true;
  try {
    return read(file, 1024 * 1024, { ownerOnly: true }).equals(Buffer.from(contents));
  } catch {
    return false;
  }
}

function snapshot(root, { allowLegacy = false } = {}) {
  verifyRoot(root);
  privateSafe(root);
  const file = safeTarget(root, note);
  const identity = nodeInfo(file);
  const bytes = readBytes(file, 1024 * 1024, { ownerOnly: !allowLegacy });
  const contents = bytes.toString("utf8");
  requireValid(bytes.equals(Buffer.from(contents)));
  const document = readBindingDocument(contents, root);
  if (allowLegacy) requireValid(privateSettings(file, contents, document.settings));
  return { file, identity, contents, document };
}

function publishSettings(root, original, bytes, lock) {
  const parent = path.dirname(original.file);
  const parentIdentity = nodeInfo(parent);
  if (process.platform === "win32") verifyPrivateDirectory(parent);
  const directory = mkdtempSync(path.join(parent, ".local-tmp-config-"));
  const identity = nodeInfo(directory);
  const relative = "_meta/" + path.basename(directory);
  const staged = path.join(directory, "local.md");
  let stagedIdentity;
  function verifyStage() {
    requireValid(sameNode(parentIdentity, nodeInfo(parent)));
    requireValid(sameNode(identity, verifyPrivateDirectory(directory)));
    // Ignoring the entire directory covers publishBytes' random pending file too.
    privateSafe(root, relative);
  }
  function recheck() {
    lock.assertHeld();
    verifyStage();
    const current = snapshot(root);
    requireValid(sameNode(original.identity, current.identity) && original.contents === current.contents &&
      original.identity.ctimeNs === current.identity.ctimeNs);
  }
  try {
    verifyStage();
    publishBytes(staged, bytes, { beforePublish: recheck });
    stagedIdentity = nodeInfo(staged);
    requireValid(readBytes(staged, bytes.length, { ownerOnly: true }).equals(bytes));
    recheck();
    const current = nodeInfo(staged);
    requireValid(sameNode(stagedIdentity, current) && stagedIdentity.ctimeNs === current.ctimeNs);
    renameSync(staged, original.file);
  } finally {
    if (sameNode(parentIdentity, nodeInfo(parent)) && sameNode(identity, nodeInfo(directory))) {
      if (sameNode(stagedIdentity, nodeInfo(staged))) unlinkSync(staged);
      rmdirSync(directory);
    }
  }
}

export function runLocalConfig(args, acquireLock, help) {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
      root: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" },
    } });
    if (values.help) return console.log(help);
    const root = verifyRoot(path.resolve(values.root ?? vaultRoot()));
    const [action, field, raw] = positionals;
    if (action === "show" && positionals.length === 1) {
      return console.log(JSON.stringify(snapshot(root).document.settings, null, 2));
    }
    requireValid(action === "set" && positionals.length === 3);
    const lock = acquireLock(root);
    try {
      const original = snapshot(root);
      const next = setLeaf(original.contents, field, raw);
      readBindingDocument(next, root);
      requireValid(Buffer.byteLength(next) <= 1024 * 1024);
      publishSettings(root, original, Buffer.from(next), lock);
      console.log(JSON.stringify({ updated: field }));
    } finally {
      lock.close(true);
    }
  } catch {
    console.error("Cannot access or update private configuration. Check vault, permissions, schema and arguments.");
    process.exitCode = 1;
  }
}

export function rotationClient(agent) {
  return agent === "claude-code" ? "claude" : agent === "grok-build" ? "grok" : agent;
}

function compatibleEffort(agent, effort) {
  return effort === undefined || clientEfforts.get(rotationClient(agent))?.includes(effort) === true;
}

export function incompatibleEffort(roles = {}) {
  for (const [name, role] of Object.entries(roles)) {
    const client = name === "reviewer" ? role.second_opinion.client :
      role.agent ?? (name === "supervisor" ? "agy" : undefined);
    const effort = name === "reviewer" ? role.second_opinion.effort : role.effort;
    if (client && !compatibleEffort(client, effort)) return true;
  }
  return false;
}

export function rotationSettings(options, standalone = false) {
  let document;
  try {
    let root = options.wikiRoot ?? vaultRoot();
    const gitEntry = nodeInfo(safeTarget(root, ".git"));
    if (gitEntry?.isFile() && !nodeInfo(safeTarget(root, note))) {
      const inventory = checkoutInventory(root);
      root = inventory.worktrees.find(entry => entry.isPrimary)?.path ?? root;
    }
    const file = safeTarget(root, note);
    if (nodeInfo(file)) {
      if (!gitEntry && standalone) {
        // Offline inventories have no Git custody. Never take preferences from them.
        const contents = readBytes(file, 1024 * 1024).toString("utf8");
        requireValid(!Object.keys(readBindingDocument(contents, root).settings).length);
      } else {
        document = snapshot(root, { allowLegacy: true }).document;
      }
    }
  } catch {
    throw new Error("Unsafe or invalid private rotation configuration (fail-closed)");
  }
  const stored = document?.settings.roles?.supervisor ?? {};
  const effective = stored.agent ?? "agy";
  const agent = options.agent === undefined ? effective : token("agent", options.agent);
  const inherit = rotationClient(agent) === rotationClient(effective);
  const resolve = key => options[key] === undefined ? (inherit ? stored[key] : undefined) : token(key, options[key]);
  const model = resolve("model");
  const effort = resolve("effort");
  const profile = resolve("profile");
  const zeroTouch = options.zeroTouch === undefined ? stored.zero_touch ?? true : options.zeroTouch;
  requireValid(typeof zeroTouch === "boolean");
  if (!compatibleEffort(agent, effort)) throw new Error("Unsupported effort for rotation client (fail-closed)");
  if (["hermes", "grok"].includes(rotationClient(agent))) requireValid(!model);
  if (agent === "hermes" && !profile) throw new Error("Hermes rotation requires a valid --profile (fail-closed).");
  return { agent, zeroTouch, model, effort, profile, bindings: document?.bindings ?? [] };
}
