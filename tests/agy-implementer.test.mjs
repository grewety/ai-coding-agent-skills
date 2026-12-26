import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, constants, link, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { change, explicitHost, fixture as runtimeFixture, repository } from "./implementer-runtime-fixtures.mjs";
import { bindAgyContainment, buildAgyLaunch, smokeCheck } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-sandbox.mjs";
import { runImplementers } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-runtime.mjs";
import { auditAgyCapture, captureObservation, currentAttempt, supervisorBinding, verifyPostWorker } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-recovery.mjs";
import { startSupervisor, supervisorState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.mjs";
import { claimPath, readState, writeState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-state.mjs";
import { gitState, privateCheckoutIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-runtime-policy.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { requestBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { readDelegation } from "../skills/software-development/openspec-delivery/scripts/delegated-delivery.mjs";

const linux = { skip: process.platform !== "linux" };
const session = "3a394c18-93b0-4c3e-93cc-be13abf00688";
const model = "gemini-fixture";
const limits = { maxTurns: 1, timeoutMs: 2000, stdoutBytes: 16384, stderrBytes: 4096 };
const exited = { outcome: "exit", completion: { code: 0, signal: null } };

function events(workspace) {
  const step = (step_type, details = {}) => ({ event: "step_update", step_update: {
    conversation_id: session, step_type, state: "DONE", ...details,
  } });
  return [
    { event: "init", conversation_id: session, init: { cwd: workspace, model, permission_mode: "strict" } },
    step("user_input"),
    step("tool", { tool_name: "write_to_file", tool_info: { name: "write_to_file" } }),
    step("agent_response", { text_delta: "edited" }),
    { event: "result", result: { conversation_id: session, status: "SUCCESS", num_turns: 1, response: "edited" } },
  ];
}

async function fixture(t, scratch = tmpdir()) {
  const root = await mkdtemp(path.join(await realpath(scratch), "agy-implementer-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const p = (...names) => path.join(root, ...names);
  const repository = p("git");
  const workspace = p("linked");
  const change = "synthetic-agy";
  const role = { client: "agy", version: "1.5.21", model, home: p("home"), xdg: p("xdg"), executable: { path: p("agy") } };
  const attemptDirectory = p("evidence");
  const controlDirectory = p("control");
  const registry = p("registry");
  const protectedFile = p("grant");
  await Promise.all([role.home, role.xdg, attemptDirectory, controlDirectory, registry,
    path.join(repository, "openspec", "changes", change), path.join(repository, "src")]
    .map((dir) => mkdir(dir, { recursive: true, mode: 0o700 })));
  const bubblewrap = "#!/bin/sh\nexit 91\n";
  await Promise.all([
    writeFile(p("sandbox"), bubblewrap, { mode: 0o700 }),
    writeFile(path.join(repository, "openspec", "config.yaml"), "fixture config\n"),
    writeFile(path.join(repository, "openspec", "changes", change, "tasks.md"), "- [ ] 1.1 fixture\n"),
    writeFile(path.join(repository, "src", "allowed.txt"), "fixture source\n"),
    writeFile(path.join(repository, "src", "outside.txt"), "read-only control\n"),
    writeFile(path.join(attemptDirectory, "request.md"), "fixture request\n"),
    writeFile(protectedFile, "fixture grant\n"),
  ]);
  const git = (cwd, ...args) => execFileSync("/usr/bin/git", ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args],
    { cwd, env: { PATH: "/usr/bin:/bin", HOME: "/nonexistent", GIT_CONFIG_NOSYSTEM: "1" }, encoding: "utf8" }).trim();
  git(repository, "init", "-q");
  configureFixtureGit(repository);
  git(repository, "add", ".");
  git(repository, "commit", "-qm", "fixture");
  git(repository, "worktree", "add", "-qb", "change/agy-fixture", workspace);
  const request = { identity: { workspace, change }, mutablePaths: ["src/allowed.txt", "src/future.txt"], evidenceRoots: [attemptDirectory],
    outcome: "Synthetic fixture prompt" };
  const grant = { checkoutIdentity: await privateCheckoutIdentity(workspace), head: git(workspace, "rev-parse", "HEAD"),
    branch: "refs/heads/change/agy-fixture" };
  const configuration = { schemaVersion: 1, role: "implementer", auth: "dedicated-native-home", disableHostDiscovery: true,
    permissionMode: "strict-file-tools", bubblewrap: { path: p("sandbox"), sha256: hash(bubblewrap) } };
  const pilot = { containment: configuration.bubblewrap, runtimeVersion: { observedVersion: role.version },
    args: ["--model", role.model, "--effort", "medium"] };
  return { p, role, repository, workspace, git, request, grant, pilot, configuration, attemptDirectory, controlDirectory, registry, protectedFile };
}

test("agy composes a fresh isolated launch with exact native rules and protected mount paths", linux, async (t) => {
  const f = await fixture(t);
  const containment = await bindAgyContainment(f.configuration, [f.workspace, f.registry]);
  assert.deepEqual(containment, f.pilot.containment);
  await assert.rejects(bindAgyContainment(f.configuration, [f.p()]), /containment pin/);
  await assert.rejects(bindAgyContainment({ ...f.configuration, bubblewrap: { ...containment, sha256: "1".repeat(64) } }, []), /runtime pin changed/);
  const launch = await buildAgyLaunch(f.request, f.role, f.registry, f.pilot, [f.protectedFile]);
  assert.equal(launch.protocol, "agy");
  assert.equal(launch.command, containment.path);
  assert.equal(launch.cwd, f.workspace);
  assert.deepEqual(JSON.parse(launch.input), { event: "user", message: { content: requestBytes(f.request).toString() } });
  assert.ok(!launch.args.join("\n").includes(f.request.outcome));
  assert.deepEqual(launch.args.slice(-4), f.pilot.args);
  for (const name of ["--continue", "--conversation", "--remote-agent", "--dangerously-skip-permissions", f.registry,
    f.attemptDirectory, f.protectedFile]) assert.ok(!launch.args.includes(name), name);
  for (const name of ["CODEX_HOME", "GEMINI_API_KEY", "GITHUB_TOKEN", "SSH_AUTH_SOCK"]) assert.equal(launch.env[name], undefined);
  assert.ok(launch.args.includes("--unshare-user") && launch.args.includes("--disable-userns"));
  assert.ok(launch.args.includes("--die-with-parent"));
  assert.deepEqual(launch.args.slice(launch.args.indexOf("/dev/null") - 1, launch.args.indexOf("/dev/null") + 2),
    ["--ro-bind", "/dev/null", path.join(f.workspace, ".git")]);
  const settings = JSON.parse(launch.args[launch.args.indexOf("--settings") + 1]);
  assert.deepEqual(settings.permissions.allow, f.request.mutablePaths.map((file) => "write_file(" + path.join(f.workspace, file) + ")"));
  assert.ok(settings.permissions.deny.includes("command(*)"));
  assert.equal(settings.allowNonWorkspaceAccess, false);
});

test("agy refuses ambiguous root, path aliases, ambient settings and protected state", linux, async (t) => {
  const f = await fixture(t);
  const launch = (request = f.request, protectedFiles = []) => buildAgyLaunch(request, f.role, f.registry, f.pilot, protectedFiles);
  const withPath = (file) => launch({ ...f.request, mutablePaths: [file] });
  await assert.rejects(launch({ ...f.request, identity: { ...f.request.identity, workspace: f.repository } }), /linked Git worktree/);
  await assert.rejects(launch(f.request, ["/usr/bin/protected-fixture"]), /overlaps a sandbox mount/);
  for (const file of ["../outside.txt", "src/*", "src/(bad).txt"]) await assert.rejects(withPath(file), /exact mutable path/);
  await assert.rejects(withPath("openspec/changes/synthetic-agy/tasks.md"), /protected OpenSpec state/);
  await symlink(f.registry, path.join(f.workspace, "alias"));
  await assert.rejects(withPath("alias/new.txt"), /symlink/);
  await link(path.join(f.workspace, "src", "allowed.txt"), path.join(f.workspace, "src", "copy"));
  await assert.rejects(withPath("src/copy"), /file or alias/);
  await unlink(path.join(f.workspace, "src", "copy"));
  await mkdir(path.join(f.workspace, ".agents"));
  await assert.rejects(launch(), /ambient agent configuration/);
});

test("agy supports private runner scratch beneath the isolated shared-memory directory", linux, async (t) => {
  try {
    await access("/dev/shm", constants.W_OK | constants.X_OK);
  } catch {
    t.skip("Requires writable and searchable /dev/shm for scratch");
    return;
  }
  const f = await fixture(t, "/dev/shm");
  const launch = (protectedFiles) => buildAgyLaunch(f.request, f.role, f.registry, f.pilot, protectedFiles);
  const result = await launch([f.protectedFile]);
  const mount = result.args.indexOf("/dev/shm");
  assert.deepEqual(result.args.slice(mount - 3, mount + 1), ["--dev", "/dev", "--dir", "/dev/shm"]);
  const checkout = result.args.indexOf(f.workspace);
  assert.deepEqual(result.args.slice(checkout - 1, checkout + 2), ["--ro-bind", f.workspace, f.workspace]);
  for (const name of [f.registry, f.attemptDirectory, f.protectedFile]) assert.ok(!result.args.includes(name));
  for (const name of ["/", "/dev", "/dev/shm", "/dev/shm/", "/dev/null", "/proc/self", "/usr/bin/protected-fixture"]) {
    await assert.rejects(launch([name]), /overlaps a sandbox mount/, name);
  }
  await assert.rejects(launch([path.join(f.workspace, "src", "outside.txt")]), /protected state overlaps its workspace/);
  await assert.rejects(launch([path.join(f.role.home, "protected.txt")]), /profile overlaps protected runtime state/);
});

test("agy preflight needs version, native flags and both settled containment controls", linux, async (t) => {
  const f = await fixture(t);
  f.request.mutablePaths.push("root-future.txt");
  const product = await buildAgyLaunch(f.request, f.role, f.registry, f.pilot, [f.protectedFile]);
  const productMounts = product.args.slice(0, product.args.indexOf("--"));
  const help = "--input-format text|stream-json\n--output-format text|json|stream-json\n--settings file-or-json\n" +
    "--disable-slash-commands\n--model model\n--effort low|medium|high|xhigh|max\n";
  const calls = [];
  const run = async (command, args, options) => {
    assert.equal(command, f.pilot.containment.path);
    assert.equal(options.cwd, f.workspace);
    const tool = args[args.indexOf("--") + 1];
    const flag = args.at(-1);
    const mode = args.find((argument) => ["read-only", "workspace-write"].includes(argument));
    calls.push(tool.endsWith("/agy") ? flag : mode);
    if (mode) {
      const marker = path.join(f.workspace, ".git");
      const modeIndex = args.indexOf(mode);
      const scratch = [args[modeIndex + 2], ...args.slice(modeIndex + 9)];
      assert.deepEqual(scratch.map((file) => path.dirname(file)), [f.workspace, path.join(f.workspace, "src")]);
      assert.equal(args[modeIndex + 8], marker);
      assert.equal(args[modeIndex + 3], path.join(f.workspace, "openspec", "changes", f.request.identity.change, "tasks.md"));
      if (mode === "workspace-write") {
        assert.deepEqual(args.slice(0, args.indexOf("--")), productMounts);
        const area = args.indexOf("--bind", args.indexOf(f.workspace));
        assert.deepEqual(args.slice(area, area + 3), ["--bind", f.workspace, f.workspace]);
        const mask = args.indexOf("/dev/null") - 1;
        assert.ok(mask > area);
        assert.deepEqual(args.slice(mask, mask + 6), ["--ro-bind", "/dev/null", marker,
          "--ro-bind", path.join(f.workspace, "openspec"), path.join(f.workspace, "openspec")]);
        await Promise.all(scratch.map((file) => unlink(file)));
      }
    }
    return { quiescent: true, outcome: "exit", code: 0, stdout: Buffer.from(mode ? "WORKSPACE_PROBE_OK " + mode :
      flag === "--version" ? f.role.version : help) };
  };
  assert.deepEqual((await smokeCheck({ ...f, run })).proof.map(({ mode }) => mode), ["read-only", "workspace-write"]);
  assert.deepEqual(calls, ["--version", "--help", "read-only", "workspace-write"]);
  for (const omitted of help.trim().split("\n").map((line) => line.split(" ")[0])) {
    await assert.rejects(smokeCheck({ ...f, run: async (...args) => {
      const result = await run(...args);
      if (args[1].at(-1) !== "--help") return result;
      return { ...result, stdout: Buffer.from(help.split("\n").filter((line) => line.split(" ")[0] !== omitted).join("\n")) };
    } }), /does not provide/, omitted);
  }
});

test("agy native handover requires one exact workspace, session and allowed tool stream", () => {
  const workspace = "/fixture/workspace";
  const inspect = (stream, patch = {}) => auditAgyCapture({ delivered: {}, session: { session } }, {
    ...exited, stdout: Buffer.concat(stream.map(jsonBytes)), ...patch,
  }, { workspace, model });
  assert.deepEqual(inspect(events(workspace)), { status: "completed", reason: null, turns: 1, report: "edited" });
  for (const mutate of [
    (stream) => { stream[0].init.cwd += "/."; },
    (stream) => { stream[0].init.model = "different"; },
    (stream) => { stream[0].init.permission_mode = "always-proceed"; },
    (stream) => { stream[1].step_update.conversation_id = "different"; },
    (stream) => { stream[2].step_update.tool_name = "run_command"; },
    (stream) => { stream[2].step_update.subagent_info = []; },
    (stream) => { stream[2].step_update.tool_info.error = { type: "denied" }; },
    (stream) => { stream.at(-1).result.num_turns = 2; },
    (stream) => { stream.at(-1).result.response = "different"; },
    (stream) => { stream.push(stream.at(-1)); },
  ]) {
    const stream = events(workspace);
    mutate(stream);
    assert.equal(inspect(stream).status, "failed");
  }
  assert.equal(inspect(events(workspace), { completion: { code: 1, signal: null } }).status, "failed");
});

test("agy settled outputs must match exact paths and checkout identity", linux, async (t) => {
  const f = await fixture(t);
  const git = await gitState(f.workspace);
  const verify = (grant = f.grant) => verifyPostWorker(f.request, grant, git, { verifyPhysicalRoot: true });
  await writeFile(path.join(f.workspace, "src", "allowed.txt"), "edited");
  await writeFile(path.join(f.workspace, "src", "future.txt"), "created");
  assert.deepEqual(await verify(), { "src/allowed.txt": hash("edited"), "src/future.txt": hash("created") });
  await assert.rejects(verify({ ...f.grant, checkoutIdentity: { ...f.grant.checkoutIdentity, inode: "0" } }), /workspace identity changed/);
  await unlink(path.join(f.workspace, "src", "future.txt"));
  await writeFile(path.join(f.workspace, "src", "outside.txt"), "unapproved");
  await assert.rejects(verify(), /out-of-scope change/);
});

test("the original supervisor captures native agy identity and rejects unsettled output", linux, async (t) => {
  const f = await fixture(t);
  const launch = { claimId: "fixture-claim", attempt: "fixture-attempt", nonce: "fixture-nonce", requestSha256: hash("fixture") };
  const binding = supervisorBinding(launch);
  const controller = await startSupervisor(f.controlDirectory, { protocol: "agy", command: "/bin/cat", args: [], cwd: f.workspace,
    env: { PATH: "/usr/bin:/bin" }, input: Buffer.concat(events(f.workspace).map(jsonBytes)) }, binding, limits);
  assert.equal(await controller.wait, true);
  const state = await supervisorState(f.controlDirectory, binding);
  assert.equal(state.session.session, session);
  assert.equal(auditAgyCapture(state, captureObservation(state, limits), { workspace: f.workspace, model }).status, "completed");
  const unknown = f.p("unknown");
  await mkdir(unknown, { mode: 0o700 });
  for (const name of ["supervisor", "worker"]) await writeState(unknown, name + ".json", state[name]);
  await writeState(unknown, "settlement.json", { ...state.settlement, result: { ...state.settlement.result, quiescent: false } });
  const observation = await currentAttempt(unknown, launch);
  assert.equal(observation.phase, "unknown");
  assert.throws(() => captureObservation(observation.state, limits), /No verified worker tree quiescence/);
});

test("single-worker agy selection rejects batch admission before registry or dispatch", linux, async (t) => {
  const f = await fixture(t);
  const entry = (attempt, implementer) => ({ implementer, request: { identity: { attempt } } });
  await assert.rejects(runImplementers([entry("one", "agy"), entry("two", "codex")], { registry: f.p("uncreated") }),
    /single-worker invocation/);
});

const runAssignment = async (fixture, entry, options = {}) => (await runImplementers([entry], { registry: fixture.registry,
  runProbe: async () => ({ proof: [] }), ...options }))[0];

test("delivery admits a completed agy handover from the pinned original worker", linux, async (t) => {
  const f = await runtimeFixture(t, "agy");
  const hostPin = await explicitHost(t, f);
  const omitted = await f.assignment("selector-omitted", "valid", { hostPin });
  const blocked = await runAssignment(f, omitted, { runProbe: () => assert.fail("Unselected agy reached preflight") });
  assert.match(blocked.reason, /selector and pinned workspace-write route differ/);
  const entry = { ...await f.assignment("one-agy", "valid", { hostPin }), implementer: "agy" };
  const handover = await runAssignment(f, entry);
  assert.equal(handover.phase, "completed", handover.reason);
  const verifier = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs", import.meta.url));
  const admitted = await readDelegation({ repo: f.workspace, deliveryPhase: "boundary",
    approval: { reference: entry.approval.path }, grant: { reference: entry.grant.path },
    delegation: { verifier, verifierSha256: hash(await readFile(verifier)),
      runtimeSha256: f.hostValue.runtimeSha256,
      assignment: await f.locator("delegation.json", { schemaVersion: 1, assignments: [entry] }) } },
  { context: { inputs: entry.request.identity.inputs }, policy: { mode: "task-guided", policyRevision: f.plan },
    identity: entry.request.identity, implementation: { branch: "change/runtime" } }, f.registry);
  assert.equal(admitted.phase, "settled");
  assert.equal(admitted.result.runtime.client, "agy");
  assert.deepEqual(admitted.result.outputs, { "allowed.txt": hash("Allowed source\nsynthetic scoped output\n") });
  assert.deepEqual(await admitted.checkWorkingOutputs(), admitted.result.outputs);
});

test("agy rejects a regular clone before publishing either reservation", linux, async (t) => {
  const f = await runtimeFixture(t, "agy-regular");
  const hostPin = await explicitHost(t, f);
  const entry = { ...await f.assignment("regular-clone", "valid", { hostPin }), implementer: "agy" };
  const outcome = await runAssignment(f, entry, { runProbe: () => assert.fail("Regular clone reached preflight") });
  assert.equal(outcome.phase, "blocked");
  assert.match(outcome.reason, /agy requires a linked Git worktree/);
  assert.deepEqual((await readdir(f.registry)).filter((name) => /^(claim|slot)-/.test(name)), []);
});

test("an active agy worker excludes a second independent single-entry invocation", linux, async (t) => {
  const f = await runtimeFixture(t, "agy");
  const hostPin = await explicitHost(t, f);
  const first = { ...await f.assignment("hold-first", "hold-agy-fixture", { hostPin, grant: { limits: { timeoutMs: 12000 } } }), implementer: "agy" };
  const second = { ...await f.assignment("overlap-second", "valid", { hostPin }), implementer: "agy" };
  const running = Promise.withResolvers();
  const pending = runAssignment(f, first, { emit: (event) => {
    if (event.phase === "running" && event.session) running.resolve();
  } });
  try {
    await Promise.race([running.promise, pending.then((result) => assert.fail("First worker exited before overlap: " + JSON.stringify(result)))]);
    const owner = await readState(claimPath(f.registry, repository, change), "owner.json");
    assert.deepEqual(owner.checkoutIdentity, await privateCheckoutIdentity(f.workspace));
    const result = await runAssignment(f, second, { runProbe: () => assert.fail("Overlapping invocation reached preflight") });
    assert.equal(result.phase, "occupied");
    assert.equal(result.resource, "repository-change");
  } finally {
    await writeFile(f.dir("trusted", "release-agy"), "");
  }
  const result = await pending;
  assert.equal(result.phase, "completed", result.reason);
});

test("admission compares physical worktrees even when retained paths and repository keys differ", linux, async (t) => {
  const f = await runtimeFixture(t, "agy");
  const hostPin = await explicitHost(t, f);
  const entry = { ...await f.assignment("alias-request", "valid", { hostPin }), implementer: "agy" };
  const otherRepository = "github.com/example/other";
  const active = claimPath(f.registry, otherRepository, "retained-claim");
  await mkdir(active, { mode: 0o700, recursive: true });
  const owner = { repository: otherRepository, workspace: f.dir("different-canonical-path"), claimId: "retained-fixture" };
  const check = () => runAssignment(f, entry, { runProbe: () => assert.fail("Conflicting claim reached preflight") });
  await writeState(active, "owner.json", owner);
  assert.match((await check()).reason, /no verified physical checkout identity/);
  await unlink(path.join(active, "owner.json"));
  await writeState(active, "owner.json", { ...owner, checkoutIdentity: await privateCheckoutIdentity(f.workspace) });
  const result = await check();
  assert.equal(result.phase, "occupied");
  assert.equal(result.resource, "physical-worktree");
});
