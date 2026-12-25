import { execFileSync, spawn } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { readFile, stat } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { qualifiedCoreVersion, resolveHerdr, socketIdentity, verifyExclusiveCoreTerminal } from "./herdr-pane-state.mjs";
import { equal, fields, git, hash, jsonBytes, need, parseStrictJson, separate, uuid } from "./review-inputs.mjs";
import { pinnedFile, readState, trustedJson, writeState } from "./implementer-state.mjs";
import { absolute } from "./role-config.mjs";
import { captureLimit, safePath } from "./worker-handoff.mjs";

const supervisor = fileURLToPath(new URL("./implementer-supervisor.py", import.meta.url));

function coreEnvironment(env, trustedPath) {
  const { SystemRoot, LOCALAPPDATA } = env;
  need(absolute(SystemRoot), "Windows system directory is unavailable or untrusted");
  need(absolute(LOCALAPPDATA) && trustedPath(LOCALAPPDATA) === LOCALAPPDATA,
    "Windows Core data directory is unavailable or untrusted");
  return { SystemRoot, WINDIR: SystemRoot, LOCALAPPDATA };
}

const runCore = (core, argv) => {
  const { SystemRoot, WINDIR, LOCALAPPDATA } = core.environment;
  const checkSocket = () => {
    if (core.socket) need(socketIdentity(core.socket) === core.socketId, "Original Core socket changed");
  };
  checkSocket();
  const result = execFileSync(core.executable.path, argv, {
    env: core.socket ? core.environment : { SystemRoot, WINDIR, LOCALAPPDATA }, timeout: 5000, maxBuffer: 128 * 1024,
    windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
  checkSocket();
  return result;
};
const coreJson = (run, core, argv) => parseStrictJson(run(core, [...argv, "--json"]));

export async function bindWindowsCore(entry, roles, runtimeSha256, registry, {
  platform = process.platform, env = process.env, trustedPath = trustedHostPath,
  readQualification = trustedJson, readGit = git, verifyPin = pinnedFile, run = runCore,
} = {}) {
  need(platform === "win32" && roles.roleAudit && roles.pair.implementer.client === "codex",
    "Windows Core requires native Windows and an independently bound Codex role");
  const core = await readQualification(entry.windowsCore);
  fields(core, ["schemaVersion", "kind", "runtimeSha256", "workspace", "worker", "qualification",
    "executable", "powershell", "python", "version", "coreId", "sandboxBackend", "supervisor"], "Windows Core qualification");
  const worker = roles.pair.implementer;
  const protectedRoots = [entry.request.identity.workspace, ...entry.request.evidenceRoots, registry,
    worker.home, worker.xdg, worker.codexHome];
  need(core.schemaVersion === 1 && core.kind === "windows-core-implementer-qualification" &&
    core.runtimeSha256 === runtimeSha256 && core.workspace === entry.request.identity.workspace && core.sandboxBackend === "elevated" &&
    equal(core.worker, worker.executable) && core.qualification === roles.roleAudit.implementer.qualificationSha256 &&
    typeof core.supervisor === "string" && core.supervisor.length > 0 &&
    ![entry.request.authority.authorSession, entry.request.authority.orchestrator].includes(core.supervisor) &&
    /^0\.1\.(?:2[3-9]|[3-9][0-9]|[1-9][0-9]{2,})$|^0\.(?:[2-9]|[1-9][0-9]+)\.\d+$|^[1-9]\d*\.\d+\.\d+$/.test(core.version) &&
    /^[a-f0-9]{32}$/.test(core.coreId) && protectedRoots.every((root) => separate(root, entry.windowsCore.path)),
  "Windows Core exact host, runtime, worktree or worker qualification differs");
  const [gitDirectory, commonDirectory] = readGit(core.workspace, "rev-parse", "--path-format=absolute",
    "--git-dir", "--git-common-dir").toString().trimEnd().split(/\r?\n/).map((name) => path.normalize(name));
  need(path.isAbsolute(gitDirectory) && path.isAbsolute(commonDirectory) &&
    path.relative(gitDirectory, commonDirectory) !== "", "Windows Core requires a linked Git worktree");
  const environment = coreEnvironment(env, trustedPath);
  const windowsPowerShell = path.join(environment.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  need(path.relative(windowsPowerShell, core.powershell.path) === "" &&
    trustedPath(windowsPowerShell) === core.powershell.path, "Qualification did not select Windows PowerShell");
  for (const [pin, name] of [[core.executable, "hc.exe"], [core.powershell, "powershell.exe"], [core.python, "python.exe"]]) {
    need(typeof pin?.path === "string" && path.basename(pin.path).toLowerCase() === name &&
      protectedRoots.every((root) => separate(root, pin.path)), "Core tool overlaps protected state or is not native");
    await verifyPin(pin, { executable: true });
  }
  const client = { ...core, environment };
  need(run(client, ["--version"]).toString().trim() === "hc " + core.version, "Pinned Core client version changed");
  const status = coreJson(run, client, ["server", "status"]);
  need(status.core?.id === core.coreId && status.version === core.version && Number.isSafeInteger(status.pid) && status.pid > 0 &&
    /^[a-f0-9]{32}$/.test(status.holder?.instance), "Pinned live Core server session unavailable");
  return { ...client, serverPid: status.pid, holder: status.holder.instance };
}

export async function bindPosixCore(entry, roles, runtimeSha256, registry, {
  platform = process.platform, env = process.env, trustedPath = trustedHostPath, identify = socketIdentity,
  identifyWorkspace = directoryIdentity,
  readQualification = trustedJson, readGit = git, verifyPin = pinnedFile, run = runCore,
} = {}) {
  const worker = roles.pair.implementer;
  need(platform === "linux" && roles.roleAudit && worker.client === "codex" && !entry.windowsCore,
    "POSIX Core requires independently qualified Linux Codex containment");
  const core = await readQualification(entry.posixCore);
  fields(core, ["schemaVersion", "kind", "runtimeSha256", "workspace", "worker", "qualification",
    "executable", "python", "version", "coreId", "socket", "socketId", "supervisor"], "POSIX Core qualification");
  const roots = [entry.request.identity.workspace, ...entry.request.evidenceRoots, registry,
    worker.home, worker.xdg, worker.codexHome];
  need(core.schemaVersion === 1 && core.kind === "posix-core-implementer-qualification" &&
    core.runtimeSha256 === runtimeSha256 && core.workspace === entry.request.identity.workspace &&
    equal(core.worker, worker.executable) && core.qualification === roles.roleAudit.implementer.qualificationSha256 &&
    typeof core.supervisor === "string" && core.supervisor.trim() &&
    ![entry.request.authority.authorSession, entry.request.authority.orchestrator].includes(core.supervisor) &&
    qualifiedCoreVersion(core.version) && /^[a-f0-9]{32}$/.test(core.coreId) &&
    core.socket === env.HC_TERMINAL_SOCKET && identify(core.socket) === core.socketId &&
    roots.every(root => separate(root, entry.posixCore.path) && separate(root, core.socket)),
  "POSIX Core qualification differs");
  const [worktree, common] = readGit(core.workspace, "rev-parse", "--path-format=absolute",
    "--git-dir", "--git-common-dir").toString().trimEnd().split("\n");
  need(path.isAbsolute(common) && path.isAbsolute(worktree) && path.relative(common, worktree) !== "",
    "POSIX Core requires a linked Git worktree");
  need(trustedPath(core.workspace) === core.workspace && identifyWorkspace(core.workspace).path === core.workspace,
    "Untrusted POSIX Core workspace");
  const executable = resolveHerdr("core", env, file => Boolean(trustedPath(file)), identify);
  need(trustedPath(executable) === core.executable.path && trustedPath("/usr/bin/python3") === core.python.path,
    "Original hc or python3 path changed");
  for (const pin of [core.executable, core.python]) {
    need(roots.every(root => separate(root, pin.path)), "Core tool overlaps protected state");
    await verifyPin(pin, { executable: true });
  }
  const environment = { HC_TERMINAL_SOCKET: core.socket, PATH: "/usr/bin:/bin",
    XDG_RUNTIME_DIR: path.dirname(path.dirname(core.socket)) };
  const client = { ...core, environment };
  need(run(client, ["--version"]).toString().trim() === "hc " + core.version, "Pinned Core client version changed");
  const status = coreJson(run, client, ["server", "status"]);
  need(status.core?.id === core.coreId && status.version === core.version && Number.isSafeInteger(status.pid) && status.pid > 0 &&
    /^[a-f0-9]{32}$/.test(status.holder?.instance), "Pinned live Core server session unavailable");
  return { ...client, serverPid: status.pid, holder: status.holder.instance };
}

function directoryIdentity(location) {
  const canonical = realpathSync.native(location);
  const stat = lstatSync(canonical, { bigint: true });
  need(stat.isDirectory() && stat.ino > 0n && trustedHostPath(location) === canonical &&
    privatePath(canonical, process.platform === "win32" ? stat : undefined),
    "Core worktree path or ACL is unverified");
  return { path: canonical, id: `${stat.dev}:${stat.ino}` };
}

async function coreTerminal(core, terminal, {
  run = runCore, identify = directoryIdentity, verifyPath = safePath,
} = {}) {
  if (core.socket) need(terminal.coreId === core.coreId && terminal.coreVersion === core.version &&
    terminal.serverPid === core.serverPid && terminal.holder === core.holder && terminal.workspace === core.workspace,
    "Original POSIX Core binding changed");
  const status = coreJson(run, core, ["server", "status"]);
  need(status?.core?.id === terminal.coreId && status.version === terminal.coreVersion &&
    status.pid === terminal.serverPid && status.holder?.instance === terminal.holder,
  "Original Core session identity changed");
  let row;
  try {
    row = coreJson(run, core, ["get", terminal.address]);
  } catch (error) {
    if (error.status !== 3 || !error.stderr ||
        parseStrictJson(Buffer.from(error.stderr)).error?.kind !== "not_found") throw error;
    return null;
  }
  await verifyPath(path.normalize(row.cwd));
  return verifyExclusiveCoreTerminal(terminal, status, row, identify, row.state === "finished" ? "finished" : "live",
    core.socket ? "linux" : "win32");
}

export async function startCoreSupervisor(directory, launch, binding, limits, core, checkout, deadline, cli = {}) {
  const run = cli.run ?? runCore;
  const { timeoutMs, stdoutBytes: stdoutLimit, stderrBytes: stderrLimit } = limits;
  need(launch.input.length <= 128 * 1024 && [stdoutLimit, stderrLimit].every((n) =>
    Number.isSafeInteger(n) && n > 0 && n <= captureLimit), "Core supervisor capture bounds changed");
  const status = coreJson(run, core, ["server", "status"]);
  need(status.core?.id === core.coreId && status.version === core.version && status.pid === core.serverPid &&
    status.holder?.instance === core.holder, "Original Core session changed before launch");
  const spec = { binding, argv: [launch.command, ...launch.args], cwd: launch.cwd, env: launch.env,
    ...(core.socket ? { maxTurns: limits.maxTurns, socket: core.socket, socketId: core.socketId,
      directoryId: checkout.device + ":" + checkout.inode } : {}),
    timeoutMs, stdoutLimit, stderrLimit, deadlineMs: Math.min(deadline, Date.now() + timeoutMs) };
  await writeState(directory, "core-spawn.json", spec);
  const quote = (value) => {
    need(!/[\u2018-\u201b]/u.test(value), "Unsupported PowerShell single-quote delimiter");
    return "'" + value.replaceAll("'", "''") + "'";
  };
  const command = [core.python.path, "-I", "-B", supervisor, core.socket ? "--posix-core" : "--windows-core",
    directory, hash(jsonBytes(spec))];
  const name = "od-" + binding.nonce.replaceAll("-", "").slice(0, 27);
  const argv = core.socket ? command :
    [core.powershell.path, "-NoProfile", "-NonInteractive", "-InputFormat", "None", "-EncodedCommand",
      Buffer.from("& " + command.map(quote).join(" ") + "; exit $LASTEXITCODE", "utf16le").toString("base64")];
  const output = parseStrictJson(run(core, ["run", "--json", "--bg", "--no-notify", "--no-parent", "--name", name,
    "--label", "openspec-attempt=" + binding.nonce, "--cwd", launch.cwd, "--", ...argv]));
  need(/^t[0-9a-z]+$/.test(output.address), "Core launch returned no local terminal address");
  const row = coreJson(run, core, ["get", output.address]);
  need(Number.isSafeInteger(row.pid) && row.pid > 0 && Number.isSafeInteger(row.created_ms) && row.created_ms > 0 &&
    typeof row.identity === "string" && row.identity.length > 0 && equal(row.argv, argv),
    "Core launch returned no original process or command identity");
  const terminal = { coreId: core.coreId, coreVersion: core.version, serverPid: core.serverPid, holder: core.holder,
    address: output.address, createdMs: row.created_ms, pid: row.pid, name, workspace: launch.cwd,
    directoryId: `${checkout.device}:${checkout.inode}`, owner: binding.nonce, terminalIdentity: row.identity };
  need((await coreTerminal(core, terminal, cli))?.state === "live", "Core terminal is not armed");
  await writeState(directory, "core-terminal.json", terminal);
  need((await coreTerminal(core, terminal, cli))?.state === "live", "Original Core terminal changed before prompt delivery");
  await writeState(directory, "core-request.json", { binding, input: launch.input.toString("base64"), prohibitMultiplexers: true });
  return { wait: (async () => {
    while (Date.now() <= spec.deadlineMs + 3000) {
      if ((await coreTerminal(core, terminal, cli))?.state === "finished") return true;
      await delay(500);
    }
    return false;
  })().catch(() => false) };
}

export async function coreSupervisorState(directory, binding, core, cli) {
  const terminal = await readState(directory, "core-terminal.json", true);
  if (!terminal) return { phase: "unproved-launch", state: {} };
  need(terminal.owner === binding.nonce, "Original Core attempt ownership changed");
  let row;
  try {
    row = await coreTerminal(core, terminal, cli);
  } catch {
    return { phase: "unknown", state: {} };
  }
  if (core.socket) {
    const state = await supervisorState(directory, binding);
    if (state.supervisor?.process.pid !== terminal.pid) return { phase: "unknown", state: {} };
    if (row?.state === "live") {
      const phase = state.settlement ? "settling" : state.wait && !state.resumed ? "operator-input" : "running";
      return { phase, state };
    }
    const slot = !row && state.settlement && await readState(directory, "slot-release.json", true);
    const exited = row ? row.exit_code === 0 && row.reason === "exited" :
      slot && slot.settlementSha256 === hash(jsonBytes(state.settlement));
    return exited && state.settlement?.result.quiescent ? { phase: "settled", state } : { phase: "unknown", state: {} };
  }
  if (row?.state === "live") return { phase: "running", state: {} };
  const settlement = await readState(directory, "core-settlement.json", true, 24 * 1024 * 1024);
  // A sealed slot release already proved the original native exit and the
  // exact settlement. It permits claim cleanup to resume after terminal removal.
  const slot = !row && settlement && await readState(directory, "slot-release.json", true);
  const nativeExit = row ? row.exit_code === 0 && row.reason === "exited" :
    Boolean(slot) && slot.settlementSha256 === hash(jsonBytes(settlement));
  if (!settlement || !nativeExit || !equal(settlement.binding, binding) ||
      settlement.result?.quiescent !== true || settlement.requestSha256 !== binding.requestSha256 ||
      !Number.isSafeInteger(settlement.workerPid) || settlement.workerPid <= 0 ||
      !Number.isSafeInteger(settlement.elapsedMs) || settlement.elapsedMs < 0) {
    return { phase: "unknown", state: {} };
  }
  const result = settlement.result;
  const first = Buffer.from(result.stdout, "base64").subarray(0, 4096).toString().split("\n")[0];
  let session;
  try { session = parseStrictJson(Buffer.from(first)).thread_id; } catch { /* No native session can be accepted. */ }
  return { phase: "settled", state: { settlement, session: uuid(session) ? { session } : null,
    supervisor: { process: { pid: terminal.pid, terminal } }, worker: { process: { pid: settlement.workerPid } }, delivered: true } };
}

export async function removeCoreTerminal(directory, core, owner, cli) {
  const terminal = await readState(directory, "core-terminal.json", true);
  if (!terminal) return;
  need(terminal.owner === owner, "Original Core cleanup ownership changed");
  const recorded = await readState(directory, "core-removed.json", true);
  if (recorded) {
    need(equal(recorded, { terminal, removed: terminal.address }), "Retained Core removal differs from original terminal");
    return;
  }
  const row = await coreTerminal(core, terminal, cli);
  if (row) {
    need(row.state === "finished", "Core cleanup requires original native exit");
    const removed = coreJson(cli?.run ?? runCore, core, ["rm", terminal.address]);
    need(removed.removed === terminal.address, "Core cleanup did not remove the original terminal");
  }
  await writeState(directory, "core-removed.json", { terminal, removed: terminal.address });
}

export async function cancelCoreSupervisor(directory, core, binding, cli) {
  const terminal = await readState(directory, "core-terminal.json");
  need(terminal.owner === binding.nonce && (await coreTerminal(core, terminal, cli))?.state === "live",
    "Original Core cancellation target is unverified");
  await writeState(directory, "core-cancel.json", { binding });
}
const identifier = (p) => Number.isSafeInteger(p?.pid) && p.pid > 1 &&
  /^\d+$/.test(p.start) && uuid(p.boot) && /^\d+$/.test(p.namespace) && /^\d+$/.test(p.session);

export async function operationProcess(processIdentity) {
  need(identifier(processIdentity), "Incomplete process birth identity");
  const [boot, namespace] = await Promise.all([
    readFile("/proc/sys/kernel/random/boot_id", "utf8"), stat("/proc/self/ns/pid", { bigint: true }),
  ]);
  if (boot.trim() !== processIdentity.boot || String(namespace.ino) !== processIdentity.namespace) return "unverified";
  try {
    const raw = await readFile(`/proc/${processIdentity.pid}/stat`, "utf8");
    const tail = raw.slice(raw.lastIndexOf(")") + 1).trim().split(/\s+/);
    if (tail[19] !== processIdentity.start) return "reused-pid";
    if (tail[3] !== processIdentity.session) return "unverified";
    return tail[0] === "Z" ? "settled-process" : "active";
  } catch (error) {
    // Linux may report ESRCH when the task exits during the procfs stat read.
    if (error.code === "ENOENT" || error.code === "ESRCH") return "absent";
    throw error;
  }
}

export async function startSupervisor(directory, launch, binding, limits, deadlineMs) {
  const { timeoutMs, stdoutBytes: stdoutLimit, stderrBytes: stderrLimit, maxTurns } = limits;
  need(launch.input.length <= (launch.protocol === "agy" ? 512 : 128) * 1024 && [stdoutLimit, stderrLimit].every((n) =>
    Number.isSafeInteger(n) && n > 0 && n <= captureLimit), "Supervisor capture bounds changed");
  const spec = { binding, argv: [launch.command, ...launch.args], cwd: launch.cwd, env: launch.env,
    input: launch.input.toString("base64"), timeoutMs, stdoutLimit, stderrLimit, maxTurns,
    ...(launch.protocol ? { protocol: launch.protocol } : {}),
    ...(deadlineMs === undefined ? {} : { deadlineMs }) };
  await writeState(directory, "spawn.json", spec);
  const child = spawn("/usr/bin/python3", ["-I", "-B", supervisor, directory, hash(jsonBytes(spec))], {
    env: { PATH: "/usr/bin:/bin", LC_ALL: "C.UTF-8" }, stdio: "ignore", detached: true,
  });
  return { wait: new Promise((resolve) => {
    child.once("error", () => resolve(false));
    child.once("exit", (code) => resolve(code === 0));
  }) };
}

export async function supervisorState(directory, binding) {
  const names = ["supervisor", "worker", "delivered", "session", "wait", "resumed", "settlement"];
  // Read later records first. Their required predecessors have already been published.
  const settlement = await readState(directory, "settlement.json", true, 24 * 1024 * 1024);
  const values = [];
  for (let index = names.length - 2; index >= 0; index--) {
    values[index] = await readState(directory, names[index] + ".json", true);
  }
  const state = Object.fromEntries(names.map((name, i) => [name, i === values.length ? settlement : values[i]]));
  for (const item of [...values, settlement].filter(Boolean)) need(equal(item.binding, binding), "Original supervisor binding changed");
  if (!state.supervisor) {
    need(!values.slice(1).some(Boolean) && !settlement, "Partial unbound supervisor state");
    return state;
  }
  const controller = state.supervisor.process;
  need(identifier(controller) && (!state.worker || identifier(state.worker.process)), "Invalid original process birth identity");
  for (const item of values.slice(1).filter(Boolean)) need(equal(item.supervisor, controller), "Original supervisor process changed");
  need(!state.session || uuid(state.session.session), "Unverified native session");
  need(!state.wait || (state.wait.session === state.session?.session && typeof state.wait.request === "string" && ["approval", "credential"].includes(state.wait.kind)),
    "Unverified native wait");
  need(!state.resumed || (state.wait && state.resumed.session === state.wait.session && state.resumed.request === state.wait.request),
    "Unverified native wait resolution");
  if (settlement) need(equal(settlement.process, controller) && state.worker && Number.isSafeInteger(settlement.elapsedMs) &&
    settlement.elapsedMs >= 0 && typeof settlement.result?.quiescent === "boolean", "Incomplete original process settlement");
  return state;
}

export async function cancelSupervisor(directory, state) {
  need(state.supervisor && state.worker && !state.settlement &&
    await operationProcess(state.supervisor.process) === "active" && await operationProcess(state.worker.process) === "active",
  "Original live supervisor and worker could not be identified");
  await writeState(directory, "cancel.json", { binding: state.supervisor.binding, process: state.supervisor.process });
}
