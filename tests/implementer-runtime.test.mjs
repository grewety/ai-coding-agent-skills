import assert from "node:assert/strict";
import { createServer } from "node:net";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import fsPromises from "node:fs/promises";
import { chmod, cp, lstat, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { fixtureTest as test } from "./test-shards.mjs";
import { change, explicitHost, fixture as runtimeFixture, repository, startupWarning } from "./implementer-runtime-fixtures.mjs";
import { withPrivateFixtureParent } from "./helpers/private-temp.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { checkCheckout, checkoutStatus, loadAuthority, privateCheckoutIdentity, validateInvocation } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-runtime-policy.mjs";
import { claimPath, slotPath } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-state.mjs";
import { observeImplementer, recordClaimRelease, runImplementers, runtimeIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-runtime.mjs";
import { readState, writeState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-state.mjs";
import { bindPosixCore, bindWindowsCore, startCoreSupervisor, cancelCoreSupervisor, coreSupervisorState, operationProcess, supervisorState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.mjs";
import { resolveNativePython } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { supervisorScriptPath } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { requestBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

import { privatePath, privateTemporaryDirectory } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-configuration.mjs";
import { windowsSmokeRunner } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-sandbox.mjs";
import { verifyRuntimeInventory } from "../skills/software-development/openspec-delivery/scripts/delegated-delivery.mjs";

const linuxOnly = { skip: process.platform !== "linux" && "implementer-runtime requires Linux" };
const probe = async () => ({ proof: [{ mode: "read-only", quiescent: true }, { mode: "workspace-write", quiescent: true }] });
const run = (f, entries, extra = {}) => runImplementers(entries, { registry: f.registry, runProbe: probe, ...extra });
const attemptDirectory = (f, attempt) => path.join(claimPath(f.registry, repository, change), "attempt-" + attempt);
const resultPath = (f, name) => path.join(f.evidence, name, "result.json");

function fixture(t, ...args) {
  return withPrivateFixtureParent(t, () => runtimeFixture(t, ...args));
}

test("checkout admission resolves registered linked worktrees with native Git paths", async (t) => {
  const f = await fixture(t, "native-checkout-paths");
  const linked = f.dir("linked worktree");
  f.git(f.workspace, "worktree", "add", "--detach", linked, f.plan);
  const entry = await f.assignment("check-native-paths", "valid", { grant: { knownWorkspaces: [linked] } });
  const grant = JSON.parse(await readFile(entry.grant.path, "utf8"));
  await checkCheckout(entry.request, grant);
});

test("foreground implementer refuses darwin and win32 before creating worker state", async (t) => {
  const f = await fixture(t, "unsupported-platform");
  const entry = await f.assignment("unsupported");
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const launch = () => assert.fail("Unsupported host attempted preflight");
  const checkout = f.git(f.workspace, "status", "--porcelain", "--untracked-files=all");
  for (const value of ["darwin", "win32"]) {
    try {
      Object.defineProperty(process, "platform", { ...platform, value });
      await assert.rejects(run(f, [entry], { runProbe: launch }), /Unsupported host or invalid foreground batch bound/);
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
    await assert.rejects(lstat(f.registry), { code: "ENOENT" });
    assert.deepEqual(await fsPromises.readdir(f.evidence), []);
    assert.equal(f.git(f.workspace, "status", "--porcelain", "--untracked-files=all"), checkout);
  }
});

function supervisorProbe(program) {
  const script = fileURLToPath(new URL(
    "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.py", import.meta.url));
  execFileSync(resolveNativePython(), ["-I", "-B", "-c", `
import os, runpy, stat, sys, tempfile, unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
supervisor = runpy.run_path(sys.argv[1])
check = unittest.TestCase()
${program}`, script], { timeout: 15000 });
}

test("supervisor rejects noncanonical paths and substituted Windows Core directories", () => {
  supervisorProbe(`
core = supervisor["core_attempt"]
root = os.getcwd()
with patch.object(sys, "platform", "win32"), patch.object(os.path, "realpath", side_effect=lambda p, **kw: p):
    for start in (supervisor["Attempt"], core):
        for path in (None, "relative", os.path.join(root, "a", ".."), root + chr(31), root + chr(127)):
            with check.assertRaisesRegex(ValueError, "directory"):
                start(path, "")

    for mode, attributes in ((stat.S_IFLNK, 0), (stat.S_IFDIR, stat.FILE_ATTRIBUTE_REPARSE_POINT)):
        entry = SimpleNamespace(st_mode=mode, st_file_attributes=attributes)
        with patch.object(os, "lstat", return_value=entry):
            with check.assertRaises(supervisor["DirectoryChanged"]):
                core(root, "")
`);
});

for (const stage of ["spawn", "request", "chmod"]) {
  test("Windows Core rejects directory replacement after " + stage, () => {
    supervisorProbe(`
import contextlib, hashlib, io, json, threading, time
from importlib.machinery import SourceFileLoader

stage = "${stage}"
core = supervisor["core_attempt"]
read_record = supervisor["core_record"]
chmod = os.chmod
reads = []
workers = []
observers = []
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp).resolve()
    directory = root / "attempt"
    directory.mkdir()
    original = root / "original"

    def seal(name, record):
        raw = json.dumps(record).encode()
        path = directory / name
        path.write_bytes(raw)
        path.chmod(0o400)
        return hashlib.sha256(raw).hexdigest()

    binding = {"requestSha256": hashlib.sha256(b"test").hexdigest()}
    digest = seal("core-spawn.json", {"binding": binding, "timeoutMs": 10000,
                                      "deadlineMs": time.time_ns() // 1_000_000 + 10000})
    seal("core-request.json", {"binding": binding, "input": "dGVzdA==", "prohibitMultiplexers": True})

    def replace_directory():
        directory.rename(original)
        directory.mkdir()
        # Preserve every record so only the directory identity changes.
        for path in original.iterdir():
            path.rename(directory / path.name)

    def read(filename, limit, check_directory):
        name = os.path.basename(filename)
        if name == "core-cancel.json":
            observers.append(threading.current_thread())
        raw = read_record(filename, limit, check_directory)
        reads.append(name)
        if name == "core-" + stage + ".json":
            replace_directory()
        return raw

    def seal_settlement(filename, mode):
        chmod(filename, mode)
        if stage == "chmod":
            check.assertTrue(os.path.basename(filename).startswith(".core-settlement-"))
            replace_directory()

    def windows_run(spec, canceled, on_start):
        workers.append(123)
        on_start(123)
        if stage == "request":
            check.assertTrue(canceled.wait(3), "directory replacement did not cancel worker")
            observer, = observers
            observer.join(2)
            check.assertFalse(observer.is_alive(), "observer kept polling after cancellation")
            return {"quiescent": True, "outcome": "canceled"}
        return {"quiescent": True, "outcome": "completed"}

    errors = io.StringIO()
    with contextlib.ExitStack() as stack:
        stack.enter_context(patch.object(sys, "platform", "win32"))
        stack.enter_context(patch.dict(core.__globals__, core_record=read))
        stack.enter_context(patch.object(SourceFileLoader, "exec_module",
                                         side_effect=lambda module: setattr(module, "windows_run", windows_run)))
        stack.enter_context(patch.object(os, "chmod", side_effect=seal_settlement))
        stack.enter_context(contextlib.redirect_stderr(errors))
        with check.assertRaisesRegex(supervisor["DirectoryChanged"], "directory changed"):
            core(str(directory), digest)
    check.assertTrue(original.is_dir())
    check.assertEqual(reads, ["core-spawn.json"] if stage == "spawn" else ["core-spawn.json", "core-request.json"])
    check.assertEqual(workers, [] if stage == "spawn" else [123])
    if stage == "request":
        check.assertIn("Core supervisor directory changed", errors.getvalue())
    for parent in (original, directory):
        check.assertFalse((parent / "core-settlement.json").exists())
`);
  });
}

test("POSIX supervisor rejects a spawn intent truncated after fstat",
  { skip: process.platform === "win32" && "requires POSIX file descriptors" }, () => {
    supervisorProbe(`
with tempfile.TemporaryDirectory() as tmp:
    directory = os.path.realpath(tmp)
    intent = Path(directory, "spawn.json")
    intent.write_bytes(b"{}")
    fstat = os.fstat

    def truncate_after_stat(fd):
        info = fstat(fd)
        if stat.S_ISREG(info.st_mode):
            intent.write_bytes(b"")
        return info

    with patch.object(os, "fstat", side_effect=truncate_after_stat):
        with check.assertRaisesRegex(ValueError, "spawn intent changed during read"):
            supervisor["Attempt"](directory, "")
`);
  });

test("supervisor rejects FIFO, oversized and hardlinked POSIX spawn intents",
  { skip: process.platform === "win32" && "requires POSIX file descriptors" }, () => {
    supervisorProbe(`
with tempfile.TemporaryDirectory() as tmp:
    directory = os.path.realpath(tmp)
    for name in ("spawn.json", "core-spawn.json"):
        intent = Path(directory, name)
        for kind in ("hardlink", "oversize", "fifo"):
            if kind == "fifo":
                os.mkfifo(intent)
            elif kind == "oversize":
                intent.write_bytes(b" " * (1024 * 1024 + 1))
            else:
                intent.write_bytes(b"{}")
                os.link(intent, intent.with_suffix(".link"))
            with check.assertRaisesRegex(ValueError, "unsafe spawn intent"):
                supervisor["Attempt"](directory, "", core=name.startswith("core"))
            intent.unlink()
`);
  });

for (const outcome of ["valid", "multiplexer", "binding", "digest"]) {
  test("Windows Core private request " + outcome,
    { skip: process.platform !== "win32" && "Windows Job Objects require Windows" }, async (t) => {
      const f = await fixture(t, "core-private-request");
      const python = resolveNativePython();
      const directory = f.dir(outcome);
      await fsPromises.mkdir(directory, { mode: 0o700 });
      const input = Buffer.from("synthetic-worker-input");
      const binding = { requestSha256: hash(input), nonce: randomUUID() };
      const environment = { SystemRoot: process.env.SystemRoot };
      const spec = { binding, argv: [python, "-I", "-B", "-c", "import sys; sys.stdout.buffer.write(sys.stdin.buffer.read())"],
        cwd: directory, env: environment, timeoutMs: 10000, stdoutLimit: 256, stderrLimit: 1024,
        deadlineMs: Date.now() + 10000 };
      const spawnBytes = jsonBytes(spec);
      await writeFile(path.join(directory, "core-spawn.json"), spawnBytes, { mode: 0o400 });
      const supervisor = supervisorScriptPath(fileURLToPath(new URL(
        "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.py", import.meta.url)));
      const child = spawn(python, ["-I", "-B", supervisor, "--windows-core", directory, hash(spawnBytes)], {
        env: environment, stdio: "ignore", windowsHide: true,
      });
      const exited = once(child, "exit");
      await assert.rejects(lstat(path.join(directory, "core-settlement.json")), { code: "ENOENT" });
      const temporary = path.join(directory, "request-stage");
      const request = { binding, input: input.toString("base64"), prohibitMultiplexers: true };
      if (outcome === "multiplexer") request.prohibitMultiplexers = false;
      if (outcome === "binding") request.binding = { ...binding, nonce: randomUUID() };
      if (outcome === "digest") request.input = Buffer.from("different input").toString("base64");
      await writeFile(temporary, jsonBytes(request), { mode: 0o400 });
      await fsPromises.rename(temporary, path.join(directory, "core-request.json"));
      assert.deepEqual(await exited, [outcome === "valid" ? 0 : 1, null]);
      if (outcome !== "valid") {
        await assert.rejects(lstat(path.join(directory, "core-settlement.json")), { code: "ENOENT" });
        return;
      }
    });
}

test("Windows Core selector refuses mismatched authority and unsupported batches", async (t) => {
  const f = await fixture(t, "core-selector");
  const original = await f.assignment("core");
  const entry = { ...original, windowsCore: { path: f.dir("qualification"), sha256: "a".repeat(64) } };
  validateInvocation(entry);
  assert.throws(() => validateInvocation({ ...entry, implementer: "agy" }), /separately pinned Codex/);
  for (const root of [f.workspace, ...entry.request.evidenceRoots, entry.grant.path]) {
    assert.throws(() => validateInvocation({ ...entry, windowsCore: { ...entry.windowsCore, path: root } }),
      /separately pinned Codex/);
  }
  await assert.rejects(loadAuthority(entry, repository), /matching exact approval and bounded local grant/);
  const qualified = await f.assignment("qualified-core", "valid", { grant: { windowsCoreSha256: entry.windowsCore.sha256 } });
  assert.equal((await loadAuthority({ ...qualified, windowsCore: entry.windowsCore }, repository)).grant.windowsCoreSha256,
    entry.windowsCore.sha256);
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  try {
    Object.defineProperty(process, "platform", { ...platform, value: "linux" });
    await assert.rejects(run(f, [entry]), /Unsupported host or invalid foreground batch bound/);
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
    await assert.rejects(run(f, [entry, entry]), /Unsupported host or invalid foreground batch bound/);
  } finally { Object.defineProperty(process, "platform", platform); }
  await assert.rejects(lstat(f.registry), { code: "ENOENT" });
});

test("Windows Core binding requires exact native pins and a linked worktree", async (t) => {
  const f = await fixture(t, "core-binding");
  const root = f.dir("windows");
  const powershell = path.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const worker = { executable: { path: f.dir("codex.exe") }, home: f.dir("home"), xdg: f.dir("xdg"),
    codexHome: f.dir("codex-home"), client: "codex" };
  const roles = { pair: { implementer: worker }, roleAudit: { implementer: { qualificationSha256: "q" } } };
  const entry = { ...await f.assignment("core"), windowsCore: { path: f.dir("qualification") } };
  const core = { schemaVersion: 1, kind: "windows-core-implementer-qualification", runtimeSha256: "r",
    workspace: f.workspace, worker: worker.executable, qualification: "q", executable: { path: f.dir("hc.exe") },
    powershell: { path: powershell }, python: { path: f.dir("python.exe") }, version: "0.1.100",
    coreId: "a".repeat(32), sandboxBackend: "elevated", supervisor: "separate-supervisor" };
  const status = { core: { id: core.coreId }, version: core.version, pid: 321, holder: { instance: "b".repeat(32) } };
  const env = { SystemRoot: root, LOCALAPPDATA: f.dir("local-data"), HC_SCOPE: "untrusted-hint" };
  const deps = { platform: "win32", env, trustedPath: (location) => location, readQualification: () => core,
    readGit: () => f.dir("common", "worktrees", "one") + "\n" + f.dir("common"), verifyPin: () => {},
    run: (client, [verb]) => {
      assert.deepEqual(client.environment, { SystemRoot: root, WINDIR: root, LOCALAPPDATA: env.LOCALAPPDATA });
      return verb === "--version" ? "hc " + core.version : jsonBytes(status);
    } };
  const bind = (overrides) => bindWindowsCore(entry, roles, "r", f.registry, { ...deps, ...overrides });
  const bound = await bind();
  assert.equal(bound.holder, status.holder.instance);
  assert.equal(bound.executable.path, core.executable.path);
  assert.deepEqual(bound.environment, { SystemRoot: root, WINDIR: root, LOCALAPPDATA: env.LOCALAPPDATA });
  // Exercise default trustedPath = trustedHostPath without ReferenceError.
  await assert.rejects(
    bindWindowsCore(entry, roles, "r", f.registry, { ...deps, trustedPath: undefined,
      env: { SystemRoot: root, LOCALAPPDATA: path.join(root, "nonexistent-trusted-check") } }),
    (error) => !(error instanceof ReferenceError)
  );
  await assert.rejects(bind({ readQualification: () => ({ ...core, version: "0.1.22" }) }), /qualification differs/);
  await assert.rejects(bind({ readGit: () => [f.dir("common"), f.dir("common")].join("\n") }), /linked Git worktree/);
  await assert.rejects(bind({ readQualification: () => ({ ...core, powershell: { path: f.dir("powershell.exe") } }) }),
    /did not select Windows PowerShell/);
  for (const SystemRoot of [undefined, "relative"]) {
    await assert.rejects(bind({ env: { ...env, SystemRoot } }), /system directory/);
  }
  for (const drift of [{ core: { id: "c".repeat(32) } }, { holder: { instance: "wrong" } }]) {
    await assert.rejects(bind({ run: (_, [verb]) => verb === "--version" ? "hc " + core.version :
      jsonBytes({ ...status, ...drift }) }), /live Core server session unavailable/);
  }
});

test("Core claim release handles owned, missing and already removed terminals and refuses drift", async (t) => {
  const f = await fixture(t, "core-release");
  const binding = { nonce: "attempt-nonce", requestSha256: "a".repeat(64) };
  const terminal = { coreId: "a".repeat(32), coreVersion: "0.1.23", serverPid: 123, holder: "b".repeat(32),
    address: "t5", createdMs: 456, pid: 789, name: "worker-attempt", workspace: path.win32.join("C:" + path.win32.sep, "worktree"),
    directoryId: "1:2", owner: binding.nonce, terminalIdentity: "terminal" };
  const status = { core: { id: terminal.coreId }, version: terminal.coreVersion, pid: terminal.serverPid,
    holder: { instance: terminal.holder } };
  const row = { address: terminal.address, created_ms: terminal.createdMs, pid: terminal.pid, name: terminal.name,
    cwd: terminal.workspace, labels: { "openspec-attempt": terminal.owner }, state: "finished", keep: false,
    parent: null, identity: terminal.terminalIdentity, exit_code: 0, reason: "exited" };
  const boundCore = {
    executable: { path: f.dir("hc.exe") },
    environment: { SystemRoot: f.dir("windows"), WINDIR: f.dir("windows"), LOCALAPPDATA: f.dir("local") },
    serverPid: terminal.serverPid,
    holder: terminal.holder,
  };
  for (const scenario of ["owned", "missing", "removed", "mismatch", "wrong-owner", "live-release", "removed-drift", "retry", "stale", "cancel"]) {
    const directory = f.dir(scenario);
    const attempt = path.join(directory, "attempt-core");
    await fsPromises.mkdir(directory, { mode: 0o700 });
    await fsPromises.mkdir(attempt, { mode: 0o700 });
    if (scenario !== "missing") await writeState(attempt, "core-terminal.json", terminal);
    if (scenario === "removed-drift") await writeState(attempt, "core-removed.json", { terminal, removed: "t99" });
    let absent = scenario === "removed";
    let removes = 0;
    const cli = { identify: () => ({ path: terminal.workspace, id: terminal.directoryId }), verifyPath: () => {},
      run: (coreArg, [verb]) => {
        assert.equal(coreArg.executable.path, boundCore.executable.path);
        assert.deepEqual(coreArg.environment, boundCore.environment);
        if (verb === "server") return jsonBytes(scenario === "stale" ? { ...status, pid: 999 } : status);
        if (verb === "get") {
          if (absent) throw Object.assign(new Error("not found"), { status: 3, stderr: jsonBytes({ error: { kind: "not_found" } }) });
          if (scenario === "mismatch") return jsonBytes({ ...row, labels: {} });
          return jsonBytes(["cancel", "live-release"].includes(scenario) ? { ...row, state: "live" } : row);
        }
        assert.equal(verb, "rm");
        removes++;
        absent = true;
        if (scenario === "retry") throw new Error("transport lost after removal");
        return jsonBytes({ removed: terminal.address });
      } };
    const history = [{ attempt: "core", nonce: scenario === "wrong-owner" ? "other-owner" : terminal.owner, windowsCore: boundCore }];
    const release = (proof = { proof: true }) => recordClaimRelease(directory, history, proof, cli);
    if (scenario === "cancel") {
      await cancelCoreSupervisor(attempt, boundCore, binding, cli);
      assert.deepEqual(await readState(attempt, "core-cancel.json"), { binding });
      continue;
    }
    if (scenario === "wrong-owner") {
      await assert.rejects(release(), /Original Core cleanup ownership changed/);
      assert.equal(await readState(directory, "claim-release.json", true), null);
      assert.equal(removes, 0);
      continue;
    }
    if (scenario === "live-release") {
      await assert.rejects(release(), /Core cleanup requires original native exit/);
      assert.equal(await readState(directory, "claim-release.json", true), null);
      assert.equal(removes, 0);
      continue;
    }
    if (scenario === "removed-drift") {
      await assert.rejects(release(), /Retained Core removal differs/);
      assert.equal(await readState(directory, "claim-release.json", true), null);
      assert.equal(removes, 0);
      continue;
    }
    if (scenario === "stale" || scenario === "mismatch") {
      assert.equal((await coreSupervisorState(attempt, binding, boundCore, cli)).phase, "unknown");
      await assert.rejects(release(), /identity changed/);
      assert.equal(await readState(directory, "claim-release.json", true), null);
      assert.equal(removes, 0);
      continue;
    }
    if (scenario === "retry") {
      const settlement = { binding, requestSha256: binding.requestSha256, elapsedMs: 5, workerPid: 42,
        result: { stdout: "", quiescent: true } };
      await writeState(attempt, "core-settlement.json", settlement);
      await assert.rejects(release(), /transport lost/);
      assert.equal((await coreSupervisorState(attempt, binding, boundCore, cli)).phase, "unknown");
      await writeState(attempt, "slot-release.json", { settlementSha256: hash(jsonBytes(settlement)) });
      assert.equal(await readState(directory, "claim-release.json", true), null);
      assert.equal((await coreSupervisorState(attempt, binding, boundCore, cli)).phase, "settled");
    }
    await release();
    await release();
    if (scenario === "owned") {
      await assert.rejects(release({ proof: false }), /Claim has another retained release proof/);
    }
    assert.deepEqual(await readState(directory, "claim-release.json"), { proof: true });
    assert.equal((await readState(attempt, "core-removed.json", true))?.removed, scenario === "missing" ? undefined : "t5");
    assert.equal(removes, ["owned", "retry"].includes(scenario) ? 1 : 0);
  }
});

test("delivery verifies historical Direct-CLI and consolidated Core runtime inventories", async (t) => {
  const scripts = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts", import.meta.url));
  const pin = { verifierSha256: hash(await readFile(path.join(scripts, "run-implementer.mjs"))),
    runtimeSha256: await runtimeIdentity() };
  const inventory = verifyRuntimeInventory(pin, scripts);
  const helpers = ["review-stream-audit.mjs", "review-schemas.mjs"];
  for (const helper of [...helpers, "herdr-pane-state.mjs", "review-direct-supervisor.mjs", "review-direct-supervisor.py"]) {
    assert.equal(inventory[helper], hash(await readFile(path.join(scripts, helper))));
  }
  const { "herdr-pane-state.mjs": _, ...legacyFiles } = inventory;
  assert.throws(() => verifyRuntimeInventory({ ...pin, runtimeSha256: hash(jsonBytes(legacyFiles)) }, scripts), /inventory changed/);
  assert.throws(() => verifyRuntimeInventory({ ...pin, runtimeSha256: "f".repeat(64) }, scripts), /inventory changed/);

  const scratch = privateTemporaryDirectory("legacy-reviewer-inventory-");
  t.after(() => fsPromises.rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const legacyScripts = path.join(scratch, "scripts");
  await cp(scripts, legacyScripts, { recursive: true });
  const prior = { ...inventory };
  for (const helper of helpers) {
    const file = path.join(legacyScripts, helper);
    await writeFile(file, "// altered helper\n");
    assert.throws(() => verifyRuntimeInventory(pin, legacyScripts), /inventory changed/);
    await unlink(file);
    assert.throws(() => verifyRuntimeInventory(pin, legacyScripts), /ENOENT/);
    await fsPromises.copyFile(path.join(scripts, helper), file);
    delete prior[helper];
  }
  const priorPin = { ...pin, runtimeSha256: hash(jsonBytes(prior)) };
  assert.throws(() => verifyRuntimeInventory(priorPin, legacyScripts), /inventory changed/);
  for (const helper of helpers) await unlink(path.join(legacyScripts, helper));
  assert.throws(() => verifyRuntimeInventory(pin, legacyScripts), /inventory changed/);
  assert.deepEqual(verifyRuntimeInventory(priorPin, legacyScripts), prior);
  const { "herdr-pane-state.mjs": pane, ...historical } = prior;
  for (const helper of ["bounded-worker.mjs", "implementer-observations.mjs", "implementer-agy.mjs"]) {
    const bytes = Buffer.from(`// Historical inventory fixture for ${helper}\n`);
    await writeFile(path.join(legacyScripts, helper), bytes);
    historical[helper] = hash(bytes);
  }
  const historicalPin = { ...pin, runtimeSha256: hash(jsonBytes(historical)) };
  assert.deepEqual(verifyRuntimeInventory(historicalPin, legacyScripts), historical);
  await unlink(path.join(legacyScripts, "implementer-observations.mjs"));
  assert.throws(() => verifyRuntimeInventory(historicalPin, legacyScripts), /ENOENT/);
});

test("Windows Core ACL denies a private directory reached through a reparse point",
  { skip: process.platform !== "win32" && "Windows reparse points require Windows" }, async (t) => {
    const f = await fixture(t, "core-acl");
    const junction = f.dir("junction");
    await fsPromises.symlink(f.workspace, junction, "junction");
    assert.equal(privatePath(f.workspace), true);
    const stat = await lstat(f.workspace, { bigint: true });
    assert.deepEqual(await privateCheckoutIdentity(f.workspace), { device: String(stat.dev), inode: String(stat.ino) });
    assert.equal(privatePath(junction), false);
    // Exercise the native ACL check even if the caller has already checked link type.
    assert.equal(privatePath(junction, { isSymbolicLink: () => false }), false);
  });

test("Windows smoke adapter returns the bounded worker result shape",
  { skip: process.platform !== "win32" && "Windows Job Objects require Windows" }, async (t) => {
    const f = await fixture(t, "core-smoke-adapter");
    const python = resolveNativePython();
    const env = { SystemRoot: process.env.SystemRoot };
    const run = windowsSmokeRunner({ python: { path: python } });
    const result = await run(python, ["-I", "-B", "-c", "import sys; print('probe'); sys.stderr.write('control')"],
      { cwd: f.workspace, env, timeoutMs: 10000, stdoutLimit: 4096, stderrLimit: 4096 });
    assert.deepEqual({ ...result, stdout: result.stdout.toString().trim() }, {
      outcome: "exit", quiescent: true, code: 0, signal: null, stdout: "probe", stderr: Buffer.from("control"),
    });
  });

test("explicit pair launches the same sealed native Codex route for standalone Goal-First and exclusive assignments", linuxOnly, async (t) => {
  for (const [mode, standalone] of [["goal-first", true], ["task-guided", false]]) {
    await t.test(mode, async (t) => {
      const f = await fixture(t, "explicit", mode);
      const hostPin = await explicitHost(t, f);
      const entry = await f.assignment("explicit-run", "valid", { hostPin });
      const [result] = await run(f, [entry], { standalone });
      assert.equal(result.phase, "completed", result.reason);
      const launch = await readState(attemptDirectory(f, "explicit-run"), "launch.json");
      assert.equal(launch.roleAudit.implementer.reasoningEffort, "high");
      assert.equal(launch.roleAudit.implementer.runtimeVersion.observedVersion, "0.171.0");
      assert.equal(launch.roleAudit.implementer.runtimeVersion.comparison, "disabled");
      assert.equal(launch.roleAudit.reviewer.version, "2.1.331");
      assert.equal(launch.roleAudit.reviewer.reasoningEffort, "medium");
      assert.equal((await observeImplementer(entry, { registry: f.registry, action: "recover" })).phase, "completed");
    });
  }
});

test("explicit pair refuses stale readback and failed qualification before native preflight", linuxOnly, async (t) => {
  for (const [fault, reason] of [
    ["runtime", /runtimeSha256/], ["config", /configurationSha256/], ["reviewer", /reviewer effective identity/],
    ["effort", /reasoningEffort/], ["executable", /executableSha256/], ["control", /protectedPathsDenied/],
  ]) {
    await t.test(fault, async (t) => {
      const f = await fixture(t, "stale", "goal-first");
      const hostPin = await explicitHost(t, f, fault);
      const entry = await f.assignment("stale-run", "valid", { hostPin });
      const [result] = await run(f, [entry], { standalone: true, runProbe: () => assert.fail("native preflight reached") });
      assert.equal(result.phase, fault === "reviewer" ? "blocked" : "unsupported", result.reason);
      assert.match(result.reason, reason);
      await assert.rejects(lstat(attemptDirectory(f, "stale-run")), { code: "ENOENT" });
    });
  }
});

test("paired OpenCode and Kilo admission binds the configured model provider", linuxOnly, async (t) => {
  for (const [client, fault] of [["kilo", undefined], ["opencode", "provider"], ["kilo", "provider"]]) {
    await t.test(`${client} ${fault ? "brand mismatch" : "explicit prefix"}`, async (t) => {
      const f = await fixture(t, "explicit", "goal-first");
      const hostPin = await explicitHost(t, f, fault, client);
      const entry = await f.assignment("qualified-provider", "valid", { hostPin });
      const [result] = await run(f, [entry], { standalone: true,
        ...(fault ? { runProbe: () => assert.fail("implementer native preflight reached") } : {}) });
      if (fault) {
        assert.equal(result.phase, "blocked", result.reason);
        assert.match(result.reason, /reviewer effective identity/);
        await assert.rejects(lstat(attemptDirectory(f, "qualified-provider")), { code: "ENOENT" });
      } else {
        assert.equal(result.phase, "completed", result.reason);
        const { roleAudit } = await readState(attemptDirectory(f, "qualified-provider"), "launch.json");
        assert.equal(roleAudit.reviewer.provider, "openrouter");
      }
    });
  }
});

test("sealed completion, immutable recovery and explicit slot/claim retirement", linuxOnly, async (t) => {
  const f = await fixture(t);
  const entry = await f.assignment("original", "startup-warning");
  const phases = [];
  const [result] = await run(f, [entry], { emit: ({ phase }) => phases.push(phase) });
  assert.equal(result.phase, "completed", result.reason);
  assert.deepEqual(result.result.outputs, {});
  assert.equal(result.result.runtime.provider, "openai");
  assert.notEqual(result.result.runtime.session, f.pair.reviewer.session);
  assert.ok(phases.includes("supervisor-armed"));
  assert.equal((await lstat(resultPath(f, "original"))).mode & 0o777, 0o400);
  assert.equal((await observeImplementer(entry, { registry: f.registry })).phase, "settled");
  const replay = await observeImplementer(entry, { registry: f.registry, action: "recover" });
  assert.deepEqual(replay.result, result.result);
  assert.equal(checkoutStatus(f.workspace), "");
  const originalAttempt = attemptDirectory(f, "original");
  const launch = await readState(originalAttempt, "launch.json");
  const settlement = await readState(originalAttempt, "settlement.json");
  const stdout = await readFile(path.join(f.evidence, "original", "stdout.jsonl"));
  assert.deepEqual(stdout, Buffer.from(settlement.result.stdout, "base64"));
  assert.deepEqual(JSON.parse(stdout.toString("utf8").split("\n")[1]), { type: "item.completed",
    item: { id: "item_0", type: "error", message: startupWarning + f.pair.implementer.codexHome + "/config.toml." } });
  assert.equal(await readFile(path.join(f.evidence, "original", "native.txt"), "utf8"), "Synthetic native result\n");
  const releaseFor = (action, label) => f.locator(label, { schemaVersion: 1, kind: "exclusive-runtime-release",
    action, claimId: launch.claimId, change, attempt: "original", settlementSha256: result.settlementSha256,
    orchestrator: entry.request.authority.orchestrator, quiescent: true, falloutVerified: true, assignmentClosed: true });
  const stop = (action, release) => observeImplementer(entry, { registry: f.registry, action, release });
  assert.equal((await stop("release-claim", await releaseFor("release-claim", "premature.json"))).phase, "blocked");
  const slotRelease = await stop("release-slot", await releaseFor("release-slot", "slot-release.json"));
  assert.equal(slotRelease.phase, "slot-released", slotRelease.reason);
  await assert.rejects(lstat(slotPath(f.registry, launch.slot)), { code: "ENOENT" });
  assert.equal((await stop("release-claim", await releaseFor("release-claim", "assignment-release.json"))).phase, "claim-released");
  await assert.rejects(lstat(claimPath(f.registry, repository, change)), { code: "ENOENT" });
});

test("a busy physical slot leaves a second assignment retryable after release", linuxOnly, async (t) => {
  const f = await fixture(t);
  const first = await f.assignment("owns-slot");
  const [settled] = await run(f, [first]);
  assert.equal(settled.phase, "completed", settled.reason);
  const otherRepository = "github.com/fixture/other-slot";
  const other = await fixture(t, "other-slot", undefined, undefined, undefined,
    { repository: otherRepository, implementerProfiles: f.pair.implementer });
  const second = await other.assignment("waits-for-slot");
  const [busy] = await run(f, [second], { runProbe: () => assert.fail("Busy slot reached preflight") });
  assert.deepEqual({ phase: busy.phase, resource: busy.resource }, { phase: "occupied", resource: "physical-role-slot" });
  await assert.rejects(lstat(claimPath(f.registry, otherRepository, change)), { code: "ENOENT" });
  await assert.rejects(lstat(second.request.evidenceRoots[0]), { code: "ENOENT" });

  const launch = await readState(attemptDirectory(f, "owns-slot"), "launch.json");
  const release = await f.locator("release-busy-slot.json", { schemaVersion: 1, kind: "exclusive-runtime-release",
    action: "release-slot", claimId: launch.claimId, change, attempt: "owns-slot", settlementSha256: settled.settlementSha256,
    orchestrator: first.request.authority.orchestrator, quiescent: true, falloutVerified: true });
  const released = await observeImplementer(first, { registry: f.registry, action: "release-slot", release });
  assert.equal(released.phase, "slot-released", released.reason);
  const [retry] = await run(f, [second]);
  assert.equal(retry.phase, "completed", retry.reason);
});

test("process observation treats Linux ESRCH as absence only for the verified procfs stat read", linuxOnly, async (t) => {
  const procStat = "/proc/2/stat";
  const bootId = "/proc/sys/kernel/random/boot_id";
  const boot = (await readFile(bootId, "utf8")).trim();
  const namespace = String((await fsPromises.stat("/proc/self/ns/pid", { bigint: true })).ino);
  const identity = { pid: 2, start: "1", boot, namespace, session: "2" };
  const originalRead = fsPromises.readFile;
  let failure = "ESRCH";
  let failingPath = procStat;
  const mockRead = t.mock.method(fsPromises, "readFile", (file, ...args) => {
    if (file === failingPath) throw Object.assign(new Error(failure), { code: failure });
    return originalRead(file, ...args);
  });
  syncBuiltinESMExports();
  try {
    assert.equal(await operationProcess(identity), "absent");
    assert.equal(await operationProcess({ ...identity, boot: randomUUID() }), "unverified");
    assert.equal(mockRead.mock.calls.filter(({ arguments: [file] }) => file === procStat).length, 1);
    failure = "ENOENT";
    assert.equal(await operationProcess(identity), "absent");
    failure = "EACCES";
    await assert.rejects(operationProcess(identity), { code: "EACCES" });
    failure = "ESRCH";
    failingPath = bootId;
    await assert.rejects(operationProcess(identity), { code: "ESRCH" });
  } finally {
    mockRead.mock.restore();
    syncBuiltinESMExports();
  }
});

test("supervisor state awaits reverse-causal reads as startup advances and rejects missing predecessors", async (t) => {
  const directory = privateTemporaryDirectory("supervisor-state-");
  const order = ["settlement", "resumed", "wait", "session", "delivered", "worker", "supervisor"];
  const files = new Map(order.map((name) => [path.join(directory, name + ".json"), name]));
  const binding = { attempt: "fixture" };
  const controller = { pid: 2, start: "1", boot: randomUUID(), namespace: "1", session: "2" };
  const supervisor = { binding, process: controller };
  const worker = { binding, supervisor: controller, process: { ...controller, pid: 3 } };
  const session = { binding, supervisor: controller, session: randomUUID() };
  const wait = { ...session, request: "fixture-request", kind: "approval" };
  const records = {
    supervisor, worker, session, wait,
    resumed: { ...session, request: wait.request },
    settlement: { binding, process: controller, elapsedMs: 1, result: { quiescent: true } },
  };
  const written = [];
  const clearRecords = async () => {
    while (written.length) {
      const file = written.at(-1);
      await chmod(file, 0o600);
      await unlink(file);
      written.pop();
    }
  };
  t.after(async () => {
    await clearRecords();
    await rmdir(directory);
  });
  const writeRecords = async (names) => {
    for (const name of names) {
      await writeState(directory, name + ".json", records[name]);
      written.push(path.join(directory, name + ".json"));
    }
  };
  await writeRecords(["supervisor", "worker"]);

  const root = path.parse(directory).root;
  const firstAncestor = path.join(root, path.relative(root, directory).split(path.sep)[0]);
  const originalLstat = fsPromises.lstat;
  const originalOpen = fsPromises.open;
  let visible = new Set();
  let advanceStartup = true;
  let pathWalks = 0;
  const completed = [];
  const finishRead = (name) => completed.push([name, pathWalks]);
  const statMock = t.mock.method(fsPromises, "lstat", async (file, ...args) => {
    // Each read walks the directory and then the record path. Count both before any I/O.
    if (file === firstAncestor) pathWalks++;
    const name = files.get(file);
    if (name && !visible.has(name)) {
      if (advanceStartup && name === "worker") {
        advanceStartup = false;
        visible = new Set(["supervisor", "worker"]);
      }
      finishRead(name);
      throw Object.assign(new Error("Fixture record is absent"), { code: "ENOENT" });
    }
    return originalLstat(file, ...args);
  });
  const openMock = t.mock.method(fsPromises, "open", async (file, ...args) => {
    const handle = await originalOpen(file, ...args);
    const name = files.get(file);
    if (name) {
      const close = handle.close.bind(handle);
      handle.close = async () => {
        await close();
        finishRead(name);
      };
    }
    return handle;
  });
  syncBuiltinESMExports();
  try {
    const assertReadOrder = () => {
      assert.deepEqual(completed, order.map((name, index) => [name, 2 * (index + 1)]));
      completed.length = 0;
      pathWalks = 0;
    };
    const starting = await supervisorState(directory, binding);
    assertReadOrder();
    assert.deepEqual(starting.supervisor, supervisor);
    assert.equal(starting.worker, null);
    const running = await supervisorState(directory, binding);
    assertReadOrder();
    assert.deepEqual(running.supervisor, supervisor);
    assert.deepEqual(running.worker, worker);
  } finally {
    statMock.mock.restore();
    openMock.mock.restore();
    syncBuiltinESMExports();
  }

  for (const [names, message] of [
    [["worker"], "Partial unbound supervisor state"],
    [["supervisor", "worker", "wait"], "Unverified native wait"],
    [["supervisor", "worker", "session", "resumed"], "Unverified native wait resolution"],
    [["supervisor", "settlement"], "Incomplete original process settlement"],
  ]) {
    await clearRecords();
    await writeRecords(names);
    await assert.rejects(supervisorState(directory, binding), { message });
  }
});

test("native cap remains separate and permits at most one retained, verified same-action continuation", linuxOnly, async (t) => {
  const f = await fixture(t);
  const initial = await f.assignment("cap1", "cap");
  const [first] = await run(f, [initial]);
  assert.equal(first.phase, "capped", first.reason);
  assert.equal(first.reason, "native-turn-cap");
  async function releaseAndContinuation(entry, result, next) {
    const name = entry.request.identity.attempt;
    const attempt = await readState(attemptDirectory(f, name), "launch.json");
    const publication = await readState(attemptDirectory(f, name), "publication.json");
    const release = await f.locator(name + "-release.json", { schemaVersion: 1, kind: "exclusive-runtime-release", action: "release-slot",
      change, attempt: name, claimId: attempt.claimId, settlementSha256: result.settlementSha256,
      orchestrator: entry.request.authority.orchestrator, quiescent: true, falloutVerified: true });
    const released = await observeImplementer(entry, { registry: f.registry, action: "release-slot", release });
    assert.equal(released.phase, "slot-released", released.reason);
    return f.locator(name + "-continue.json", { schemaVersion: 1, kind: "exclusive-runtime-continuation", change,
      plan: f.plan, planDigest: f.planDigest, previousAttempt: name, attempt: next, task: "1.1",
      orchestrator: entry.request.authority.orchestrator, priorResultSha256: publication.resultSha256,
      priorSettlementSha256: result.settlementSha256, reason: "native-turn-cap", verifiedProgress: true, progressSha256: publication.nativeSha256 });
  }
  const nextHost = (name) => f.locator(name + "-host.json", { ...f.hostValue,
    pair: { ...f.pair, reviewer: { ...f.pair.reviewer, session: randomUUID() } } });
  const second = await f.assignment("cap2", "cap", { predecessor: "cap1", hostPin: await nextHost("cap2"),
    grant: { continuation: await releaseAndContinuation(initial, first, "cap2") } });
  const [secondResult] = await run(f, [second]);
  assert.equal(secondResult.phase, "capped", secondResult.reason);
  const third = await f.assignment("cap3", "valid", { predecessor: "cap2", hostPin: await nextHost("cap3"),
    grant: { continuation: await releaseAndContinuation(second, secondResult, "cap3") } });
  const [thirdResult] = await run(f, [third]);
  assert.equal(thirdResult.phase, "blocked");
  assert.match(thirdResult.reason, /cap allowance/);
  await assert.rejects(lstat(resultPath(f, "cap3")), { code: "ENOENT" });
});

test("recovery observes the original native wait, cancels it with the matching supervisor, and keeps the slot", linuxOnly, async (t) => {
  const f = await fixture(t);
  const entry = await f.assignment("waiting", "wait");
  let waiter;
  const ready = new Promise((resolve) => { waiter = resolve; });
  const foreground = run(f, [entry], { emit: ({ phase }) => { if (phase === "operator-input") waiter(); } });
  await Promise.race([ready, foreground.then(([result]) => assert.fail(JSON.stringify(result)))]);
  const observed = await observeImplementer(entry, { registry: f.registry });
  assert.equal(observed.phase, "operator-input");
  assert.equal(observed.kind, "credential");
  assert.equal((await observeImplementer(entry, { registry: f.registry, action: "cancel" })).phase, "cancellation-requested");
  const [closed] = await foreground;
  assert.equal(closed.phase, "stopped", closed.reason);
  assert.equal(closed.reason, "cancelled");
  assert.equal(closed.quiescent, true);
  const launch = await readState(attemptDirectory(f, "waiting"), "launch.json");
  assert.ok((await lstat(slotPath(f.registry, launch.slot))).isDirectory());
  assert.equal((await observeImplementer(entry, { registry: f.registry, action: "cancel" })).phase, "blocked");
});

test("raw echoes, surviving descendants, native failures, quota and out-of-scope files never admit completion", linuxOnly, async (t) => {
  for (const [behavior, phase, reason] of [
    ["echo", "blocked", /missing-or-conflicting-native-session/],
    ["descendant", "stopped", /surviving-descendants/],
    ["tamper", "blocked", /out-of-scope/],
    ["git-touch", "blocked", /protected Git metadata/],
    ["auth", "blocked", /dedicated-authentication/],
    ["stdout-quota", "stopped", /stdout-quota/],
    ["false-turn", "stopped", /supervisor-turn-limit/],
  ]) {
    const f = await fixture(t);
    const entry = await f.assignment(behavior, behavior);
    const [result] = await run(f, [entry]);
    assert.equal(result.phase, phase, JSON.stringify(result));
    assert.match(result.reason, reason);
    if (["echo", "tamper", "git-touch"].includes(behavior)) await assert.rejects(lstat(resultPath(f, behavior)), { code: "ENOENT" });
    else assert.equal(result.result.status, phase);
  }
});

test("recovery can validate a late result once and refuses a substituted result", linuxOnly, async (t) => {
  const f = await fixture(t);
  const entry = await f.assignment("late", "late");
  const [result] = await run(f, [entry]);
  assert.equal(result.phase, "completed", result.reason);
  const attempt = attemptDirectory(f, "late");
  await unlink(path.join(attempt, "publication.json")); // Recreate the publication/readback crash boundary.
  const recovered = await observeImplementer(entry, { registry: f.registry, action: "recover" });
  assert.deepEqual(recovered.result, result.result);
  const filename = resultPath(f, "late");
  const changed = { ...result.result, requestSha256: "0".repeat(64) };
  await chmod(filename, 0o600);
  await writeFile(filename, jsonBytes(changed));
  await chmod(filename, 0o400);
  assert.equal((await observeImplementer(entry, { registry: f.registry, action: "recover" })).phase, "blocked");
});

test("wrong order, changed scope and unapproved role override stop before native preflight", linuxOnly, async (t) => {
  for (const behavior of ["order", "scope", "override", "unsafe", "expired", "inference"]) {
    const f = await fixture(t);
    let options;
    if (behavior === "order") options = { task: "2.1" };
    if (behavior === "scope") options = { grant: { mutablePaths: ["outside.txt"] } };
    if (behavior === "expired") options = { grant: { expiresAt: Date.now() - 1 } };
    if (behavior === "inference") options = { grant: { inference: await f.locator("wrong-inference.json", {}) } };
    if (behavior === "unsafe") options = { r: { mutablePaths: ["../outside"] } };
    if (behavior === "override") {
      const hostPin = await f.locator("override.json", { ...f.hostValue, override: { attempt: "override",
        expiresAt: f.expiresAt, pair: f.pair } });
      options = { hostPin };
    }
    const entry = await f.assignment(behavior, "valid", options);
    const [result] = await run(f, [entry], { runProbe: () => assert.fail("unadmitted run reached the sandbox") });
    assert.equal(result.phase, "blocked", JSON.stringify(result));
    assert.doesNotMatch(result.reason, /unadmitted run reached/);
    await assert.rejects(lstat(resultPath(f, behavior)), { code: "ENOENT" });
    await assert.rejects(lstat(claimPath(f.registry, repository, change)), { code: "ENOENT" }, behavior);
    const [retry] = await run(f, [await f.assignment("valid-after-" + behavior)]);
    assert.equal(retry.phase, "completed", retry.reason);
  }
});

test("approved paired override and separately mapped conflicting batch entries", linuxOnly, async (t) => {
  const f = await fixture(t);
  const override = { attempt: "override", expiresAt: f.expiresAt, pair: f.pair };
  const hostPin = await f.locator("valid-override.json", { ...f.hostValue, override });
  const entries = [await f.assignment("override", "valid", { hostPin, grant: { overrideSha256: hash(jsonBytes(override)) } }),
    await f.assignment("conflict")];
  const results = await run(f, entries);
  assert.deepEqual(results.map((item) => item.attempt), ["override", "conflict"]);
  assert.deepEqual(results.map((item) => item.phase).sort(), ["completed", "occupied"], JSON.stringify(results));
  if (results[0].result) assert.equal(results[0].result.runtime.configurationSource, "per-run-override");
});

test("bounded foreground run rejects out-of-budget turns, stream limits and ambiguous mapping", linuxOnly, async (t) => {
  const f = await fixture(t);
  const entry = await f.assignment("over", "valid", { grant: { limits: { maxTurns: 500, stdoutBytes: 9000000 } } });
  const [result] = await run(f, [entry]);
  assert.equal(result.phase, "blocked");
  assert.match(result.reason, /finite wall-clock/);
  await assert.rejects(run(f, [entry, entry]), /mapping is ambiguous/);
});

test("a killed foreground launcher leaves an original supervisor that can publish one late handover on recovery", linuxOnly, async (t) => {
  const f = await fixture(t);
  const entry = await f.assignment("recovery", "recover", { grant: { limits: { timeoutMs: 15000 } } });
  const attempt = attemptDirectory(f, "recovery");
  const release = path.join(f.pair.implementer.home, "release-after-launcher-exit");
  const runtime = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-runtime.mjs", import.meta.url).href;
  const childCode = `
import { writeSync } from "node:fs";
import { runImplementers } from ${JSON.stringify(runtime)};
const [serialized, registry] = process.argv.slice(1);
await runImplementers([JSON.parse(serialized)], {
  registry, runProbe: async () => ({ proof: [] }),
  emit: ({ phase }) => { if (phase === "running") writeSync(1, "ready"); },
});
`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", childCode, JSON.stringify(entry), f.registry],
    { stdio: ["ignore", "pipe", "pipe"] });
  const exited = once(child, "exit");
  let early;
  let supervisor;
  let worker;
  let session;
  let timer;
  try {
    const ready = await Promise.race([once(child.stdout, "data").then(([value]) => value.toString()),
      exited.then(([code, signal]) => `early exit (${code ?? signal})`),
      new Promise((resolve) => { timer = setTimeout(() => resolve("startup timeout"), 8000); })]);
    assert.equal(ready, "ready");
    supervisor = await readState(attempt, "supervisor.json");
    worker = await readState(attempt, "worker.json");
    const sessionDeadline = Date.now() + 3000;
    while (!(session = await readState(attempt, "session.json", true)) && Date.now() < sessionDeadline) await delay(25);
    assert.ok(session?.session, "The original supervisor must record the native session before the kill");
    assert.notEqual(supervisor.process.pid, child.pid);
    assert.equal(child.kill("SIGKILL"), true);
    assert.deepEqual(await exited, [null, "SIGKILL"]);
    await assert.rejects(lstat(resultPath(f, "recovery")), { code: "ENOENT" });
    assert.equal(await readState(attempt, "settlement.json", true), null);
    early = await observeImplementer(entry, { registry: f.registry, action: "recover" });
    assert.equal(early.phase, "running", early.reason);
    assert.equal(early.session, session.session);
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null && child.signalCode === null && !child.killed && child.pid) child.kill("SIGKILL");
    await exited.catch(() => {});
    await writeFile(release, "", { flag: "wx" });
  }
  const deadline = Date.now() + 4500;
  let value;
  do {
    value = await observeImplementer(entry, { registry: f.registry, action: "recover" });
    if (value.phase === "completed" || value.phase === "blocked") break;
    await delay(100);
  } while (Date.now() < deadline);
  assert.equal(value.phase, "completed", value.reason);
  assert.equal(value.result.runtime.session, early.session);
  const settlement = await readState(attempt, "settlement.json");
  assert.deepEqual(settlement.process, supervisor.process);
  assert.deepEqual(settlement.binding, supervisor.binding);
  assert.deepEqual(await readState(attempt, "worker.json"), worker);
  assert.equal(settlement.result.quiescent, true);
  assert.equal(value.settlementSha256, hash(jsonBytes(settlement)));
  const publication = await readState(attempt, "publication.json");
  const sealed = await readFile(resultPath(f, "recovery"));
  assert.equal(publication.resultSha256, hash(sealed));
  const replay = await observeImplementer(entry, { registry: f.registry, action: "recover" });
  assert.deepEqual(replay.result, value.result);
  assert.deepEqual(await readState(attempt, "publication.json"), publication);
  assert.deepEqual(await readFile(resultPath(f, "recovery")), sealed);
});

test("independent repositories keep independent foreground batch results", linuxOnly, async (t) => {
  const first = await fixture(t, "one");
  const second = await fixture(t, "two");
  const entryOne = await first.assignment("first");
  const entryTwo = await second.assignment("second");
  // Move the second repository and its approval to a distinct normalized origin for this fixture.
  const other = "github.com/fixture/other";
  second.git(second.workspace, "remote", "set-url", "origin", "https://" + other + ".git");
  const approvalValue = JSON.parse(await readFile(entryTwo.approval.path, "utf8"));
  entryTwo.approval = await second.locator("other-approval.json", { ...approvalValue, repository: other });
  const grantValue = JSON.parse(await readFile(entryTwo.grant.path, "utf8"));
  entryTwo.request.authority.approvalReference = entryTwo.approval.path;
  entryTwo.request.authority.executionReference = path.join(second.dir("trusted"), "other-grant.json");
  const requestSha256 = hash(requestBytes(entryTwo.request));
  const otherInference = JSON.parse(await readFile(grantValue.inference.path, "utf8"));
  const inference = await second.locator("other-inference.json", { ...otherInference, requestSha256 });
  entryTwo.grant = await second.locator("other-grant.json", {
    ...grantValue, repository: other, approvalSha256: entryTwo.approval.sha256, requestSha256, inference,
  });
  const results = await run(first, [entryOne, entryTwo]);
  assert.deepEqual(results.map(({ attempt, phase }) => [attempt, phase]), [["first", "completed"], ["second", "completed"]],
    JSON.stringify(results.map(({ phase, reason }) => ({ phase, reason }))));
  assert.notEqual(results[0].result.runtime.session, results[1].result.runtime.session);
});

test("Goal-First binds its sole native outcome and governed contract independently of the normalized Git plan", linuxOnly, async (t) => {
  const good = await fixture(t, "goal", "goal-first");
  const [completed] = await run(good, [await good.assignment("goal")]);
  assert.equal(completed.phase, "completed", completed.reason);
  const drifted = await fixture(t, "drifted", "goal-first");
  const [blocked] = await run(drifted, [await drifted.assignment("drifted", "another outcome")]);
  assert.equal(blocked.phase, "blocked");
  assert.match(blocked.reason, /Goal Contract digest or invocation changed/);
});

test("prospective Goal-First admission reports the default, finite overrides and a tighter held window", linuxOnly, async (t) => {
  for (const [label, setting, expiresIn, expected] of [
    ["default", null, null, 1800000],
    ["override", 2100000, null, 2100000],
    ["tight", null, 40000, null],
    ["invalid", 10800001, null, /host deadline override/],
    ["exhausted", null, 10000, /deadline cannot admit/],
  ]) {
    await t.test(label, async (t) => {
      const f = await fixture(t, label, "goal-first", true);
      const hostPin = setting === null ? f.host : await f.locator("override-time.json", { ...f.hostValue, goalFirstTimeoutMs: setting });
      const entry = await f.assignment(label, "valid", { hostPin,
        grant: expiresIn === null ? {} : { expiresAt: Date.now() + expiresIn } });
      const events = [];
      const [result] = await run(f, [entry], { emit: (event) => events.push(event) });
      if (expected instanceof RegExp) {
        assert.equal(result.phase, "blocked");
        assert.match(result.reason, expected);
        await assert.rejects(lstat(attemptDirectory(f, label)), { code: "ENOENT" });
        return;
      }
      assert.equal(result.phase, "completed", result.reason);
      const { timeoutMs } = events.find(({ phase }) => phase === "supervisor-armed");
      if (expected !== null) assert.equal(timeoutMs, expected);
      else assert.ok(timeoutMs > 0 && timeoutMs < expiresIn - 28000);
      const spawnSpec = await readState(attemptDirectory(f, label), "spawn.json");
      assert.equal(spawnSpec.timeoutMs, timeoutMs);
    });
  }
});

test("productive supervisor timeout permits one sealed same-outcome continuation", linuxOnly, async (t) => {
  const f = await fixture(t, "productive", "goal-first", true);
  const nextHost = (name) => f.locator(name + "-host.json", { ...f.hostValue, goalFirstTimeoutMs: 450,
    pair: { ...f.pair, reviewer: { ...f.pair.reviewer, session: randomUUID() } } });
  const firstEntry = await f.assignment("timeout-first", "valid", { hostPin: await nextHost("first") });
  const [first] = await run(f, [firstEntry]);
  assert.equal(first.reason, "timeout");
  assert.equal(first.result.status, "stopped");
  assert.equal(first.quiescent, true);
  assert.deepEqual(Object.keys(first.result.outputs), ["allowed.txt"]);
  assert.deepEqual((await observeImplementer(firstEntry, { registry: f.registry, action: "recover" })).result, first.result);

  async function continuation(entry, result, attempt, { releaseSlot = true, wrongSeal = false } = {}) {
    const previousAttempt = entry.request.identity.attempt;
    const directory = attemptDirectory(f, previousAttempt);
    const launch = await readState(directory, "launch.json");
    const progress = await readState(directory, "timeout-progress.json");
    const publication = await readState(directory, "publication.json");
    if (releaseSlot) {
      const release = await f.locator(previousAttempt + "-release.json", { schemaVersion: 1, kind: "exclusive-runtime-release",
        action: "release-slot", change, attempt: previousAttempt, claimId: launch.claimId,
        settlementSha256: result.settlementSha256, orchestrator: entry.request.authority.orchestrator,
        quiescent: true, falloutVerified: true });
      const released = await observeImplementer(entry, { registry: f.registry, action: "release-slot", release });
      assert.equal(released.phase, "slot-released", released.reason);
    }
    return f.locator(attempt + "-continue.json", { schemaVersion: 1, kind: "exclusive-runtime-continuation",
      change, plan: f.plan, planDigest: f.planDigest, previousAttempt, attempt, task: "1.1",
      orchestrator: entry.request.authority.orchestrator, priorResultSha256: publication.resultSha256,
      priorSettlementSha256: result.settlementSha256, reason: "supervisor-timeout",
      verifiedProgress: true, progressSha256: wrongSeal ? "0".repeat(64) : hash(jsonBytes(progress)) });
  }
  async function successor(name, continuation, extra = {}) {
    return f.assignment(name, "valid", { predecessor: "timeout-first", hostPin: await nextHost(name),
      ...extra, grant: { continuation, ...extra.grant } });
  }
  async function refused(entry, reason) {
    const [result] = await run(f, [entry], { runProbe: () => assert.fail("refused successor reached preflight") });
    assert.equal(result.phase, "blocked", result.reason);
    assert.match(result.reason, reason);
    await assert.rejects(lstat(attemptDirectory(f, entry.request.identity.attempt)), { code: "ENOENT" });
  }
  await refused(await successor("unreleased", await continuation(firstEntry, first, "unreleased", { releaseSlot: false })), /slot-release/);
  const altered = await continuation(firstEntry, first, "altered", { wrongSeal: true });
  await refused(await successor("altered", altered), /missing, stale or out-of-scope progress/);
  const drift = await continuation(firstEntry, first, "drift", { releaseSlot: false });
  await refused(await successor("drift", drift, { r: { scope: ["Different scope"] } }), /changed the approved outcome or scope/);
  const stale = await continuation(firstEntry, first, "stale", { releaseSlot: false });
  const output = path.join(f.workspace, "allowed.txt");
  const saved = await readFile(output);
  await writeFile(output, "stale");
  await refused(await successor("stale", stale), /missing, stale or out-of-scope progress/);
  await writeFile(output, saved);
  const exhausted = await continuation(firstEntry, first, "exhausted", { releaseSlot: false });
  await refused(await successor("exhausted", exhausted, { grant: { limits: { corrections: 0 } } }), /correction budget exhausted/);
  const secondEntry = await successor("timeout-second", await continuation(firstEntry, first, "timeout-second", { releaseSlot: false }));
  const [second] = await run(f, [secondEntry]);
  assert.equal(second.reason, "timeout");
  assert.notEqual(second.result.runtime.session, first.result.runtime.session);
  const successorLaunch = await readState(attemptDirectory(f, "timeout-second"), "launch.json");
  assert.equal(successorLaunch.timeoutContinuation.correctionsUsed, 1);
  assert.equal(successorLaunch.timeoutContinuation.previousAttempt, "timeout-first");
  assert.equal(successorLaunch.timeoutContinuation.settlementSha256, first.settlementSha256);
  assert.ok(successorLaunch.timeoutContinuation.priorElapsedMs >= 400);
  assert.ok(successorLaunch.timeoutContinuation.elapsedWallMs >= successorLaunch.timeoutContinuation.priorElapsedMs);
  const third = await f.assignment("third", "valid", { predecessor: "timeout-second", hostPin: await nextHost("third"),
    grant: { continuation: await continuation(secondEntry, second, "third") } });
  await refused(third, /continuation was consumed/);
});

test("a timeout with empty or out-of-scope checkout output seals no reusable progress", linuxOnly, async (t) => {
  for (const name of ["timeout-empty", "timeout-outside"]) {
    const f = await fixture(t, name, "goal-first", true);
    const hostPin = await f.locator("short-time.json", { ...f.hostValue, goalFirstTimeoutMs: 450 });
    const entry = await f.assignment(name, "valid", { hostPin });
    const [result] = await run(f, [entry]);
    if (name === "timeout-empty") assert.equal(result.reason, "timeout");
    else assert.match(result.reason, /out-of-scope/);
    assert.equal(await readState(attemptDirectory(f, name), "timeout-progress.json", true), null);
  }
});


test("schema-4 explicit Codex 0.172 uses its checked version and qualified identity", linuxOnly, async (t) => {
  const f = await fixture(t, "explicit-172", "goal-first", false, "0.172.0");
  const hostPin = await explicitHost(t, f, undefined, "claude", true);
  const entry = await f.assignment("explicit-172", "valid", { hostPin });
  const [result] = await run(f, [entry], { standalone: true });
  assert.equal(result.phase, "completed", result.reason);
  const launch = await readState(attemptDirectory(f, "explicit-172"), "launch.json");
  assert.equal(launch.roleAudit.implementer.runtimeVersion.observedVersion, "0.172.0");
  assert.equal(launch.roleAudit.implementer.runtimeVersion.comparison, "passed");
});


test("schema-4 rejects a checked Codex version mismatch", linuxOnly, async (t) => {
  const f = await fixture(t, "explicit-172", "goal-first", false, "0.172.0");
  const hostPin = await explicitHost(t, f, "version", "claude", true);
  const entry = await f.assignment("explicit-172-mismatch", "valid", { hostPin });
  const [result] = await run(f, [entry], { standalone: true });
  assert.equal(result.phase, "unsupported");
  assert.match(result.reason, /version/i);
});

test("POSIX Core requires exact Codex authority, linked workspace and socket pins", async (t) => {
  const f = await fixture(t, "posix-core");
  const posixCore = { path: f.dir("qualification"), sha256: "a".repeat(64) };
  const entry = { ...await f.assignment("posix"), posixCore };
  validateInvocation(entry);
  assert.throws(() => validateInvocation({ ...entry, windowsCore: posixCore }), /separately pinned/);
  await assert.rejects(loadAuthority(entry, repository), /matching exact approval/);
  const approved = await f.assignment("qualified-posix", "valid", { grant: { posixCoreSha256: posixCore.sha256 } });
  assert.equal((await loadAuthority({ ...approved, posixCore }, repository)).grant.posixCoreSha256, posixCore.sha256);
  const worker = { executable: { path: f.dir("codex") }, home: f.dir("home"), xdg: f.dir("xdg"),
    codexHome: f.dir("codex-home"), client: "codex" };
  const roles = { pair: { implementer: worker }, roleAudit: { implementer: { qualificationSha256: "q" } } };
  const core = { schemaVersion: 1, kind: "posix-core-implementer-qualification", runtimeSha256: "r",
    workspace: f.workspace, worker: worker.executable, qualification: "q", executable: { path: "/tools/hc" },
    python: { path: "/usr/bin/python3" }, version: "0.1.25", socket: "/run/user/1/herdr-core/default.sock",
    socketId: "1:2", coreId: "a".repeat(32), supervisor: "independent" };
  const env = { PATH: "/tools", HC_TERMINAL_SOCKET: core.socket };
  const status = { core: { id: core.coreId }, version: core.version, pid: 321, holder: { instance: "b".repeat(32) } };
  const bind = overrides => bindPosixCore(entry, roles, "r", f.registry, { platform: "linux", env,
    identifyWorkspace: file => ({ path: file }),
    trustedPath: file => file, readQualification: () => core, identify: () => "1:2", verifyPin: () => {},
    readGit: () => f.dir("worktrees", "one") + "\n" + f.dir("common"),
    run: (_, [verb]) => verb === "--version" ? "hc " + core.version : jsonBytes(status), ...overrides });
  const result = await bind();
  assert.equal(result.holder, status.holder.instance);
  assert.equal(result.environment.HC_TERMINAL_SOCKET, core.socket);
  assert.equal(result.environment.SystemRoot, undefined);
  await assert.rejects(bind({ platform: "darwin" }), /containment/);
  await assert.rejects(bind({ identify: () => "2:3" }), /qualification/);
  await assert.rejects(bind({ env: { ...env, HERDR_ENV: "1" } }), /Ambiguous/);
  await assert.rejects(bind({ readGit: () => [f.workspace, f.workspace].join("\n") }), /linked/);
  if (process.platform === "linux") {
    await chmod(f.workspace, 0o755);
    const calls = [];
    await assert.rejects(bind({ identifyWorkspace: undefined, run: (_, argv) => calls.push(argv) }),
      /Core worktree path or ACL/);
    assert.deepEqual(calls, []);
    await assert.rejects(lstat(claimPath(f.registry, repository, change)), { code: "ENOENT" });
    await chmod(f.workspace, 0o700);
    assert.deepEqual(await bind({ identifyWorkspace: undefined }), result);
  }
});

test("POSIX Core hands private input to the Linux subreaper only after terminal readback", linuxOnly, async t => {
  const f = await fixture(t, "posix-request");
  const server = createServer();
  const socket = f.dir("hc.sock");
  server.listen(socket);
  await once(server, "listening");
  t.after(() => server.close());
  const endpoint = await lstat(socket);
  for (const outcome of ["valid", "multiplexer", "binding", "digest", "pid", "SIGHUP", "SIGTERM", "SIGINT"]) {
    const directory = f.dir(outcome);
    await fsPromises.mkdir(directory, { mode: 0o700 });
    const cwd = await lstat(directory);
    const input = Buffer.from("private request");
    const binding = { requestSha256: hash(input), nonce: randomUUID() };
    const signal = outcome.startsWith("SIG");
    const argv = signal ? ["/bin/sleep", "10"] : ["/bin/cat"];
    const spec = { binding, argv, cwd: directory, env: {}, timeoutMs: 5000, stdoutLimit: 256,
      stderrLimit: 256, deadlineMs: Date.now() + 5000, maxTurns: 1, socket,
      socketId: endpoint.dev + ":" + endpoint.ino, directoryId: cwd.dev + ":" + cwd.ino };
    await writeState(directory, "core-spawn.json", spec);
    const supervisor = fileURLToPath(new URL(
      "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.py", import.meta.url));
    const child = spawn("/usr/bin/python3", ["-I", "-B", supervisor, "--posix-core", directory, hash(jsonBytes(spec))],
      { cwd: directory, env: { HC_TERMINAL_ID: "t1", HC_TERMINAL_SOCKET: socket }, stdio: "ignore" });
    const exited = once(child, "exit");
    await writeState(directory, "core-terminal.json", { pid: outcome === "pid" ? 0 : child.pid, address: "t1", owner: binding.nonce });
    await writeState(directory, "core-request.json", { binding: outcome === "binding" ? {} : binding,
      input: outcome === "digest" ? "" : input.toString("base64"), prohibitMultiplexers: outcome !== "multiplexer" });
    if (signal) {
      while (!await readState(directory, "delivered.json", true)) {
        assert.ok(Date.now() < spec.deadlineMs);
        await delay(10);
      }
      assert.ok(child.kill(outcome));
    }
    assert.deepEqual(await exited, [outcome === "valid" || signal ? 0 : 1, null]);
    const state = await supervisorState(directory, binding);
    if (signal) {
      assert.equal(state.settlement.result.outcome, "cancelled");
      assert.equal(state.settlement.result.quiescent, true);
    } else if (outcome === "valid") {
      assert.equal(state.settlement.result.stdout, input.toString("base64"));
      assert.ok(state.settlement.result.quiescent);
    } else assert.equal(state.worker, null);
  }
});

test("POSIX Core launch verifies native argv and original terminal through Linux settlement", linuxOnly, async t => {
  const f = await fixture(t, "core-transport");
  const directory = f.dir("attempt");
  await fsPromises.mkdir(directory, { mode: 0o700 });
  const workspace = f.dir("linked");
  await fsPromises.mkdir(workspace, { mode: 0o700 });
  const server = createServer();
  const socket = f.dir("core.sock");
  server.listen(socket);
  await once(server, "listening");
  t.after(() => server.close());
  const endpoint = await lstat(socket);
  const input = Buffer.from("synthetic private input");
  const binding = { requestSha256: hash(input), nonce: randomUUID() };
  const core = { workspace, socket, socketId: endpoint.dev + ":" + endpoint.ino,
    python: { path: "/usr/bin/python3" }, version: "0.1.23", coreId: "a".repeat(32), holder: "b".repeat(32), serverPid: 12 };
  const status = { core: { id: core.coreId }, version: core.version, pid: core.serverPid, holder: { instance: core.holder } };
  let row;
  const cli = { run(_, args) {
    if (args[0] === "server") return jsonBytes(status);
    if (args[0] === "get") return jsonBytes(row);
    assert.equal(args[0], "run");
    assert.ok(args.includes("--no-parent"));
    const argv = args.slice(args.indexOf("--") + 1);
    assert.equal(argv[0], core.python.path);
    assert.equal(argv[4], "--posix-core");
    assert.ok(!args.join(" ").includes(input.toString()));
    const child = spawn(argv[0], argv.slice(1), { cwd: workspace, stdio: "ignore",
      env: { HC_TERMINAL_ID: "t5", HC_TERMINAL_SOCKET: socket } });
    row = { address: "t5", created_ms: 123, pid: child.pid, argv, identity: "original", cwd: workspace,
      name: args[args.indexOf("--name") + 1], labels: { "openspec-attempt": binding.nonce },
      state: "live", keep: false, parent: null };
    child.once("exit", code => Object.assign(row, { state: "finished", exit_code: code, reason: "exited" }));
    return jsonBytes({ address: row.address });
  } };
  const supervisor = await startCoreSupervisor(directory, { command: "/bin/cat", args: [], cwd: workspace, input, env: {} },
    binding, { timeoutMs: 5000, stdoutBytes: 512, stderrBytes: 512, maxTurns: 1 }, core,
    await privateCheckoutIdentity(workspace), Date.now() + 5000, cli);
  assert.ok(await supervisor.wait);
  const result = await coreSupervisorState(directory, binding, core, cli);
  assert.equal(result.phase, "settled");
  assert.equal(result.state.settlement.result.stdout, input.toString("base64"));
  row.pid++;
  assert.equal((await coreSupervisorState(directory, binding, core, cli)).phase, "unknown");
});
