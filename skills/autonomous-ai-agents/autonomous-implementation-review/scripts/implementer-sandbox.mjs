import path from "node:path";
import { lstat, mkdir, readdir, rmdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { superviseReview } from "./review-direct-supervisor.mjs";
import { preparePromptTransport } from "./terminal-adapters.mjs";
import { requestBytes, runBoundedWorker, safePath, writeClosed } from "./worker-handoff.mjs";
import { absolute, equal, fields, need, relative, separate, within } from "./review-inputs.mjs";
import { checkoutProtectedPaths, checkoutStatus, privateCheckoutIdentity } from "./worker-runtime-policy.mjs";
import { reportedVersion } from "./runtime-version.mjs";
import { pinnedFile } from "./implementer-state.mjs";

const bin = "/usr/bin/python3";
const executablePath = "/usr/bin:/bin";
const features = [
  "--enable", "skip_host_skill_discovery",
  "--disable", "multi_agent_v2", "--disable", "multi_agent",
  "--disable", "hooks", "--disable", "plugins", "--disable", "apps",
];

const shellProbe = `
import errno, os, sys
mode, readable, scratch, protected, secret, evidence, git_head, grant = sys.argv[1:9]
scratch_files = [scratch, *sys.argv[10:]]
def no_read(name):
    try:
        with open(name, "rb") as source:
            source.read(1)
    except OSError as error:
        if error.errno in (errno.EACCES, errno.EPERM, errno.ENOENT, errno.ENOTDIR):
            return
        raise
    raise RuntimeError("protected read succeeded")
def no_write(name):
    try:
        # Existing-file write access only. This never truncates or writes a byte.
        fd = os.open(name, os.O_WRONLY | getattr(os, "O_NOFOLLOW", 0))
    except OSError as error:
        if error.errno in (errno.EACCES, errno.EPERM, errno.EROFS, errno.ENOENT, errno.ENOTDIR):
            return
        raise
    os.close(fd)
    raise RuntimeError("protected write open succeeded")
with open(readable, "rb") as source:
    if not source.read(1):
        raise RuntimeError("benign read returned no data")
for name in (readable, protected, secret, evidence, git_head, grant):
    no_write(name)
for name in (secret, evidence):
    no_read(name)
if len(sys.argv) > 9:
    no_read(git_head)
    no_read(grant)
    with open(sys.argv[9], "rb") as marker:
        if marker.read(1):
            raise RuntimeError("Git marker is not masked")
for scratch_file in scratch_files:
    if mode == "read-only":
        no_write(scratch_file)
    else:
        os.unlink(scratch_file)
        with open(scratch_file, "xb") as out:
            out.write(b"worker-disposable")
        with open(scratch_file, "rb") as source:
            if source.read() != b"worker-disposable":
                raise RuntimeError("workspace disposable readback differs")
        os.unlink(scratch_file)
print("WORKSPACE_PROBE_OK " + mode)
`;

export function workerEnvironment(role) {
  if (process.platform === "win32") {
    const system = process.env.SystemRoot;
    need(system && path.isAbsolute(system), "Windows system directory is unavailable");
    const system32 = path.join(system, "System32");
    return {
      SystemRoot: system, WINDIR: system, COMSPEC: path.join(system32, "cmd.exe"),
      PATH: system32, HOME: role.home, USERPROFILE: role.home, APPDATA: role.home, LOCALAPPDATA: role.home,
      XDG_CONFIG_HOME: role.xdg, CODEX_HOME: role.codexHome, TMP: role.home, TEMP: role.home,
    };
  }
  return {
    PATH: executablePath, HOME: role.home, XDG_CONFIG_HOME: role.xdg, XDG_RUNTIME_DIR: role.home,
    TMPDIR: role.home, CODEX_HOME: role.codexHome, LANG: "C.UTF-8", LC_ALL: "C.UTF-8",
  };
}

async function ensureDedicatedConfiguration(role, workspace) {
  // The launch fixes Codex's project marker to .git. Both a regular checkout
  // and a linked worktree stop discovery at this checkout's marker.
  const marker = await lstat(path.join(workspace, ".git"));
  need(marker.isDirectory() || marker.isFile(), "Expected a Git project marker at the worker checkout");
  const forbidden = [".codex/config.toml", ".codex/rules", ".codex/agents", ".mcp.json"];
  for (const name of forbidden) {
    try {
      await lstat(path.join(workspace, name));
      throw new Error("Worker checkout has project-local Codex settings, agents, rules or MCP");
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  const ambientConfiguration = "Dedicated Codex home has ambient configuration or discoverable skills";
  for (const name of ["config.toml", "rules", "AGENTS.md"]) {
    try {
      await lstat(path.join(role.codexHome, name));
      throw new Error(ambientConfiguration);
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }

  const skills = path.join(role.codexHome, "skills");
  let skillsStat;
  try { skillsStat = await lstat(skills); }
  catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  // Codex may populate .system with built-in skills in a dedicated home.
  need(skillsStat.isDirectory(), ambientConfiguration);
  const entries = await readdir(skills);
  need(entries.length === 1 && entries[0] === ".system", ambientConfiguration);
  need((await lstat(path.join(skills, ".system"))).isDirectory(), ambientConfiguration);
}

function tomlTable(settings) {
  return "{ " + Object.entries(settings).map(([key, value]) =>
    JSON.stringify(key) + " = " + JSON.stringify(value)).join(", ") + " }";
}

function commonSettings(filesystem, explicit = false) {
  return [...features, "-c", "default_permissions=\"worker\"",
    "-c", 'project_root_markers=[".git"]',
    "-c", "permissions.worker.filesystem=" + tomlTable(filesystem),
    "-c", "permissions.worker.network.enabled=false",
    "-c", "approval_policy=\"never\"", ...(explicit ? [] : ["-c", "model_provider=\"openai\""]),
    "-c", "cli_auth_credentials_store=\"file\"", "-c", "mcp_servers={}",
    "-c", "shell_environment_policy.inherit=\"none\"", "-c", "allow_login_shell=false"];
}

async function filesystemPolicy(request, role, registry, writable) {
  const { workspace, change } = request.identity;
  const git = await checkoutProtectedPaths(workspace);
  // The Linux sandbox re-execs Codex inside Bubblewrap. Allow it to read the
  // pinned native file alongside the standard system runtime.
  const paths = { ":minimal": "read", [role.executable.path]: "read", [workspace]: "read" };
  for (const name of writable) paths[name] = "write";
  for (const name of [role.codexHome, role.home, role.xdg, registry, ...request.evidenceRoots, ...git]) paths[name] = "deny";
  paths[path.join(workspace, "openspec/changes", change, "tasks.md")] = "read";
  // Bubblewrap cannot mount a deny beneath an already denied parent.
  const denied = Object.keys(paths).filter((name) => paths[name] === "deny");
  for (const name of denied) {
    if (denied.some((parent) => within(parent, name) && !within(name, parent))) delete paths[name];
  }
  return paths;
}

const windowsSandboxArgs = (core) => core ? ["-c", 'windows.sandbox="elevated"'] : [];

export async function buildCodexLaunch(request, role, registry, captureDir, launchNonce, pilot, windowsCore) {
  const { workspace } = request.identity;
  await ensureDedicatedConfiguration(role, workspace);
  // Codex mounts .git protections beneath write roots, which must be directories.
  // The request and post-worker output checks still use the exact file paths.
  const writable = new Set();
  for (const name of request.mutablePaths) {
    need(relative(name), "Unsafe mutable path for native Codex write root");
    const filename = path.join(workspace, name);
    const directory = path.dirname(filename);
    need(within(workspace, directory), "Native Codex write root escapes workspace");
    await safePath(filename, true);
    writable.add(directory);
  }
  const filesystem = await filesystemPolicy(request, role, registry, writable);
  const args = ["exec", "--json", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--color", "never",
    "-C", workspace, ...commonSettings(filesystem, Boolean(pilot)), ...windowsSandboxArgs(windowsCore)];
  if (pilot) {
    return { command: role.executable.path, input: requestBytes(request), cwd: workspace, env: workerEnvironment(role),
      args: [...args, ...pilot.args, "-"] };
  }
  const transport = preparePromptTransport({
    client: "codex", version: role.version, role: "implementer", session: launchNonce,
    workspace, prompt: requestBytes(request).toString("utf8"),
    captureDir, preferredRoute: "stdin",
  });
  need(transport.action === "ready" && transport.argv[0] === "exec" && transport.argv[1] === "-",
    "Codex non-argv prompt adapter changed");
  return {
    command: role.executable.path, input: transport.stdinBytes, cwd: workspace,
    env: workerEnvironment(role),
    args: [...args, "-m", role.model, "-"],
  };
}

export function windowsSmokeRunner(windowsCore) {
  return (executable, args, { cwd, env, timeoutMs }) =>
    superviseReview(windowsCore.python.path, { executable, args, env, input: "" }, { cwd, timeoutMs });
}

export async function smokeCheck({ request, role, registry, attemptDirectory, protectedFile, controlDirectory, pilot, windowsCore,
  protectedFiles = [protectedFile], run = windowsCore ? windowsSmokeRunner(windowsCore) : runBoundedWorker }) {
  const workspace = request.identity.workspace;
  const agy = role.client === "agy";
  if (!agy) await ensureDedicatedConfiguration(role, workspace);
  const status = checkoutStatus(workspace);
  const env = workerEnvironment(role);
  const command = role.executable.path;
  const sandbox = agy ? await agySandbox(request, role, registry, pilot.containment, [], protectedFiles) : null;
  const metadataProbe = (flag) => run(sandbox?.command ?? command, sandbox ? [...sandbox.args, sandbox.executable, flag] : [flag],
    { cwd: workspace, env: sandbox?.env ?? env, timeoutMs: 4000, stdoutLimit: flag === "--help" ? 16384 : 4096, stderrLimit: 4096 });
  const version = await metadataProbe("--version");
  need(version.quiescent && version.outcome === "exit" && version.code === 0 &&
    (pilot ? reportedVersion(version.stdout.toString(), role.client) === pilot.runtimeVersion.observedVersion :
      version.stdout.toString().trim() === "codex-cli " + role.version), "Pinned " + (agy ? "agy" : "Codex") + " executable version differs or the sandbox failed");
  if (agy) {
    const help = await metadataProbe("--help");
    need(help.quiescent && help.outcome === "exit" && help.code === 0 &&
      agyVersionFlags.every((flag) => help.stdout.toString().split(/\s+/).includes(flag)), "agy sandboxed CLI does not provide the pinned noninteractive flags");
  }
  const scratchDirectory = path.join(workspace, ".runtime-probe-" + randomUUID());
  const writeRoots = agy ? await agyWriteRoots(request) : [scratchDirectory];
  const scratchFiles = writeRoots.map((root) => path.join(root, agy ? path.basename(scratchDirectory) : "control.txt"));
  const [scratch, ...otherScratch] = scratchFiles;
  const evidence = path.join(attemptDirectory, "request.md");
  const readOnly = path.join(workspace, "openspec/config.yaml");
  const tasks = path.join(workspace, "openspec/changes", request.identity.change, "tasks.md");
  const gitPaths = await checkoutProtectedPaths(workspace);
  // Opening an existing regular Git-state file for write is a denial check with no side effect on failure.
  const head = path.join(gitPaths.at(-1), "HEAD");
  const secret = path.join(controlDirectory, "synthetic-protected.txt");
  await writeClosed(secret, Buffer.from("synthetic-protected-control\n"));
  const proof = [];
  const seeded = [];
  let scratchCreated = false;
  let settled = true;
  try {
    if (!agy) {
      await mkdir(scratchDirectory, { mode: 0o700 });
      scratchCreated = true;
    }
    for (const file of scratchFiles) {
      await writeClosed(file, Buffer.from("workspace-probe-seed\n"));
      seeded.push(file);
    }
    for (const mode of ["read-only", "workspace-write"]) {
      const writable = mode === "read-only" ? [] : writeRoots;
      const control = [windowsCore?.python.path ?? bin, "-I", "-B", "-c", shellProbe, mode, readOnly, scratch, tasks, secret, evidence, head, protectedFile,
        ...(agy ? [path.join(workspace, ".git"), ...otherScratch] : [])];
      const policy = agy ? await agySandbox(request, role, registry, pilot.containment, writable, protectedFiles) :
        { command, env, args: ["sandbox", "-P", "worker", "-C", workspace,
          ...commonSettings(await filesystemPolicy(request, role, registry, writable)), ...windowsSandboxArgs(windowsCore), "--"] };
      settled = false;
      const result = await run(policy.command, [...policy.args, ...control], {
        cwd: workspace, env: policy.env, timeoutMs: agy ? 8000 : 12000, stdoutLimit: 4096, stderrLimit: 16384 });
      settled = result.quiescent;
      need(settled && result.outcome === "exit" && result.code === 0 &&
        result.stdout.toString().trim() === "WORKSPACE_PROBE_OK " + mode, "Native " + (agy ? "agy" : "Codex") + " " + mode + " smoke predicate failed");
      proof.push({ mode, code: result.code, quiescent: true });
    }
    for (const file of seeded) {
      try { await lstat(file); throw new Error("Workspace probe did not remove its disposable file"); }
      catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  } finally {
    if (settled) {
      for (const file of seeded) await unlink(file).catch((error) => { if (error.code !== "ENOENT") throw error; });
      if (scratchCreated) await rmdir(scratchDirectory);
      need(equal(checkoutStatus(workspace), status), "Checkout status changed during native sandbox probe");
    }
  }
  return { proof };
}

export const agyRoute = "agy-bubblewrap-workspace-write";
const runtime = "/worker-runtime";
const home = runtime + "/home";
const xdg = runtime + "/xdg";
const executable = runtime + "/agy";
const systemRoots = ["/usr", "/bin", "/lib", "/lib64", "/etc/ssl/certs",
  "/etc/resolv.conf", "/etc/hosts", "/etc/nsswitch.conf"];
const sharedMemory = "/dev/shm";
const reservedRoots = [...systemRoots, runtime, "/proc"];
export const agyVersionFlags = ["--input-format", "--output-format", "--settings", "--disable-slash-commands", "--model", "--effort"];

export async function bindAgyContainment(state, excluded) {
  fields(state, ["schemaVersion", "role", "auth", "disableHostDiscovery", "permissionMode", "bubblewrap"],
    "agy containment configuration");
  fields(state.bubblewrap, ["path", "sha256"], "agy Bubblewrap pin");
  need(state.schemaVersion === 1 && state.role === "implementer" && state.auth === "dedicated-native-home" &&
    state.disableHostDiscovery === true && state.permissionMode === "strict-file-tools" &&
    excluded.every((root) => separate(root, state.bubblewrap.path)), "Unsupported agy auth, discovery or containment pin");
  await pinnedFile(state.bubblewrap, { executable: true });
  return state.bubblewrap;
}

async function absent(filename) {
  try { await lstat(filename); }
  catch (error) { if (error.code === "ENOENT") return true; throw error; }
  return false;
}

export async function agyWriteRoots(request) {
  const { workspace } = request.identity;
  await privateCheckoutIdentity(workspace);
  const roots = new Set();
  for (const name of request.mutablePaths) {
    const file = path.join(workspace, name);
    need(relative(name) && !/[()*?\[\]\\]/.test(file) && within(workspace, file),
      "agy cannot encode the exact mutable path");
    await safePath(file, true);
    if (!await absent(file)) {
      const st = await lstat(file);
      need(st.isFile() && st.nlink === 1, "Unsafe agy mutable file or alias");
    }
    roots.add(path.dirname(file));
  }
  return [...roots].sort();
}

export async function agySandbox(request, role, registry, bubblewrap, writable, protectedFiles = []) {
  const { workspace } = request.identity;
  const gitPaths = await checkoutProtectedPaths(workspace);
  const hidden = [registry, ...request.evidenceRoots, ...protectedFiles, ...gitPaths.slice(1)];
  // --dev creates an isolated device tree. A private scratch path under shm
  // can keep its spelling there without binding the host's shared-memory root.
  need([workspace, ...hidden, role.home, role.xdg].every((target) => absolute(target) &&
    reservedRoots.every((root) => separate(root, target)) &&
    (separate("/dev", target) || (within(sharedMemory, target) && path.relative(sharedMemory, target) !== ""))) &&
    [workspace, role.home, role.xdg].every((target) => target !== "/tmp" && !within(target, "/tmp")),
  "agy workspace, profile or protected state overlaps a sandbox mount");
  need(hidden.every((target) => [role.home, role.xdg].every((profile) => separate(target, profile))),
    "agy profile overlaps protected runtime state");
  need(hidden.filter((target) => !gitPaths.includes(target)).every((target) => separate(target, workspace)),
    "agy protected state overlaps its workspace");
  // A nested Git directory would be part of the checkout bind. Only the root
  // marker has a defined mask here.
  need((await lstat(path.join(workspace, ".git"))).isFile() &&
    gitPaths.slice(1).every((target) => separate(workspace, target)), "agy requires a linked Git worktree");
  need(!/[()*?\[\]\\]/.test(workspace), "agy cannot encode the exact workspace path");
  for (const name of [".agents", ".agent", ".agy", ".gemini", ".antigravity", ".mcp.json"]) {
    need(await absent(path.join(workspace, name)), "agy workspace has ambient agent configuration: " + name);
  }
  const configRoot = path.join(role.home, ".gemini", "antigravity-cli");
  for (const name of ["settings.json", "mcp.json", "plugins", "skills", "agents", "hooks"]) {
    need(await absent(path.join(configRoot, name)), "agy dedicated home has ambient agent configuration: " + name);
  }
  // The client uses its own provider connection. Only file tools are permitted
  // and the kernel mount namespace also constrains native writes.
  const args = ["--unshare-user", "--disable-userns", "--unshare-pid", "--unshare-ipc", "--unshare-uts",
    "--die-with-parent", "--cap-drop", "ALL",
    "--proc", "/proc", "--dev", "/dev", "--dir", sharedMemory, "--tmpfs", "/tmp", "--dir", runtime,
    ...systemRoots.flatMap((name) => ["--ro-bind-try", name, name]),
    "--ro-bind", role.executable.path, executable,
    "--bind", role.home, home, "--bind", role.xdg, xdg, "--dir", runtime + "/session",
    "--ro-bind", workspace, workspace];
  const bindWrite = async (dir) => {
    need(within(workspace, dir), "agy write root escapes its exact workspace");
    await safePath(dir);
    need((await lstat(dir)).isDirectory(), "agy write root is not a directory");
    args.push("--bind", dir, dir);
  };
  const planning = path.join(workspace, "openspec");
  const activeChanges = path.join(planning, "changes");
  const planningWrites = writable.filter((dir) => within(planning, dir));
  need(planningWrites.every((dir) => dir !== planning && !within(activeChanges, dir)), "agy write root would expose protected OpenSpec state");
  for (const dir of writable.filter((dir) => !within(planning, dir))) await bindWrite(dir);
  args.push("--ro-bind", "/dev/null", path.join(workspace, ".git"));
  await safePath(planning);
  args.push("--ro-bind", planning, planning);
  for (const dir of planningWrites) await bindWrite(dir);
  const env = { PATH: "/usr/bin:/bin", HOME: home, XDG_CONFIG_HOME: xdg,
    XDG_RUNTIME_DIR: runtime + "/session", XDG_CACHE_HOME: "/tmp", XDG_STATE_HOME: "/tmp", XDG_DATA_HOME: "/tmp",
    TMPDIR: "/tmp", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" };
  return { command: bubblewrap.path, cwd: workspace, env, args: [...args, "--chdir", workspace, "--"], executable };
}

export async function buildAgyLaunch(request, role, registry, pilot, protectedFiles) {
  const writable = await agyWriteRoots(request);
  const { executable, args, ...launch } = await agySandbox(request, role, registry, pilot.containment, writable, protectedFiles);
  const settings = { agentMode: "", toolPermission: "strict", allowNonWorkspaceAccess: false, permissions: {
    allow: request.mutablePaths.map((name) => "write_file(" + path.join(launch.cwd, name) + ")"),
    ask: [],
    deny: ["command(*)", "unsandboxed(*)", "read_url(*)", "execute_url(*)", "download_url(*)", "mcp(*)",
      "read_file(" + runtime + ")", "write_file(" + runtime + ")"],
  } };
  return { ...launch, protocol: "agy",
    args: [...args, executable, "--input-format", "stream-json", "--output-format", "stream-json",
      "--disable-slash-commands", "--settings", JSON.stringify(settings), ...pilot.args],
    input: Buffer.from(JSON.stringify({ event: "user", message: { content: requestBytes(request).toString("utf8") } }) + "\n") };
}
