import { fixtureTest as test } from "./test-shards.mjs";
import assert from "node:assert/strict";
import * as parsers from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs";
import * as inputs from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import * as receipts from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import * as audit from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-stream-audit.mjs";
import * as adapters from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { launchWorktreeReview } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs";
import * as supervisor from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import * as preflight from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import * as runtime from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs";
import { directPacketPrompt } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs";
import childProcess, { spawnSync } from "node:child_process";
import { EventEmitter, once } from "node:events";
import fs, { chmodSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { chmod, copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { directAdapter, directReviewHost, invocation, staticAgyArgv, reviewerEnvironmentDigest, reviewerEnvironmentRoots, reviewerHelp } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { checkReviewSpend, ledgerIdentity } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs";
import { readLowTouchPolicy } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs";
import { resolveInstalledExecutable } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { observeSupervisor, superviseReview, supervisorCommand, supervisorScriptPath } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { observeDirectRuntime, runDirectPacket } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs";
import { buildExport, hash, jsonBytes } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { directFixture, macosOriginalChild, session, windowsDescendant } from "./review-direct-fixture.mjs";
import { makePrivateTempDir, withFixtureTempDir } from "./helpers/private-temp.mjs";
import { reviewFixtureCommand } from "./review-command-fixture.mjs";
import { grokHelp, runFixture, prepareFixture, seedPreparedExport, replayFixture, qualifyFixture } from "./review-direct-cli-fixture.mjs";

async function packageFixture(t, binary) {
  const home = makePrivateTempDir("review-profile-", t);
  const original = process.env.HOME;
  process.env.HOME = home;
  t.after(() => {
    if (original === undefined) delete process.env.HOME;
    else process.env.HOME = original;
  });
  const profile = path.join(home, ".codex");
  const bin = path.join(profile, "packages", "standalone", "release", "bin");
  const link = path.join(home, ".local", "bin");
  const workspace = path.join(home, "checkout");
  const gitDir = path.join(workspace, ".git");
  for (const dir of [link, bin, gitDir, path.join(profile, "sessions"), path.join(home, ".claude"), path.join(home, ".ssh")]) {
    await mkdir(dir, { recursive: true, mode: 0o700 });
  }
  for (const file of [".codex/auth.json", ".codex/config.toml", ".codex/sessions/log", ".claude/settings.json",
    ".ssh/config", ".codex/packages/other", "checkout/.git/HEAD", "checkout/.git/config"]) {
    await writeFile(path.join(home, file), "synthetic");
  }
  const codex = path.join(bin, "codex");
  const reviewer = path.join(bin, "claude");
  await writeFile(reviewer, `#!/bin/sh
for file in ../.ssh/config ../.claude/settings.json ../.codex/auth.json ../.codex/config.toml ../.codex/sessions/log; do
  if test -r "$file"; then exit 1; fi
done
printf synthetic-review
`, { mode: 0o700 });
  if (binary) await copyFile(binary, codex);
  else await writeFile(codex, "fixture", { mode: 0o700 });
  await writeFile(path.join(bin, "private"), "synthetic");
  await fs.promises.symlink(codex, path.join(link, "codex"));
  const launch = (searchPath, supervise) => launchWorktreeReview({
    workspace, gitDir, common: gitDir, gitArgs: [], session, prompt: "synthetic",
    settings: { client: "claude", model: "claude-opus-5-5", timeoutMs: 10000 },
  }, {
    resolveExecutable: (name, options) => resolveInstalledExecutable(name, {
      ...options, searchPath: name === "git" ? "/usr/bin" : name === "claude" ? bin : searchPath,
    }),
    hostEnv: { ANTHROPIC_API_KEY: "synthetic-only" }, supervise,
  });
  return { home, profile, bin, link, codex, reviewer, launch };
}

test("package sandbox grants only resolved files for direct and PATH symlink installs", async t => {
  if (process.platform !== "linux") return t.skip("POSIX Linux executable fixture");
  const { home, profile, bin, link, codex, reviewer, launch } = await packageFixture(t);
  for (const searchPath of [bin, link]) {
    await launch(searchPath, async (_, invocation) => {
      const { probe } = JSON.parse(await readFile(invocation.args.at(-1)));
      if (probe) {
        assert.equal(invocation.executable, codex);
        const config = await readFile(path.join(invocation.env.CODEX_HOME, "config.toml"), "utf8");
        assert.deepEqual(config.split("\n").filter(line => line.includes(profile)).sort(),
          [reviewer, codex].map(file => JSON.stringify(file) + ' = "read"'));
        assert.deepEqual(probe.profiles, [path.join(home, ".claude"), path.join(home, ".ssh")]);
        assert.deepEqual(probe.boundedProfiles, [{ profile, stub: "packages", siblings: [
          ...["auth.json", "config.toml", "sessions"].map(name => path.join(profile, name)),
          path.join(bin, "private"), path.join(profile, "packages", "other"),
        ] }]);
      }
      return { outcome: "exit", code: 0, quiescent: true, stdout: Buffer.from("review-sandbox-verified") };
    });
  }
  const alias = path.join(link, "codex");
  for (const dir of [profile, path.join(home, ".ssh"), path.join(home, ".claude")]) {
    const target = path.join(dir, "codex");
    await writeFile(target, "synthetic", { mode: 0o700 });
    await fs.promises.unlink(alias);
    await fs.promises.symlink(target, alias);
    await assert.rejects(launch(link, assert.fail), /overlap the operator/);
  }
  await fs.promises.link(codex, path.join(profile, "alias"));
  await assert.rejects(launch(bin, assert.fail), /Unsafe review package executable/);
});

test("package sandbox rejects profile symlinks and unsafe executable paths before supervision", async t => {
  if (process.platform !== "linux") return t.skip("POSIX Linux executable fixture");
  const { home, profile, bin, launch } = await packageFixture(t);
  const decoy = path.join(home, "decoy");
  for (const dir of [profile, path.join(home, ".claude"), path.join(home, ".ssh")]) {
    // Keep both executables resolvable even when .codex is the alias.
    await fs.promises.rename(dir, decoy);
    await fs.promises.symlink(decoy, dir);
    try {
      await assert.rejects(launch(bin, assert.fail), /Unsafe review profile alias/);
    } finally {
      await fs.promises.unlink(dir);
      await fs.promises.rename(decoy, dir);
    }
  }
  for (const component of ["stand[1]", "stand*", "sessions", "auth.json", "config.toml"]) {
    const unsafeBin = path.join(profile, "packages", component);
    await mkdir(unsafeBin);
    await writeFile(path.join(unsafeBin, "codex"), "fixture", { mode: 0o700 });
    await assert.rejects(launch(unsafeBin, assert.fail), /Unsafe review package executable/, component);
  }
});

test("bounded sandbox rejects extra entries and readable siblings even with a denied listing", async t => {
  const root = makePrivateTempDir("bounded-probe-", t);
  const launcher = path.join(root, "launch.mjs");
  const request = path.join(root, "request.json");
  const profile = path.join(root, ".codex");
  const auth = path.join(profile, "auth.json");
  await mkdir(path.join(profile, "packages"), { recursive: true });
  await writeFile(launcher, supervisor.launchSource);
  await writeFile(request, JSON.stringify({ probe: {
    writes: [], creates: [], outside: path.join(root, "absent"), profiles: [],
    boundedProfiles: [{ profile, stub: "packages", siblings: [auth] }],
  } }));
  const run = (...args) => spawnSync(process.execPath, [...args, launcher, request], { encoding: "utf8" });
  assert.equal(run().stdout, "review-sandbox-verified");
  await mkdir(path.join(profile, "extra"));
  assert.match(run().stderr, /Sandbox allowed a prohibited operation/);
  await writeFile(auth, "synthetic");
  const shim = `import fs from "node:fs";
    import { syncBuiltinESMExports } from "node:module";
    const list = fs.readdirSync;
    fs.readdirSync = (file, ...args) => {
      if (file === ${JSON.stringify(profile)}) throw Object.assign(new Error(), { code: "EACCES" });
      return list(file, ...args);
    };
    syncBuiltinESMExports();`;
  assert.match(run("--import", "data:text/javascript;base64," + Buffer.from(shim).toString("base64")).stderr,
    /Sandbox allowed a prohibited operation/);
});

test("live Linux package sandbox verifies profile isolation with Codex and bwrap", async t => {
  if (process.platform !== "linux") return t.skip("Linux bwrap only, native Windows runs in CI");
  let binary;
  try {
    binary = resolveInstalledExecutable("codex");
    resolveInstalledExecutable("bwrap");
  } catch {
    return t.skip("Requires trusted native codex and bwrap");
  }
  const { launch, link } = await packageFixture(t, binary);
  const result = await launch(link, async (python, invocation, options) => {
    const response = await superviseReview(python, invocation, options);
    assert.equal(response.code, 0, response.stderr.toString());
    if (!invocation.input) assert.equal(response.stdout.toString(), "review-sandbox-verified");
    return response;
  });
  assert.equal(result.stdout.toString(), "synthetic-review");
  t.diagnostic("Live Linux codex sandbox / bwrap ran without skipping: review-sandbox-verified. Native Windows runs in CI.");
});

test("Git root rejects changed or oversized configs, symlinks and directories", async t => {
  const root = makePrivateTempDir("git-config-", t);
  const common = path.join(root, ".git");
  const objects = path.join(common, "objects");
  const config = path.join(common, "config");
  await mkdir(objects, { recursive: true });
  const paths = ["info/grafts", "objects/info/alternates", "objects/info/http-alternates"];
  const identity = [root, common, common, objects, ...paths.map(name => path.join(common, name)), "sha1", ""];
  const verify = () => inputs.verifiedGitRoot(root, (_, command) =>
    Buffer.from(command === "rev-parse" ? identity.join("\n") : ""));
  await verify();
  await writeFile(config, "[core]\n\tbare = false\n");
  await verify();
  const { readSync } = fs;
  const read = t.mock.method(fs, "readSync", (...args) => {
    const count = readSync(...args);
    fs.appendFileSync(config, "# changed\n");
    return count;
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(verify(), /Git config changed/);
  } finally {
    read.mock.restore();
    syncBuiltinESMExports();
  }
  await writeFile(config, Buffer.alloc(1024 * 1024));
  await verify();
  await writeFile(config, Buffer.alloc(1024 * 1024 + 1));
  await assert.rejects(verify(), /Git config exceeds/);
  fs.unlinkSync(config);
  if (process.platform !== "win32") {
    const target = path.join(root, "target");
    await writeFile(target, "");
    fs.symlinkSync(target, config);
    await assert.rejects(verify(), /Expected a regular Git config/);
    fs.unlinkSync(config);
  }
  await mkdir(config);
  await assert.rejects(verify(), /Expected a regular Git config/);
});

test("diff cache declines unsafe marker and commondir before attribute checks", async t => {
  const root = makePrivateTempDir("diff-store-", t);
  const dir = path.join(root, "store");
  await mkdir(dir);
  const header = Buffer.alloc(12);
  header.write("DIRC");
  header.writeUInt32BE(2, 4);
  await writeFile(path.join(dir, "index"), Buffer.concat([header, createHash("sha1").update(header).digest()]));
  const marker = path.join(root, ".git");
  await writeFile(marker, "gitdir: store\n");
  function check(eligible) {
    const calls = [];
    const result = supervisor.reviewDiff(root, ["diff"], "a".repeat(40), "b".repeat(40),
      new Map(), new Map([["file", { oid: "new" }]]), () => "store", (_, command) => {
        calls.push(command);
        return Buffer.from(command === "diff" ? "fresh" : "");
      });
    assert.equal(result.toString(), "fresh");
    assert.deepEqual(calls, eligible ? ["check-attr", "diff", "check-attr"] : ["diff"]);
  }
  check(true);
  for (const [file, text] of [[marker, "gitdir: store"], [path.join(dir, "commondir"), "."]]) {
    await writeFile(file, text);
    check(true);
    const stat = fs.lstatSync;
    for (const type of ["link", "special", "replaced"]) {
      let seen = false;
      const mock = t.mock.method(fs, "lstatSync", (name, options) => {
        const info = stat(name, options);
        if (name === file) {
          if (type === "link") info.isSymbolicLink = () => true;
          if (type === "special") info.isFile = () => false;
          if (type === "replaced" && options?.bigint) {
            if (seen) info.ino += 1n;
            seen = true;
          }
        }
        return info;
      });
      syncBuiltinESMExports();
      try { check(false); }
      finally {
        mock.mock.restore();
        syncBuiltinESMExports();
      }
    }
    await writeFile(file, text.padEnd(65537));
    check(false);
    await writeFile(file, text);
  }
});

test("native report evidence and model binding retain the original exports", () => {
  assert.strictEqual(audit.evidenceForReport, parsers.evidenceForReport);
  assert.strictEqual(audit.boundModel, parsers.boundModel);
  const observed = { nativeSession: "s1", model: "model", provider: "vendor", answer: "accepted" };
  assert.deepEqual(parsers.evidenceForReport("codex-json", observed), [
    { type: "thread.started", thread_id: "s1" },
    { type: "item.completed", item: { type: "agent_message", text: "accepted" } },
    { type: "turn.completed" },
  ]);
  assert.equal(parsers.evidenceForReport("unknown", observed), undefined);
  assert.equal(parsers.boundModel(observed, "vendor/model"), true);
  assert.equal(parsers.boundModel(observed, "other/model"), false);
});

test("review Git parsers preserve rename paths and reject mismatched inventories", () => {
  for (const name of ["bytesIn", "cacheableGit", "changedPathsBetween", "exportable", "exportPath",
    "parseReviewDiff", "parseReviewTree", "parseWorktreeRoots", "reviewDiffFilters", "reviewManifest"]) {
    assert.strictEqual(inputs[name], parsers[name]);
  }
  const entry = "100644 blob " + "a".repeat(40) + "\t";
  const before = parsers.parseReviewTree([entry + "old"], false, []);
  const after = parsers.parseReviewTree([entry + "new"], false, []);
  const raw = [":100644 100644 a b R100", "old", "new", ""];
  assert.deepEqual(parsers.parseReviewDiff(raw, before, after), [
    { status: "R", before: "old", after: "new", paths: ["base/old", "target/new"] },
  ]);
  assert.throws(() => parsers.parseReviewDiff(raw, before, before), /Diff tree mismatch/);
  assert.throws(() => parsers.parseReviewTree([entry + "old", entry + "old"], false, []), /Duplicate Git review path/);
  assert.throws(() => parsers.parseWorktreeRoots("root", "common", "worktree bad", false), /Invalid Git worktree listing/);
  assert.equal(parsers.cacheableGit(["rev-parse", "--verify", "HEAD"]), false);
  assert.deepEqual(parsers.changedPathsBetween(before, after), ["old", "new"]);
  assert.deepEqual(parsers.reviewDiffFilters(before, after, "sample"), []);
});

test("manifest acceptance stays within the assigned packet", () => {
  const request = { mode: "candidate", fileAcceptance: [{ packet: 1, path: "new" }] };
  const packets = [{ paths: ["target/new"], units: [] }];
  const files = new Map([["target/new", Buffer.from("data")]]);
  assert.equal(parsers.reviewManifest(request, files, packets, [], false).manifest.files[0].bytes, 4);
  request.fileAcceptance[0].packet = 2;
  assert.throws(() => parsers.reviewManifest(request, files, packets, [], false), /outside its packet/);
});

test("receipts use the adapter's closed diagnostic vocabulary", () => {
  assert.strictEqual(receipts.nativeOutputReasons, adapters.nativeOutputReasons);
  assert.strictEqual(receipts.classifyNativeOutputError, adapters.classifyNativeOutputError);
  assert.equal(adapters.classifyNativeOutputError(new Error("Unexpected native Read")), "unassigned-or-partial-read");
  assert.equal(adapters.classifyNativeOutputError(null), "stream-schema");
});

test("native stream entry points share audit and session-bound telemetry checks", () => {
  for (const name of ["codexThread", "nonnegativeInteger", "extractCostTelemetry", "extractTokenTelemetry"]) {
    assert.strictEqual(audit[name], parsers[name]);
  }
  for (const name of ["auditClaudeStream", "auditPiStream"]) {
    assert.equal(adapters[name], audit[name]);
    assert.equal(preflight[name], audit[name]);
  }
  for (const name of ["extractCostTelemetry", "extractTokenTelemetry"]) {
    assert.equal(adapters[name], audit[name]);
    assert.equal(runtime[name], audit[name]);
  }
  assert.equal(supervisor.auditClaudeStream, audit.auditClaudeStream);
  assert.equal(supervisor.reviewAnswer, audit.reviewAnswer);
  const bytes = jsonBytes({ type: "result", session_id: "native", total_cost_usd: 0.125,
    usage: { input_tokens: 3, output_tokens: 2 } });
  assert.deepEqual(audit.extractCostTelemetry(bytes, "claude-read", 1, "native"), { state: "present", usdMicros: 125000 });
  assert.equal(parsers.extractCostTelemetry(bytes, "claude-read", 1, "other").state, "malformed");
  assert.equal(parsers.extractTokenTelemetry(bytes, "claude-read", "native").state, "present");
  assert.equal(audit.extractTokenTelemetry(bytes, "claude-read", "other").state, "malformed");
});

const supervisorFixture = supervisorScriptPath(fileURLToPath(new URL(
  "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py", import.meta.url)));

test("qualified static AgY streams large approved prompts within a fixed argv bound", () => {
  const reviewer = { client: "agy", model: "claude-opus-5-5-medium", reasoningEffort: "medium", timeoutMs: 1000 };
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
    "--settings", settings, "--input-format", "stream-json", "--output-format", "stream-json",
    "--continue=false", "--conversation=", "--effort", "medium"]);
  const large = prompt + "α".repeat(70000);
  const largeArgs = staticAgyArgv({ ...input, prompt: large, qualification: {
    ...qualification, promptSha256: hash(Buffer.from(large)) } });
  assert.deepEqual(largeArgs, staticAgyArgv(input));
  const command = invocation({ config, prompt: large, files: new Map(), cwd: "packet", session: sessionId,
    environmentRootsSha256: "a".repeat(64) });
  const result = spawnSync(process.execPath, ["-e", 'process.stdout.write(require("fs").readFileSync(0))', "--", ...command.args],
    { input: command.input, encoding: "utf8", shell: false });
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), { event: "user", message: { content: large +
    "\n\nAssigned files encoded as JSON data:\n[]" } });
  assert.deepEqual(command.args.slice(command.args.indexOf("--effort"), command.args.indexOf("--effort") + 2), ["--effort", "medium"]);
  assert.ok(command.args.includes("--continue=false") && command.args.includes("--conversation="));
  assert.ok(!command.args.includes("--mode") && !command.args.some(arg => arg.startsWith("--print=")));
  assert.throws(() => staticAgyArgv({ ...input, prompt: "different" }), /prompt approval/);
  assert.throws(() => staticAgyArgv({ ...input, qualification: { ...qualification, commandStarted: true } }), /not verified/);
  assert.throws(() => staticAgyArgv({ ...input, qualification: { ...qualification, maxCommandLine: 32 } }),
    /qualified command-line bound/);

  const request = { mode: "candidate", session: sessionId, snapshot: { target: "a".repeat(40) } };
  const name = "target/file.txt";
  const prepared = { manifest: { files: [{ name }], packets: [{ paths: [name] }] },
    files: new Map([[name, Buffer.from("body")]]) };
  const instructions = directPacketPrompt(request, request.snapshot, prepared, 0, sessionId, reviewer, undefined, config.proofLevel);
  const packet = instructions + "\n\nAssigned files encoded as JSON data:\n" + JSON.stringify([{ name, text: "body" }]);
  const { promptSha256, ...denial } = qualification;
  const check = packets => runtime.checkStaticAgyPackets({ request, prepared, config, executable, settings,
    qualification: { ...denial, packets } });
  assert.doesNotThrow(() => check([hash(Buffer.from(packet))]));
  assert.throws(() => check([]), /exact packet inventory/);
  assert.throws(() => check([promptSha256]), /prompt approval/);
});

test("second opinion host rejects family aliases, unsupported clients and inherited overrides", () => {
  const host = { schemaVersion: 4, proofLevel: "receipt-only", reviewer: { client: "claude", model: "claude-opus-5-5" } };
  const pair = secondOpinionReviewer => directReviewHost({ ...host, secondOpinionReviewer });
  const agy = { client: "agy", model: "gemini-4-carbon-medium" };
  assert.equal(pair(agy).secondOpinionReviewer.reviewer.model, agy.model);
  for (const bad of [{ client: "pi", model: "gpt-5" }, { ...agy, model: "claude-opus-5-5-medium" },
    { ...agy, model: "unknown" }, { ...agy, timeoutMs: 2000 }, { ...agy, authentication: null }]) {
    assert.throws(() => pair(bad));
  }
  assert.throws(() => adapters.checkReviewFamilies(host.reviewer, agy, "google"), /independent/);
  assert.throws(() => adapters.checkReviewFamilies(host.reviewer, agy, "anthropic"), /independent/);
});

test("cancellation after primary capture settles an incomplete second opinion", async t => {
  if (process.platform === "win32") return t.skip("POSIX fixture records stdin");
  const proofLevel = "receipt-only";
  const f = await directFixture(t, "paired-ok", { proofLevel });
  const second = await directFixture(t, "paired-ok", { proofLevel, client: "codex" });
  f.env.PATH = second.file("bin") + path.delimiter + f.env.PATH;
  const host = JSON.parse(await readFile(f.file("host.json")));
  host.secondOpinionReviewer = { client: "codex", model: "gpt-5" };
  f.request.implementerFamily = "google";
  const admission = JSON.parse(await readFile(f.file("admission.json")));
  admission.configurationSha256 = f.expect.configurationSha256 = hash(jsonBytes(host));
  admission.phaseGrant.requestSha256 = f.expect.requestSha256 = hash(jsonBytes(f.request));
  admission.nativeQualifications = [null, null];
  for (const [name, data] of Object.entries({ host, request: f.request, expect: f.expect, admission })) {
    await writeFile(f.file(name + ".json"), jsonBytes(data));
  }
  await prepareFixture(f);

  // Invoke only the review's signal handler at the boundary between the two launches.
  const prior = new Set(process.listeners("SIGTERM"));
  const open = fs.promises.open;
  const hook = t.mock.method(fs.promises, "open", async (file, ...args) => {
    if (file === path.join(f.output, "raw", "1.jsonl")) {
      hook.mock.restore();
      syncBuiltinESMExports();
      const handlers = process.listeners("SIGTERM").filter(handler => !prior.has(handler));
      assert.equal(handlers.length, 1);
      handlers[0]();
    }
    return open(file, ...args);
  });
  syncBuiltinESMExports();
  try {
    const { launch } = await replayFixture(f, "incomplete-packets");
    assert.equal(launch.settled, true);
    assert.equal(fs.existsSync(second.file("captured-prompt")), false);
    const evidence = JSON.parse(await readFile(path.join(f.output, "launch.json")));
    assert.equal(evidence.launches.length, 1);
    assert.equal(evidence.launches[0].secondOpinion, undefined);
    await readFile(path.join(f.output, "result.json"));
    assert.equal(hash(await readFile(path.join(f.output, "status.json"))), launch.statusSha256);
    const ledger = path.join(f.file("ledger"), f.request.worker.identity.change);
    const entry = (await readdir(ledger)).find(name => name.startsWith("settlement-"));
    assert.equal(JSON.parse(await readFile(path.join(ledger, entry))).statusSha256, launch.statusSha256);
    assert.ok(!(await readdir(f.file("ledger"))).some(name => name.startsWith(".direct-review-")));
  } finally {
    hook.mock.restore();
    syncBuiltinESMExports();
  }
});

test("Claude and AgY require ordered native proof and derive the approved second prompt", async t => {
  if (process.platform === "win32") return t.skip("POSIX fixture records stdin");
  const opts = { proofLevel: "receipt-only", authMode: "native-home" };
  const f = await directFixture(t, "paired-local-findings", opts);
  const agy = await directFixture(t, "paired-ok", { ...opts, client: "agy" });
  f.env.PATH = agy.file("bin") + path.delimiter + f.env.PATH;
  const read = async name => JSON.parse(await readFile(f.file(name + ".json")));
  const save = (name, data) => writeFile(f.file(name + ".json"), jsonBytes(data), { mode: 0o600 });
  const host = await read("host");
  const authentication = { mode: "native-home", home: agy.file("approved-login") };
  host.secondOpinionReviewer = { client: "agy", model: "gemini-4-carbon-medium", authentication };
  const config = adapters.secondConfig(directReviewHost(host));
  f.request.implementerFamily = "openai";
  f.expect.requestSha256 = hash(jsonBytes(f.request));
  const configurationSha256 = f.expect.configurationSha256 = hash(jsonBytes(host));
  await save("host", host);
  await save("request", f.request);
  await save("expect", f.expect);
  for (const flags of [["--probe-check"], ["--probe", "--expect", f.file("expect.json"), ...f.admissionFlags, ...f.evidenceFlags]]) {
    assert.match((await runFixture(f, ...flags, ...f.hostFlags)).error, /do not support probes/);
  }
  const initial = await prepareFixture(f);
  const second = initial.secondOpinionRuntime;
  assert.equal(second.client, "agy");
  assert.equal(initial.staticAgyQualifications, undefined);
  const unqualified = await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags);
  assert.match(unqualified.error, /static AgY stage inventory/);
  const blocked = await runFixture(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags);
  assert.match(blocked.error, /static AgY stage inventory/);
  assert.equal(fs.existsSync(f.output), false);
  f.flags = f.flags.map(arg => arg === f.file("export") ? f.file("qualified-export") : arg);
  const prepared = await buildExport(f.request);
  const sid = "581c69c2-a53c-4c0d-bf5d-96c3ff80e70c";
  const prompt = directPacketPrompt(f.request, receipts.receiptContext(f.request, prepared), prepared,
    0, sid, config.reviewer, config.maxBudgetUsd, opts.proofLevel);
  const command = invocation({ config, session: sid, prompt, files: receipts.packetBytes(prepared, 0), cwd: "packet" });
  const historical = invocation({ config, session: sid, prompt, files: receipts.packetBytes(prepared, 0),
    cwd: "packet", packetVersion: 1 });
  assert.equal(historical.fingerprint, command.fingerprint);
  assert.ok(historical.args.includes("--continue=false") && historical.args.includes("--conversation="));
  const settings = Object.values(command.config)[0];
  await save("settings", settings);
  const commandDenial = { reference: "verified-denial", settingsSha256: hash(jsonBytes(settings)),
    outcome: "denied", commandStarted: false };
  const pin = { stage: 2, configurationSha256, runtimeSha256: hash(jsonBytes(second)), settings: f.file("settings.json"),
    qualification: { ...commandDenial, maxCommandLine: 8192,
      packets: [hash(Buffer.from(JSON.parse(command.input).message.content))] },
    sessions: [sid], secondOpinionTemplate: receipts.secondOpinionTemplate };
  await save("static", [pin]);
  const prep = await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags, "--static-agy", f.file("static.json"));
  assert.ok(prep.secondOpinionRuntime, JSON.stringify(prep));
  assert.equal(prep.exportSha256, initial.exportSha256);
  assert.deepEqual(prep.secondOpinionRuntime, second);
  Object.assign(f.expect, prep);
  await save("expect", f.expect);
  const admission = await read("admission");
  admission.phaseGrant.requestSha256 = f.expect.requestSha256;
  admission.configurationSha256 = configurationSha256;
  const proofs = [prep.runtime, second].map((runtime, index) => ({
    schemaVersion: 1, kind: "native-reviewer-qualification", reference: "approved-" + index,
    accountReference: "account-" + index, verified: true, configurationSha256,
    runtimeSha256: hash(jsonBytes(runtime)), authenticationSha256: hash(jsonBytes(index ? authentication : host.authentication)),
    proofLevel: opts.proofLevel, ...(index && { commandDenial }) }));
  for (const wrong of [null, proofs[0], { ...proofs[1], commandDenial: { ...commandDenial, commandStarted: true } },
    { ...proofs[1], commandDenial: { ...commandDenial, settingsSha256: "0".repeat(64) } }]) {
    await save("admission", { ...admission, nativeQualifications: [proofs[0], wrong] });
    const check = await runFixture(f, "--check", ...f.flags, ...f.hostFlags, ...f.admissionFlags);
    assert.match(check.error, /qualification|denial/i);
    assert.equal(fs.existsSync(f.file("captured-prompt")), false);
  }
  await save("admission", { ...admission, nativeQualifications: proofs });
  await replayFixture(f, "complete");
  const receipt = JSON.parse(await readFile(path.join(f.output, "receipt.json")));
  const primary = receipt.pairs[0].stages[0].receipt;
  const { staticAgyQualifications, ...withoutApproval } = f.expect;
  await save("expect", withoutApproval);
  const missing = await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags);
  assert.match(missing.error, /Second opinion reservation differs|static AgY stage inventory/);
  await save("expect", f.expect);
  assert.equal(primary.findings.length, 1);
  assert.equal(await readFile(agy.file("captured-prompt"), "utf8"),
    JSON.parse(command.input).message.content + receipts.primarySupplement(primary));
  for (const patch of [{ secondOpinionTemplate: {} }, { qualification: { ...pin.qualification, packets: ["a".repeat(64)] } }]) {
    const changed = { ...f.expect, staticAgyQualifications: [{ ...staticAgyQualifications[0], ...patch }] };
    assert.throws(() => receipts.verifyStaticStages(f.request, changed, prepared));
  }
});

const nativeNoFork = process.platform === "darwin";
const clients = { claude: "--print", codex: "exec", grok: "--single", pi: "--no-session",
  hermes: "--oneshot", opencode: "run", kilo: "run", agy: "--input-format" };
const reasoning = { claude: ["--effort", "xhigh"], codex: ["-c", 'model_reasoning_effort="high"'], grok: ["--effort", "high"],
  pi: ["--thinking", "max"], opencode: ["--model", "openai/model#high"], kilo: ["--variant", "high"], agy: ["--effort", "high"] };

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
  await Promise.all([mkdir(alternate, { mode: 0o700 }), mkdir(unused)]);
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
  // EOF on the private pipe starts the detached helper's work at leader exit.
  const probe = (tail, options = {}, code = 0, flag = "--help") => superviseReview(python, {
    executable: python, env: f.env, input: "", args: ["-I", "-B", "-c", `
import os, signal, time
r, w = os.pipe()
pr, pw = os.pipe()
pid = os.fork()
if pid:
    print(pid, flush=True)
    os._exit(${code})
signal.signal(signal.SIGPIPE, signal.SIG_DFL)
os.setsid()
os.close(w)
os.close(pr)
os.read(r, 1)
time.sleep(0.05)
${tail}
`, flag],
  }, { cwd: f.root, timeoutMs: 3000, metadata: true, postLeaderGraceMs: 250, ...options });
  for (const [tail, options, code, flag, outcome] of [
    ["pass", {}, 0, "--version", "exit"],
    ["pass", {}, 0, "--help", "exit"],
    ["os.kill(os.getpid(), 13)", {}, 0, "--help", "exit"],
    ["os.write(pw, b'x')", {}, 0, "--help", "exit"],
    ["pass", { metadata: false }, 0, "--help", "surviving-descendants"],
    ["os.kill(os.getpid(), 13)", { metadata: false }, 0, "--help", "surviving-descendants"],
    ["os.write(pw, b'x')", { metadata: false }, 0, "--help", "surviving-descendants"],
    ["pass", {}, 1, "--help", "surviving-descendants"],
    ["time.sleep(10)", {}, 0, "--help", "surviving-descendants"],
    ["os.kill(os.getpid(), 9)", {}, 0, "--help", "surviving-descendants"],
    ["time.sleep(10)", { timeoutMs: 180 }, 0, "--help", "timeout"],
    ["os.write(2, b'x' * 150000)", {}, 0, "--help", "supervisor-failed"],
  ]) {
    const result = await probe(tail, options, code, flag);
    assert.equal(result.outcome, outcome, tail);
    if (outcome === "supervisor-failed") {
      assert.equal(result.quiescent, false);
      continue;
    }
    assert.equal(result.code, code);
    assert.equal(result.quiescent, true);
    const pid = Number(result.stdout);
    assert.ok(pid > 1);
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
  }
  const controller = new AbortController();
  const marker = f.file("helper-active");
  const poll = setInterval(() => {
    if (fs.existsSync(marker)) controller.abort();
  }, 5);
  try {
    const canceled = await probe(`open(${JSON.stringify(marker)}, "w").close(); time.sleep(10)`,
      { signal: controller.signal });
    assert.equal(canceled.outcome, "canceled");
    assert.equal(canceled.code, 0);
    assert.equal(canceled.quiescent, true);
  } finally {
    clearInterval(poll);
  }
  const realChild = `const {spawn} = require("node:child_process");
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 100)"],
      { detached: ${process.platform === "linux"}, stdio: "ignore" });
    child.unref();`;
  const descendant = await run(realChild, 2000);
  assert.equal(descendant.outcome, "surviving-descendants");
  assert.equal(descendant.quiescent, true);
});

test("Windows metadata adapter matches the shared Job enumeration exception exactly", async () => {
  const message = "Incomplete Windows Job process ID list";
  const source = await readFile(supervisorFixture, "utf8");
  const jobPids = source.match(/def job_pids\(\):([\s\S]*?)def active\(worker\):/);
  assert.ok(jobPids?.[1].includes(`raise OSError("${message}")`));
  assert.ok(supervisor.windowsMetadataSupervisor.includes(`error.args == ("${message}",)`));
});

test("Windows supervisor polls access-denied and incomplete Job snapshots within existing bounds", () => {
  const result = spawnSync(supervisorCommand(), ["-I", "-B", "-c", `
import ctypes, sys
from types import SimpleNamespace
from unittest.mock import Mock, patch

def win_error(code):
    error = OSError()
    error.winerror = code
    return error

adapter = {"__name__": "fixture"}
exec(sys.argv[2], adapter)
windows_run = adapter["load_supervisor"](sys.argv[1]).windows_run
for mode in ("denied", "persistent", "partial", "overflow", "uncertain", "second", "fatal"):
    persistent = mode in ("persistent", "uncertain")
    kernel = Mock()
    kernel.CreateJobObjectW.return_value = 1
    terminated = []
    now = [0]
    descendant = 123

    def query(job, kind, output, size, returned_size):
        assert job == 1 and kind == 3
        if mode == "fatal":
            raise OSError("Unrelated Job failure")
        present = not terminated and (persistent or not kernel.OpenProcess.called)
        members = output._obj
        if mode in ("partial", "overflow", "uncertain", "second"):
            attempt = kernel.QueryInformationJobObject.call_count
            if mode == "overflow" and attempt == 1:
                return False
            if mode == "second" and attempt == 1:
                members.assigned = members.returned = 1
                members.pids[0] = descendant
            elif persistent or attempt == (2 if mode == "second" else 1):
                members.assigned = 1
            return True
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
         patch.object(ctypes, "get_last_error", return_value={"overflow": 234, "second": 87}.get(mode, 5), create=True), \\
         patch.object(ctypes, "WinError", side_effect=win_error, create=True), \\
         patch.dict(windows_run.__globals__, {
             "start_worker": Mock(return_value=worker),
             "capture_pipes": Mock(return_value=captured),
             "time": SimpleNamespace(monotonic=lambda: now[0], sleep=advance),
         }):
        try:
            result = windows_run({"timeoutMs": 1000}, canceled)
        except OSError as error:
            assert mode == "fatal" and str(error) == "Unrelated Job failure"
            continue
        assert mode != "fatal"

    assert result["quiescent"] == (mode != "uncertain") and result["code"] == 0, result
    assert result["outcome"] == ("surviving-descendants" if persistent else "exit"), result
    if persistent:
        if mode == "persistent":
            assert kernel.OpenProcess.call_count > 1
        assert terminated == [0.250]
    else:
        if mode in ("denied", "second"):
            kernel.OpenProcess.assert_called_once_with(0x00101000, False, descendant)
        kernel.TerminateJobObject.assert_not_called()
        assert now[0] > 0
    kernel.CloseHandle.assert_called_once_with(1)
`, supervisorFixture, supervisor.windowsMetadataSupervisor], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

test("native settlement waits for a late leader and drains pipes within separate bounds", () => {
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
`, supervisorFixture], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

test("macOS no-fork supervisor settles only the original child and its capture", () => {
  const result = spawnSync(supervisorCommand(), ["-I", "-B", "-c", macosOriginalChild, supervisorFixture], { encoding: "utf8", timeout: 10000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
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

test("supervisor failures distinguish spawn, helper exit and watchdog without leaking streams", async (t) => {
  const run = (start) => superviseReview(process.execPath, { executable: process.execPath, args: [], env: {}, input: "" },
    { cwd: process.cwd(), timeoutMs: 100 }, { start });
  const missing = await run(() => { throw Object.assign(new Error("secret"), { code: "ENOENT" }); });
  assert.equal(missing.diagnostic.cause, "spawn");
  assert.equal(missing.diagnostic.error, "ENOENT");
  const child = () => Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
  });
  const failed = await run(() => {
    const proc = child();
    queueMicrotask(async () => {
      const drained = Promise.all([once(proc.stderr, "end"), once(proc.stdout, "end")]);
      proc.stderr.end("secret".repeat(10000));
      proc.stdout.end(JSON.stringify({ error: "OSError", winerror: 5 }));
      await drained;
      proc.emit("close", 1, null);
    });
    return proc;
  });
  assert.equal(failed.outcome, "supervisor-failed");
  assert.equal(failed.quiescent, false);
  assert.deepEqual(failed.diagnostic, { cause: "helper-exit", status: 1, signal: null,
    stderrBytes: 60000, error: "OSError", winerror: 5 });
  assert.doesNotMatch(JSON.stringify([missing, failed]), /secret/);
  for (const stream of ["stdout", "stderr"]) {
    const broken = await run(() => {
      const proc = child();
      queueMicrotask(() => {
        proc[stream].emit("error", new Error("secret"));
        proc.emit("close", 0);
      });
      return proc;
    });
    assert.equal(broken.quiescent, false);
    assert.equal(broken.diagnostic.cause, "helper-pipe");
    assert.equal(broken.diagnostic.stream, stream);
  }
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hung = run(() => {
    const proc = child();
    proc.kill = (signal) => proc.emit("close", null, signal);
    return proc;
  });
  t.mock.timers.tick(15100);
  const timed = await hung;
  assert.equal(timed.diagnostic.cause, "watchdog");
  assert.equal(timed.diagnostic.signal, "SIGKILL");
  assert.equal(timed.quiescent, false);
});

test("native metadata settlement failures report bounded telemetry", async (t) => {
  const f = await directFixture(t, "ok", { standalone: true });
  const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"), "utf8")));
  const clean = { outcome: "exit", quiescent: true, code: 0, signal: null };
  const malformed = [
    { outcome: "untrusted outcome" },
    { quiescent: "true" },
    { code: "23" },
    { code: -1 },
    { code: 1.5 },
    { code: Number.MAX_SAFE_INTEGER + 1 },
    { signal: "A".repeat(25) },
    { signal: "SIGKILL\nuntrusted signal" },
    { signal: ["SIGKILL"] },
  ];
  const cases = [
    [{ outcome: "exit", quiescent: true, code: 23, signal: null }, "outcome=exit, quiescent=true, code=23"],
    [{ outcome: "surviving-descendants", quiescent: false, code: null, signal: "SIGKILL" },
      "outcome=surviving-descendants, quiescent=false, code=null, signal=SIGKILL"],
    ...malformed.map((fields) => [{ ...clean, ...fields }, "outcome=supervisor-failed, quiescent=false, code=null" +
      ', supervisor={"cause":"invalid-response","status":0,"signal":null,"stderrBytes":0}']),
  ];
  const stdoutByOption = { "--help": "untrusted fixture stdout", "--version": "2.1.332 (Claude Code)" };
  let failure;
  const probeDirectories = [];
  let macosProbes = 0;
  const nativeSpawnSync = childProcess.spawnSync;
  // Replay supervisor results through the native transport without timing a process tree.
  const syncProbe = t.mock.method(childProcess, "spawnSync", (executable, args, options) => {
    if (args.at(-1) !== "--macos-probe") return nativeSpawnSync(executable, args, options);
    macosProbes += 1;
    return { status: 0, stdout: "macos-nproc-zero\n" };
  });
  const spawn = t.mock.method(childProcess, "spawn", (_executable, _args, options) => {
    const child = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough() });
    child.stdin.once("data", (chunk) => queueMicrotask(() => {
      const { argv, postLeaderGraceMs } = JSON.parse(chunk.toString());
      const option = argv.at(-1);
      const eligible = process.platform === "linux" && Object.hasOwn(stdoutByOption, option);
      assert.equal(postLeaderGraceMs ?? 0, eligible ? 250 : 0);
      if (Object.hasOwn(stdoutByOption, option)) probeDirectories.push(realpathSync.native(options.cwd));
      const help = option === "--help";
      if (help && process.platform === "win32") {
        assert.deepEqual(_args.slice(0, 4), ["-I", "-B", "-c", supervisor.windowsMetadataSupervisor]);
      }
      const stdout = stdoutByOption[option] ?? "review-supervisor";
      const stderr = help ? "untrusted fixture stderr" : "";
      child.stdout.end(JSON.stringify({ ...(help ? failure : clean),
        stdout: Buffer.from(stdout).toString("base64"), stderr: Buffer.from(stderr).toString("base64") }));
      child.emit("close", 0);
    }));
    return child;
  });
  const previousEnvironment = process.env;
  syncBuiltinESMExports();
  process.env = f.env;
  try {
    await withFixtureTempDir(t, f.root, async () => {
      const fixtureRoot = realpathSync.native(f.root);
      for (const [settlement, fields] of cases) {
        const before = await readdir(fixtureRoot);
        failure = settlement;
        await assert.rejects(observeDirectRuntime(config, [f.workspace, f.output], { probe: true }), {
          message: `claude did not settle successfully while reporting native help (${fields})`,
        });
        assert.equal(probeDirectories.length, 2);
        const [versionDirectory, helpDirectory] = probeDirectories.splice(0);
        assert.equal(helpDirectory, versionDirectory);
        assert.equal(path.dirname(helpDirectory), fixtureRoot);
        const probeName = path.basename(helpDirectory);
        assert.match(probeName, /^direct-review-probe-/);
        assert.ok(!before.includes(probeName));
        // The fixture owns retained scratch when native settlement is unverified.
        const expected = settlement.code === 23 ? before : [...before, probeName];
        assert.deepEqual((await readdir(fixtureRoot)).sort(), expected.sort());
      }
      assert.equal(macosProbes, process.platform === "darwin" ? cases.length : 0);
    });
  } finally {
    process.env = previousEnvironment;
    spawn.mock.restore();
    syncProbe.mock.restore();
    syncBuiltinESMExports();
  }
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
    if (process.platform === "linux" && behavior === "hidden-turns") {
      const launcher = f.file("bin/claude");
      const source = await readFile(launcher, "utf8");
      assert.match(source, /args = sys.argv/);
      await writeFile(launcher, source.replace("args = sys.argv[1:]", `
args = sys.argv[1:]
if args in (['--help'], ['--version']):
    import time
    r, w = os.pipe()
    if not os.fork():
        os.close(w)
        os.read(r, 1)
        time.sleep(0.05)
        os._exit(0)
`));
    }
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

test("Claude OAuth keeps paired whole-file reads with conflicting ambient credential variables", async (t) => {
  await t.test("Claude terminal failover requires bounded versioned host and integrated adoption", () => {
    const apiKeyFailover = { client: "claude", model: "claude-paid", maxBudgetUsd: 1.25, maxRunUsd: 2, maxChangeUsd: 3,
      authentication: { mode: "api-key", envFile: path.resolve("synthetic.key") } };
    const host = { schemaVersion: 4, proofLevel: "receipt-only", reviewer: { client: "claude", model: "claude-free" }, apiKeyFailover };
    const fallbackReviewer = { client: "agy", model: "gemini-example",
      authentication: { mode: "native-home", home: path.resolve("synthetic-home") } };
    for (const value of [host, { ...host, fallbackReviewer }, { ...host, apiKeyFailover: undefined, fallbackReviewer }]) {
      const config = directReviewHost(value);
      const check = fallbackAllowed => preflight.checkedHostConfig({}, { model: host.reviewer.model },
        { proofLevel: host.proofLevel, fallbackAllowed }, true, config);
      assert.throws(() => check(false), /adopted/);
      assert.equal(check(true).apiKeyFailover?.maxBudgetUsd, value.apiKeyFailover?.maxBudgetUsd);
    }
    const home = fallbackReviewer.authentication.home;
    for (const other of [home + path.sep, path.join(home, "child"), path.dirname(home)]) {
      assert.throws(() => directReviewHost({ ...host, fallbackReviewer,
        authentication: { mode: "native-home", home: other } }));
    }
    for (const bad of [{ maxBudgetUsd: 0 }, { maxBudgetUsd: 0.0000001 }, { maxBudgetUsd: 11 },
      { maxRunUsd: undefined }, { maxRunUsd: 1 }, { maxChangeUsd: 26 }, { maxChangeUsd: undefined },
      { authentication: { mode: "api-key", envFile: "relative" } }, { client: "agy" }]) {
      assert.throws(() => directReviewHost({ ...host, apiKeyFailover: { ...apiKeyFailover, ...bad } }));
    }
    assert.throws(() => directReviewHost({ ...host, secondOpinionReviewer: fallbackReviewer }));
    assert.throws(() => directReviewHost({ ...host, schemaVersion: 3, maxBudgetUsd: 1 }));
  });

  await t.test("stage executables cannot overlap the output directory", async () => {
    const { reviewStageExecutables } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs");
    const directory = path.resolve("evidence");
    for (const stage of ["fallbackObserved", "paidObserved"]) {
      const executable = path.join(directory, "bin", stage);
      const observed = { [stage]: { executable } };
      assert.throws(() => reviewStageExecutables(directory, observed), /output overlaps/);
      assert.deepEqual(reviewStageExecutables(path.resolve("other"), observed), [executable]);
    }
  });

  await t.test("quota proof binds native identities and excludes conflicting frames", () => {
    const session = "01234567-89ab-4cde-8012-3456789abcde";
    const conversation_id = "11234567-89ab-4cde-8012-3456789abcde";
    const cwd = path.resolve("packet"), model = "example";
    const proof = (client, events, stderr = "", version) => supervisor.quotaProof({
      stdout: Buffer.from(events.map(e => JSON.stringify(e) + "\n").join("")), stderr: Buffer.from(stderr),
      code: 1, signal: null, outcome: "exit", quiescent: true
    }, { session, runtime: { model, client, version } }, cwd);
    const init = { type: "system", subtype: "init", cwd, model, session_id: session };
    const rate = { type: "rate_limit_event", session_id: session, rate_limit_info: { status: "rejected" } };
    const last = { type: "result", session_id: session, subtype: "error", is_error: true };
    const frames = [init, rate, last];
    assert.equal(proof("claude", frames).failureEvidence.reasonCode, "quota_exhausted");
    const version = "2.1.529";
    assert.ok(proof("claude", [{ ...init, claude_code_version: version }, rate,
      { ...last, duration_api_ms: 401, duration_ms: 403 }], "", version));
    for (const diagnostic of [
      { errors: ["API Error: 401 authentication_error"] },
      { errors: ["API Error: 529 overloaded_error"] },
      { api_error_status: 401 },
      { provider: { causes: [{ message: "403 forbidden" }] } },
    ]) assert.equal(proof("claude", [init, rate, { ...last, ...diagnostic }]), undefined);
    for (const overageStatus of ["allowed", "allowed_warning"]) {
      assert.equal(proof("claude", [init, { ...rate, rate_limit_info: { status: "rejected",
        isUsingOverage: false, overageStatus } }, last]), undefined);
    }
    assert.equal(proof("claude", [init, rate, { ...last, result: { message: "upstream 529" } }]), undefined);
    for (const bad of [[init, last], [...frames, last], [init, rate, { ...last, subtype: "success" }],
      [init, { ...rate, rate_limit_info: { status: "rejected", isUsingOverage: true, overageStatus: "allowed" } }, last],
      [init, rate, { ...last, error: { code: 401 } }], [{ ...init, model: "other" }, rate, last]]) {
      assert.equal(proof("claude", bad), undefined);
    }
    for (const stderr of ["529", "403", "401", "model unavailable"]) assert.equal(proof("claude", frames, stderr), undefined);
    const first = { event: "init", conversation_id, init: { model, cwd } };
    const error = { event: "error", conversation_id, error: { code: 429 } };
    assert.equal(proof("agy", [first, error]).failureEvidence.eventType, "error_frame");
    assert.equal(proof("agy", [first, { ...error, error: {
      code: 429, details: [{ reason: "permission_denied" }],
    } }]), undefined);
    assert.equal(proof("agy", [first, { event: "result", result: { conversation_id, status: "RESOURCE_EXHAUSTED" } }])
      .failureEvidence.eventType, "result_error");
    for (const invalid of [{ ...first, init: { cwd, model: "other" } }, { ...first, init: { cwd: "other", model } },
      { event: "init", init: { cwd, model, conversation_id } }, { ...first, conversation_id: session }]) {
      assert.equal(proof("agy", [invalid, error]), undefined);
    }
    for (const invalid of [{ ...error, conversation_id: session }, { ...error, success: true },
      { ...error, result: { status: "SUCCESS" } }, { ...error, error: { code: 429, status: "CANCELLED" } }]) {
      assert.equal(proof("agy", [first, invalid]), undefined);
    }
  });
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
