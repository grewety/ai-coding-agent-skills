import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resolveOrca, lookupExecutable, admitAction, commandFor, rediscover, submissionObservation, monitorObservation } from "../skills/delivery-operations/release-train-supervisor/scripts/orca-driver-adapter.mjs";

const binding = { runtime: "r1", worktree: "repo::tree", terminal: "t1", session: "s1", driver: "d1", change: "c1", phase: "execute", request: "q1", agent: "codex" };
const requestSha256 = createHash("sha256").update("continue", "utf8").digest("hex");
const make = action => ({ adapter: "orca", action, binding, current: action === "launch" ? { ...binding, terminal: null, session: null, verified: true, driverState: "absent" } : { ...binding, verified: true }, authority: { ...binding, action, verified: true, requestSha256 }, qualification: { ...binding, adapter: "orca", verified: true, shellFree: true, monitor: { ...binding, verified: true, returnsToSupervisor: true, readback: true, retirement: true, readyToArm: true, reference: "monitor" }, nativeApproval: { verified: true, approval: true, denial: true, sameSessionVerified: true, session: "s1", reference: "native" } }, journal: { ...binding, verified: true, launchState: "absent", submissionState: "not-submitted", requestId: "req1", requestSha256 }, requestText: "continue", agent: "codex" });

test("Orca guidance layers qualified early wakeups over the timeout and pane fallbacks", async () => {
  const source = (await readFile(new URL("../skills/delivery-operations/release-train-supervisor/references/orca.md", import.meta.url), "utf8"))
    .replace(/\s+/g, " ");
  for (const fact of ["180–360 second timeout fallback", "worker mailbox event", "terminal send --wait-submit",
    "terminal wait --for tui-idle --timeout-ms", "fall back to the pane", "live Git and GitHub"]) {
    assert.ok(source.includes(fact), fact);
  }
});

test("CLI resolution selects one host-specific executable and rejects the screen reader", () => {
  const seen = []; const lookup = name => { seen.push(name); return `/opt/bin/${name}`; };
  assert.equal(resolveOrca({ env: { ORCA_CLI_COMMAND: "/opt/custom", ORCA_DEV_REPO_ROOT: "/dev" }, platform: "linux", lookup: x => x }).executable, "/opt/custom");
  assert.equal(resolveOrca({ env: { ORCA_DEV_REPO_ROOT: "/dev" }, platform: "linux", lookup }).command, "orca-dev");
  assert.equal(resolveOrca({ env: {}, platform: "linux", lookup }).command, "orca-ide");
  assert.equal(resolveOrca({ env: {}, platform: "darwin", lookup }).command, "orca");
  assert.deepEqual(seen, ["orca-dev", "orca-ide", "orca"]);
  const windowsExecutable = "C:\\Program Files\\Orca IDE\\orca.exe";
  assert.equal(resolveOrca({ env: { ORCA_CLI_COMMAND: windowsExecutable }, platform: "win32", lookup: x => x }).executable,
    windowsExecutable);
  assert.throws(() => resolveOrca({ env: {}, platform: "win32", lookup: () => "/opt/custom" }), /unavailable/);
  for (const command of ["orca --unsafe", "C:\\Tools\\orca.exe & other.exe", "C:\\Tools\\orca.exe\n", "orca\0", "\\orca.exe"]) {
    assert.throws(() => resolveOrca({ env: { ORCA_CLI_COMMAND: command }, platform: "win32", lookup: () => windowsExecutable }), /invalid/);
  }
  assert.throws(() => resolveOrca({ env: {}, platform: "linux", lookup: () => "/usr/bin/orca" }), /screen reader/);
  assert.throws(() => resolveOrca({ env: { ORCA_CLI_COMMAND: "orca --unsafe" }, platform: "linux", lookup }), /invalid/);
  assert.throws(() => lookupExecutable(os.tmpdir(), {}), /unavailable/);
});

test("native Windows lookup uses case-insensitive environment keys and PATHEXT order", { skip: process.platform !== "win32" }, async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "orca IDE test "));
  t.after(() => rm(root, { force: true, recursive: true, maxRetries: 6, retryDelay: 50 }));
  const exe = path.join(root, "orca.exe");
  const cmd = path.join(root, "orca.cmd");
  const bat = path.join(root, "orca.bat");
  await Promise.all([exe, cmd, bat].map(file => writeFile(file, "")));
  const env = { Path: '"' + root + '"', pathext: ".CMD;.EXE;.BAT" };
  const direct = resolveOrca({ env, platform: "win32", lookup: lookupExecutable });
  assert.equal(direct.executable.toLowerCase(), (await realpath(exe)).toLowerCase());
  assert.equal(direct.shellFree, true);
  const batch = resolveOrca({ env: { ...env, pathext: ".CMD" }, platform: "win32", lookup: lookupExecutable });
  assert.equal(batch.executable.toLowerCase(), (await realpath(cmd)).toLowerCase());
  assert.equal(batch.shellFree, false);
  assert.equal(lookupExecutable("orca", { ...env, pathext: ".BAT" }).toLowerCase(), (await realpath(bat)).toLowerCase());
  assert.equal(lookupExecutable("orca", { Path: root }).toLowerCase(), (await realpath(exe)).toLowerCase());
  assert.equal(resolveOrca({ env: { ...env, ORCA_CLI_COMMAND: exe }, platform: "win32", lookup: lookupExecutable }).executable.toLowerCase(),
    (await realpath(exe)).toLowerCase());
  assert.throws(() => resolveOrca({
    env: { ...env, ORCA_CLI_COMMAND: path.join(root, "absent executable.exe") }, platform: "win32", lookup: lookupExecutable,
  }), /unavailable/);
});

test("selection and identity must be explicit, including when both environments are present", () => {
  const input = make("send"); input.env = { HERDR_ENV: "yes", ORCA_CLI_COMMAND: "orca-ide" };
  assert.equal(admitAction({ ...input, adapter: undefined }).reason, "explicit-orca-selection-required");
  assert.equal(admitAction({ ...input, current: { ...binding, session: "other" } }).reason, "identity-conflict");
  assert.equal(admitAction({ ...input, current: { ...binding, terminal: "stale" } }).reason, "identity-conflict");
  assert.equal(admitAction({ ...input, qualification: { ...input.qualification, shellFree: false } }).reason, "route-unqualified");
  const { shellFree: _omitSend, ...missingSendShellFree } = input.qualification;
  assert.equal(admitAction({ ...input, qualification: missingSendShellFree }).reason, "route-unqualified");
  const launchCheck = make("launch");
  const { shellFree: _omitLaunch, ...missingLaunchShellFree } = launchCheck.qualification;
  assert.equal(admitAction({ ...launchCheck, qualification: missingLaunchShellFree }).reason, "route-unqualified");
  assert.equal(admitAction(input).allowed, true);
  assert.equal(admitAction({ adapter: "orca", action: "inspect" }).mode, "read-only");
});

test("stale handles need independent ownership readback", () => {
  const current = { ...binding, terminal: "t2" };
  assert.equal(rediscover(binding, { verified: true, ownerVerified: true, current, reference: "readback" }).terminal, "t2");
  assert.equal(rediscover(binding, { verified: true, ownerVerified: true, current: { ...current, session: "other" }, reference: "readback" }), null);
  assert.equal(rediscover(binding, { verified: true, ownerVerified: false, current, reference: "readback" }), null);
});

test("nested send receipts retain exact request identity and transport stages", () => {
  const makeReceipt = (stages, promptId = "req1", mutationId = "req1") => ({
    ok: true, result: {
      send: { accepted: true, prompt: { requestId: promptId, stages, provider: "codex", observation: "supported" } },
      mutation: { requestId: mutationId, replayed: false }, warnings: ["example warning"],
    }, _meta: { runtimeId: "r1" },
  });
  for (const stages of [["input_accepted"], ["input_accepted", "turn_started"]]) {
    assert.deepEqual(submissionObservation(makeReceipt(stages), { exitCode: 0 }), {
      state: "transport-accepted", requestId: "req1", stages, provider: "codex",
      warnings: ["example warning"], nativePhaseAccepted: false,
      ...(!stages.includes("turn_started") ? { retryOnlyWithOriginalId: true } : {}),
    });
  }
  const mutationOnly = makeReceipt(["turn_started"]);
  delete mutationOnly.result.send.prompt.requestId;
  assert.equal(submissionObservation(mutationOnly).requestId, "req1");
  const conflict = submissionObservation(makeReceipt(["turn_started"], "req1", "req2"));
  assert.equal(conflict.state, "ambiguous");
  assert.equal(conflict.requestId, null);
  assert.equal(conflict.nativePhaseAccepted, false);
  const noStage = submissionObservation(makeReceipt(["unknown"]), { exitCode: 0 });
  assert.equal(noStage.state, "ambiguous");
  assert.equal(noStage.requestId, "req1");
  assert.equal(noStage.retryOnlyWithOriginalId, true);
  assert.equal(submissionObservation(makeReceipt(["turn_started"]), { exitCode: 1 }).state, "ambiguous");
  assert.equal(submissionObservation(makeReceipt(["turn_started"])).state, "ambiguous");
  for (const patch of [{ provider: undefined }, { provider: "unparsed value" }, { provider: "unsupported" }, { observation: "unsupported" }]) {
    const receipt = makeReceipt(["input_accepted"]);
    Object.assign(receipt.result.send.prompt, patch);
    const result = submissionObservation(receipt, { exitCode: 0 });
    assert.equal(result.state, "ambiguous");
    assert.equal(result.requestId, "req1");
  }
  assert.equal(submissionObservation({ exitCode: 0, accepted: true, operationId: "op1" }).requestId, null);
});

test("ambiguous sends do not duplicate and retry only with the original request id", () => {
  const input = make("send");
  assert.deepEqual(commandFor(input).argv.slice(-3), ["--wait-submit", "10", "--json"]);
  assert.equal(admitAction({ ...input, journal: { ...input.journal, submissionState: "ambiguous" } }).reason, "request-may-exist");
  const retry = make("retry"); retry.journal.submissionState = "ambiguous";
  assert.deepEqual(commandFor(retry).argv.slice(-2), ["--retry-request", "req1"]);
  const accepted = { ...retry.journal, submissionState: "transport-accepted", stages: ["input_accepted"] };
  assert.deepEqual(commandFor({ ...retry, journal: accepted }).argv.slice(-2), ["--retry-request", "req1"]);
  assert.equal(admitAction({ ...retry, journal: { ...accepted, stages: ["turn_started"] } }).reason, "retry-id-required");
  assert.equal(admitAction({ ...retry, journal: { ...retry.journal, requestId: "", operationId: "op1" } }).reason, "retry-id-required");
});

test("terminal launch and retry retain distinct operation identity and request bytes", () => {
  const launch = make("launch");
  const argv = commandFor(launch).argv;
  assert.deepEqual(argv, ["agent", "launch", "--agent", "codex", "--worktree", binding.worktree,
    "--surface", "terminal", "--prompt", "continue", "--json"]);
  const fresh = { ...launch, binding: { ...binding } };
  delete fresh.binding.terminal;
  delete fresh.binding.session;
  assert.deepEqual(commandFor(fresh).argv, argv);
  const retry = {
    ...launch, action: "retry-launch", authority: { ...launch.authority, action: "retry-launch" },
    current: { ...launch.current, driverState: "unknown", launchRecovery: { verified: true, operationId: "op1", reference: "readback" } },
    journal: { ...launch.journal, launchState: "ambiguous", agent: "codex", operationId: "op1" },
  };
  assert.equal(admitAction({ ...launch, journal: retry.journal }).reason, "launch-may-exist");
  assert.deepEqual(commandFor(retry).argv, [...argv, "--retry-launch", "op1"]);
  assert.equal(admitAction({ ...retry, requestText: "different" }).reason, "request-bytes-unverified");
  assert.equal(admitAction({ ...retry, journal: { ...retry.journal, operationId: "req1" } }).reason, "launch-retry-unverified");
  assert.equal(admitAction({ ...retry, journal: { ...retry.journal, agent: "other" } }).reason, "request-journal-unverified");
  assert.equal(admitAction({ ...retry, journal: { ...retry.journal, agent: undefined } }).reason, "request-journal-unverified");
  assert.equal(admitAction({ ...retry, current: { ...retry.current, driverState: "active" } }).reason, "launch-retry-unverified");
});

test("literal request bytes and the selected launch agent are bound to authority and journal", () => {
  for (const action of ["launch", "send", "retry"]) {
    const input = make(action);
    if (action === "retry") input.journal.submissionState = "ambiguous";
    assert.equal(commandFor(input).allowed, true);
    assert.equal(commandFor({ ...input, requestText: "different" }).reason, "request-bytes-unverified");
    assert.equal(commandFor({ ...input, journal: { ...input.journal, requestSha256: "wrong" } }).reason, "request-bytes-unverified");
    assert.equal(commandFor({ ...input, authority: { ...input.authority, requestSha256: "wrong" } }).reason, "request-bytes-unverified");
  }
  const launch = make("launch");
  for (const field of ["binding", "authority", "qualification"]) assert.equal(admitAction({ ...launch, [field]: { ...launch[field], agent: "other" } }).reason, "agent-conflict");
});

test("launch needs independently verified absence, not merely an absent journal", () => {
  const launch = make("launch");
  for (const current of [{ ...launch.current, verified: false }, { ...launch.current, driverState: "unknown" }, { ...launch.current, driverState: "active" }, { ...launch.current, terminal: "t2" }, { ...launch.current, session: "s2" }]) assert.equal(admitAction({ ...launch, current }).reason, "driver-absence-unverified");
});

test("monitor and native approval qualification fail closed", () => {
  const input = make("approval");
  assert.equal(admitAction({ ...input, qualification: { ...input.qualification, monitor: null } }).reason, "monitor-unqualified");
  assert.equal(admitAction({ ...input, qualification: { ...input.qualification, nativeApproval: { verified: true, approval: true, denial: false, session: "s1", reference: "x" } } }).reason, "native-approval-unqualified");
  const send = make("send");
  assert.equal(admitAction({ ...send, qualification: { ...send.qualification, nativeApproval: null } }).reason, "native-approval-unqualified");
  for (const action of ["send", "retry", "approval"]) {
    const candidate = make(action);
    assert.equal(admitAction({ ...candidate, qualification: { ...candidate.qualification, nativeApproval: { ...candidate.qualification.nativeApproval, sameSessionVerified: false } } }).reason, "native-approval-unqualified");
    const { sameSessionVerified, ...unproved } = candidate.qualification.nativeApproval;
    assert.equal(admitAction({ ...candidate, qualification: { ...candidate.qualification, nativeApproval: unproved } }).reason, "native-approval-unqualified");
  }
  const launch = make("launch");
  assert.equal(admitAction({ ...launch, qualification: { ...launch.qualification, nativeApproval: null } }).reason, "native-approval-unqualified");
  const wake = { ...binding, verified: true, route: "orchestration", checkId: "check1" };
  assert.equal(monitorObservation(binding, wake).nativePhaseAccepted, false);
  assert.equal(monitorObservation(binding, { ...wake, request: "old" }).state, "unverified");
});

test("wait selects only a verified applicable condition and otherwise falls back", () => {
  const wait = make("wait");
  wait.timeoutMs = 180000;
  const monitor = wait.qualification.monitor;
  monitor.waitCondition = "tui-idle";
  Object.assign(wait.current, { agent: "codex", agentWait: { source: "prompt-text", reason: "agent-approval-prompt" } });
  const argv = ["terminal", "wait", "--terminal", "t1", "--for", "tui-idle", "--timeout-ms", "180000", "--json"];
  assert.deepEqual(commandFor(wait).argv, argv);
  for (const agentWait of [{ source: "title" }, { source: "hook", since: 100 }]) {
    assert.deepEqual(commandFor({ ...wait, current: { ...wait.current, agentWait } }).argv, argv);
  }
  for (const current of [
    { ...wait.current, agentWait: null },
    { ...wait.current, agentWait: {} },
    { ...wait.current, agentWait: [] },
    { ...wait.current, agentWait: { source: "hook" } },
    { ...wait.current, agentWait: { source: "prompt-text", reason: "agent-approval-prompt", since: "unverified" } },
    { ...wait.current, verified: false },
    { ...wait.current, agent: "different" },
  ]) {
    const result = commandFor({ ...wait, current });
    assert.equal(result.mode, "timeout-fallback");
    assert.equal(result.argv, undefined);
  }
  assert.equal(commandFor({ ...wait, current: { ...wait.current, session: "stale" } }).reason, "identity-conflict");
  monitor.waitCondition = "exit";
  assert.deepEqual(commandFor({ ...wait, current: { ...wait.current, agentWait: null } }).argv,
    argv.map(arg => arg === "tui-idle" ? "exit" : arg));
});

test("Orca local attention requires fresh dedicated Supervisor ownership", async () => {
  const { orcaAttention } = await import("../skills/delivery-operations/release-train-supervisor/scripts/orca-driver-adapter.mjs");
  const calls = [];
  const current = { worktree: "demo", dedicated: true, role: "supervisor", verified: true };
  const route = { worktree: "demo", qualified: true, current: () => current,
    run: argv => { calls.push(argv); return { status: 0 }; } };
  assert.equal(orcaAttention(route, true), true);
  current.role = "driver";
  assert.throws(() => orcaAttention(route, false));
  assert.deepEqual(calls, [["worktree", "set", "--worktree", "current", "--unread"]]);
});

test("Orca clears only after the last alertable card and retries a failed clear", async t => {
  const { createSlotHold, cancelDecisionCard, inspectDecisionCard, alertPendingDecisions, verifyDecisionReply } =
    await import("../skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs");
  const recordsRoot = await mkdtemp(path.join(await realpath(os.tmpdir()), "orca-card-"));
  t.after(() => rm(recordsRoot, { recursive: true, force: true, maxRetries: 5 }));
  const calls = [];
  let status = 0;
  const localAlert = { adapter: "orca", qualified: true, worktree: "demo",
    current: () => ({ worktree: "demo", dedicated: true, role: "supervisor", verified: true }),
    run: argv => { calls.push(argv.at(-1)); return { status }; } };
  const ctx = { recordsRoot, project: "demo", localAlert };
  const first = createSlotHold(ctx, "first", "a".repeat(64));
  const second = createSlotHold(ctx, "second", "b".repeat(64));
  cancelDecisionCard(ctx, first.cardId);
  assert.deepEqual(calls, ["--unread", "--unread"]);
  assert.equal(cancelDecisionCard(ctx, second.cardId).status, "cancelled");
  assert.equal(calls.at(-1), "--read");
  const third = createSlotHold(ctx, "third", "c".repeat(64));
  status = 1;
  const result = verifyDecisionReply(ctx, { cardId: third.cardId, code: "A2" });
  assert.equal(result.localAlertError, "local-alert-clear-failed");
  assert.equal(result.status, "resolved");
  assert.equal(inspectDecisionCard(ctx, third.cardId).status, "resolved");
  status = 0;
  assert.equal(alertPendingDecisions(ctx, localAlert), 0);
  assert.deepEqual(calls.slice(-3), ["--unread", "--read", "--read"]);
});
