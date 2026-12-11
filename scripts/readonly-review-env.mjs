import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { need, separate, within }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";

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
  const env = { CLAUDE_CONFIG_DIR: configDir };
  for (const name of ["HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy"]) {
    if (hostEnv[name] !== undefined) env[name] = hostEnv[name];
  }
  const externalPath = async value => {
    if (!value || !path.isAbsolute(value)) return;
    // A drive-less rooted Windows path uses the refresh child's drive.
    const absolute = process.platform === "win32" && path.parse(value).root.length === 1
      ? path.resolve(cwd, value) : value;
    const canonical = await canonicalAncestorPath(absolute).catch(() => undefined);
    if (canonical && excludedRoots.every(root => !within(root, absolute) && !within(root, canonical))) {
      return absolute;
    }
  };
  await untilAborted(signal, async () => {
    const windows = process.platform === "win32";
    const hostPath = hostEnv.PATH ?? "";
    const entries = windows ? windowsPathEntries(hostPath) : hostPath.split(path.delimiter);
    const externalEntries = (await Promise.all(entries.map(externalPath))).filter(Boolean);
    const searchPath = externalEntries.map(entry =>
      windows && entry.includes(";") ? `"${entry}"` : entry).join(path.delimiter);
    if (searchPath) env.PATH = searchPath;
    for (const name of ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot",
      "TEMP", "TMP", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR"]) {
      const value = await externalPath(hostEnv[name]);
      if (value) env[name] = value;
    }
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
