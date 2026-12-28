import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { directFixture } from "./review-direct-fixture.mjs";
import { prepareFixture, replayFixture, seedPreparedExport } from "./review-direct-cli-fixture.mjs";
import { reviewerHelp } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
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
  revisedVerdict, wouldRevise, rationale: "Unbounded copy",
  dispositions: [{ id: "F1", status: revisedVerdict === changes ? "supported" : "refuted", anchor: "[NEW:3]" }],
  evidenceAnchors: ["[NEW:3]"] });
const answers = [true, false].map(change => JSON.stringify(reply(change)));

test("both divergence classes project anonymous proposals without matching on location alone", () => {
  const other = { verdict: changes, findings: [{ ...finding, severity: "medium", trigger: "[NEW:3] prefixSecretConfigX" }] };
  for (const pair of [proposals, [other, proposals[1]]]) {
    assert.ok(diverges(pair));
    const sanitized = anonymousProposals(pair.map(p => ({ ...p, client: "Codex" })), { models: ["SecretConfig"] });
    assert.doesNotMatch(JSON.stringify(sanitized), /Claude|SecretConfig|Codex/i);
  }
  assert.ok(!diverges([other, other]));
  assert.throws(() => anonymousProposals([{ findings: [{ ...finding, impact: "provider=anthropic" }] }]));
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
  await assert.rejects(executeCrossCritique(c), /already exists/);
  assert.deepEqual(c.calls, []);
  assert.ok(!(await readdir(c.pin.root)).some(name => name.startsWith(".cross-critique-")));
  c.file += ".race";
  const second = c.runners[1];
  c.runners[1] = async () => {
    await writeFile(c.file, "concurrent");
    return second();
  };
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

const tokenBudget = { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 1000000, maxRunTokens: 2000000,
  maxChangeTokens: 4000000, maxRounds: 3, maxPackets: 3 };

function qualify(admission, digests) {
  if (!admission.budget) return;
  admission.tokenQualification = { schemaVersion: 1, kind: "bounded-review-tokens", verified: true,
    reference: "limits", enforcementReference: "fixture", configurationSha256: admission.configurationSha256,
    runtimes: digests.map(runtimeSha256 => ({ runtimeSha256, maxInputTokens: 400000, maxOutputTokens: 1000,
      maxRequests: 2, overheadTokens: 100, tokensPerByte: 1 })) };
}

async function configureCritiquePolicy({ git, workspace, request }, lowTouch) {
  const { snapshot, worker } = request;
  git("checkout", "-q", "--detach", request.policy.parent);
  const file = path.join(workspace, "AGENTS.md");
  const policy = await readFile(file, "utf8");
  await writeFile(file, policy.replace("openspec-low-touch: {}", "openspec-low-touch: " + JSON.stringify(lowTouch)));
  git("commit", "-qm", "Configure synthetic critique policy", "--", "AGENTS.md");
  const parent = git("rev-parse", "HEAD").trim();
  git("cherry-pick", snapshot.plan, snapshot.target);
  const plan = git("rev-parse", "HEAD^").trim();
  const target = git("rev-parse", "HEAD").trim();
  request.policy = { parent, target: parent };
  Object.assign(snapshot, { plan, base: plan, target });
  snapshot.gates[0].commit = target;
  Object.assign(worker.identity, { plan, candidate: target });
}

const critiqueCli = fileURLToPath(new URL(
  "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-cross-critique.mjs", import.meta.url));

function runCritique(f, ...args) {
  return f.withDiscovery(() => {
    const child = spawnSync(process.execPath, [critiqueCli, ...args], { env: f.env, encoding: "utf8", timeout: 120000 });
    assert.ifError(child.error);
    if (!child.stdout) {
      assert.equal(child.status, 1, child.stderr);
      return { error: child.stderr };
    }
    const result = JSON.parse(child.stdout);
    assert.equal(child.status, result.outcome === "escalate" ? 1 : 0, child.stderr);
    return result;
  });
}

async function cliPair(t, { proofLevel = "receipt-only", budget, agreement = false, escalate = false, leak = false } = {}) {
  const lowTouch = budget ? { maxReviews: 3, budget } : { maxReviews: 3, maxTotalUsd: 4 };
  const f = await directFixture(t, "local-findings", { proofLevel });
  await configureCritiquePolicy(f, lowTouch);
  const read = async name => JSON.parse(await readFile(f.file(name), "utf8"));
  const write = (name, value) => writeFile(f.file(name), jsonBytes(value), { mode: 0o600 });
  const original = await read("admission.json");
  original.phaseGrant.policyRevision = f.request.policy.parent;
  const host = await read("host.json");
  if (budget) {
    original.schemaVersion = 2;
    original.budget = budget;
    host.schemaVersion = 4;
    delete host.maxBudgetUsd;
  }
  const script = f.file("fixture.cjs");
  const code = await readFile(script, "utf8");
  const response = `if (prompt.startsWith("Independently critique")) {
  const instruction = proofLevel === "receipt-only" ? "File bodies are supplied inline. Make no tool calls."
    : "Batch whole-file Read calls with file_path as the sole argument. Read every listed path exactly once";
  if (!prompt.includes(instruction) || !prompt.includes("F1")) process.exit(38);
  const anchor = ${escalate} && model === "other-review" ? "[OLD:1]" : "[NEW:1]";
  frame = JSON.stringify({ pros: ["Clear"], cons: ["Unsafe"], rationale: "Missing guard",
    revisedVerdict: "REQUEST_CHANGES", wouldRevise: model === "other-review", evidenceAnchors: [anchor],
    dispositions: [{ id: "F1", status: "supported", anchor }] });
} else if (behavior === "local-findings"`;
  await writeFile(script, code.replace('if (behavior === "local-findings"', response)
    .replace("Fixture issue", leak ? "user@example.org" : "Fixture issue")
    .replace('severity: "low"', agreement ? 'severity: "low"' : 'severity: "high"')
    .replace("total_cost_usd: 0", "total_cost_usd: 1"));
  const binding = { ledger: f.file("ledger"), ledgerIdentity: await ledgerIdentity(f.file("ledger"), []),
    attempt: randomUUID(), limits: { maxReviews: 3, maxRounds: 3, ...(budget ? {} : { maxTotalUsd: 4 }), maxCrossCritiqueRounds: 1 } };
  if (budget) original.phaseGrant.ledgerIdentity = binding.ledgerIdentity;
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
    if (role === "second") f.flags[5] = f.file("second-export");
    const prep = budget ? await prepareFixture(f) : await seedPreparedExport({ ...f, file: name => name === "export" ? f.flags[5] : f.file(name) });
    qualify(admission, [sha(prep.runtime)]);
    if (role === "second") {
      const scope = reviewSpendScope(f.request, f.expect, { manifest: { packets: [{}] } }, host, admission,
        budget, budget && binding.ledgerIdentity);
      admission.retryGrant = { ...scope, verified: true, runs: 1, reference: "independent-second", kind: "contained-review-retry" };
    }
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
  const plan = await runCritique(f, "--plan-cross-critique", ...flags);
  if (leak) return plan;
  if (agreement) {
    assert.equal(plan.outcome, "skipped", plan.error);
  } else {
    assert.ok(plan.requestSha256, plan.error);
    const admission = { ...original, configurationSha256: plan.configurationSha256, nativeQualifications: [null, null],
      phaseGrant: { ...original.phaseGrant, requestSha256: plan.requestSha256 } };
    qualify(admission, plan.runtimes);
    await write("admission.json", admission);
    flags.push(...f.admissionFlags);
    const preview = await runCritique(f, "--plan-cross-critique", ...flags);
    assert.equal(preview.scope?.target, plan.target, preview.error);
    if (budget) assert.equal(preview.scope.upperTokens, budget.maxRunTokens);
    else assert.equal(preview.scope.upperUsdMicros, 2000000);
  }
  return { f, flags, binding, write, read };
}

test("divergent planning rejects unresolved identity before critique admission", async t => {
  const plan = await cliPair(t, { leak: true });
  assert.match(plan.error, /Unresolved proposal identity/);
  assert.equal(plan.requestSha256, undefined);
});

for (const options of [{}, { budget: tokenBudget }, { proofLevel: "whole-file-read" }]) {
  test("CLI settles and replays at exact caps " + JSON.stringify(options), async t => {
    const { f, flags, binding } = await cliPair(t, options);
    const result = await runCritique(f, "--cross-critique", ...flags);
    assert.equal(result.outcome, "converged", result.error ?? JSON.stringify(result.decisionCard));
    const directory = path.join(binding.ledger, f.request.worker.identity.change);
    const settlements = (await readdir(directory)).filter(name => name.startsWith("settlement-"));
    assert.equal(settlements.length, 3);
    const charges = await Promise.all(settlements.map(async name => {
      const entry = JSON.parse(await readFile(path.join(directory, name)));
      return options.budget ? entry.chargedTokens : entry.settledUsdMicros;
    }));
    assert.equal(charges.reduce((sum, cost) => sum + cost, 0), options.budget?.maxChangeTokens ?? 4000000);
    const offline = { ...f, env: { ...f.env, PATH: process.platform === "win32" ? f.gitDirs : f.file("empty-path") } };
    assert.deepEqual(await runCritique(offline, "--verify-cross-critique", ...flags), result);
  });
}

test("CLI escalation returns exit 1 and preserves evidence", async t => {
  const { f, flags } = await cliPair(t, { escalate: true });
  const result = await runCritique(f, "--cross-critique", ...flags);
  assert.equal(result.outcome, "escalate");
  assert.deepEqual(await runCritique(f, "--verify-cross-critique", ...flags), result);
});

test("CLI rejects alternate ledger and records roots", async t => {
  const { f, flags, binding, write } = await cliPair(t);
  const alternate = f.file("alternate-ledger");
  await mkdir(alternate, { mode: 0o700 });
  await mkdir(path.join(alternate, f.request.worker.identity.change), { mode: 0o700 });
  await write("binding.json", { ...binding, ledger: alternate });
  assert.match((await runCritique(f, "--cross-critique", ...flags)).error, /Changed cross-critique ledger identity/);
  await write("binding.json", binding);
  assert.match((await runCritique(f, "--unknown", ...flags)).error, /Unknown cross-critique command/);
  const replay = await runCritique(f, "--cross-critique", ...flags, "--records-root", f.file("alternate"));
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

test("projection preserves anchors and technical text while removing whole identifiers", () => {
  const id = "abc12345-1234-4321-8123-123456789abc";
  const trigger = "[OLD:2,NEW:3] [NEW:3] [OLD:2] threshold highlighter renewed preview abc12345";
  const impact = "client: api, model = parse('https://example.org') " + id;
  const [clean] = anonymousProposals([{ findings: [{ ...finding, trigger, impact }] }],
    { basenames: ["host", "new", "old", "review"], efforts: ["low", "medium", "high"], sessions: [id] });
  assert.equal(clean.findings[0].trigger, trigger);
  assert.equal(clean.findings[0].impact, impact.replace(id, "[redacted]"));
  for (const impact of ["Reviewer: @someone", "vendor=openai", "model: gpt-5"]) {
    assert.throws(() => anonymousProposals([{ findings: [{ ...finding, impact }] }]), /identity/);
  }
});

test("projection preserves package pins and rejects email addresses", () => {
  const impact = "lodash@4.17.21 npm@12.2.0 next@15.0.0-canary.1 pkg@v1.2.beta";
  const [clean] = anonymousProposals([{ findings: [{ ...finding, impact }] }]);
  assert.equal(clean.findings[0].impact, impact);
  for (const impact of ["user@example.org", "user@example.org-reported", "user@1.2.example.com", "user@example.xn--p1ai"]) {
    assert.throws(() => anonymousProposals([{ findings: [{ ...finding, impact }] }]), /identity/);
  }
});

test("projection matches short model IDs only at alphanumeric boundaries", () => {
  const path = "src/repo3.ts";
  const trigger = "proto3 o3";
  const [clean] = anonymousProposals([{ findings: [{ ...finding, path, trigger }] }], { models: ["o3"] });
  assert.equal(clean.findings[0].path, path);
  assert.equal(clean.findings[0].trigger, "proto3 [redacted]");
});

test("projection redacts clients and providers beside hyphens and slashes", () => {
  const trigger = "kilo-generated openrouter/foo kilobytes pipeline";
  const [clean] = anonymousProposals([{ findings: [{ ...finding, trigger }] }],
    { clients: ["kilo", "pi"], providers: ["openrouter"] });
  assert.equal(clean.findings[0].trigger, "[redacted]-generated [redacted]/foo kilobytes pipeline");
});

test("projection preserves technical terms, paths, package references and code assignments", () => {
  const trigger = "maxRounds maximum offset handoff noneFound minimalSize kilobytes pipeline loadConfig src/config.mjs";
  const impact = "actions/checkout@v4 is unpinned, @scope/pkg@1.2.3, provider = resolve() is null, configuration: value";
  const remedy = "max off none minimal kilo pi config";
  const [clean] = anonymousProposals([{ findings: [{ ...finding, trigger, impact, remedy }] }], {
    efforts: ["max", "off", "none", "minimal"], clients: ["kilo", "pi"], basenames: [path.basename("config.json", ".json")],
  });
  assert.equal(clean.findings[0].trigger, trigger);
  assert.equal(clean.findings[0].impact, impact);
  assert.equal(clean.findings[0].remedy, Array(7).fill("[redacted]").join(" "));
});

test("indexed synthesis keeps original paths and all ambiguous critique details", () => {
  const path = "docs/claude-reviewer.md";
  const pair = [proposals[0], { verdict: changes, findings: [{ ...finding, path }] }];
  const sealed = { ["target/" + path]: ["[NEW:3]"] };
  assert.notEqual(anonymousProposals(pair)[1].findings[0].path, path);
  const result = synthesize(pair, answers, sealed);
  assert.equal(result.findings[0].path, path);
  for (const [grounding, anchors] of [["ambiguous", { ...sealed, ...index }], ["ungrounded", index]]) {
    const { decisionCard } = synthesize(pair, answers, anchors);
    assert.deepEqual(decisionCard[0].critiqueOfRival, { ...reply(true), grounding });
    assert.equal(decisionCard[1].proposal.findings[0].path, path);
  }
  assert.equal(synthesize(pair, answers.map(a => a.replaceAll("NEW:", "OLD:"))).outcome, "escalate");
});

test("blocking dispositions require exact consensus and deduplicate a shared survivor", () => {
  const other = { ...finding, line: 4, trigger: "[NEW:4] Second defect" };
  const pair = [proposals[1], { verdict: changes, findings: [finding, other] }];
  const anchors = { "target/file.txt": ["[NEW:3]", "[NEW:4]"] };
  const vote = supported => JSON.stringify({ ...reply(false), evidenceAnchors: anchors["target/file.txt"],
    dispositions: anchors["target/file.txt"].map((anchor, i) => ({ id: "F" + (i + 1), anchor,
      status: i === supported ? "supported" : "refuted" })) });
  const result = synthesize(pair, [vote(0), vote(0)], anchors);
  assert.equal(result.outcome, "converged");
  assert.deepEqual(result.findings, [finding]);
  assert.deepEqual(result.withdrawn, [other]);
  assert.equal(synthesize(pair, [vote(0), vote(1)], anchors).outcome, "escalate");
  assert.equal(synthesize(pair, [vote(0), answers[1]], anchors).outcome, "escalate");
});

for (const agreement of [true, false]) {
  test("CLI checks independent provenance before " + (agreement ? "agreement" : "divergence"), async t => {
    const { f, flags, read, write } = await cliPair(t, { agreement });
    if (agreement) {
      const result = await runCritique(f, "--cross-critique", ...flags);
      assert.equal(result.outcome, "skipped", result.error);
      assert.equal(result.calls, 0);
      assert.equal(result.proposals[0].findings[0].severity, "low");
      assert.deepEqual(await runCritique(f, "--verify-cross-critique", ...flags), result);
    }
    const expect = await read("primaryexpect");
    const request = await read("primaryrequest");
    const runtime = { ...expect.runtime, client: "agy", provider: "google", version: "1.6.0" };
    runtime.capabilitySha256 = sha(reviewerHelp(runtime, runtime.version, expect.proofLevel));
    await write("primaryexpect", { ...expect, runtime });
    assert.match((await runCritique(f, "--plan-cross-critique", ...flags)).error, /independent sealed candidate/);
    for (const mutation of [{ secondOpinionRuntime: expect.runtime }, { fallbackRuntime: expect.runtime }, { packetRetry: {} }]) {
      await write("primaryexpect", { ...expect, ...mutation });
      assert.match((await runCritique(f, "--plan-cross-critique", ...flags)).error, /Review stopped/);
    }
    for (const altered of [{ ...request, packetRetry: {} }, { ...request, snapshot: { ...request.snapshot, localFix: {} } }]) {
      await write("primaryrequest", altered);
      await write("primaryexpect", { ...expect, requestSha256: sha(altered) });
      assert.match((await runCritique(f, "--plan-cross-critique", ...flags)).error, /Review stopped/);
    }
  });
}
