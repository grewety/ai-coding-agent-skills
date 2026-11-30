import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import os from "node:os";
import { resolveOrca, lookupExecutable, admitAction, commandFor, rediscover, submissionObservation, monitorObservation } from "../skills/delivery-operations/release-train-supervisor/scripts/orca-driver-adapter.mjs";

const binding = { runtime: "r1", worktree: "repo::tree", terminal: "t1", session: "s1", driver: "d1", change: "c1", phase: "execute", request: "q1", agent: "codex" };
const requestSha256 = createHash("sha256").update("continue", "utf8").digest("hex");
const make = action => ({ adapter: "orca", action, binding, current: action === "launch" ? { ...binding, terminal: null, session: null, verified: true, driverState: "absent" } : { ...binding }, authority: { ...binding, action, verified: true, requestSha256 }, qualification: { ...binding, adapter: "orca", verified: true, monitor: { ...binding, verified: true, returnsToSupervisor: true, readback: true, retirement: true, readyToArm: true, reference: "monitor" }, nativeApproval: { verified: true, approval: true, denial: true, sameSessionVerified: true, session: "s1", reference: "native" } }, journal: { ...binding, verified: true, launchState: "absent", submissionState: "not-submitted", operationId: "op1", requestSha256 }, requestText: "continue", agent: "codex" });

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
  assert.throws(() => resolveOrca({ env: {}, platform: "linux", lookup: () => "/usr/bin/orca" }), /screen reader/);
  assert.throws(() => resolveOrca({ env: { ORCA_CLI_COMMAND: "orca --unsafe" }, platform: "linux", lookup }), /invalid/);
  assert.throws(() => lookupExecutable(os.tmpdir(), {}), /unavailable/);
});

test("selection and identity must be explicit, including when both environments are present", () => {
  const input = make("send"); input.env = { HERDR_ENV: "yes", ORCA_CLI_COMMAND: "orca-ide" };
  assert.equal(admitAction({ ...input, adapter: undefined }).reason, "explicit-orca-selection-required");
  assert.equal(admitAction({ ...input, current: { ...binding, session: "other" } }).reason, "identity-conflict");
  assert.equal(admitAction({ ...input, current: { ...binding, terminal: "stale" } }).reason, "identity-conflict");
  assert.equal(admitAction(input).allowed, true);
  assert.equal(admitAction({ adapter: "orca", action: "inspect" }).mode, "read-only");
});

test("stale handles need independent ownership readback", () => {
  const current = { ...binding, terminal: "t2" };
  assert.equal(rediscover(binding, { verified: true, ownerVerified: true, current, reference: "readback" }).terminal, "t2");
  assert.equal(rediscover(binding, { verified: true, ownerVerified: true, current: { ...current, session: "other" }, reference: "readback" }), null);
  assert.equal(rediscover(binding, { verified: true, ownerVerified: false, current, reference: "readback" }), null);
});

test("ambiguous sends do not duplicate; retries retain the original operation id", () => {
  const input = make("send");
  assert.deepEqual(commandFor(input).argv.slice(-3), ["--wait-submit", "10", "--json"]);
  for (const result of [{ exitCode: 1 }, { exitCode: 0, accepted: false }, { exitCode: 0, accepted: true }]) assert.equal(submissionObservation(result).state, "ambiguous");
  assert.equal(submissionObservation({ exitCode: 0, accepted: true, operationId: "op1" }).nativePhaseAccepted, false);
  assert.equal(submissionObservation({ exitCode: 1, operationId: "op1" }).operationId, "op1");
  assert.equal(admitAction({ ...input, journal: { ...input.journal, submissionState: "ambiguous" } }).reason, "request-may-exist");
  const retry = make("retry"); retry.journal.submissionState = "ambiguous";
  assert.deepEqual(commandFor(retry).argv.slice(-2), ["--retry-request", "op1"]);
  assert.equal(admitAction({ ...retry, journal: { ...retry.journal, operationId: "" } }).reason, "retry-id-required");
  assert.equal(admitAction({ ...make("launch"), journal: { ...input.journal, launchState: "unknown" } }).reason, "launch-may-exist");
  const launch = make("launch");
  launch.binding = { ...binding };
  delete launch.binding.terminal;
  delete launch.binding.session;
  assert.equal(commandFor(launch).argv[1], "launch");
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
  const wait = make("wait"); wait.timeoutMs = 180000;
  assert.deepEqual(commandFor(wait).argv, ["terminal", "wait", "--terminal", "t1", "--for", "tui-idle", "--timeout-ms", "180000", "--json"]);
  const wake = { ...binding, verified: true, route: "orchestration", checkId: "check1" };
  assert.equal(monitorObservation(binding, wake).nativePhaseAccepted, false);
  assert.equal(monitorObservation(binding, { ...wake, request: "old" }).state, "unverified");
});
