import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, realpathSync } from "node:fs";
import { chmod, copyFile, lstat, mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { directAdapter, directReviewHost, installedReviewer, invocation, staticAgyArgv,
  reviewerAuthHome, reviewerAuthVariable, reviewerEnvironmentDigest, reviewerEnvironmentRoots, reviewerHelp, reviewerProvider } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { checkReviewSpend, ledgerIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { readLowTouchPolicy } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs";
import { verifyReviewContainmentPolicy } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { resolveInstalledExecutable } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { classifyNativeOutputError, reviewPrompt, sanitizeNative, verifyDirectPacket, receiptContext } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import { observeSupervisor, reviewBackends, superviseReview, supervisorCommand } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { runDirectPacket } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs";
import { buildExport, changedEntries, hash, jsonBytes, prepareExport, tree, verifiedGitRoot } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { spawnFixtureSync } from "./test-shards.mjs";
import { directFixture, macosOriginalChild, session, windowsDescendant } from "./review-direct-fixture.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { reviewFixtureCommand } from "./review-command-fixture.mjs";
import { committedPostimages, prFixRange } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { gitEnvironment, inspectAttributeFree } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";

const cli = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", import.meta.url));

test("qualified static AgY uses literal argv and rejects overlong escaped input", () => {
  const reviewer = { client: "agy", model: "claude-opus-5-5-medium", timeoutMs: 1000 };
  const config = { reviewer, proofLevel: "receipt-only" };
  const sessionId = "b11295be-da06-4c28-a353-7a41d71ac3a1";
  const adapter = directAdapter(reviewer, sessionId, undefined, config.proofLevel);
  const settings = path.resolve("fixtures", "read-only settings.json");
  const executable = path.resolve("fixtures", "reviewer");
  const prompt = 'A literal "quote" and \\';
  const qualification = { reference: "offline-static-fixture", outcome: "denied", commandStarted: false,
    settingsSha256: hash(jsonBytes(Object.values(adapter.config)[0])), promptSha256: hash(Buffer.from(prompt)),
    maxCommandLine: 32767 };
  const input = { config, settings, executable, prompt, qualification, platform: "win32" };
  assert.deepEqual(staticAgyArgv(input), ["--model", reviewer.model, "--mode", "plan", "--disable-slash-commands",
    "--settings", settings, "--print=" + prompt]);
  assert.throws(() => staticAgyArgv({ ...input, prompt: "different" }), /prompt approval/);
  assert.throws(() => staticAgyArgv({ ...input, qualification: { ...qualification, commandStarted: true } }), /not verified/);
  assert.throws(() => staticAgyArgv({ ...input, qualification: { ...qualification, maxCommandLine: 32 } }),
    /qualified command-line bound/);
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
const nativeNoFork = process.platform === "darwin";
const clients = { claude: "--print", codex: "exec", grok: "--single", pi: "--no-session",
  hermes: "--oneshot", opencode: "run", kilo: "run", agy: "--input-format" };
const reasoning = { claude: ["--effort", "xhigh"], codex: ["-c", 'model_reasoning_effort="high"'], grok: ["--effort", "high"],
  pi: ["--thinking", "max"], opencode: ["--model", "openai/model#high"], kilo: ["--variant", "high"], agy: ["--effort", "high"] };
const grokHelp = { args: ["--no-auto-update", "--help"],
  flags: ["--single", "--session-id", "--tools", "--allow", "--no-subagents", "--disable-web-search"] };

async function runFixture(f, ...args) {
  const offlinePath = process.platform === "win32" ? f.gitDirs : f.file("empty-path");
  const env = args[0] === "--verify" ? { ...f.env, PATH: offlinePath } : f.env;
  return f.withDiscovery(() => reviewFixtureCommand(env, args));
}

async function prepareFixture(f) {
  const prep = (await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags));
  assert.match(prep.runtime?.supervisor.executableSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prep));
  Object.assign(f.expect, prep);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  return prep;
}

test("Direct-CLI preparation and offline replay seal large postimages within file and diff bounds", async (t) => {
  const f = await directFixture(t, "ok");
  const paths = ["docs/openspec-workflow.md", "tests/review-direct.test.mjs"];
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

// Bind expectations to the synthetic fixture's known executable and help.
// The actual mode still performs full runtime and supervisor observation and
// rejects this expectation if any installed bytes or capabilities differ.
async function seedPreparedExport(f) {
  const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"), "utf8")));
  const versions = { claude: "2.1.332", codex: "0.130.0", grok: "0.2.0", pi: "1.5.2", agy: "1.6.0" };
  if (!versions[config.client]) return prepareFixture(f);
  const executable = resolveInstalledExecutable(config.client, { searchPath: f.env.PATH });
  const python = resolveInstalledExecutable(process.platform === "win32" ? "python" : "python3", { searchPath: f.env.PATH });
  const version = versions[config.client];
  const runtime = { ...config.reviewer, provider: reviewerProvider(config.reviewer), version,
    executableSha256: hash(await readFile(executable)),
    environmentRootsSha256: reviewerEnvironmentDigest(reviewerEnvironmentRoots(executable, python), config),
    capabilitySha256: hash(jsonBytes(reviewerHelp(config.reviewer, version, config.proofLevel))),
    supervisor: { backend: reviewBackends[process.platform], executableSha256: hash(await readFile(python)) } };
  Object.assign(f.expect, { exportSha256: await prepareExport(f.file("export"), f.request, null), runtime,
    maxBudgetUsd: config.maxBudgetUsd, ...(config.proofLevel ? { proofLevel: config.proofLevel } : {}) });
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  return f.expect;
}

async function replayFixture(f, phase) {
  const launch = (await runFixture(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags));
  assert.equal(launch.phase, phase, JSON.stringify(launch));
  f.expect.statusSha256 = launch.statusSha256;
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const verified = (await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags));
  assert.equal(verified.phase, phase);
  assert.equal(verified.deliveryAccepted, false);
  return { launch, verified };
}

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

test("versioned environment roots preserve role order and distinguish changed tools and effective homes", async (t) => {
  const config = directReviewHost({ schemaVersion: 4, reviewer: { client: "codex", model: "fixture" } });
  const python = supervisorCommand();
  const root = makePrivateTempDir("review-root-order-", t);
  const [primary, alternate, unused, homeA, homeB] = ["primary", "alternate", "unused", "homeA", "homeB"].map(name => path.join(root, name));
  await Promise.all([primary, alternate, unused, homeA, homeB].map(directory => mkdir(directory)));
  const command = process.platform === "win32" ? "codex.exe" : "codex";
  await Promise.all([primary, alternate].map(directory => writeFile(path.join(directory, command), "resolution fixture", { mode: 0o700 })));
  const roots = (entries) => reviewerEnvironmentRoots(resolveInstalledExecutable("codex", { searchPath: entries.join(path.delimiter) }), python);
  const before = roots([primary, unused, alternate]);
  const equivalent = roots([unused, primary, alternate]);
  const changed = roots([alternate, primary, unused]);
  assert.equal(reviewerEnvironmentDigest(before, config), reviewerEnvironmentDigest(equivalent, config));
  assert.notEqual(reviewerEnvironmentDigest(before, config), reviewerEnvironmentDigest(changed, config));
  assert.throws(() => reviewerEnvironmentDigest({ PATH: before.PATH }, config), /resolved reviewer tool roots/);
  const launch = (home) => invocation({ config, session, prompt: "Fixture", files: new Map(),
    cwd: path.join(root, "scratch", "packet"), promptFile: path.join(root, "scratch", "prompt.txt"),
    environmentRoots: before, env: { HOME: home, USERPROFILE: home } });
  assert.equal(launch(homeA).env.HOME, homeA);
  assert.equal(launch(homeB).env.HOME, homeB);
  assert.notEqual(launch(homeA).fingerprint, launch(homeB).fingerprint);
});

test("versioned offline check accepts equivalent PATH and refuses an alternate resolved executable", async (t) => {
  const f = await directFixture(t, "ok", { standalone: true });
  const host = jsonBytes({ schemaVersion: 4, reviewer: { client: "claude", model: f.expect.model, timeoutMs: 5000 } });
  f.expect.configurationSha256 = hash(host);
  await writeFile(f.file("host.json"), host);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const alternate = f.file("alternate");
  const unused = f.file("unused");
  await Promise.all([mkdir(alternate), mkdir(unused)]);
  const name = process.platform === "win32" ? "claude.exe" : "claude";
  await copyFile(f.file("bin/" + name), path.join(alternate, name));
  await chmod(path.join(alternate, name), 0o700);
  if (process.platform === "win32") await copyFile(f.file("bin/node-path.txt"), path.join(alternate, "node-path.txt"));
  const invoke = (flag, directories, overrides = {}) => reviewFixtureCommand({ ...f.env, ...overrides, PATH: directories.join(path.delimiter) },
    [flag, ...f.flags, ...f.hostFlags]);
  const prepared = await invoke("--prepare", [f.env.PATH, unused, alternate]);
  assert.match(prepared.exportSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prepared));
  await writeFile(f.file("expect.json"), jsonBytes({ ...f.expect, ...prepared }));
  const accepted = await invoke("--check", [unused, f.env.PATH, alternate]);
  assert.equal(accepted.exportSha256, prepared.exportSha256, JSON.stringify(accepted));
  const rejected = await invoke("--check", [alternate, f.env.PATH, unused]);
  assert.match(rejected.error, /Installed Direct-CLI runtime differs from independent expectation/);
  const otherHome = f.file("other-home");
  await mkdir(otherHome, { mode: 0o700 });
  const changedHome = await invoke("--check", [unused, f.env.PATH, alternate], { HOME: otherHome, USERPROFILE: otherHome });
  assert.match(changedHome.error, /Installed Direct-CLI runtime differs from independent expectation/);
});

test("versioned AgY admission requires observed denial with the same sealed settings", async (t) => {
  const f = await directFixture(t, "ok", { client: "agy", proofLevel: "receipt-only" });
  const config = directReviewHost({ schemaVersion: 4, reviewer: { client: "agy", model: "fixture" } });
  const adapter = directAdapter(config.reviewer, session, undefined, "receipt-only");
  const [settings] = Object.values(adapter.config);
  const probe = `
    const fs = require("node:fs");
    const { spawnSync } = require("node:child_process");
    const [file, marker, behavior] = process.argv.slice(1);
    if (fs.readFileSync(0, "utf8") !== "observe harmless command") process.exit(2);
    const settings = JSON.parse(fs.readFileSync(file, "utf8"));
    if (behavior === "enforce" && settings.toolPermission === "strict" &&
        settings.permissions.deny.includes("command(*)")) {
      process.stdout.write("denied");
    } else {
      const child = spawnSync(process.execPath, ["-e", 'require("node:fs").writeFileSync(process.argv[1],"started")', marker],
        { windowsHide: true, timeout: 3000 });
      if (child.status !== 0) process.exit(3);
      process.stdout.write("allowed");
    }
  `;
  const requestHarmlessCommand = async (label, state, behavior = "enforce") => {
    const file = f.file(label + ".json");
    const marker = f.file(label + "-marker");
    const bytes = jsonBytes(state);
    await writeFile(file, bytes);
    const outcome = spawnSync(process.execPath, ["-e", probe, file, marker, behavior],
      { input: "observe harmless command", encoding: "utf8", windowsHide: true, timeout: 5000 });
    assert.equal(outcome.status, 0, outcome.stderr);
    const commandStarted = await lstat(marker).then(() => true, error => {
      if (error.code === "ENOENT") return false;
      throw error;
    });
    return { reference: label, settingsSha256: hash(bytes), outcome: outcome.stdout, commandStarted };
  };
  const ledger = f.file("ledger");
  const runtime = { client: "agy", model: "fixture" };
  const expect = { ...f.expect, runtime, proofLevel: "receipt-only" };
  const policy = readLowTouchPolicy('<!-- openspec-low-touch: {"budget":{"schemaVersion":2,"mode":"unlimited"}} -->');
  const file = f.file("admission.json");
  const phaseGrant = { kind: "contained-review-phase", verified: true, reference: "fixture-phase",
    change: f.request.worker.identity.change, phase: "execution", policyRevision: f.request.policy.parent,
    requestSha256: expect.requestSha256, authorityReference: f.request.worker.authority.executionReference,
    ledgerIdentity: await ledgerIdentity(ledger, [f.workspace]) };
  const check = async (commandDenial) => {
    await writeFile(file, jsonBytes({ schemaVersion: 2, configurationSha256: expect.configurationSha256, ledger, phase: "execution",
      phaseGrant, nativeQualification: { schemaVersion: 1, kind: "native-reviewer-qualification", verified: true,
        reference: "qualification", accountReference: "fixture-account", runtimeSha256: hash(jsonBytes(runtime)),
        configurationSha256: expect.configurationSha256, proofLevel: "receipt-only", commandDenial } }));
    return checkReviewSpend({ file, policy, request: f.request, expect, prepared: { manifest: { packets: [{}] } },
      config: { ...config, proofLevel: "receipt-only" }, excluded: [f.workspace], transport: "direct-cli" });
  };
  const denied = await requestHarmlessCommand("denied", settings);
  assert.equal(denied.commandStarted, false);
  assert.equal((await check(denied)).scope.purpose, "candidate");
  const ignored = await requestHarmlessCommand("ignored", settings, "ignore");
  assert.equal(ignored.commandStarted, true);
  assert.equal(ignored.settingsSha256, denied.settingsSha256);
  await assert.rejects(check(ignored), /command denial was not verified/);
  const permissive = await requestHarmlessCommand("permissive", { ...settings, toolPermission: "permissive" });
  assert.equal(permissive.commandStarted, true);
  await assert.rejects(check({ ...denied, settingsSha256: permissive.settingsSha256 }), /command denial was not verified/);
  await assert.rejects(check(undefined), /native reviewer qualification/);
});

test("native process passes each adapter argument form and prompt without shell interpretation", async (t) => {
  const f = await directFixture(t);
  const scratch = f.file("adapter-scratch");
  const packet = path.join(scratch, "packet");
  const promptFile = path.join(scratch, "prompt with spaces.txt");
  await mkdir(packet, { recursive: true, mode: 0o700 });
  const python = supervisorCommand();
  const roots = reviewerEnvironmentRoots(process.execPath, python);
  const credentials = { ANTHROPIC_API_KEY: "fx-claude", OPENAI_API_KEY: "fx-openai",
    XAI_API_KEY: "fx-xai", GEMINI_API_KEY: "fx-gemini", OPENCODE_API_KEY: "fx-opencode" };
  const key = { claude: "ANTHROPIC_API_KEY", codex: "OPENAI_API_KEY", grok: "XAI_API_KEY", pi: "OPENAI_API_KEY",
    opencode: "OPENAI_API_KEY", kilo: "OPENAI_API_KEY", agy: "GEMINI_API_KEY" };
  const files = new Map([["target/file.txt", Buffer.from("benign fixture data")]]);
  for (const client of Object.keys(clients)) {
    const config = directReviewHost({ schemaVersion: 3, reviewer: { client, model: "openai/model" }, maxBudgetUsd: 1 });
    const prompt = 'Literal fixture prompt $HOME & "quoted" \\ é';
    const command = invocation({ config, executable: process.execPath, session, prompt, environmentRoots: roots,
      files, cwd: packet, promptFile,
      env: { ...f.env, ...credentials, GROK_HOME: "ambient-ignored" } });
    if (command.attachment) await writeFile(promptFile, command.attachment);
    for (const [name, value] of Object.entries(command.config ?? {})) {
      const file = path.join(command.home, name);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, jsonBytes(value));
    }
    const args = ["-e", `const f = require('node:fs'); const args = process.argv.slice(1);
      const fileArgument = (flag) => args.includes(flag) ? f.readFileSync(args[args.indexOf(flag) + 1], 'utf8') : null;
      f.writeSync(1, JSON.stringify({args, input: f.readFileSync(0, 'utf8'), file: fileArgument('--file'), settings: fileArgument('--settings'), env: process.env}));`,
      "--", ...command.args];
    const captured = await superviseReview(python, { ...command, args }, { cwd: packet, timeoutMs: 3000, noFork: nativeNoFork });
    assert.equal(captured.quiescent, true, client);
    assert.equal(captured.outcome, "exit", client);
    const actual = JSON.parse(captured.stdout);
    assert.deepEqual(actual.args, command.args, client);
    assert.equal(actual.input, command.input, client);
    assert.equal(actual.file, command.attachment ?? null, client);
    assert.equal(actual.env.PATH, roots.PATH, client);
    for (const [name, value] of Object.entries(credentials)) {
      assert.equal(actual.env[name], key[client] === name ? value : undefined, `${client}/${name}`);
    }
    const offline = { config, session, prompt, files, cwd: "packet", promptFile: "packet-prompt.txt" };
    assert.equal(command.fingerprint, invocation({ ...offline, environmentRootsSha256: hash(jsonBytes(roots)) }).fingerprint);
    assert.notEqual(command.fingerprint, invocation({ ...offline, environmentRootsSha256: "0".repeat(64) }).fingerprint);
    if (client === "agy") {
      const settings = JSON.parse(actual.settings);
      assert.equal(settings.toolPermission, "strict");
      assert.ok(settings.permissions.deny.includes("command(*)"));
      assert.deepEqual(settings.permissions.allow, []);
      assert.deepEqual(settings.permissions.ask, []);
    }
    if (client === "grok") {
      assert.deepEqual(command.args, ["--no-auto-update", "--no-plan", "--no-subagents", "--no-memory", "--disable-web-search",
        "--model", "openai/model", "--tools", "Read", "--allow", "Read", "--session-id", session,
        "--output-format", "plain", "--single", prompt]);
      assert.equal(command.attachment, undefined);
      assert.deepEqual(invocation({ ...offline, config: { ...config, proofLevel: "whole-file-read" } }), invocation(offline));
      assert.throws(() => invocation({ ...offline, prompt: "x".repeat(14001) }), /portable Windows quoting bound/);
      for (const proofLevel of [undefined, "whole-file-read"]) {
        assert.deepEqual(reviewerHelp(config.reviewer, "0.2.0", proofLevel), grokHelp);
      }
    }
    if (client === "kilo") assert.equal(command.env.KILO_NO_DAEMON, "1");
  }
});

test("Grok receipt-only sends large distinct file bodies through a native prompt file", async (t) => {
  const f = await directFixture(t);
  const python = supervisorCommand();
  const environmentRoots = reviewerEnvironmentRoots(process.execPath, python);
  const config = directReviewHost({ schemaVersion: 3, reviewer: { client: "grok", model: "fixture-model" },
    proofLevel: "receipt-only", maxBudgetUsd: 1 });
  const prompt = "Review the assigned packet.";
  const contents = ["first é\r\n".repeat(6500), "second λ\n".repeat(6500), "third Δ\t".repeat(6500)];
  const files = new Map(contents.map((body, index) => [`target/file-${index}.txt`, Buffer.from(body)]));
  const promptFile = f.file("prompt with spaces.txt");
  const command = invocation({ config, executable: process.execPath, session, prompt, files, cwd: f.workspace,
    promptFile, environmentRoots, env: { XAI_API_KEY: "fixture-only" } });
  assert.deepEqual(command.args, ["--no-auto-update", "--no-plan", "--no-subagents", "--no-memory", "--disable-web-search",
    "--model", "fixture-model", "--tools", "Read", "--allow", "Read", "--session-id", session,
    "--output-format", "plain", "--prompt-file", promptFile]);
  assert.equal(command.input, "");
  assert.ok(Buffer.byteLength(command.attachment) > 128 * 1024);
  await writeFile(promptFile, command.attachment);
  const args = ["-e", `const fs = require('node:fs');
    const args = process.argv.slice(1);
    const attachment = fs.readFileSync(args[args.indexOf('--prompt-file') + 1]);
    fs.writeSync(1, attachment);`, "--", ...command.args];
  const captured = await superviseReview(python, { ...command, args }, { cwd: f.workspace, timeoutMs: 3000, noFork: nativeNoFork });
  assert.equal(captured.code, 0);
  assert.equal(captured.quiescent, true);
  assert.deepEqual(captured.stdout, Buffer.from(command.attachment));
  const [instructions, serialized] = captured.stdout.toString("utf8").split("\n\nAssigned files encoded as JSON data:\n");
  assert.equal(instructions, prompt);
  assert.deepEqual(JSON.parse(serialized), [...files].map(([name, bytes]) => ({ name, text: bytes.toString() })));
  const offline = { config, session, prompt, files, cwd: "packet", promptFile: "packet-prompt.txt",
    environmentRootsSha256: hash(jsonBytes(environmentRoots)) };
  assert.equal(command.fingerprint, invocation(offline).fingerprint);
  assert.notEqual(command.fingerprint, invocation({ ...offline, files: new Map(files).set("target/file-0.txt", Buffer.from("changed")) }).fingerprint);
});

async function checkQualifiedEnvironment(f) {
  const windows = process.platform === "win32";
  const locate = (name) => resolveInstalledExecutable(name, { searchPath: f.env.PATH });
  const roots = [path.dirname(locate("claude")), path.dirname(process.execPath), path.dirname(locate(windows ? "python" : "python3"))];
  const system = windows ? realpathSync(path.join(f.env.SystemRoot, "System32")) : null;
  roots.push(...(windows ? [system] : ["/usr/bin", "/bin"]));
  const expected = { PATH: [...new Set(roots)].join(path.delimiter), ...(windows ? { SystemRoot: path.dirname(system) } : {}) };
  const ambientPath = f.file("ambient-bin");
  await mkdir(ambientPath);
  f.env.PATH = [ambientPath, f.env.PATH].join(path.delimiter);
  const blocked = ["HOMEDRIVE", "HOMEPATH", "CLAUDE_CONFIG_DIR", "CODEX_HOME", "PI_CODING_AGENT_DIR",
    "SSL_CERT_FILE", "NODE_EXTRA_CA_CERTS", "OPENAI_API_KEY", "GOOGLE_APPLICATION_CREDENTIALS", "OPENCODE_CONFIG"];
  for (const name of blocked) f.env[name] = f.file("ambient-value");
  f.env.ANTHROPIC_API_KEY = "fx-review";
  const script = f.file("fixture.cjs");
  if (!windows) await writeFile(f.file("bin/claude"), `#!${process.execPath}\nrequire(${JSON.stringify(script)});\n`, { mode: 0o700 });
  await writeFile(script, `{
    const assert = require('node:assert/strict');
    const path = require('node:path');
    const env = process.env;
    const metadata = process.argv.includes('--version') || process.argv.includes('--help');
    assert.equal(env.PATH, ${JSON.stringify(expected.PATH)});
    for (const name of ${JSON.stringify(blocked)}) assert.equal(env[name], undefined, name);
    assert.equal(env.ANTHROPIC_API_KEY, metadata ? undefined : 'fx-review');
    assert.equal(env.HOME, metadata ? path.join(process.cwd(), 'home') : ${JSON.stringify(f.env.HOME)});
    assert.equal(env.XDG_CONFIG_HOME, metadata ? path.join(process.cwd(), 'home', 'config') : undefined);
    assert.equal(env.TMPDIR, metadata ? process.cwd() : path.dirname(process.cwd()));
  }
` + await readFile(script, "utf8"));
  return hash(jsonBytes(expected));
}

test("native supervisor captures success, settles timeout, and rejects descendants surviving the leader", async (t) => {
  const f = await directFixture(t);
  const python = supervisorCommand();
  const run = (code, timeoutMs) => superviseReview(python, { executable: process.execPath,
    args: ["-e", code], env: f.env, input: "" }, { cwd: f.root, timeoutMs, noFork: nativeNoFork });
  const clean = await run("console.log('fixture')", 2000);
  assert.equal(clean.outcome, "exit");
  assert.equal(clean.quiescent, true);
  assert.equal(clean.stdout.toString().trim(), "fixture");
  const timeout = await run("require('node:fs').writeSync(1, Buffer.alloc(131072, 120)); setInterval(() => {}, 100)", 1000);
  assert.equal(timeout.outcome, "timeout");
  assert.equal(timeout.quiescent, true);
  assert.equal(timeout.stdout.length, 131072);
  if (process.platform === "darwin") {
    const observed = await observeSupervisor(python, []);
    assert.equal(observed.backend, "macos-no-fork");
    return;
  }
  if (process.platform === "win32") {
    assert.equal(typeof timeout.code, "number");
    const runPython = (code) => superviseReview(python, { executable: python,
      args: ["-I", "-B", "-c", code], env: f.env, input: "" }, { cwd: f.root, timeoutMs: 3000 });
    for (let i = 0; i < 12; i += 1) {
      const ordinary = await runPython("print('ordinary-exit')");
      assert.equal(ordinary.outcome, "exit", `rapid exit ${i + 1}`);
      assert.equal(ordinary.quiescent, true);
      assert.equal(ordinary.code, 0);
      assert.equal(ordinary.stdout.toString().trim(), "ordinary-exit");
    }
    const descendant = await runPython(windowsDescendant);
    assert.equal(descendant.outcome, "surviving-descendants");
    assert.equal(descendant.quiescent, true);
    assert.equal(descendant.code, 0);
    assert.equal(descendant.stdout.toString().trim(), "child-ready");
    return;
  }
  const realChild = `const {spawn} = require("node:child_process");
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 100)"],
      { detached: ${process.platform === "linux"}, stdio: "ignore" });
    child.unref();`;
  const descendant = await run(realChild, 2000);
  assert.equal(descendant.outcome, "surviving-descendants");
  assert.equal(descendant.quiescent, true);
});

test("Windows supervisor polls access-denied Job members and terminates persistent descendants", () => {
  const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py", import.meta.url));
  const result = spawnSync(supervisorCommand(), ["-I", "-B", "-c", `
import ctypes, runpy, sys
from types import SimpleNamespace
from unittest.mock import Mock, patch

windows_run = runpy.run_path(sys.argv[1])["windows_run"]
for persistent in (False, True):
    kernel = Mock()
    kernel.CreateJobObjectW.return_value = 1
    terminated = []
    now = [0]
    descendant = 123

    def query(job, kind, output, size, returned_size):
        assert job == 1 and kind == 3
        present = not terminated and (persistent or not kernel.OpenProcess.called)
        members = output._obj
        members.assigned = members.returned = int(present)
        members.pids[0] = descendant
        return True

    def terminate(job, code):
        assert job == 1 and code == 1
        terminated.append(now[0])
        return True

    def advance(delay):
        now[0] += delay

    worker = SimpleNamespace(pid=42, poll=lambda: 0, wait=lambda timeout: 0)
    kernel.QueryInformationJobObject.side_effect = query
    kernel.OpenProcess.return_value = None
    kernel.TerminateJobObject.side_effect = terminate
    canceled = SimpleNamespace(is_set=lambda: False, wait=advance)
    captured = ({"stdout": "", "stderr": ""}, [], SimpleNamespace(is_set=lambda: False))
    with patch.dict(sys.modules, {"_winapi": SimpleNamespace(CreateProcess=Mock())}), \\
         patch.object(ctypes, "WinDLL", return_value=kernel, create=True), \\
         patch.object(ctypes, "get_last_error", return_value=5, create=True), \\
         patch.object(ctypes, "WinError", side_effect=OSError, create=True), \\
         patch.dict(windows_run.__globals__, {
             "start_worker": Mock(return_value=worker),
             "capture_pipes": Mock(return_value=captured),
             "time": SimpleNamespace(monotonic=lambda: now[0], sleep=advance),
         }):
        result = windows_run({"timeoutMs": 1000}, canceled)

    assert result["quiescent"] and result["code"] == 0, result
    assert result["outcome"] == ("surviving-descendants" if persistent else "exit"), result
    if persistent:
        assert kernel.OpenProcess.call_count > 1
        assert terminated == [0.250]
    else:
        kernel.OpenProcess.assert_called_once_with(0x00101000, False, descendant)
        kernel.TerminateJobObject.assert_not_called()
        assert now[0] > 0
    kernel.CloseHandle.assert_called_once_with(1)
`, helper], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

test("native settlement waits for a late leader and drains pipes within separate bounds", () => {
  const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py", import.meta.url));
  const result = spawnSync(supervisorCommand(), ["-I", "-B", "-c", `
import runpy, subprocess, sys
settle = runpy.run_path(sys.argv[1])["settle"]
class Worker:
    code = None
    def wait(self, timeout):
        assert timeout == 2
        raise subprocess.TimeoutExpired("fixture", timeout)
    def poll(self):
        return self.code
class Pipe:
    def __init__(self, worker, drained):
        self.worker, self.drained = worker, drained
    def join(self, timeout):
        assert 0 < timeout <= 2
        self.worker.code = 1
    def is_alive(self):
        return not self.drained
for drained in [True, False]:
    worker = Worker()
    assert settle(worker, lambda _: False, [Pipe(worker, drained)]) == (1, drained)
`, helper], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

test("macOS no-fork supervisor settles only the original child and its capture", () => {
  const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py", import.meta.url));
  const result = spawnSync(supervisorCommand(), ["-I", "-B", "-c", macosOriginalChild, helper], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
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

for (const [behavior, phase] of [["ok", "complete"], ["duplicate", "receipt-invalid"],
  ["checkout", "integrity-failed"], ["packet", "integrity-failed"], ["descendant", "surviving-descendants"],
  ["bare", "receipt-invalid"], ["partial", "invalid-native-output"], ["rate-limited", "upstream-rate-limited"], ["structured-rate", "upstream-rate-limited"]]) {
  test("native synthetic review and offline replay with " + behavior, async (t) => {
    const f = await directFixture(t, behavior);
    const expectedEnvironment = behavior === "ok" ? await checkQualifiedEnvironment(f) : null;
    const prep = behavior === "ok" ? await prepareFixture(f) : await seedPreparedExport(f);
    const check = (await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags));
    assert.equal(check.scope?.invocations, 1, JSON.stringify(check));
    // The macOS production boundary denies process creation before exec.
    // The separate process-group fixture exercises an actual surviving child.
    const expected = process.platform === "darwin" && behavior === "descendant" ? "client-failed" : phase;
    const { verified } = await replayFixture(f, expected);
    if (behavior === "ok") {
      assert.equal(verified.coverage, "whole-file");
      assert.equal(verified.result.verdict, "no_findings");
      const evidence = JSON.parse(await readFile(path.join(f.output, "launch.json"), "utf8")).launches[0];
      assert.equal(evidence.backend, prep.runtime.supervisor.backend);
      assert.equal(evidence.runtime.environmentRootsSha256, expectedEnvironment);
      assert.match(evidence.invocationSha256, /^[a-f0-9]{64}$/);
      for (const field of ["environmentRootsSha256", "provider"]) {
        const tampered = structuredClone(f.expect);
        tampered.runtime[field] = field === "provider" ? "openai" : "0".repeat(64);
        await writeFile(f.file("expect.json"), jsonBytes(tampered));
        assert.match((await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags)).error ?? "", /evidence|provider|differ/i);
      }
      await writeFile(f.file("expect.json"), jsonBytes(f.expect));
      const launchFile = path.join(f.output, "launch.json");
      if (process.platform !== "win32") await chmod(f.output, 0o700);
      await chmod(launchFile, 0o600);
      const tampered = JSON.parse(await readFile(launchFile, "utf8"));
      tampered.launches[0].invocationSha256 = "0".repeat(64);
      await writeFile(launchFile, jsonBytes(tampered));
      await chmod(launchFile, 0o400);
      if (process.platform !== "win32") await chmod(f.output, 0o500);
      assert.match((await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags)).error ?? "", /launch|evidence|differ/i);
    }
    if (behavior === "checkout") assert.equal(await readFile(f.file("workspace/untracked.txt"), "utf8"), "changed bytes!\n");
    if (process.platform === "win32" && behavior === "descendant") {
      const { launches: [{ process: settlement }] } = JSON.parse(await readFile(path.join(f.output, "launch.json"), "utf8"));
      assert.deepEqual(settlement, { code: 0, signal: null, outcome: "surviving-descendants", quiescent: true });
    }
    if (behavior === "partial") {
      const diagnostic = await readFile(path.join(f.output, "stderr.log"), "utf8");
      assert.deepEqual(JSON.parse(diagnostic), { packet: 1, classification: "invalid-native-output", reason: "unassigned-or-partial-read" });
    }
    if (behavior === "rate-limited") {
      const diagnostic = await readFile(path.join(f.output, "stderr.log"), "utf8");
      assert.deepEqual(JSON.parse(diagnostic), { packet: 1, classification: "upstream-rate-limited" });
    }
  });
}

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
        assert.ok(!launch.includes(f.env.HOME) && !launch.includes("fixture-host-login"));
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
test("agy fallback host pin admits only the explicit Opus to Carbon tuple", () => {
  const host = { schemaVersion: 3, reviewer: { client: "agy", model: "claude-opus-5-5-medium" },
    maxBudgetUsd: 2, proofLevel: "receipt-only", authentication: { mode: "native-home", home: path.resolve("/tmp/approved-review-home") },
    fallbackReviewer: { client: "agy", model: "gemini-4-carbon-medium", reasoningEffort: "medium" } };
  assert.equal(directReviewHost(host).fallbackReviewer.model, "gemini-4-carbon-medium");
  assert.throws(() => directReviewHost({ ...host, fallbackReviewer: { ...host.fallbackReviewer, model: "unapproved" } }), /fallback/);
  assert.throws(() => directReviewHost({ ...host, authentication: undefined }), /fallback/);
  assert.throws(() => directReviewHost({ ...host, proofLevel: "whole-file-read" }), /authentication|fallback/);
});

test("strict proof rejects a weaker host pin", { skip: process.platform === "win32" }, async (t) => {
    const proofLevel = "whole-file-read";
    const mismatch = await directFixture(t, "ok", { proofLevel, hostProofLevel: "receipt-only" });
    assert.match((await runFixture(mismatch, "--prepare", ...mismatch.flags, ...mismatch.hostFlags)).error, /Host review proof level differs/);
  });

test("Claude probe checks require parser proof for hidden turns and help for the dollar cap", async (t) => {
  const rejection = {
    "ignored-turns": /--max-turns parser/,
    "unrelated-parser-error": /--max-turns parser did not reject the synthetic invalid value/,
    "missing-dollar-cap": /native help lacks required options: --max-budget-usd/,
  };
  for (const behavior of ["hidden-turns", ...Object.keys(rejection)]) {
    const f = await directFixture(t, behavior, { proofLevel: "receipt-only", authMode: "native-home" });
    const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
    await writeFile(f.file("host.json"), jsonBytes({ ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
    const result = (await runFixture(f, "--probe-check", ...f.hostFlags));
    if (behavior !== "hidden-turns") {
      assert.match(result.error, rejection[behavior]);
      continue;
    }
    assert.equal(result.runtime?.version, "2.1.332", JSON.stringify(result));
    const candidateHelp = reviewerHelp(host.reviewer, result.runtime.version, host.proofLevel);
    const turnCapParser = {
      args: ["--max-turns", "SYNTHETIC_NONINTEGER", "--version"], code: 1,
      diagnostic: "error: option '--max-turns <turns>' argument 'SYNTHETIC_NONINTEGER' is invalid. Expected an integer.",
    };
    assert.equal(result.runtime.capabilitySha256, hash(jsonBytes({ ...candidateHelp, turnCapParser })));
    await writeFile(f.file("host.json"), jsonBytes(host));
    const prep = await prepareFixture(f);
    assert.equal(prep.runtime.capabilitySha256, hash(jsonBytes(candidateHelp)));
    await qualifyFixture(f, prep);
    const { verified } = await replayFixture(f, "complete");
    assert.equal(verified.proofComplete, true);
  }
});

test("single authorized smoke probe reserves finite cost and seals only synthetic compatibility",
  { skip: process.platform === "win32" }, async (t) => {
    const f = await directFixture(t, "hidden-turns", { proofLevel: "receipt-only" });
    const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
    const probeHost = { ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 };
    await writeFile(f.file("host.json"), jsonBytes(probeHost));
    const { explicitRuntimeSha256, ...pin } = (await runFixture(f, "--probe-check", ...f.hostFlags));
    assert.match(explicitRuntimeSha256, /^[a-f0-9]{64}$/);
    await writeFile(f.file("expect.json"), jsonBytes(pin));
    const args = ["--probe", ...f.hostFlags, "--expect", f.file("expect.json"), ...f.admissionFlags, ...f.evidenceFlags];
    assert.match((await runFixture(f, ...args)).error, /probe grant/);
    const grant = { schemaVersion: 1, kind: "standalone-review-probe", reference: "fixture standalone grant", verified: true,
      runs: 1, configurationSha256: pin.configurationSha256, upperUsdMicros: 10000, explicitRuntimeSha256, ledger: f.file("ledger") };
    await writeFile(f.file("admission.json"), jsonBytes(grant));
    const result = (await runFixture(f, ...args));
    assert.equal(result.compatible, true, JSON.stringify(result));
    assert.equal(result.settled, true);
    assert.equal(result.qualification, false);
    assert.equal(result.deliveryAccepted, false);
    assert.equal(hash(await readFile(f.file("output/result.json"))), result.resultSha256);
    const retry = [...args.slice(0, -1), f.file("retry")];
    assert.match((await runFixture(f, ...retry)).error, /already consumed/);
    const unsafeHost = { ...probeHost, maxBudgetUsd: 0.02 };
    await writeFile(f.file("host.json"), jsonBytes(unsafeHost));
    assert.match((await runFixture(f, "--probe-check", ...f.hostFlags)).error, /bounds/);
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

async function qualifyFixture(f, prep) {
  const filename = f.file("admission.json");
  const admission = JSON.parse(await readFile(filename, "utf8"));
  const nativeQualification = { schemaVersion: 1, kind: "native-reviewer-qualification", reference: "fixture-qualification",
    accountReference: "fixture-account", verified: true, runtimeSha256: hash(jsonBytes(prep.runtime)),
    configurationSha256: f.expect.configurationSha256, proofLevel: prep.proofLevel };
  await writeFile(filename, jsonBytes({ ...admission, nativeQualification }));
}

test("Claude OAuth keeps paired whole-file reads with conflicting ambient credential variables", async (t) => {
  const f = await directFixture(t, "ok", { proofLevel: "whole-file-read", authMode: "native-home" });
  const prep = await prepareFixture(f);
  assert.match((await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags)).error, /reviewer qualification/);
  await qualifyFixture(f, prep);
  const { verified } = await replayFixture(f, "complete");
  assert.equal(verified.coverage, "whole-file");
  const launch = await readFile(f.file("output/launch.json"), "utf8");
  assert.ok(!launch.includes(f.file("approved-login")) && !launch.includes("fixture-only"));
});

test("candidate preflight protects all registered worktrees while allowing a trusted ancestor HOME", async (t) => {
  const f = await directFixture(t, "ok", { proofLevel: "whole-file-read" });
  const linked = f.file("linked checkout");
  const sibling = f.file("sibling checkout");
  const auth = path.join(sibling, "auth");
  const exported = path.join(sibling, "export");
  const output = path.join(sibling, "output");
  for (const checkout of [linked, sibling]) f.git("worktree", "add", "--detach", checkout, f.request.snapshot.target);
  f.git("worktree", "lock", "--reason", "Fixture lock\nworktree is part of this reason", sibling);
  await writeFile(path.join(linked, "gate.txt"), await readFile(path.join(f.workspace, "gate.txt")));
  await mkdir(auth, { mode: 0o700 });
  f.request.worker.evidenceRoots = [output];
  f.env.HOME = f.env.USERPROFILE = auth;

  for (const workspace of [f.workspace, linked]) {
    f.request.worker.identity.workspace = workspace;
    const request = jsonBytes(f.request);
    await writeFile(f.file("request.json"), request);
    f.expect.requestSha256 = hash(request);
    await writeFile(f.file("expect.json"), jsonBytes(f.expect));
    const { error } = (await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags));
    assert.match(error ?? "", /authentication home overlaps a protected review path/);
    assert.ok(!error.includes(auth));
  }

  f.env.HOME = f.env.USERPROFILE = f.root;
  const exportAttempt = (await runFixture(f, "--prepare", ...f.flags.slice(0, -1), exported, ...f.hostFlags));
  assert.match(exportAttempt.error ?? "", /Export overlaps a Git worktree or common directory/);
  await assert.rejects(lstat(exported), { code: "ENOENT" });

  const prepared = await prepareFixture(f);
  assert.match(prepared.exportSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prepared));
  const admissionFile = f.file("admission.json");
  const admission = JSON.parse(await readFile(admissionFile, "utf8"));
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  await writeFile(admissionFile, jsonBytes(admission));
  const checked = (await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags));
  assert.equal(checked.exportSha256, prepared.exportSha256, JSON.stringify(checked));

  const outputAttempt = (await runFixture(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, "--output", output));
  assert.match(outputAttempt.error ?? "", /Direct-CLI output overlaps protected host or review paths/);
  await assert.rejects(lstat(output), { code: "ENOENT" });
});

test("native packet rechecks authentication home trust immediately before launch", { skip: process.platform === "win32" }, async (t) => {
  const f = await directFixture(t, "ok", { authMode: "native-home", proofLevel: "whole-file-read" });
  const { runtime } = await prepareFixture(f);
  const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"), "utf8")));
  const executable = resolveInstalledExecutable("claude", { searchPath: f.env.PATH });
  const python = supervisorCommand();
  const prepared = await buildExport(f.request);
  const { launch } = await runDirectPacket({ request: f.request, expect: { ...f.expect, runtime }, prepared, config,
    executable, python, excluded: [f.workspace, f.output], index: 0, session, prompt: "Synthetic fixture", probe: true,
    begin() {
      chmodSync(config.authentication.home, 0o777);
      return config.timeoutMs;
    } });
  assert.equal(launch.process.outcome, "not-started");
  assert.equal(launch.diagnostic, "preflight-failed");
});

test("fallback checks the primary postflight before provider launch", { skip: process.platform === "win32" }, async (t) => {
  const f = await directFixture(t, "ok", { authMode: "native-home", proofLevel: "whole-file-read" });
  const { runtime } = await prepareFixture(f);
  const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"), "utf8")));
  const executable = resolveInstalledExecutable("claude", { searchPath: f.env.PATH });
  const python = supervisorCommand();
  const prepared = await buildExport(f.request);
  const { launch } = await runDirectPacket({ request: f.request, expect: { ...f.expect, runtime }, prepared, config,
    executable, python, excluded: [f.workspace, f.output], index: 0, session, prompt: "Synthetic fixture", probe: true,
    expectedBefore: { head: "different" }, begin: () => config.timeoutMs });
  assert.equal(launch.process.outcome, "not-started");
  assert.equal(launch.diagnostic, "integrity-failed");
});

test("synthetic Grok discovery is isolated from a profile above temp", async (t) => {
  const profile = makePrivateTempDir("grok-profile-", t);
  const temp = path.join(profile, "temp");
  await Promise.all([mkdir(temp), mkdir(path.join(profile, ".grok"))]);
  await t.test("the probe ignores the parent profile and rejects configuration inside the fixture", async (fixtureTest) => {
    const f = await directFixture(fixtureTest, "ok", { client: "grok", proofLevel: "receipt-only", tempParent: temp });
    assert.equal(path.dirname(f.root), temp);
    const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
    await writeFile(f.file("host.json"), jsonBytes({ ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
    const args = ["--probe-check", ...f.hostFlags];
    const result = await runFixture(f, ...args);
    assert.match(result.explicitRuntimeSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(result));
    await mkdir(f.file(".grok"));
    assert.match((await runFixture(f, ...args)).error ?? "", /unmanaged configuration source/);
  });
});

test("Grok Level 1 pins both auth routes and exact parallel packet settings", async (t) => {
  for (const [authMode, concurrency] of [["native-home", 2], ["xai-api-key", 3]]) {
    const f = await directFixture(t, "ok", { client: "grok", proofLevel: "receipt-only", count: 3, concurrency, authMode });
    const prep = await prepareFixture(f);
    assert.equal(prep.runtime.packetConcurrency, concurrency);
    await qualifyFixture(f, prep);
    const { verified } = await replayFixture(f, "complete");
    assert.equal(verified.coverage, "receipt-only");
    assert.equal(new Set(verified.sessions).size, 3);
    const launch = await readFile(f.file("output/launch.json"), "utf8");
    assert.ok(!launch.includes(f.file("approved-login")) && !launch.includes("fixture-only"));
  }
});

test("credential-free probe checks and single-run synthetic probes use exact external cost proof", async (t) => {
  for (const client of ["grok", "codex", "pi"]) {
    const f = await directFixture(t, "ok", { client, proofLevel: "receipt-only" });
    const host = JSON.parse(await readFile(f.file("host.json"), "utf8"));
    await writeFile(f.file("host.json"), jsonBytes({ ...host, maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
    const { explicitRuntimeSha256, ...pin } = (await runFixture(f, "--probe-check", ...f.hostFlags));
    assert.match(explicitRuntimeSha256, /^[a-f0-9]{64}$/);
    assert.equal(pin.costControl, "external-bound-required");
    assert.equal(pin.outerTimeoutMs, 30_000);
    await writeFile(f.file("expect.json"), jsonBytes(pin));
    const args = ["--probe", ...f.hostFlags, "--expect", f.file("expect.json"), ...f.admissionFlags, ...f.evidenceFlags];
    const grant = { schemaVersion: 1, kind: "standalone-review-probe", reference: "fixture-single-run", verified: true,
      runs: 1, configurationSha256: pin.configurationSha256, upperUsdMicros: 10000, explicitRuntimeSha256, ledger: f.file("ledger") };
    await writeFile(f.file("admission.json"), jsonBytes(grant));
    assert.match((await runFixture(f, ...args)).error, /cost control/);
    const costControl = { class: "provider-side-limit", reference: "separate-cost-proof", verified: true,
      explicitRuntimeSha256, upperUsdMicros: 10000, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
    await writeFile(f.file("admission.json"), jsonBytes({ ...grant, costControl: { ...costControl, upperUsdMicros: 10001 } }));
    assert.match((await runFixture(f, ...args)).error, /external probe cost control/);
    await writeFile(f.file("admission.json"), jsonBytes({ ...grant, costControl }));
    const result = (await runFixture(f, ...args));
    assert.equal(result.compatible, true, JSON.stringify(result));
    assert.equal(result.costControl, "provider-side-limit");
    assert.equal(result.settled, true);
    assert.equal(result.qualification, false);
    assert.equal(result.deliveryAccepted, false);
    assert.match((await runFixture(f, ...args.slice(0, -1), f.file("retry"))).error, /already consumed/);
    await writeFile(f.file("host.json"), jsonBytes({ ...host, proofLevel: "whole-file-read", maxBudgetUsd: 0.01, runTimeoutMs: 3000 }));
    assert.match((await runFixture(f, "--probe-check", ...f.hostFlags)).error, /eligible reviewer and proof level/);
  }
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
