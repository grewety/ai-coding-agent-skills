#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  lstatSync, mkdirSync, realpathSync, rmSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { lookupExecutable } from "./orca-driver-adapter.mjs";

import { publishBytes, readBytes } from "./record-io.mjs";
import { verifyPlanningTransport } from "./driver-prompt.mjs";
import { codexArguments, driverBriefDirectory, observeAgentCompletion, storeDriverBrief, validateCorePrompt } from "./driver-prompt.mjs";
export { coreLiteralPromptMode, observeAgentCompletion } from "./driver-prompt.mjs";

const script = fileURLToPath(import.meta.url);
const coreVersion = "0.1.23";
const outputLimit = 1024 * 1024;
const coreIdPattern = /^[0-9a-f]{32}$/;
const control = /[\p{Cc}]/u;
const terminalAddress = /^t[0-9a-z]+$/;
const shellAgents = new Set(["bash", "zsh", "sh", "fish", "dash", "cmd", "pwsh", "powershell"]);
function need(condition, message) {
  if (!condition) throw new Error(message);
}

function windowsEnv(env, name) {
  return Object.entries(env).find(([key]) => key.toUpperCase() === name.toUpperCase())?.[1];
}

export function selectCoreProfile(request, platform, env) {
  need(platform === "win32", "Windows Herdr execution requires native Windows");
  need(["regular", "test"].includes(request.profile), "Select the regular or test profile explicitly");
  need(request.adapter === "core", "Windows standalone execution is unqualified. Select Core explicitly");
  need(request.profile !== "test" || request.space === undefined, "Test profile owns an isolated Core without a space override");
  need(request.profile !== "test" || request.probe || request.route === "plain",
    "Authenticated interactive test routes are unqualified");
  need(request.profile !== "regular" || request.route !== "plain" || request.readOnly === true,
    "Regular plain runs require an explicitly authorized read-only review");
  const socket = windowsEnv(env, "HC_TERMINAL_SOCKET");
  need(windowsEnv(env, "HERDR_ENV") !== "1" &&
    (!socket || /^\\\\\.\\pipe\\herdr-core-/i.test(socket)), "Windows Herdr attachment is ambiguous");
  return request.profile;
}

function directory(file) {
  need(typeof file === "string" && path.isAbsolute(file), "Expected an absolute directory");
  const resolved = realpathSync(file);
  const info = lstatSync(resolved, { bigint: true });
  need(file === resolved && info.isDirectory() && info.ino !== 0n, "Expected a canonical directory");
  return { path: resolved, id: `${info.dev}:${info.ino}` };
}

function inside(root, file) {
  const relative = path.relative(root, file);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." &&
    !relative.startsWith(".." + path.sep));
}

function regularFile(file, limit) {
  need(path.isAbsolute(file) && file === realpathSync(file), "Expected a canonical file");
  const info = lstatSync(file);
  need(info.isFile() && info.nlink === 1 && info.size <= limit, "Expected a bounded ordinary file");
  return file;
}

function canonicalLocation(file) {
  try { return realpathSync.native(file); }
  catch (error) {
    if (error.code !== "ENOENT" || lstatSync(file, { throwIfNoEntry: false })) throw error;
    const parent = path.dirname(file);
    if (parent === file) throw error;
    return path.join(canonicalLocation(parent), path.basename(file));
  }
}

function run(argv, { cwd, env, ms = 10000, diagnostic } = {}) {
  const result = spawnSync(argv[0], argv.slice(1), {
    cwd, env, timeout: ms, maxBuffer: outputLimit, windowsHide: true,
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.stderr?.trim()) diagnostic?.(argv[1], result.stderr.trim().slice(0, 1024));
  if (!result.error && result.status === 0) return result.stdout.trim();
  const detail = result.stderr?.trim().split(/\r?\n/).at(-1)?.slice(0, 512);
  const message = `${path.basename(argv[0])} ${argv[1]} failed (${result.error?.code ?? result.status ?? "unknown"})` +
    (detail ? `: ${detail}` : "");
  throw Object.assign(new Error(message), { status: result.status, stderr: result.stderr });
}

function absent(error) {
  return error.status === 3 && /"kind"\s*:\s*"not_found"/.test(String(error.stderr));
}

function json(call, args, ms) {
  const result = JSON.parse(call([args[0], "--json", ...args.slice(1)], ms));
  need(result && typeof result === "object" && !result.error, "Invalid Herdr response");
  return result;
}

function terminalBinding(observed, request, identify) {
  need(observed.name === request.name && terminalAddress.test(observed.address) &&
    Number.isSafeInteger(observed.created_ms) && observed.created_ms > 0 &&
    Number.isSafeInteger(observed.pid) && observed.pid > 0 &&
    observed.labels?.attempt === request.attempt && identify(observed.cwd).id === request.workspace.id &&
    identify(request.workspace.path).id === request.workspace.id, "Herdr terminal or workspace identity differs");
  return { address: observed.address, name: observed.name, created_ms: observed.created_ms, pid: observed.pid,
    coreId: request.coreId, directoryId: request.workspace.id };
}

function validSpaceLabel(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= 256 && !/[\p{Cc}\u2028\u2029]/u.test(value);
}

function regularSpace({ profile, callerId, space }, lookup) {
  if (profile !== "regular") return { space: undefined, labelArgs: [] };
  need(space === undefined || validSpaceLabel(space), "Invalid Herdr Core space override");
  let labels;
  if (callerId) {
    try {
      need(terminalAddress.test(callerId), "Invalid caller terminal address");
      const caller = lookup(callerId);
      need(caller.address === callerId && caller.state === "live" && caller.labels &&
        typeof caller.labels === "object" && !Array.isArray(caller.labels), "Herdr caller identity differs");
      for (const key of ["herdr.space", "ovis.workspace"]) {
        need(!Object.hasOwn(caller.labels, key) || validSpaceLabel(caller.labels[key]), "Invalid caller labels");
      }
      labels = caller.labels;
    } catch {
      need(space !== undefined, "Cannot verify the Core caller terminal or its space");
    }
  }
  const inherited = labels?.["herdr.space"];
  const target = space ?? inherited;
  const labelArgs = target === undefined ? [] : ["--label", "herdr.space=" + target];
  if (target !== undefined && target === inherited && labels["ovis.workspace"] !== undefined) {
    labelArgs.push("--label", "ovis.workspace=" + labels["ovis.workspace"]);
  }
  return { space: target, labelArgs };
}

function coreExecutable(value) {
  const executable = typeof value === "string" ? path.win32.basename(value).toLowerCase().replace(/\.exe$/, "") : "";
  const aliases = { "claude-code": "claude", "grok-build": "grok", antigravity: "agy" };
  return Object.hasOwn(aliases, executable) ? aliases[executable] : executable;
}

function liveRegularAgent(terminal, expected) {
  if (terminal.state !== "live" || terminal.first_message?.sent === false) return false;
  const foreground = coreExecutable(terminal.foreground?.name);
  const argv0 = coreExecutable(terminal.argv?.[0]);
  if (shellAgents.has(foreground) || shellAgents.has(argv0)) return false;
  const app = terminal.status?.app;
  if (app != null && coreExecutable(app) !== expected) return false;
  return foreground === expected || coreExecutable(app) === expected || argv0 === expected;
}

export async function runCoreLifecycle(request, { call, persist, identify = directory, pause = delay, now = Date.now }) {
  const evidence = { profile: request.profile, route: request.route, attempt: request.attempt,
    workspace: request.workspace, coreVersion, agent: request.agent, agentVersion: request.agentVersion,
    powershellVersion: request.powershellVersion, windowsVersion: request.windowsVersion,
    head: request.head, authority: request.authority };
  const deadline = now() + request.timeoutSeconds * 1000;
  let finalizing = false;
  const query = (args, ms = 5000) => {
    const remaining = finalizing ? ms : deadline - now();
    need(remaining > 0, "Agent execution deadline exceeded");
    return json(call, args, Math.min(ms, remaining));
  };
  const status = () => {
    const observed = query(["server", "status"]);
    need(observed.version === coreVersion && observed.core?.id === request.coreId, "Herdr Core identity differs");
  };
  let binding;
  let placement;
  let launchAttempted = false;
  let launchRejected = false;
  function get(target) {
    status();
    return query(["get", target]);
  }
  function inspect(target, { checkSpace = true } = {}) {
    const observed = get(target);
    const current = terminalBinding(observed, request, identify);
    need(!binding || Object.keys(current).every(key => current[key] === binding[key]), "Owned Herdr terminal was replaced");
    binding ??= current;
    need(!checkSpace || placement.space === undefined || observed.labels["herdr.space"] === placement.space,
      "Owned Herdr terminal is outside the resolved space");
    return observed;
  }
  function verifyAbsent(target) {
    try { get(target); }
    catch (error) {
      if (absent(error)) return;
      throw error;
    }
    throw new Error("Owned terminal still exists");
  }
  function read(observed = inspect(binding.address)) {
    const snapshot = query(["read", observed.address, "--lines", "100"]);
    need(typeof snapshot.text === "string", "Herdr transcript text is missing");
    evidence.transcript = snapshot.text;
    return snapshot.text;
  }
  async function until(observe, reason) {
    while (now() < deadline) {
      if (observe()) return;
      await pause(Math.min(250, Math.max(0, deadline - now())));
    }
    throw new Error(reason);
  }
  try {
    status();
    placement = regularSpace(request, get);
    verifyAbsent(request.name);
    launchAttempted = true;
    try {
      const launchReceipt = query(["run", "--bg", "--name", request.name, "--cwd", request.workspace.path,
        "--no-parent", "--no-notify", "--label", "attempt=" + request.attempt, ...placement.labelArgs, "--", ...request.launch]);
      need(launchReceipt?.first_message?.sent !== false, "Herdr Core initial message was not sent");
    } catch (error) {
      launchRejected = Number.isInteger(error.status) && error.status > 0;
      throw error;
    }
    inspect(request.name);
    evidence.binding = binding;
    persist(evidence);
    await until(() => {
      const observed = inspect(binding.address);
      if (request.direct && !liveRegularAgent(observed, request.agent)) return false;
      const transcript = read(observed);
      need(request.route !== "integrated" || !transcript.includes("Trust this folder?"),
        "Codex is waiting for worktree trust");
      return transcript.includes(request.readyMarker);
    }, "Agent startup deadline exceeded");
    const ready = inspect(binding.address);
    need(!request.direct || liveRegularAgent(ready, request.agent), "Core Driver agent changed before input");
    query(["send", binding.address, request.prompt]);
    const seconds = Math.max(1, Math.floor((deadline - now()) / 1000));
    inspect(binding.address);
    evidence.wait = query(["wait", binding.address, "--timeout", String(Math.min(seconds, 3))], 5000);
    await until(() => request.completed(read()), "Agent completion deadline exceeded");
    evidence.completed = true;
  } catch (error) {
    evidence.failure = error.message;
  } finally {
    finalizing = true;
    if (launchAttempted) {
      try {
        let observed;
        try { observed = inspect(binding?.address ?? request.name, { checkSpace: false }); }
        catch (error) { if (!absent(error) || !binding && !launchRejected) throw error; }
        if (observed) {
          evidence.binding = binding;
          let captureError;
          try { read(observed); persist(evidence); } catch (error) { captureError = error; }
          if (observed.state === "live") {
            inspect(binding.address, { checkSpace: false });
            query(["kill", binding.address]);
          }
          const settled = inspect(binding.address, { checkSpace: false });
          need(["finished", "exited", "failed", "killed"].includes(settled.state),
            "Herdr terminal did not settle");
          query(["rm", binding.address]);
          verifyAbsent(binding.address);
          if (captureError) evidence.failure ??= captureError.message;
        }
        evidence.terminalRemoved = true;
      } catch (error) {
        evidence.cleanupFailure = error.message;
      }
    } else evidence.terminalRemoved = true;
    try { persist(evidence); }
    catch (error) {
      evidence.persistenceFailure = "Could not retain final lifecycle evidence: " + error.message;
      evidence.failure ??= evidence.persistenceFailure;
    }
  }
  return evidence;
}

const aclScript = String.raw`
$ErrorActionPreference = 'Stop'
$acl = [IO.DirectoryInfo]::new($env:HERDR_RECORD_ROOT).GetAccessControl()
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$user = $identity.User.Value
$owners = @($user, $identity.Owner.Value)
$allow = @($user, $identity.Owner.Value, 'S-1-5-18', 'S-1-5-32-544')
$owner = $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value
if ($owner -notin $owners) { throw 'Private Herdr directory owner differs' }
foreach ($rule in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
  if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $allow) {
    throw 'Herdr evidence directory permits another principal'
  }
}
`;

function privateDirectory(file, pwsh) {
  const result = directory(file);
  const env = { ...process.env, HERDR_RECORD_ROOT: result.path };
  if (process.env.SystemRoot && path.isAbsolute(process.env.SystemRoot)) {
    env.PSModulePath = path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "Modules");
  }
  run([pwsh, "-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", aclScript], { env });
  return result;
}

function executable(name) {
  const resolved = lookupExecutable(name, {
    PATH: windowsEnv(process.env, "PATH"), PATHEXT: windowsEnv(process.env, "PATHEXT"),
  }, "win32");
  need(/\.exe$/i.test(resolved), "Expected a native Windows executable");
  return realpathSync(resolved);
}

function readRegularBytes(file, maxBytes) {
  return readBytes(file, maxBytes);
}

function writeJson(file, record) {
  publishBytes(file, Buffer.from(JSON.stringify(record) + "\n"));
}

function replaceJson(file, record) {
  publishBytes(file, Buffer.from(JSON.stringify(record) + "\n"), { replace: true });
}

function readJson(file) {
  return JSON.parse(readRegularBytes(file, 64 * 1024).toString("utf8"));
}

function cleanWindowsEnvironment(env, home) {
  const result = {};
  for (const name of ["SystemRoot", "windir", "PATH", "PATHEXT", "ComSpec", "SystemDrive",
    "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS", "OS"]) {
    const value = windowsEnv(env, name);
    if (value) Object.defineProperty(result, name, { value, enumerable: true, writable: true });
  }
  const roaming = path.join(home, "roaming");
  const local = path.join(home, "local");
  const temp = path.join(home, "temp");
  const config = path.join(home, "config");
  for (const file of [home, roaming, local, temp, config]) mkdirSync(file);
  return { ...result, HOME: home, USERPROFILE: home, HOMEDRIVE: path.parse(home).root.slice(0, 2),
    HOMEPATH: home.slice(2), APPDATA: roaming, LOCALAPPDATA: local, TEMP: temp, TMP: temp,
    XDG_CONFIG_HOME: config, XDG_DATA_HOME: local, XDG_CACHE_HOME: temp,
    GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(home, "empty-gitconfig"),
    GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.longpaths",
    GIT_CONFIG_VALUE_0: "true" };
}

function repoCommand(git, cwd, args, env = process.env) {
  return run([git, "-C", cwd, ...args], { env, ms: 60000 });
}

function bindRegular(request, git, records) {
  const workspace = directory(request.worktree);
  need(!inside(workspace.path, records) && !inside(records, workspace.path),
    "Regular records and the approved linked worktree must be separate");
  need(repoCommand(git, workspace.path, ["rev-parse", "--show-toplevel"]).replaceAll("/", "\\").toLowerCase() ===
    workspace.path.toLowerCase(), "Regular root differs from Git's worktree");
  need(lstatSync(path.join(workspace.path, ".git")).isFile() &&
    repoCommand(git, workspace.path, ["rev-parse", "--absolute-git-dir"]) !==
    repoCommand(git, workspace.path, ["rev-parse", "--path-format=absolute", "--git-common-dir"]),
    "Regular execution needs a registered linked worktree");
  const inventory = repoCommand(git, workspace.path, ["worktree", "list", "--porcelain", "-z"]);
  const entry = inventory.split("\0\0").map(record => record.split("\0")).find(([first]) =>
    first?.startsWith("worktree ") &&
    first.slice(9).replaceAll("/", "\\").toLowerCase() === workspace.path.toLowerCase());
  need(entry?.includes("HEAD " + request.head) && !entry.some(field => /^(?:locked|prunable)\b/.test(field)),
    "Regular linked worktree registration differs");
  need(repoCommand(git, workspace.path, ["rev-parse", "HEAD"]) === request.head,
    "Regular worktree HEAD differs from the grant");
  return workspace;
}

function createTestWorkspace(request, git, scratch, env) {
  const source = directory(request.source).path;
  need(!inside(source, scratch) && !inside(scratch, source), "Scratch and source must be separate");
  const target = path.join(scratch, "worktree");
  run([git, "-c", "core.hooksPath=" + path.join(scratch, "no-hooks"), "clone",
    "--no-local", "--no-checkout", "--no-tags", "--", source, target], { env, ms: 60000 });
  repoCommand(git, target, ["-c", "core.hooksPath=" + path.join(scratch, "no-hooks"),
    "checkout", "--detach", request.head], env);
  repoCommand(git, target, ["remote", "remove", "origin"], env);
  return directory(target);
}

function testEnvironment(env, scratch) {
  const codex = path.join(env.USERPROFILE, "codex");
  const claude = path.join(env.USERPROFILE, "claude");
  mkdirSync(codex);
  mkdirSync(claude);
  return { ...env, CODEX_HOME: codex, CLAUDE_CONFIG_DIR: claude,
    OPENSPEC_DELIVERY_RECORDS_ROOT: path.join(scratch, "delivery-records"),
    OPENSPEC_DELIVERY_CACHE_ROOT: path.join(scratch, "delivery-cache") };
}

function stageTestAuth(request, env, pwsh, records) {
  const profile = privateDirectory(path.join(records, "test-auth", request.agent), pwsh).path;
  const [file, dest] = request.agent === "codex" ? ["auth.json", env.CODEX_HOME] :
    [".credentials.json", env.CLAUDE_CONFIG_DIR];
  publishBytes(path.join(dest, file), readBytes(path.join(profile, file), outputLimit));
}

function runtimeEnv(env) {
  const copy = { ...env };
  for (const name of Object.keys(copy)) {
    if (/^(?:HC_TERMINAL_.*|HC_SCOPE|HERDR_.*)$/i.test(name)) Reflect.deleteProperty(copy, name);
  }
  return copy;
}

function unavailable(error) {
  return error.status === 5 && /"kind"\s*:\s*"unavailable"/.test(String(error.stderr));
}

function startScratchCore(hc, env, ambient, diagnostic) {
  const call = (args, ms) => run([hc, ...args], { env, ms, diagnostic });
  try {
    json(call, ["server", "status"], 5000);
    throw new Error("Scratch Herdr session already exists");
  } catch (error) {
    if (!unavailable(error)) throw error;
  }
  json(call, ["server", "start"], 15000);
  const status = json(call, ["server", "status"], 5000);
  need(coreIdPattern.test(status.core?.id) && status.core.id !== ambient.core?.id &&
    status.version === coreVersion, "Scratch Core identity does not prove separation");
  return { call, id: status.core.id };
}

function stopScratchCore(core) {
  const status = json(core.call, ["server", "status"], 5000);
  need(status.core?.id === core.id && status.version === coreVersion &&
    json(core.call, ["ls", "--all"], 5000).terminals?.length === 0,
    "Scratch Core custody was lost or contains a terminal");
  json(core.call, ["server", "stop"], 10000);
  try {
    json(core.call, ["server", "status"], 5000);
    throw new Error("Scratch Core still reachable");
  } catch (error) {
    if (!unavailable(error)) throw error;
  }
}

export function invocation(request, exe, custody) {
  const options = request.args ?? [];
  need(Array.isArray(options) && options.length <= 32 &&
    options.every(value => typeof value === "string" && value.length <= 512 && !control.test(value)),
    "Invalid agent argument list");
  need(request.profile !== "test" || options.length === 0, "Test launch arguments are fixed");
  if (request.probe) return { route: "probe", argv: [exe, "--version"] };
  if (request.agent === "codex") {
    const codexOptions = codexArguments(options, custody);
    if (request.profile === "regular" && request.route === "plain") {
      const sandboxOverride = codexOptions.some(option => {
        const setting = option.replace(/^(?:-c=?|--config=)/, "");
        return /^(?:-s|--sandbox(?:=|$))/.test(option) ||
          /^\s*(?:sandbox_mode|(?:sandbox_workspace_write\.)?writable_roots)\s*(?:=|$)/.test(setting);
      });
      need(!sandboxOverride, "Regular plain Codex runs require the fixed read-only sandbox");
    }
    const locked = request.profile === "test" ?
      ["-c", 'cli_auth_credentials_store="file"', "-s", "read-only", "-a", "never",
        "--disable", "shell_tool", "--disable", "hooks"] : [];
    const argv = [exe, "--no-daemon", "-c", "tui.notifications=false", ...locked, ...codexOptions];
    if (request.route === "plain") {
      const readOnly = request.profile === "regular" ? ["-s", "read-only", "-a", "never",
        "--disable", "shell_tool", "--disable", "hooks"] : [];
      return { route: "plain", argv: [...argv, ...readOnly, "exec", "--ephemeral",
        "--ignore-user-config", "--ignore-rules", "-"] };
    }
    return { route: "integrated", argv };
  }
  if (request.agent === "claude" && request.route === "plain") {
    return { route: "plain", argv: [exe, "-p", "--no-session-persistence", "--tools", "",
      "--setting-sources", "user", ...(request.profile === "test" ? ["--strict-mcp-config"] : []), ...options] };
  }
  need(request.profile === "regular", "This agent route has no isolated test launch contract");
  return { route: "terminal", argv: [exe, ...options] };
}

function validateRequest(request, profile) {
  const mode = validateCorePrompt(request, profile);
  if (mode === "stdin" || mode === "private-brief") driverBriefDirectory({ recordsRoot: process.env.OPENSPEC_DELIVERY_RECORDS_ROOT,
    change: request.change, request: request.requestId });
  return mode;
}

async function execute(request) {
  const profile = selectCoreProfile(request, process.platform, process.env);
  const promptMode = validateRequest(request, profile);
  const pwsh = executable("pwsh");
  const powershellVersion = run([pwsh, "-NoProfile", "-Version"]);
  need(/^PowerShell 7\./.test(powershellVersion), "Windows Herdr requires PowerShell 7");
  const git = executable("git");
  const hc = executable("hc");
  const exe = executable(request.agent);
  const records = privateDirectory(request.evidenceRoot, pwsh).path;
  const launchEnv = runtimeEnv(process.env);
  const callerId = profile === "regular" ? windowsEnv(process.env, "HC_TERMINAL_ID") : undefined;
  if (profile === "regular") {
    for (const key of ["HC_SCOPE", "HC_TERMINAL_SOCKET"]) {
      const value = windowsEnv(process.env, key);
      if (value) launchEnv[key] = value;
    }
  }
  const diagnostics = [];
  const diagnostic = (command, stderr) => {
    if (diagnostics.length < 24) diagnostics.push({ command, stderr });
  };
  const ambientCall = (args, ms) => run([hc, ...args], { env: launchEnv, ms, diagnostic });
  need(ambientCall(["--version"]) === `hc ${coreVersion}`, "Herdr Core client version is unqualified");
  const ambient = json(ambientCall, ["server", "status"], 5000);
  need(ambient.version === coreVersion && coreIdPattern.test(ambient.core?.id) &&
    ambient.core.id === request.coreId, "Approved Core runtime and attached identity differ");
  const attempt = randomUUID();
  const evidenceFile = path.join(records, attempt + ".json");
  const scratchRoot = profile === "test" ? privateDirectory(request.scratchRoot, pwsh).path : records;
  const scratch = path.join(scratchRoot, attempt);
  const boundWorktree = profile === "regular" ? bindRegular(request, git, records) : null;
  const recordsRoot = process.env.OPENSPEC_DELIVERY_RECORDS_ROOT;
  const privateRoots = [records, recordsRoot, process.env.OPENSPEC_DELIVERY_CONFIG_ROOT,
    process.env.APPDATA && path.join(process.env.APPDATA, "openspec-delivery"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "openspec-delivery"),
    process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex")].filter(Boolean);
  const custody = { cwd: boundWorktree?.path ?? scratch, privateRoots, canonicalize: canonicalLocation };
  const agent = invocation(request, exe, custody);
  const direct = profile === "regular" && ["integrated", "terminal"].includes(agent.route);
  need(profile !== "regular" || agent.route === "plain" || request.requireHandover === true,
    "Regular integrated or terminal agents require an attempt-bound handover");
  let handoverParent;
  if (request.grantHandoverWrite) {
    need(agent.route === "integrated", "Supplemental handover write access is for integrated Codex");
    handoverParent = privateDirectory(request.handoverWriteRoot, pwsh);
    codexArguments(["--add-dir", handoverParent.path], custody);
  }
  const promptSource = request.promptFile === undefined ? undefined : regularFile(request.promptFile, 32 * 1024);
  need(!promptSource || inside(records, promptSource), "Prompt file is outside the private evidence root");
  verifyPlanningTransport(promptSource ? readBytes(promptSource, 32 * 1024) : request.prompt, { ...request, recordsRoot });
  const instruction = path.join(scratch, "instruction.txt");
  need(promptMode !== "stdin" || Buffer.byteLength(request.prompt) <= 32 * 1024,
    "Plain prompt exceeds the private instruction limit");
  const brief = promptMode === "stdin" || promptMode === "private-brief" ? storeDriverBrief(request.prompt, {
    recordsRoot, change: request.change, request: request.requestId, quoting: "powershell",
    verifyWindows: directory => Boolean(privateDirectory(directory, pwsh)),
  }) : null;
  const instructionSource = promptMode === "stdin" ? brief.file : promptSource;
  const plainPromptFile = agent.route === "plain" && instructionSource ? instruction : undefined;
  const prompt = brief?.pointer ?? (plainPromptFile ? "HERDR-START-" + attempt :
    request.prompt ?? "Read and follow the private instruction file at " + JSON.stringify(instruction));
  need(prompt.length > 0 && prompt.length <= 500 && !control.test(prompt) &&
    !prompt.includes(request.completion), "Prompt must be 1–500 literal characters with an independent completion marker");
  const readyMarker = ["plain", "probe"].includes(agent.route) ? "HERDR-READY-" + attempt : request.readyText;
  need(typeof readyMarker === "string" && readyMarker.length > 0 && readyMarker.length <= 120 &&
    !control.test(readyMarker), "Supply a pinned agent startup indicator");
  mkdirSync(scratch);
  const scratchIdentity = directory(scratch);
  let scratchCore;
  let coreStartAttempted = false;
  let lifecycleStarted = false;
  let evidence;
  const persist = result => replaceJson(evidenceFile, result);
  try {
    let env = launchEnv;
    let workspace = boundWorktree;
    if (profile === "test") {
      env = cleanWindowsEnvironment(process.env, path.join(scratch, "home"));
      env = testEnvironment(env, scratch);
      mkdirSync(env.OPENSPEC_DELIVERY_RECORDS_ROOT);
      mkdirSync(env.OPENSPEC_DELIVERY_CACHE_ROOT);
      env.HC_SESSION = "isolated-" + attempt;
    }
    const agentVersion = run([exe, "--version"], { cwd: workspace?.path ?? scratch, env });
    need(request.agentVersion === undefined || agentVersion === request.agentVersion, "Agent version changed");
    if (profile === "test") {
      workspace = createTestWorkspace(request, git, scratch, env);
      if (!request.probe) stageTestAuth(request, env, pwsh, records);
    }
    const bytes = instructionSource && readBytes(instructionSource, 32 * 1024);
    verifyPlanningTransport(bytes || request.prompt, { ...request, recordsRoot });
    if (instructionSource) publishBytes(instruction, bytes);
    const manifest = path.join(scratch, "launch.json");
    const childExit = path.join(scratch, "exit.json");
    const childPid = path.join(scratch, "process.json");
    const handoverRoot = handoverParent ? path.join(handoverParent.path, attempt) :
      request.requireHandover ? path.join(scratch, "handover") : undefined;
    const handover = handoverRoot ? path.join(handoverRoot, "result.json") : undefined;
    if (handoverParent) {
      need(privateDirectory(handoverParent.path, pwsh).id === handoverParent.id,
        "Supplemental handover custody changed");
    }
    if (handoverRoot) mkdirSync(handoverRoot);
    const handoverIdentity = handoverRoot ? directory(handoverRoot) : undefined;
    if (handoverParent) agent.argv.push("--add-dir", handoverRoot);
    const completion = request.probe ? "HERDR-RECEIVED-" + attempt : request.completion;
    let launch = agent.argv;
    let launchPrompt = prompt;
    if (direct) {
      // Core starts the foreground program in its own environment. Give the
      // receiver the attempt binding in the same private request as the task.
      const envelope = path.join(scratch, "driver-request.txt");
      const receipt = JSON.stringify({ attempt, head: request.head, state: "completed" });
      const header = "Follow the authorized instruction below. After completion, use the authorized receiver to " +
        `atomically record ${receipt} at ${JSON.stringify(handover)}.\n\nAuthorized instruction:\n`;
      publishBytes(envelope, Buffer.concat([Buffer.from(header), bytes || Buffer.from(request.prompt)]));
      launchPrompt = "Read and follow the private Driver request at " + JSON.stringify(envelope);
      need(launchPrompt.length <= 500 && !control.test(launchPrompt) && !launchPrompt.includes(request.completion),
        "Private Driver request pointer exceeds the literal transport limits");
    } else {
      writeJson(manifest, { argv: agent.argv, cwd: workspace.path, head: request.head, env: profile === "test" ? env : null,
        route: agent.route, readyMarker, attempt, childExit, childPid, handover, probe: request.probe,
        promptFile: plainPromptFile, promptTrigger: plainPromptFile ? prompt : undefined });
      launch = [process.execPath, script, "--child", manifest];
    }
    if (profile === "test") {
      coreStartAttempted = true;
      scratchCore = startScratchCore(hc, env, ambient, diagnostic);
    }
    lifecycleStarted = true;
    evidence = await runCoreLifecycle({
      ...request, ...agent, attempt, workspace, prompt: launchPrompt, readyMarker, launch, direct, callerId,
      name: "herdr-" + attempt.replaceAll("-", "").slice(0, 20),
      coreId: scratchCore?.id ?? ambient.core.id,
      powershellVersion,
      windowsVersion: os.release(),
      agentVersion,
      completed: transcript => {
        need(!handoverRoot || directory(handoverRoot).id === handoverIdentity.id, "Handover directory changed");
        return observeAgentCompletion({
          profile, route: agent.route, attempt, head: request.head, marker: completion,
          requireHandover: request.requireHandover,
        }, transcript, handover && lstatSync(handover, { throwIfNoEntry: false }) ? readJson(handover) : null,
        agent.route === "plain" && lstatSync(childExit, { throwIfNoEntry: false }) ? readJson(childExit) : null);
      },
    }, { call: scratchCore?.call ?? ambientCall, persist });
    if (request.probe) evidence.probe = request.probe;
    if (lstatSync(childExit, { throwIfNoEntry: false })) evidence.exit = readJson(childExit);
    if (handover && evidence.completed) evidence.handover = readJson(handover);
    if ((direct && evidence.binding) || lstatSync(childPid, { throwIfNoEntry: false })) {
      evidence.process = direct ? { attempt, pid: evidence.binding.pid } : readJson(childPid);
      need(evidence.process.attempt === attempt && Number.isSafeInteger(evidence.process.pid) &&
        evidence.process.pid > 0, "Agent process evidence differs");
      if (evidence.terminalRemoved) {
        try { process.kill(evidence.process.pid, 0); }
        catch (error) {
          if (error.code !== "ESRCH") throw error;
          evidence.processSettled = true;
        }
        if (!evidence.processSettled) evidence.cleanupFailure = "Agent process still exists after terminal removal";
      }
    }
  } catch (error) {
    if (evidence) evidence.cleanupFailure ??= error.message;
    else evidence = { attempt, profile, failure: error.message,
      terminalRemoved: !lifecycleStarted && (!coreStartAttempted || Boolean(scratchCore)) };
  } finally {
    const canRetire = evidence.terminalRemoved && !evidence.cleanupFailure && (!coreStartAttempted || scratchCore);
    if (canRetire) {
      try {
        if (scratchCore) stopScratchCore(scratchCore);
        const owned = directory(scratch);
        need(owned.id === scratchIdentity.id && owned.path === path.join(scratchRoot, attempt) &&
          privateDirectory(scratchRoot, pwsh).path === scratchRoot,
          "Scratch custody changed");
        rmSync(owned.path, { recursive: true, force: false });
        evidence.scratchRemoved = true;
      } catch (error) { evidence.cleanupFailure ??= error.message; }
    }
    if (!evidence.scratchRemoved) evidence.quarantinedScratch = scratch;
    try { persist({ ...evidence, diagnostics }); }
    catch (error) { evidence.failure ??= "Could not retain final attempt evidence: " + error.message; }
  }
  return { evidenceFile, ok: evidence.completed === true && evidence.terminalRemoved === true &&
    evidence.scratchRemoved === true && !evidence.failure && !evidence.cleanupFailure,
  failure: evidence.failure, cleanupFailure: evidence.cleanupFailure };
}

async function child(manifest) {
  const config = readJson(manifest);
  need(directory(process.cwd()).id === directory(config.cwd).id, "Child worktree differs");
  const env = { ...(config.env ?? process.env), HERDR_RUN_ATTEMPT: config.attempt, HERDR_RUN_HEAD: config.head,
    ...(config.handover ? { HERDR_RUN_HANDOVER: config.handover } : {}) };
  let code;
  if (["plain", "probe"].includes(config.route)) {
    if (config.probe) {
      console.log(run(config.argv, { cwd: config.cwd, env }));
      console.log("HERDR-ISOLATION " + JSON.stringify({
        session: env.HC_SESSION, cwd: config.cwd, codex: env.CODEX_HOME, claude: env.CLAUDE_CONFIG_DIR,
        records: env.OPENSPEC_DELIVERY_RECORDS_ROOT, cache: env.OPENSPEC_DELIVERY_CACHE_ROOT,
      }));
    }
    const lines = createInterface({ input: process.stdin, terminal: false });
    const input = lines[Symbol.asyncIterator]();
    console.log(config.readyMarker);
    const line = await input.next();
    lines.close();
    need(!line.done && line.value.length <= 500 && !control.test(line.value), "Invalid literal input");
    if (config.probe) {
      console.log("HERDR-LITERAL:" + line.value);
      if (config.probe === "timeout") await delay(700000);
      console.log("HERDR-RECEIVED-" + config.attempt);
      code = 0;
    } else {
      let payload = line.value + "\n";
      if (config.promptFile) {
        need(line.value === (config.promptTrigger ?? "HERDR-START-" + config.attempt) &&
          path.dirname(config.promptFile) === path.dirname(manifest), "Plain prompt file binding differs");
        payload = readRegularBytes(config.promptFile, 32 * 1024);
      }
      code = await launchChild(config, env, payload);
    }
  } else {
    code = await launchChild(config, env);
  }
  writeJson(config.childExit, { attempt: config.attempt, code });
  process.exitCode = code ?? 1;
}

function launchChild(config, env, input) {
  return new Promise((resolve, reject) => {
    const agent = spawn(config.argv[0], config.argv.slice(1), {
      cwd: config.cwd, env, stdio: input === undefined ? "inherit" : ["pipe", "inherit", "inherit"],
      windowsHide: true,
    });
    agent.once("error", reject);
    agent.once("exit", resolve);
    agent.once("spawn", () => {
      try { writeJson(config.childPid, { attempt: config.attempt, pid: agent.pid }); }
      catch (error) { reject(error); }
    });
    if (input !== undefined) {
      agent.stdin.once("error", reject);
      agent.stdin.end(input);
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  try {
    if (process.argv[2] === "--child" && process.argv.length === 4) await child(process.argv[3]);
    else {
      need(process.argv[2] === "--request" && process.argv.length === 4, "Usage: herdr-windows-run.mjs --request <private JSON>");
      const result = await execute(readJson(process.argv[3]));
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
