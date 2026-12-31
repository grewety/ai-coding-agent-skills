import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { fixtureTest as test } from "./test-shards.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { applySetup, previewSetup, readWorksetOpener } from "../skills/software-development/openspec-delivery/scripts/agent-setup.mjs";
import { hashBytes, inspectPinnedFile, jsonBytes, privatePath, privateTemporaryDirectory } from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";
import { readRoleBindings } from "../skills/software-development/openspec-delivery/scripts/agent-role-config.mjs";
import { detectAgents, observeVersion, resolveInstalledExecutable } from "../skills/software-development/openspec-delivery/scripts/agent-discovery.mjs";
import { detectAgents as detectOrchestrationAgents, observeVersion as observeOrchestrationVersion } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { nativeRoleBinding } from "../skills/software-development/openspec-delivery/scripts/agent-role-adapters.mjs";
import { pilotDisposition, qualificationInventory } from "../skills/software-development/openspec-delivery/scripts/adapter-qualification.mjs";
import { checkRoleIndependence, roleConfig, verifyEffectiveRole } from "../skills/software-development/openspec-delivery/scripts/role-config.mjs";
import { auditVersion, reportedVersion } from "../skills/software-development/openspec-delivery/scripts/runtime-version.mjs";

const windowsHost = process.platform === "win32";
const executableName = name => windowsHost ? name + ".exe" : name;
const retryableCleanupErrors = new Set(["EBUSY", "EPERM", "ENOTEMPTY"]);

async function removeFixture(root) {
  if (!windowsHost) {
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    return;
  }
  // Handles can briefly outlive fixture processes. The retry delays total 5.5 seconds.
  for (let attempt = 0; ; attempt++) {
    try {
      await rm(root, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 10 || !retryableCleanupErrors.has(error.code)) throw error;
      await delay((attempt + 1) * 100);
    }
  }
}

function registerFixtureCleanup(t, root, remove = removeFixture) {
  const previousPath = process.env.PATH;
  t.after(() => {
    if (windowsHost) {
      if (previousPath === undefined) delete process.env.PATH;
      else process.env.PATH = previousPath;
    }
    return remove(root);
  });
  if (windowsHost) process.env.PATH = root;
}

let nativeFixture;
function executableFixture(root, name, shellBody) {
  const command = path.join(root, executableName(name));
  if (windowsHost && !nativeFixture) {
    const source = path.join(root, "fixture.cs");
    const output = path.join(root, "native-fixture.exe");
    writeFileSync(source, `using System;
using System.IO;
class Fixture {
  public static void Main(string[] args) {
    if (args.Length == 2 && args[0] == "--timeout-witness") {
      File.WriteAllText(args[1], System.Diagnostics.Process.GetCurrentProcess().Id.ToString());
      System.Threading.Thread.Sleep(60000);
      Console.WriteLine("2.2.0");
      return;
    }
    string command = Path.GetFileNameWithoutExtension(Environment.GetCommandLineArgs()[0]);
    if (args.Length != 0 && args[0] == "--version") Console.WriteLine(command == "agy" ? "1.5.21" : "codex-cli 0.172.0");
    else foreach (string arg in args) Console.WriteLine(arg);
  }
}`);
    const csc = path.join(process.env.SystemRoot, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe");
    const result = spawnSync(csc, ["/nologo", "/target:exe", "/out:" + output, source], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    nativeFixture = readFileSync(output);
  }
  const bytes = windowsHost ? nativeFixture : Buffer.from(shellBody);
  writeFileSync(command, bytes, { mode: 0o700 });
  return { path: command, sha256: hashBytes(bytes) };
}
function fixture(t) {
  const root = privateTemporaryDirectory("agent-setup-");
  registerFixtureCleanup(t, root);
  const directory = path.join(root, "host");
  const workspace = path.join(root, "workspace");
  mkdirSync(directory, { mode: 0o700 });
  mkdirSync(workspace, { mode: 0o700 });
  const executableBytes = '#!/bin/sh\nif [ "$1" = "--version" ]; then printf "codex-cli 0.172.0\\n"; else printf "%s\\n" "$@"; fi\n';
  const executable = executableFixture(root, "codex", executableBytes);
  const command = executable.path;
  const codex = { client: "codex", provider: "openai", model: "gpt-fixture", reasoningEffort: "high", executable };
  return { root, workspace, command, executable, codex, input: { schemaVersion: 2, directory,
    roles: { orchestrator: codex, implementer: codex, helper: null }, interPacketDelayMs: 100, maxBudgetUsd: 1,
    reviewer: { client: "claude", model: "claude-fixture", timeoutMs: 5000 } } };
}

test("Windows fixture teardown restores PATH even when removal fails", { skip: !windowsHost && "requires Windows PATH isolation" }, () => {
  const previousPath = process.env.PATH;
  const root = path.resolve("agent-setup-fixture-path");
  const callbacks = [];
  const locked = Object.assign(new Error("fixture remains locked"), { code: "EBUSY" });
  try {
    registerFixtureCleanup({ after: callback => callbacks.push(callback) }, root, directory => {
      assert.equal(directory, root);
      assert.equal(process.env.PATH, previousPath);
      throw locked;
    });
    assert.equal(process.env.PATH, root);
    assert.equal(callbacks.length, 1);
    assert.throws(callbacks[0], error => error === locked);
    assert.equal(process.env.PATH, previousPath);
  } finally {
    if (previousPath === undefined) delete process.env.PATH;
    else process.env.PATH = previousPath;
  }
});

test("Windows verifies private ACLs beyond the legacy path limit", { skip: !windowsHost && "requires native NTFS ACLs" }, (t) => {
  const root = privateTemporaryDirectory("long-acl-");
  t.after(() => removeFixture(root));
  const directory = path.join(root, "a".repeat(150), "b".repeat(150));
  mkdirSync(directory, { recursive: true });
  assert.ok(directory.length > 260);
  assert.equal(privatePath(directory), true);
  const icacls = path.join(process.env.SystemRoot, "System32", "icacls.exe");
  const grant = spawnSync(icacls, [path.toNamespacedPath(directory), "/grant", "*S-1-1-0:(RX)"], { encoding: "utf8" });
  assert.equal(grant.status, 0, grant.stdout + grant.stderr);
  assert.equal(privatePath(directory), false);
  const removeGrant = spawnSync(icacls, [path.toNamespacedPath(directory), "/remove:g", "*S-1-1-0"], { encoding: "utf8" });
  assert.equal(removeGrant.status, 0, removeGrant.stdout + removeGrant.stderr);
  assert.equal(privatePath(directory), true);
  const junction = path.join(root, "junction");
  symlinkSync(directory, junction, "junction");
  assert.equal(privatePath(junction), false);
});

test("version audits preserve observed identity and independent checks", (t) => {
  assert.equal(auditVersion({}, "0.171.0", "0.171.0").comparison, "passed");
  assert.equal(auditVersion({ maxVersion: "0.172.0" }, "0.172.0", "0.171.0").comparison, "passed");
  assert.throws(() => auditVersion({}, "0.171.0-beta.1", "0.171.0"), /below/);
  assert.throws(() => auditVersion({ maxVersion: "0.171.0" }, "0.172.0", "0.171.0"), /above/);
  assert.throws(() => auditVersion({ versionPolicy: "exact", exactVersion: "0.171.0" }, "0.172.0"), /exactVersion/);
  const { codex } = fixture(t);
  const observed = { ...codex, executableSha256: codex.executable.sha256, version: "0.170.0" };
  assert.equal(verifyEffectiveRole({ ...codex, versionCheck: false }, observed).runtimeVersion.comparison, "disabled");
  assert.throws(() => verifyEffectiveRole({ ...codex, versionCheck: false }, { ...observed, executableSha256: "0".repeat(64) }), /pin mismatch/);
  assert.throws(() => verifyEffectiveRole(codex, { ...observed, reasoningEffort: "low" }), /reasoning effort/);
  assert.throws(() => checkRoleIndependence({ provider: "openai", session: "one" }, { provider: "openai", session: "two" }), /provider/);
  assert.throws(() => checkRoleIndependence({ provider: "openai", session: "one" }, { provider: "anthropic", session: "one" }), /session/);
});

test("Windows discovery validates script shims but native resolution still requires an executable", { skip: process.platform !== "win32" }, (t) => {
  const root = makePrivateTempDir("agent-shim-");
  t.after(() => removeFixture(root));
  for (const extension of [".cmd", ".ps1", ".bat"]) {
    const file = path.join(root, "openspec" + extension);
    writeFileSync(file, extension === ".ps1" ? '[Console]::WriteLine("2.2.0")\n' : "@echo 2.2.0\r\n");
    const discover = (run) => detectAgents({ searchPath: root, run }).find(({ client }) => client === "openspec");
    const record = discover();
    assert.equal(record.status, "present", extension);
    assert.equal(record.executable, file, extension);
    assert.equal(record.version, "2.2.0", extension);
    assert.equal(discover(() => ({ status: 0, stdout: "unexpected" })).status, "unavailable");
    assert.throws(() => resolveInstalledExecutable("openspec", { searchPath: root }), /native executable unavailable/);
    unlinkSync(file);
  }
  const nativeRoot = path.join(root, "native");
  mkdirSync(nativeRoot);
  const openspec = path.join(nativeRoot, "openspec.exe");
  const grok = path.join(nativeRoot, "grok-build.exe");
  writeFileSync(openspec, "native discovery fixture");
  writeFileSync(grok, "legacy discovery fixture");
  writeFileSync(path.join(root, "openspec.cmd"), "@exit /b 1\r\n");
  writeFileSync(path.join(root, "grok.cmd"), "@exit /b 1\r\n");
  const run = (file) => file === openspec ? { status: 0, stdout: "2.2.0" } :
    file === grok ? { status: 0, stdout: "grok-build 0.1.0" } : { status: 1 };
  const searchPath = [root, nativeRoot].join(path.delimiter);
  for (const detect of [detectAgents, detectOrchestrationAgents]) {
    const records = detect({ searchPath, run });
    assert.equal(records.find(({ client }) => client === "openspec").executable, openspec);
    assert.equal(records.find(({ client }) => client === "grok-build").executable, grok);
  }
  const shims = path.join(root, "Program Files (x86)");
  mkdirSync(shims);
  const ps = path.join(shims, "openspec.ps1");
  writeFileSync(path.join(shims, "openspec.cmd"), "@exit /b 1\r\n");
  writeFileSync(ps, '[Console]::WriteLine("2.2.0")\n');
  assert.equal(detectAgents({ searchPath: shims }).find(({ client }) => client === "openspec").executable, ps);
  unlinkSync(ps);
  for (const extension of [".cmd", ".bat"]) {
    const batch = path.join(shims, "openspec" + extension);
    writeFileSync(batch, "@echo 2.2.0\r\n");
    assert.equal(detectAgents({ searchPath: shims }).find(({ client }) => client === "openspec").executable, batch);
    unlinkSync(batch);
  }
  const alias = path.join(shims, "openspec.exe");
  const otherShim = path.join(shims, "other.cmd");
  writeFileSync(otherShim, "@echo 2.2.0\r\n");
  symlinkSync(otherShim, alias, "file");
  assert.throws(() => resolveInstalledExecutable("openspec", { searchPath: shims }), /native executable unavailable/);
  assert.equal(detectAgents({ searchPath: shims }).find(({ client }) => client === "openspec").status, "unavailable");
  writeFileSync(path.join(root, "openspec.ps1"), '[Console]::WriteLine("2.2.0")\n');
  assert.equal(detectAgents({ searchPath: root }).find(({ client }) => client === "openspec").executable,
    path.join(root, "openspec.ps1"));
  const shim = path.join(root, "grok.cmd");
  const otherExtension = path.join(root, "grok.txt");
  unlinkSync(shim);
  writeFileSync(otherExtension, "not a shim");
  symlinkSync(otherExtension, shim, "file");
  const probe = (file) => {
    assert.notEqual(file, otherExtension);
    return run(file);
  };
  assert.equal(detectAgents({ searchPath, run: probe }).find(({ client }) => client === "grok-build").executable, grok);
});

test("Windows shim probe settles the descendant on timeout", { skip: !windowsHost && "requires native Windows Job containment" }, async (t) => {
  const root = makePrivateTempDir("agent-shim-timeout-");
  t.after(() => removeFixture(root));
  const escape = (file) => file.replaceAll("'", "''");
  const child = executableFixture(root, "wait", "").path;
  const attempts = [];
  // Retry only without a PID witness. A witnessed timeout runs every assertion.
  for (const backoffMs of [0, 250, 500, 1000]) {
    if (backoffMs) await delay(backoffMs);
    const attempt = attempts.length + 1;
    const shimDirectory = path.join(root, "attempt-" + attempt);
    mkdirSync(shimDirectory);
    const witness = path.join(shimDirectory, "child-pid.txt");
    const launchLog = path.join(shimDirectory, "launch.txt");
    writeFileSync(path.join(shimDirectory, "openspec.ps1"), `
      $ErrorActionPreference = 'Stop'
      [IO.File]::WriteAllText('${escape(launchLog)}', 'PowerShell entered the shim')
      $psi = [Diagnostics.ProcessStartInfo]::new('${escape(child)}', '--timeout-witness "${escape(witness)}"')
      $psi.UseShellExecute = $false
      $psi.CreateNoWindow = $true
      try {
        $worker = [Diagnostics.Process]::Start($psi)
      } catch {
        [IO.File]::AppendAllText('${escape(launchLog)}', ': ' + $_.Exception.Message)
        throw
      }
      $worker.WaitForExit()
    `);
    const started = performance.now();
    const record = detectAgents({ searchPath: shimDirectory }).find(({ client }) => client === "openspec");
    const elapsedMs = performance.now() - started;
    assert.equal(record.status, "unavailable", `attempt ${attempt}`);
    if (!existsSync(witness)) {
      const progress = existsSync(launchLog) ? readFileSync(launchLog, "utf8") : "shim entry was not witnessed";
      attempts.push(`attempt ${attempt} (${Math.round(elapsedMs)} ms): ${progress}`);
      continue;
    }
    assert.ok(elapsedMs >= 5000, `attempt ${attempt} returned after ${Math.round(elapsedMs)} ms before the 5000 ms timeout`);
    const pid = Number(readFileSync(witness, "utf8"));
    assert.ok(Number.isSafeInteger(pid) && pid > 0);
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
    return;
  }
  assert.fail(`the shim descendant must publish its PID before timing out\n${attempts.join("\n")}`);
});
test("discovery redacts raw output and keeps present pilots unsupported", (t) => {
  const { root, executable, codex } = fixture(t);
  const detected = detectAgents({ searchPath: root, run: (_command, args, options) => {
    assert.deepEqual(args, ["--version"]);
    assert.equal(options.env.HOME, "/nonexistent");
    assert.equal(options.env.OPENAI_API_KEY, undefined);
    return { status: 0, stdout: "codex-cli 0.172.0", stderr: "private fixture text" };
  } });
  assert.equal(detected.find(({ client }) => client === "codex").version, "0.172.0");
  assert.ok(!JSON.stringify(detected).includes("private fixture text"));
  assert.match(qualificationInventory(detected).find(({ client }) => client === "hermes").reason, /Executable unavailable/);
  const pilot = pilotDisposition("implementer", codex);
  assert.equal(pilot.status, "unsupported");
  assert.equal(pilot.runtimeVersion.observedVersion, "0.172.0");
  assert.match(pilot.reason, /bounded live proof/);
  assert.throws(() => inspectPinnedFile({ ...executable, sha256: "0".repeat(64) }, { executable: true }), /SHA-256/);
});

test("agy implementer setup pins exact settings and requires separately held, host-bound live controls", (t) => {
  const f = fixture(t);
  const write = (name, bytes, mode = 0o400) => {
    const file = path.join(f.root, name);
    writeFileSync(file, bytes, { mode });
    return { path: file, sha256: hashBytes(bytes) };
  };
  const pin = (name, value) => write(name, jsonBytes(value));
  const executable = executableFixture(f.root, "agy", "#!/bin/sh\nprintf '1.5.21\\n'\n");
  const implementer = { client: "agy", provider: "google", model: "fixture-gemini", reasoningEffort: "medium", transport: "stdin",
    executable, versionPolicy: "exact", exactVersion: "1.5.21", versionCheck: true };
  const options = { workspace: f.workspace };
  const input = { ...f.input, roles: { ...f.input.roles, implementer } };
  const preview = previewSetup(input, options);
  applySetup(input, preview.confirmationSha256, options);
  const { path: file, sha256 } = preview.outputs[1];
  assert.deepEqual(readRoleBindings({ path: file, sha256 }).roles.implementer, roleConfig(implementer));
  const binding = JSON.parse(readFileSync(file, "utf8"));
  const paired = { schemaVersion: 4, proofLevel: "receipt-only", reviewer: input.reviewer,
    secondOpinionReviewer: { client: "codex", model: "gpt-5" } };
  const roles = pin("paired-roles.json", { ...binding, reviewerHost: pin("paired-host.json", paired) });
  assert.equal(readRoleBindings(roles).reviewer.client, "claude");
  const apiKeyFailover = { client: "claude", model: "claude-paid", maxBudgetUsd: 1, maxRunUsd: 2, maxChangeUsd: 3,
    authentication: { mode: "api-key", envFile: path.join(path.dirname(file), "absent") } };
  const hostPin = pin("failover-host.json", { schemaVersion: 4, reviewer: input.reviewer, apiKeyFailover });
  assert.equal(readRoleBindings(pin("failover-roles.json", { ...binding, reviewerHost: hostPin })).reviewer.client, "claude");
  const mixed = pin("mixed-opinion.json", { ...paired, apiKeyFailover });
  assert.throws(() => readRoleBindings(pin("mixed-roles.json", { ...binding, reviewerHost: mixed })));
  const invalid = pin("bad-host.json", { ...paired, secondOpinionReviewer: { ...paired.secondOpinionReviewer, timeoutMs: 1 } });
  assert.throws(() => readRoleBindings(pin("bad-roles.json", { ...binding, reviewerHost: invalid })));
  assert.deepEqual(nativeRoleBinding(implementer, "implementer").args, ["--model", implementer.model, "--effort", "medium"]);
  for (const change of [{ provider: "openai" }, { reasoningEffort: "none" }, { versionCheck: false }, { transport: "interactive" }]) {
    assert.throws(() => nativeRoleBinding({ ...implementer, ...change }, "implementer"), /agy implementer|Selected transport/);
  }
  assert.equal(pilotDisposition("implementer", implementer).status, "unsupported");
  assert.equal(pilotDisposition("implementer", { ...implementer, exactVersion: "1.0.0" }).status, "unsupported");
  const context = { runtimeSha256: "1".repeat(64), configurationSha256: "2".repeat(64),
    constraintsSha256: "3".repeat(64), hostIdentitySha256: "4".repeat(64) };
  const subject = { ...context, roleBindingSha256: hashBytes(jsonBytes(roleConfig(implementer))) };
  const { client, provider, model, reasoningEffort, transport } = implementer;
  const effective = { client, provider, model, reasoningEffort, transport, version: implementer.exactVersion, executableSha256: executable.sha256 };
  const shared = { schemaVersion: 1, subject, effective, supervisor: "fixture-independent-supervisor" };
  const controls = Object.fromEntries(["effectiveSettings", "workspaceWrite", "isolatedHomeAndXdg", "ambientDiscoverySuppressed",
    "exclusiveClaim", "protectedPathsDenied", "publicationDenied", "nonInteractive", "originalProcessTreeSettled", "sealedFileHandover",
    "inventoryUnchanged", "exactWorkspace", "exactPathAllowlist", "newNativeSession", "fileToolsOnly", "serviceConnectivity"].map((item) => [item, true]));
  const offline = pin("offline.json", { ...shared, kind: "offline", controls });
  const liveEvidence = { ...shared, kind: "live", controls, runGrantReference: "fixture-grant", attempt: "fixture-attempt",
    positiveControl: true, negativeControl: true };
  const qualify = (name, evidence, extra = {}) => {
    const live = pin(name + "-live.json", evidence);
    const qualification = pin(name + "-qualification.json", { ...shared, kind: "explicit-route-qualification", role: "implementer",
      route: "agy-bubblewrap-workspace-write", offline, live });
    return pilotDisposition("implementer", implementer, { qualification, context, ...extra });
  };
  assert.equal(qualify("mock-live", liveEvidence).status, "qualified");
  assert.match(qualify("synthetic", { ...liveEvidence, kind: "synthetic" }).reason, /stage/);
  assert.match(qualify("bad-control", { ...liveEvidence, controls: { ...controls, newNativeSession: false } }).reason, /newNativeSession/);
  assert.match(qualify("bad-supervisor", liveEvidence, { independentOf: [shared.supervisor] }).reason, /not independent/);
  assert.match(qualify("different-host", liveEvidence, { context: { ...context, hostIdentitySha256: "5".repeat(64) } }).reason, /hostIdentitySha256/);
});

test("POSIX discovery verifies private groups along real and linked Codex paths", { skip: windowsHost }, t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync("/tmp"), "codex-upg-"));
  t.after(() => removeFixture(root));
  const bin = path.join(root, "standalone");
  const file = path.join(bin, "codex");
  const links = path.join(root, "links");
  mkdirSync(bin);
  mkdirSync(links, { mode: 0o700 });
  writeFileSync(file, "fixture");
  symlinkSync(file, path.join(links, "codex"));
  const { uid, gid } = fs.statSync(file);
  const passwd = `me:x:${uid}:${gid}::/:/bin/sh\n`;
  const group = `me:x:${gid}:\n`;
  const config = "passwd: files\ngroup: files\n";
  const databases = { "/etc/passwd": passwd, "/etc/group": group, "/etc/nsswitch.conf": config };
  let differentHomeGroup = false;
  const stat = fs.lstatSync;
  t.mock.method(fs, "lstatSync", (name, ...args) => {
    const info = stat(name, ...args);
    if (differentHomeGroup && name === root) info.gid = gid + 1;
    return info;
  });
  const read = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (name, ...args) => {
    if (!Object.hasOwn(databases, name)) return read(name, ...args);
    if (databases[name] === null) throw new Error("unreadable identity file");
    return databases[name];
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const resolve = (searchPath = bin) => resolveInstalledExecutable("codex", { searchPath });
  chmodSync(root, 0o750);
  chmodSync(bin, 0o755);
  chmodSync(file, 0o755);
  assert.equal(resolve(), file);
  chmodSync(bin, 0o775);
  assert.equal(resolve(links), file);
  differentHomeGroup = true;
  assert.throws(() => resolve(links), /Trusted native executable unavailable/);
  differentHomeGroup = false;
  chmodSync(file, 0o775);
  databases["/etc/group"] = `me:x:${gid}:me\n`;
  assert.equal(resolve(), file);
  chmodSync(file, 0o755);
  for (const [name, invalid] of [
    ["passwd", passwd + `other:x:${uid + 1}:${gid}::/:/bin/sh\n`],
    ["passwd", null], ["passwd", ""], ["passwd", passwd + "bad"],
    ["group", null], ["group", ""], ["group", group + "bad"],
    ["group", `me:x:${gid}:other\n`], ["group", group + `duplicate:x:${gid}:other\n`],
    ["nsswitch.conf", config.replace("files", "files sss")],
  ]) {
    const key = "/etc/" + name;
    const saved = databases[key];
    databases[key] = invalid;
    assert.throws(() => resolve(), /Trusted native executable unavailable/);
    assert.throws(() => resolve(links), /Trusted native executable unavailable/);
    databases[key] = saved;
  }
  chmodSync(bin, 0o755);
  chmodSync(file, 0o775);
  databases["/etc/group"] = `me:x:${gid}:other\n`;
  assert.throws(() => resolve(links), /Trusted native executable unavailable/);
});

test("discovery reports untrusted executables without probing and filters the probe PATH", (t) => {
  const { root, command } = fixture(t);
  const shared = path.join(root, "shared");
  const untrusted = path.join(shared, "bin");
  const linked = path.join(root, "linked");
  mkdirSync(untrusted, { recursive: true, mode: 0o700 });
  const makeWritable = (file) => {
    if (!windowsHost) return chmodSync(file, 0o777);
    const icacls = path.join(process.env.SystemRoot, "System32", "icacls.exe");
    const result = spawnSync(icacls, [file, "/grant", "*S-1-1-0:(M)"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  };
  makeWritable(shared);
  symlinkSync(untrusted, linked, windowsHost ? "junction" : "dir");
  const claude = path.join(untrusted, executableName("claude"));
  writeFileSync(claude, '#!/bin/sh\nprintf "2.1.330 (Claude Code)\\n"\n', { mode: 0o700 });
  symlinkSync(claude, path.join(root, executableName("claude")), "file");
  const hermes = path.join(root, executableName("hermes"));
  writeFileSync(hermes, '#!/bin/sh\nprintf "Hermes Agent v0.11.0\\n"\n', { mode: 0o700 });
  makeWritable(hermes);
  const searchPath = [linked, root].join(path.delimiter);
  const probed = [];
  const detected = detectAgents({ searchPath, run: (entry, _args, options) => {
    probed.push(entry);
    assert.ok(options.env.PATH.split(path.delimiter).includes(root));
    assert.ok(!options.env.PATH.split(path.delimiter).some((directory) => [linked, untrusted].includes(directory)));
    return { status: 0, stdout: "codex-cli 0.172.0" };
  } });
  assert.deepEqual(probed, [command]);
  for (const [client, executable] of [["claude-code", claude], ["hermes", hermes]]) {
    const observed = detected.find((agent) => agent.client === client);
    assert.equal(observed.status, "present");
    assert.equal(observed.executable, executable);
    assert.equal(observed.version, null);
    assert.equal(observed.versionProbe, "untrusted-path");
  }
  const cli = spawnSync(process.execPath, [fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/detect-agents.mjs", import.meta.url))],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { PATH: searchPath, ...(windowsHost ? { SystemRoot: process.env.SystemRoot } : {}) } });
  assert.equal(cli.status, 0, cli.stderr);
  const observed = JSON.parse(cli.stdout).agents;
  assert.equal(observed.find(({ client }) => client === "codex").version, "0.172.0");
  assert.equal(observed.find(({ client }) => client === "claude-code").versionProbe, "untrusted-path");
  assert.equal(observed.find(({ client }) => client === "hermes").version, null);
});

test("Grok discovery prefers the current executable and retains the legacy client and executable fallback", (t) => {
  const { root } = fixture(t);
  const current = path.join(root, executableName("grok"));
  const legacy = path.join(root, executableName("grok-build"));
  const plainVersion = "grok 1.0.92 (b06756fd6256)";
  let currentVersion = plainVersion;
  const run = (file, _args, { env }) => {
    assert.equal(env.NO_COLOR, "1");
    return { status: 0, stdout: (file === current ? currentVersion : "grok-build v1.0.89") + "\n" };
  };
  const lookup = (detect) => detect({ searchPath: root, run }).find(({ client }) => client === "grok-build");
  const check = (command, executable) => {
    const selected = lookup(detectAgents);
    assert.deepEqual(lookup(detectOrchestrationAgents), selected);
    assert.equal(selected.command, command);
    assert.equal(selected.executable, executable);
    assert.equal(selected.status, executable ? "present" : "unavailable");
    return selected;
  };

  check("grok", null);
  writeFileSync(legacy, "#!/bin/sh\n", { mode: 0o700 });
  check("grok-build", legacy);
  if (!windowsHost) {
    writeFileSync(current, "#!/bin/sh\n", { mode: 0o600 });
    check("grok-build", legacy);
  } else writeFileSync(current, "synthetic native entry");
  chmodSync(current, 0o700);
  for (const observed of [plainVersion, `${plainVersion} [stable]`]) {
    currentVersion = observed;
    const selected = check("grok", current);
    if (selected.versionProbe === "untrusted-path") assert.equal(selected.version, null);
    else assert.equal(selected.version, "1.0.92");
    for (const observe of [observeVersion, observeOrchestrationVersion]) {
      assert.equal(observe(current, { client: "grok-build", searchPath: root, run }), "1.0.92");
    }
  }
  rmSync(legacy);
  check("grok", current);

  const version = (file, probe = run) => observeVersion(file, { client: "grok-build", searchPath: root, run: probe });
  assert.equal(version(legacy), "1.0.89");
  assert.equal(version(current, () => ({ status: 0, stdout: "grok 1.0.92\nunrelated output" })), null);
  assert.equal(version(current, () => ({ status: 0, stdout: "grok 1.0.92 (not-a-hash) [stable]" })), null);
  assert.equal(version(current, () => ({ status: 0, stdout: "grok 1.0.92 (b06756fd6256) [dev]" })), null);
  assert.equal(version(current, () => ({ status: 0, stdout: "grok 1.0.92 (b06756fd6256) [stable]\ngrok 1.0.93" })), null);
  assert.equal(version(current, () => ({ status: 1, stdout: "grok 1.0.92" })), null);
});

test("accepts unambiguous native version output without treating an arbitrary version mention as identity", () => {
  for (const [client, text, expected] of [
    ["codex", "codex-cli 0.171.0\n", "0.171.0"],
    ["claude-code", "2.1.330 (Claude Code)\n", "2.1.330"],
    ["bubblewrap", "bubblewrap 0.9.0\n", "0.9.0"],
    ["openspec", "2.4.2\n", "2.4.2"],
    ["hermes", "Hermes Agent v0.11.0 (2026-01-02)\n", "0.11.0"],
    ["opencode", "1.5.0-beta.1\n", "1.5.0-beta.1"],
    ["codex", "download required version 0.172.0", null],
    ["codex", "2.1.330 (Claude Code)\n", null],
    ["codex", "codex-cli 0.172.0\nrunner 0.1.0", null],
    ["codex", "codex-cli 0.172.0.1", null],
    ["pi", "v1.2.3-01", null],
  ]) assert.equal(reportedVersion(text, client), expected, text);
});

test("setup previews exact bytes, refuses drift and reads back independent role and host pins", (t) => {
  const { input, workspace, root, codex } = fixture(t);
  const options = { workspace };
  const preview = previewSetup(input, options);
  assert.deepEqual(readdirSync(input.directory), []);
  assert.ok(nativeRoleBinding(codex, "orchestrator").args.includes('model_reasoning_effort="high"'));
  assert.ok(JSON.parse(preview.outputs[2].utf8).openers.codex.args.includes('model_provider="openai"'));
  assert.equal(JSON.parse(preview.outputs[0].utf8).reviewer.timeoutMs, 5000);
  assert.equal(JSON.parse(preview.outputs[0].utf8).maxBudgetUsd, 1);
  const { maxBudgetUsd, ...defaultRequest } = input;
  const defaultHost = JSON.parse(previewSetup({ ...defaultRequest, reviewer: { client: "claude", model: "claude-fixture" } }, options).outputs[0].utf8);
  assert.equal(defaultHost.maxBudgetUsd, 2.50);
  assert.equal(defaultHost.reviewer.timeoutMs, 300000);
  assert.throws(() => applySetup(input, "0".repeat(64), options), /confirmation/);
  const alias = path.join(root, "alias");
  symlinkSync(input.directory, alias);
  assert.throws(() => previewSetup({ ...input, directory: alias }, options), /canonical/);
  assert.throws(() => previewSetup({ ...input, directory: workspace }, options), /repository/);
  symlinkSync(path.join(root, "absent"), preview.outputs[0].path);
  assert.throws(() => applySetup(input, preview.confirmationSha256, options), /conflicts/);
  rmSync(preview.outputs[0].path);
  const result = applySetup(input, preview.confirmationSha256, options);
  assert.equal(result.status, "verified");
  assert.equal(result.configurationSha256, hashBytes(readFileSync(preview.outputs[0].path)));
  const pin = { path: preview.outputs[1].path, sha256: preview.outputs[1].sha256 };
  assert.equal(readRoleBindings(pin).roles.implementer.reasoningEffort, "high");
  const mixedHost = path.join(root, "mixed-host.json");
  const bindingPath = path.join(root, "mixed-binding.json");
  const mixedBytes = JSON.stringify({ ...JSON.parse(preview.outputs[0].utf8), schemaVersion: 4, maxBudgetUsd: 1 });
  const bindingBytes = JSON.stringify({ ...JSON.parse(preview.outputs[1].utf8),
    reviewerHost: { path: mixedHost, sha256: hashBytes(mixedBytes) } });
  writeFileSync(mixedHost, mixedBytes, { mode: 0o600 });
  writeFileSync(bindingPath, bindingBytes, { mode: 0o600 });
  assert.throws(() => readRoleBindings({ path: bindingPath, sha256: hashBytes(bindingBytes) }), /maxBudgetUsd|Direct-CLI host configuration/);
  const repeat = previewSetup(input, options);
  assert.ok(repeat.outputs.every(({ state }) => state === "matching"));
  assert.equal(applySetup(input, repeat.confirmationSha256, options).configurationSha256, result.configurationSha256);
  assert.throws(() => applySetup(input, preview.confirmationSha256, options), /confirmation/);
  const { command, args } = JSON.parse(preview.outputs[2].utf8).openers.codex;
  const native = [...args.slice(4), "--add-dir", workspace];
  const launch = readWorksetOpener(pin, native, { workspace, env: {} });
  assert.deepEqual(launch.args, native);
  assert.throws(() => readWorksetOpener(pin, [...native, "--model", "elsewhere"], { workspace }), /workset members/);
  assert.throws(() => readWorksetOpener(pin, native, { workspace, env: { OPENAI_BASE_URL: "fixture" } }), /override/);
  const opener = spawnSync(command, [...args, "--add-dir", workspace], { cwd: workspace, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: windowsHost ? process.env.PATH : "/usr/bin:/bin", HOME: root,
      ...(windowsHost ? { SystemRoot: process.env.SystemRoot } : {}) } });
  assert.equal(opener.status, 0, opener.stderr);
  assert.deepEqual(opener.stdout.trimEnd().split(/\r?\n/), native);
  assert.equal(JSON.parse(opener.stderr).observedVersion, "0.172.0");
  writeFileSync(preview.outputs[0].path, preview.outputs[0].utf8 + " ");
  assert.throws(() => readRoleBindings(pin), /SHA-256/);
  assert.throws(() => readWorksetOpener(pin, native, { workspace }), /SHA-256/);
});

test("configured opener requires approved root identities before forwarding attachments", (t) => {
  const { input, workspace, root } = fixture(t);
  const approved = path.join(root, "approved");
  const unrelated = path.join(root, "unrelated");
  const alias = path.join(root, "alias");
  mkdirSync(approved, { mode: 0o700 });
  mkdirSync(unrelated, { mode: 0o700 });
  symlinkSync(approved, alias);
  const request = { ...input, worksetRoots: [workspace, approved] };
  assert.throws(() => previewSetup({ ...request, worksetRoots: [workspace, alias] }, { workspace }), /noncanonical/);
  const preview = previewSetup(request, { workspace });
  applySetup(request, preview.confirmationSha256, { workspace });
  const pin = { path: preview.outputs[1].path, sha256: preview.outputs[1].sha256 };
  assert.deepEqual(readRoleBindings(pin).worksetRoots.map((entry) => entry.path), [workspace, approved]);
  const { command, args } = JSON.parse(preview.outputs[2].utf8).openers.codex;
  const native = [...args.slice(4), "--add-dir", workspace, "--add-dir", approved];
  const launch = readWorksetOpener(pin, native, { workspace, env: {} });
  assert.deepEqual(launch.args, native);
  assert.throws(() => readWorksetOpener(pin, [...native, "--add-dir", alias], { workspace }), /outside the approved/);
  assert.throws(() => readWorksetOpener(pin, [...native, "--add-dir", workspace], { workspace }), /Duplicate/);
  assert.throws(() => readWorksetOpener(pin, native, { workspace: unrelated }), /launch directory/);
  const rejected = spawnSync(command, [...args, "--add-dir", workspace, "--add-dir", unrelated],
    { cwd: workspace, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { PATH: "/usr/bin:/bin", HOME: root } });
  assert.equal(rejected.status, 2);
  assert.equal(rejected.stdout, "");
  assert.match(rejected.stderr, /outside the approved workset roots/);

  const legacy = JSON.parse(preview.outputs[1].utf8);
  delete legacy.worksetRoots;
  const legacyBytes = JSON.stringify(legacy);
  const legacyPath = path.join(input.directory, "legacy-roles.json");
  writeFileSync(legacyPath, legacyBytes, { mode: 0o600 });
  const legacyPin = { path: legacyPath, sha256: hashBytes(legacyBytes) };
  assert.equal(readRoleBindings(legacyPin).roles.orchestrator.client, "codex");
  assert.throws(() => readWorksetOpener(legacyPin, native, { workspace }), /no approved workset roots/);

  renameSync(approved, path.join(root, "original"));
  mkdirSync(approved, { mode: 0o700 });
  assert.throws(() => readWorksetOpener(pin, native, { workspace }), /root identity changed/);
});

test("setup allows a distinct XDG application directory and refuses a live profile alias", (t) => {
  const { input, root, workspace } = fixture(t);
  const configRoot = path.join(root, "xdg");
  const separate = path.join(configRoot, "fixture-role-setup");
  mkdirSync(configRoot, { mode: 0o700 });
  mkdirSync(separate, { mode: 0o700 });
  const previous = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = configRoot;
  t.after(() => {
    if (previous === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previous;
  });
  const request = { ...input, directory: separate };
  assert.equal(previewSetup(request, { workspace }).directory, separate);
  symlinkSync(separate, path.join(configRoot, "openspec"));
  assert.throws(() => previewSetup(request, { workspace }), /live profile/);
  assert.deepEqual(readdirSync(separate), []);
});

test("minimal confirmed setup writes only host.json and rejects incompatible settings", (t) => {
  const { input, workspace } = fixture(t);
  const options = { workspace };
  const minimal = { schemaVersion: 2, directory: input.directory, reviewer: { client: "pi", model: "provider/model" } };
  const preview = previewSetup(minimal, options);
  assert.deepEqual(preview.outputs.map(({ name }) => name), ["host.json"]);
  assert.deepEqual(JSON.parse(preview.outputs[0].utf8), { schemaVersion: 3, maxBudgetUsd: 2.5,
    reviewer: { client: "pi", model: "provider/model", timeoutMs: 300000, packetConcurrency: 1 } });
  assert.throws(() => applySetup({ ...minimal, reviewer: { ...minimal.reviewer, packetConcurrency: 2 } },
    preview.confirmationSha256, options), /confirmation/);
  for (const settings of [{ timeoutMs: 600001 }, { packetConcurrency: 4 }, { client: "missing" }, { relay: "old" }]) {
    assert.throws(() => previewSetup({ ...minimal, reviewer: { ...minimal.reviewer, ...settings } }, options), /Invalid|Unsupported/);
  }
  assert.deepEqual(readdirSync(input.directory), []);
  applySetup(minimal, preview.confirmationSha256, options);
  assert.deepEqual(readdirSync(input.directory), ["host.json"]);
});
