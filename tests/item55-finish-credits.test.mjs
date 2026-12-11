import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fixtureTest as test } from "./test-shards.mjs";
import { standingTriggerDecision } from "../skills/software-development/openspec-delivery/scripts/external-verification.mjs";
import { finishCreditDecision, finishCreditGrant, finishCreditJournal, paidFinishTrigger,
  settleFinishCredit, zeroCostRetryTrigger } from "../skills/software-development/openspec-delivery/scripts/finish-trigger-credits.mjs";

const run = promisify(execFile);
const now = Date.parse("2026-11-26T06:00:30.000Z");
const iso = (n) => new Date(n).toISOString();
const verified = (reference, fields = {}) => ({ reference, verified: true, observedAt: iso(now), ...fields });
const identity = { repository: "fixture/source", target: "main", candidate: "a".repeat(40) };
const configurationSha256 = "b".repeat(64);
const scope = (chapter, id, costUsd) => ({ chapter, id, costUsd, target: identity.target, configurationSha256, exposure: "source" });
const impl = scope("implementation", "aikido:42:deep-review", 1);
const closure = scope("closure", impl.id, 1);
const retry = scope("implementation", "github-actions:42:ci", 0);
const finish = { identity, reference: "operator:finish", startedAt: iso(now - 10_000), deadline: iso(now + 60_000) };
const grant = finishCreditGrant(verified("operator:finish-credit", {
  schemaVersion: 1, kind: "protected-finish-trigger-grant", finishReference: finish.reference, identity,
  startedAt: iso(now - 1_000), deadline: finish.deadline, maxDeepReviewCredits: 2, maxZeroCostCiRetries: 1,
  deepReview: [impl, closure], retry,
}), { identity, observedAt: iso(now) }, finish);
const grantSha = "c".repeat(64);
const readbackSha = "d".repeat(64);

function inventory(selected, event, candidate = identity.candidate) {
  const { chapter, ...fields } = selected;
  const kind = event === "retry" ? "repository-check" : "app-trigger";
  const entry = { ...fields, event, kind, repository: identity.repository, installation: "42", verified: true };
  const live = { ...selected, event, kind, repository: identity.repository, candidate };
  entry.providerProof = verified(`provider:${chapter}`, { installation: "42", scope: live, ...(event === "retry" ?
    { source: "provider-workflow-and-billing", provider: "github-actions", product: "repository-ci" } :
    { source: "provider-installation-and-billing", provider: "aikido", product: "deep-review", unit: "credits", credits: 1 }) });
  return { candidate, chapter, event, repository: identity.repository, target: identity.target, finishReference: finish.reference,
    policy: { standingTriggers: [] }, strictInventory: true, notBefore: now - 1000, now,
    observed: verified("inventory", { complete: true, candidate, repository: identity.repository, event, target: identity.target, triggers: [entry] }),
    pushGrant: verified("event-grant", { candidate, target: identity.repository, targetRef: identity.target, event, finishReference: finish.reference }),
  };
}
const checkPaid = (observed, extra = {}) => standingTriggerDecision({ ...observed, bundledTrigger: (entry, context) =>
  paidFinishTrigger(entry, { ...context, grant, chapter: observed.chapter, candidate: observed.candidate, ...extra }) });

function journalFixture(t) {
  const records = realpathSync(mkdtempSync(path.join(os.tmpdir(), "finish-credits-")));
  t.after(() => rmSync(records, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  return { records, read: (override = grant) => ({ grant: override, journal: finishCreditJournal(records, finish, grantSha) }) };
}
const decision = (observation, match, action = "publish-ready") =>
  ({ action, chapter: observation.chapter, head: observation.candidate, triggerInventories: [match] });
const selection = ({ action, chapter, head }) => ({ reference: grant.reference, chapter, operation: action, head, readbackSha256: readbackSha });
const outcome = (reservation, state) => verified("provider-outcome", { kind: "finish-trigger-outcome", state,
  grantReference: grant.reference, reservationSha256: reservation.sha256,
  scope: { chapter: reservation.chapter, operation: reservation.operation, head: reservation.head, readbackSha256: readbackSha } });

test("bundled finish inventory requires independent current exact paid provider, cost and chapter evidence", () => {
  const mutate = [
    (value) => { value.observed.complete = false; },
    (value) => { value.observed.observedAt = iso(now - 61_000); },
    (value) => { value.observed.repository = "other/source"; },
    (value) => { value.observed.target = "other"; },
    (value) => { value.observed.candidate = "f".repeat(40); },
    (value) => { value.pushGrant.targetRef = "other"; },
    (value, entry) => { entry.providerProof.scope.chapter = "closure"; },
    (value, entry) => { entry.providerProof.scope.candidate = "f".repeat(40); },
    (value, entry) => { entry.providerProof.scope.configurationSha256 = "f".repeat(64); },
    (value, entry) => { entry.providerProof.scope.exposure = "another-exposure"; },
    (value, entry) => { entry.providerProof.scope.costUsd = 2; },
    (value, entry) => { entry.providerProof.reference = value.observed.reference; },
    (value, entry) => { entry.providerProof.observedAt = iso(now - 61_000); },
    (value, entry) => { entry.providerProof.product = "pr-security"; },
    (value, entry) => { entry.providerProof.credits = 0; },
    (value, entry) => { entry.providerProof.installation = "99"; },
    (value, entry) => { entry.costUsd = null; },
    (value, entry) => { value.observed.triggers.push({ ...entry, id: "undisclosed", kind: "unknown" }); },
  ];
  assert.equal(checkPaid(inventory(impl, "pull_request")).bundle[0].credits, 1);
  for (const alter of mutate) {
    const value = inventory(impl, "pull_request");
    alter(value, value.observed.triggers[0]);
    assert.notEqual(checkPaid(value).action, "proceed", alter.toString());
  }
  assert.notEqual(checkPaid(inventory(impl, "push")).action, "proceed");
  assert.notEqual(checkPaid(inventory(impl, "pull_request"), { chapter: "closure" }).action, "proceed");
});

test("one named finish cap covers two chapter heads and persists consumption across reopens", (t) => {
  const { read, records } = journalFixture(t);
  const a = inventory(impl, "pull_request");
  const b = inventory(closure, "pull_request", "e".repeat(40));
  const first = decision(a, checkPaid(a));
  const second = decision(b, checkPaid(b));
  assert.equal(finishCreditDecision(read(), first, readbackSha, null, now).reason, "FINISH_TRIGGER_RESERVATION_REQUIRED");
  assert.equal(finishCreditDecision(read(), first, readbackSha, selection(second), now).reason, "FINISH_TRIGGER_SELECTION_UNVERIFIED");
  const { finishTriggerReservation: reservation } = finishCreditDecision(read(), first, readbackSha, selection(first), now);
  assert.equal(read().journal.pending.sha256, reservation.sha256);
  assert.equal(settleFinishCredit(read(), { ...outcome(reservation, "consumed"), grantReference: "different" }, readbackSha, now).reason,
    "FINISH_TRIGGER_OUTCOME_UNVERIFIED");
  assert.equal(settleFinishCredit(read(), outcome(reservation, "consumed"), readbackSha, now).action, "finish-trigger-settled");
  assert.equal(finishCreditDecision(read(), first, readbackSha, selection(first), now).reason, "FINISH_TRIGGER_ALREADY_RESERVED");
  assert.throws(() => finishCreditJournal(records, finish, null), /journal identity changed/);
  assert.equal(finishCreditDecision(read({ ...grant, maxDeepReviewCredits: 1 }), second, readbackSha, selection(second), now).reason,
    "FINISH_TRIGGER_CAP_OR_DEADLINE");
  const next = finishCreditDecision(read(), second, readbackSha, selection(second), now).finishTriggerReservation;
  assert.equal(next.head, b.candidate);
  assert.equal(settleFinishCredit(read(), outcome(next, "uncertain"), readbackSha, now).finishTriggerOutcome.state, "uncertain");
  assert.equal(read().journal.pending.outcome.state, "uncertain");
});

test("paid proofs must have distinct references within one finish selection", (t) => {
  const { read } = journalFixture(t);
  const secondTrigger = { ...impl, id: "aikido:43:deep-review" };
  const extended = { ...grant, deepReview: [...grant.deepReview, secondTrigger] };
  const observation = inventory(impl, "pull_request");
  const [second] = inventory(secondTrigger, "pull_request").observed.triggers;
  observation.observed.triggers.push(second);
  const reserve = () => {
    const match = checkPaid(observation, { grant: extended });
    assert.equal(match.bundle.length, 2);
    const chosen = decision(observation, match);
    return finishCreditDecision(read(extended), chosen, readbackSha, selection(chosen), now);
  };
  assert.equal(reserve().reason, "FINISH_TRIGGER_PROVIDER_REFERENCE_REUSED");
  assert.equal(read().journal.reservations.length, 0);
  second.providerProof.reference = "provider:second-implementation-trigger";
  assert.equal(reserve().finishTriggerReservation.triggers.length, 2);
});

test("a paid proof reference stays unavailable to another chapter after reservation and settlement", (t) => {
  const { read } = journalFixture(t);
  const implementation = inventory(impl, "pull_request");
  const closeout = inventory(closure, "pull_request", "e".repeat(40));
  closeout.observed.triggers[0].providerProof.reference = implementation.observed.triggers[0].providerProof.reference;
  const first = decision(implementation, checkPaid(implementation));
  const match = checkPaid(closeout);
  assert.equal(match.bundle.length, 1);
  const second = decision(closeout, match);
  const reserve = (selected) => finishCreditDecision(read(), selected, readbackSha, selection(selected), now);
  const { finishTriggerReservation } = reserve(first);
  assert.equal(reserve(second).reason, "FINISH_TRIGGER_OUTCOME_PENDING");
  assert.equal(settleFinishCredit(read(), outcome(finishTriggerReservation, "consumed"), readbackSha, now).action, "finish-trigger-settled");
  assert.equal(reserve(second).reason, "FINISH_TRIGGER_PROVIDER_REFERENCE_REUSED");
  assert.equal(read().journal.reservations.length, 1);
});

test("a late reader refuses to reserve while the winning reservation is pending", (t) => {
  const { read } = journalFixture(t);
  const observation = inventory(impl, "pull_request");
  const selected = decision(observation, checkPaid(observation));
  const claim = selection(selected);
  const winner = read();
  assert.equal(winner.journal.pending, null);
  const { finishTriggerReservation } = finishCreditDecision(winner, selected, readbackSha, claim, now);
  assert.match(finishTriggerReservation.sha256, /^[a-f0-9]{64}$/);

  const lateReader = read();
  assert.deepEqual(lateReader.journal.pending, finishTriggerReservation);
  assert.equal(finishCreditDecision(lateReader, selected, readbackSha, claim, now).reason,
    "FINISH_TRIGGER_OUTCOME_PENDING");
  assert.deepEqual(read().journal.reservations, [finishTriggerReservation]);
});

test("competing finish journal writers cannot reserve the same sequence slot", async (t) => {
  const { records, read } = journalFixture(t);
  const module = new URL("../skills/software-development/openspec-delivery/scripts/finish-trigger-credits.mjs", import.meta.url).href;
  const code = `import { finishCreditJournal } from ${JSON.stringify(module)};
    import assert from "node:assert/strict";
    import { existsSync, writeFileSync } from "node:fs";
    import path from "node:path";
    const [records, finish, grant, reservation, index] = JSON.parse(process.argv[1]);
    // Both contenders must load the empty journal before either can publish.
    // This isolates the competing append from a read while the winner unlinks its temporary alias.
    const journal = finishCreditJournal(records, finish, grant);
    assert.equal(journal.pending, null, "Every contender must attempt the same empty slot");
    writeFileSync(path.join(records, "ready-" + index), "ready");
    const wait = new Int32Array(new SharedArrayBuffer(4));
    const deadline = Date.now() + 30000;
    while (!existsSync(path.join(records, "release"))) {
      if (Date.now() >= deadline) process.exit(43);
      Atomics.wait(wait, 0, 0, 5);
    }
    process.exitCode = journal.append(reservation) ? 0 : 42;`;
  const reservation = { ...selection({ action: "publish-ready", chapter: "implementation", head: identity.candidate }), state: "reserved", at: iso(now), triggers: [] };
  const children = Array.from({ length: 2 }, (_, index) =>
    run(process.execPath, ["--input-type=module", "-e", code, JSON.stringify([records, finish, grantSha, reservation, index])],
      { env: { PATH: "/usr/bin:/bin", LC_ALL: "C" } }));
  const resultsPromise = Promise.allSettled(children);
  const deadline = Date.now() + 20000;
  while (!children.every((_, index) => existsSync(path.join(records, `ready-${index}`))) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  const allReady = children.every((_, index) => existsSync(path.join(records, `ready-${index}`)));
  writeFileSync(path.join(records, "release"), "go");
  const results = await resultsPromise;
  const exitCodes = results.map(result => result.status === "fulfilled" ? 0 : result.reason.code);
  const diagnostics = results.flatMap(result => result.status === "rejected" && result.reason.code !== 42
    ? [result.reason.stderr || result.reason.message] : []).join("\n");
  assert.ok(allReady, `All contenders must reach the barrier before release. ${diagnostics}`);
  assert.deepEqual(exitCodes.sort(), [0, 42], diagnostics);
  const { reservations, pending } = read().journal;
  assert.equal(reservations.length, 1);
  const { sha256, ...entry } = pending;
  assert.match(sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(entry, { ...reservation, schemaVersion: 1, previous: null, grantSha256: grantSha });
});

test("zero-cost retry requires matching infrastructure failure and passed equivalent identical-SHA push", () => {
  const observation = inventory(retry, "retry");
  const pr = "https://github.com/fixture/source/pull/1";
  const common = { source: "github-actions", repository: identity.repository, head: identity.candidate, id: retry.id,
    configurationSha256, workflow: "ci.yml", executionSha256: "9".repeat(64) };
  const failure = verified("pr-run", { ...common, event: "pull_request", pullRequest: pr, runId: "101",
    attempt: 1, state: "failed", classification: "runner-lost", testFailure: false });
  const push = verified("push-run", { ...common, event: "push", runId: "102", equivalent: true, state: "passed" });
  const check = (f, p, failedCheck = { id: retry.id, runId: "101", attempt: 1 }) => standingTriggerDecision({
    ...observation, bundledTrigger: (entry, context) => zeroCostRetryTrigger(entry, {
      ...context, grant, chapter: observation.chapter, candidate: observation.candidate, pr, failedCheck,
      checksReference: "checks", retryEvidence: { failure: f, push: p },
    }),
  });
  assert.equal(check(failure, push).bundle[0].runId, "101");
  for (const change of [{ classification: "test-failed" }, { testFailure: true }, { attempt: 2 },
    { pullRequest: pr + "0" }, { reference: "checks" }, { observedAt: iso(now - 61_000) }]) {
    assert.notEqual(check({ ...failure, ...change }, push).action, "proceed");
  }
  for (const change of [{ head: "e".repeat(40) }, { state: "failed" }, { executionSha256: "8".repeat(64) },
    { event: "pull_request" }, { workflow: "other.yml" }, { equivalent: false }]) {
    assert.notEqual(check(failure, { ...push, ...change }).action, "proceed");
  }
  assert.notEqual(check(failure, push, { id: retry.id, runId: "other", attempt: 1 }).action, "proceed");
});
