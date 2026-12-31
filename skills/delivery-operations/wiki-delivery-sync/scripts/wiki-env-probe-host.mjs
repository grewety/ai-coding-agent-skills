import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { constants } from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertUnlinkedPath, discoverWorktrees, git, sameNativePath } from "./lib.mjs";
import { assertContainedPath, parseRecordJson, readBytes } from "./record-io.mjs";

const herdrAgents = ["codex", "claude", "grok", "hermes", "opencode", "omp", "mastracode", "pi", "kilo"];
const tools = ["codex", "claude", "agy", "grok", "hermes", "gemini", "opencode",
  "omp", "mastracode", "pi", "kilo",
  "openspec", "gh", "git", "node", "python"];
const multiplexers = ["hc", "herdr", "orca", "tmux", "zellij", "wezterm"];
const discoveryTimeout = 3000;
const readinessTimeout = 15000;
const limit = 1024 * 1024;
export const controls = /[\x00-\x1f\x7f]/;
export const attempt = (observe, fallback = null) => {
  try { return observe(); } catch { return fallback; }
};

export function probeContext(options) {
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
    offlineOpenSpec = false, timeout = discoveryTimeout } = {}) => attempt(() => command(file, args, {
    // A file as Core state root prevents autostart without changing the pipe.
    cwd, env: offlineOpenSpec ? { ...(runtime ? runtimeEnv : childEnv), OPENSPEC_NO_UPDATE_CHECK: "1" } :
      core ? { ...runtimeEnv, XDG_STATE_HOME: file } : runtime ? runtimeEnv : git ? localEnv : childEnv,
    shell: false, windowsHide: true, timeout, maxBuffer: runtime ? limit : 16 * 1024, encoding: "utf8",
    stdio: ["ignore", "pipe", captureStderr ? "pipe" : "ignore"],
  }), {});
  const absolute = (value) => typeof value === "string" && !controls.test(value) &&
    (windows ? /^[a-z]:[\\/]/i.test(value) : paths.isAbsolute(value));
  const timeoutOverride = Number.isSafeInteger(options.timeout) && options.timeout > 0 ? options.timeout : undefined;
  return { platform, arch, windows, paths, home, filesystem, get, run, absolute, containedPath, readFileBytes, timeoutOverride };
}

export function shellName({ get, paths, windows }) {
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

export function executable(name, context) {
  return executables(name, context).next().value ?? null;
}

export function directExecutable(file, context) {
  return Boolean(file && (!context.windows || /\.(?:exe|com)$/i.test(file)));
}

function toolRecord(command, context, file = executable(command, context), options) {
  if (command === "openspec") return openSpecRecord(file, openSpecCommand(file, context), options?.online === true);
  const result = command !== "agy" && directExecutable(file, context)
    ? context.run(file, [command === "tmux" ? "-V" : "--version"], options) : {};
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
  let timeoutMessage;
  const run = (args, options) => {
    if (!program || !resolved) return {};
    const offlineOpenSpec = !args.includes("--check");
    const readiness = offlineOpenSpec && args.includes("--json");
    const timeout = context.timeoutOverride ?? (readiness ? readinessTimeout : discoveryTimeout);
    const result = context.run(program, [...prefix, ...args], { ...options, offlineOpenSpec, timeout });
    if (result?.error?.code === "ETIMEDOUT") {
      // Only logical arguments are public. The shim prefix and spawn error can contain private paths.
      timeoutMessage = `openspec ${args.join(" ")} timed out after ${timeout} ms`;
    }
    return result;
  };
  return { origin, run, get timeoutMessage() { return timeoutMessage; } };
}

function openSpecRecord(file, { origin, run }, online = false) {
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
  const ready = Boolean(matches && satisfies(version, "2.4.2"));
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

export function containsDirectory(parent, child, paths = path, strict = false) {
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

function storageIssues(context) {
  const issues = [];
  if (context.windows) return issues;
  for (const [name, override] of [
    ["XDG_STATE_HOME", "OPENSPEC_DELIVERY_RECORDS_ROOT"],
    ["XDG_CACHE_HOME", "OPENSPEC_DELIVERY_CACHE_ROOT"],
  ]) {
    const base = context.get(name);
    if (context.get(override) || !context.absolute(base)) continue;
    try {
      // Remove trailing slashes so lstat cannot dereference a final directory link.
      const info = privateLeaf(base.replace(/\/+$/, "") || "/", context);
      if (!info) continue;
      if (info.isSymbolicLink() || !info.isDirectory()) {
        issues.push(name + " cannot be verified");
        continue;
      }
      const mode = info.mode & 0o7777;
      if (mode !== 0o700) issues.push(name + " (mode 0" + mode.toString(8).padStart(3, "0") + ")");
    } catch (error) {
      if (error.code !== "ENOENT") issues.push(name + " cannot be verified");
    }
  }
  return issues;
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
  let minimum = "2.4.2";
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
  const issues = storageIssues(context);
  if (issues.length) return fail(issues.join(", ") + ". Verify ownership and set private directory permissions to 0700.");
  const file = executable("openspec", context);
  const command = openSpecCommand(file, context);
  const { origin, version, ready } = openSpecRecord(file, command);
  if (command.timeoutMessage) return fail(command.timeoutMessage);
  const summary = origin + " " + (version ?? (file ? "unverified" : "missing")) + ", requires " + minimum + "+";
  if (!ready || !satisfies(version, minimum)) return fail(summary + ". Verify PATH and installation.");
  const json = (args, cwd = root) => {
    const result = command.run(args, { cwd, runtime: true });
    return result.status === 0 && !result.error && attempt(() => JSON.parse(result.stdout));
  };
  if (!attempt(() => verifyWorksets(json, root, storeRoot, hooks))) {
    return fail(command.timeoutMessage ?? "Check personal workset pins, linked worktrees and store.");
  }
  const { asks, notes = [], changes, failures, globalSkills } = json(["update", "--dry-run", "--json"], cwd) || {};
  if (command.timeoutMessage) return fail(command.timeoutMessage);
  const empty = list => Array.isArray(list) && !list.length;
  if (!empty(changes) || !empty(failures) || (globalSkills !== undefined && !empty(globalSkills?.changes)) ||
      !Array.isArray(notes) || !(asks === false || (asks === true && notes.length === 1 &&
        notes[0]?.code === "legacy-artifacts" && version === "2.4.2" && attempt(() => onlyRoutes(cwd, context))))) {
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

export function sshAgent({ get, absolute, windows, filesystem }) {
  const socket = get("SSH_AUTH_SOCK");
  const isSocket = absolute(socket) && attempt(() => filesystem.lstatSync(socket).isSocket(), false);
  const hasPipe = windows && attempt(() => filesystem.readdirSync("\\\\.\\pipe\\")
    .some((name) => name.toLowerCase() === "openssh-ssh-agent"), false);
  const transport = hasPipe ? "windows-openssh-pipe" : isSocket ? "ssh-auth-sock" : null;
  return { agentAvailable: transport !== null, transport };
}

export function privateLeaf(file, context) {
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

export function readLocalFile(base, target, context, maxSize = limit) {
  const contained = context.containedPath(base, target);
  return context.readFileBytes(contained, maxSize, { missing: true })?.toString("utf8") ?? null;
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

export function localPathMatch(candidate, root, context) {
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

// Keep the portable and host-review readers aligned via the shared hook fixtures.
const agyLimit = 64 * 1024;
const agyEvents = new Set(["SessionStart", "PreInvocation", "PreToolUse", "PostToolUse", "PostInvocation", "Stop"]);

function agyRequire(condition) {
  if (!condition) throw new Error("Unverified AgY input");
}

function agyDirectory(directory, io, paths) {
  agyRequire(typeof directory === "string" && paths.isAbsolute(directory) &&
    !/^(?:[\\/]{2})|(?:^|[\\/])\.\.(?:[\\/]|$)|[\x00-\x1f]/.test(directory));
  const root = paths.parse(directory).root;
  agyRequire(paths.sep !== "\\" || /^[A-Za-z]:[\\/]$/.test(root));
  let current = root;
  for (const part of paths.normalize(directory).slice(root.length).split(paths.sep)) {
    if (!part) continue;
    current = paths.join(current, part);
    agyRequire(io.lstatSync(current, { bigint: true }).isDirectory());
  }
  const canonical = io.realpathSync(directory);
  agyRequire(paths.relative(directory, canonical) === "");
  return canonical;
}

function agyBytes(home, file, { filesystem: io, paths }, optional = false) {
  const relative = paths.relative(home, file);
  agyRequire(relative && !paths.isAbsolute(relative) && !relative.split(paths.sep).includes(".."));
  const stat = { bigint: true };
  const inspect = () => {
    agyDirectory(home, io, paths);
    let parent = home;
    for (const part of relative.split(paths.sep).slice(0, -1)) {
      parent = paths.join(parent, part);
      agyRequire(io.lstatSync(parent, stat).isDirectory());
    }
    const info = io.lstatSync(file, stat);
    agyRequire(info.isFile() && info.nlink === 1n && info.ino !== 0n && info.size <= BigInt(agyLimit));
    agyRequire(paths.relative(file, io.realpathSync(file)) === "");
    return info;
  };
  let before;
  try {
    before = inspect();
  } catch (error) {
    if (optional && error.code === "ENOENT" && agyDirectory(home, io, paths)) return;
    throw error;
  }
  const same = info => info.isFile() && ["dev", "ino", "nlink", "size", "mtimeNs", "ctimeNs"]
    .every(key => info[key] === before[key]);
  const fd = io.openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
  try {
    agyRequire(same(io.fstatSync(fd, stat)) && same(inspect()));
    const size = Number(before.size);
    const bytes = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = io.readSync(fd, bytes, offset, bytes.length - offset, offset);
      if (count === 0) break;
      offset += count;
    }
    agyRequire(offset === size && same(io.fstatSync(fd, stat)) && same(inspect()));
    return bytes.subarray(0, offset);
  } finally {
    io.closeSync(fd);
  }
}

function agyDocument(home, name, context) {
  const bytes = agyBytes(home, context.paths.join(home, ".gemini", name), context, true);
  if (!bytes) return {};
  const data = parseRecordJson(bytes);
  agyRequire(data && typeof data === "object" && !Array.isArray(data));
  return data;
}

function harmlessScript(source, interpreter) {
  const node = interpreter === "node";
  const powershell = interpreter === "pwsh";
  const output = node ? "console.log" : powershell ? "Write-Output" : "echo";
  const allowed = new Set(['{"decision":"allow"}', '{"continue":true}'].map(json =>
    node ? output + "('" + json + "')" : output + " '" + json + "'"));
  if (!node) allowed.add("exit 0");
  if (!node && !powershell) {
    if (source.includes("\r")) return false;
    allowed.add("printf '%s' '{\"decision\":\"allow\"}'");
    allowed.add("printf '%s' '{\"continue\":true}'");
  }
  if (/\b(?:ask|force_ask|eval|exec|source)\b|[\x00-\x08\x0b\x0c\x0e-\x1f\u2028\u2029]|\\|\x60|\$/i.test(source)) return false;
  let statement = false;
  for (const line of source.split(/\r?\n/)) {
    if (line.includes("\r")) return false;
    const text = line.replace(/^[ \t]+|[ \t]+$/g, "");
    if (!text || text.startsWith(node ? "//" : "#") && !/^#(?:!|requires\b)/i.test(text)) continue;
    if (statement || !allowed.has(text)) return false;
    statement = true;
  }
  return true;
}

function agyObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function agyHandler(value) {
  return agyObject(value) && Object.keys(value).every(key => ["type", "command", "timeout"].includes(key)) &&
    typeof value.command === "string" && (value.type === undefined || value.type === "command") &&
    (value.timeout === undefined || (Number.isFinite(value.timeout) && value.timeout > 0));
}

function agyToolGroup(value) {
  return agyObject(value) && Object.keys(value).every(key => key === "matcher" || key === "hooks") &&
    (value.matcher === undefined || typeof value.matcher === "string") && Array.isArray(value.hooks);
}

// Validate all events, including disabled hooks. Keep scanning siblings for known blockers.
function* agyPreToolHandlers(hooks, findings) {
  const invalid = () => findings.add("unverified_agy_config");
  for (const [name, definition] of Object.entries(hooks)) {
    if (["inherits", "entries", "exclude"].includes(name) || !agyObject(definition) ||
      (definition.enabled !== undefined && typeof definition.enabled !== "boolean")) {
      invalid();
      continue;
    }
    for (const [event, entries] of Object.entries(definition)) {
      if (event === "enabled") continue;
      if (!agyEvents.has(event) || !Array.isArray(entries)) {
        invalid();
        continue;
      }
      const grouped = event === "PreToolUse" || event === "PostToolUse";
      for (const entry of entries) {
        if (grouped && !agyToolGroup(entry)) {
          invalid();
          continue;
        }
        for (const handler of grouped ? entry.hooks : [entry]) {
          if (!agyHandler(handler)) invalid();
          else if (event === "PreToolUse" && definition.enabled !== false) yield handler;
        }
      }
    }
  }
}

function inspectAgyHook({ command }, home, runtimeHome, context, findings) {
  const prompt = /["']?decision(?:\\*["'])?\s*:\s*\\*["'](?:ask|force_ask)\\*["']/;
  if (prompt.test(command)) return findings.add("blocking_pretooluse_hook");
  const match = /^(sh|bash|node|pwsh)([ \t]+-NoProfile)?([ \t]+-File)?[ \t]+(\S+)$/.exec(command);
  agyRequire(match && (match[1] === "pwsh" || !(match[2] || match[3])));
  const operand = match[4];
  const prefix = /^(?:~|\$HOME)\//.exec(operand);
  const local = operand.slice(prefix?.[0].length ?? 0);
  const { paths } = context;
  agyRequire(/^(?:[a-zA-Z]:)?[a-zA-Z0-9._/\\-]+$/.test(local) &&
    !local.split(/[\\/]/).includes("..") && !/^[\\/]{2}/.test(local) &&
    (paths.sep === "\\" || !local.includes("\\")));
  if (prefix) agyRequire(!paths.isAbsolute(local) && !local.includes(":"));
  else agyRequire(paths.isAbsolute(local) && (paths.sep !== "\\" || /^[A-Za-z]:[\\/]/.test(local)));
  const base = prefix ? runtimeHome : home;
  const file = prefix ? paths.join(base, local) : local;
  const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(agyBytes(base, file, context));
  if (prompt.test(source)) return findings.add("blocking_pretooluse_hook");
  agyRequire(harmlessScript(source, match[1]));
}

export function inspectAgyHomes({ profile, runtime }, context, settings) {
  const findings = new Set();
  const seen = new Set();
  // Expand ~/ and $HOME/ against the launch environment even in profile hooks.
  let runtimeHome;
  for (const root of new Set([runtime, profile])) {
    try {
      const home = agyDirectory(root, context.filesystem, context.paths);
      if (root === runtime) runtimeHome = home;
      if (seen.has(home)) continue;
      seen.add(home);
      if (settings) {
        for (const name of ["antigravity-cli/settings.json", "config/config.json"]) {
          try {
            settings(agyDocument(home, name, context));
          } catch {
            findings.add("invalid_agy_settings");
          }
        }
      }
      const hooks = agyDocument(home, "config/hooks.json", context);
      for (const entry of agyPreToolHandlers(hooks, findings)) {
        try {
          inspectAgyHook(entry, home, runtimeHome, context, findings);
        } catch {
          findings.add("unverified_pretooluse_hook");
        }
      }
    } catch {
      findings.add("unverified_agy_config");
    }
  }
  return findings;
}

export function observeHost(context, hooks) {
  const collect = (names, probe) => Object.fromEntries(names.map((name) => [name, probe(name, context)]));
  const inventory = collect(tools, name => toolRecord(name, context, undefined, { online: hooks.online }));
  if (inventory.python.status === "missing") {
    const alternate = toolRecord(context.windows ? "py" : "python3", context);
    if (alternate.status === "found") inventory.python = alternate;
  }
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
  return { inventory, multiplexerInventory, orca, herdr, workspaces, worktrunk };
}
