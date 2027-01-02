import { quotaFrames } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-stream-audit.mjs";
import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import * as schemas from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs";
import { createReviewValidation } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs";
import { validateExportHostPaths } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { directReviewHost, invocation } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { verifyReviewContainmentPolicy } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { classifyNativeOutputError, reviewPrompt, sanitizeNative } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { buildExport, changedEntries, hash, jsonBytes, tree } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { spawnFixtureSync } from "./test-shards.mjs";
import { directFixture, session } from "./review-direct-fixture.mjs";
import { committedPostimages, prFixRange } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { grokHelp, runFixture, prepareFixture, seedPreparedExport, replayFixture, qualifyFixture } from "./review-direct-cli-fixture.mjs";

const cli = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", import.meta.url));

import * as packetChecks from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs";
import { packetIdentity, packetBytes, receiptContext, verifyDirectPacket, directPacketPrompt } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";

test("packet identity and Read cost use only assigned bytes", () => {
  assert.strictEqual(packetIdentity, packetChecks.packetIdentity);
  assert.strictEqual(packetBytes, packetChecks.packetBytes);
  const bytes = Buffer.from("one\ntwo");
  const entry = { name: "a", bytes: bytes.length, sha256: hash(bytes) };
  const prepared = { manifest: { files: [{ name: "b" }, entry], packets: [{ paths: ["a"] }] },
    files: new Map([["b", Buffer.from("excluded")], ["a", bytes]]) };
  assert.deepEqual(packetIdentity(prepared, 0, "session"), { session: "session", inventorySha256: hash(jsonBytes([entry])) });
  const assigned = packetBytes(prepared, 0);
  assert.deepEqual(assigned, new Map([["a", bytes]]));
  assert.equal(packetChecks.claudeReadTurnBytes(assigned), 484);
  assert.throws(() => packetIdentity(prepared, 1, "session"), TypeError);
  assert.throws(() => packetBytes(prepared, 1), TypeError);
  assert.throws(() => packetChecks.claudeReadTurnBytes(new Map([["a", Buffer.from([255])]])), TypeError);
});

test("receipt and orchestration exports retain the same schema checks", () => {
  assert.equal(reviewPrompt, schemas.reviewPrompt);
  assert.equal(createReviewValidation, schemas.createReviewValidation);
  assert.equal(validateExportHostPaths, schemas.validateExportHostPaths);
  assert.throws(() => createReviewValidation({})({}), /Invalid review request schema/);
  const prepared = { files: new Map([["plan/design.md", Buffer.from("/fixture/protected/source")]]) };
  assert.throws(() => validateExportHostPaths(prepared, ["/fixture/protected"], "/tmp", "fixture"), /operator host path/);
});

test("approach containment instructions are prospective and preserve actual packet gaps", () => {
  const request = { mode: "approach", snapshot: {} }, context = { identity: {} }, packet = { paths: [] };
  const old = reviewPrompt(request, context, packet, 0, 1, "fixture");
  const current = reviewPrompt({ ...request, containmentClassification: "charter-v1" }, context, packet, 0, 1, "fixture");
  assert.doesNotMatch(old, /rehash external files/);
  assert.match(current, /containment-boundary, not a packet-gap/);
  assert.match(current, /unread assigned file remains a packet-gap/);
  assert.throws(() => verifyReviewContainmentPolicy(request, { fallbackAllowed: true }, '--prepare'), /requires declared containment/);
  assert.doesNotThrow(() => verifyReviewContainmentPolicy(request, { fallbackAllowed: true }, '--verify'));
  assert.doesNotThrow(() => verifyReviewContainmentPolicy({ ...request, containmentClassification: 'charter-v1' }, { fallbackAllowed: true }, '--prepare'));
  assert.throws(() => verifyReviewContainmentPolicy({ ...request, containmentClassification: 'charter-v1' }, {}, '--prepare'), /not adopted/);
});

test("Direct-CLI preparation and offline replay seal large postimages within file and diff bounds", async (t) => {
  const f = await directFixture(t, "ok");
  const paths = ["docs/openspec-workflow.md", "tests/review-direct-receipts.test.mjs"];
  const limit = 128 * 1024;
  const bodies = [limit, 65_661].map((size) => ("old\n".repeat(Math.floor(size / 4)) + "x".repeat(size % 4)));
  const inCheckout = (name) => path.join(f.workspace, name);
  f.git("checkout", "--detach", f.request.snapshot.plan);
  for (const [index, name] of paths.entries()) {
    await mkdir(path.dirname(inCheckout(name)), { recursive: true });
    await writeFile(inCheckout(name), bodies[index]);
  }
  f.git("add", "--", ...paths);
  f.git("commit", "--amend", "--no-edit");
  const plan = f.git("rev-parse", "HEAD").trim();
  const postimages = bodies.map((body) => "new" + body.slice(3));
  for (const [index, name] of paths.entries()) await writeFile(inCheckout(name), postimages[index]);

  const initialExpectation = { ...f.expect };
  async function prepareAtHead(exportPath, diffBytes = 64 * 1024) {
    const target = f.git("rev-parse", "HEAD").trim();
    const { diff } = changedEntries(f.workspace, plan, target, tree(f.workspace, plan), tree(f.workspace, target),
      f.request.worker.identity.change);
    const request = f.request;
    request.limits.diffBytes = diffBytes;
    request.worker.scope = paths;
    Object.assign(request.worker.identity, { plan, candidate: target });
    Object.assign(request.snapshot, { base: plan, plan, target, diffSha256: hash(diff) });
    request.snapshot.gates[0].commit = target;
    const requestBytes = jsonBytes(request);
    f.expect.requestSha256 = hash(requestBytes);
    await writeFile(f.file("request.json"), requestBytes);
    await writeFile(f.file("expect.json"), jsonBytes({ ...initialExpectation, requestSha256: f.expect.requestSha256 }));
    return runFixture(f, "--prepare", ...f.flags.slice(0, -1), exportPath, ...f.hostFlags);
  }

  f.git("commit", "-am", "Change large review inputs");
  const exportPath = f.file("export");
  const prepared = await prepareAtHead(exportPath);
  assert.match(prepared.exportSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prepared));
  const manifestBytes = await readFile(path.join(exportPath, "manifest.json"));
  assert.equal(hash(manifestBytes), prepared.exportSha256);
  const manifest = JSON.parse(manifestBytes);
  for (const [index, name] of paths.entries()) {
    const bytes = await readFile(path.join(exportPath, "files", "target", name));
    assert.deepEqual(bytes, Buffer.from(postimages[index]));
    assert.equal(manifest.files.find(file => file.name === `target/${name}`).sha256, hash(bytes));
  }

  Object.assign(f.expect, prepared);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const admissionPath = f.file("admission.json");
  const admission = JSON.parse(await readFile(admissionPath, "utf8"));
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  await writeFile(admissionPath, jsonBytes(admission));
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.result.identity.candidate, f.git("rev-parse", "HEAD").trim());
  assert.equal(verified.result.verdict, "no_findings");
  assert.equal(verified.coverage, "whole-file");

  const oversizedDiff = await prepareAtHead(f.file("oversized-diff"), 64 * 1024 + 1);
  assert.match(oversizedDiff.error, /Invalid diff packet limit/);

  await writeFile(inCheckout(paths[0]), postimages[0] + "\n");
  f.git("commit", "-am", "Exceed the whole-file limit by one byte");
  const oversizedFile = await prepareAtHead(f.file("oversized-file"));
  assert.match(oversizedFile.error, /Whole-file export limit exceeded/);
});

test("review CLI exits successfully for a verified result and rejects invalid usage", async (t) => {
  const f = await directFixture(t);
  await prepareFixture(f);
  await replayFixture(f, "complete");
  const verified = spawnFixtureSync(process.execPath, [cli, "--verify", ...f.flags, ...f.evidenceFlags], { env: f.env, encoding: "utf8" });
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(JSON.parse(verified.stdout).phase, "complete");
  const invalid = spawnFixtureSync(process.execPath, [cli, "--not-a-command"], { env: f.env, encoding: "utf8" });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Review stopped:/);
});

test("Direct-CLI preparation creates a pinned automatic detached workspace", { skip: process.platform === "win32" }, async (t) => {
  const f = await directFixture(t, "ok", { proofLevel: "receipt-only" });
  f.request.worker.identity.workspace = f.file("automatic-review-workspace");
  const bytes = jsonBytes(f.request);
  f.expect.requestSha256 = hash(bytes);
  await writeFile(f.file("request.json"), bytes);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const prepared = await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags, "--auto-detached-workspace", f.workspace);
  assert.equal(prepared.autoDetachedWorkspace?.workspace, f.request.worker.identity.workspace, JSON.stringify(prepared));
  assert.match(prepared.exportSha256, /^[a-f0-9]{64}$/);
});

test("Antigravity, Pi and standalone JSON formats require a settled single answer and reject tool actions", () => {
  const cwd = path.resolve("fixture-workspace");
  const launch = { session, runtime: { model: "fixture/model" } };
  const project = (format, events) => sanitizeNative({ stdout: Buffer.concat(events.map(jsonBytes)), format, cwd, launch, redactions: [], files: new Map() });
  const agy = [
    { event: "init", conversation_id: session, init: { cwd, model: launch.runtime.model, permission_mode: "strict", tools: ["run_command"] } },
    { event: "step_update", step_update: { conversation_id: session, step_type: "agent_response", state: "DONE", text_delta: "Fixture answer" } },
    { event: "result", result: { conversation_id: session, status: "SUCCESS", num_turns: 1, response: "Fixture answer" } },
  ];
  assert.match(project("agy-json", agy).toString(), /"permission_mode":"strict"/);
  assert.throws(() => project("agy-json", [{ ...agy[0], init: { ...agy[0].init, permission_mode: "request-review" } }, ...agy.slice(1)]), /Antigravity/);
  assert.throws(() => project("agy-json", [agy[0], { ...agy[1], step_update: { ...agy[1].step_update, step_type: "tool" } }, agy[2]]), /Antigravity/);
  const pi = [
    { type: "session", id: session, cwd }, { type: "agent_start" },
    { type: "message_end", message: { role: "assistant", model: "model", provider: "fixture", stopReason: "stop", content: [{ type: "text", text: "Fixture answer" }] } },
    { type: "agent_settled", aborted: false },
  ];
  assert.match(project("pi-json", pi).toString(), /Fixture answer/);
  assert.throws(() => project("pi-json", [pi[0], { type: "tool_execution_start" }, ...pi.slice(2)]), /Pi/);
  assert.throws(() => project("pi-json", pi.slice(0, -1)), /Pi/);
  const standalone = [
    { type: "step_start", sessionID: session },
    { type: "text", sessionID: session, part: { messageID: "assistant", text: "Fixture answer" } },
    { type: "step_finish", sessionID: session, part: { messageID: "assistant", reason: "stop" } },
  ];
  assert.match(project("opencode-json", standalone).toString(), /Fixture answer/);
  assert.throws(() => project("opencode-json", [standalone[0], { type: "tool_use", sessionID: session }, ...standalone.slice(1)]), /OpenCode or Kilo/);
  assert.throws(() => project("opencode-json", [standalone[0], standalone[1], { ...standalone[2], part: { messageID: "another", reason: "stop" } }]), /OpenCode or Kilo/);
});

for (const [behavior, phase] of [["ok", "complete"], ["wrong-second-sha", "receipt-invalid"]]) {
  test(`native multi-packet review binds candidate, file inventory and fresh sessions with ${behavior}`, async (t) => {
    const f = await directFixture(t, behavior, { count: 2, concurrency: 2 });
    await seedPreparedExport(f);
    const check = (await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags));
    assert.equal(check.scope?.invocations, 2, JSON.stringify(check));
    const manifest = JSON.parse(await readFile(f.file("export/manifest.json"), "utf8"));
    assert.ok(manifest.packets.every(({ paths }) => paths.includes("context/gate.txt")));
    assert.deepEqual(manifest.packets.flatMap(({ paths }) => paths.filter((name) => name.startsWith("target/"))),
      f.changedFiles.map((name) => "target/" + name));
    const { launch, verified } = await replayFixture(f, phase);
    assert.equal(verified.sessions.length, 2);
    assert.equal(new Set(verified.sessions).size, 2);
    if (behavior === "ok") {
      assert.equal(verified.result.identity.candidate, f.request.snapshot.target);
      assert.equal(verified.result.nativeVerdict, "Verdict: No findings");
    } else {
      assert.equal(launch.rejection.packet, 2);
      assert.equal(launch.rejection.target, f.request.snapshot.target);
      assert.equal(launch.rejection.session, verified.sessions[1]);
      assert.deepEqual(verified.rejection, launch.rejection);
      assert.deepEqual(verified.result.rejection, launch.rejection);
      assert.equal(verified.result.status, undefined);
    }
  });
}

test("native approach readback binds the charter without approving the plan", async (t) => {
  const f = await directFixture(t, "ok", { mode: "approach" });
  await prepareFixture(f);
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.approach.action, "freeze-ready");
  assert.equal(verified.approach.record.cumulativeCycles, 0);
  assert.equal(verified.approach.planApproved, false);
  await writeFile(f.file("workspace/openspec/config.yaml"), "changed fixture plan\n");
  assert.match((await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags)).error ?? "", /identity mismatch/i);
});

test("compact approach receipt survives sealed export and offline replay", async (t) => {
  const f = await directFixture(t, "ok", { mode: "approach", compactReceipt: true });
  await prepareFixture(f);
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.approach.action, "freeze-ready");
  assert.equal(verified.approach.record.cumulativeCycles, 0);

  await t.test("amendment transport rejects mixed and incomplete identities before export", async t => {
    const { request } = await directFixture(t, "ok", { mode: "approach" });
    const { validateReviewRequest } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs");
    const { snapshot, policy, worker } = request;
    const digest = "d".repeat(64);
    const amendment = { schemaVersion: 1, reference: "operator", parent: policy.parent, target: policy.target,
      change: worker.identity.change, decisionSha256: digest, predecessorSha256: digest,
      beforeSha256: digest, successorSha256: digest };
    Object.assign(snapshot.record, { budget: 3, cumulativeCycles: 3 });
    snapshot.correction = { verified: true, reference: "strict", beforeInputs: {}, amendedInputs: worker.identity.inputs,
      strictExitCode: 0, metadataExitCode: 0, amendment };
    validateReviewRequest(request);
    for (const mutate of [q => delete q.receiptSchemaVersion, q => q.policy.target = "0".repeat(40),
      q => q.snapshot.correction.amendment.unused = true, q => delete q.snapshot.correction.amendment.reference,
      q => q.snapshot.record.budget = 4, q => q.snapshot.record.cumulativeCycles = 4]) {
      const bad = structuredClone(request);
      mutate(bad);
      assert.throws(() => validateReviewRequest(bad));
    }
  });
});

for (const proofLevel of ["whole-file-read", "receipt-only"]) {
  for (const scenario of ["declared", "gap", "open"]) {
    test(`approach replay ${proofLevel} ${scenario}`, async (t) => {
      const f = await directFixture(t, "ok", { mode: "approach", proofLevel });
      const script = f.file("fixture.cjs");
      const source = await readFile(script, "utf8");
      const mutation = scenario === "declared" ? { coverageLimitations: [
        { class: "declared-deferral", task: "1.1" }, { class: "containment-boundary", boundary: "fixture" }] } :
        scenario === "gap" ? { coverageLimitations: [{ class: "packet-gap", detail: "missing evidence" }] } :
        { verdict: "Verdict: Findings", findings: [{ id: "F1", severity: "Low", path: "openspec/changes/review-fixture/proposal.md", line: 1,
          impact: "impact", trigger: "trigger", remedy: "remedy", clause: "scope", scopeDisposition: "in-scope" }] };
      await writeFile(script, source.replace('if (behavior === "preamble")', `{
        const rows = frame.split("\\n");
        const data = JSON.parse(rows[3]);
        Object.assign(data, ${JSON.stringify(mutation)});
        if (data.verdict === "Verdict: Findings") rows[1] = data.verdict;
        rows[3] = JSON.stringify(data);
        frame = rows.join("\\n");
      }
if (behavior === "preamble")`));
      await seedPreparedExport(f);
      const { verified } = await replayFixture(f, "complete");
      if (scenario === "gap") assert.notEqual(verified.approach.action, "freeze-ready", `${proofLevel}/${scenario}`);
      else assert.equal(verified.approach.action, scenario === "declared" ? "freeze-ready" : "blocked", `${proofLevel}/${scenario}`);
      if (scenario === "declared") assert.equal(verified.result.native.coverageLimitations.length, 2);
      if (scenario === "open") assert.ok(verified.approach.record.ledger.some((item) => item.scope === "in-scope" && item.status === "open"));
    });
  }
}

test("synthetic Antigravity dispatch uses the sealed strict settings and admits receipt-only replay", async (t) => {
  const f = await directFixture(t, "limitation", { client: "agy", proofLevel: "receipt-only" });
  const prep = await prepareFixture(f);
  assert.equal(prep.runtime.client, "agy");
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.coverage, "receipt-only");
  assert.equal(verified.result.status, "blocked");
  assert.match(await readFile(path.join(f.output, "native.txt"), "utf8"), /Verdict: No findings/);
});

test("synthetic Kilo packet and offline receipt bind the explicit model provider", async (t) => {
  const f = await directFixture(t, "ok", { client: "kilo", proofLevel: "receipt-only" });
  const hostFile = f.file("host.json");
  const host = JSON.parse(await readFile(hostFile, "utf8"));
  host.reviewer.model = f.expect.model = "openrouter/vendor/fixture-model";
  f.expect.configurationSha256 = hash(jsonBytes(host));
  await writeFile(hostFile, jsonBytes(host));
  const admissionFile = f.file("admission.json");
  const admission = JSON.parse(await readFile(admissionFile, "utf8"));
  await writeFile(admissionFile, jsonBytes({ ...admission, configurationSha256: f.expect.configurationSha256 }));
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  Object.assign(f.env, { OPENROUTER_API_KEY: "fx-selected", OPENAI_API_KEY: "fx-unselected" });
  await writeFile(f.file("fixture.cjs"), `
    const fs = require('node:fs');
    const assert = require('node:assert/strict');
    if (process.argv.includes('--version')) { console.log('kilo 2.1.0'); process.exit(0); }
    if (process.argv.includes('--help')) { console.log('--model --format --file'); process.exit(0); }
    const arg = (name) => process.argv[process.argv.indexOf(name) + 1];
    assert.equal(arg('--model'), 'openrouter/vendor/fixture-model');
    assert.equal(process.env.OPENROUTER_API_KEY, 'fx-selected');
    assert.equal(process.env.OPENAI_API_KEY, undefined);
    const prompt = fs.readFileSync(arg('--file'), 'utf8');
    const frame = prompt.match(/BEGIN_REVIEW_RECEIPT[\\s\\S]*?END_REVIEW_RECEIPT/g).at(-1);
    const emit = (type, part) => console.log(JSON.stringify({ type, sessionID: 'fixture-kilo', part: { messageID: 'msg-kilo', ...part } }));
    emit('text', { text: frame });
    emit('step_finish', { reason: 'stop' });
  `);
  const prep = await prepareFixture(f);
  assert.equal(prep.runtime.provider, "openrouter");
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.coverage, "receipt-only");
  assert.equal(verified.result.runtime.provider, "openrouter");
});

for (const client of ["grok", "codex", "agy", "pi", "claude"]) {
  for (const mode of ["approach", "candidate"]) {
    test(`explicit receipt-only proof ${client} ${mode}`, { skip: process.platform === "win32" }, async (t) => {
        const f = await directFixture(t, "ok", { mode, client, proofLevel: "receipt-only" });
        if (client === "grok") {
          await writeFile(f.file("bin/grok"), `#!${process.execPath}\nrequire(${JSON.stringify(f.file("fixture.cjs"))});\n`, { mode: 0o700 });
          await writeFile(f.file("fixture.cjs"), String.raw`
          const fs = require('node:fs');
          const path = require('node:path');
          const assert = require('node:assert/strict');
          const args = process.argv.slice(2);
          if (args.includes('--version')) { console.log('grok-build 1.0.92'); process.exit(0); }
          if (args.includes('--help')) {
            console.log('--single --session-id --tools --allow --no-subagents --disable-web-search --prompt-file');
            process.exit(0);
          }
          assert.ok(!args.includes('--single'), '--single conflicts with --prompt-file');
          assert.equal(args.filter((arg) => arg === '--prompt-file').length, 1);
          assert.equal(args.at(-2), '--prompt-file');
          assert.equal(args.at(-1), path.join(path.dirname(process.cwd()), 'prompt.txt'));
          assert.equal(fs.readFileSync(0, 'utf8'), '');
          const stat = fs.lstatSync(args.at(-1));
          assert.ok(stat.isFile());
          assert.equal(stat.mode & 0o777, 0o400);
          const [prompt, payload] = fs.readFileSync(args.at(-1), 'utf8').split('\n\nAssigned files encoded as JSON data:\n');
          assert.match(prompt, /Review exactly the assigned file bodies supplied as JSON data\. Do not call tools\./);
          const files = JSON.parse(payload);
          assert.ok(new Set(files.map(({ text }) => text)).size > 1);
          const assigned = prompt.split('\n').filter((line) => /^(?:target|base|plan|diff|context)\//.test(line) || line === 'review-context.json');
          assert.deepEqual(files, assigned.map((name) => ({ name, text: fs.readFileSync(name, 'utf8') })));
          const frame = prompt.match(/BEGIN_REVIEW_RECEIPT[\s\S]*?END_REVIEW_RECEIPT/g).at(-1);
          fs.writeSync(1, frame);
        `);
        }
        const prep = client === "grok" ? await prepareFixture(f) : await seedPreparedExport(f);
        assert.equal(prep.proofLevel, "receipt-only");
        const { verified } = await replayFixture(f, "complete");
        assert.equal(verified.proofComplete, true);
        assert.equal(verified.coverage, "receipt-only");
        assert.equal(verified.proofLevel, "receipt-only");
        if (mode === "approach") assert.equal(verified.approach.action, "freeze-ready");
        else assert.equal(verified.result.verdict, "no_findings");
        const launch = await readFile(path.join(f.output, "launch.json"), "utf8");
        assert.ok(!launch.includes("postLeaderGraceMs"));
        assert.ok(!launch.includes(f.env.HOME) && !launch.includes("fixture-host-login"));
        if (client === "agy" && mode === "candidate") {
          const retained = JSON.parse(launch).launches[0];
          const prepared = await buildExport(f.request);
          const context = receiptContext(f.request, prepared);
          const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"))));
          const prompt = directPacketPrompt(f.request, context, prepared, 0, retained.session,
            config.reviewer, config.maxBudgetUsd, config.proofLevel);
          const original = invocation({ config, session: retained.session, prompt, packetVersion: 1,
            files: packetBytes(prepared, 0), cwd: "packet", environmentRootsSha256: prep.runtime.environmentRootsSha256 });
          assert.ok(!original.args.includes("--continue=false") && !original.args.includes("--conversation="));
          assert.notEqual(original.fingerprint, retained.invocationSha256);
          const stdout = await readFile(path.join(f.output, "raw", "1.jsonl"));
          const replay = (version, fingerprint) => verifyDirectPacket({ request: f.request, context, prepared, index: 0,
            launch: { ...retained, schemaVersion: version, invocationSha256: fingerprint }, stdout, runtime: prep.runtime,
            proofLevel: config.proofLevel, maxBudgetUsd: config.maxBudgetUsd, reference: "direct-cli:" + f.request.session });
          assert.equal(replay(1, original.fingerprint).receipt.verdict, "Verdict: No findings");
          assert.throws(() => replay(2, original.fingerprint), /invocation differs/);
          assert.throws(() => replay(1, retained.invocationSha256), /invocation differs/);
        }
        const legacyRuntime = client === "grok" ? { ...prep.runtime, capabilitySha256: hash(jsonBytes(grokHelp)) } : prep.runtime;
        if (client === "grok") {
          const capabilitySha256 = hash(jsonBytes({ ...grokHelp, flags: [...grokHelp.flags, "--prompt-file"] }));
          assert.equal(prep.runtime.capabilitySha256, capabilitySha256);
          assert.equal(JSON.parse(launch).launches[0].runtime.capabilitySha256, capabilitySha256);
          await writeFile(f.file("expect.json"), jsonBytes({ ...f.expect, runtime: legacyRuntime }));
          assert.match((await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags)).error, /Native CLI capability binding differs/);
        }
        for (const proofLevel of [undefined, "whole-file-read"]) {
          await writeFile(f.file("expect.json"), jsonBytes({ ...f.expect, runtime: legacyRuntime, proofLevel }));
          assert.match((await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags)).error, /proof level differs/);
        }
    });
  }
}

test("Grok receipt-only rejects native help without --prompt-file before inference",
  { skip: process.platform === "win32" }, async (t) => {
    const f = await directFixture(t, "ok", { client: "grok", proofLevel: "receipt-only" });
    await writeFile(f.file("bin/grok"), `#!${process.execPath}\nrequire(${JSON.stringify(f.file("fixture.cjs"))});\n`, { mode: 0o700 });
    const script = f.file("fixture.cjs");
    const started = f.file("inference-started");
    const legacyMock = (await readFile(script, "utf8")).replace(" --prompt-file", "");
    await writeFile(script, "if (!process.argv.includes('--version') && !process.argv.includes('--help')) {\n" +
      "  require('node:fs').writeFileSync(" + JSON.stringify(started) + ", 'started');\n}\n" + legacyMock);
    assert.match((await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags)).error ?? "",
      /grok native help lacks required options: --prompt-file/);
    await assert.rejects(readFile(started), { code: "ENOENT" });
    await assert.rejects(readFile(f.file("export/manifest.json")), { code: "ENOENT" });
  });

const adversePreambles = new Map([
  ["duplicate-marker", " \tBEGIN_REVIEW_RECEIPT\n"],
  ["outside-verdict", " \tVerdict: Findings\n"],
]);
for (const behavior of ["ok", "missing-byte", "preamble", "epilogue", ...adversePreambles.keys()]) {
  test(`strict proof ${behavior}`, { skip: process.platform === "win32" }, async (t) => {
    const proofLevel = "whole-file-read";
      const f = await directFixture(t, behavior, { proofLevel });
      if (adversePreambles.has(behavior)) {
        const script = f.file("fixture.cjs");
        const source = await readFile(script, "utf8");
        const fixtureLine = String.raw`if (behavior === "preamble") frame = "Extra prose\n" + frame;`;
        assert.ok(source.includes(fixtureLine));
        await writeFile(script, source.replace(fixtureLine,
          () => `frame = ${JSON.stringify(adversePreambles.get(behavior))} + frame;`));
      }
      await seedPreparedExport(f);
      const complete = behavior === "ok" || behavior === "preamble";
      const phase = complete ? "complete" : behavior === "missing-byte" ? "invalid-native-output" : "receipt-invalid";
      const { verified } = await replayFixture(f, phase);
      assert.equal(verified.proofLevel, proofLevel);
      assert.equal(verified.proofComplete, complete, behavior);
      assert.equal(verified.coverage, complete ? "whole-file" : null, behavior);
  });
}
for (const client of ["agy", "grok"]) {
  test(`strict proof rejects weaker ${client} adapter`, { skip: process.platform === "win32" }, async (t) => {
      const proofLevel = "whole-file-read";
      const strict = await directFixture(t, "ok", { client, proofLevel });
      assert.match((await runFixture(strict, "--prepare", ...strict.flags, ...strict.hostFlags)).error, /structured whole-file/);
      const unmarked = await directFixture(t, "ok", { client });
      assert.match((await runFixture(unmarked, "--prepare", ...unmarked.flags, ...unmarked.hostFlags)).error, /structured whole-file/);
  });
}
test("agy native-home keeps its login separate from disposable settings and API keys", { skip: process.platform === "win32" }, async t => {
  const f = await directFixture(t, "ok", { client: "agy", proofLevel: "receipt-only", authMode: "native-home" });
  const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
  assert.throws(() => directReviewHost({ ...host, proofLevel: "whole-file-read" }), /authentication binding/);
  const prep = await prepareFixture(f);
  assert.equal(prep.runtime.client, "agy");
  await qualifyFixture(f, prep);
  const launch = await runFixture(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags);
  assert.equal(launch.phase, "complete", `${JSON.stringify(launch)} ${await readFile(path.join(f.output, "stderr.log"), "utf8")}`);
  f.expect.statusSha256 = launch.statusSha256;
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const verified = await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags);
  assert.equal(verified.proofComplete, true);
});
test("agy receipt-only supports offline probe eligibility", { skip: process.platform === "win32" }, async t => {
  const f = await directFixture(t, "ok", { client: "agy", proofLevel: "receipt-only", authMode: "native-home" });
  const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
  await writeFile(f.file("host.json"), jsonBytes({ ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
  const result = await runFixture(f, "--probe-check", ...f.hostFlags);
  assert.equal(result.runtime.client, "agy", JSON.stringify(result));
  assert.equal(result.runtime.authenticationMode, "native-home");
  assert.equal(result.costControl, "external-bound-required");
});
test("agy native-home rejects a missing native conversation identity", { skip: process.platform === "win32" }, async t => {
  const f = await directFixture(t, "invalid-conversation", { client: "agy", proofLevel: "receipt-only", authMode: "native-home" });
  const prep = await prepareFixture(f);
  await qualifyFixture(f, prep);
  const { verified } = await replayFixture(f, "invalid-native-output");
  assert.equal(verified.proofComplete, false);
});

test("Claude Direct-CLI stream audit accepts builtin-only plugins and rejects non-builtin plugins", () => {
  const cwd = path.resolve("fixture-workspace");
  const rel = "sample.txt";
  const body = Buffer.from("hello\n");
  const files = new Map([[rel, body]]);
  const launch = {
    session,
    process: { code: 0, signal: null, outcome: "exit", quiescent: true },
    runtime: { client: "claude", model: "claude-sonnet-4-6", version: "2.1.332", maxTurns: 128 },
  };
  const runWithPlugins = (plugins) => {
    const events = [
      { type: "system", subtype: "init", session_id: session, cwd, tools: ["Read"], mcp_servers: [],
        skills: [], slash_commands: [], plugins, permissionMode: "dontAsk",
        claude_code_version: "2.1.332", model: "claude-sonnet-4-6" },
      { type: "assistant", session_id: session, message: { id: "m1", model: "claude-sonnet-4-6",
        content: [{ type: "tool_use", id: "t1", name: "Read", input: { file_path: path.join(cwd, rel) }, caller: { type: "direct" } }] } },
      { type: "user", session_id: session, message: { content: [{ type: "tool_result", tool_use_id: "t1", content: "1\thello" }] },
        tool_use_result: { type: "text", file: { filePath: path.join(cwd, rel), content: "hello", startLine: 1, numLines: 1, totalLines: 1 } } },
      { type: "assistant", session_id: session, message: { id: "m2", model: "claude-sonnet-4-6", content: [{ type: "text", text: "OK" }] } },
      { type: "result", subtype: "success", session_id: session, is_error: false, permission_denials: [],
        num_turns: 2, total_cost_usd: 0.02, result: "OK" },
    ];
    return sanitizeNative({ stdout: Buffer.concat(events.map(jsonBytes)), format: "claude-read",
      cwd, files, redactions: [], launch, maxBudgetUsd: 2.5 });
  };
  const builtins = [
    { name: "cc-plugin-agents-md", path: "builtin", source: "cc-plugin-agents-md@builtin" },
    { name: "cc-plugin-privacy", path: "builtin", source: "cc-plugin-privacy@builtin" },
  ];
  assert.match(runWithPlugins(builtins).toString(), /cc-plugin-agents-md@builtin/);
  assert.match(runWithPlugins([]).toString(), /"plugins":\[\]/);
  for (const bad of [
    [{ name: "user-plugin", path: "/home/u/.claude/p", source: "user-plugin@local" }],
    [{ name: "cc-plugin-agents-md", path: "builtin", source: "other@builtin" }],
    [{ name: "cc-plugin-agents-md", path: "builtin", source: "cc-plugin-agents-md@builtin", extra: true }],
    ["cc-plugin-agents-md"],
  ]) {
    assert.throws(() => runWithPlugins(bad), /Unexpected native startup inventory/);
  }
  const quota = [
    { type: "system", subtype: "init", cwd, model: launch.runtime.model, session_id: session },
    { type: "rate_limit_event", session_id: session, rate_limit_info: { status: "rejected" } },
    { type: "result", session_id: session, is_error: true, subtype: "error" }
  ];
  const projected = quotaFrames(quota, launch, cwd);
  assert.deepEqual(quotaFrames(projected.failureFrames, launch, "/review"), projected);
  for (const conflict of [{ subtype: "SUCCESS" }, { status: "SUCCESS" }, { is_error: false },
    { subtype: "cancelled" }, { permission_denials: ["Read"] }, { error: "auth" }, { session_id: "other" }]) {
    assert.equal(quotaFrames([...quota.slice(0, 2), { ...quota[2], ...conflict }], launch, cwd), undefined);
  }
  assert.equal(quotaFrames(quota.reverse(), launch, cwd), undefined);
  const withAdvisories = [
    { type: "system", subtype: "init", session_id: session, cwd, tools: ["Read"], mcp_servers: [],
      skills: [], slash_commands: [], plugins: builtins, permissionMode: "dontAsk",
      claude_code_version: "2.1.332", model: "claude-sonnet-4-6" },
    { type: "rate_limit_event", session_id: session, rate_limit_info: { status: "allowed" } },
    { type: "tool_progress", session_id: session, tool_name: "Read" },
    { type: "system", subtype: "api_retry", session_id: session, attempt: 1 },
    { type: "system", subtype: "session_state_changed", session_id: session, state: "running" },
    { type: "system", subtype: "post_turn_summary", session_id: session },
    { type: "system", subtype: "ui_invalidate", session_id: session },
    { type: "system", subtype: "turn_duration", session_id: session, duration_ms: 1200 },
    { type: "system", subtype: "status", session_id: session, status: "compacting" },
    { type: "assistant", session_id: session, message: { id: "m1", model: "claude-sonnet-4-6",
      content: [{ type: "tool_use", id: "t1", name: "Read", input: { file_path: path.join(cwd, rel) }, caller: { type: "direct" } }] } },
    { type: "user", session_id: session, message: { content: [{ type: "tool_result", tool_use_id: "t1", content: "1\thello" }] },
      tool_use_result: { type: "text", file: { filePath: path.join(cwd, rel), content: "hello", startLine: 1, numLines: 1, totalLines: 1 } } },
    { type: "assistant", session_id: session, message: { id: "m2", model: "claude-sonnet-4-6", content: [{ type: "text", text: "OK" }] } },
    { type: "result", subtype: "success", session_id: session, is_error: false, permission_denials: [],
      num_turns: 2, total_cost_usd: 0.02, result: "OK" },
  ];
  const sanitized = sanitizeNative({ stdout: Buffer.concat(withAdvisories.map(jsonBytes)), format: "claude-read",
    cwd, files, redactions: [], launch, maxBudgetUsd: 2.5 }).toString();
  assert.doesNotMatch(sanitized, /rate_limit_event|tool_progress|api_retry|session_state_changed|post_turn_summary|ui_invalidate|turn_duration|"subtype":"status"/);
  assert.throws(() => sanitizeNative({
    stdout: Buffer.concat([withAdvisories[0], { type: "system", subtype: "hook_started", session_id: session }, ...withAdvisories.slice(9)].map(jsonBytes)),
    format: "claude-read", cwd, files, redactions: [], launch, maxBudgetUsd: 2.5,
  }), (err) => /Unexpected Claude stream event/.test(err.message) && classifyNativeOutputError(err) === "unexpected-event");
});

for (const state of ["x", "X"]) {
  const name = state === "x" ? "binds both Git edges, all three changes and impacted postimages with [x]" : "rejects newly checked [X]";
  test(`targeted fix packet ${name}`, async (t) => {
    const f = await directFixture(t, "ok", { proofLevel: "whole-file-read", count: 3 });
    const request = f.request;
    const reviewedParent = request.snapshot.target;
    const tasks = `openspec/changes/${request.worker.identity.change}/tasks.md`;
    await writeFile(path.join(f.workspace, tasks), `## 1. Work\n\n- [${state}] 1.1 Implement\n`);
    f.git("commit", "-qam", "Accept reviewed implementation");
    const acceptanceChild = f.git("rev-parse", "HEAD").trim();
    for (const name of f.changedFiles) await writeFile(path.join(f.workspace, name), "targeted fix for " + name + "\n");
    f.git("commit", "-qam", "Fix the reported issue");
    const head = f.git("rev-parse", "HEAD").trim();
    const range = prFixRange(f.workspace, reviewedParent, head, acceptanceChild);
    const source = Buffer.from("Synthetic source check readback.\n");
    const impacted = ["AGENTS.md"];
    const postimages = committedPostimages(f.workspace, head, [...f.changedFiles, ...impacted]);
    const declaration = { schemaVersion: 2, change: request.worker.identity.change, plan: request.snapshot.plan,
      sourceSha256: hash(source), range, impacted, postimages };
    const setDeclaration = async (value) => {
      const bytes = jsonBytes(value);
      await writeFile(path.join(f.workspace, "fix.json"), bytes);
      request.attachments["fix.json"] = hash(bytes);
    };
    await setDeclaration(declaration);
    await writeFile(path.join(f.workspace, "source.json"), source);
    request.attachments["source.json"] = hash(source);
    request.worker.identity.candidate = head;
    request.snapshot = { ...request.snapshot, base: acceptanceChild, target: head, diffSha256: hash(range.edges[0].patch),
      gates: request.snapshot.gates.map((gate) => ({ ...gate, commit: head })),
      prFix: { declaration: "fix.json", source: "source.json", impacted,
        acceptance: { reviewedParent, acceptanceChild, taskIds: ["1.1"] } } };
    request.limits.diffBytes = 4096;
    if (state === "X") {
      await assert.rejects(buildExport(request), /task states differ/);
      return;
    }
    const { manifest } = await buildExport(request);
    assert.equal(manifest.packets.length, 1);
    assert.ok(manifest.packets[0].paths.includes("base/" + tasks));
    assert.ok(manifest.packets[0].paths.includes("target/AGENTS.md"));
    assert.ok(f.changedFiles.every((file) => manifest.packets[0].paths.includes("target/" + file)));
    await assert.rejects(buildExport({ ...request, limits: { diffBytes: 490 } }), /fit one packet|Diff hunk exceeds/);
    await setDeclaration({ ...declaration, postimages: {} });
    await assert.rejects(buildExport(request), /declaration or postimages differ/);
    await setDeclaration(declaration);
    request.snapshot.prFix.acceptance.taskIds = ["1.2"];
    await assert.rejects(buildExport(request), /task states differ/);
  });
}
