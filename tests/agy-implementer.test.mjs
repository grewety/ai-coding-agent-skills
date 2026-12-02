import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { link, mkdir, mkdtemp, realpath, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { agyVersionFlags, bindAgyContainment, buildAgyLaunch } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-agy.mjs";
import { runImplementers } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-runtime.mjs";
import { auditAgyCapture, captureObservation, verifyPostWorker } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-observations.mjs";
import { currentAttempt, supervisorBinding } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-recovery.mjs";
import { smokeCheck } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-sandbox.mjs";
import { startSupervisor, supervisorState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-supervisor.mjs";
import { writeState } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/implementer-state.mjs";
import { gitState, privateCheckoutIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-runtime-policy.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { requestBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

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

async function fixture(t) {
  const root = await mkdtemp(path.join(await realpath(tmpdir()), "agy-implementer-"));
  t.after(() => rm(root, { recursive: true, force: true }));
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

test("agy preflight needs version, native flags and both settled containment controls", linux, async (t) => {
  const f = await fixture(t);
  const calls = [];
  const run = async (command, args, options) => {
    assert.equal(command, f.pilot.containment.path);
    assert.equal(options.cwd, f.workspace);
    const tool = args[args.indexOf("--") + 1];
    const flag = args.at(-1);
    const mode = args.find((argument) => ["read-only", "workspace-write"].includes(argument));
    calls.push(tool.endsWith("/agy") ? flag : mode);
    if (mode === "workspace-write") await unlink(args[args.indexOf(mode) + 2]);
    return { quiescent: true, outcome: "exit", code: 0, stdout: Buffer.from(mode ? "WORKSPACE_PROBE_OK " + mode :
      flag === "--version" ? f.role.version : agyVersionFlags.join(" ")) };
  };
  assert.deepEqual((await smokeCheck({ ...f, run })).proof.map(({ mode }) => mode), ["read-only", "workspace-write"]);
  assert.deepEqual(calls, ["--version", "--help", "read-only", "workspace-write"]);
  await assert.rejects(smokeCheck({ ...f, run: async (...args) => {
    const result = await run(...args);
    return args[1].at(-1) === "--help" ? { ...result, stdout: Buffer.from("--version") } : result;
  } }), /does not provide/);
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
