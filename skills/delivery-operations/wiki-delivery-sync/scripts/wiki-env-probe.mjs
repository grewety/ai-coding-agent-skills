import { inspectPlanning } from "./wiki-briefs.mjs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertUnlinkedPath, discoverWorktrees, git, parseFrontmatter, sameNativePath } from "./lib.mjs";
import { assertContainedPath, readBytes } from "./record-io.mjs";
import { inspectVaultBaseline } from "./scaffold.mjs";
import { boundRepositoryState, privateSafe, readBindings, mergeStoreOptions, inspectRelationshipHealth, resolveStore, verifyRoot } from "./scaffold-paths.mjs";
import { checkVault } from "./wiki-check.mjs";
import { noteOwnership, setupHints } from "./wiki-runtime.mjs";
import { workspaceOverview } from "./wiki-help.mjs";

export { noteOwnership, setupHints };

const localNote = "_meta/local.md";
const hostNote = "host.json";
const herdrAgents = ["codex", "claude", "grok", "hermes", "opencode", "omp", "mastracode", "pi", "kilo"];
const tools = ["codex", "claude", "agy", "grok", "hermes", "gemini", "opencode",
  "omp", "mastracode", "pi", "kilo",
  "openspec", "gh", "git", "node", "python"];
const multiplexers = ["hc", "herdr", "orca", "tmux", "zellij", "wezterm"];
const manifests = ["package.json", "pnpm-lock.yaml", "package-lock.json", "pyproject.toml", "Cargo.toml", "go.mod"];
const reviewerClients = ["claude", "codex", "grok", "pi", "hermes", "opencode", "kilo", "agy"];
const timeout = 3000;
const limit = 1024 * 1024;
const controls = /[\x00-\x1f\x7f]/;
const token = /^(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA|eyJ)/i;
const attempt = (observe, fallback = null) => {
  try { return observe(); } catch { return fallback; }
};

function probeContext(options) {
  const { platform = process.platform, arch = process.arch, env = process.env,
    home = os.homedir(), filesystem = fs, command = spawnSync,
    containedPath = assertContainedPath, readFileBytes = readBytes } = options;
  const windows = platform === "win32";
  const paths = options.paths ?? (windows ? path.win32 : path.posix);
  const get = (name) => env[name] ?? (windows ? Object.entries(env)
    .find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1] : undefined);
  const pickEnv = (keys) => Object.fromEntries(keys.flatMap((key) => get(key) ? [[key, get(key)]] : []));
  const childEnv = pickEnv(["PATH", "SystemRoot", "WINDIR"]);
  Object.assign(childEnv, { NO_COLOR: "1", CI: "1", DO_NOT_TRACK: "1", DISABLE_TELEMETRY: "1",
    DISABLE_AUTOUPDATER: "1", GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "", GIT_OPTIONAL_LOCKS: "0",
    PYTHON_MANAGER_AUTOMATIC_INSTALL: "false" });
  const localEnv = { ...childEnv, HOME: home, ...(windows ? { USERPROFILE: home } : {}) };
  const runtimeEnv = { ...localEnv, ...pickEnv([
    "APPDATA", "LOCALAPPDATA", "USERNAME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR",
    "TMPDIR", "TEMP", "TMP", "HC_SESSION", "HC_SOCKET", "HERDR_SESSION", "HERDR_SOCKET_PATH",
    "CLAUDE_CONFIG_DIR", "CODEX_HOME", "HERMES_HOME", "ORCA_USER_DATA_PATH", "ORCA_DEV_REPO_ROOT",
  ]) };
  const run = (file, args, { cwd, git = false, runtime = false, core = false, captureStderr = false,
    offlineOpenSpec = false } = {}) => attempt(() => command(file, args, {
    // A file as Core state root prevents autostart without changing the pipe.
    cwd, env: offlineOpenSpec ? { ...(runtime ? runtimeEnv : childEnv), OPENSPEC_NO_UPDATE_CHECK: "1" } :
      core ? { ...runtimeEnv, XDG_STATE_HOME: file } : runtime ? runtimeEnv : git ? localEnv : childEnv,
    shell: false, windowsHide: true, timeout, maxBuffer: runtime ? limit : 16 * 1024, encoding: "utf8",
    stdio: ["ignore", "pipe", captureStderr ? "pipe" : "ignore"],
  }), {});
  const absolute = (value) => typeof value === "string" && !controls.test(value) &&
    (windows ? /^[a-z]:[\\/]/i.test(value) : paths.isAbsolute(value));
  return { platform, arch, windows, paths, home, filesystem, get, run, absolute, containedPath, readFileBytes };
}

function shellName({ get, paths, windows }) {
  const shell = windows ? get("SHELL") ?? get("ComSpec") : get("SHELL");
  const name = paths.basename(shell ?? "").replace(/\.exe$/i, "").toLowerCase();
  return /^(?:bash|zsh|fish|sh|dash|ksh|tcsh|csh|nu|pwsh|powershell|cmd|ash|elvish|xonsh)$/.test(name) ? name : null;
}

const windowsApps = /[\\/]WindowsApps(?:[\\/]|$)/i;

function isExecutable(file, filesystem, windows) {
  return attempt(() => {
    if (!filesystem.statSync(file).isFile()) return false;
    if (!windows) filesystem.accessSync(file, fs.constants.X_OK);
    return true;
  }, false);
}

function* executables(name, { get, absolute, paths, windows, filesystem }, directOnly = false) {
  const suffixes = windows ? (directOnly ? [".exe"] : [".exe", ".com", ".cmd", ".bat", ".ps1"]) : [""];
  for (const raw of (get("PATH") ?? "").split(paths.delimiter)) {
    const dir = raw.replace(/^"(.*)"$/, "$1");
    // Store aliases may launch installers.
    if (!absolute(dir) || (windows && windowsApps.test(paths.normalize(dir)))) continue;
    for (const suffix of suffixes) {
      const file = paths.join(dir, name + suffix);
      if (isExecutable(file, filesystem, windows)) yield file;
    }
  }
}

function executable(name, context) {
  return executables(name, context).next().value ?? null;
}

function directExecutable(file, context) {
  return Boolean(file && (!context.windows || /\.(?:exe|com)$/i.test(file)));
}

function toolRecord(command, context, file = executable(command, context), options) {
  if (command === "openspec") return openSpecRecord(file, context, options?.online === true);
  const result = directExecutable(file, context) ? context.run(file, [command === "tmux" ? "-V" : "--version"], options) : {};
  const output = result.stdout?.trim();
  const version = result.status === 0 && !result.error ?
    output?.match(/^(?:[\w][\w -]{0,40}[ \t])?v?(\d{1,8}\.\d{1,8}(?:\.\d{1,8})?[a-z]?)(?=$|[\s.+(-])/i)?.[1] ?? null : null;
  return { status: file ? "found" : "missing", command, path: file, version };
}

const stableVersion = /^(?:0|[1-9]\d{0,7})(?:\.(?:0|[1-9]\d{0,7})){2}$/;

function satisfies(version, minimum) {
  if (!version) return false;
  const required = minimum.split(".").map(Number);
  const parts = version.split(".").map(Number);
  const index = parts.findIndex((part, i) => part !== required[i]);
  return index < 0 || parts[index] > required[index];
}

function openSpecCommand(file, context) {
  const { paths, filesystem, windows } = context;
  const resolved = file && attempt(() => filesystem.realpathSync(file));
  const shim = windows && file && !directExecutable(file, context);
  const npm = shim || /[\\/]node_modules[\\/]|\.m?js$/i.test(resolved);
  const origin = !resolved ? "unknown" : npm ? "npm" : "standalone";
  let program = file;
  const prefix = [];
  if (shim) {
    const dir = paths.dirname(file);
    const entry = [paths.join(dir, "node_modules"), paths.dirname(dir)]
      .map(base => paths.join(base, "@fission-ai/openspec/bin/openspec.js"))
      .find(candidate => isExecutable(candidate, filesystem, true));
    program = entry && process.execPath;
    if (entry) prefix.push(entry);
  }
  return { origin, run: (args, options) => program && resolved ?
    context.run(program, [...prefix, ...args], { ...options, offlineOpenSpec: !args.includes("--check") }) : {} };
}

function openSpecRecord(file, context, online = false) {
  const { origin, run } = openSpecCommand(file, context);
  const result = run(["version", "--json", ...(online ? ["--check"] : [])], { captureStderr: true });
  const report = result.status === 0 && !result.error && attempt(() => JSON.parse(result.stdout));
  const install = report?.install;
  const matches = origin === "npm" ? install?.packageManager === "npm" && ["project", "global"].includes(install.scope) :
    install?.scope === "standalone" && install.packageManager === null;
  let version = null;
  if (matches && report.schemaVersion === 1 && typeof report.version === "string" && stableVersion.test(report.version)) {
    version = report.version;
  } else if (result.status === 1 && !result.error && /unknown command ['"]version['"]/i.test(result.stderr)) {
    const fallback = run(["--version"]);
    const value = fallback.stdout?.trim().replace(/^(?:openspec\s+)?v?/i, "");
    if (fallback.status === 0 && !fallback.error && stableVersion.test(value)) version = value;
  }
  // Legacy --version is diagnostic only.
  const ready = Boolean(matches && satisfies(version, "2.4.1"));
  const update = report?.update?.status;
  return { command: "openspec", status: file ? "found" : "missing", path: file, version, origin,
    ...(online && { update: ["available", "current"].includes(update) ? update : "unknown" }),
    ready, capabilities: { store: ready, doctor: ready, context: ready } };
}

function canonicalDirectory(directory) {
  assertUnlinkedPath(directory);
  const actual = fs.realpathSync.native(directory);
  if (!sameNativePath(actual, directory) || !fs.statSync(actual).isDirectory()) throw new Error("Invalid workset root");
  return actual;
}

function containsDirectory(parent, child, paths = path, strict = false) {
  const rel = paths.relative(parent, child);
  return !(strict && !rel) && !paths.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + paths.sep);
}

function verifyWorksets(run, root, storeRoot, hooks) {
  const read = name => {
    const data = run([name, "list", "--json"]);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid workset evidence");
    return data;
  };
  const pins = hooks.worksetRoots ?? read("config").worksetRoots;
  const { worksets, status } = read("workset");
  if (!Array.isArray(worksets) || !Array.isArray(status) || status.length ||
      (pins !== undefined && (!Array.isArray(pins) || !pins.length))) return false;
  if (!pins && !worksets.length) return true;
  const linked = discoverWorktrees(root).filter(wt => !wt.isPrimary).map(wt => wt.path);
  const protectedRoots = [root, storeRoot, ...linked, ...(hooks.activeWorktrees ?? [])].map(canonicalDirectory);
  const approved = new Set();
  const safe = dir => protectedRoots.every(other => !containsDirectory(dir, other) && !containsDirectory(other, dir));
  for (const pin of pins ?? []) {
    const dir = canonicalDirectory(typeof pin === "string" ? pin : pin.path);
    if (!safe(dir) || approved.has(dir)) return false;
    if (typeof pin !== "string") {
      const stat = fs.lstatSync(dir, { bigint: true });
      if (pin.device !== String(stat.dev) || pin.inode !== String(stat.ino) || pin.uid !== String(stat.uid)) return false;
    }
    approved.add(dir);
  }
  for (const { members } of worksets) {
    if (!Array.isArray(members) || !members.length) return false;
    const seen = new Set();
    for (const member of members) {
      const dir = canonicalDirectory(member.path);
      if (seen.has(dir) || !safe(dir) || (pins && !approved.has(dir))) return false;
      seen.add(dir);
    }
  }
  return true;
}

function minimumPins(text) {
  const pins = [];
  let fence;
  for (const line of text.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = undefined;
    } else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      fence = marker[1];
    } else if (/^<!--\s*openspec-minimum(?:\s*:|\s|-->)/i.test(line)) {
      pins.push(line);
    }
  }
  return pins;
}

const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });

function onlyRoutes(root, context) {
  const read = file => readLocalFile(root, file, context);
  const codex = context.get("CODEX_HOME")?.trim() || path.join(context.home, ".codex");
  if (stat(path.resolve(root, codex, "prompts"))) return false;
  for (const name of "AGENTS CLAUDE CLINE CODEBUDDY COSTRICT QODER IFLOW QWEN".split(" ")) {
    if (read(name + ".md")?.includes("<!-- OPENSPEC:START -->")) return false;
  }
  const others = "claude/commands codebuddy/commands qoder/commands lingma/commands crush/commands gemini/commands " +
    "cursor/commands kilocode/workflows kiro/prompts github/prompts amazonq/prompts clinerules roo/commands " +
    "augment/commands factory/commands opencode/command continue/prompts agent/workflows iflow/commands " +
    "qwen/commands codex/prompts cospec/openspec";
  if (others.split(" ").some(dir => stat(path.join(root, "." + dir))) ||
      ["AGENTS.md", "project.md"].some(file => stat(path.join(root, "openspec", file)))) return false;
  const dir = ".windsurf/workflows/";
  const files = fs.readdirSync(canonicalDirectory(path.join(root, dir)));
  if (!files.some(file => file.startsWith("openspec-"))) return false;
  for (const file of files) {
    const route = dir + file;
    const text = read(route).replaceAll("\r\n", "\n");
    const target = /^---\ndescription: [\w -]+\n---\n\n(?:Require explicit opt-in to \x60delivery-operations\x60 before proceeding\. )?Read and follow \x60(skills\/[\w-]+\/([\w-]+)\/SKILL\.md)\x60 from the repository root\. Stop if unavailable\. Respect project policy and the authorized phase\. This route grants no execution, delegation, Git or publication authority\.\n?$/.exec(text);
    if (!target || file !== target[2] + ".md" || !read(target[1]) ||
        git(root, ["show", "HEAD:" + route]).stdout !== text) return false;
  }
  return true;
}

export function supervisorReadiness(root, hooks = {}, storeRoot = root) {
  const fail = reason => ({ status: "fail", message: "OpenSpec: " + reason });
  const context = probeContext(hooks);
  const external = !sameNativePath(root, storeRoot, context.paths);
  let text, cwd = root;
  try {
    const policy = dir => {
      try { return readLocalFile(dir, "AGENTS.md", context); }
      catch (error) { if (error.code !== "ENOENT") throw error; }
    };
    text = policy(root) ?? (external ? policy(storeRoot) : null) ?? "";
  } catch {
    return fail("verify the project AGENTS.md");
  }
  if (external) {
    const reason = "verify the project openspec directory";
    let local;
    try { local = stat(path.join(root, "openspec")); }
    catch { return fail(reason); }
    if (!local) cwd = storeRoot;
    else if (!local.isDirectory()) return fail(reason);
  }
  let minimum = "2.4.1";
  try {
    const pins = minimumPins(text);
    if (pins.length) {
      const value = /^<!-- openspec-minimum: ([0-9.]+) -->$/.exec(pins[0])?.[1];
      if (pins.length !== 1 || !stableVersion.test(value)) return fail("invalid or duplicate openspec-minimum");
      if (satisfies(value, minimum)) minimum = value;
    } else if (!text.includes("openspec-delivery-mode:") &&
        ![root, storeRoot].some(dir => ["yaml", "yml"].some(ext => fs.existsSync(path.join(dir, "openspec", "config." + ext))))) {
      return { status: "skip", message: "No OpenSpec adoption detected" };
    }
  } catch {
    return fail("cannot verify project policy");
  }
  const file = executable("openspec", context);
  const { origin, version, ready } = openSpecRecord(file, context);
  const summary = origin + " " + (version ?? (file ? "unverified" : "missing")) + ", requires " + minimum + "+";
  if (!ready || !satisfies(version, minimum)) return fail(summary + ". Verify PATH and installation.");
  const { run } = openSpecCommand(file, context);
  const json = (args, cwd = root) => {
    const result = run(args, { cwd, runtime: true });
    return result.status === 0 && !result.error && attempt(() => JSON.parse(result.stdout));
  };
  if (!attempt(() => verifyWorksets(json, root, storeRoot, hooks))) {
    return fail("Check personal workset pins, linked worktrees and store.");
  }
  const { asks, notes = [], changes, failures, globalSkills } = json(["update", "--dry-run", "--json"], cwd) || {};
  const empty = list => Array.isArray(list) && !list.length;
  if (!empty(changes) || !empty(failures) || (globalSkills !== undefined && !empty(globalSkills?.changes)) ||
      !Array.isArray(notes) || !(asks === false || (asks === true && notes.length === 1 &&
        notes[0]?.code === "legacy-artifacts" && version === "2.4.1" && attempt(() => onlyRoutes(cwd, context))))) {
    const legacy = JSON.stringify(notes).includes("legacy-artifacts");
    return fail(summary + ". Review openspec update --dry-run --json" + (legacy ? " (legacy-artifacts)" : ""));
  }
  return { status: "ok", message: "OpenSpec " + summary + ", skills verified" };
}

function linuxOrcaRecord(context) {
  const { get, paths, absolute, filesystem } = context;
  const candidates = [get("ORCA_CLI_COMMAND"), get("ORCA_DEV_REPO_ROOT") ? "orca-dev" : null, "orca-ide"];
  for (const selector of candidates) {
    if (!selector || selector === "orca") continue;
    const file = absolute(selector) ? isExecutable(selector, filesystem, false) && selector :
      /^[a-z0-9][a-z0-9._-]*$/i.test(selector) ? executable(selector, context) : null;
    if (!file) continue;
    const resolved = filesystem.realpathSync ? attempt(() => filesystem.realpathSync(file)) : file;
    if (!resolved || resolved === "/usr/bin/orca" || resolved === "/bin/orca") continue;
    return toolRecord(paths.basename(selector), context, file, { runtime: true });
  }
  return toolRecord("orca-ide", context, null);
}

function multiplexerRecord(name, context) {
  // The unqualified Linux orca command belongs to the GNOME screen reader.
  if (name === "orca" && context.platform === "linux") return { ...linuxOrcaRecord(context), reachable: null };
  const entry = name === "orca" && executable("orca-ide", context) ?
    toolRecord("orca-ide", context) : toolRecord(name, context);
  const socket = context.get("TMUX")?.split(",")[0];
  const canObserve = name === "tmux" && !context.windows && entry.path && context.absolute(socket) &&
    attempt(() => context.filesystem.lstatSync(socket).isSocket(), false);
  const reachable = canObserve ? context.run(entry.path, ["-N", "-S", socket, "list-sessions", "-F", "#{session_id}"]).status === 0 : null;
  return { ...entry, reachable };
}

function worktrunkRecord(context, herdrEntry) {
  const { filesystem, windows, paths } = context;
  const plugins = herdrEntry.path ? runtimeList(herdrEntry, "plugin", context) : null;
  const herdrPlugin = {
    detected: Boolean(plugins?.some(({ plugin_id }) => ["worktrunk", "herdr-worktrunk"].includes(plugin_id))),
    source: plugins ? "herdr-plugin-list" : null,
  };
  const seen = new Set();
  // Prefer unambiguous executable names before trying the Windows Terminal alias name.
  for (const name of ["worktrunk", "git-wt", "wt"]) {
    for (const candidate of executables(name, context, true)) {
      const binary = attempt(() => filesystem.realpathSync(candidate));
      if (!context.absolute(binary) || seen.has(binary) ||
          (windows && (windowsApps.test(binary) || /^WindowsTerminal\.exe$/i.test(paths.basename(binary))))) continue;
      seen.add(binary);
      const result = context.run(binary, ["--version"], { captureStderr: true });
      if (result.status !== 0 || result.error) continue;
      for (const output of [result.stdout, result.stderr]) {
        const version = output?.trim().match(/^(?:worktrunk|(?:git-)?wt)[ \t]+v?(\d{1,8}\.\d{1,8}\.\d{1,8})(?=$|[\s.+(-])/)?.[1];
        if (version) return { installed: true, binary, version, herdrPlugin };
      }
    }
  }
  return { installed: false, binary: null, version: null, herdrPlugin };
}

function sshAgent({ get, absolute, windows, filesystem }) {
  const socket = get("SSH_AUTH_SOCK");
  const isSocket = absolute(socket) && attempt(() => filesystem.lstatSync(socket).isSocket(), false);
  const hasPipe = windows && attempt(() => filesystem.readdirSync("\\\\.\\pipe\\")
    .some((name) => name.toLowerCase() === "openssh-ssh-agent"), false);
  const transport = hasPipe ? "windows-openssh-pipe" : isSocket ? "ssh-auth-sock" : null;
  return { agentAvailable: transport !== null, transport };
}

function privateLeaf(file, context) {
  if (!context.absolute(file)) throw new Error("Expected an absolute local path");
  const { filesystem, paths } = context;
  assertUnlinkedPath(paths.dirname(file), paths, (directory) => {
    const info = filesystem.lstatSync(directory, { throwIfNoEntry: false });
    if (info && !info.isDirectory()) throw new Error("Unsafe local directory");
    // A missing ancestor also means the record leaf is missing.
    return info ?? { isSymbolicLink: () => false };
  });
  return filesystem.lstatSync(file, { throwIfNoEntry: false });
}

function readLocalFile(base, target, context, maxSize = limit) {
  const contained = context.containedPath(base, target);
  return context.readFileBytes(contained, maxSize, { missing: true })?.toString("utf8") ?? null;
}

function privateFile(base, target, context) {
  const present = context.absolute(base) && Boolean(attempt(() => privateLeaf(context.paths.join(base, target), context)));
  return { present, bytes: present ? attempt(() => readLocalFile(base, target, context)) : null };
}

function inspectLocal(root, context, git, verifyPrivate) {
  const file = root ? context.paths.join(root, ...localNote.split("/")) : null;
  const gitignored = git(["check-ignore", "--quiet", "--", localNote]).status === 0;
  const tracked = git(["ls-files", "--stage", "--", localNote]);
  const untracked = tracked.status === 0 && tracked.stdout === "";
  const info = file ? attempt(() => privateLeaf(file, context), false) : false;
  const safe = gitignored && untracked && attempt(() => {
    verifyPrivate(root);
    return info !== false && (!info || info.isFile());
  }, false);
  const present = Boolean(info);
  const state = { present, gitignored, untracked, safe, frontmatterFormat: present ? "invalid" : "none",
    projectCount: 0, bodyState: safe && !present ? "missing" : "unverified" };
  const bytes = safe && present ? attempt(() => readLocalFile(root, localNote, context)) : null;
  if (present && bytes === null) state.safe = false;
  const projects = bytes === null ? null : attempt(() => readBindings(bytes));
  let body = "";
  if (projects) {
    const normalized = bytes.replace(/\r\n/g, "\n");
    state.frontmatterFormat = normalized.startsWith("---\nprojects: [") ? "canonical-json" : "block-yaml";
    state.projectCount = projects.length;
    body = normalized.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "").trim();
    state.bodyState = !body || body === "# Private bindings" ? "stub" : "populated";
  }
  return { state, projects: projects ?? [], ownership: noteOwnership(body) };
}

function standaloneRoots(project, { paths, windows, get, absolute, home }) {
  const profile = get("USERPROFILE") ?? home;
  const join = (...parts) => paths.join(...parts);
  const namespace = (base, ...suffix) => absolute(base) ? join(base, "openspec-delivery", project, ...suffix) : null;
  const defaultRoot = (xdg, fallback, ...suffix) => absolute(get(xdg)) ? namespace(get(xdg)) : namespace(fallback, ...suffix);
  const local = get("LOCALAPPDATA") ?? join(profile, "AppData", "Local");
  const configRoot = defaultRoot("XDG_CONFIG_HOME", windows ?
    get("APPDATA") ?? join(profile, "AppData", "Roaming") : join(home, ".config"));
  const recordsRoot = windows ? defaultRoot("XDG_STATE_HOME", local, "state") :
    defaultRoot("XDG_STATE_HOME", join(home, ".local", "state"));
  const cacheDefault = windows ? defaultRoot("XDG_CACHE_HOME", local, "cache") : defaultRoot("XDG_CACHE_HOME", join(home, ".cache"));
  const override = (key, fallback) => {
    const value = get(key) || fallback;
    return absolute(value) ? paths.normalize(value) : null;
  };
  const cache = override("OPENSPEC_DELIVERY_CACHE_ROOT", cacheDefault);
  return {
    configRoot: override("OPENSPEC_DELIVERY_CONFIG_ROOT", configRoot),
    recordsRoot: override("OPENSPEC_DELIVERY_RECORDS_ROOT", recordsRoot),
    worktreesRoot: cache ? join(cache, "worktrees") : null,
  };
}

function hostSummary(configRoot, context) {
  const file = configRoot ? context.paths.join(configRoot, hostNote) : null;
  const { present, bytes } = privateFile(configRoot, hostNote, context);
  const data = bytes ? attempt(() => JSON.parse(bytes)) : null;
  const schemaVersion = Number.isSafeInteger(data?.schemaVersion) && data.schemaVersion > 0 ? data.schemaVersion : null;
  const reviewerClient = reviewerClients.includes(data?.reviewer?.client) ? data.reviewer.client : null;
  const model = data?.reviewer?.model;
  const reviewerModel = reviewerClient && typeof model === "string" &&
    /^[a-z0-9][a-z0-9_.:/@+-]{0,127}$/i.test(model) && !model.includes("://") &&
    !model.split("/").some((part) => part === ".." || token.test(part)) ? model : null;
  const publicFields = { schemaVersion, reviewerClient, reviewerModel };
  const configurationSha256 = schemaVersion ?
    createHash("sha256").update(JSON.stringify(publicFields)).digest("hex") : null;
  return { present, path: file, ...publicFields, configurationSha256 };
}

function runtimeCommand(entry, args, context, core = false) {
  if (!directExecutable(entry.path, context)) return null;
  const result = context.run(entry.path, args, { runtime: true, core });
  return result.status === 0 && !result.error && typeof result.stdout === "string" ? result.stdout : null;
}

function runtimeResult(data) {
  return data?.error || data?.ok === false ? null : data?.result ?? data;
}

function runtimeJson(entry, args, context, core = false) {
  return runtimeResult(attempt(() => JSON.parse(runtimeCommand(entry, args, context, core))));
}

function runtimeRows(data, key) {
  const rows = Array.isArray(data) ? data : data?.[key];
  return Array.isArray(rows) && rows.every((row) => row && typeof row === "object") ? rows : null;
}

function herdrWorkspaces(output, context) {
  if (output === null) return null;
  const text = output.trim();
  if (text.startsWith("{") || text.startsWith("[")) {
    const json = attempt(() => JSON.parse(text));
    if (json !== null || !/^\[w\d+\]/i.test(text)) return runtimeRows(runtimeResult(json), "workspaces");
  }
  if (!text || /^no workspaces(?: found)?\.?$/i.test(text)) return [];
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || /^\s*(?:workspace(?:s|[ \t]+id)|id[ \t]+(?:label|name))\b/i.test(line)) continue;
    const row = /^\s*[*+>]?\s*(?:workspace[ \t]+)?(?:\[w\d+\]|w\d+)(?=$|[: \t])[: \t]*(.*)$/i.exec(line);
    if (!row) return null;
    const fields = row[1].trim();
    const pathField = /(?:^|[ \t])\((?:cwd[:=][ \t]*)?(\/.+)\)$/i.exec(fields)?.[1] ??
      /(?:^|[ \t])cwd[:=][ \t]*(.+)$/i.exec(fields)?.[1] ??
      /(?:^|[ \t])(\/.+)$/.exec(fields)?.[1];
    const cwd = pathField?.trim().replace(/^"(.*)"$/, "$1");
    rows.push({ cwd: context.absolute(cwd) ? cwd : null });
  }
  return rows.length ? rows : null;
}

function localPathMatch(candidate, root, context) {
  return context.absolute(candidate) && context.absolute(root) && sameNativePath(candidate, root, context.paths);
}

function runtimeStatus(entry, observed) {
  return !entry.path ? "missing" : observed ? "reachable" : "runtime_unavailable";
}

function runtimeList(entry, name, context) {
  return runtimeRows(runtimeJson(entry, [name, "list", "--json"], context), name + "s");
}

function inspectOrca(entry, context) {
  const repos = entry.path ? runtimeList(entry, "repo", context) : null;
  const worktrees = repos ? runtimeList(entry, "worktree", context) : null;
  return { status: runtimeStatus(entry, repos && worktrees), repos, worktrees };
}

function inspectHerdr(entry, inventory, context) {
  const core = context.windows;
  const mode = core ? "windows-core" : "posix-standalone";
  const agents = herdrAgents.filter((agent) => inventory[agent].status === "found");
  let rows = null;
  const statuses = new Map();
  if (entry.path && core) {
    // Listing can implicitly start a stopped Core. Require positive server readback first.
    const server = runtimeJson(entry, ["server", "status", "--json"], context, true);
    if (server?.running === true || (server?.running !== false && server?.core?.id &&
        Number.isSafeInteger(server.pid) && server.pid > 0)) {
      rows = runtimeRows(runtimeJson(entry, ["ls", "--json"], context, true), "terminals");
    }
  } else if (entry.path) {
    const output = runtimeCommand(entry, ["integration", "status"], context);
    for (const [, agent, state] of (output ?? "").matchAll(/^\s*([a-z0-9-]+):[ \t]+(not installed|current|outdated)(?=[ \t\r\n(]|$)/gm)) {
      statuses.set(agent, state === "not installed" ? "missing" : "installed");
    }
    rows = herdrWorkspaces(runtimeCommand(entry, ["workspace", "list"], context), context);
  }
  const integrations = Object.fromEntries(agents.map((agent) => [agent, statuses.get(agent) ?? "unverified"]));
  return { mode, status: runtimeStatus(entry, rows), integrations, rows };
}

function orcaProject(root, observation, context) {
  const repos = observation.repos?.filter((row) => !row.sshConnectionId && !row.connectionId &&
    (!row.executionHostId || row.executionHostId === "local") &&
    localPathMatch(row.path ?? row.rootPath, root, context));
  const repo = repos?.length === 1 ? repos[0] : null;
  const visibility = repo?.externalWorktreeVisibility ?? (repo?.externalWorktreeVisibilityLegacy === false ? "inherit" : null);
  const setup = repo?.hookSettings?.scripts?.setup ?? repo?.hooks?.setup ?? repo?.setupScript ?? repo?.worktreeSetupScript;
  const worktrees = typeof repo?.id === "string" && repo.id ? observation.worktrees?.filter((row) =>
    row.repoId === repo.id || (typeof row.id === "string" && row.id.startsWith(repo.id + "::"))) : null;
  return {
    registered: repo ? true : repos?.length === 0 ? false : null,
    externalWorktreeVisibility: ["show", "hide", "inherit"].includes(visibility) ? visibility : null,
    localHookDetected: typeof setup === "string" && setup.trim() !== "",
    worktrees: worktrees ?? null,
  };
}

function trackedOrcaHook(root, context) {
  // Recognize the documented block form conservatively. Script text stays private.
  const config = attempt(() => readLocalFile(root, "orca.yaml", context, 256 * 1024));
  if (!config) return false;
  const scripts = config.split(/^scripts:[ \t]*(?:#.*)?\r?$/m);
  if (scripts.length !== 2) return false;
  const block = scripts[1].split(/^\S/m)[0];
  if (!/^[ \t]+setup:[ \t]+[^#\r\n \t]/m.test(block)) return false;
  const git = executable("git", context);
  return directExecutable(git, context) &&
    context.run(git, ["-C", root, "ls-files", "--error-unmatch", "--", "orca.yaml"], { cwd: root, git: true }).status === 0;
}

function worktreePolicy(root, { wiki, checkoutVerified, configuredMode, worktreesRoot, orca, herdr }, context) {
  const availableRoot = checkoutVerified ? root : null;
  const { registered, externalWorktreeVisibility, localHookDetected, worktrees } =
    orcaProject(availableRoot, orca, context);
  const core = herdr.mode === "windows-core";
  const cwd = (row) => row.cwd ?? row.root_cwd;
  const herdrMatched = herdr.rows?.some((row) => {
    if (core && (row.on || row.machine ||
      (typeof row.address === "string" && row.address.includes("/")))) return false;
    return localPathMatch(cwd(row), availableRoot, context);
  });
  const herdrRegistration = herdrMatched === false && herdr.rows.some((row) => !context.absolute(cwd(row))) ? null : herdrMatched;
  const toolchainManifests = !wiki && availableRoot ? manifests.filter((file) =>
    attempt(() => privateLeaf(context.paths.join(availableRoot, file), context)?.isFile())) : [];
  const worktreePath = (row) => row.path ?? row.worktreePath;
  const detectedModes = new Set();
  for (const row of worktrees ?? []) {
    const file = worktreePath(row);
    if (!context.absolute(file) || localPathMatch(file, root, context)) continue;
    if (row.ownership === "orca-managed" || row.managedByOrca === true ||
        row.isOrcaManaged === true || row.source === "orca") detectedModes.add("orca-managed");
    else if (context.absolute(worktreesRoot) && containsDirectory(worktreesRoot, file, context.paths, true)) {
      detectedModes.add("external-adr005");
    }
  }
  const detectedMode = detectedModes.size === 1 ? [...detectedModes][0] : null;
  const mode = wiki ? "primary-checkout" : configuredMode ?? detectedMode ?? "unconfigured";
  const repoTracked = availableRoot ? trackedOrcaHook(availableRoot, context) : false;
  return {
    mode, modeSource: wiki ? "vault-policy" : configuredMode ? "private-note" : detectedMode ? "runtime-observation" : null,
    recommendedMode: mode === "unconfigured" ? "external-adr005" : null,
    ownershipConflict: !wiki && (detectedModes.size > 1 || Boolean(configuredMode && detectedMode && configuredMode !== detectedMode)),
    ...(wiki ? { linkedWorktreeWarning: Boolean(worktrees && (worktrees.length > 1 || worktrees.some((row) => {
      const file = worktreePath(row);
      return row.isMain === false || (context.absolute(file) && !localPathMatch(file, root, context));
    }))) } : {}),
    orca: { registered: availableRoot ? registered : null, externalWorktreeVisibility,
      localHookDetected, worktreeCount: worktrees?.length ?? null },
    herdr: { registered: availableRoot && !core ? herdrRegistration ?? null : null,
      coreTerminalObserved: availableRoot && core ? herdrMatched ?? null : null },
    toolchainManifests,
    setupHook: {
      repoTracked, localHookDetected,
      recommendedCommands: wiki ? ["git config --get core.hooksPath", "node scripts/wiki.mjs recap", "node scripts/wiki.mjs doctor"] :
        setupHints(toolchainManifests),
    },
  };
}

function reciprocalPointer(root, binding, context, verifyPrivate) {
  const { project_key, project_path, repository, repository_root } = binding;
  return attempt(() => {
    verifyPrivate(repository_root);
    const { bytes } = privateFile(repository_root, localNote, context);
    if (bytes === null) return "pending";
    const { data } = parseFrontmatter(bytes);
    return data.project_key === project_key && data.project_path === project_path && data.repository === repository &&
      context.absolute(data.vault_root) && sameNativePath(data.vault_root, root, context.paths) ? "verified" : "mismatch";
  }, "pending");
}

function vaultObservation(root, context, hooks) {
  const { vaultRoot = verifyRoot, baseline = inspectVaultBaseline, wikiCheck = checkVault, verifyPrivate = privateSafe } = hooks;
  // Invalid roots remain reportable, with all vault-local inspection disabled.
  const canonical = context.absolute(root) ? attempt(() => vaultRoot(root)) : null;
  const gitFile = canonical && executable("git", context);
  const git = (args) => gitFile ? context.run(gitFile, ["-C", canonical, ...args], { git: true, cwd: canonical }) : {};
  const local = inspectLocal(canonical, context, git, verifyPrivate);
  const provenance = canonical ? attempt(() => baseline(canonical)) : null;
  // The strict checker scans tracked text. Never send it an unverified private note.
  const checks = canonical && local.state.bodyState !== "unverified" ? attempt(() => wikiCheck(canonical)) : null;
  const hooksValue = git(["config", "--get", "core.hooksPath"]).stdout?.trim();
  const hooksPath = hooksValue && !controls.test(hooksValue) && !hooksValue.includes("://") ? hooksValue : null;
  const vault = { root: canonical ?? root, scaffolded: Boolean(provenance?.runtimeVerified),
    baselineStatus: provenance?.status ?? "unverified", baselineVersion: provenance?.recorded?.skill_version ?? null,
    baselineRevision: provenance?.recorded?.baseline_revision ?? null, hooksPath };
  const baselineRecorded = vault.baselineStatus === "recorded";
  const hooksConfigured = hooksPath === ".githooks";
  const wikiCheckOk = Boolean(checks && checks.length === 0 && local.state.bodyState !== "unverified");
  const pendingActions = [
    !vault.scaffolded && "Preview wiki init or reconcile runtime ownership.",
    !baselineRecorded && "Check baseline provenance with doctor.",
    !hooksConfigured && "Review the vault's core.hooksPath with doctor.",
    !wikiCheckOk && "Resolve findings from wiki-check --strict and recheck private bindings.",
    local.state.bodyState !== "populated" && "Review a private onboarding note with the operator.",
  ].filter(Boolean);
  return { vault, rootVerified: Boolean(canonical), local,
    verification: { wikiCheckOk, hooksConfigured, baselineRecorded, pendingActions } };
}

export function envProbe(root, hooks = {}) {
  const context = probeContext(hooks);
  const { vault, rootVerified, local, verification } = vaultObservation(root, context, hooks);
  const collect = (names, probe) => Object.fromEntries(names.map((name) => [name, probe(name, context)]));
  const inventory = collect(tools, name => toolRecord(name, context, undefined, { online: hooks.online }));
  if (inventory.python.status === "missing") {
    const alternate = toolRecord(context.windows ? "py" : "python3", context);
    if (alternate.status === "found") inventory.python = alternate;
  }
  const { verifyPrivate = privateSafe, repositoryState = boundRepositoryState } = hooks;
  const multiplexerInventory = collect(multiplexers, multiplexerRecord);
  const orca = inspectOrca(multiplexerInventory.orca, context);
  const herdrEntry = multiplexerInventory[context.windows ? "hc" : "herdr"];
  const herdr = inspectHerdr(herdrEntry, inventory, context);
  // Plugin listing belongs to standalone Herdr. The Windows Core CLI has a different API.
  const worktrunk = worktrunkRecord(context, multiplexerInventory.herdr);
  const workspaces = orca.status === "missing" && herdr.status === "missing" ? null : {
    orca: { command: multiplexerInventory.orca.command, status: orca.status },
    herdr: { command: herdrEntry.command, mode: herdr.mode, status: herdr.status, integrations: herdr.integrations },
  };
  const preview = hooks.openspecStore !== undefined || hooks.openspecStoreRoot !== undefined;
  if (preview || hooks.project !== undefined) {
    const selected = hooks.project === undefined && local.projects.length === 1 ? local.projects[0] :
      local.projects.find(entry => entry.project_key === hooks.project);
    if (!selected) throw new Error("Select one bound --project for store preview");
    mergeStoreOptions(selected, hooks);
  }
  const entries = [{ project_key: "wiki", repository: null, repository_root: vault.root }, ...local.projects];
  const projects = entries.map((binding, index) => {
    const { project_key, repository, repository_root, repository_host } = binding;
    const roots = standaloneRoots(project_key, context);
    const wiki = index === 0;
    const checkoutVerified = wiki ? rootVerified : context.absolute(repository_root) &&
      attempt(() => repositoryState(repository_root, repository, repository_host)) === "verified";
    const profilePath = binding.project_path + "/PROJECT.md";
    const profile = !wiki && privateLeaf(context.paths.join(vault.root, profilePath), context)
      ? parseFrontmatter(readLocalFile(vault.root, profilePath, context)).data : {};
    const relationships = [];
    let store;
    let lifecycle;
    try {
      store = wiki ? {} : resolveStore(vault.root, profile, binding, hooks.listStores);
      if (!wiki) {
        if (checkoutVerified) {
          const prerequisite = supervisorReadiness(repository_root, hooks, store.openspecStoreRoot);
          if (prerequisite.status === "fail") relationships.push(prerequisite.message);
          const planning = inspectPlanning(store.openspecStoreRoot ?? repository_root, profile, binding);
          lifecycle = planning.lifecycle;
          relationships.push(...planning.findings);
        }
        const issues = inspectRelationshipHealth(vault.root, binding, store, hooks.listStores);
        relationships.push(...issues.map(issue => issue.message));
      }
    } catch (error) {
      relationships.push(error.message);
      store = { invalid: true };
    }
    for (const issue of relationships) verification.pendingActions.push(project_key + " " + issue);
    const reciprocalPointerStatus = !wiki && !checkoutVerified ? "checkout-unverified" :
      store.invalid ? "resolution-failed" : wiki || store.externalStore ? "not-applicable" : reciprocalPointer(vault.root, binding, context, verifyPrivate);
    if (!wiki && !store.invalid && !store.externalStore && reciprocalPointerStatus !== "verified") {
      verification.pendingActions.push(`Verify the reciprocal private pointer for ${project_key}.`);
    }
    const policy = worktreePolicy(repository_root, {
      wiki, checkoutVerified, configuredMode: local.ownership.get(project_key),
      worktreesRoot: roots.worktreesRoot, orca, herdr,
    }, context);
    if (policy.linkedWorktreeWarning) {
      verification.pendingActions.push("Use the delivery wiki's primary checkout. Linked wiki worktrees omit gitignored _meta/local.md.");
    }
    return { project_key, repository, repository_root, reciprocalPointerStatus, relationships,
      ...(lifecycle && { lifecycle, skillsScope: lifecycle.skillsScope, operations: lifecycle.operations }),
      ...(store.externalStore && store), ...roots,
      hostConfig: hostSummary(roots.configRoot, context), worktreePolicy: policy };
  });
  return { schemaVersion: 1, platform: { os: context.platform, arch: context.arch, shell: shellName(context) },
    vault, tools: inventory, multiplexers: { ...multiplexerInventory, workspaces, worktrunk },
    ssh: sshAgent(context), projects, localConfig: local.state, verification };
}

export function renderOverview({ vault, localConfig, projects, tools, multiplexers, ssh, platform, verification }) {
  const display = (value) => JSON.stringify(String(value ?? "unavailable")).slice(1, -1);
  const inventory = (rows) => Object.entries(rows).filter(([, entry]) => entry !== null)
    .map(([name, entry]) => entry.status === "missing" ? `${name} (missing)` :
      `${name}${entry.version ? " " + entry.version : ""}${entry.reachable === true ? " (reachable)" : ""}`);
  const { workspaces, worktrunk, ...multiplexerInventory } = multiplexers;
  return [
    "# Configuration Overview Report",
    "## Vault & Git",
    `- Vault: ${display(vault.root)}. Scaffolded: ${vault.scaffolded ? "yes" : "unverified"}.`,
    `- Baseline: ${display(vault.baselineStatus)}${vault.baselineVersion ? ` (${display(vault.baselineVersion)}, ${display(vault.baselineRevision)})` : ""}.`,
    `- core.hooksPath: ${display(vault.hooksPath ?? "unset")}.`,
    "## Registered Projects",
    ...projects.map((entry) => `- ${entry.project_key}: ${display(entry.repository ?? "vault")} at ${display(entry.repository_root)}. Reciprocal pointer: ${entry.reciprocalPointerStatus}.`),
    ...projects.filter(entry => entry.operations).map(({ project_key, skillsScope, operations }) =>
      `- ${project_key} skillsScope ${skillsScope}, operations ${operations.join(", ") || "none"}.`),
    ...projects.filter(entry => entry.lifecycle).map(({ project_key, lifecycle }) =>
      "- " + project_key + " lifecycle " + lifecycle.status + ", SHA-256 " + (lifecycle.lifecycle_sha256 ?? "unavailable") +
      ", automatic triggers " + lifecycle.auto_triggers.length + "."),
    "## Local Environment & _meta/local.md",
    `- ${platform.os}/${platform.arch}, shell: ${platform.shell ?? "unknown"}, SSH agent: ${ssh.transport ?? "unavailable"}.`,
    `- Private note: ${localConfig.bodyState}, ${localConfig.frontmatterFormat}, ${localConfig.safe ? "ignored and untracked" : "safety unverified"}.`,
    `- CLIs: ${inventory(tools).join(", ")}.`,
    `- Multiplexers: ${inventory(multiplexerInventory).join(", ")}.`,
    ...projects.flatMap(({ project_key, configRoot, recordsRoot, worktreesRoot, hostConfig }) => [
      `- ${project_key} standalone roots: config ${display(configRoot)}, records ${display(recordsRoot)}, worktrees ${display(worktreesRoot)}.`,
      `  host.json: ${hostConfig.schemaVersion ? `schema ${hostConfig.schemaVersion}, reviewer ${display(hostConfig.reviewerClient)}, model ${display(hostConfig.reviewerModel)}, summary SHA-256 ${hostConfig.configurationSha256}` : hostConfig.present ? "unverifiable" : "absent"}.`,
    ]),
    `- OpenSpec (${tools.openspec.origin}): store, doctor and context ${tools.openspec.ready ? "ready" : "require verified 2.4.1+"}.`,
    ...(tools.openspec.update ? ["- OpenSpec registry status: " + tools.openspec.update] : []),
    "## Workspace & Multiplexer Setup",
    ...workspaceOverview(workspaces, projects),
    ...(worktrunk ? [
      `- Worktrunk (wt): ${worktrunk.installed ? display(worktrunk.version) : "not detected"}.`,
      `- herdr-worktrunk: ${worktrunk.herdrPlugin.detected ? "detected" : "not observed"}.`,
      ...(multiplexerInventory.herdr?.status === "found" || workspaces?.herdr.status === "reachable" ||
          workspaces?.herdr.status === "runtime_unavailable" ? [
        "- Optional Herdr setup: preview wt / herdr-worktrunk bindings for post-start and pre-remove, and confirm any installation separately.",
        "  Plain git worktree and ADR 005 can use the same lifecycle hooks.",
      ] : []),
    ] : []),
    "## Verification & Next Steps",
    `- Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    ...verification.pendingActions.map((action) => `- [ ] ${action}`),
  ].join("\n");
}

export function initOverview(root, options = {}) {
  const { vault, local, verification } = vaultObservation(root, probeContext(options), options);
  return [
    "Configuration Overview Report",
    `- Vault scaffold: ${vault.scaffolded ? "verified" : "unverified"}. Baseline: ${vault.baselineStatus}. Hooks: ${verification.hooksConfigured ? "configured" : "review with doctor"}.`,
    `- Private bindings: ${local.state.projectCount} registered project(s). Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    "- Run env-probe --report for the full overview or env-probe --json for the local inventory.",
  ].join("\n");
}
