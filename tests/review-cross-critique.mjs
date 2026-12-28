import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { directFixture } from "./review-direct-fixture.mjs";
import { replayFixture, runFixture, seedPreparedExport } from "./review-direct-cli-fixture.mjs";
import { hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { ledgerIdentity, reviewSpendScope, withDirectReviewSettlement } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { anonymousProposals, critique, diverges, executeCrossCritique, ledgerPair, pairIdentity, synthesize, verifyCrossCritique }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-cross-critique.mjs";

const sha = value => hash(jsonBytes(value));
const approve = "APPROVE", changes = "REQUEST_CHANGES";
const finding = { severity: "high", path: "file.txt", line: 3, trigger: "[NEW:3] Invalid length",
  impact: "Security issue in myClaudeModel", remedy: "Guard before copying" };
const proposals = [{ verdict: approve, findings: [] }, { verdict: changes, findings: [finding] }];
const index = { "target/file.txt": ["[NEW:3]"] };
const reply = (wouldRevise, revisedVerdict = changes) => ({ pros: ["Clear boundary"], cons: ["Missing guard"],
  revisedVerdict, wouldRevise, rationale: "Unbounded copy", evidenceAnchors: ["[NEW:3]"] });
const answers = [true, false].map(change => JSON.stringify(reply(change)));

test("both divergence classes project anonymous proposals without matching on location alone", () => {
  const other = { verdict: changes, findings: [{ ...finding, severity: "medium", trigger: "[NEW:3] prefixSecretConfigX" }] };
  for (const pair of [proposals, [other, proposals[1]]]) {
    assert.ok(diverges(pair));
    const sanitized = anonymousProposals(pair.map(p => ({ ...p, client: "Codex" })), ["SecretConfig"]);
    assert.doesNotMatch(JSON.stringify(sanitized), /Claude|SecretConfig|Codex/i);
  }
  assert.ok(!diverges([other, other]));
  assert.throws(() => anonymousProposals([{ findings: [{ ...finding, impact: "provider=unknown" }] }], []));
});

test("strict revisions and unique path-specific evidence protect confirmed findings", () => {
  assert.equal(synthesize(proposals, answers, index).outcome, "converged");
  assert.equal(synthesize(proposals, answers).indexed, false);
  for (const bad of [{ pros: [] }, { cons: [""] }, { rationale: " " }, { revisedVerdict: "OK" },
    { evidenceAnchors: ["[NEW:03]"] }, { wouldRevise: false }, { debug: true }]) {
    assert.throws(() => critique(JSON.stringify({ ...reply(true), ...bad }), approve, index));
  }
  assert.throws(() => critique(answers.join(""), approve));
  for (const invalid of [{ "target/other.txt": ["[NEW:3]"] }, { ...index, "target/other.txt": ["[NEW:3]"] }]) {
    assert.equal(synthesize(proposals, answers, invalid).outcome, "escalate");
  }
  const withdrawal = [false, true].map(change => JSON.stringify(reply(change, approve)));
  assert.equal(synthesize(proposals, withdrawal).outcome, "escalate");
  assert.equal(synthesize(proposals, [withdrawal[0], answers[1]], index).decisionCard.length, 2);
  assert.equal(synthesize(proposals, ["{}", answers[1]], index).outcome, "escalate");
});

function source(model) {
  const request = { session: randomUUID(), worker: { identity: { attempt: randomUUID() } }, snapshot: { target: "head" } };
  const manifest = { requestSha256: sha(request), packets: [{ paths: ["file"] }] };
  return { request, prepared: { manifest }, receiptSha256: sha(model),
    expect: { runtime: { model }, requestSha256: sha(request), exportSha256: sha(manifest) },
    launch: { before: { head: "head" }, session: request.session, inventorySha256: sha("packet") } };
}

test("independent sessions and complete snapshot identity are mandatory in either order", () => {
  const a = source("one"), b = source("two");
  assert.equal(pairIdentity([a, b]).key, pairIdentity([b, a]).key);
  assert.throws(() => pairIdentity([a, a]));
  assert.throws(() => pairIdentity([a, { ...b, launch: a.launch }]));
  b.launch.inventorySha256 = sha("other");
  assert.throws(() => pairIdentity([a, b]));
  b.prepared.manifest.packets = [];
  assert.throws(() => pairIdentity([a, b]));
});

async function setup(t) {
  const temp = makePrivateTempDir("critique-", t);
  const root = path.join(temp, "ledger");
  const file = path.join(temp, "cross-critique.json");
  await mkdir(root, { mode: 0o700 });
  const change = "example", excluded = [];
  const identityPin = await ledgerIdentity(root, excluded);
  const budget = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 10, maxRunTokens: 20,
    maxChangeTokens: 40, maxRounds: 4, maxPackets: 4 };
  const policy = { mode: "auto-approved", budget, maxReviews: 4, maxAutoRecoveries: 1 };
  const identity = pairIdentity([source("one"), source("two")]);
  const scope = { change, phase: "execution", purpose: "candidate", target: identity.target, budget, citationPriorStatus: null,
    requestSha256: sha("request"), exportSha256: sha("export"), configurationSha256: sha("config"), attempt: randomUUID(),
    scopeSha256: sha("scope"), invocations: 2, upperTokens: 20, tokenInvocations: { packets: [1], fallback: false, secondOpinion: true } };
  const spend = { root, excluded, policy, identityPin, scope };
  for (const i of [1, 2]) {
    await withDirectReviewSettlement({ ...spend, scope: { ...scope, attempt: randomUUID(), target: sha(i),
      invocations: 1, upperTokens: 10, tokenInvocations: { packets: [1], fallback: false } } },
    async () => ({ settled: true, statusSha256: sha(i) }));
  }
  const changePin = await ledgerIdentity(path.join(root, change), excluded);
  const observation = { head: "head" };
  const calls = [];
  const runners = answers.map((answer, i) => async () => {
    calls.push(i);
    return { answer, nativeSession: randomUUID(), observation, telemetry: { state: "absent" } };
  });
  return { identity, file, pin: { root, excluded, identityPin, changePin, change }, spend, proposals, index,
    limits: { maxReviews: 4, maxRounds: 4, maxCrossCritiqueRounds: 1 }, divergent: true, sources: [],
    sessions: [randomUUID(), randomUUID()], runners, calls, timeoutMs: 10000, observation, recheck: async () => {} };
}

test("agreement publishes no usage or reservation", async t => {
  const c = await setup(t);
  const result = await executeCrossCritique({ ...c, divergent: false, proposals: [proposals[0], proposals[0]] });
  assert.equal(result.outcome, "skipped");
  assert.deepEqual(result.usage, []);
  assert.equal(result.reservation, undefined);
  assert.equal(c.calls.length, 0);
});

test("concurrent custody, alternate output and records-root replay, tampering and subsequent charges", async t => {
  const c = await setup(t);
  const other = { ...c, file: c.file + ".other" };
  const results = await Promise.allSettled([executeCrossCritique(c), executeCrossCritique(other)]);
  const winner = results.findIndex(r => r.status === "fulfilled");
  assert.ok(winner >= 0, String(results[0].reason));
  assert.match(results[1 - winner].reason.message, /already/);
  const result = results[winner].value;
  assert.equal(result.outcome, "converged");
  assert.deepEqual(c.calls, [0, 1]);
  const { entry, reservation, settlement } = await ledgerPair(c.pin, c.spend.scope.attempt);
  assert.equal(entry.chargedTokens, 20);
  assert.deepEqual(result.reservation, reservation);
  assert.deepEqual(result.settlement, settlement);
  await assert.rejects(executeCrossCritique({ ...other, recordsRoot: path.dirname(c.file) }), /already/);
  await assert.rejects(withDirectReviewSettlement({ ...c.spend, scope: { ...c.spend.scope,
    target: sha("next"), attempt: randomUUID() } }, async () => assert.fail()), /change token cap/);
  const context = winner ? other : c;
  await chmod(context.file, 0o600);
  result.usage[0].session = randomUUID();
  await writeFile(context.file, jsonBytes(result));
  await chmod(context.file, 0o400);
  await assert.rejects(verifyCrossCritique(context), /differs/);
});

test("late publication failure leaves a permanent claim and settled ledger", async t => {
  const c = await setup(t);
  await writeFile(c.file, "existing");
  await assert.rejects(executeCrossCritique(c), /EEXIST/);
  assert.equal((await ledgerPair(c.pin, c.spend.scope.attempt)).entry.chargedTokens, 20);
  await assert.rejects(executeCrossCritique({ ...c, file: c.file + ".new" }), /already/);
});

test("unproved process settlement and snapshot drift retain holds before the second call", async t => {
  for (const failure of ["process", "snapshot"]) {
    const c = await setup(t);
    if (failure === "process") c.runners[0] = async () => { throw Error("unsettled"); };
    else c.recheck = async () => { if (c.calls.length) throw Error("changed snapshot"); };
    await assert.rejects(executeCrossCritique(c), /unsettled|changed snapshot/);
    assert.ok((await readdir(c.pin.root)).some(name => name.startsWith(".direct-review-")));
    assert.ok(c.calls.length < 2);
    await assert.rejects(withDirectReviewSettlement(c.spend, async () => assert.fail()));
  }
});

test("both calls must fit before launch and no retry or recovery bypass is possible", async t => {
  for (const field of ["maxReviews", "maxRounds", "maxPackets", "maxRunTokens", "maxChangeTokens",
    "maxCrossCritiqueRounds", "retryGrant", "recovery"]) {
    const c = await setup(t);
    if (["retryGrant", "recovery"].includes(field)) c.spend[field] = {};
    else if (field in c.limits) c.limits[field] = 2;
    else c.spend.scope.budget[field] = field === "maxChangeTokens" ? 39 : field === "maxRunTokens" ? 19 : 2;
    await assert.rejects(executeCrossCritique(c));
    assert.deepEqual(c.calls, []);
  }
});

test("CLI replays both sealed independent reviews and settles two contained critiques", async t => {
  const f = await directFixture(t, "local-findings", { proofLevel: "receipt-only" });
  const read = async name => JSON.parse(await readFile(f.file(name), "utf8"));
  const write = (name, value) => writeFile(f.file(name), jsonBytes(value), { mode: 0o600 });
  const original = await read("admission.json");
  const host = await read("host.json");
  const script = f.file("fixture.cjs");
  const code = await readFile(script, "utf8");
  await writeFile(script, code.replace('if (behavior === "local-findings"', `if (prompt.startsWith("Independently critique")) {
  frame = JSON.stringify({ pros: ["Clear"], cons: ["Unsafe"], rationale: "Missing guard",
    revisedVerdict: "REQUEST_CHANGES", wouldRevise: model === "other-review", evidenceAnchors: ["[NEW:1]"] });
} else if (behavior === "local-findings"`));
  const binding = { ledger: f.file("ledger"), ledgerIdentity: await ledgerIdentity(f.file("ledger"), []),
    attempt: randomUUID(), limits: { maxReviews: 4, maxRounds: 3, maxTotalUsd: 10, maxCrossCritiqueRounds: 1 } };
  const flags = ["--binding", f.file("binding.json"), "--output", f.root];
  for (const role of ["primary", "second"]) {
    if (role === "second") {
      await write("fix-ready", true);
      f.request.session = randomUUID();
      f.request.worker.identity.attempt = "review-2";
      host.reviewer.model = "other-review";
    }
    const output = f.file(role);
    f.request.worker.evidenceRoots = [output];
    f.expect = { schemaVersion: 2, requestSha256: sha(f.request), exportSha256: null,
      configurationSha256: sha(host), model: host.reviewer.model };
    await write("host.json", host);
    await write("request.json", f.request);
    await write("expect.json", f.expect);
    const admission = { ...original, configurationSha256: sha(host),
      phaseGrant: { ...original.phaseGrant, requestSha256: sha(f.request) } };
    if (role === "second") {
      const prep = await seedPreparedExport({ ...f, file: name => name === "export" ? f.file("second-export") : f.file(name) });
      const scope = reviewSpendScope(f.request, prep, { manifest: { packets: [{}] } }, host, admission);
      admission.retryGrant = { ...scope, verified: true, runs: 1, reference: "independent-second", kind: "contained-review-retry" };
      f.flags[5] = f.file("second-export");
    } else await seedPreparedExport(f);
    await write("admission.json", admission);
    f.evidenceFlags = ["--output", output];
    await replayFixture(f, "complete");
    for (const [name, value] of Object.entries({ host, expect: f.expect, request: f.request })) await write(role + name, value);
    const receipt = path.join(output, "receipt.json");
    binding[role] = { request: f.file(role + "request"), expect: f.file(role + "expect"),
      hostConfig: f.file(role + "host"), export: f.flags[5], statusSha256: f.expect.statusSha256,
      receiptSha256: hash(await readFile(receipt)) };
    flags.push("--" + role + "-receipt", receipt);
  }
  await write("binding.json", binding);
  const plan = await runFixture(f, "--plan-cross-critique", ...flags);
  assert.ok(plan.requestSha256, plan.error);
  await write("admission.json", { ...original, configurationSha256: plan.configurationSha256, nativeQualifications: [null, null],
    phaseGrant: { ...original.phaseGrant, requestSha256: plan.requestSha256 } });
  flags.push(...f.admissionFlags);
  const { scope } = await runFixture(f, "--plan-cross-critique", ...flags);
  assert.equal(scope.upperUsdMicros, 2000000);
  assert.equal(scope.target, plan.target);
  const result = await runFixture(f, "--cross-critique", ...flags);
  assert.equal(result.outcome, "converged", result.error ?? JSON.stringify(result.decisionCard));
  assert.deepEqual(await runFixture(f, "--verify-cross-critique", ...flags), result);
  const alternate = f.file("alternate-ledger");
  await mkdir(alternate, { mode: 0o700 });
  await mkdir(path.join(alternate, f.request.worker.identity.change), { mode: 0o700 });
  await write("binding.json", { ...binding, ledger: alternate });
  assert.match((await runFixture(f, "--cross-critique", ...flags)).error, /Changed cross-critique ledger identity/);
  await write("binding.json", binding);
  const replay = await runFixture(f, "--cross-critique", ...flags, "--records-root", f.file("alternate"));
  assert.match(replay.error, /unsafe cross-critique option/);
});

test("present token telemetry binds the primary and second opinion UUID slots", async t => {
  const c = await setup(t);
  c.runners = c.runners.map((run, i) => async () => {
    const session = c.sessions[i];
    return { ...await run(), nativeSession: session, telemetry: {
      state: "present", format: "claude-read", sha256: sha(i), packet: 1, session, nativeSession: session,
      input: 2, output: 1, reasoning: 1, attempt: "primary",
    } };
  });
  const result = await executeCrossCritique(c);
  assert.deepEqual(result.usage.map(item => item.telemetry.attempt), ["primary", "secondOpinion"]);
  const { entry } = await ledgerPair(c.pin, c.spend.scope.attempt);
  assert.equal(entry.chargedTokens, 8);
  assert.deepEqual(entry.launches, [{ packet: 1, session: c.sessions[0], secondOpinion: c.sessions[1] }]);
});

test("failed admission does not reset permanent custody", async t => {
  const c = await setup(t);
  c.limits.maxReviews = 2;
  await assert.rejects(executeCrossCritique(c), /cap exceeded/);
  c.limits.maxReviews = 4;
  await assert.rejects(executeCrossCritique(c), /already executed/);
  assert.deepEqual(c.calls, []);
});
