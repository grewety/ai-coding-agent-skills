import { lstat, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { need, separate, within }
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

  const config = path.join(scratch, "agy-settings.json");
  const promptFile = path.join(scratch, "review-prompt.txt");
  await writeClosed(config, Buffer.from(JSON.stringify({
    toolPermission: "request-review",
    allowNonWorkspaceAccess: false,
    title: { enabled: false },
    statusLine: { enabled: false },
    permissions: {
      allow: ["read_file(*)", "grep_search(*)", "find_by_name(*)", "list_dir(*)"],
      ask: [],
      deny: ["command(*)", "write_file(*)", "edit_file(*)", "read_url(*)", "mcp(*)"],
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
