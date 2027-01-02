import { testPolicyTimeout, testPolicyCustody } from "./delivery-operations-pipeline-policy.mjs";
import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import { retainRecap } from "./delivery-operations-fixture.mjs";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  boot, digest, exampleId, exists, gitIn, loadWiki, privateFixtureDirectory, read, registerProject,
  removeScratch, repoPair, run, scratch, skills, write,
} from "./delivery-operations-fixture.mjs";
import { loadSupervisor, decisionInput } from "./delivery-operations-supervisor-helpers.mjs";
import {
  testRunnerPipeline, testTrustedAdmission, testSettlementBoundary, testSettlementCrashes,
  testOfflineCustody, testRestartCustody,
} from "./delivery-operations-wave-train.mjs";

fixtureTest("Hindsight pairing locks verified banks and rejects unsafe local setup", async t => {
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject, hindsightSnippet } = await loadWiki("scaffold");
  boot(initVault, vault);
  const beta = path.join(root, "beta");
  await mkdir(beta);
  gitIn(beta, "init", "-q");
  gitIn(beta, "remote", "add", "origin", "https://github.com/team/beta.git");
  for (const [project, repositoryRoot] of [["alpha", repo], ["beta", beta]]) {
    await registerProject(root, vault, () => addProject(vault, {
      project, repositoryRoot, repository: "team/" + project, confirm: true,
    }));
    assert.throws(() => hindsightSnippet(vault, "pairing", project), /ignored/);
    await write(repositoryRoot, ".gitignore", "/.agents/plugins/local-memory/\n");
    const snippet = hindsightSnippet(vault, "pairing", project);
    assert.equal(snippet.mcpServers.hindsight.url, "<hindsight-origin>/mcp/" + project + "/");
    assert.deepEqual(snippet.mcpServers.hindsight.headers, { Authorization: "Bearer ${HINDSIGHT_API_KEY}" });
    for (const host of Object.values(snippet.hosts)) {
      assert.ok(JSON.stringify(host).includes(snippet.mcpServers.hindsight.url));
      assert.doesNotMatch(JSON.stringify(host), /X-Bank-Id/);
    }
    assert.doesNotMatch(JSON.stringify(snippet), /wiki-shared|https?:|repository_root/);
    assert.equal(await exists(path.join(repositoryRoot, ".agents")), false);
  }
  for (const invalid of ["../alpha", "alpha%2f", "wiki-shared", "unknown", undefined]) {
    assert.throws(() => hindsightSnippet(vault, "pairing", invalid));
  }
  const bindings = await read(vault, "_meta/local.md");
  for (const repository of ["other/ALPHA", "other/wiki-shared", "other/.."]) {
    await write(vault, "_meta/local.md", bindings.replace("team/beta", repository));
    assert.throws(() => hindsightSnippet(vault, "pairing", "beta"), /ambiguous memory bank/);
  }
  await write(vault, "_meta/local.md", bindings);
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/different.git");
  assert.throws(() => hindsightSnippet(vault, "pairing", "alpha"));
  await mkdir(path.join(beta, ".agents/plugins/local-memory"), { recursive: true });
  await write(beta, ".agents/plugins/local-memory/other", "tracked");
  gitIn(beta, "add", "-f", ".agents");
  assert.throws(() => hindsightSnippet(vault, "pairing", "beta"));
});

fixtureTest("Hindsight hygiene catches indexed secrets and plugin paths without disclosing values", async t => {
  const { vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { checkVault } = await loadWiki("wiki-check");
  boot(initVault, vault);
  const plugin = ".agents/plugins/local-memory/.mcp.json";
  await mkdir(path.dirname(path.join(vault, plugin)), { recursive: true });
  await write(vault, plugin, "{}");
  await write(vault, "_meta/local.md", "\nHINDSIGHT_API_KEY=private-value\n", "a");
  await write(vault, "runbook.md", [
    "Set `HINDSIGHT_API_KEY` locally. Example http://localhost:8888/mcp/<repo-slug>/",
    "Authorization: Bearer token",
    "X-Hindsight-API-Key: sample",
    "HINDSIGHT_API_KEY=<placeholder>",
    'HINDSIGHT_API_KEY = "${VAR}"',
    '{"HINDSIGHT_API_KEY":"<local-secret>"}',
  ].join("\n"));
  gitIn(vault, "add", "--all");
  const leaks = () => checkVault(vault).filter(item => item.rule === "hindsight");
  assert.deepEqual(leaks(), []);
  await write(vault, ".env", "HINDSIGHT_API_KEY=private-value");
  await write(vault, "config.json", '{"Authorization":"Bearer private-value"}');
  await write(vault, "notes.md", "[[https://private-value.internal/mcp/alpha/]]");
  await write(vault, "agent.toml", 'HINDSIGHT_API_URL = "https://private-value.internal"');
  await write(vault, "headers", "X-API-Key: private-value");
  await write(vault, "key.ini", 'HINDSIGHT_API_KEY = "private-value"');
  await write(vault, "basic.conf", "Authorization: Basic private-value");
  await write(vault, "server.jsonc", '{"url":"https://private-value.internal/mcp/"}');
  const expected = [plugin, ".env", "config.json", "notes.md", "agent.toml", "headers", "key.ini", "basic.conf", "server.jsonc"];
  gitIn(vault, "add", "-f", ...expected);
  await write(vault, ".env", "clean working copy");
  const findings = leaks();
  assert.deepEqual(findings.map(item => item.file).sort(), expected.sort());
  assert.ok(findings.every(item => item.severity === "fail"));
  assert.doesNotMatch(JSON.stringify(checkVault(vault)), /private-value/);
});

fixtureTest("Hindsight checks actual indexed and working MCP routes with narrow loopback exceptions", async t => {
  const { vault } = await repoPair(t);
  const { checkVault } = await loadWiki("wiki-check");
  const examples = [
    "<hindsight-origin>/mcp/alpha/",
    "http://localhost:8888/mcp/<repo-slug>/",
    "https://127.0.0.1/mcp/<bank>",
  ].join("\n");
  const routes = [
    "https://hindsight.corp.example/mcp/<repo-slug>/",
    "https://corp.example/hindsight/mcp/alpha/",
    "https://corp.example/mcp/alpha/sse",
    "http://localhost:8888/mcp/my-app/",
    "https://localhost.example/mcp/<bank>/",
    "https://127.0.0.1:8888/mcp/",
    "https://localhost/mcp/<bank>/sse",
    "https://corp.example/mcp",
    "https://corp.example/proxy/http://localhost/mcp/<bank>/",
  ];
  await write(vault, "examples.txt", examples);
  const names = routes.map((_, i) => "route-" + i + ".txt");
  for (const [i, route] of routes.entries()) await write(vault, names[i], examples + "\n" + route);
  const verify = () => {
    const findings = checkVault(vault);
    assert.deepEqual(findings.filter(item => item.file === "examples.txt"), []);
    assert.deepEqual(findings.filter(item => item.rule === "hindsight").map(item => item.file).sort(), names);
    assert.doesNotMatch(JSON.stringify(findings), /corp\.example|localhost:8888/);
  };
  verify();
  gitIn(vault, "add", "--all");
  for (const name of names) await write(vault, name, examples);
  verify();
});

fixtureTest("Decision Cards retain exact private state and reject unauthenticated, stale and replayed replies", async t => {
  const { createDecisionCard, inspectDecisionCard, verifyDecisionReply, cancelDecisionCard } =
    await loadSupervisor("decision-gate-bridge");
  const { readPrivateJson, withPrivateRecordUpdate } = await loadSupervisor("record-io");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const start = Date.parse("2026-12-10T01:05:00Z");
  let now = start;
  const context = { recordsRoot, project: "alpha", clock: () => now };
  const bindings = { channelBinding: "a".repeat(64), responderBinding: "b".repeat(64) };
  assert.throws(() => createDecisionCard({ ...context, project: "owner/repo" }, decisionInput()), /invalid-project/);
  assert.deepEqual(await readdir(recordsRoot), []);
  const expires = start + 2 * 3_600_000;
  const card = createDecisionCard(context, {
    ...decisionInput(), channel: { kind: "terminal", ...bindings },
    expiresAt: new Date(expires).toISOString(),
  });
  const file = path.join(recordsRoot, card.stateFile);
  assert.equal(card.schemaVersion, 1);
  assert.deepEqual(readPrivateJson(file, 8192).cards[0], card);
  assert.deepEqual(inspectDecisionCard(context), card);
  assert.throws(() => createDecisionCard(context, decisionInput("B")), /pending-decision-card/);
  const reply = { cardId: card.cardId, code: "A1", ...bindings };
  for (const [invalid, reason] of [
    [{ cardId: undefined }, /invalid-card-id/],
    [{ cardId: "card-00000000-0000-4000-8000-000000000001" }, /unknown-card/],
    ...["yes", "A1 or A2", "A1\n", "A3", "B1"].map(code => [{ code }, /invalid-option-code/]),
    [{ channelBinding: "c".repeat(64) }, /channel-mismatch/],
    [{ responderBinding: undefined }, /responder-mismatch/],
  ]) {
    assert.throws(() => verifyDecisionReply(context, { ...reply, ...invalid }), reason);
    assert.deepEqual(inspectDecisionCard(context), card);
  }
  now = expires + 1;
  assert.throws(() => verifyDecisionReply(context, reply), /card-expired/);
  now = expires;
  withPrivateRecordUpdate(file, () => {
    assert.throws(() => verifyDecisionReply(context, reply), /decision-update-failed/);
  });
  const resolved = verifyDecisionReply(context, { ...reply, code: "A2" });
  assert.equal(resolved.selectedOption, "A2");
  assert.equal(resolved.selectedLabel, "Keep candidate local");
  assert.equal(resolved.recommended, false);
  assert.equal(resolved.status, "resolved");
  assert.equal(resolved.resolvedAt, new Date(expires).toISOString());
  assert.throws(() => verifyDecisionReply(context, reply), /already-resolved/);
  for (const invalidExpiry of [expires, expires + 8 * 86_400_000]) {
    assert.throws(() => createDecisionCard(context, { ...decisionInput("B"),
      expiresAt: new Date(invalidExpiry).toISOString() }), /invalid-expires-at/);
  }
  assert.throws(() => createDecisionCard(context, decisionInput("A")), /invalid-options/);
  const laterInput = decisionInput("B");
  laterInput.options[1].code = "B1";
  assert.throws(() => createDecisionCard(context, laterInput), /invalid-options/);
  laterInput.options[1].code = "B4";
  const next = createDecisionCard(context, laterInput);
  assert.equal(cancelDecisionCard(context, next.cardId).status, "cancelled");
  assert.throws(() => verifyDecisionReply(context, { cardId: next.cardId, code: "B1" }), /card-cancelled/);
  const saved = await readFile(file, "utf8");
  for (const field of ["createdAt", "resolvedAt"]) {
    const invalid = JSON.parse(saved);
    invalid.cards[0][field] = new Date(expires + 60_001).toISOString();
    await writeFile(file, JSON.stringify(invalid));
    assert.throws(() => inspectDecisionCard(context), /invalid-.*-at/);
  }
  await writeFile(file, saved.replace('"schemaVersion":1', '"schemaVersion":2,"schemaVersion":1'));
  assert.throws(() => verifyDecisionReply(context, reply), /untrusted-decision-state/);
});

fixtureTest("Decision transport adapters send display data only and cannot resolve cards", async t => {
  const { createDecisionCard, dispatchDecisionCard, discoverExternalPush, inspectDecisionCard, cancelDecisionCard } =
    await loadSupervisor("decision-gate-bridge");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const context = { recordsRoot, project: "alpha" };
  const bindings = { channelBinding: "c".repeat(64), responderBinding: "d".repeat(64) };
  const endpoint = "https://notify.example.test/private-endpoint";
  const assertDisplay = (display) => {
    const output = JSON.stringify(display);
    for (const secret of [recordsRoot, endpoint, ...Object.values(bindings)]) assert.ok(!output.includes(secret));
    assert.ok(!Object.hasOwn(display, "stateFile"));
    assert.equal(display.status, "pending");
  };
  for (const [index, transport] of ["terminal", "orca", "webhook", "hermes"].entries()) {
    const letter = String.fromCharCode(65 + index);
    if (transport !== "terminal") {
      const channel = { kind: transport === "hermes" ? "telegram" : transport };
      assert.throws(() => createDecisionCard(context, { ...decisionInput(letter), transport, channel }),
        /missing-remote-bindings/);
    }
    const external = ["webhook", "hermes"].includes(transport);
    const target = "telegram:-123";
    const channel = { kind: transport === "hermes" ? "telegram" : transport, ...bindings };
    const ctx = { ...context, env: {} };
    if (external) {
      channel.channelBinding = digest(transport === "hermes" ? target : endpoint);
      const host = JSON.stringify({ project: "alpha", externalPush: { transport, channel } });
      ctx.hostSha256 = digest(host);
      await writeFile(path.join(recordsRoot, "host.json"), host, { mode: 0o600 });
      await writeFile(path.join(recordsRoot, "grant.json"), JSON.stringify({ schema_version: 1,
        grant_id: "train", project: "alpha", issued_at_ms: 1000, expires_at_ms: 60000,
        max_waves: 1, max_wall_hours: 1, pause_file: "wave-train.pause", auto_promote_loop_improvements: false,
        host_sha256: ctx.hostSha256, pipeline_sha256: "a".repeat(64) }), { mode: 0o600 });
      Object.assign(ctx, await discoverExternalPush(ctx));
    }
    const card = createDecisionCard(ctx, { ...decisionInput(letter), gateType: "scope-drift", transport, channel });
    const dispatch = options => dispatchDecisionCard(ctx, card.cardId, options);
    if (transport === "terminal") {
      const output = await dispatch();
      assert.equal(output.transport, "terminal");
      assert.match(output.rendered, /Card ID: card-[a-f0-9-]+[\s\S]*Danger:[\s\S]*A1/);
    } else {
      const unavailable = external ? "skipped-unconfigured-env" : "transport-unavailable";
      assert.deepEqual(await dispatch(), { ok: false, transport, error: unavailable });
      const output = await dispatch({ fallback: "terminal", orca: () => { throw new Error(endpoint); } });
      assert.equal(output.ok, false);
      assert.equal(output.fallback, "terminal");
      assert.ok(!JSON.stringify(output).includes(endpoint));
    }
    if (transport === "webhook") {
      for (const webhook of ["file:///tmp/notification", "http://notify.example.test", "https://mock@notify.example.test",
        "http://127.1/notify", "http://0x7f000001/notify"]) {
        let calls = 0;
        const output = await dispatch({ webhook, fetchImpl: () => { calls++; } });
        assert.deepEqual(output, { ok: false, transport, error: "invalid-webhook-url" });
        assert.equal(calls, 0);
      }
      assert.deepEqual(await dispatch({ webhook: endpoint, fetchImpl: async (url, request) => {
        assert.equal(url.href, endpoint);
        assert.equal(request.redirect, "error");
        assert.equal(request.method, "POST");
        assertDisplay(JSON.parse(request.body));
        return new Response(null, { status: 204 });
      } }), { ok: true, transport });
    }
    if (transport === "orca" || transport === "hermes") {
      assert.deepEqual(await dispatch({ env: { DECISION_GATE_HERMES_TARGET: target }, [transport]: async display => {
        assertDisplay(display);
        assert.equal(display.cardId, card.cardId);
        return external ? { success: true } : true;
      } }), { ok: true, transport });
    }
    if (external) {
      assert.equal(card.pushEnrolled, true);
      assert.equal((await dispatch()).error, "already-dispatched");
      assert.equal(inspectDecisionCard(context, card.cardId).pushState.status, "sent");
    }
    assert.equal(inspectDecisionCard(context, card.cardId).status, "pending");
    cancelDecisionCard(context, card.cardId, channel);
  }
});

fixtureTest("private Driver briefs preserve literal bytes, quote paths and bind retries", async t => {
  const { prepareDriverPrompt, formatVerificationManifest } = await loadSupervisor("driver-prompt");
  const root = fs.realpathSync.native(await mkdtemp(path.join(tmpdir(), "brief-$'")));
  privateFixtureDirectory(root);
  t.after(() => removeScratch(root));
  const directory = path.join(root, "changes", exampleId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const options = { recordsRoot: root, change: exampleId, request: "request-1",
    quoting: "powershell", verifyWindows: candidate => candidate === directory };
  await t.test("guarded Driver prompts preserve approval boundaries and retry bytes", async () => {
    const storeGuard = { project: "alpha", mode: "shadow-store", blocked: false, message: "untrusted text" };
    const guarded = { ...options, project: "alpha", brief: { storeGuard }, request: "guarded" };
    const { verifyPlanningTransport, guardDriverPrompt } = await loadSupervisor("driver-prompt");
    assert.throws(() => prepareDriverPrompt("Inspect changes", guarded), /Missing OpenSpec store invariant/);
    assert.throws(() => prepareDriverPrompt("Inspect changes", { ...options, project: "alpha" }), /Missing project/);
    assert.throws(() => prepareDriverPrompt("Inspect changes", { ...guarded, openspec_mode: "none" }), /conflicting/);
    assert.throws(() => prepareDriverPrompt("Inspect changes", { ...options, openspec_mode: "unknown" }), /Unknown/);
    const ordinary = { ...options, project: "alpha", storeGuard: { project: "alpha", mode: "none", blocked: false } };
    assert.equal(prepareDriverPrompt("Inspect changes", ordinary), "Inspect changes");
    const literal = guardDriverPrompt("Inspect changes", guarded);
    verifyPlanningTransport(Buffer.from(literal), guarded);
    assert.match(literal, /AGENTS.md and operator phase grants.*never create an openspec\//);
    assert.doesNotMatch(literal, /untrusted text/);
    assert.equal(prepareDriverPrompt(literal, guarded), literal);
    assert.equal(guardDriverPrompt("Inspect changes", { ...options, brief: { openspec_mode: "external-store" } }), literal);
    assert.throws(() => prepareDriverPrompt("Inspect changes", { ...guarded, project: "other" }), /blocked/);
    assert.throws(() => prepareDriverPrompt("Inspect changes", { ...guarded, storeGuard: { ...storeGuard, blocked: true } }), /blocked/);
    const long = "x".repeat(450);
    assert.match(prepareDriverPrompt(guardDriverPrompt(long, guarded), guarded), /^Read and follow/);
    const file = path.join(directory, "brief-" + digest("guarded") + ".txt");
    assert.match(await readFile(file, "utf8"), /Keep all OpenSpec specs in the wiki or external store/);
    await rm(file);
  });
  const payload = "Price is $5. 'Retain it.'\r\nNext line.";
  const pointer = prepareDriverPrompt(payload, options);
  assert.match(pointer, /brief-\$''/);
  assert.ok(pointer.length <= 500);
  assert.equal(prepareDriverPrompt(payload, options), pointer);
  const [filename] = await readdir(directory);
  assert.equal(await readFile(path.join(directory, filename), "utf8"), payload);
  assert.throws(() => prepareDriverPrompt(payload + "\nextra", options), /bytes differ/);
  const long = "x".repeat(501);
  assert.match(prepareDriverPrompt(long, { ...options, request: "request-2" }), /^Read and follow/);
  const nested = path.join(root, ...Array.from({ length: 5 }, () => "a".repeat(100)));
  assert.throws(() => prepareDriverPrompt(long, { ...options, recordsRoot: nested,
    verifyWindows: () => { throw new Error("Overflow reached directory verification"); } }), /rendered pointer exceeds/);
  assert.equal(prepareDriverPrompt("literal $5", options), "literal $5");
  const checks = formatVerificationManifest([
    { id: "smoke", kind: "unit", listener: true, argv: ["npm", "run", "smoke"] }
  ], { driver: [], host: ["smoke"] });
  const transport = { ...options, request: "request-3" };
  const trigger = prepareDriverPrompt(checks, transport);
  assert.ok(trigger.length <= 500);
  assert.doesNotMatch(trigger, /smoke/);
  assert.equal(prepareDriverPrompt(checks, transport), trigger);
  assert.throws(() => prepareDriverPrompt("é".repeat(32768) + checks, transport), /exceeds/);
});

fixtureTest("descriptor publication preserves destination and rejects hard-linked records", async t => {
  const { publishBytes, readBytes, unlinkPublishedStage } = await loadSupervisor("record-io");
  const directory = fs.realpathSync.native(await mkdtemp(path.join(tmpdir(), "record-")));
  privateFixtureDirectory(directory);
  t.after(() => removeScratch(directory));
  const file = path.join(directory, "record");
  const alias = path.join(directory, "alias");
  publishBytes(file, Buffer.from("original"));
  fs.linkSync(file, alias);
  assert.throws(() => readBytes(file, 64), /remove only its verified same-directory staging link/);
  assert.throws(() => publishBytes(file, Buffer.from("replacement"), { replace: true }), /confined regular file/);
  let attempts = 0;
  unlinkPublishedStage(alias, file, await lstat(file, { bigint: true }), { platform: "win32", wait: () => {},
    remove: stage => {
      if (++attempts === 1) throw Object.assign(new Error("locked"), { code: "EPERM" });
      fs.unlinkSync(stage);
    } });
  assert.equal(attempts, 2);
  assert.throws(() => publishBytes(file, Buffer.from("replacement"), { replace: true,
    beforePublish: () => fs.writeFileSync(file, "other writer") }), /Destination changed/);
  assert.equal((readBytes(file, 64)).toString(), "other writer");
});

fixtureTest("Wave-Train recovers its interrupted claim and settlement staging links", async t => {
  const { claimWave, settleWave, grantDigest } = await loadSupervisor("wave-train");
  const directory = privateFixtureDirectory(await scratch(t));
  const grant = { schema_version: 1, grant_id: "train-one", project: "alpha", issued_at_ms: 1000,
    expires_at_ms: 7200000, max_waves: 2, max_wall_hours: 1, pause_file: "pause-train-one",
    auto_promote_loop_improvements: false };
  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const proposal = value => ({ directory, grant, handoverSha256: value, clock: () => 2000, settlementKey,
    readLive: () => ({ grant_sha256: grantDigest(grant), handover_sha256: value,
      phase_authority: true, live_scope_verified: true, adapter: "herdr", adapter_qualified: true,
      revoked: false, goal_drift: false, scope_drift: false, invariant_drift: false,
      ci_failure: false, security_finding: false }) });
  const claim = claimWave(proposal("a".repeat(64)));
  const orphan = path.join(directory, ".00000000-0000-4000-8000-000000000001.pending");
  const claimFile = path.join(directory, "train-one-wave-1.claim.json");
  const settledFile = path.join(directory, "train-one-wave-1.settled.json");
  fs.linkSync(claimFile, orphan);
  const disposition = { directory, grant, wave: 1, settlementKey,
    settlement: { claim_id: claim.claim_id, outcome: "never_launched", evidence_sha256: "c".repeat(64),
      no_pending_launch_verified: true } };
  disposition.settlement = retainRecap(disposition);
  settleWave(disposition);
  assert.equal((await lstat(claimFile)).nlink, 1);
  fs.linkSync(settledFile, orphan);
  settleWave(disposition);
  assert.equal(await exists(orphan), false);
  assert.equal((await lstat(settledFile)).nlink, 1);
  assert.equal(claimWave(proposal("b".repeat(64))).wave, 2);
});

fixtureTest("quiet Driver guidance reserves operator attention for Supervisor decisions", async () => {
  const guide = file => readFile(new URL(`release-train-supervisor/${file}.md`, skills), "utf8");
  for (const file of ["SKILL", "references/orca", "references/driver-safeguards"]) {
    const text = (await guide(file)).replace(/\s+/g, " ");
    for (const rule of ["worker-start", "Never mark Driver workspaces `--unread`",
      "-c tui.notifications=false", "Only the Supervisor", "numbered governance Decision Card",
      "orca worktree set --worktree current --unread", "--read"]) {
      assert.ok(text.includes(rule), `${file} must cover ${rule}`);
    }
  }
  const herdr = await guide("references/herdr");
  for (const rule of ["hc run --bg", "--no-parent --no-notify", "-c tui.notifications=false",
    "herdr tab create --no-focus", "[ui.sound.agents]", "[ui.toast]", "Supervisor unmuted"]) {
    assert.ok(herdr.includes(rule), `Herdr must cover ${rule}`);
  }
});

fixtureTest("Core Driver placement verifies the caller, quiet argv and launched handle", async t => {
  await t.test("Core waves and decisions admit every slot before effects", checkCoreBatch);
  const { launchCoreDriver, windowsCoreExecutable } = await loadSupervisor("herdr-core-launch");
  const caller = { address: "t1", state: "live", labels: {
    "herdr.space": "alpha", "ovis.workspace": "Team One", "herdr.tab": "ignore", "herdr.seen": "1",
  } };
  const status = { version: "0.1.23", core: { id: "a".repeat(32) } };
  const statusArgs = ["server", "status", "--json"];
  const failedMessage = { first_message: { sent: false } };
  function exercise({ source = caller, override, target = "alpha", workspace = false, observed = {},
    agent = "codex", callerId = "t1", receipt = { address: "t2" }, uncertain = false } = {}) {
    const calls = [];
    const args = override === undefined ? [] : ["--space", override];
    let attempt;
    const launch = () => launchCoreDriver([...args, "--", agent], {
      env: { HC_TERMINAL_ID: callerId },
      call(argv) {
        calls.push(argv);
        if (argv[0] === "server") return JSON.stringify(status);
        if (argv[1] === "t1") return JSON.stringify(source);
        if (argv[0] === "run") {
          attempt = argv.find(arg => arg.startsWith("attempt="))?.slice("attempt=".length);
          if (receipt instanceof Error) throw receipt;
          return typeof receipt === "string" ? receipt : JSON.stringify(receipt);
        }
        return JSON.stringify({ address: "t2", state: "live", labels: { "herdr.space": target, attempt }, ...observed });
      },
    });
    if (target === null) {
      assert.throws(launch, /space|caller/);
      assert.ok(calls.every(argv => ["server", "get"].includes(argv[0])));
      return;
    }
    const rejected = uncertain || receipt.first_message?.sent === false;
    if (rejected) {
      assert.throws(launch, error => error.message.includes("launch uncertain, reconcile before retrying") &&
        error.message.includes("attempt=" + attempt));
    } else if (Object.keys(observed).length) assert.throws(launch, /t2/);
    else assert.deepEqual(launch(), { address: "t2", space: target });
    assert.match(attempt, /^[0-9a-f-]{36}$/);
    assert.deepEqual(calls, [
      statusArgs,
      ...(callerId ? [["get", "t1", "--json"]] : []),
      statusArgs,
      ["run", "--bg", "--no-parent", "--no-notify", "--label", "herdr.space=" + target,
        ...(workspace ? ["--label", "ovis.workspace=Team One"] : []),
        "--label", "attempt=" + attempt, "--json", "--", agent,
        ...(agent === "codex" ? ["--no-daemon", "-c", "tui.notifications=false"] : [])],
      ...(rejected ? [] : [["get", "t2", "--json"]]),
    ]);
  }
  for (const agent of ["sh", "./codex", "/tmp/claude", "dir\\agy", "codex.exe", "Codex", "agy\n", "\0codex"]) {
    assert.throws(() => launchCoreDriver(["--", agent], { call: assert.fail }), /interactive/);
  }
  for (const args of [["--", "codex", "exec"], ["--space", "--", "codex"]]) {
    assert.throws(() => launchCoreDriver(args, { call: assert.fail }), /Usage/);
  }
  const explicit = ["--space", "alpha", "--", "claude"];
  assert.throws(() => launchCoreDriver(explicit, { env: { HERDR_ENV: "1" }, call: assert.fail }), /ambiguous/);
  for (const unavailable of [new Error("offline"), {}, { ...status, version: "0.1.22" }, { ...status, error: {} }]) {
    const calls = [];
    assert.throws(() => launchCoreDriver(explicit, { env: {}, call(argv) {
      calls.push(argv);
      if (unavailable instanceof Error) throw unavailable;
      return JSON.stringify(unavailable);
    } }), /attachment/);
    assert.deepEqual(calls, [statusArgs]);
  }
  const attachments = [status, { ...status, core: { id: "b".repeat(32) } }];
  assert.throws(() => launchCoreDriver(explicit, { env: {}, call(argv) {
    assert.deepEqual(argv, statusArgs);
    return JSON.stringify(attachments.shift());
  } }), /attachment changed/);
  const resolve = file => windowsCoreExecutable({ PATH: "C:\\Tools" }, "C:\\work", (command, env, platform) => {
    assert.equal(command, "hc.exe");
    assert.equal(platform, "win32");
    assert.equal(env.PATH, "C:\\Tools");
    return file;
  });
  assert.equal(resolve("C:\\Tools\\hc.exe"), "C:\\Tools\\hc.exe");
  for (const file of ["hc.exe", "C:\\Tools\\hc.cmd", "C:\\work\\hc.exe", "c:\\WORK\\bin\\hc.exe"]) {
    assert.throws(() => resolve(file), /Windows Core/);
  }
  exercise({ workspace: true });
  exercise({ override: "alpha", workspace: true });
  exercise({ override: "beta", target: "beta" });
  exercise({ source: null, override: "beta", target: "beta" });
  exercise({ source: { ...caller, labels: { "herdr.space": "alpha" } } });
  exercise({ callerId: null, target: null });
  exercise({ callerId: null, override: "alpha", agent: "claude" });
  exercise({ agent: "agy", workspace: true });
  for (const override of ["", " ", " padded", "bad\nvalue", "x".repeat(257), "--"]) {
    exercise({ override, target: null });
  }
  for (const source of [null, { ...caller, state: "finished" }, { ...caller, address: "t9" },
    ...[{}, { "herdr.space": 42 }, { "herdr.space": " " }, { "herdr.space": "-bad" },
      { ...caller.labels, "ovis.workspace": "" }].map(labels => ({ ...caller, labels }))]) {
    exercise({ source, target: null });
  }
  for (const receipt of [new Error("timeout"), "{", {}, { address: "t1" }, { address: "t2", error: {} },
    { address: "t2", ...failedMessage }]) exercise({ workspace: true, receipt, uncertain: true });
  for (const observed of [{ labels: {} }, { labels: { "herdr.space": "beta" } },
    { labels: { "herdr.space": "alpha", attempt: "foreign" } }, failedMessage,
    { address: "t9" }, { state: "finished" }]) exercise({ workspace: true, observed });
});

fixtureTest("symlinked Core CLI runs its entrypoint and Windows keeps the proven binding after cleanup failure", async t => {
  const root = await scratch(t);
  const scripts = fileURLToPath(new URL("release-train-supervisor/scripts", skills));
  const link = path.join(root, "linked-scripts");
  await symlink(scripts, link, process.platform === "win32" ? "junction" : "dir");
  for (const flags of [[], ["--json"], ["--dry-run"]]) {
    const cli = childProcess.spawnSync(process.execPath, [path.join(link, "herdr-core-launch.mjs"), ...flags],
      { encoding: "utf8" });
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /Usage: herdr-core-launch/);
    assert.equal(cli.stdout, "");
  }

  const { runCoreLifecycle } = await loadSupervisor("herdr-windows-run");
  const request = { name: "fixture", profile: "regular", direct: true, space: "alpha", attempt: "one",
    coreId: "a".repeat(32), workspace: { path: root, id: "fixture" }, launch: ["agy"], timeoutSeconds: 10 };
  let saved;
  let launched = false;
  const result = await runCoreLifecycle(request, {
    persist(evidence) { saved = structuredClone(evidence); },
    identify: () => request.workspace,
    call([verb, , target]) {
      if (verb === "server") return JSON.stringify({ version: "0.1.23", core: { id: request.coreId } });
      if (verb === "run") {
        launched = true;
        return '{"address":"t2"}';
      }
      assert.equal(verb, "get");
      if (!launched) throw Object.assign(new Error("absent"), { status: 3, stderr: '{"kind":"not_found"}' });
      if (target === "t2") throw new Error("cleanup offline");
      return JSON.stringify({ address: "t2", name: request.name, created_ms: 10, pid: 24, cwd: root,
        labels: { attempt: request.attempt, "herdr.space": "stray" } });
    },
  });
  assert.match(result.failure, /outside the resolved space/);
  assert.equal(result.cleanupFailure, "cleanup offline");
  assert.equal(saved.binding.address, "t2");
  assert.equal(saved.binding.pid, 24);
});

fixtureTest("Core Driver launches silence the host and both Codex routes", async () => {
  const { runCoreLifecycle, invocation } = await loadSupervisor("herdr-windows-run");
  const request = { name: "driver", attempt: "one", coreId: "a".repeat(32), agent: "codex",
    workspace: { path: "C:\\work" }, launch: ["node.exe", "child.mjs"], timeoutSeconds: 10 };
  let launch;
  const result = await runCoreLifecycle(request, {
    persist() {},
    call(argv) {
      if (argv[0] === "server") return JSON.stringify({ version: "0.1.23", core: { id: request.coreId } });
      if (argv[0] === "get") throw Object.assign(new Error("absent"), { status: 3, stderr: '{"kind":"not_found"}' });
      launch = argv;
      throw Object.assign(new Error("fixture launch rejected"), { status: 1 });
    },
  });
  assert.equal(result.failure, "fixture launch rejected");
  assert.deepEqual(launch, ["run", "--json", "--bg", "--name", "driver", "--cwd", "C:\\work",
    "--no-parent", "--no-notify", "--label", "attempt=one", "--", ...request.launch]);

  const custody = { platform: "win32", cwd: request.workspace.path,
    privateRoots: ["C:\\private"], canonicalize: path.win32.normalize };
  for (const profile of ["regular", "test"]) {
    for (const route of ["integrated", "plain"]) {
      const { argv } = invocation({ ...request, profile, route }, "codex.exe", custody);
      assert.deepEqual(argv.slice(0, 4), ["codex.exe", "--no-daemon", "-c", "tui.notifications=false"]);
      assert.ok(argv.includes("check_for_update_on_startup=false"));
      assert.equal(argv.includes("exec"), route === "plain");
      if (profile === "test") assert.ok(argv.includes("read-only"));
    }
  }
  for (const args of [["-c", "tui.notifications=true"], ["--yolo"], ["--approve-for-me"]]) {
    assert.throws(() => invocation({ ...request, profile: "regular", args }, "codex.exe", custody), /Unverified/);
  }
});

fixtureTest("the plain Herdr child pipes the copied prompt file to the agent unchanged", async t => {
  await t.test("Core prompt and completion checks bind the marker and attempt", async () => {
    const core = await loadSupervisor("herdr-windows-run");
    const prompts = await loadSupervisor("driver-prompt");
    assert.strictEqual(core.coreLiteralPromptMode, prompts.coreLiteralPromptMode);
    assert.strictEqual(core.observeAgentCompletion, prompts.observeAgentCompletion);
    const request = { agent: "codex", head: "a".repeat(40), timeoutSeconds: 30, authority: "grant",
      prompt: "inspect", completion: "attempt_done" };
    assert.equal(prompts.validateCorePrompt(request, "regular"), "literal");
    assert.throws(() => prompts.validateCorePrompt({ ...request, prompt: request.completion }, "regular"), /independent/);
    const turn = { route: "plain", attempt: "one", marker: request.completion };
    const completed = (attempt) => prompts.observeAgentCompletion(turn, turn.marker, null, { attempt, code: 0 });
    assert.equal(completed("one"), true);
    assert.throws(() => completed("two"), /successful bounded turn/);
  });
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "herdr-stdin-")));
  privateFixtureDirectory(root);
  t.after(() => removeScratch(root));
  const runner = fileURLToPath(new URL("release-train-supervisor/scripts/herdr-windows-run.mjs", skills));
  const attempt = "fixture-attempt";
  const promptFile = path.join(root, "instruction.txt");
  const childExit = path.join(root, "exit.json");
  const childPid = path.join(root, "process.json");
  const manifest = path.join(root, "launch.json");
  const prompt = Buffer.from("First line: $USD and 'quotes'\r\n" + "é".repeat(800));
  await mkdir(path.join(root, "changes", exampleId), { recursive: true, mode: 0o700 });
  const { storeDriverBrief } = await loadSupervisor("driver-prompt");
  const brief = storeDriverBrief(prompt.toString(), { recordsRoot: root, change: exampleId,
    request: attempt, quoting: "powershell", verifyWindows: () => true });
  await writeFile(promptFile, await readFile(brief.file));
  await writeFile(manifest, JSON.stringify({
    cwd: root, route: "plain", attempt, readyMarker: "READY", promptFile, childExit, childPid,
    promptTrigger: brief.pointer,
    argv: [process.execPath, "-e", "process.stdin.pipe(process.stdout)"],
  }));
  const result = childProcess.spawnSync(process.execPath, [runner, "--child", manifest], {
    cwd: root, input: brief.pointer + "\n", timeout: 10000,
  });
  assert.equal(result.status, 0, String(result.stderr));
  const newline = result.stdout.indexOf(10);
  assert.equal(result.stdout.subarray(0, newline).toString().trimEnd(), "READY");
  assert.ok(result.stdout.subarray(newline + 1).equals(prompt), "agent stdin must contain the exact file bytes");
  assert.deepEqual(JSON.parse(await readFile(childExit, "utf8")), { attempt, code: 0 });
});

fixtureTest("Windows handover reporting requires explicit verified Core identity and remains read-only", async () => {
  const { reportHerdr } = await import(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));
  const coreId = "c".repeat(32), routed = [];
  const fixture = {
    platform: "win32", adapter: "core", terminal: "t11", cwd: "C:\\Pilot", coreId, coreVersion: "0.1.23",
    createdMs: 1, pid: 2, directoryId: "1:2",
    directoryIdentity: dir => ["C:\\Pilot", "c:\\Pilot"].includes(dir) ? "1:2" : "1:3",
    env: { HC_SCOPE: "local", HC_TERMINAL_ID: "t11", HC_TERMINAL_SOCKET: "fixture" },
    lookup(command) { assert.equal(command, "hc"); return "C:\\Tools\\hc.exe"; },
    run(bin, args, options) {
      assert.equal(bin, "C:\\Tools\\hc.exe");
      assert.deepEqual(options.stdio, ["ignore", "pipe", "pipe"]);
      routed.push(args);
      if (args[0] === "--version") return "hc 0.1.23\n";
      return JSON.stringify(args[0] === "server" ? { core: { id: coreId }, version: "0.1.23" } :
        { address: "t11", cwd: "c:\\Pilot", state: "live", created_ms: 1, pid: 2 });
    },
  };
  const readOnlyCommands = [["--version"], ["server", "status"], ["get", "t11", "--json"]];
  assert.deepEqual(reportHerdr({}, fixture), { herdr: "observed" });
  assert.deepEqual(routed.splice(0), readOnlyCommands);
  for (const mismatch of [{ cwd: "C:\\Other" }, { cwd: "C:\\pilot" }, { directoryIdentity: () => "1:3" }, { pid: 3 }]) {
    assert.equal(reportHerdr({}, { ...fixture, ...mismatch }).herdr, "unavailable");
    assert.deepEqual(routed.splice(0), readOnlyCommands);
  }
  const upgraded = { ...fixture, coreVersion: "0.1.24", run(bin, args) {
    routed.push(args);
    if (args[0] === "--version") return "hc 0.1.24\n";
    return JSON.stringify({ core: { id: coreId }, version: "0.1.24" });
  } };
  assert.match(reportHerdr({}, upgraded).herdrDiagnostic, /version is unqualified/);
  assert.deepEqual(routed.splice(0), []);
  const noLookup = () => assert.fail("route ambiguity must stop before discovery");
  assert.equal(reportHerdr({}, { ...fixture, adapter: undefined, lookup: noLookup }).herdr, "skipped");
  assert.deepEqual(routed.splice(0), []);
  assert.match(reportHerdr({}, { ...fixture, adapter: "standalone", lookup: noLookup }).herdrDiagnostic, /explicitly select Core/);
  assert.deepEqual(routed.splice(0), []);
  const standalone = { ...fixture, adapter: "standalone",
    env: { HERDR_ENV: "1", HERDR_PANE_ID: "w1:p1", HERDR_BIN_PATH: "C:\\Standalone\\herdr.exe" },
    lookup(command) { assert.equal(command, "C:\\Standalone\\herdr.exe"); return command; },
    run(bin, args) { routed.push(args); throw Object.assign(new Error("profile diagnostic"), {
      stderr: "Starship profile skipped in a dumb terminal", stdout: '{"error":{"code":"server_not_running"}}',
    }); } };
  assert.match(reportHerdr({}, standalone).herdrDiagnostic, /server_not_running.*explicitly select Core/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
  assert.match(reportHerdr({}, { ...standalone, platform: "linux" }).herdrDiagnostic, /Restore the standalone Herdr attachment\.$/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
  assert.match(reportHerdr({}, { ...standalone, env: { ...standalone.env, HERDR_BIN_PATH: "\\Tools\\herdr.exe" },
    lookup() { assert.fail("current-drive relative override must not resolve"); } }).herdrDiagnostic, /executable is unavailable/);
  assert.deepEqual(routed.splice(0), []);
  const reused = reportHerdr({}, { ...standalone, run(bin, args) {
    routed.push(args);
    return JSON.stringify({ result: { agent: { pane_id: "w1:p1", terminal_id: "replacement", agent: "codex" } } });
  } });
  assert.equal(reused.herdr, "unavailable");
  assert.match(reused.herdrDiagnostic, /retained Windows Driver worktree binding/);
  assert.deepEqual(routed.splice(0), [["agent", "get", "w1:p1"]]);
});

testRunnerPipeline();

testTrustedAdmission();

testSettlementBoundary();

testSettlementCrashes();
testOfflineCustody();
testRestartCustody();

fixtureTest("pipeline policy: mandatory gate timeout", testPolicyTimeout);
fixtureTest("pipeline policy: Windows approval replacement", testPolicyCustody);

async function checkCoreBatch(t) {
  const { runCoreBatch } = await loadSupervisor("herdr-core-launch");
  const { coreScreenReady } = await loadSupervisor("driver-prompt");
  const footer = "gpt-5.4 · 100% context left";
  const history = [
    "Plan frozen. Waiting for the Supervisor to approve the plan.",
    "Checkpoint written. Awaiting operator confirmation before finish.",
    "1. Approve the plan",
    "Approve the plan?",
  ].join("\n");
  const readyScreen = "› Implement a feature\n" + footer;
  const working = "• Working (3s • esc to interrupt)\n\n› Implement a feature\n\n" + footer;
  const approval = "Approve this command?\n❯ Yes\n  No\n" + footer;
  await t.test("busy rows remain visible above bordered and multiline composers", () => {
    const starting = "• Starting MCP servers (0/2) (1s • esc to interrupt)";
    const thinking = "✻ Thinking… (12s · esc to interrupt)";
    assert.equal(coreScreenReady(working, footer), false);
    for (const status of [starting, "◦ Working (3s • esc to interrupt)", "⠋ Thinking... (esc to cancel, 3s)",
      "✦ Loading (esc to interrupt)", "… Working (2s · esc to cancel)"]) {
      assert.equal(coreScreenReady(status + "\n\n" + readyScreen, footer), false, status);
    }
    for (const box of ["\n\n────\n❯\n────\n", "\n\n────\n\n❯\n\n\n────\n\n"]) {
      assert.equal(coreScreenReady(thinking + box + "  ? for shortcuts", "? for shortcuts"), false);
    }
    assert.equal(coreScreenReady("• The shortcut is esc to interrupt.\n" + readyScreen, footer), true);
  });
  await t.test("menu selectors cannot establish an idle composer", () => {
    assert.equal(coreScreenReady(approval, footer), false);
    for (const menu of ["Do you want to proceed?\n❯ Yes\n  No", "› Allow\n  Deny", "> No", "Yes\nNo",
      "❯ PostgreSQL\n  SQLite\nEnter to select · Esc to cancel",
      "❯ 1. Yes\n  2. No", "❯ Allow this action\n  Deny"]) {
      assert.equal(coreScreenReady(menu + "\n" + footer, footer), false, menu);
    }
  });
  for (const [agent, composer, marker, prompts] of [
    ["codex", "› Implement a feature", footer, ["Do you trust the contents of this directory?"]],
    ["claude", "❯", "? for shortcuts", ["Do you trust the files in this folder?", "Yes, I trust this folder"]],
    ["agy", "> Ask anything", "AgY · idle", ["Trust this workspace?", "Do you trust the authors of these files?"]],
  ]) {
    await t.test(agent + " requires its qualified composer without a modal", () => {
      const idle = composer + "\r\n  \x1b[32m" + marker + "\x1b[0m  \n";
      assert.equal(coreScreenReady(idle, marker), true);
      assert.equal(coreScreenReady(history + "\n" + idle, marker), true);
      assert.equal(coreScreenReady("Would you like to review the trusted folder?\n" + idle, marker), true);
      assert.equal(coreScreenReady("❯ Would you like to proceed?\n" + marker, marker), false);
      assert.equal(coreScreenReady("Trust this folder?\n" + "old output\n".repeat(100) + idle, marker), true);
      for (const unknown of ["", "Ready", "Loading…", idle + "unknown"]) {
        assert.equal(coreScreenReady(unknown, marker), false);
      }
      for (const prompt of [...prompts, "Allow once", "Press Enter to confirm", "Esc to interrupt", "Esc to cancel"]) {
        assert.equal(coreScreenReady(prompt + "\n" + idle, marker), false);
      }
      for (const option of ["1. Yes, proceed", "Approve the plan?", "Confirm?", "[y/n]"]) {
        assert.equal(coreScreenReady(option + "\n" + idle, marker), true);
        assert.equal(coreScreenReady(option + "\n" + marker, marker), false);
        assert.equal(coreScreenReady(composer + "\n" + option + "\n" + marker, marker), false);
      }
      assert.equal(coreScreenReady("❯ 1. Approve the plan\n2. No\n" + marker, marker), false);
    });
  }
  const home = privateFixtureDirectory(await scratch(t));
  function put(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const text = typeof content === "string" ? content : JSON.stringify(content);
    fs.writeFileSync(file, text, { mode: 0o600 });
    return digest(text);
  }
  const root = path.join(home, "records"), vault = path.join(home, "vault");
  const repository = path.join(home, "repo"), base = "b".repeat(40);
  fs.mkdirSync(repository);
  const project = "mock", wave_id = "wave-one";
  const projectDir = path.join(vault, "projects", project);
  const binding = { project_key: project, repository_root: repository, records_root: root,
    repository: "team/mock", project_path: "projects/mock" };
  put(path.join(vault, "_meta/local.md"), "---\nprojects: " + JSON.stringify([binding]) + "\n---\n");
  const profile = put(path.join(projectDir, "PROJECT.md"), "---\ntype: project\nrepo: team/mock\n---\n");
  const started = Date.now() - 5000;
  const issued_at = new Date(started).toISOString(), expires_at = new Date(started + 360000).toISOString();
  const grant = { schema_version: 1, project, grant_id: "g1", issued_at_ms: started,
    expires_at_ms: Date.parse(expires_at), max_waves: 1, max_wall_hours: 1,
    auto_promote_loop_improvements: false, pause_file: "wave-train.pause" };
  const selection = { project, grant_id: grant.grant_id, issued_at, deadline: expires_at,
    auto_promote: false, auto_approve: false, claim_wave_train: true, wave_train: true, grant_current: true,
    route_separated: true, dedicated: true, wave_id, confirmed: true, paused: false, ready: true, claim: true,
    leases: true, all_pr_pages_reconciled: true, inventory_complete: true, history_complete: true,
    expires_at, profile_sha256: profile, origin: "mock", repository: "team/mock", slots: {}, space: "team" };
  const slots = ["one", "two"].map(name => {
    const change_id = name + "-" + "0".repeat(26);
    const brief = path.join(root, "changes", change_id, "phase1-instructions.md");
    const instructions_sha256 = put(brief, "Private payload for " + name);
    const brief_sha256 = put(path.join(projectDir, "briefs/now", change_id + ".md"),
      "---\nchange_id: " + change_id + "\nproject: mock\nlane: now\nscope_paths: " + name + "\n---\n");
    const slot = { change_id, brief, phase: "phase1", base, agent: "codex",
      branch: "change/" + change_id, destination: path.join(home, change_id) };
    selection.slots[change_id] = { ...slot, head: base, initial: true, qualified: true, ready_text: footer, literal_limit: 500,
      instructions_sha256, brief_sha256, phase_verified: true, authority_sha256: digest(name), reference: name, scope_paths: name, authorized: true, unoccupied: true,
      issued_at, expires_at, revoked: false, overlap: {}, retired_attempts: [] };
    return slot;
  });
  for (const [a, b] of [slots, [...slots].reverse()]) {
    selection.slots[a.change_id].overlap[b.change_id] = { result: "pass", primary_disjoint: true,
      shared: [], peer_sha256: selection.slots[b.change_id].brief_sha256 };
  }
  const request = { schema_version: 1, project, wave_id, repository, records_root: root, slots };
  const file = path.join(home, "request.json");
  selection.request_sha256 = put(file, request);
  const trees = new Map(), terminals = [], sends = [], calls = [];
  let drift = false, fail = false, interrupt = false, pending = false;
  let main = base, dirty = false, startup = 0, screen = readyScreen;
  const beforeInput = [];
  let draftReads = 0;
  function git(cwd, args) {
    calls.push(args);
    const [cmd, op] = args;
    if (cmd === "remote") return "mock";
    if (cmd === "status" && dirty) return " M draft";
    if (args.includes("refs/remotes/origin/main")) return main;
    if (cmd === "symbolic-ref") return "refs/heads/" + trees.get(cwd);
    if (cmd === "rev-parse") return op === "--show-toplevel" ? repository :
      op.startsWith("--path-format") ? "common" : base;
    if (cmd === "worktree" && op === "list") return [...trees].map(([dir, branch]) =>
      "worktree " + dir + "\0branch refs/heads/" + branch + "\0\0").join("");
    if (cmd === "worktree" && op === "add") {
      assert.equal(args[2], "-b");
      fs.mkdirSync(args[4]);
      trees.set(args[4], args[3]);
    }
    return "";
  }
  function call(args) {
    calls.push(args);
    const [cmd, address] = args;
    if (cmd === "server") return JSON.stringify({ core: { id: "a".repeat(32) }, version: "0.1.23" });
    if (cmd === "ls") {
      if (startup === 1) {
        startup++;
        return JSON.stringify({ terminals: terminals.map(row => ({ ...row, agent: null })) });
      }
      return JSON.stringify({ terminals });
    }
    if (cmd === "read") {
      if (startup === 2) {
        startup++;
        return JSON.stringify({ text: "Trust this folder?" });
      }
      if (pending && sends.length === 4) {
        draftReads++;
        return JSON.stringify({ text: history + "\n› " + sends.at(-1)[2] + "\n" + footer });
      }
      return JSON.stringify({ text: screen });
    }
    if (cmd === "run") {
      assert.deepEqual(args.slice(-5), ["--", "codex", "--no-daemon", "-c", "tui.notifications=false"]);
      const i = terminals.length + 1;
      const row = { address: "t" + i, agent: "codex", cwd: args[args.indexOf("--cwd") + 1],
        name: args[args.indexOf("--name") + 1], state: "live", turn: null };
      terminals.push({ ...row, id: "id-" + i, pid: i, created_ms: Date.now(), foreground: { name: "codex" },
        labels: { "herdr.space": "team", attempt: args.find(a => a.startsWith("attempt=")).slice(8) } });
      return JSON.stringify(startup === 1 ? { ...row, agent: null } : row);
    }
    if (cmd === "get") {
      const row = terminals.find(item => item.address === address);
      return JSON.stringify(drift ? { ...row, pid: 9876 } : row);
    }
    if (cmd === "keys") {
      assert.equal(pending, true);
      assert.deepEqual(args.slice(1), [address, "enter", "--json"]);
      assert.deepEqual(calls.at(-2).slice(0, 2), ["read", address]);
      pending = false;
      return '{"ok":true}';
    }
    if (cmd === "send") {
      beforeInput.push(calls.at(-2).slice(0, 2));
      sends.push(args);
      if (fail) throw new Error("private transcript");
      return '{"sent":true}';
    }
    throw new Error("unexpected command");
  }
  const adapters = { env: { HERDR_SUPERVISOR_VAULT: vault }, call, git, transport() {},
    observe(query) {
      if (query.operation === "admission") {
        if (interrupt && sends.length === 1 && fs.existsSync(path.join(root, slots[0].change_id,
          "delivered-" + digest(terminals.at(-1).labels.attempt) + ".json"))) return { ...selection, paused: true };
        return selection;
      }
      return { ...query, session: query.terminal.id, observed_at: new Date().toISOString(),
        status: pending ? "pending-exact-draft" : "delivered" };
    } };
  const launch = (...flags) => runCoreBatch(["--wave-launch", file, ...flags], adapters);
  function snapshot() {
    return ["", ...fs.readdirSync(home, { recursive: true }).sort()].map(relative => {
      const stat = fs.lstatSync(path.join(home, relative));
      return [relative, stat.mtimeMs, stat.size, stat.mode];
    });
  }
  async function preview(mode) {
    const before = snapshot(), count = calls.length;
    const result = await runCoreBatch([mode, file, "--dry-run", "--json"], adapters);
    assert.equal(result.code, "preview");
    assert.equal(calls.length, count);
    assert.deepEqual(snapshot(), before);
  }
  await preview("--wave-launch");
  assert.equal(calls.length, 0);
  assert.equal((await launch("--batch-grant")).ok, false);
  put(file, JSON.stringify(request).replace("{", '{"schema_version":1,'));
  assert.equal((await launch("--dry-run")).ok, false);
  put(file, request);
  const manual = { ...slots[0], change_id: "prior-" + "0".repeat(26) };
  manual.destination = path.join(home, manual.change_id);
  manual.branch = "change/" + manual.change_id;
  manual.brief = path.join(root, "changes", manual.change_id, "phase1-instructions.md");
  const prior = selection.slots[manual.change_id] = { ...selection.slots[slots[0].change_id],
    ...manual, reference: "manual", scope_paths: "prior", overlap: {},
    instructions_sha256: put(manual.brief, "Manual launch"),
    brief_sha256: put(path.join(projectDir, "briefs/now", manual.change_id + ".md"),
      "---\nchange_id: " + manual.change_id + "\nproject: mock\nlane: now\nscope_paths: prior\n---\n") };
  for (const slot of slots) {
    const peer = selection.slots[slot.change_id];
    const pair = { result: "pass", primary_disjoint: true, shared: [] };
    peer.overlap[manual.change_id] = { ...pair, peer_sha256: prior.brief_sha256 };
    prior.overlap[slot.change_id] = { ...pair, peer_sha256: peer.brief_sha256 };
  }
  Object.assign(selection, { claim_wave_train: false, wave_train: false, wave_id: "manual",
    request_sha256: put(file, { ...request, wave_id: "manual", slots: [manual] }) });
  assert.equal((await launch()).ok, true);
  const manualRecord = JSON.parse(fs.readFileSync(path.join(root, manual.change_id, "launch.json")));
  assert.equal(manualRecord.route, "manual");
  assert.equal(manualRecord.grant_id, null);
  assert.equal(manualRecord.base, base);
  const priorTrees = trees.size;
  sends.length = 0;
  beforeInput.length = 0;
  grant.issued_at_ms = Date.now();
  const grantFile = path.join(root, "grant.json");
  const grant_sha256 = put(grantFile, grant);
  Object.assign(selection, { claim_wave_train: true, wave_train: true, wave_id, grant_sha256,
    request_sha256: put(file, request) });
  const tickFile = path.join(root, "waves", "earlier-wave-1.json");
  const tick = { schema_version: 1, grant_id: "earlier", wave_id: "earlier-wave-1", wave_ordinal: 1,
    started_at: issued_at, closeout: { terminal: digest("closed") },
    members: [{ change_id: "older", worktree: path.join(home, "older"), brief: path.join(home, "old.md"),
      lane: "now", stage: "planning", repository: "team/mock", base: "main", initial_head: base,
      max_attempts: 1, max_spend: 1, checks: ["test"], reviewer: "mock" }] };
  put(tickFile, { ...tick, wave_ordinal: 2 });
  assert.equal((await launch()).slots[0].reason_code, "history");
  put(tickFile, { ...tick, started_at: new Date().toISOString() });
  assert.equal((await launch()).slots[0].reason_code, "history");
  put(tickFile, tick);
  for (const conflict of [{ waves_remaining: 2 }, { deadline: new Date(started + 720000).toISOString() },
    { auto_promote: true }, { issued_at: new Date(started - 1000).toISOString() }]) {
    selection.grant_sha256 = put(grantFile, { ...grant, ...conflict });
    assert.equal((await launch()).slots[0].reason_code, "authority");
  }
  selection.grant_sha256 = put(grantFile, grant);
  main = "c".repeat(40);
  assert.equal((await launch()).slots[0].reason_code, "custody");
  main = base;
  const last = selection.slots[slots[1].change_id];
  delete last.ready_text;
  assert.equal((await launch()).code, "admission-held");
  last.ready_text = footer;
  last.literal_limit = 10;
  assert.equal((await launch()).code, "admission-held");
  assert.equal(trees.size, priorTrees);
  assert.equal(fs.existsSync(path.join(root, "waves", wave_id)), false);
  last.literal_limit = 500;
  terminals.push({ address: "t99", state: "live", cwd: path.join(slots[1].destination, "src") });
  const occupied = await launch();
  assert.equal(occupied.slots[1].reason_code, "custody");
  assert.equal(trees.size, priorTrees);
  assert.equal(sends.length, 0);
  terminals.pop();
  startup = 1;
  interrupt = true;
  const partial = await launch();
  assert.equal(startup, 3);
  assert.deepEqual(partial.slots.map(s => s.outcome), ["completed", "held"]);
  interrupt = false;
  const start = path.join(root, "waves", wave_id, "wave-launch.json");
  const original = fs.readFileSync(start);
  assert.equal(trees.size, priorTrees + 1);
  selection.request_sha256 = put(file, { ...request, slots: slots.slice(1) });
  assert.equal((await launch()).ok, false);
  assert.equal(trees.size, priorTrees + 1);
  Object.assign(selection, { recovery: true, reconciled: true, recovery_reference: "new-approval" });
  const launched = await launch();
  assert.equal(launched.ok, true, JSON.stringify(launched));
  assert.deepEqual(fs.readFileSync(start), original);
  selection.recovery = false;
  assert.equal(trees.size, priorTrees + 2);
  assert.equal(sends.length, 2);
  assert.ok(sends.every(args => args[2].length <= 500 && !args[2].includes("Private payload")));
  assert.equal(new Set(terminals.map(row => row.labels.attempt)).size, 3);
  assert.equal((await launch()).ok, false);
  assert.equal(digest(fs.readFileSync(path.join(root, "grant.json"))), grant_sha256);
  const grants = slots.map(({ change_id, phase, base, destination, agent }, index) => {
    const dir = path.join(root, change_id);
    const checkpoint = path.join(dir, "driver-handover.json"), session = path.join(dir, "launch.json");
    const decision = path.join(dir, "operator-decision.json");
    const stage = index ? "finish-ready" : "freeze-ready";
    const action = index ? "finish" : "approve-and-run";
    const plan = index ? {} : { planCommit: base, planDigest: digest("plan") };
    const common = { schema_version: 1, change_id, stage };
    const checkpoint_sha256 = put(checkpoint, { ...common, ...plan, head: base, state: "ready", pr: null,
      packets: { completed: 1, total: 1 }, gates: {}, blocker: null, next_action: action,
      updated_at: new Date().toISOString() });
    const value = { ...common, ...plan, action, decision_id: "choice-" + index, issued_at: new Date().toISOString(),
      ...(index ? { candidate: base } : {}) };
    Object.assign(selection.slots[change_id], value, { checkpoint_sha256, decision_sha256: put(decision, value),
      session_sha256: digest(fs.readFileSync(session)), delivery_verified: true, route: "decision", approved: true,
      remaining: true, execution: true, finish: true, grantReference: "limit-" + index });
    return { change_id, phase, base, destination, agent, decision, checkpoint, session };
  });
  selection.request_sha256 = put(file, { ...request, slots: grants });
  const relay = () => runCoreBatch(["--batch-grant", file, "--json"], adapters);
  await preview("--batch-grant");
  last.finish = false;
  assert.equal((await relay()).slots[1].reason_code, "authority");
  assert.equal(sends.length, 2);
  last.finish = true;
  drift = true;
  assert.equal((await relay()).slots[0].reason_code, "custody");
  drift = false;
  for (screen of ["", "Unknown screen", working, approval,
    "Permission required\n" + readyScreen, "Trust this folder?\n" + readyScreen]) {
    assert.equal((await relay()).slots[0].reason_code, "custody");
    assert.equal(sends.length, 2);
    assert.equal(fs.existsSync(path.join(root, grants[0].change_id, "supervisor-decision.json")), false);
  }
  screen = history + "\n" + readyScreen;
  main = "c".repeat(40);
  selection.history_complete = false;
  put(path.join(root, "unrelated-" + "0".repeat(26), "driver-handover.json"), { legacy: true });
  fail = true;
  const uncertain = await relay();
  assert.deepEqual(uncertain.slots.map(s => s.outcome), ["held", "unattempted"]);
  assert.equal(uncertain.slots[0].reason_code, "delivery");
  assert.match(uncertain.slots[0].monitor, /same-turn/);
  assert.doesNotMatch(JSON.stringify(uncertain), /private transcript|records|payload/);
  assert.equal(sends.length, 3);
  assert.equal((await relay()).ok, false);
  assert.equal(sends.length, 3);
  fail = false;
  selection.request_sha256 = put(file, { ...request, slots: grants.slice(1) });
  dirty = true;
  assert.equal((await relay()).slots[0].reason_code, "custody");
  const checkpoint = JSON.parse(fs.readFileSync(grants[1].checkpoint));
  last.checkpoint_sha256 = put(grants[1].checkpoint, { ...checkpoint, state: "blocked", blocker: "dirty" });
  pending = true;
  assert.equal((await relay()).ok, true);
  assert.equal(pending, false);
  assert.equal(draftReads, 2);
  assert.equal(sends.length, 4);
  assert.match(sends.at(-1)[2], /supervisor-decision\.json/);
  assert.ok(sends.at(-1)[2].length <= 650);
  assert.equal((await relay()).ok, false);
  assert.equal(sends.length, 4);
  assert.deepEqual(beforeInput, sends.map(([, address]) => ["read", address]));
}
