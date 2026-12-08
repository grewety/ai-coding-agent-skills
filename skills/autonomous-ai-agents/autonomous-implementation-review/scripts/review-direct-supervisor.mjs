import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectPinnedFile } from "./agent-configuration.mjs";
import { resolveNativePython } from "./agent-discovery.mjs";
import { fields, need, parseStrictJson, relative, sha, utf8 } from "./review-inputs.mjs";
import { snapshotGitBytes } from "./worker-handoff.mjs";

const helper = fileURLToPath(new URL("./review-direct-supervisor.py", import.meta.url));
const stdoutLimit = 4 * 1024 * 1024;
const stderrLimit = 128 * 1024;
export const reviewBackends = Object.freeze({ linux: "linux-subreaper", win32: "windows-job", darwin: "macos-no-fork" });
export const unavailableProcess = Object.freeze({ code: null, signal: null, outcome: "supervisor-failed", quiescent: false });
const helperEnv = () => process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : { PATH: "/usr/bin:/bin" };

export function supervisorScriptPath(script, platform = process.platform) {
  return platform === "win32" && script.length >= 240 ? path.win32.toNamespacedPath(script) : script;
}

export function supervisorWorkingDirectory(cwd, platform = process.platform) {
  // Legacy Windows tools accept a plain cwd through 258 characters.
  return platform === "win32" && cwd.length >= 259 ? path.win32.toNamespacedPath(cwd) : cwd;
}

export function supervisorExecutablePath(executable, platform = process.platform) {
  // Windows treats trailing periods and spaces as part of batch name normalization.
  return platform === "win32" && /\.(?:cmd|bat)[.\s]*$/i.test(executable)
    ? executable : supervisorScriptPath(executable, platform);
}

export function supervisorCommand(excluded = []) {
  need(Object.hasOwn(reviewBackends, process.platform), "Unsupported native reviewer supervision platform");
  return resolveNativePython({ excluded });
}

export async function observeSupervisor(python, excluded) {
  const pin = () => inspectPinnedFile({ path: python }, { executable: true, excluded, discover: true }).sha256;
  const executableSha256 = pin();
  if (process.platform === "darwin") {
    const probe = spawnSync(python, ["-I", "-B", helper, "--macos-probe"], {
      cwd: "/", env: helperEnv(), encoding: "utf8", timeout: 3000, maxBuffer: 4096,
    });
    need(!probe.error && probe.status === 0 && probe.stdout === "macos-nproc-zero\n",
      "macOS reviewer requires native unprivileged fork and posix_spawn denial under RLIMIT_NPROC=0");
  }
  const noFork = process.platform === "darwin";
  const probe = await superviseReview(python, { executable: python,
    args: ["-I", "-B", "-c", "import sys; sys.stdout.write('review-supervisor')"], env: helperEnv(), input: "" },
  { cwd: process.platform === "win32" ? process.env.SystemRoot : "/", timeoutMs: 3000, noFork });
  need(probe.code === 0 && probe.outcome === "exit" && probe.quiescent && probe.stdout.toString() === "review-supervisor",
    "Native reviewer supervisor could not establish initial process control and settlement");
  need(pin() === executableSha256, "Native supervisor executable changed during its probe");
  return { backend: reviewBackends[process.platform], executableSha256 };
}

export async function superviseReview(python, launch, { cwd, timeoutMs, signal, noFork = false },
  { start = spawn, script = helper, platform = process.platform } = {}) {
  const maximum = platform === "win32" || platform === "linux" ? 1800000 : 600000;
  need(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= maximum, "Invalid reviewer wall-clock bound");
  if (signal?.aborted) return { ...unavailableProcess, outcome: "canceled", quiescent: true, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
  const { executable, args, env, input } = launch;
  const longCwd = platform === "win32" && cwd.length >= 259;
  const nativeCwd = supervisorWorkingDirectory(cwd, platform);
  const nativeExecutable = supervisorExecutablePath(executable, platform);
  const payload = { argv: [nativeExecutable, ...args], cwd: longCwd ? null : nativeCwd,
    env, timeoutMs, stdoutLimit, stderrLimit, noFork,
    input: Buffer.from(input).toString("base64") };
  return new Promise((resolve) => {
    const child = start(supervisorScriptPath(python, platform), ["-I", "-B", supervisorScriptPath(script, platform)], {
      cwd: nativeCwd, env: helperEnv(),
      windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
    });
    const chunks = [];
    let bytes = 0;
    const cancel = () => {
      if (!child.stdin.writableEnded) child.stdin.end("\n");
    };
    const fallback = () => ({ ...unavailableProcess, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
    // The native helper owns termination and settlement. A wedged helper can
    // never hold the orchestrator indefinitely or establish quiescence.
    const watchdog = setTimeout(() => child.kill("SIGKILL"), timeoutMs + 15000);
    watchdog.unref();
    child.stdin.on("error", () => {}); // close below supplies the authoritative terminal observation.
    child.stdout.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > Math.ceil((stdoutLimit + stderrLimit) * 4 / 3) + 8192) cancel();
      else chunks.push(chunk);
    });
    child.on("error", () => resolve(fallback()));
    child.on("close", (code) => {
      clearTimeout(watchdog);
      signal?.removeEventListener("abort", cancel);
      child.stdin.end();
      try {
        need(code === 0, "Native supervisor failed");
        const result = parseStrictJson(Buffer.concat(chunks));
        fields(result, ["code", "signal", "outcome", "quiescent", "stdout", "stderr"], "supervisor result");
        const captures = {};
        for (const [name, limit] of [["stdout", stdoutLimit], ["stderr", stderrLimit]]) {
          const value = Buffer.from(result[name], "base64");
          need(value.toString("base64") === result[name] && value.length <= limit, "Invalid supervisor capture");
          captures[name] = value;
        }
        resolve({ ...result, ...captures });
      } catch {
        resolve(fallback());
      }
    });
    child.stdin.write(JSON.stringify(payload) + "\n");
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) cancel();
  });
}

function attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git) {
  if (!sha(base) || !sha(target)) return null;
  const store = verifiedStore(workspace);
  if (!store || [...oldTree.keys(), ...newTree.keys()].some(name => !relative(name) || name.split("/").at(-1) === ".gitattributes")) return null;
  try {
    const marker = path.join(workspace, ".git");
    let gitDir = marker;
    if (lstatSync(marker).isFile()) {
      const match = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(readFileSync(marker, "utf8"));
      if (!match) return null;
      gitDir = path.resolve(workspace, match[1]);
    }
    let common = gitDir;
    try { common = path.resolve(gitDir, readFileSync(path.join(gitDir, "commondir"), "utf8").trim()); }
    catch (error) { if (error.code !== "ENOENT") return null; }
    const indexPath = path.join(gitDir, "index"), indexStat = lstatSync(indexPath, { bigint: true });
    if (!indexStat.isFile() || indexStat.size > 32n * 1024n * 1024n) return null;
    let index, fd;
    try {
      fd = openSync(indexPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const opened = fstatSync(fd, { bigint: true });
      if (opened.dev !== indexStat.dev || opened.ino !== indexStat.ino || opened.size !== indexStat.size) return null;
      index = Buffer.alloc(Number(indexStat.size));
      let offset = 0;
      while (offset < index.length) { const n = readSync(fd, index, offset, index.length - offset, null); if (!n) return null; offset += n; }
      const readStat = fstatSync(fd, { bigint: true });
      if (readStat.size !== indexStat.size || readStat.mtimeNs !== indexStat.mtimeNs || readStat.ctimeNs !== indexStat.ctimeNs) return null;
    } finally { if (fd !== undefined) closeSync(fd); }
    const indexAfter = lstatSync(indexPath, { bigint: true });
    if (index.length < 32 || index.toString("ascii", 0, 4) !== "DIRC" || index.readUInt32BE(4) !== 2 ||
        index.readUInt32BE(8) > Math.floor((index.length - 32) / 64) ||
        !createHash("sha1").update(index.subarray(0, -20)).digest().equals(index.subarray(-20)) ||
        index.includes(Buffer.from(".gitattributes")) || index.includes(Buffer.from("link")) ||
        indexStat.dev !== indexAfter.dev || indexStat.ino !== indexAfter.ino || indexStat.size !== indexAfter.size ||
        indexStat.mtimeNs !== indexAfter.mtimeNs || indexStat.ctimeNs !== indexAfter.ctimeNs) return null;
    const files = new Set([path.join(gitDir, "info/attributes"), path.join(common, "info/attributes"), path.join(workspace, ".gitattributes")]);
    const changed = [];
    for (const name of new Set([...oldTree.keys(), ...newTree.keys()])) {
      if (oldTree.get(name)?.oid === newTree.get(name)?.oid && oldTree.get(name)?.mode === newTree.get(name)?.mode) continue;
      changed.push(name);
      let dir = path.dirname(name);
      while (dir !== ".") { files.add(path.join(workspace, dir, ".gitattributes")); dir = path.dirname(dir); }
    }
    for (const file of files) {
      try { lstatSync(file); return null; } catch (error) { if (error.code !== "ENOENT" && error.code !== "ENOTDIR") return null; }
    }
    if (!changed.length || changed.length > 512 || changed.reduce((sum, name) => sum + Buffer.byteLength(name) + 1, 0) > 65536 ||
        git(workspace, "check-attr", "--all", "-z", "--", ...changed).length) return null;
    return `${store}:${indexStat.dev}:${indexStat.ino}:${indexStat.size}:${indexStat.mtimeNs}:${indexStat.ctimeNs}`;
  } catch { return null; }
}

export function reviewDiff(workspace, args, base, target, oldTree, newTree, verifiedStore, git) {
  const store = attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git);
  const key = store && `${store}\0${JSON.stringify(args)}`;
  const cached = snapshotGitBytes(key);
  if (cached) return cached;
  const bytes = git(workspace, ...args);
  if (key && attributeFreeDiffStore(workspace, base, target, oldTree, newTree, verifiedStore, git) === store) snapshotGitBytes(key, bytes);
  return bytes;
}

export function worktreeGitArgs(workspace, platform = process.platform, readPointer = (file) => {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat || stat.isDirectory()) return "";
  need(stat.isFile() && stat.size <= 4096, "Invalid worktree Git pointer");
  return utf8(readFileSync(file));
}) {
  if (platform !== "win32") return [];
  const pointer = readPointer(path.win32.join(workspace, ".git"));
  if (!pointer.startsWith("gitdir: /")) return [];
  const match = /^gitdir: \/mnt\/([a-z])\/([^\r\n]+)\r?\n?$/i.exec(pointer);
  need(match && match[2].split("/").every((part) => part && part !== "." && part !== ".." &&
    !/[\\:*?"<>|\x00-\x1f]/.test(part)), "Unsupported WSL worktree Git pointer");
  const directory = match[1].toUpperCase() + ":\\" + match[2].replaceAll("/", "\\");
  return ["--git-dir", directory, "--work-tree", workspace];
}

export const launchSource = `import { spawn } from "node:child_process";
import { closeSync, openSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
const { executable, args, cwd, environment, probe } = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (probe) {
  const denied = (operation, hidden = false) => {
    try { operation(); }
    catch (error) {
      if (["EACCES", "EPERM", "EROFS"].includes(error.code) || hidden && error.code === "ENOENT") return;
      throw error;
    }
    throw new Error("Sandbox allowed a prohibited operation");
  };
  for (const file of probe.writes) {
    closeSync(openSync(file, "r"));
    denied(() => closeSync(openSync(file, "r+")));
  }
  for (const file of probe.creates) {
    let created;
    try { denied(() => { created = openSync(file, "wx", 0o600); }); }
    finally {
      if (created !== undefined) {
        closeSync(created);
        unlinkSync(file);
      }
    }
  }
  denied(() => closeSync(openSync(probe.outside, "r")), true);
  for (const profile of probe.profiles) denied(() => readdirSync(profile), true);
  process.stdout.write("review-sandbox-verified");
} else {
  const child = spawn(executable, args, { cwd, env: { ...process.env, ...environment }, shell: false,
    stdio: "inherit", windowsHide: true });
  child.on("error", (error) => { process.stderr.write(String(error.code)); process.exitCode = 1; });
  child.on("exit", (code) => { process.exitCode = code ?? 1; });
}
`;
