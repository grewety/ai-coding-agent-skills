import fs, { constants } from "node:fs";
import { lstat, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { need, parseStrictJson as parseRecordJson, separate, within }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { writeClosed }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

const refreshArgs = [
  "-p", "Reply with OK.", "--tools", "", "--disallowedTools", "mcp__*",
  "--permission-mode", "plan", "--no-session-persistence",
];

export async function untilAborted(signal, operation) {
  signal.throwIfAborted();
  const { promise: aborted, reject } = Promise.withResolvers();
  const onAbort = () => reject(signal.reason);
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    return await Promise.race([aborted, Promise.resolve().then(operation)]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

async function canonicalAncestorPath(directory) {
  try {
    return await realpath(directory);
  } catch (error) {
    const parent = path.dirname(directory);
    if (error.code !== "ENOENT" || parent === directory) throw error;
    // An existing dangling link is not a missing path component.
    const entry = await lstat(directory).catch(missing => {
      if (missing.code !== "ENOENT") throw missing;
    });
    if (entry) throw error;
    return path.join(await canonicalAncestorPath(parent), path.basename(directory));
  }
}

function windowsPathEntries(value) {
  const entries = [];
  let entry = "";
  let quoted = false;
  for (const char of value) {
    if (char === '"') {
      quoted = !quoted;
    } else if (char === ";" && !quoted) {
      entries.push(entry);
      entry = "";
    } else {
      entry += char;
    }
  }
  // An unmatched quote makes the remaining entry boundaries ambiguous.
  if (!quoted) entries.push(entry);
  return entries;
}

async function externalPath(value, excluded, { cwd, platform = process.platform } = {}) {
  if (!value || value.includes("\0")) return;
  // Drive-less Windows paths only have a fixed meaning with an explicit child drive.
  // On POSIX, slash-rooted paths remain native filesystem locations.
  if (platform === "win32" && (path.sep === "\\" || value.startsWith("\\")) &&
      path.win32.parse(value).root.length === 1) {
    if (!cwd) return;
    value = path.resolve(cwd, value);
  }
  if (!path.isAbsolute(value)) return;
  const canonical = await canonicalAncestorPath(value).catch(() => undefined);
  if (canonical && excluded.every(root => !within(root, value) && !within(root, canonical))) {
    return { requested: value, canonical };
  }
}

async function externalDirectory(value, excluded, pathOptions) {
  const location = await externalPath(value, excluded, pathOptions);
  if (!location) return;
  const entry = await lstat(location.canonical).catch(error => {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  });
  if (entry?.isDirectory()) return location;
}

async function hostNetworkAndPaths(hostEnv, excluded, pathNames, pathOptions) {
  const env = {};
  for (const name of ["HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy"]) {
    if (hostEnv[name] !== undefined) env[name] = hostEnv[name];
  }
  for (const name of [...pathNames, "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR"]) {
    const location = await externalPath(hostEnv[name], excluded, pathOptions);
    if (location) env[name] = location.requested;
  }
  return env;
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

function inspectAgyHomes({ profile, runtime }, context) {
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

export async function prepareHostAgy({ settings, prompt }, scratch, { hostEnv, excluded, platform = process.platform }) {
  const windows = platform === "win32";
  const externalRoots = [...excluded, ...await Promise.all(excluded.map(root => realpath(root)))];
  const profileName = windows ? "USERPROFILE" : "HOME";
  const profile = await externalDirectory(hostEnv[profileName] || homedir(), externalRoots, { platform });
  need(profile, "Invalid AgY host home");
  const env = await hostNetworkAndPaths(hostEnv, externalRoots,
    windows ? ["APPDATA", "LOCALAPPDATA", "SystemRoot", "TEMP", "TMP"] : [], { platform });
  const home = windows ? await externalDirectory(hostEnv.HOME, externalRoots, { platform }) : undefined;
  env.HOME = home?.requested ?? profile.canonical;
  if (windows) env.USERPROFILE = profile.canonical;
  const roots = { profile: profile.canonical, runtime: home?.canonical ?? profile.canonical };
  const findings = inspectAgyHomes(roots, { paths: path, filesystem: fs });
  if (findings.size) {
    const status = findings.has("blocking_pretooluse_hook") ? "blocked" : "indeterminate";
    throw new Error("AgY " + status + ": " + [...findings].sort().join(","));
  }

  const config = path.join(scratch, "agy-settings.json");
  const promptFile = path.join(scratch, "review-prompt.txt");
  await writeClosed(config, Buffer.from(JSON.stringify({
    toolPermission: "request-review",
    allowNonWorkspaceAccess: false,
    title: { enabled: false },
    statusLine: { enabled: false },
    permissions: {
      allow: ["read_file(*)"],
      ask: [],
      deny: ["command(*)", "write_file(*)", "read_url(*)", "mcp(*)"],
    },
  })));
  await writeClosed(promptFile, Buffer.from(prompt));
  const args = ["--model", settings.model, "--mode", "plan", "--sandbox", "--disable-slash-commands",
    "--output-format", "json", "--settings", config, "--add-dir", scratch,
    "--print=Read and follow the full review prompt in " + JSON.stringify(promptFile)];
  return { args, env, input: "", format: "agy-print-json" };
}

export async function refreshHostOAuth({ config, signal }, { excluded, resolveExecutable, hostEnv, spawnRefresh }) {
  const executable = resolveExecutable("claude", { excluded });
  const requested = path.resolve(config);
  const [configDir, ...canonicalExcluded] = await untilAborted(signal, () =>
    Promise.all([canonicalAncestorPath(requested), ...excluded.map(root => realpath(root))]));
  const excludedRoots = [...excluded, ...canonicalExcluded];
  need(path.isAbsolute(executable) && excludedRoots.every(root =>
    separate(root, executable) && !within(root, requested) && !within(root, configDir)),
    "Host refresh requires an external executable and profile");
  const cwd = path.dirname(executable);
  const env = await untilAborted(signal, async () => {
    const pathOptions = { cwd };
    const forwarded = await hostNetworkAndPaths(hostEnv, excludedRoots,
      ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot", "TEMP", "TMP"], pathOptions);
    const windows = process.platform === "win32";
    const hostPath = hostEnv.PATH ?? "";
    const entries = windows ? windowsPathEntries(hostPath) : hostPath.split(path.delimiter);
    const externalEntries = (await Promise.all(entries.map(value => externalPath(value, excludedRoots, pathOptions)))).filter(Boolean);
    const searchPath = externalEntries.map(({ requested }) =>
      windows && requested.includes(";") ? `"${requested}"` : requested).join(path.delimiter);
    return { CLAUDE_CONFIG_DIR: configDir, ...forwarded, ...(searchPath ? { PATH: searchPath } : {}) };
  });
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawnRefresh(executable, [...refreshArgs], {
      cwd, env,
      stdio: ["ignore", "ignore", "ignore"], windowsHide: true,
    });
    let grace;
    const finish = code => {
      clearTimeout(grace);
      signal.removeEventListener("abort", onAbort);
      if (signal.aborted) reject(new Error("Host OAuth refresh cancelled"));
      else if (code === 0) resolve();
      else reject(new Error("Host OAuth refresh failed"));
    };
    const onAbort = () => {
      grace = setTimeout(finish, 1_000);
      grace.unref?.();
      try { child.kill("SIGKILL"); }
      catch { /* Wait for process settlement or the grace period even if kill fails. */ }
    };
    child.on("error", () => {
      if (!signal.aborted) finish();
    });
    child.once("exit", finish);
    child.once("close", finish);
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}
