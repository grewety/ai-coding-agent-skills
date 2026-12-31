import fsPromises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import assert from "node:assert/strict";
import { checkPacketInputs, directPacketPrompt, admitDirectReceipt, ReceiptFramingError, verifyDirectPacket, receiptContext } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { buildExport, hash, jsonBytes, validateReviewRequest } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { directFixture } from "./review-direct-fixture.mjs";
import { createDirectPacket, directAdapter, directReviewHost, reviewerAuthHome } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { checkConcurrencyQualification, failoverLedger, ledgerIdentity, reviewSpendScope } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { reviewBudget } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs";
import { reviewFixtureCommand } from "./review-command-fixture.mjs";
import { execFixtureSync, fixtureTest } from "./test-shards.mjs";
import { randomUUID } from "node:crypto";
import { unlink, chmod, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { committedPostimages } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";

fixtureTest("incremental framing classification excludes binding and JSON failures", () => {
  const request = { mode: "candidate", reviewProtocol: "incremental-v1" };
  const target = "a".repeat(40);
  const binding = { session: "session", inventorySha256: "b".repeat(64) };
  const frame = (value) => ["BEGIN_REVIEW_RECEIPT", "Verdict: No findings", `Target: ${target}`,
    value, "END_REVIEW_RECEIPT"].join("\n");
  const json = JSON.stringify({ target, packet: 1, findings: [], coverageLimitations: [], binding });
  const admit = (value, req = request) => admitDirectReceipt(req, { target }, value, 0, "ref",
    { paths: ["target/file"] }, { framedOnly: true, strictFrame: true, binding });
  assert.equal(admit(`Verdict: preliminary\n${frame(json)}`).verdict, "Verdict: No findings");
  assert.throws(() => admit(`${frame(json)}\nextra`), ReceiptFramingError);
  assert.throws(() => admit(`${frame(json)}\nBEGIN_REVIEW_RECEIPT`), ReceiptFramingError);
  assert.throws(() => admit("no receipt"), ReceiptFramingError);
  assert.throws(() => admit(frame(json).replace("Verdict: No findings", "Verdict: Maybe")), ReceiptFramingError);
  for (const invalid of [frame("{"), frame(json.replace('"session"', '"wrong"'))]) {
    assert.throws(() => admit(invalid), (error) => !(error instanceof ReceiptFramingError));
  }
  for (const receipt of [
    { target: "c".repeat(40), packet: 1, findings: [], coverageLimitations: [], binding },
    { target, packet: 2, findings: [], coverageLimitations: [], binding },
    { target, packet: 1, findings: [{ severity: "low", path: "elsewhere", line: 1,
      impact: "impact", trigger: "trigger", remedy: "remedy" }], coverageLimitations: [], binding },
  ]) {
    assert.throws(() => admit(frame(JSON.stringify(receipt))),
      (error) => !(error instanceof ReceiptFramingError));
  }
  const gap = admit(frame(JSON.stringify({ target, packet: 1, findings: [],
    coverageLimitations: ["assigned file could not be read"], binding })));
  assert.deepEqual(gap.coverageLimitations, ["assigned file could not be read"]);
  assert.throws(() => admit(`Verdict: preliminary\n${frame(json)}`, { mode: "candidate" }),
    (error) => !(error instanceof ReceiptFramingError));
});

fixtureTest("packet retry declaration requires exact ordered packet and evidence pins", async (t) => {
  const { request, file } = await directFixture(t);
  request.reviewProtocol = "incremental-v1";
  request.packetRetry = { priorDirectory: file("prior"), priorStatusSha256: "a".repeat(64),
    priorRequestPath: file("prior-request.json"), priorRequestSha256: "b".repeat(64), packets: [1, 3] };
  assert.doesNotThrow(() => validateReviewRequest(request));
  for (const packets of [[], [1, 1], [3, 1], [0], [33]]) {
    assert.throws(() => validateReviewRequest({ ...request, packetRetry: { ...request.packetRetry, packets } }), /packet retry/i);
  }
  assert.throws(() => validateReviewRequest({ ...request, packetRetry: { ...request.packetRetry,
    priorRequestPath: file("prior/request.json") } }), /packet retry/i);
  assert.throws(() => validateReviewRequest({ ...request, packetRetry: { ...request.packetRetry,
    priorStatusSha256: "invalid" } }), /packet retry/i);
});

fixtureTest("incremental concurrency three requires exact separate qualification", () => {
  const request = { reviewProtocol: "incremental-v1" };
  const expect = { configurationSha256: "a".repeat(64), runtime: { client: "fixture" } };
  const config = { packetConcurrency: 3 };
  const qualification = { schemaVersion: 1, kind: "review-concurrency-qualification", verified: true,
    reference: "qualification", containmentReference: "isolation", rateLimitsReference: "rate-limit",
    configurationSha256: expect.configurationSha256, runtimeSha256: hash(jsonBytes(expect.runtime)), packetConcurrency: 3 };
  assert.throws(() => checkConcurrencyQualification(request, expect, config));
  assert.doesNotThrow(() => checkConcurrencyQualification(request, expect, config, qualification));
  assert.throws(() => checkConcurrencyQualification(request, expect, config, qualification,
    { phaseGrant: { reference: "qualification" } }));
  for (const altered of [{ packetConcurrency: 2 }, { runtimeSha256: "b".repeat(64) },
    { containmentReference: "rate-limit" }, { verified: false }]) {
    assert.throws(() => checkConcurrencyQualification(request, expect, config, { ...qualification, ...altered }));
  }
  assert.doesNotThrow(() => checkConcurrencyQualification(request, expect, { packetConcurrency: 2 }));
  assert.doesNotThrow(() => checkConcurrencyQualification({}, expect, config));
});
async function run(f, ...args) {
  return reviewFixtureCommand(f.env, args);
}

async function standaloneFixture(t, behavior = "ok", count = 1) {
  const f = await directFixture(t, behavior, { standalone: true, proofLevel: "whole-file-read", count });
  const { request, expect } = f;
  for (const ref of [request.snapshot.base, request.snapshot.target]) {
    const files = execFixtureSync("git", ["ls-tree", "-r", "--name-only", ref], { cwd: f.workspace, encoding: "utf8" });
    assert.doesNotMatch(files, /^(?:openspec\/|AGENTS\.md$)/m);
  }
  const host = JSON.parse(await readFile(f.file("host.json")));
  delete host.maxBudgetUsd;
  host.schemaVersion = 4;
  expect.configurationSha256 = hash(jsonBytes(host));
  await writeFile(f.file("host.json"), jsonBytes(host));
  return { ...f, config: directReviewHost(host), ledger: f.file("ledger") };
}

async function prepareStandalone(f, request, ordinal = 1) {
  const requestFile = ordinal === 1 ? f.file("request.json") : f.file(`request-${ordinal}.json`);
  const expectFile = ordinal === 1 ? f.file("expect.json") : f.file(`expect-${ordinal}.json`);
  const exportDir = ordinal === 1 ? f.file("export") : f.file(`export-${ordinal}`);
  const expect = { ...f.expect, requestSha256: hash(jsonBytes(request)), exportSha256: null };
  const flags = ["--request", requestFile, "--expect", expectFile, "--export", exportDir];
  await writeFile(requestFile, jsonBytes(request), { mode: 0o600 });
  await writeFile(expectFile, jsonBytes(expect), { mode: 0o600 });
  const prep = await run(f, "--prepare", ...flags, ...f.hostFlags);
  assert.ok(prep.exportSha256, JSON.stringify(prep));
  Object.assign(expect, prep);
  await writeFile(expectFile, jsonBytes(expect));
  return { expect, requestFile, expectFile, exportDir, flags, output: request.worker.evidenceRoots[0] };
}

async function authorizeStandalone(f, request, prepared, budget, retry = false) {
  const { expect } = prepared;
  const admission = { schemaVersion: 2, configurationSha256: expect.configurationSha256, ledger: f.ledger, phase: "execution", budget };
  if (budget.mode === "tokens") admission.tokenQualification = {
    schemaVersion: 1, kind: "bounded-review-tokens", verified: true, reference: "synthetic input/output control",
    enforcementReference: "synthetic runner", configurationSha256: expect.configurationSha256, runtimes: [{
      runtimeSha256: hash(jsonBytes(expect.runtime)), maxRequests: 3, maxInputTokens: 26000, maxOutputTokens: 1000,
      overheadTokens: 100, tokensPerByte: 1,
    }],
  };
  const scope = reviewSpendScope(request, expect, await buildExport(request), f.config, admission,
    budget, await ledgerIdentity(f.ledger, []));
  admission.explicitGrant = { kind: "contained-review-single-run", reference: "single-" + request.session, verified: true, runs: 1, ...scope };
  if (retry) admission.retryGrant = { ...admission.explicitGrant, kind: "contained-review-retry", reference: "retry-" + request.session };
  await writeFile(f.file("admission.json"), jsonBytes(admission));
}

async function launchStandalone(f, prepared) {
  return run(f, "--mode", "candidate", ...prepared.flags, ...f.hostFlags, ...f.admissionFlags, "--output", prepared.output);
}

async function replayStandalone(f, prepared, statusSha256) {
  await writeFile(prepared.expectFile, jsonBytes({ ...prepared.expect, statusSha256 }));
  return run(f, "--verify", ...prepared.flags, "--output", prepared.output);
}

fixtureTest("token preflight measures complete model input for inline and Read transports", async (t) => {
  const { request } = await standaloneFixture(t);
  const prepared = await buildExport(request);
  const enlarged = { ...prepared, files: new Map(prepared.files) };
  enlarged.files.set("target/file-1.txt", Buffer.from("bounded payload ".repeat(512)));
  const limits = [{ maxInputTokens: 7000, overheadTokens: 64, tokensPerByte: 1, maxRequests: 2, maxOutputTokens: 100 }];
  for (const client of ["codex", "pi", "agy", "claude"]) {
    const config = { reviewer: { client, model: "fixture" }, proofLevel: client === "claude" ? "whole-file-read" : "receipt-only" };
    const qualified = client === "claude" ? [{ ...limits[0], maxInputTokens: 12000 }] : limits;
    assert.doesNotThrow(() => checkPacketInputs(request, prepared, config, qualified), client);
    assert.throws(() => checkPacketInputs(request, enlarged, config, qualified), /Packet input exceeds/, client);
  }
  const claude = { reviewer: { client: "claude", model: "fixture" }, proofLevel: "whole-file-read" };
  const prompt = directPacketPrompt(request, receiptContext(request, prepared), prepared, 0,
    request.session, claude.reviewer, undefined, claude.proofLevel);
  const files = prepared.manifest.packets[0].paths.map((name) => [name, prepared.files.get(name).toString()]);
  const flatReadBound = 64 + 100 + Buffer.byteLength(prompt) + Buffer.byteLength(JSON.stringify(files));
  assert.throws(() => checkPacketInputs(request, prepared, claude, [{ ...limits[0], maxInputTokens: flatReadBound }]),
    /Packet input exceeds/);
  assert.throws(() => checkPacketInputs(request, prepared, claude, [{ ...limits[0], maxInputTokens: 12000, maxRequests: 20 }]),
    /Packet input exceeds/);
});

fixtureTest("standalone synthetic review prepares, claims and replays both versioned modes", async (t) => {
  for (const route of ["direct", "via AgY", "overload then AgY quota", "free success", "missing key", "cancel after reservation"]) {
    const viaAgy = route !== "direct" && route !== "cancel after reservation";
    const overload = route.startsWith("overload");
    await t.test("terminal Claude USD failover and keyless replay " + route, async t => {
      const budget = reviewBudget({ schemaVersion: 2, mode: "tokens", maxInvocationTokens: 1000000,
        maxRunTokens: 2000000, maxChangeTokens: 6000000 });
      const proofLevel = "receipt-only";
      const f = await directFixture(t, overload ? "overload" : route === "free success" ? "ok" : "quota-chain", { proofLevel, failoverBudget: budget });
      Object.assign(f.env, { ANTHROPIC_API_KEY: "ambient", ANTHROPIC_AUTH_TOKEN: "ambient", ANTHROPIC_BASE_URL: "invalid" });
      const read = async name => JSON.parse(await readFile(f.file(name + ".json")));
      const save = (name, data) => writeFile(f.file(name + ".json"), jsonBytes(data), { mode: 0o600 });
      const envFile = f.file("private-credential");
      const calls = [];
      const hooks = ["open", "lstat", "stat", "realpath", "readFile"].map(method => {
        const original = fsPromises[method];
        return t.mock.method(fsPromises, method, (file, ...args) => {
          if (file === envFile) calls.push(method);
          return original(file, ...args);
        });
      });
      syncBuiltinESMExports();
      t.after(() => {
        for (const hook of hooks) hook.mock.restore();
        syncBuiltinESMExports();
      });
      const host = await read("host");
      delete host.maxBudgetUsd;
      host.schemaVersion = 4;
      host.apiKeyFailover = { client: "claude", model: "claude-paid", maxBudgetUsd: 1, maxRunUsd: 1, maxChangeUsd: 2,
        authentication: { mode: "api-key", envFile } };
      let agy;
      if (viaAgy) {
        agy = await directFixture(t, "quota-chain", { client: "agy", authMode: "native-home", proofLevel });
        f.env.PATH = agy.file("bin") + path.delimiter + f.env.PATH;
        host.fallbackReviewer = { client: "agy", model: "gemini-example",
          authentication: { mode: "native-home", home: agy.file("approved-login") } };
      }
      const configurationSha256 = f.expect.configurationSha256 = hash(jsonBytes(host));
      await save("host", host);
      await save("expect", f.expect);
      for (const flags of [["--probe-check"], ["--probe", "--expect", f.file("expect.json"), ...f.admissionFlags, ...f.evidenceFlags]]) {
        assert.match((await run(f, ...flags, ...f.hostFlags)).error, /do not support probes/);
      }
      const prep = await fallbackPrepare(f);
      const qualification = (runtime, reference) => ({ schemaVersion: 1, kind: "native-reviewer-qualification",
        reference, accountReference: reference + "-account", verified: true, configurationSha256,
        runtimeSha256: hash(jsonBytes(runtime)), proofLevel });
      const admission = await read("admission");
      admission.schemaVersion = 2;
      admission.configurationSha256 = configurationSha256;
      admission.budget = budget;
      admission.phaseGrant.ledgerIdentity = await ledgerIdentity(admission.ledger, []);
      admission.apiKeyQualification = { ...qualification(prep.apiKeyFailover.runtime, "paid"),
        maxBudgetUsd: 1, authenticationMode: "api-key" };
      if (viaAgy) {
        const { authentication, ...settings } = host.fallbackReviewer;
        const command = directAdapter(settings, f.request.session, undefined, proofLevel, authentication);
        admission.fallbackQualification = { ...qualification(prep.fallbackRuntime, "free"), commandDenial: {
          reference: "denial", settingsSha256: hash(jsonBytes(Object.values(command.config)[0])), outcome: "denied", commandStarted: false } };
      }
      admission.tokenQualification = { schemaVersion: 1, kind: "bounded-review-tokens", verified: true,
        reference: "token", enforcementReference: "limit", configurationSha256,
        runtimes: [prep.runtime, prep.fallbackRuntime].filter(Boolean).map(runtime => ({
          runtimeSha256: hash(jsonBytes(runtime)), maxInputTokens: 400000, maxOutputTokens: 100,
          maxRequests: 2, overheadTokens: 100, tokensPerByte: 1 })) };
      await save("template", admission);
      await unlink(f.file("admission.json"));
      const admit = () => run(f, "--admit", ...f.flags, ...f.hostFlags, ...f.admissionFlags, "--template", f.file("template.json"));
      if (route === "via AgY") {
        await save("template", { ...admission, apiKeyQualification: { ...admission.apiKeyQualification,
          accountReference: admission.fallbackQualification.accountReference } });
        assert.match((await admit()).error, /paid qualification/);
        await save("template", { ...admission, nativeQualification: { ...qualification(prep.runtime, "primary"),
          accountReference: admission.apiKeyQualification.accountReference } });
        assert.match((await admit()).error, /paid qualification/);
        for (const [ledger, reason] of [[host.fallbackReviewer.authentication.home, /authentication home overlaps/],
          [agy.file("bin"), /ledger overlaps/], [f.file("bin"), /ledger overlaps/]]) {
          await save("template", { ...admission, ledger, phaseGrant: { ...admission.phaseGrant,
            ledgerIdentity: await ledgerIdentity(ledger, []) } });
          assert.match((await admit()).error, reason);
        }
        await save("template", admission);
      }
      const admitted = await admit();
      assert.equal(admitted.error, undefined, JSON.stringify(admitted));
      const checked = await run(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags);
      assert.equal(checked.error, undefined, JSON.stringify(checked));
      await save("host", { ...host, apiKeyFailover: { ...host.apiKeyFailover,
        authentication: { mode: "api-key", envFile: f.file("other") } } });
      assert.match((await run(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags)).error, /pin differs/);
      await save("host", host);
      assert.deepEqual(calls, []);
      if (route !== "missing key") await writeFile(envFile, "ANTHROPIC_API_KEY=synthetic-only\n", { mode: 0o600 });
      if (route === "cancel after reservation") {
        const { runDirectWithFallback, observeDirectRuntime } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs");
        const { request, expect } = f;
        const { session } = request;
        const prepared = await buildExport(request);
        const context = receiptContext(request, prepared);
        const config = directReviewHost(host);
        const root = admission.ledger;
        const excluded = [f.workspace, f.output];
        const change = request.worker.identity.change;
        await mkdir(path.join(root, ".direct-review-" + hash(jsonBytes(change))), { mode: 0o700 });
        const ledger = await failoverLedger({ root, excluded, identityPin: await ledgerIdentity(root, []),
          scope: { change, attempt: request.worker.identity.attempt, requestSha256: expect.requestSha256, configurationSha256 } },
        host.apiKeyFailover, null);
        const controller = new AbortController();
        const reserve = async (...args) => {
          const head = await ledger.reserve(...args);
          controller.abort();
          return head;
        };
        const prompt = directPacketPrompt(request, context, prepared, 0, session, config.reviewer, undefined, proofLevel);
        const previous = process.env;
        try {
          process.env = f.env;
          const observed = await observeDirectRuntime(config, excluded);
          const { launch } = await runDirectWithFallback({ ...observed, config, request, expect, prepared, session,
            excluded, index: 0, prompt, exportDirectory: f.file("export"), begin: () => config.timeoutMs,
            signal: controller.signal, failover: { reserve }, paidObserved: { ...observed, runtime: prep.apiKeyFailover.runtime },
            checkHostPin: async () => assert.equal(hash(await readFile(f.file("host.json"))), configurationSha256),
          }, context, { remaining: () => config.timeoutMs });
          assert.equal(controller.signal.aborted, true);
          assert.equal(launch.paid, undefined);
          assert.deepEqual(calls, []);
          const head = await ledger.verify();
          assert.equal(head.sequence, 1);
          assert.equal(head.committedSpendMicros, 1000000);
        } finally { process.env = previous; }
        return;
      }
      const launched = await run(f, "--mode", "candidate", ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags);
      if (route === "missing key") {
        const [packet] = (await read("output/launch")).launches;
        assert.equal(packet.paid.process.outcome, "not-started");
        assert.equal(packet.paid.diagnostic, "preflight-failed");
        const anchor = await read("ledger/.failover-anchor-" + hash(jsonBytes("review-fixture")));
        assert.equal(anchor.committedSpendMicros, 1000000);
        const marker = f.file("ledger/.direct-review-" + hash(jsonBytes("review-fixture")));
        await mkdir(marker, { mode: 0o700 });
        await unlink(f.file("admission.json"));
        calls.length = 0;
        assert.match((await admit()).error, /settlement is unverified/);
        await fsPromises.rmdir(marker);
        const folder = f.file("ledger/review-fixture");
        const settlement = (await readdir(folder)).find(file => file.startsWith("settlement-"));
        await fsPromises.rename(path.join(folder, settlement), f.file("detached-settlement"));
        assert.match((await admit()).error, /settlement is unverified/);
        assert.deepEqual(calls, []);
        return;
      }
      if (route === "free success") {
        assert.equal(launched.phase, "complete", JSON.stringify(launched));
        assert.deepEqual(calls, []);
        const [packet] = (await read("output/launch")).launches;
        assert.equal(packet.fallback, undefined);
        assert.equal(packet.paid, undefined);
        assert.ok(!(await readdir(admission.ledger)).some(name => name.startsWith(".failover-")));
        return;
      }
      if (overload) {
        assert.deepEqual(calls, []);
        const [packet] = (await read("output/launch")).launches;
        assert.equal(packet.diagnostic, "upstream-overloaded");
        assert.equal(packet.fallback.failureEvidence.reasonCode, "rate_limited");
        assert.equal(packet.paid, undefined);
        return;
      }
      assert.equal(launched.phase, "complete", JSON.stringify(launched));
      assert.equal(calls.filter(method => method === "open").length, 1);
      await unlink(envFile);
      calls.length = 0;
      f.expect.statusSha256 = launched.statusSha256;
      await save("expect", f.expect);
      const replay = await fallbackRun(f, "--verify", ...f.flags, ...f.evidenceFlags);
      assert.equal(replay.phase, "complete", JSON.stringify(replay));
      assert.deepEqual(calls, []);
      for (const change of [{ model: "different" }, { authenticationMode: "native-home" }, { version: "2.1.331" }]) {
        const paid = f.expect.apiKeyFailover;
        await save("expect", { ...f.expect, apiKeyFailover: { ...paid, runtime: { ...paid.runtime, ...change } } });
        const invalid = await fallbackRun(f, "--verify", ...f.flags, ...f.evidenceFlags);
        assert.ok(invalid.error);
      }
      await save("expect", f.expect);
      const record = await read("output/launch");
      const [packet] = record.launches;
      assert.equal(packet.paid.runtime.authenticationMode, "api-key");
      const prepared = await buildExport(f.request);
      const capture = await readFile(f.file("output/raw/1.jsonl"));
      const directPacket = createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError });
      const replayPacket = launch => directPacket(f.request, f.expect, prepared, 0, launch, capture);
      assert.equal(replayPacket(packet).failure, undefined);
      const forgeries = [
        p => delete p.failureEvidence,
        p => delete p.failureFrames,
        p => { p.failureEvidence.reasonCode = "rate_limited"; },
        p => { p.failureFrames[0].model = "forged"; },
        p => delete p.paid.reservationDigest,
        p => { p.paid.reservationDigest = "0".repeat(64); },
      ];
      if (viaAgy) forgeries.push(
        p => { [p.paid, p.fallback] = [p.fallback, p.paid]; },
        p => { p.fallback.failureEvidence = p.failureEvidence; },
        p => { p.fallback.failureFrames = p.failureFrames; },
        p => delete p.fallback);
      for (const forge of forgeries) {
        const forged = structuredClone(packet);
        forge(forged);
        assert.equal(replayPacket(forged).failure, "receipt-invalid", String(forge));
      }
      const { paid: paidLaunch, ...freeAttempts } = packet;
      const folder = "ledger/.failover-" + hash(jsonBytes("review-fixture"));
      const reservation = await read(folder + "/000000001");
      assert.equal(reservation.freeAttemptsSha256, hash(jsonBytes(freeAttempts)));
      assert.equal((await read(folder + "/000000002")).previous, paidLaunch.reservationDigest);
      assert.equal(packet.failureEvidence.reasonCode, "quota_exhausted");
      assert.equal(packet.fallback?.failureEvidence.eventType, viaAgy ? "error_frame" : undefined);
      const files = await readdir(f.file("ledger/review-fixture"));
      const settled = await read("ledger/review-fixture/" + files.find(name => name.startsWith("settlement-")).slice(0, -5));
      assert.equal(settled.failoverCommitment.committedSpendMicros, 125000);
      assert.equal(settled.failoverCommitment.sequence, 2);
      assert.equal(settled.telemetry.length, viaAgy ? 2 : 1);
      assert.equal(settled.launches[0].paid, undefined);
      const { inspectReviewPolicy } = await import("../skills/software-development/openspec-delivery/scripts/policy-context.mjs");
      const records = f.file("records");
      await mkdir(records, { mode: 0o700 });
      const { parent } = f.request.policy;
      f.git("update-ref", "refs/remotes/origin/main", parent);
      const change = "review-fixture";
      const phase = "execution";
      const snapshot = { schemaVersion: 1, change, phase, parent, target: parent, plan: f.request.snapshot.plan,
        head: f.request.snapshot.target, hostSha256: configurationSha256, ledgerRoot: admission.ledger,
        ledgerIdentity: await ledgerIdentity(f.file("ledger/review-fixture"), []), budget,
        usage: { changeTokens: { settled: settled.chargedTokens, held: 0 } } };
      await save("records/review-spend", snapshot);
      const original = process.cwd();
      try {
        process.chdir(f.workspace);
        const policy = inspectReviewPolicy({ change, phase, spendSha256: hash(jsonBytes(snapshot)) },
          () => ({ records, hostConfig: f.file("host.json") }));
        assert.equal(policy.remaining.changeTokens, budget.maxChangeTokens - settled.chargedTokens);
      } finally { process.chdir(original); }
      assert.doesNotMatch(JSON.stringify([settled, record, f.expect]), /private-credential|synthetic-only/);
    });
  }
  for (const mode of ["tokens", "unlimited"]) {
    const f = await standaloneFixture(t);
    const prepared = await prepareStandalone(f, f.request);
    assert.equal(Object.hasOwn(prepared.expect, "maxBudgetUsd"), false);
    if (mode === "tokens") {
      const tiny = reviewBudget({ schemaVersion: 2, mode, maxInvocationTokens: 1, maxRunTokens: 1, maxChangeTokens: 1 });
      await authorizeStandalone(f, f.request, prepared, tiny);
      const refused = await launchStandalone(f, prepared);
      assert.match(refused.error, /invocation token cap/);
      assert.deepEqual(await readdir(f.ledger), []);
      await assert.rejects(readFile(path.join(prepared.output, "launch.json")), /ENOENT/);
    }
    const budget = reviewBudget({ schemaVersion: 2, mode, ...(mode === "tokens" ?
      { maxInvocationTokens: 100_000, maxRunTokens: 100_000, maxChangeTokens: 200_000 } : {}) });
    await authorizeStandalone(f, f.request, prepared, budget);
    const result = await launchStandalone(f, prepared);
    assert.equal(result.phase, "complete", JSON.stringify(result));
    if (mode === "tokens") assert.deepEqual(result.tokenTelemetry, [{ state: "absent" }]);
    const { launches: [launch] } = JSON.parse(await readFile(path.join(prepared.output, "launch.json")));
    assert.equal(launch.maxTurns, mode === "tokens" ? 3 : undefined);
    const replay = await replayStandalone(f, prepared, result.statusSha256);
    assert.equal(replay.result?.verdict, "no_findings", JSON.stringify(replay));
    assert.equal(replay.coverage, "whole-file");
  }
});

for (const behavior of ["citation-chain", "citation-timeout"]) fixtureTest("sequential CLI replays warning rounds: " + behavior, async (t) => {
  const f = await standaloneFixture(t, behavior, 2);
  const budget = reviewBudget({ schemaVersion: 2, mode: "unlimited", maxRounds: 3 });
  let prior;
  for (const ordinal of [1, 2, 3]) {
    const request = structuredClone(f.request);
    if (prior) {
      request.session = randomUUID();
      request.worker.identity.attempt = `review-${ordinal}`;
      request.worker.evidenceRoots = [f.file(`output-${ordinal}`)];
      const declaration = `citation-${ordinal}.json`;
      const { prepared, statusSha256, citationWarnings } = prior;
      const bytes = jsonBytes({ priorStatusSha256: statusSha256, warnings: citationWarnings });
      await writeFile(path.join(f.workspace, declaration), bytes);
      request.attachments[declaration] = hash(bytes);
      request.snapshot.citationPrior = { declaration, directory: prepared.output, request: prepared.requestFile,
        requestSha256: prepared.expect.requestSha256, export: prepared.exportDir,
        exportSha256: prepared.expect.exportSha256, statusSha256 };
    }
    const prepared = await prepareStandalone(f, request, ordinal);
    await authorizeStandalone(f, request, prepared, budget, Boolean(prior));
    const launch = await launchStandalone(f, prepared);
    const halted = ordinal === 1 && behavior === "citation-timeout";
    assert.equal(launch.phase, halted ? "timeout" : "complete", JSON.stringify(launch));
    assert.equal(launch.openCitations, ordinal < 3);
    const events = JSON.parse(await readFile(path.join(prepared.output, "launch.json")));
    assert.equal(events.launches.length, 2);
    if (!halted) {
      const receipt = JSON.parse(await readFile(path.join(prepared.output, "receipt.json")));
      assert.deepEqual(receipt.packets.map(({ packet }) => packet), [1, 2]);
    }
    const replay = await replayStandalone(f, prepared, launch.statusSha256);
    if (halted) assert.equal(replay.phase, "timeout", JSON.stringify(replay));
    else assert.equal(replay.result?.status, ordinal < 3 ? "blocked" : "completed", JSON.stringify(replay));
    if (ordinal < 3) {
      assert.deepEqual(replay.citationWarnings.map(({ finding }) => finding.impact),
        [ordinal === 1 ? "First cross-packet warning" : "Second cross-packet warning"]);
    } else assert.equal(replay.citationWarnings, undefined);
    prior = { prepared, statusSha256: launch.statusSha256, citationWarnings: replay.citationWarnings };
  }
});

async function priorAndRetry(t, behavior) {
  const f = await directFixture(t, behavior, { count: 2, concurrency: 2, proofLevel: "receipt-only", incremental: true });
  f.request.reviewProtocol = "incremental-v1";
  f.expect.requestSha256 = hash(jsonBytes(f.request));
  const admission = JSON.parse(await readFile(f.file("admission.json")));
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  await writeFile(f.file("request.json"), jsonBytes(f.request));
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  await writeFile(f.file("admission.json"), jsonBytes(admission));
  const prep = (await run(f, "--prepare", ...f.flags, ...f.hostFlags));
  assert.ok(prep.exportSha256, JSON.stringify(prep));
  Object.assign(f.expect, prep);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const prior = (await run(f, "--mode", "candidate", ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags));
  assert.equal(prior.phase, "receipt-invalid", JSON.stringify(prior));
  const priorRequestPath = f.file("prior-request.json");
  await writeFile(priorRequestPath, jsonBytes(f.request));
  const request = structuredClone(f.request);
  request.session = randomUUID();
  request.worker.identity.predecessor = request.worker.identity.attempt;
  request.worker.identity.attempt = "review-2";
  request.worker.evidenceRoots = [f.file("retry-output")];
  request.packetRetry = { priorDirectory: f.output, priorStatusSha256: prior.statusSha256,
    priorRequestPath, priorRequestSha256: hash(jsonBytes(f.request)), packets: [2] };
  const expect = { ...f.expect, requestSha256: hash(jsonBytes(request)), packetRetry: request.packetRetry };
  admission.phaseGrant.requestSha256 = expect.requestSha256;
  const host = JSON.parse(await readFile(f.file("host.json")));
  const prepared = await buildExport(f.request);
  const scope = reviewSpendScope(request, expect, prepared, directReviewHost(host), admission);
  admission.retryGrant = { kind: "contained-review-retry", reference: "retry-once", verified: true, runs: 1, ...scope };
  await writeFile(f.file("retry-request.json"), jsonBytes(request));
  await writeFile(f.file("retry-expect.json"), jsonBytes(expect));
  await writeFile(f.file("admission.json"), jsonBytes(admission));
  await writeFile(f.file("retry-ready"), "retry");
  const flags = ["--request", f.file("retry-request.json"), "--expect", f.file("retry-expect.json"),
    "--export", f.file("export"), "--output", f.file("retry-output")];
  return { f, expect, flags };
}

fixtureTest("packet retry replays clean siblings and rejects a tampered prior status", async (t) => {
  const { f, expect, flags } = await priorAndRetry(t, "retry-framing");
  const result = (await run(f, "--mode", "candidate", ...flags, ...f.hostFlags, ...f.admissionFlags));
  assert.equal(result.phase, "complete", JSON.stringify(result));
  const launch = JSON.parse(await readFile(f.file("retry-output/launch.json")));
  assert.deepEqual(launch.launches.map((item) => item.packet), [2]);
  const priorLaunch = JSON.parse(await readFile(f.file("output/launch.json")));
  assert.ok(priorLaunch.launches.every((item) => item.session !== launch.launches[0].session));
  const receipts = JSON.parse(await readFile(f.file("retry-output/receipt.json")));
  assert.deepEqual(receipts.packets.map((packet) => packet.packet), [1, 2]);
  assert.equal(receipts.packets[0].target, f.request.snapshot.target);
  expect.statusSha256 = result.statusSha256;
  await writeFile(f.file("retry-expect.json"), jsonBytes(expect));
  assert.equal((await run(f, "--verify", ...flags)).phase, "complete");
  const priorRequest = await readFile(f.file("prior-request.json"));
  await writeFile(f.file("prior-request.json"), "{}\n");
  assert.match((await run(f, "--verify", ...flags)).error, /prior request changed/i);
  await writeFile(f.file("prior-request.json"), priorRequest);
  const sibling = f.file("output/raw/1.jsonl");
  const original = await readFile(sibling);
  await chmod(f.output, 0o700);
  await chmod(f.file("output/raw"), 0o700);
  await chmod(sibling, 0o600);
  await writeFile(sibling, "{}\n");
  await chmod(sibling, 0o400);
  await chmod(f.file("output/raw"), 0o500);
  await chmod(f.output, 0o500);
  assert.ok((await run(f, "--verify", ...flags)).error, "changed sibling capture must fail replay");
  await chmod(f.output, 0o700);
  await chmod(f.file("output/raw"), 0o700);
  await chmod(sibling, 0o600);
  await writeFile(sibling, original);
  await chmod(sibling, 0o400);
  await chmod(f.file("output/raw"), 0o500);
  await chmod(f.file("output/status.json"), 0o600);
  await writeFile(f.file("output/status.json"), "{}\n");
  await chmod(f.file("output/status.json"), 0o400);
  await chmod(f.output, 0o500);
  assert.match((await run(f, "--verify", ...flags)).error, /status changed/i);
});

fixtureTest("packet retry rejects a prior binding failure", async (t) => {
  const { f, flags } = await priorAndRetry(t, "retry-binding");
  assert.match((await run(f, "--mode", "candidate", ...flags, ...f.hostFlags, ...f.admissionFlags)).error,
    /reason other than framing/i);
});

fixtureTest("local fix verifies parent findings, exact child and offline replay", async (t) => {
  const f = await directFixture(t, "local-findings", { count: 4, proofLevel: "receipt-only", incremental: true });
  f.request.reviewProtocol = "incremental-v1";
  f.request.limits.diffBytes = 4096;
  f.expect.requestSha256 = hash(jsonBytes(f.request));
  const admission = JSON.parse(await readFile(f.file("admission.json")));
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  await writeFile(f.file("request.json"), jsonBytes(f.request));
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  await writeFile(f.file("admission.json"), jsonBytes(admission));
  const prep = (await run(f, "--prepare", ...f.flags, ...f.hostFlags));
  assert.ok(prep.exportSha256, JSON.stringify(prep));
  Object.assign(f.expect, prep);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const parent = (await run(f, "--mode", "candidate", ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags));
  assert.equal(parent.phase, "complete", JSON.stringify(parent));
  const parentResult = JSON.parse(await readFile(f.file("output/result.json")));
  assert.equal(parentResult.verdict, "findings");
  assert.equal(parentResult.findings.length, 1);
  await writeFile(f.file("parent-request.json"), jsonBytes(f.request));
  await writeFile(f.file("fix-ready"), "ready");
  const parentHead = f.request.snapshot.target;
  const changed = f.changedFiles.slice(0, 3);
  for (const name of changed) await writeFile(path.join(f.workspace, name), "corrected " + name + "\n");
  f.git("commit", "-qam", "Correct fixture findings");
  const head = f.git("rev-parse", "HEAD").trim();
  const diff = f.git("diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
    "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", parentHead, head, "--");
  const declaration = { schemaVersion: 1, change: f.request.worker.identity.change, plan: f.request.snapshot.plan,
    parent: parentHead, head, files: changed, edges: [{ revision: head, files: changed, patch: diff }], impacted: [],
    postimages: committedPostimages(f.workspace, head, changed),
    dispositions: parentResult.findings.map((finding) => ({ finding, disposition: "fixed", evidence: "Corrected the fixture." })) };
  const request = structuredClone(f.request);
  request.session = randomUUID();
  request.worker.identity.predecessor = request.worker.identity.attempt;
  request.worker.identity.attempt = "local-fix";
  request.worker.identity.candidate = head;
  request.worker.evidenceRoots = [f.file("local-output")];
  request.snapshot = { ...request.snapshot, base: parentHead, target: head, diffSha256: hash(diff),
    gates: request.snapshot.gates.map((gate) => ({ ...gate, commit: head })),
    localFix: { declaration: "local-fix.json", parent: parentHead, parentDirectory: f.output,
      parentStatusSha256: parent.statusSha256, parentRequestPath: f.file("parent-request.json"),
      parentRequestSha256: hash(jsonBytes(f.request)), parentExport: f.file("export"),
      parentExportSha256: prep.exportSha256, impacted: [] } };
  const setDeclaration = async (value) => {
    await writeFile(path.join(f.workspace, "local-fix.json"), jsonBytes(value));
    request.attachments["local-fix.json"] = hash(jsonBytes(value));
  };
  await setDeclaration({ ...declaration, dispositions: [] });
  await assert.rejects(buildExport(request), /dispositions/i);
  await setDeclaration(declaration);
  const badLineage = structuredClone(request);
  badLineage.snapshot.base = f.request.snapshot.plan;
  badLineage.snapshot.localFix.parent = badLineage.snapshot.base;
  const badDiff = f.git("diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
    "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", badLineage.snapshot.base, head, "--");
  badLineage.snapshot.diffSha256 = hash(badDiff);
  await assert.rejects(buildExport(badLineage), /direct child/i);
  const exactInputs = await buildExport(request);
  assert.deepEqual((await buildExport(request)).manifest, exactInputs.manifest);
  assert.equal(hash(exactInputs.files.get("review-context.json")),
    exactInputs.manifest.files.find(file => file.name === "review-context.json").sha256);
  const expect = { ...f.expect, requestSha256: hash(jsonBytes(request)), exportSha256: null };
  const flags = ["--request", f.file("local-request.json"), "--expect", f.file("local-expect.json"), "--export", f.file("local-export")];
  admission.phaseGrant.requestSha256 = expect.requestSha256;
  await writeFile(f.file("local-request.json"), jsonBytes(request));
  await writeFile(f.file("local-expect.json"), jsonBytes(expect));
  await writeFile(f.file("admission.json"), jsonBytes(admission));
  const localPrep = (await run(f, "--prepare", ...flags, ...f.hostFlags));
  assert.ok(localPrep.exportSha256, JSON.stringify(localPrep));
  Object.assign(expect, localPrep);
  await writeFile(f.file("local-expect.json"), jsonBytes(expect));
  const output = ["--output", f.file("local-output")];
  const result = (await run(f, "--mode", "candidate", ...flags, ...f.hostFlags, ...f.admissionFlags, ...output));
  assert.equal(result.phase, "complete", JSON.stringify(result));
  const localResult = JSON.parse(await readFile(f.file("local-output/result.json")));
  assert.equal(localResult.verdict, "no_findings");
  assert.deepEqual(localResult.coverageLimitations, []);
  const receipts = JSON.parse(await readFile(f.file("local-output/receipt.json")));
  assert.equal(receipts.packets.length, 1);
  assert.equal(receipts.packets[0].localFix.determination, "verified");
  expect.statusSha256 = result.statusSha256;
  await writeFile(f.file("local-expect.json"), jsonBytes(expect));
  assert.equal((await run(f, "--verify", ...flags, ...output)).phase, "complete");
  await writeFile(path.join(f.workspace, f.changedFiles[3]), "a fourth changed file\n");
  f.git("commit", "-qam", "Change a fourth file");
  const fourTree = f.git("rev-parse", "HEAD^{tree}").trim();
  const fourHead = f.git("commit-tree", fourTree, "-p", parentHead, "-m", "Synthetic four-file child").trim();
  const fourDiff = f.git("diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames=50%",
    "--diff-algorithm=myers", "--no-indent-heuristic", "--patch", "--text", "--full-index", "--unified=3",
    "--src-prefix=a/", "--dst-prefix=b/", parentHead, fourHead, "--");
  const four = structuredClone(request);
  four.worker.identity.candidate = fourHead;
  four.snapshot.target = fourHead;
  four.snapshot.diffSha256 = hash(fourDiff);
  four.snapshot.gates = four.snapshot.gates.map((gate) => ({ ...gate, commit: fourHead }));
  await assert.rejects(buildExport(four), /three files/i);
  await chmod(f.output, 0o700);
  await chmod(f.file("output/status.json"), 0o600);
  await writeFile(f.file("output/status.json"), "{}\n");
  await chmod(f.file("output/status.json"), 0o400);
  await chmod(f.output, 0o500);
  assert.match((await run(f, "--verify", ...flags, ...output)).error, /status changed/i);
});

fixtureTest("native authentication homes use trusted canonical paths and respect protected roots", async (t) => {
  const f = await directFixture(t);
  const windows = process.platform === "win32";
  const env = (home) => ({ HOME: home, USERPROFILE: home });
  const config = { reviewer: { client: "claude" } };
  const dedicated = (home) => ({ ...config, authentication: { mode: "native-home", home } });
  const checkout = f.workspace;
  const home = f.file("home");
  const checkoutHome = path.join(checkout, "auth");
  const sibling = f.file("home-backup");
  const alias = f.file("checkout-alias");
  const scratch = f.file("packet");
  for (const dir of [checkoutHome, sibling, scratch]) await mkdir(dir, { mode: 0o700 });
  await symlink(checkout, alias, windows ? "junction" : "dir");

  for (const mode of [0o755, 0o750]) {
    if (!windows) await chmod(f.root, mode);
    assert.equal(reviewerAuthHome(config, { env: env(f.root), excluded: [checkout, f.output], scratch }).HOME, f.root);
  }
  if (!windows) await chmod(f.root, 0o700);
  assert.equal(reviewerAuthHome(dedicated(sibling), { excluded: [home], scratch }).HOME, sibling);
  assert.equal(reviewerAuthHome(dedicated(home), { excluded: [sibling], scratch }).HOME, home);

  for (const [location, excluded] of [[checkout, checkout], [checkoutHome, alias],
    [path.join(alias, "auth"), checkout], [scratch, scratch],
    ...(windows ? [[checkoutHome, checkout.toUpperCase()]] : [])]) {
    assert.throws(() => reviewerAuthHome(config, { env: env(location), excluded: [excluded] }),
      /authentication home overlaps a protected review path/);
  }
  assert.throws(() => reviewerAuthHome(dedicated(f.root), { excluded: [f.output] }), /overlaps a protected review path/);
  assert.throws(() => reviewerAuthHome(dedicated(f.root), { scratch }), /overlaps a protected review path/);
  if (!windows) {
    await chmod(sibling, 0o755);
    assert.throws(() => reviewerAuthHome(dedicated(sibling)), /authentication home is unavailable or untrusted/);
    await chmod(sibling, 0o777);
    assert.throws(() => reviewerAuthHome(config, { env: env(sibling) }), /authentication home is unavailable or untrusted/);
    const nested = path.join(sibling, "private-auth");
    await mkdir(nested, { mode: 0o700 });
    assert.throws(() => reviewerAuthHome(dedicated(nested)), /authentication home is unavailable or untrusted/);
  }
});

fixtureTest("candidate and probe preflight reject native authentication homes overlapping retained paths", async (t) => {
  const f = await directFixture(t, "ok", { authMode: "native-home", proofLevel: "whole-file-read" });
  const hostFile = f.file("host.json");
  const host = JSON.parse(await readFile(hostFile, "utf8"));
  const evidence = f.file("separate-evidence");
  const checkout = f.file("linked-checkout");
  const exported = f.file("export");
  const repositoryHome = path.join(f.workspace, "auth");
  for (const dir of [evidence, exported, repositoryHome]) await mkdir(dir, { mode: 0o700 });
  f.git("worktree", "add", "--detach", checkout, f.request.snapshot.target);
  if (process.platform !== "win32") await chmod(checkout, 0o700);
  f.request.worker.identity.workspace = checkout;
  f.request.worker.evidenceRoots.push(evidence);
  const request = jsonBytes(f.request);
  await writeFile(f.file("request.json"), request);
  f.expect.requestSha256 = hash(request);
  for (const home of [checkout, repositoryHome, exported, evidence]) {
    const config = jsonBytes({ ...host, authentication: { ...host.authentication, home } });
    await writeFile(hostFile, config);
    await writeFile(f.file("expect.json"), jsonBytes({ ...f.expect, configurationSha256: hash(config) }));
    const { error } = (await run(f, "--prepare", ...f.flags, ...f.hostFlags));
    assert.match(error, /authentication home overlaps a protected review path/);
    assert.ok(!error.includes(home));
  }
  await writeFile(hostFile, jsonBytes({ ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
  const { error } = (await run(f, "--probe", ...f.hostFlags, "--expect", f.file("expect.json"), ...f.admissionFlags,
    "--output", path.join(host.authentication.home, "not-yet-created")));
  assert.match(error, /authentication home overlaps a protected review path/);
  assert.ok(!error.includes(host.authentication.home));
});


async function fallbackRun(f, ...args) {
  const offlinePath = process.platform === "win32" ? f.gitDirs : f.file("empty-path");
  return reviewFixtureCommand(args[0] === "--verify" ? { ...f.env, PATH: offlinePath } : f.env, args);
}
async function fallbackPrepare(f) {
  const prep = await fallbackRun(f, "--prepare", ...f.flags, ...f.hostFlags);
  assert.match(prep.runtime?.supervisor.executableSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prep));
  Object.assign(f.expect, prep); await writeFile(f.file("expect.json"), jsonBytes(f.expect)); return prep;
}
async function fallbackQualify(f, prep) {
  const filename = f.file("admission.json"), admission = JSON.parse(await readFile(filename, "utf8"));
  const nativeQualification = { schemaVersion: 1, kind: "native-reviewer-qualification", reference: "fixture-qualification",
    accountReference: "fixture-account", verified: true, runtimeSha256: hash(jsonBytes(prep.runtime)),
    configurationSha256: f.expect.configurationSha256, proofLevel: prep.proofLevel };
  await writeFile(filename, jsonBytes({ ...admission, nativeQualification }));
}
async function fallbackReplay(f, phase) {
  const launch = await fallbackRun(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags);
  assert.equal(launch.phase, phase, JSON.stringify(launch)); f.expect.statusSha256 = launch.statusSha256;
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const verified = await fallbackRun(f, "--verify", ...f.flags, ...f.evidenceFlags);
  assert.equal(verified.phase, phase); assert.equal(verified.deliveryAccepted, false); return { launch, verified };
}

for (const [behavior, expected] of [["fallback-rate", "complete"], ["fallback-auth", "upstream-auth-failed"], ["fallback-mixed", "upstream-auth-failed"], ["fallback-conflict", "client-failed"], ["fallback-local-rate", "upstream-rate-limited"], ["fallback-origin-down", "upstream-overloaded"], ["fallback-model", "complete"], ["fallback-wrong-model", "upstream-model-unavailable"]]) {
  fixtureTest(`pinned agy fallback handles ${behavior} with replayable model identity`, { skip: process.platform === "win32" }, async t => {
    const f = await directFixture(t, behavior, { client: "agy", proofLevel: "receipt-only", authMode: "native-home", fallback: true });
    const prep = await fallbackPrepare(f);
    assert.equal(prep.fallbackRuntime.model, "gemini-4-carbon-medium");
    await fallbackQualify(f, prep);
    const { verified } = await fallbackReplay(f, expected);
    const capture = JSON.parse(await readFile(path.join(f.output, "launch.json"), "utf8")).launches[0];
    assert.equal(capture.runtime.model, "claude-opus-5-5-medium");
    if (expected === "complete") {
      assert.equal(capture.fallback.runtime.model, "gemini-4-carbon-medium");
      assert.notEqual(capture.session, capture.fallback.session);
      assert.equal(verified.result.runtime.model, "gemini-4-carbon-medium");
      assert.equal(verified.result.runtime.session, capture.fallback.session);
      assert.equal(verified.sessions.length, 2);
      const { fallback, ...primary } = capture;
      const prepared = await buildExport(f.request);
      const checkPrimary = (launch) => verifyDirectPacket({ request: f.request, context: receiptContext(f.request, prepared),
        prepared, index: 0, launch, stdout: Buffer.alloc(0), runtime: prep.runtime, maxBudgetUsd: prep.maxBudgetUsd,
        proofLevel: "receipt-only", reference: "fixture", requireUpstreamProof: true });
      assert.equal(checkPrimary(primary).failure, behavior === "fallback-model" ? "upstream-model-unavailable" : "upstream-rate-limited");
      assert.throws(() => checkPrimary({ ...primary, invocationSha256: null, process: { ...primary.process, outcome: "not-started" } }), /invocation|upstream/i);
      assert.throws(() => checkPrimary({ ...primary, process: { ...primary.process, quiescent: false } }), /upstream/i);
      assert.throws(() => checkPrimary({ ...primary, diagnosticEvidence: undefined }), /upstream/i);
      assert.throws(() => checkPrimary({ ...primary, diagnostic: "upstream-overloaded", diagnosticEvidence: { schemaVersion: 1, kind: "upstream-diagnostic", message: "upstream 523 overloaded" } }), /upstream/i);
      assert.equal(verifyDirectPacket({ request: f.request, context: receiptContext(f.request, prepared), prepared, index: 0,
        launch: { ...primary, diagnosticEvidence: undefined }, stdout: Buffer.alloc(0), runtime: prep.runtime,
        maxBudgetUsd: prep.maxBudgetUsd, proofLevel: "receipt-only", reference: "legacy" }).failure, primary.diagnostic);
      f.expect.fallbackRuntime.model = "unapproved-model";
      await writeFile(f.file("expect.json"), jsonBytes(f.expect));
      assert.match((await fallbackRun(f, "--verify", ...f.flags, ...f.evidenceFlags)).error, /fallback runtime/i);
    } else assert.equal(capture.fallback, undefined);
  });
}
fixtureTest("mixed primary and fallback packet attribution replays each reviewer", { skip: process.platform === "win32" }, async t => {
  const f = await directFixture(t, "fallback-second", { client: "agy", proofLevel: "receipt-only", authMode: "native-home", fallback: true, count: 2 });
  const prep = await fallbackPrepare(f); await fallbackQualify(f, prep);
  const { verified } = await fallbackReplay(f, "complete");
  const launches = JSON.parse(await readFile(path.join(f.output, "launch.json"), "utf8")).launches;
  const receipt = JSON.parse(await readFile(path.join(f.output, "receipt.json"), "utf8"));
  assert.equal(verified.result.runtime.model, "claude-opus-5-5-medium");
  assert.equal(receipt.reviewers[0].session, launches[0].session);
  assert.equal(receipt.reviewers[1].session, launches[1].fallback.session);
  assert.equal(receipt.reviewers[1].runtime.model, "gemini-4-carbon-medium");
  assert.deepEqual(verified.reviewerExecution, { mixedModels: true,
    models: ["claude-opus-5-5-medium", "gemini-4-carbon-medium"],
    packets: receipt.reviewers.map(({ session, runtime }, index) => ({ packet: index + 1, session, model: runtime.model })) });
});
