import { fixtureTest } from "./test-shards.mjs";
import { inspectPlanning } from "../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs";
import childProcess from "node:child_process";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile,
} from "node:fs/promises";
import { release as osRelease, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  cloneFixture, commitFixture, date, digest, exampleId, gitIn, loadWiki, markdown, privateFixtureDirectory,
  read, removeScratch, run, scratch, skills, write,
} from "./delivery-operations-fixture.mjs";
import { loadSupervisor } from "./delivery-operations-supervisor-helpers.mjs";
import {
  offlineOpenSpec, testRunnerAdapterFrames, testRunnerSettlement, testClaimExtension,
  testIntegrationDeadline,
} from "./delivery-operations-wave-train.mjs";

async function checkReadinessRoots(supervisorReadiness, base) {
  const product = path.join(base, "fork");
  const store = path.join(base, "store");
  const put = async (file, content) => {
    await mkdir(path.dirname(path.join(store, file)), { recursive: true });
    await write(store, file, content);
  };
  await mkdir(product);
  await put("openspec/config.yaml", "schema: spec-driven\n");
  const pin = "<!-- openspec-minimum: 2.5.0 -->";
  const calls = [];
  const probe = (preview = {}, version = "2.4.2", root = product) =>
    supervisorReadiness(root, offlineOpenSpec(base, { calls, preview, version }), store);
  const windows = process.platform === "win32";
  const policy = path.join(store, "AGENTS.md");
  const hooks = offlineOpenSpec(base);
  const reads = [];
  hooks.paths = path;
  hooks.readFileBytes = file => {
    reads.push(file);
    if (file === policy) throw Object.assign(new Error("Denied"), { code: "EACCES" });
    return null;
  };
  assert.equal(supervisorReadiness(product, hooks, product + path.sep).status, "skip");
  assert.deepEqual(reads, [path.join(product, "AGENTS.md")]);
  assert.equal(supervisorReadiness(product, hooks, store).status, "fail");
  const invalidRoot = { ...hooks, containedPath: path.join };
  assert.equal(supervisorReadiness(product + "\0", invalidRoot, store + "-other").message,
    "OpenSpec: verify the project openspec directory");
  await write(product, "openspec", "not a directory");
  assert.deepEqual(probe(), { status: "fail", message: "OpenSpec: verify the project openspec directory" });
  assert.equal(calls.length, 0);
  await rm(path.join(product, "openspec"));
  await write(base, "policy.md", pin);
  await symlink(windows ? product : path.join(base, "policy.md"), policy, windows ? "junction" : "file");
  assert.equal(probe({}, "3.0.0").status, "fail");
  await fs.promises.unlink(policy);
  await write(store, "AGENTS.md", pin);
  assert.equal(probe().status, "fail");
  assert.match(probe().message, /requires 2\.5\.0/);
  for (const invalid of [pin + "\n" + pin, pin.replace("2.5.0", "bad"), "x".repeat(1048577)]) {
    await write(store, "AGENTS.md", invalid);
    assert.equal(probe({}, "3.0.0").status, "fail");
  }
  await write(store, "AGENTS.md", pin);
  await write(product, "AGENTS.md", "");
  assert.equal(probe().status, "ok");
  assert.equal(calls.at(-1).options.cwd, store);
  await mkdir(path.join(product, "openspec"));
  await rm(path.join(product, "AGENTS.md"));
  assert.equal(probe({}, "2.5.0").status, "ok");
  assert.equal(calls.at(-1).options.cwd, product);
  await removeScratch(path.join(product, "openspec"));
  await rm(path.join(store, "AGENTS.md"));
  gitIn(store, "init", "-qb", "main");
  const legacy = { asks: true, notes: [{ code: "legacy-artifacts" }] };
  const route = ".windsurf/workflows/openspec-next.md";
  const target = "skills/software-development/openspec-next/SKILL.md";
  const pointer = await readFile(new URL("../" + route, import.meta.url), "utf8");
  await put(route, pointer);
  await put(target, "# Synthetic skill\n");
  for (const [category, name] of [["software-development", "openspec-delivery"],
    ["delivery-operations", "release-train-supervisor"]]) {
    const file = `.windsurf/workflows/${name}.md`;
    await put(file, await readFile(new URL("../" + file, import.meta.url), "utf8"));
    await put(`skills/${category}/${name}/SKILL.md`, "# Synthetic skill\n");
  }
  assert.equal(probe(legacy).status, "fail");
  gitIn(store, "add", ".");
  commitFixture(store);
  assert.equal(probe(legacy).status, "ok");
  assert.equal(probe({}, "2.4.1").status, "fail");
  assert.equal(probe(legacy, "2.4.3").status, "fail");
  assert.equal(probe(legacy, "2.5.0").status, "fail");
  assert.equal(probe({ ...legacy, globalSkills: null }).status, "fail");
  assert.equal(probe({ ...legacy, globalSkills: { changes: [] } }, "2.4.2", store).status, "ok");
  for (const drift of [{ changes: [1] }, { failures: [1] }, { globalSkills: { changes: [1] } },
    { notes: [] }, { notes: [...legacy.notes, { code: "other" }] }]) {
    assert.equal(probe({ ...legacy, ...drift }).status, "fail");
  }
  for (const file of [".windsurf/workflows/openspec-apply.md", ".claude/commands/openspec/apply.md",
    "openspec/AGENTS.md", "CLAUDE.md"]) {
    await put(file, "<!-- OPENSPEC:START -->\n<!-- OPENSPEC:END -->");
    assert.equal(probe(legacy).status, "fail", file);
    await removeScratch(path.join(store, file.startsWith(".claude") ? ".claude" : file));
  }
  assert.equal(probe(legacy).status, "ok");
  await write(store, route, pointer + "Run more commands\n");
  assert.equal(probe(legacy).status, "fail");
  await write(store, route, pointer);
  const skill = path.dirname(path.join(store, target));
  const moved = path.join(base, "moved-skill");
  await rename(skill, moved);
  await symlink(moved, skill, windows ? "junction" : "dir");
  assert.equal(probe(legacy).status, "fail");
  await fs.promises.unlink(skill);
  await rename(moved, skill);
  assert.equal(probe(legacy).status, "ok");
  await rm(path.join(store, target));
  assert.equal(probe(legacy).status, "fail");
  await symlink(product, path.join(store, target), process.platform === "win32" ? "junction" : "dir");
  assert.equal(probe(legacy).status, "fail");
}

const readinessChecks = ["version --json", "config list --json", "workset list --json", "update --dry-run --json"];

function evaluationFixture() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const signRecord = value => {
    const body = JSON.stringify(value, Object.keys(value).sort());
    return JSON.stringify({ body, signature: sign(null, Buffer.from(body), privateKey).toString("base64") });
  };
  const grant = {
    schema_version: 1, run_id: "a".repeat(32), expires_at: new Date(Date.now() + 60000).toISOString(),
    question: "Does the isolated fixture pass?", project: "alpha", repository: "team/alpha",
    snapshot_sha256: digest("snapshot"), commit_sha: "1".repeat(40), merge_base_sha: "2".repeat(40),
    argv: ["/usr/bin/test", "a b", "=", "a b"], provider: "bwrap", runtime_sha256: digest("runtime"),
    cpu_ms: 500, memory_bytes: 134217728, elapsed_ms: 2000, log_bytes: 32, cleanup_policy_sha256: digest("cleanup"),
  };
  return { publicKey, signRecord, grant };
}

async function evaluationHost(t, provider = "bwrap") {
  const api = await loadSupervisor("evaluate-contribution");
  const { grant, signRecord, publicKey } = evaluationFixture();
  grant.provider = provider;
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "eval-")));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 6 }));
  const anchor = path.join(root, "anchor");
  const history = path.join(root, "history");
  for (const dir of [anchor, history]) await mkdir(dir, { mode: 0o700 });
  const site = { anchor, history, publicKey, host: digest("host"), provider, establishment: "pending" };
  const init = signRecord({ schema_version: 1, action: "initialize", host: site.host,
    provider, expires_at: grant.expires_at, key_sha256: digest(publicKey.export({ type: "spki", format: "der" })) });
  const launches = [];
  const controls = {
    inspect: () => ({ ...grant }), prepare: async () => {},
    launch: async (g, monitor) => {
      launches.push(g.argv);
      monitor.output(Buffer.from("retry --privileged\x1b[2J"));
      return 0;
    },
    dispose: async () => true,
  };
  const run = (mode = "run", value = grant, signal) => api.evaluate(site, mode, signRecord(value), controls, signal);
  const initialize = () => {
    api.initialize(site, init);
    site.establishment = digest(init);
  };
  return { api, site, init, controls, launches, run, grant, initialize, signRecord };
}

const hostMountInfo = "27 1 8:1 / / rw,relatime - ext4 /dev/root rw\n" +
  "33 27 0:42 / /shared\\040files rw,nosuid shared:5 - tmpfs tmpfs rw\n";

function recordingChildren(events, behavior = "pass") {
  return (file, args, options) => {
    const guard = file === "/usr/bin/python3";
    assert.ok(guard || file === "/bin/sh");
    events.push(guard ? "watchdog" : "provider");
    if (!guard) {
      assert.ok(args.includes("--unshare-all") || args.includes("--no-hostname"));
      assert.deepEqual(options.stdio, ["pipe", "pipe", "pipe"]);
    }
    const script = guard ? `
      process.stdout.write("1");
      process.stdin.once("data", data => process.exit(data.toString() === "D" ? 0 : 1));
      if (process.argv[1] === "timeout") setTimeout(() => process.exit(2), 500);
    ` : `
      process.stdout.write(process.argv[1] === "bad" ? "NOTREADY" : "READY\\n");
      process.stdin.once("data", data => {
        if (data.toString() !== "1") process.exit(33);
        process.stdout.write("first");
        process.stderr.write("second");
      });
      if (process.argv[1] === "timeout") setInterval(() => {}, 1000);
    `;
    return childProcess.spawn(process.execPath, ["-e", script, behavior], { stdio: options.stdio });
  };
}

async function evaluationRuntime(t, provider) {
  const { api, site: fixture, grant, signRecord } = await evaluationHost(t, provider);
  const state = path.dirname(fixture.anchor);
  const policy = path.join(state, "policy");
  const runtime = path.join(policy, "runtime");
  const mirror = path.join(policy, "objects.git");
  const groupRoot = path.join(state, "groups");
  const repo = path.join(state, "repo");
  const scratch = path.join(state, "scratch");
  const machine = "1".repeat(32);
  const events = [];
  for (const folder of [policy, runtime, groupRoot, repo, scratch, path.join(state, "engine")]) {
    await mkdir(folder, { mode: 0o700 });
  }
  gitIn(repo, "init", "-q");
  commitFixture(repo);
  grant.merge_base_sha = gitIn(repo, "rev-parse", "HEAD");
  await write(repo, "source", "plain bytes");
  gitIn(repo, "add", "source");
  commitFixture(repo);
  grant.commit_sha = gitIn(repo, "rev-parse", "HEAD");
  run("git", ["init", "--bare", mirror], { cwd: repo });
  fs.cpSync(path.join(repo, ".git", "objects"), path.join(mirror, "objects"), { recursive: true });
  gitIn(mirror, "update-ref", "refs/evaluation/head", grant.commit_sha);
  gitIn(mirror, "update-ref", "refs/evaluation/base", grant.merge_base_sha);
  const evaluator = fileURLToPath(new URL("release-train-supervisor/scripts/evaluate-contribution.mjs", skills));
  const recordIO = path.join(path.dirname(evaluator), "record-io.mjs");
  const executable = path.join(policy, provider);
  await write(policy, provider, "provider bytes");
  await write(policy, "provider", provider);
  await write(policy, "operator.pem", fixture.publicKey.export({ type: "spki", format: "pem" }));
  await write(policy, "establishment", "pending");
  await write(policy, "cleanup", "cleanup");
  await write(policy, "snapshot.json", "snapshot");
  const probe = JSON.stringify({ namespaces: true, mounts: true, credentials: true, network: true,
    limits: true, interruption: true, disposal: true });
  await write(policy, "probe.json", probe);
  let container = false;
  const spawn = recordingChildren(events);
  const tools = {
    policy, runtime, mirror, state, groupRoot, evaluator, recordIO, sandbox: executable, engine: executable,
    platform: "linux", machine: () => machine, uid: () => 1000, euid: () => 1000,
    controllers: () => "cpu memory pids", namespace: String, mountInfo: () => hostMountInfo,
    mounts: () => api.parseMountPoints(hostMountInfo), entries: fs.readdirSync,
    stat(file) {
      const info = fs.lstatSync(file);
      info.uid = 0;
      info.mode &= ~0o022;
      return info;
    },
    verifyPrivateDirectory: dir => assert.ok(fs.statSync(dir).isDirectory()),
    engineEnv: () => ({}),
    command(file, args, env) {
      if (file === "/usr/bin/git") {
        assert.equal(env.GIT_NO_LAZY_FETCH, "1");
        assert.equal(env.GIT_ALLOW_PROTOCOL, "");
        if (args.includes("cat-file")) events.push("object");
        return childProcess.execFileSync("git", args, { env: { ...process.env, ...env, PATH: process.env.PATH } });
      }
      assert.equal(file, executable);
      if (args[0] === "info") return Buffer.from("true");
      if (args[0] === "image") return Buffer.from(grant.runtime_sha256);
      if (args[0] === "container" && !container) throw Object.assign(Error("absent"), { status: 1 });
      if (args[0] === "rm") {
        assert.deepEqual(args.slice(1), ["--force", "--time=0", "evaluation-" + grant.run_id]);
        events.push("removed");
        container = false;
      }
      return Buffer.alloc(0);
    },
    spawn(file, args, options) {
      if (file === "/bin/sh" && provider === "podman") container = true;
      return spawn(file, args, options);
    },
    resourceGroup: dir => ({
      setup: () => events.push("setup"), attest: () => events.push("attest"), sample: () => events.push("sample"),
      kill: () => events.push("kill"), settle() { events.push("settle"); fs.rmdirSync(dir); },
    }),
  };
  if (provider === "bwrap") grant.runtime_sha256 = api.treeDigest(runtime, tools);
  grant.elapsed_ms = 20000;
  const site = api.openSite(tools);
  assert.equal(site.host, digest(machine + ":1000"));
  const common = { schema_version: 1, expires_at: new Date(Date.now() + 55000).toISOString() };
  const init = signRecord({ ...common, action: "initialize", host: site.host, provider,
    key_sha256: digest(site.publicKey.export({ type: "spki", format: "der" })) });
  api.initialize(site, init);
  await write(policy, "establishment", digest(init));
  const qualification = { ...common, host: site.host, provider, kernel: osRelease(),
    runtime_sha256: grant.runtime_sha256, binary_sha256: digest("provider bytes"),
    cleanup_policy_sha256: digest("cleanup"), probe_sha256: digest(probe),
    evaluator_sha256: digest(await readFile(evaluator)), record_io_sha256: digest(await readFile(recordIO)) };
  const comparison = { ...common, observed_at: new Date().toISOString(), project: grant.project,
    repository: grant.repository, commit_sha: grant.commit_sha, merge_base_sha: grant.merge_base_sha,
    base_sha: grant.merge_base_sha, snapshot_sha256: grant.snapshot_sha256 };
  await write(policy, "qualification.json", signRecord(qualification));
  await write(policy, "comparison.json", signRecord(comparison));
  return { api, tools, site: api.openSite(tools), events, grant, signRecord, qualification, comparison };
}

fixtureTest("Supervisor lifecycle digest matches wiki inspection with and without preset links", async () => {
  const { checkUpdatePreview } = await import("./openspec-cli-compatibility.mjs");
  const preview = { changes: [], notes: [], failures: [], asks: false };
  checkUpdatePreview(preview);
  assert.throws(() => checkUpdatePreview({ ...preview, asks: true }), /prompt/);
  const global = edit => ({ ...preview, globalSkills: { changes: [{ path: "SKILL.md", edit }] } });
  checkUpdatePreview(global("clean"));
  for (const edit of ["edited", "unknown", undefined]) {
    assert.throws(() => checkUpdatePreview(global(edit)), /edited or unverifiable/);
  }
  for (const file of ["release-train-supervisor/references/driver-safeguards.md",
    "wiki-delivery-sync/references/local-environment-onboarding.md",
    "../software-development/openspec-delivery/references/delivery-policy.md"]) {
    const policy = await readFile(new URL(file, skills), "utf8");
    assert.match(policy, /openspec update --dry-run --json/);
    assert.match(policy, /must never use .*openspec init --force.*openspec update --force.*Decision Card approval/);
  }
  const root = await mkdtemp(path.join(tmpdir(), "lifecycle-"));
  try {
    const dir = path.join(root, "openspec");
    await mkdir(path.join(dir, "packs", "presets"), { recursive: true });
    const lifecycle = {
      actions: {
        verify: { title: "Check", instructions: "Review café", description: "Offline" },
        audit: { instructions: "Read" },
      },
      triggers: [{ on: "change.apply.before", action: "verify", mode: "auto" }],
    };
    const ordered = {
      audit: { instructions: "Read" },
      verify: { description: "Offline", instructions: "Review café", title: "Check" },
    };
    const triggers = [{ action: "verify", mode: "auto", on: "change.apply.before" }];
    const check = async (presets, links) => {
      await writeFile(path.join(dir, "config.yaml"), JSON.stringify({ lifecycle, presets }));
      const bytes = JSON.stringify({ ...(links.length && { presets: links }), actions: ordered, triggers });
      const expected = createHash("sha256").update(bytes, "utf8").digest("hex");
      assert.equal(inspectPlanning(root).lifecycle.lifecycle_sha256, expected);
      return expected;
    };
    await check(undefined, []);
    await writeFile(path.join(dir, "packs", "presets", "local.yaml"), JSON.stringify({
      lifecycle: {
        actions: { watch: { instructions: "Observe" } },
        triggers: [{ on: "change.create.before", action: "watch", mode: "suggest" }],
      },
    }));
    ordered.watch = { instructions: "Observe" };
    triggers.unshift({ action: "watch", mode: "suggest", on: "change.create.before" });
    const expected = await check([
      { path: ".\\packs/", use: ["local"] },
      { repo: " example/repo ", sha: "A".repeat(40), use: ["remote"] },
    ], [
      { path: "packs", use: ["local"] },
      { repo: "example/repo", sha: "a".repeat(40), use: ["remote"] },
    ]);
    const policy = { lifecycle_policy: "trusted" };
    assert.match(inspectPlanning(root, policy).findings.join(), /uninspected preset/);
    assert.deepEqual(inspectPlanning(root, { ...policy, trusted_lifecycle_sha256: expected }).findings, []);
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
});

fixtureTest("OpenSpec probe budgets allow slow previews and keep discovery fast", async t => {
  const { supervisorReadiness, observeHost, probeContext } = await loadWiki("wiki-env-probe-host");
  const root = await scratch(t);
  await write(root, "AGENTS.md", "<!-- openspec-minimum: 2.4.2 -->");
  for (const binary of ["openspec", "openspec.cmd"]) {
    const calls = [];
    const hooks = offlineOpenSpec(root, { binary, calls });
    const command = (file, argv, options) => {
      const result = hooks.command(file, argv, options);
      if (argv.includes("update") && options.timeout < 3100) return { error: { code: "ETIMEDOUT" } };
      return result;
    };
    assert.equal(supervisorReadiness(root, { ...hooks, command }).status, "ok");
    assert.deepEqual(calls.map(({ argv }) => argv.slice(binary === "openspec" ? 0 : 1).join(" ")), readinessChecks);
    for (const { options } of calls) {
      assert.equal(options.timeout, 15000);
      assert.equal(options.windowsHide, true);
      assert.equal(options.shell, false);
      assert.equal(options.env.OPENSPEC_NO_UPDATE_CHECK, "1");
    }
  }
  const calls = [];
  const hooks = offlineOpenSpec(root, { calls });
  hooks.filesystem.statSync = file => ({ isFile: () => ["/fixture/openspec", "/fixture/git"].includes(file) });
  observeHost(probeContext(hooks), { online: true });
  assert.deepEqual(calls.map(({ argv, options }) => [argv, options.timeout]), [
    [["version", "--json", "--check"], 3000], [["--version"], 3000],
  ]);
});

fixtureTest("OpenSpec probe timeouts identify the check without leaking private evidence", async t => {
  const { supervisorReadiness } = await loadWiki("wiki-env-probe");
  const root = await scratch(t);
  await write(root, "AGENTS.md", "<!-- openspec-minimum: 2.4.2 -->");
  for (const check of [...readinessChecks, "--version"]) {
    for (const timeout of [undefined, 87]) {
      const calls = [];
      const report = check === "--version" ? { status: 1, stderr: "unknown command 'version'" } : undefined;
      const hooks = offlineOpenSpec(root, { binary: "openspec.cmd", calls, report });
      const command = (file, argv, options) => {
        const result = hooks.command(file, argv, options);
        if (argv.slice(1).join(" ") !== check) return result;
        return { ...result, stderr: "private member", error: { code: "ETIMEDOUT", message: root } };
      };
      const budget = timeout ?? (check === "--version" ? 3000 : 15000);
      assert.deepEqual(supervisorReadiness(root, { ...hooks, command, timeout }), {
        status: "fail", message: `OpenSpec: openspec ${check} timed out after ${budget} ms`,
      });
      assert.equal(calls.at(-1).options.timeout, budget);
      assert.equal(calls.at(-1).argv.slice(1).join(" "), check);
    }
  }
  const drift = offlineOpenSpec(root, { preview: { changes: [{ skillsScope: "project" }] } });
  const result = supervisorReadiness(root, drift);
  assert.equal(result.status, "fail");
  assert.match(result.message, /Review openspec update --dry-run --json/);
});

fixtureTest("Supervisor holds untrusted lifecycle actions within the phase grant", async () => {
  const { supervisorReadiness } = await loadWiki("wiki-env-probe");
  const scratch = await realpath(await mkdtemp(path.join(tmpdir(), "supervisor-pin-")));
  const root = path.join(scratch, "product");
  try {
    await mkdir(root);
    await checkReadinessRoots(supervisorReadiness, scratch);
    const marker = "<!-- openspec-minimum: 2.5.0 -->";
    const calls = [];
    const check = (options = {}, store) => supervisorReadiness(root, offlineOpenSpec(root, { ...options, calls }), store);
    assert.equal(check().status, "skip");
    const policy = path.join(root, "AGENTS.md");
    const hooks = offlineOpenSpec(root);
    const reads = [];
    hooks.readFileBytes = (file, limit, options) => {
      reads.push([file, limit, options.missing]);
      throw Object.assign(new Error("Missing file"), { code: "ENOENT" });
    };
    assert.equal(supervisorReadiness(root, hooks).status, "skip");
    assert.deepEqual(reads, [[policy, 1024 * 1024, true]]);
    hooks.readFileBytes = () => { throw Object.assign(new Error("Permission denied"), { code: "EACCES" }); };
    assert.match(supervisorReadiness(root, hooks).message, /verify the project AGENTS\.md/);
    const invalid = { status: "fail", message: "OpenSpec: verify the project AGENTS.md" };
    const outside = path.join(scratch, "outside");
    await mkdir(outside);
    await write(outside, "policy.md", marker);
    const windows = process.platform === "win32";
    await symlink(windows ? outside : path.join(outside, "policy.md"), policy, windows ? "junction" : "file");
    assert.deepEqual(check(), invalid);
    fs.unlinkSync(policy);
    await writeFile(policy, Buffer.alloc(1024 * 1024 + 1));
    assert.deepEqual(check(), invalid);
    assert.equal(calls.length, 0);
    const prose = "Use openspec-minimum for higher floors. Example: <!-- openspec-minimum: 9.0.0 -->";
    await write(root, "AGENTS.md", prose);
    assert.equal(check().status, "skip");
    const example = "<!-- openspec-minimum: 9.0.0 -->";
    const examples = [prose, "    " + example, "```html", example, "```",
      "  ~~~~markdown", "~~~", example, "~~~~~"].join("\n");
    await write(root, "AGENTS.md", examples);
    assert.equal(check().status, "skip");
    assert.equal(calls.length, 0);
    await write(root, "AGENTS.md", examples + "\n" + marker);
    assert.match(supervisorReadiness(root, { env: {} }).message, /missing/);
    const outdated = check({ version: "2.4.2" });
    assert.equal(outdated.status, "fail");
    assert.match(outdated.message, /2.5.0/);
    assert.equal(check({ version: "2.10.0" }).status, "ok");
    const posix = offlineOpenSpec(root, { calls, report: { status: 0, stdout: JSON.stringify({
      schemaVersion: 1, version: "2.5.0", install: { scope: "global", packageManager: "npm" },
    }) } });
    posix.filesystem.realpathSync = file => path.posix.join(path.posix.dirname(file),
      "node_modules/@fission-ai/openspec/bin/openspec.js");
    const symlinked = supervisorReadiness(root, posix);
    assert.equal(symlinked.status, "ok");
    assert.match(symlinked.message, /npm/);
    for (const binary of ["openspec.cmd", "openspec.ps1"]) {
      const first = calls.length;
      const result = check({ binary });
      assert.equal(result.status, "ok");
      assert.match(result.message, /npm/);
      assert.equal(calls[first].file, process.execPath);
      assert.match(calls[first].argv[0], /openspec\.js$/);
    }
    for (const report of [{ status: 0, stdout: "not JSON" },
      { status: 1, stderr: "unknown command 'version'" },
      { status: 0, stdout: JSON.stringify({ schemaVersion: 1, version: "9.0.0",
        install: { scope: "global", packageManager: "npm" } }) }]) {
      assert.equal(check({ report }).status, "fail");
    }
    assert.equal(check({ preview: { notes: undefined } }).status, "ok");
    for (const preview of [{ notes: null }, { notes: undefined, asks: true }, { changes: ["global"] }, { failures: [1] }, { asks: null },
      { globalSkills: { changes: [{ edit: "unknown" }] } }, { globalSkills: { changes: [{ edit: "edited" }] } }]) {
      assert.equal(check({ preview }).status, "fail");
    }
    gitIn(root, "init", "-qb", "main");
    commitFixture(root);
    const personal = path.join(scratch, "private-member");
    const linked = path.join(scratch, "linked");
    const store = path.join(scratch, "external-store");
    await mkdir(personal);
    await mkdir(store);
    const stat = await lstat(personal, { bigint: true });
    const pin = { path: personal, device: String(stat.dev), inode: String(stat.ino), uid: String(stat.uid) };
    const externalStart = calls.length;
    const inspect = (member, roots) => check({ config: roots ? { worksetRoots: roots } : {},
      worksets: [{ name: "private-name", members: [{ path: member }] }] }, store);
    assert.equal(inspect(root).status, "fail");
    gitIn(root, "worktree", "add", "-qb", "change/example", linked);
    assert.equal(inspect(personal, [pin]).status, "ok");
    const alias = path.join(root, "alias");
    await symlink(personal, alias, process.platform === "win32" ? "junction" : "dir");
    for (const result of [inspect(linked), inspect(store), inspect(root), inspect(alias), inspect(personal, [store]),
      inspect(personal, [{ ...pin, inode: "999999999999999999999" }]), inspect(personal + path.sep + ".")]) {
      assert.equal(result.status, "fail");
      assert.match(result.message, /workset/i);
      assert.doesNotMatch(JSON.stringify(result), /private-name|private-member|external-store|supervisor-pin-/);
    }
    assert.ok(calls.some(({ argv }) => argv.join(" ") === "workset list --json"));
    for (const [index, { argv, options }] of calls.entries()) {
      assert.equal(options.shell, false);
      assert.equal(options.env.OPENSPEC_NO_UPDATE_CHECK, "1");
      assert.ok(!argv.includes("--check") && !argv.includes("--force") && !argv.includes("open"));
      if (argv.includes("update")) assert.equal(options.cwd, index < externalStart ? root : store);
    }
    await write(root, "AGENTS.md", marker + "\n" + marker);
    assert.equal(check({ version: "3.0.0" }).status, "fail");
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
  for (const file of ["SKILL.md", "references/driver-safeguards.md"]) {
    const source = await readFile(new URL("release-train-supervisor/" + file, skills), "utf8");
    const rule = source.replace(/\s+/g, " ");
    if (file === "SKILL.md") assert.match(rule, /driver-safeguards\.md#openspec-admission/);
    else assert.match(rule, /worksetRoots.*linked worktree.*store/);
    assert.match(rule, /lifecycle:.{0,110}untrusted.{0,100}phase grant/i, file);
    assert.match(rule, /mode: auto.{0,130}trusted_lifecycle_sha256.{0,60}operator Decision Card/, file);
    assert.match(rule, /Never widen .scope_paths.,.{0,120}skip.{0,50}reviews.{0,30}gates.{0,70}remote Git\/GitHub/, file);
    if (file === "SKILL.md") continue;
    assert.match(rule, /lifecycleError.{0,80}stop/i);
    assert.match(rule, /Never self-pin/);
    assert.match(rule, /mode: suggest.{0,90}authorization/);
    assert.match(rule, /charter\.boundaries.{0,150}spend/);
    assert.ok(rule.includes("JSON.stringify({ ...(links.length && { presets: links }), actions: ordered, triggers })"));
    assert.match(rule, /trusted_lifecycle_sha256. pin with .lifecycle_policy: trusted.*PROJECT\.md. frontmatter or gitignored ._meta\/local\.md/);
  }

  const guide = await readFile(new URL("../docs/delivery-operations.md", import.meta.url), "utf8");
  const paragraph = guide.split(/\r?\n\r?\n/).find(p => p.startsWith("Treat OpenSpec 2.4"))?.replace(/\s+/g, " ");
  assert.ok(paragraph, "missing lifecycle guidance");
  assert.match(paragraph, /linked presets as untrusted data.*Stop on .lifecycleError/);
  assert.match(paragraph, /mode: auto.*independently reviewed .trusted_lifecycle_sha256.*operator Decision Card.*Never self-pin/);
  assert.match(paragraph, /mode: suggest.*frozen Goal Contract and active phase grant/);
  assert.match(paragraph, /cannot widen scope, change charter boundaries, weaken invariants, skip reviews or gates, exceed spend caps or initiate remote Git\/GitHub writes/);
});

fixtureTest("Refinery serializes one origin and requires bound rebase, gates, merge and main CI", async (t) => {
  await t.test("cross-fork snapshots preserve operator advice and classify external waits", async t => {
    const { snapshot } = await loadSupervisor("pr-watch-snapshot");
    const { refinery, handoffContribution } = await loadSupervisor("wave-train");
    const head = "c".repeat(40);
    const connection = nodes => ({ nodes, totalCount: nodes.length, pageInfo: { hasNextPage: false } });
    const check = { __typename: "CheckRun", isRequired: true, name: "test", status: "COMPLETED", conclusion: "SUCCESS" };
    const pr = { state: "OPEN", isDraft: false, headRefOid: head, mergeStateStatus: "BLOCKED",
      baseRefName: "main", baseRepository: { nameWithOwner: "upstream/widget" }, headRepository: { nameWithOwner: "fork/widget" },
      reviewThreads: connection([]), reviewDecision: "REVIEW_REQUIRED", createdAt: "2026-01-01T10:00:00Z",
      commits: { nodes: [{ commit: { oid: head, statusCheckRollup: { contexts: connection([check]) } } }] } };
    const runs = [];
    const transport = {
      async gh(args) {
        if (args[1] === "graphql") {
          assert.ok(args.includes("owner=upstream"));
          assert.match(args[5], /headRepository/);
          return { data: { repository: { pullRequest: pr } } };
        }
        const endpoint = args.at(-1);
        if (endpoint.endsWith("attempts/1/jobs?per_page=100")) return { total_count: 1, jobs: [{
          id: 2, run_id: 1, head_sha: head, status: "completed", conclusion: "cancelled", steps: [], labels: ["ubuntu-latest"],
          name: "checks", check_run_url: "https://api.github.com/repos/upstream/widget/check-runs/3",
        }] };
        if (endpoint.endsWith("/check-runs/3")) return { id: 3, head_sha: head, app: { slug: "github-actions" },
          output: { annotations_count: 1 } };
        if (endpoint.endsWith("annotations?per_page=100")) return [{ annotation_level: "failure",
          message: "The job was not acquired by Runner of type hosted even after multiple attempts." }];
        assert.equal(args.at(-1), "repos/upstream/widget/actions/runs?head_sha=" + head + "&per_page=20");
        return { total_count: runs.length, workflow_runs: runs };
      },
      async status() { return { components: [{ id: "br0l2tvcx85d", status: "operational" }] }; },
    };
    const observe = authority => snapshot(["--repo", "upstream/widget", "--pr", "42",
      ...(authority ? ["--merge-authority", authority] : [])], transport, Date.parse("2026-01-02T00:00:00Z"), async () => {});
    const operator = await observe();
    assert.deepEqual(await observe("operator"), operator);
    assert.equal(operator.isCrossFork, true);
    assert.equal(operator.headRepository, "fork/widget");
    assert.equal(operator.baseRepository, "upstream/widget");
    assert.equal(operator.state, "WEBHOOK_MISSING_REOPENABLE");
    await t.test("operator identity survives a deleted fork or transfer, external identity stays strict", async () => {
      const { headRepository, baseRepository } = pr;
      try {
        pr.headRepository = null;
        const deleted = await observe();
        assert.equal(deleted.state, operator.state);
        assert.equal(deleted.baseRepository, "upstream/widget");
        assert.equal(deleted.isCrossFork, undefined);
        await assert.rejects(observe("external"), /repository identity/);
        pr.headRepository = headRepository;
        pr.baseRepository = { nameWithOwner: "renamed/widget" };
        const transferred = await observe();
        assert.equal(transferred.baseRepository, "renamed/widget");
        assert.equal(transferred.isCrossFork, true);
        assert.equal(transferred.state, operator.state);
        await assert.rejects(observe("external"), /repository identity/);
      } finally {
        Object.assign(pr, { headRepository, baseRepository });
      }
    });
    await t.test("review blocking without checks still investigates missing CI", async () => {
      const rollup = pr.commits.nodes[0].commit.statusCheckRollup;
      try {
        rollup.contexts = connection([]);
        const missing = await observe("external");
        assert.equal(missing.state, "WEBHOOK_MISSING_REOPENABLE");
        assert.equal(missing.maintainerWaitReason, undefined);
      } finally {
        rollup.contexts = connection([check]);
      }
    });
    const waiting = await observe("external");
    assert.equal(waiting.state, "RUNNING");
    assert.equal(waiting.mergeStateStatus, "BLOCKED");
    assert.equal(waiting.maintainerWait, true);
    assert.equal(waiting.maintainerWaitReason, "review_blocked");
    const retired = [];
    const handoff = {
      project: { project_key: "widget", repository: "fork/widget", merge_authority: "external", upstream_repository: "upstream/widget" },
      branch: "main", changeId: "test-01arz3ndektsv4rrffq69g5fav", head, gateHead: head, reviewHead: head, snapshot: waiting,
      moveBrief: args => ({ project: args.project, change_id: args["change-id"], lane: args.lane, status: args.lane,
        upstream_pr: args["upstream-pr"], contributed_date: args["contributed-date"], contributed_commit: args["contributed-commit"] }),
      retireTimers: id => retired.push(id),
    };
    const now = Date.parse("2026-01-02T00:00:00Z");
    const submit = (changes = {}, options = {}) => handoffContribution({
      ...handoff, ...changes,
    }, { now, ...options });
    assert.equal(waiting.observedAt, new Date(now).toISOString());
    for (const observedAt of [undefined, "yesterday", new Date(now + 1).toISOString(), new Date(now - 900001).toISOString()]) {
      await assert.rejects(submit({ snapshot: { ...waiting, observedAt } }), /fresh/);
    }
    await assert.rejects(submit({}, { now: now + 101, maxSnapshotAgeMs: 100 }), /fresh/);
    const running = { ...waiting, maintainerWait: false, requiredChecks: [] };
    await assert.rejects(submit({ snapshot: running }), /unverified/);
    await assert.rejects(submit({ snapshot: { ...waiting, requiredChecks: [{ status: "FAILURE" }] } }), /unverified/);
    await assert.rejects(submit({ snapshot: { ...waiting, state: "GITHUB_ACTIONS_OUTAGE" } }), /unverified/);
    await assert.rejects(submit({ reviewHead: "b".repeat(40) }), /reviewed/);
    await assert.rejects(submit({ branch: "other" }), /unverified/);
    await assert.rejects(submit({ moveBrief: () => null }), /Reconcile/);
    assert.deepEqual(retired, []);
    assert.equal((await submit()).lane, "contributed");
    assert.deepEqual(retired, [handoff.changeId]);
    assert.equal((await submit({ snapshot: { ...running, requiredChecks: [{ status: "PENDING" }] } })).lane, "contributed");
    pr.mergeStateStatus = "CLEAN";
    const clean = await observe("external");
    assert.equal(clean.state, "CLEAN");
    assert.equal((await submit({ snapshot: clean })).lane, "contributed");
    await t.test("only RUNNING handoffs can have outstanding required checks", async () => {
      const passing = ["SUCCESS", "SKIPPED", "NEUTRAL"].map(status => ({ status }));
      assert.equal((await submit({ snapshot: { ...clean, requiredChecks: passing } })).lane, "contributed");
      for (const status of ["PENDING", "ACTION_REQUIRED"]) {
        const requiredChecks = [...passing, { status }];
        await assert.rejects(submit({ snapshot: { ...clean, requiredChecks } }), /unverified/);
        const snapshot = { ...running, requiredChecks, maintainerWait: status === "ACTION_REQUIRED" };
        assert.equal((await submit({ snapshot })).lane, "contributed");
      }
    });
    pr.mergeStateStatus = "BLOCKED";
    pr.reviewDecision = null;
    assert.equal((await observe("external")).adviceWithheld, true);
    check.conclusion = "ACTION_REQUIRED";
    assert.equal((await observe("external")).maintainerWaitReason, "action_required");
    runs.push({ id: 1, status: "completed", conclusion: "action_required", head_sha: head });
    check.conclusion = "SUCCESS";
    assert.equal((await observe("external")).maintainerWaitReason, "action_required");
    check.conclusion = "FAILURE";
    assert.equal((await observe("external")).state, "REAL_CI_FAILURE");
    await assert.rejects(observe("unknown"), /Usage/);
    runs[0] = { ...runs[0], run_attempt: 1, conclusion: "failure" };
    check.conclusion = "CANCELLED";
    check.detailsUrl = "https://github.com/upstream/widget/actions/runs/1/job/2";
    const outage = await observe("external");
    assert.equal(outage.state, "RUNNER_OUTAGE_RERUNNABLE");
    assert.equal(outage.reruns[0].command, undefined);
    assert.equal((await observe("operator")).reruns[0].command, "gh run rerun 1 --failed");
    assert.equal(refinery({ action: "acquire", mergeAuthority: "external" }).skipped, true);
    assert.throws(() => refinery({ action: "check-merge", mergeAuthority: "external" }), /forbids/);
  });
  const root = await scratch(t);
  const upstream = path.join(root, "origin");
  const repo = path.join(root, "candidate");
  const sibling = path.join(root, "sibling");
  const records = path.join(root, "records");
  await mkdir(upstream);
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  gitIn(upstream, "init", "-qb", "main");
  for (const [file, text] of [["candidate.txt", "old\n"], ["main.txt", "old\n"], ["versions.txt", "approved\n"]]) {
    await write(upstream, file, text);
  }
  gitIn(upstream, "add", "--all");
  commitFixture(upstream);
  cloneFixture(root, upstream, repo, "-q");
  cloneFixture(root, upstream, sibling, "-q");
  for (const checkout of [repo, sibling, upstream]) {
    gitIn(checkout, "config", "user.name", "Refinery Test");
    gitIn(checkout, "config", "user.email", "refinery@example.com");
  }
  gitIn(repo, "switch", "-qc", "candidate");
  await write(repo, "candidate.txt", "new\n");
  gitIn(repo, "commit", "-qam", "candidate change");
  const initial = gitIn(repo, "rev-parse", "HEAD");
  const cli = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
  const invoke = (checkout, action, ...args) => JSON.parse(run(process.execPath,
    [cli, "refinery", action, "--repo", checkout, "--records-root", records, ...args]));
  const acquire = (checkout, candidate) => invoke(checkout, "acquire", "--candidate", candidate,
    "--gate", "tests", "--gate", "build", "--companion", "versions.txt");

  const { record } = acquire(repo, "candidate");
  const claim = record.claim;
  const act = (action, ...args) => invoke(repo, action, "--claim", claim, ...args);
  const advance = (stage, evidence) => act("advance", "--stage", stage, "--evidence", JSON.stringify(evidence));
  assert.equal(record.initial_head, initial);
  assert.equal(invoke(sibling, "inspect").record.claim, claim);
  assert.throws(() => acquire(sibling, "sibling"), /holds the active/);
  assert.throws(() => invoke(sibling, "release", "--claim", claim), /candidate checkout/);
  assert.throws(() => act("release"), /green CI/);
  assert.throws(() => act("check-merge"), /verified candidate/);
  assert.throws(() => advance("verified", {}), /stages must advance in order/);

  await write(upstream, "main.txt", "fresh main\n");
  gitIn(upstream, "commit", "-qam", "main advanced");
  gitIn(repo, "fetch", "-q", "origin", "main");
  const base = gitIn(repo, "rev-parse", "origin/main");
  assert.throws(() => advance("rebased", { head: initial, base, companions: ["versions.txt"], reference: "rebase" }), /clean and rebased/);
  gitIn(repo, "rebase", "origin/main");
  const head = gitIn(repo, "rev-parse", "HEAD");
  const rebase = { head, base, companions: ["versions.txt"], reference: "reviewed companion scope" };
  assert.throws(() => advance("rebased", { ...rebase, companions: [] }), /approved companion/);
  await write(repo, "outside.txt", "off-scope\n");
  gitIn(repo, "add", "outside.txt");
  gitIn(repo, "commit", "-qm", "off-scope change");
  assert.throws(() => advance("rebased", { ...rebase, head: gitIn(repo, "rev-parse", "HEAD") }), /outside the candidate/);
  gitIn(repo, "reset", "--hard", head);
  advance("rebased", rebase);
  const passed = { status: "passed", reference: "local gate evidence" };
  assert.throws(() => advance("verified", { head, gates: { tests: passed } }), /Every required gate/);
  advance("verified", { head, gates: { tests: passed, build: passed } });
  assert.throws(() => advance("merged", { head, candidate: head, reference: "merge record" }), /refreshed origin\/main/);
  gitIn(repo, "fetch", "-q", "origin", "main");
  assert.equal(act("check-merge").merge_ready, true);
  assert.throws(() => advance("rebased", rebase), /authorized fetch after the preceding Refinery checkpoint/);
  gitIn(repo, "fetch", "-q", "origin", "main");
  const refreshed = advance("rebased", rebase).record;
  assert.equal(refreshed.merge_admitted_at, null);
  assert.deepEqual(refreshed.checklist.map(({ stage }) => stage), ["rebased"]);
  advance("verified", { head, gates: { tests: passed, build: passed } });
  gitIn(repo, "fetch", "-q", "origin", "main");
  assert.equal(act("check-merge").merge_ready, true);

  await t.test("runner requires Refinery admission before the operator merge and verified shipment", async () => {
    const { driveWave } = await loadSupervisor("wave-train-runner-stages");
    const events = [];
    const project = "alpha";
    const grant = { project, issued_at_ms: Date.now(), expires_at_ms: Date.now() + 7200000,
      max_wall_hours: 1, max_waves: 1 };
    const state = { stage: "INTEGRATE", round: 1, change: exampleId, workspace: repo, merge_authority: "operator",
      head, reviewed: head, wave: 1, grant: digest("grant"), claim: { adapter: "herdr", claim_id: "fixture",
        handover_sha256: digest("handover") } };
    let shipment, proof, observations = 0;
    const context = { state, root: records, grant, pipeline: { max_review_rounds: 2 },
      host: { vault: upstream, candidate: () => gitIn(repo, "rev-parse", "HEAD") === head,
        command() {
          assert.equal(++observations, 1, "must not re-poll a merged PR");
          return { state: "CLEAN", head, repository: "team/alpha", pr: 1 };
        } },
      save: fields => Object.assign(state, fields),
      check(operation) {
        if (operation === "RETIRE") throw new Error("Reached retirement");
        return { wiki_write_authority: true };
      },
      effect(name, runEffect) {
        events.push(name);
        const admission = runEffect();
        assert.equal(admission.merge_ready, true);
        return admission;
      },
      action(name, data) {
        events.push(name);
        switch (name) {
          case "integration-1-driver-pr":
            return { head, submitted: true, repository: "team/alpha", number: 1, project };
          case "integration-1-refinery": return { claim };
          case "integration-1-protected-merge": {
            assert.equal(data.claim, claim);
            assert.equal(events.at(-2), "integration-1-merge-check");
            gitIn(upstream, "fetch", "-q", repo, "candidate");
            gitIn(upstream, "merge", "--no-ff", "-qm", "protected merge fixture", "FETCH_HEAD");
            const commit = gitIn(upstream, "rev-parse", "HEAD");
            proof = { project, change_id: exampleId, integrated: commit, verification: { passed: true, head },
              review: { independent: true, head, verdict: "APPROVE" } };
            shipment = { change_id: exampleId, candidate: head, commit, receipt: digest(JSON.stringify(proof)) };
            return { head, integrated: true };
          }
          case "integration-1-launch-evidence":
            return { outcome: "launched", prior_session: "a", successor_session: "b", native_session_verified: true,
              fresh_session_verified: true, shipments: [shipment] };
          case "integration-1-brief-ship":
            assert.deepEqual(data.item, shipment);
            return shipment;
          default: assert.fail(name);
        }
      },
      read(name, sha) {
        assert.equal(name, exampleId + ".json");
        assert.equal(sha, digest(JSON.stringify(proof)));
        return proof;
      },
      put(name, value) {
        assert.equal(name, "launch.json");
        assert.deepEqual(value.shipments, [shipment]);
        return digest(JSON.stringify(value));
      },
    };
    // Interrupt each operation first before dispatch, then after dispatch but
    // before journaling the result. Reconcile from the simulated remote ledger.
    const ledger = new Map();
    const crashes = ["protected-merge", "launch-evidence", "brief-ship"]
      .flatMap(name => ["before", "after"].map(point => point + ":integration-1-" + name));
    const interrupt = key => {
      if (crashes[0] !== key) return;
      crashes.shift();
      throw new Error("Interrupted " + key);
    };
    for (const method of ["action", "effect"]) {
      const run = context[method];
      context[method] = async (name, data) => {
        if (ledger.has(name)) return structuredClone(ledger.get(name));
        interrupt("before:" + name);
        const result = await run(name, data);
        ledger.set(name, result);
        interrupt("after:" + name);
        return result;
      };
    }
    while (crashes.length) {
      const expected = crashes[0];
      await assert.rejects(driveWave(context), new RegExp("Interrupted " + expected));
      assert.equal(state.integration.snapshot.state, "CLEAN");
      if (ledger.has("integration-1-protected-merge")) state.integrationDeadline = Date.now() - 1000;
      if (!expected.endsWith("protected-merge")) assert.equal(state.integration.merged.integrated, true);
      context.state = structuredClone(state);
      context.save = fields => {
        Object.assign(state, fields);
        Object.assign(context.state, fields);
      };
    }
    await assert.rejects(driveWave(context), /Reached retirement/);
    assert.equal(new Set(events).size, events.length);
    assert.equal(events.at(-1), "integration-1-brief-ship");
  });
  const integrated = gitIn(upstream, "rev-parse", "HEAD");
  gitIn(repo, "fetch", "-q", "origin", "main");
  assert.throws(() => advance("merged", { head: base, candidate: head, reference: "wrong merge" }), /integrated head/);
  const merged = advance("merged", { head: integrated, candidate: head, reference: "protected merge record" });
  assert.throws(() => act("abandon", "--operator", "ops@example.com", "--reason", "Candidate withdrawn"),
    /after merge is recorded requires --force and --operator/);
  assert.throws(() => invoke(sibling, "abandon", "--force", "--reason", "Recovery"),
    /after merge is recorded requires --force and --operator/);
  assert.throws(() => invoke(sibling, "abandon", "--force", "--operator", "ops@example.com"), /non-empty --reason/);
  assert.throws(() => acquire(sibling, "sibling"), /holds the active/);
  assert.throws(() => act("release"), /green CI/);
  assert.throws(() => advance("green", { head, status: "green", reference: "candidate CI" }), /exact integrated head/);
  assert.throws(() => advance("green", { head: integrated, status: "red", reference: "main CI" }), /Green main CI/);
  advance("green", { head: integrated, status: "green", reference: "integrated main CI" });
  const released = act("release").record;
  assert.ok(released.released_at);
  assert.deepEqual(released.checklist.map(({ stage }) => stage), ["rebased", "verified", "merged", "green"]);
  const file = `refinery-${merged.repository}.json`;
  // Replay the fixture's merged checkpoint to exercise the separate recovery path.
  await write(records, file, JSON.stringify(merged.record));
  const postMergeRecovery = invoke(sibling, "abandon", "--force", "--operator", "ops@example.com",
    "--reason", "Integrated CI stayed red").record;
  assert.deepEqual(postMergeRecovery.checklist, merged.record.checklist);
  assert.equal(postMergeRecovery.abandon_operator, "ops@example.com");
  assert.equal(postMergeRecovery.abandon_reason, "Integrated CI stayed red");
  assert.equal(postMergeRecovery.outcome, "abandoned");
  assert.notEqual(acquire(sibling, "after-recovery").record.claim, claim);

  const { abandon_operator: _attribution, ...legacy } = postMergeRecovery;
  await write(records, file, JSON.stringify(legacy));
  assert.deepEqual(invoke(repo, "inspect").record, legacy);
  const next = acquire(sibling, "sibling");
  assert.notEqual(next.record.claim, claim);
  const reason = ["--reason", "Candidate withdrawn"];
  assert.throws(() => invoke(sibling, "abandon", ...reason), /claim for this candidate checkout/);
  assert.throws(() => invoke(repo, "abandon", "--claim", next.record.claim, ...reason), /claim for this candidate checkout/);
  assert.throws(() => invoke(repo, "abandon", "--force"), /non-empty --reason/);
  assert.throws(() => invoke(repo, "abandon", "--force", "--reason", "   "), /non-empty --reason/);
  assert.throws(() => invoke(repo, "abandon", "--force", ...reason, "--operator", " "), /non-empty identity/);
  assert.throws(() => invoke(repo, "abandon", "--force", ...reason, "--operator", "one", "--operator", "two"),
    /Duplicate Refinery option: operator/);
  assert.throws(() => invoke(repo, "inspect", "--operator", "one"), /Unknown option/);
  const abandoned = invoke(sibling, "abandon", "--claim", next.record.claim, ...reason).record;
  assert.equal(abandoned.outcome, "abandoned");
  assert.equal(abandoned.abandon_reason, "Candidate withdrawn");
  assert.ok(abandoned.released_at >= abandoned.acquired_at);
  assert.deepEqual(invoke(repo, "inspect").record, abandoned);
  assert.throws(() => invoke(repo, "abandon", "--force", ...reason), /requires an active claim/);
  const blocked = acquire(repo, "blocked");
  const recovered = invoke(sibling, "abandon", "--force", "--reason", "Claimant lost its checkout",
    "--operator", "ops@example.com").record;
  assert.equal(recovered.claim, blocked.record.claim);
  assert.equal(recovered.outcome, "abandoned");
  assert.equal(recovered.abandon_reason, "Claimant lost its checkout");
  assert.equal(recovered.abandon_operator, "ops@example.com");
  assert.deepEqual(invoke(repo, "inspect").record, recovered);
  await write(records, file, JSON.stringify({ ...recovered, abandon_operator: null }));
  assert.throws(() => invoke(repo, "inspect"), /Invalid Refinery abandonment/);
  await write(records, file, JSON.stringify(recovered));
  const successor = acquire(sibling, "successor");
  assert.notEqual(successor.record.claim, recovered.claim);
  assert.equal(successor.record.released_at, null);
  const { refinery } = await loadSupervisor("wave-train");
  const library = { action: "abandon", repo: sibling, recordsRoot: records, claim: successor.record.claim,
    reason: "Withdrawn via library", operator: "  operations lead  " };
  assert.throws(() => refinery({ ...library, operator: "invalid\nidentity" }), /non-empty identity/);
  assert.throws(() => refinery({ ...library, action: "inspect" }), /only supported on abandon/);
  assert.equal(refinery(library).record.abandon_operator, "operations lead");
  await write(records, file, JSON.stringify({ ...successor.record, released_at: successor.record.acquired_at }));
  assert.throws(() => acquire(repo, "candidate"), /Refinery record is corrupt/);
  await write(records, file, "{");
  assert.throws(() => invoke(repo, "inspect"), /Refinery record is corrupt/);
  assert.throws(() => invoke(repo, "abandon", "--force", ...reason), /Refinery record is corrupt/);
  await rm(path.join(records, file));
  await mkdir(path.join(records, file));
  assert.throws(() => acquire(repo, "candidate"), /confined regular file/);
});

fixtureTest("serialized publication rebase reconciles a companion and invalidates the prepared head", async t => {
  const repo = await scratch(t);
  gitIn(repo, "init", "-qb", "main");
  gitIn(repo, "config", "user.name", "Test");
  gitIn(repo, "config", "user.email", "test@example.com");
  await write(repo, "versions.md", "First: 1.0\nSecond: 1.0\n");
  gitIn(repo, "add", "versions.md");
  gitIn(repo, "commit", "-qm", "base");
  gitIn(repo, "switch", "-qc", "wave-second");
  await write(repo, "versions.md", "First: 1.0\nSecond: 1.1\n");
  gitIn(repo, "commit", "-qam", "second companion");
  const previouslyReviewed = gitIn(repo, "rev-parse", "HEAD");
  gitIn(repo, "switch", "-q", "main");
  await write(repo, "versions.md", "First: 1.1\nSecond: 1.0\n");
  gitIn(repo, "commit", "-qam", "first companion");
  const integrated = gitIn(repo, "rev-parse", "HEAD");
  gitIn(repo, "switch", "-q", "wave-second");
  assert.throws(() => gitIn(repo, "merge-base", "--is-ancestor", integrated, previouslyReviewed));
  assert.throws(() => gitIn(repo, "rebase", "main"), /could not apply/);
  await write(repo, "versions.md", "First: 1.1\nSecond: 1.1\n");
  gitIn(repo, "add", "versions.md");
  run("git", ["-C", repo, "-c", "core.editor=true", "rebase", "--continue"], {
    env: { ...process.env, GIT_EDITOR: "true", GIT_SEQUENCE_EDITOR: "true" },
  });
  assert.equal(gitIn(repo, "rev-parse", "HEAD^"), integrated);
  assert.notEqual(gitIn(repo, "rev-parse", "HEAD"), previouslyReviewed);
  assert.equal(gitIn(repo, "show", "HEAD:versions.md"), "First: 1.1\nSecond: 1.1");
});

fixtureTest("Orca orchestration reuses an exactly settled terminal and routes literal mail by identity", async () => {
  const { commandFor, orchestrationStartFor, orchestrationMailFor } = await loadSupervisor("orca-driver-adapter");
  const requestText = "literal $5 and 'quotes'";
  const bodySha256 = createHash("sha256").update(requestText).digest("hex");
  const binding = { runtime: "runtime", run: "run-id", worktree: path.resolve("fixture-worktree"),
    driver: "driver", change: exampleId, phase: "apply", request: "request", agent: "codex" };
  const reuse = { ...binding, terminal: "term-id", dispatch: "ctx-id", verified: true,
    settled: true, keptOpen: true };
  const input = {
    adapter: "orca", action: "launch", agent: "codex", binding, requestText, reuse,
    current: { ...binding, verified: true, driverState: "absent", reuse },
    authority: { ...binding, verified: true, action: "launch", reuse, requestSha256: bodySha256 },
    journal: { ...binding, verified: true, launchState: "absent", requestSha256: bodySha256, reuse },
    qualification: { ...binding, verified: true, adapter: "orca", shellFree: true, orchestrationStart: true,
      monitor: { verified: true, returnsToSupervisor: true, readback: true, retirement: true,
        readyToArm: true, reference: "fixture" },
      nativeApproval: { verified: true, approval: true, denial: true, sameSessionVerified: true, reference: "fixture" } },
  };
  const { argv, codexStartup } = orchestrationStartFor(input);
  assert.ok(argv.includes("--terminal"));
  assert.ok(argv.includes("--keep-open"));
  assert.ok(["--repo", "--name", "--agent"].every(flag => !argv.includes(flag)));
  assert.equal(argv.at(-2), requestText);
  assert.deepEqual(codexStartup, { nativeArgumentsSupported: false,
    configurationRoutes: ["host Codex configuration", "qualified argv-capable launcher"] });
  assert.ok(!argv.includes("-c"));
  const guardedBinding = { ...binding, project: "alpha", brief: { openspec_mode: "external-store" } };
  assert.throws(() => commandFor({ ...input, binding: guardedBinding }), /Missing OpenSpec store invariant/);
  const ordinaryLaunch = commandFor(input);
  assert.equal(ordinaryLaunch.allowed, true);
  assert.deepEqual(ordinaryLaunch.codexStartup, codexStartup);
  assert.ok(!ordinaryLaunch.argv.includes("-c"));
  for (const mismatch of [{ dispatch: "wrong" }, { terminal: "wrong" }, { worktree: path.resolve("elsewhere") },
    { verified: false }, { settled: false }]) {
    assert.throws(() => orchestrationStartFor({ ...input, reuse: { ...reuse, ...mismatch } }), /reuse/);
  }
  const fresh = orchestrationStartFor({ ...input, reuse: undefined }).argv;
  assert.equal(fresh[fresh.indexOf("--agent") + 1], "codex");
  assert.ok(["--repo", "--name", "--terminal"].every(flag => !fresh.includes(flag)));
  const mail = { binding: reuse, current: { ...reuse, message: "msg-id" },
    qualification: { ...reuse, adapter: "orca", shellFree: true } };
  assert.deepEqual(orchestrationMailFor({ ...mail, mail: { action: "reply", body: requestText, message: "msg-id" },
    authority: { ...reuse, action: "reply", message: "msg-id", bodySha256 } }),
  ["orchestration", "reply", "--id", "msg-id", "--run", "run-id", "--body", requestText, "--json"]);
  assert.deepEqual(orchestrationMailFor({ ...mail, mail: { action: "send", body: requestText, subject: "$5" },
    authority: { ...reuse, action: "send", subject: "$5", bodySha256 } }),
  ["orchestration", "send", "--run", "run-id", "--to", "term-id", "--dispatch-id", "ctx-id",
    "--subject", "$5", "--body", requestText, "--json"]);
  for (const action of ["reply", "send"]) {
    assert.throws(() => orchestrationMailFor({ ...mail,
      mail: { action, message: "msg-id", subject: "$5", body: "different" },
      authority: { ...reuse, action, message: "msg-id", subject: "$5", bodySha256 } }), /Unqualified/);
  }
  assert.throws(() => orchestrationMailFor({ ...mail,
    mail: { action: "reply", body: requestText, message: "msg-other" },
    authority: { ...reuse, action: "reply", message: "msg-id", bodySha256 } }), /identity differs/);
});

fixtureTest("retirement retries after an ambiguous terminal close and never falls back from Orca", async () => {
  const { retireDriver } = await loadSupervisor("driver-retirement");
  const binding = { adapter: "orca", runtime: "runtime", terminal: "term-id", dispatch: "ctx-id",
    worktree: path.resolve("fixture-worktree"), head: "a".repeat(40), branch: "change/fixture", change: exampleId };
  const state = { ...binding, verified: true, ownerVerified: true, linked: true, clean: true,
    git: "present", orca: "present", branchRetention: true, terminalState: "present", worker: "running" };
  const calls = [];
  const options = { binding, authority: { ...binding, verified: true, action: "retire" },
    observe: () => ({ ...state }), run: argv => {
      calls.push(argv);
      if (argv[2] === "worker-stop") state.worker = "settled";
      else if (argv[2] === "close") {
        state.terminalState = "absent";
        throw new Error("transport lost");
      } else {
        state.orca = "absent";
        state.git = "absent";
      }
    } };
  state.clean = false;
  await assert.rejects(() => retireDriver(options), /cleanliness/);
  assert.deepEqual(calls, []);
  state.clean = true;
  await assert.rejects(() => retireDriver(options), /transport lost/);
  assert.equal((await retireDriver(options)).retired, true);
  assert.equal((await retireDriver(options)).retired, true);
  assert.deepEqual(calls.map(argv => argv.slice(0, 3)), [
    ["orca", "orchestration", "worker-stop"], ["orca", "terminal", "close"], ["orca", "worktree", "rm"],
  ]);
});

fixtureTest("Core retirement removes only the owned terminal and quarantines eligible scratch", async t => {
  const { retireDriver } = await loadSupervisor("driver-retirement");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "retirement-")));
  t.after(() => removeScratch(root));
  const source = path.join(root, "active", "attempt");
  const destination = path.join(root, "quarantine", "attempt");
  for (const directory of [path.dirname(source), path.dirname(destination), source]) {
    await mkdir(directory, { mode: 0o700 });
  }
  const scratchIdentity = await lstat(source, { bigint: true });
  const binding = { adapter: "herdr-core", runtime: "runtime", terminal: "owned",
    worktree: path.join(root, "linked"), head: "a".repeat(40), branch: "change/fixture", change: exampleId };
  const state = { ...binding, verified: true, ownerVerified: true, linked: true, clean: true,
    git: "present", terminalState: "running" };
  const calls = [];
  const request = { binding, authority: { ...binding, action: "retire", verified: true,
    quarantine: { source, destination, device: String(scratchIdentity.dev), inode: String(scratchIdentity.ino) } },
    quarantine: { source, destination, verifyWindows: () => true }, observe: () => ({ ...state }),
    run: argv => {
      calls.push(argv);
      if (argv[1] === "kill") state.terminalState = "stopped";
      else if (argv[1] === "rm") state.terminalState = "absent";
      else state.git = "absent";
    } };
  await writeFile(path.join(source, "evidence"), "retained");
  state.clean = false;
  await assert.rejects(() => retireDriver(request), /cleanliness/);
  state.clean = true;
  state.ownerVerified = false;
  await assert.rejects(() => retireDriver(request), /custody/);
  state.ownerVerified = true;
  await assert.rejects(() => retireDriver({ ...request, authority: { ...request.authority,
    quarantine: { ...request.authority.quarantine, inode: String(scratchIdentity.ino + 1n) } } }), /Scratch custody/);
  assert.deepEqual(calls, []);
  assert.equal(await readFile(path.join(source, "evidence"), "utf8"), "retained");
  await retireDriver(request);
  await retireDriver(request);
  assert.deepEqual(calls, [["hc", "kill", "owned"], ["hc", "rm", "owned"],
    ["git", "worktree", "remove", "--", binding.worktree]]);
  assert.equal(await readFile(path.join(destination, "evidence"), "utf8"), "retained");
  const gitBinding = { ...binding, adapter: "git-only", terminal: undefined };
  const gitOnly = { binding: gitBinding, authority: { ...gitBinding, action: "retire", verified: true },
    observe: () => ({ ...state, ...gitBinding, nonOrcaHost: false }), run: request.run };
  await assert.rejects(() => retireDriver(gitOnly), /registry is unverified/);
  assert.equal(calls.length, 3);
  state.git = "present";
  await retireDriver({ ...gitOnly, observe: () => ({ ...state, ...gitBinding, nonOrcaHost: true }) });
  assert.deepEqual(calls.at(-1), ["git", "worktree", "remove", "--", binding.worktree]);
});

fixtureTest("companion preflight retains literal coupling and blocks unresolved plan scope", async t => {
  const { companionPreflight } = await loadSupervisor("companion-preflight");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "companion-")));
  t.after(() => removeScratch(root));
  const projectFile = path.join(root, "PROJECT.md");
  await writeFile(projectFile, "---\nparallel_companions: README.md\n---\n");
  const repo = fileURLToPath(new URL("../", import.meta.url)).replace(/[\\/]$/, "");
  const trackedPaths = ["AGENTS.md", ".claude-plugin/marketplace.json", "README.md",
    "docs/claude-installation.md", "docs/openspec-installation.md", "docs/delivery-operations.md",
    "docs/openspec-workflow.md", "tests/well-known-skills.test.mjs", "tests/claude-packaging.test.mjs",
    "tests/documentation.test.mjs", "tests/release-notes.test.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md"];
  const input = { repo, projectFile, trackedPaths, scope: trackedPaths.filter(file => file !== "README.md"),
    skill: "skills/delivery-operations/release-train-supervisor", distribution: true,
    parallel: [{ path: "docs/openspec-workflow.md", owner: "parallel-driver" }] };
  const result = companionPreflight(input);
  assert.equal(result.ready, false);
  assert.equal(result.observations.find(item => item.file === "README.md").scoped, false);
  assert.deepEqual(result.observations.find(item => item.file === "docs/openspec-workflow.md").conflicts,
    ["parallel-driver"]);
  assert.equal(result.observations.some(item => item.file === "docs/openspec-installation.md"), false);
  assert.equal(companionPreflight({ ...input, scope: trackedPaths }).ready, false);
  assert.equal(companionPreflight({ ...input, scope: trackedPaths,
    parallel: [{ ...input.parallel[0], resolved: true, reference: "verified union merge" }] }).ready, true);
  const portableSkill = "skills/local/portable";
  await mkdir(path.join(root, portableSkill), { recursive: true });
  await writeFile(path.join(root, portableSkill, "SKILL.md"), "---\nname: portable\nversion: 2.3.4\n---\n");
  await writeFile(path.join(root, "usage.md"), "Install portable 2.3.4.");
  await writeFile(projectFile, "---\nproject: portable\n---\n");
  const portable = companionPreflight({ repo: root, projectFile, skill: portableSkill,
    trackedPaths: [portableSkill + "/SKILL.md", "usage.md"], scope: [portableSkill + "/"],
    testFiles: [], guideFiles: ["usage.md"] });
  assert.equal(portable.ready, false);
  assert.equal(portable.observations[0].file, "usage.md");
  await writeFile(projectFile, "---\nparallel_companions:\n  - usage.md\n---\n");
  assert.throws(() => companionPreflight({ repo: root, projectFile, skill: portableSkill,
    trackedPaths: [portableSkill + "/SKILL.md", "usage.md"], scope: [portableSkill + "/"],
    testFiles: [], guideFiles: ["usage.md"] }), /explicit inline/);
});

fixtureTest("linked scanning uses only the approved fallback and checkout scope", async () => {
  const { scanLinkedCheckout } = await loadSupervisor("driver-closeout");
  const binding = { worktree: path.resolve("fixture-worktree"), head: "a".repeat(40), files: ["src/main.mjs"] };
  const calls = [];
  const options = {
    binding, grant: { ...binding, verified: true, aikido: true, openGrep: true },
    observe: () => ({ ...binding, verified: true, linked: true, clean: true, confinedFiles: true }),
    scanAikido: () => ({ exitCode: 2, diagnostic: "linked worktree .git is not a directory" }),
    scanOpenGrep: scope => {
      calls.push(scope);
      return { exitCode: 0, findings: [] };
    },
  };
  assert.equal((await scanLinkedCheckout(options)).backend, "opengrep");
  assert.deepEqual(calls, [{ cwd: binding.worktree, head: binding.head, files: binding.files }]);
  assert.equal((await scanLinkedCheckout({ ...options, scanAikido: () => ({ exitCode: 2, diagnostic: "offline" }) })).verdict, "failed");
  assert.equal((await scanLinkedCheckout({ ...options, scanOpenGrep: () =>
    ({ exitCode: 2, findings: [{ file: "src/main.mjs" }] }) })).verdict, "failed");
  await assert.rejects(() => scanLinkedCheckout({ ...options, grant: { ...options.grant, files: ["other.mjs"] } }), /authority/);
  assert.equal(calls.length, 1);
});

fixtureTest("exact-head watch waits for a late Deep Review and squash refuses drifting verified identities", async () => {
  const { settleExactPullRequest, verifiedSquashArguments } = await loadSupervisor("driver-closeout");
  const binding = { repository: "fixture/project", number: 12, head: "a".repeat(40) };
  const name = "Aikido Security: Deep Review";
  const settled = { ...binding, state: "complete", checks: [{ name, state: "success" }],
    reviewThreads: { totalUnresolved: 0 } };
  let time = 1;
  const options = { binding, deadline: 5000, requiredChecks: [], requireDeepReview: true, now: () => time,
    runtime: { verified: true, entrypoint: path.resolve("delivery.mjs"), sha256: "b".repeat(64) },
    pause: ms => { time += ms; },
    runWatch: ({ args, input }) => {
      assert.deepEqual(args, ["pr-watch", "--settle-all"]);
      assert.deepEqual(input.requiredChecks, [name]);
      return time === 1 ? { ...binding, state: "unverified", detail: "Check missing or ambiguous" } : settled;
    } };
  assert.deepEqual(await settleExactPullRequest(options), settled);
  assert.equal((await settleExactPullRequest({ ...options, runWatch: () => ({ ...binding, state: "changed-head" }) })).state, "changed-head");
  const identity = { ...binding, verified: true, accountId: 7, gitEmail: "fixture@example.com",
    emails: [{ email: "fixture@example.com", verified: true }] };
  const squash = { binding, settlement: settled,
    authority: { ...binding, verified: true, action: "protected-squash", accountId: 7,
      requiredChecks: [], requireDeepReview: true },
    readIdentity: () => identity };
  assert.deepEqual((await verifiedSquashArguments(squash)).slice(-4),
    ["--match-head-commit", binding.head, "--author-email", identity.gitEmail]);
  await assert.rejects(() => verifiedSquashArguments({ ...squash,
    settlement: { ...settled, checks: [{ name: "Build", state: "success" }] } }), /adopted exact-head check inventory/);
  await assert.rejects(() => verifiedSquashArguments({ ...squash,
    readIdentity: () => ({ ...identity, emails: [] }) }), /unverified/);
  for (const change of [{ gitEmail: "other@example.com" }, { accountId: 8 }]) {
    await assert.rejects(() => verifiedSquashArguments({ ...squash,
      readIdentity: () => ({ ...identity, ...change }) }), /unverified/);
  }
  for (const change of [{ state: "pending" }, { head: "c".repeat(40) }]) {
    await assert.rejects(() => verifiedSquashArguments({ ...squash,
      settlement: { ...settled, ...change } }), /settlement is missing/);
  }
  await assert.rejects(() => verifiedSquashArguments({ ...squash, authority: null }), /authority/);
});

fixtureTest("delivery watch runs from a private copy and rejects a drifted dependency", async t => {
  const { invokeDeliveryWatch } = await loadSupervisor("driver-closeout");
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "watch-copy-")));
  t.after(() => removeScratch(root));
  const pkg = path.join(root, "package");
  const records = path.join(root, "records");
  await mkdir(pkg, { mode: 0o700 });
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const entrypoint = path.join(pkg, "entry.mjs");
  const dependency = path.join(pkg, "dependency.mjs");
  const entrySource = 'import { state } from "./dependency.mjs"; import { readFileSync } from "node:fs";' +
    'const input = JSON.parse(readFileSync(process.argv[process.argv.indexOf("--input")+1]));' +
    'console.log(JSON.stringify({repository:input.repository,number:input.number,head:input.head,state,path:import.meta.url}));';
  const dependencySource = 'export const state = "complete";';
  await writeFile(entrypoint, entrySource);
  await writeFile(dependency, dependencySource);
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  const runtime = { verified: true, packageRoot: pkg, entrypoint, recordsDirectory: records, sha256: digest(entrySource),
    files: { "entry.mjs": digest(entrySource), "dependency.mjs": digest(dependencySource) } };
  const input = { repository: "fixture/project", number: 12, head: "a".repeat(40), timeoutMs: 10000 };
  const options = { runtime, input, args: ["pr-watch", "--settle-all"] };
  const result = invokeDeliveryWatch(options);
  assert.equal(result.state, "complete");
  assert.match(result.path, /\/records\/pr-watch-/);
  assert.deepEqual(await readdir(records), []);
  await writeFile(dependency, 'export const state = "unverified";');
  assert.throws(() => invokeDeliveryWatch(options), /Pinned delivery package bytes changed/);
  assert.deepEqual(await readdir(records), []);
});

fixtureTest("evaluation authenticates canonical grants and rejects altered fields", async () => {
  const { authenticate } = await loadSupervisor("evaluate-contribution");
  const { grant, publicKey, signRecord } = evaluationFixture();
  const valid = signRecord(grant);
  assert.deepEqual(authenticate(valid, publicKey), grant);
  for (const bad of [valid.replace("alpha", "other"), valid.replace("500", "501"),
    valid.replace("test", "echo"), valid.replace('{"body"', '{"body":"x","body"'),
    signRecord({ ...grant, extra: true }), signRecord({ ...grant, argv: [] }),
    signRecord({ ...grant, expires_at: new Date(0).toISOString() })]) {
    assert.throws(() => authenticate(bad, publicKey));
  }
  assert.throws(() => authenticate(valid, evaluationFixture().publicKey));
});

fixtureTest("evaluation ledger requires setup, excludes concurrent replay and detects deleted history", async t => {
  const { api, site, init, launches, run, grant, initialize } = await evaluationHost(t);
  await assert.rejects(run());
  assert.throws(() => api.initialize(site, init.replace("initialize", "other")));
  initialize();
  const before = await readdir(site.history);
  assert.equal((await run("preflight")).status, "ready");
  assert.deepEqual(await readdir(site.history), before);
  const results = await Promise.allSettled([run(), run()]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "fulfilled").value.status, "completed");
  assert.deepEqual(launches, [grant.argv]);
  await assert.rejects(run());
  await rm(site.history, { recursive: true, maxRetries: 6 });
  await mkdir(site.history);
  assert.throws(() => api.initialize(site, init));
  await assert.rejects(run());
  await rm(site.anchor, { recursive: true, maxRetries: 6 });
  await mkdir(site.anchor);
  assert.throws(() => api.initialize(site, init), /established/);
  assert.equal(launches.length, 1);
});

fixtureTest("evaluation binds both providers and never falls back to host execution", async t => {
  for (const provider of ["bwrap", "podman"]) {
    const { api, site, grant, launches, controls, run, initialize } = await evaluationHost(t, provider);
    initialize();
    for (const platform of ["win32", "darwin"]) assert.throws(() => api.requireLinux(platform), /unsupported/);
    const args = api.providerArgs(grant, "/fixture/source", "fixture", "ns", hostMountInfo);
    assert.equal(args.at(-grant.argv.length - 1), "0:42");
    assert.deepEqual(args.slice(-grant.argv.length), grant.argv);
    if (provider === "bwrap") {
      assert.deepEqual(args.slice(0, 7), ["--unshare-all", "--disable-userns", "--die-with-parent",
        "--new-session", "--cap-drop", "ALL", "--clearenv"]);
      assert.deepEqual(args.slice(args.indexOf("/fixture/source") - 1, args.indexOf("/fixture/source") + 2),
        ["--ro-bind", "/fixture/source", "/src"]);
    } else {
      for (const flag of ["--pull=never", "--cap-drop=ALL", "--read-only", "--security-opt=no-new-privileges:true",
        "--network=none", "--no-hosts", "--no-hostname", "--dns=none", "--ipc=private", "--shm-size=65536", "--image-volume=ignore",
        "--entrypoint=/usr/bin/python3", "--volume=/fixture/source:/src:ro"]) {
        assert.ok(args.includes(flag), flag);
      }
    }
    for (const field of ["commit_sha", "merge_base_sha", "snapshot_sha256", "cleanup_policy_sha256", "runtime_sha256"]) {
      await assert.rejects(run("run", { ...grant, [field]: "0".repeat(grant[field].length) }), /drift/);
    }
    const original = controls.inspect;
    controls.inspect = () => { throw Error("missing controls"); };
    await assert.rejects(run(), /missing controls/);
    controls.inspect = original;
    assert.equal(launches.length, 0);
    const result = await run();
    assert.equal(result.status, "completed");
    assert.deepEqual(launches, [grant.argv]);
    assert.doesNotMatch(JSON.stringify(result), /privileged/);
    const evidence = JSON.parse(await read(site.history, grant.run_id));
    assert.match(api.escapedExcerpt(evidence), /\\x1b/);
    await write(site.history, grant.run_id, JSON.stringify({ ...evidence, log_base64: "" }));
    await assert.rejects(run("run", { ...grant, run_id: "c".repeat(32) }), /unsettled/);
  }
});

fixtureTest("evaluation bounds raw output and resources and settles cancellation and partial startup", async t => {
  for (const expected of ["cpu-limit", "memory-limit", "log-limit", "elapsed-limit", "startup-failed", "cancelled"]) {
    const { controls, grant, run, initialize } = await evaluationHost(t);
    initialize();
    const abort = new AbortController();
    let disposed = 0;
    controls.dispose = async () => ++disposed === 1;
    controls.launch = async (g, monitor) => {
      if (expected === "cpu-limit") monitor.usage(g.cpu_ms, 0);
      if (expected === "memory-limit") monitor.usage(1, g.memory_bytes, true);
      if (expected === "log-limit") {
        monitor.output(Buffer.alloc(22, 255));
        monitor.output(Buffer.alloc(22, 0));
      }
      if (expected === "elapsed-limit") await new Promise(resolve => monitor.signal.addEventListener("abort", resolve));
      if (expected === "startup-failed") throw Error("partial launch");
      if (expected === "cancelled") abort.abort();
      assert.equal(monitor.signal.aborted, true);
      return 1;
    };
    grant.elapsed_ms = expected === "elapsed-limit" ? 5 : 2000;
    const result = await run("run", grant, abort.signal);
    assert.equal(result.status, expected);
    assert.equal(disposed, 1);
    if (expected === "log-limit") assert.equal(result.log_bytes, 32);
    await assert.rejects(run());
  }
});

fixtureTest("evaluation crash or unverified cleanup blocks even a new grant", async t => {
  for (const crash of [false, true]) {
    const { site, controls, launches, run, grant, initialize } = await evaluationHost(t);
    initialize();
    if (crash) await writeFile(path.join(site.anchor, grant.run_id), digest("pending"));
    else {
      controls.dispose = async () => { throw Error("busy"); };
      assert.equal((await run()).status, "cleanup-hold");
    }
    await assert.rejects(run("run", { ...grant, run_id: "b".repeat(32) }));
    assert.equal(launches.length, crash ? 0 : 1);
  }
});

fixtureTest("evaluation source materialization verifies git objects and rejects unsafe trees", async t => {
  const { materialize } = await loadSupervisor("evaluate-contribution");
  const { site } = await evaluationHost(t);
  const object = (type, data) => createHash("sha1").update(type + " " + data.length + "\0").update(data).digest("hex");
  const blob = Buffer.from("raw\r\n");
  const leaf = (name, mode = "100644") => Buffer.concat([Buffer.from(mode + " " + name + "\0"),
    Buffer.from(object("blob", blob), "hex")]);
  function checkout(tree, data = blob, dest) {
    const commit = Buffer.from("tree " + object("tree", tree) + "\n\nfixture");
    return materialize(object("commit", commit), type => ({ commit, tree, blob: data })[type], dest);
  }
  checkout(leaf("source"), blob, site.history);
  assert.deepEqual(await readFile(path.join(site.history, "source")), blob);
  for (const tree of [leaf(".git"), leaf(".."), leaf("link", "120000"), leaf("module", "160000"),
    Buffer.concat([leaf("File"), leaf("file")])]) assert.throws(() => checkout(tree));
  assert.throws(() => checkout(leaf("source"), Buffer.from("changed")));
  assert.throws(() => checkout(leaf("source"), Buffer.alloc(16777217)), /object-limit/);
});

fixtureTest("evaluation stub cgroup files exercise resourceGroup limits and settlement", {
  skip: process.platform !== "linux" ? "Stub cgroup settlement fixture requires Linux" : false,
}, async t => {
  const { api, site, grant } = await evaluationHost(t);
  const dir = site.history;
  const group = api.resourceGroup(dir, grant);
  for (const file of ["cgroup.kill", "cgroup.procs", "cpu.max", "memory.max", "memory.swap.max",
    "memory.oom.group", "pids.max", "cgroup.events", "cpu.stat", "memory.peak", "memory.events"]) {
    await write(dir, file, "");
  }
  await group.setup();
  assert.equal(await read(dir, "memory.max"), String(grant.memory_bytes));
  assert.equal(await read(dir, "memory.swap.max"), "0");
  assert.equal(await read(dir, "cpu.max"), "10000 10000");
  assert.equal(await read(dir, "pids.max"), "64");
  assert.throws(() => group.attest(), /group-proof/);
  await write(dir, "memory.swap.max", "max");
  assert.throws(() => group.attest(), /resource-drift/);
  await write(dir, "memory.swap.max", "0");
  await write(dir, "cgroup.events", "populated 0\n");
  await write(dir, "cpu.stat", "usage_usec 12500\n");
  await write(dir, "memory.peak", "32768\n");
  await write(dir, "memory.events", "oom 0\n");
  const usage = [];
  await group.settle({ usage(...sample) {
    usage.push(sample);
    assert.equal(fs.readFileSync(path.join(dir, "cgroup.kill"), "utf8"), "1");
    // Unlike kernel control files, regular fixture files prevent rmdir.
    for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, file));
  } });
  assert.deepEqual(usage, [[12.5, 32768, false]]);
  assert.equal(fs.existsSync(dir), false);
});

fixtureTest("evaluation cgroup controls refuse linked or missing files without creating replacements", {
  skip: process.platform !== "linux" ? "Linux cgroup control fixture requires Linux" : false,
}, async t => {
  const { api, site, grant } = await evaluationHost(t);
  const victim = path.join(site.anchor, "untouched");
  await writeFile(victim, "sentinel");
  await symlink(victim, path.join(site.history, "cpu.max"));
  await assert.rejects(async () => api.resourceGroup(site.history, grant).setup());
  assert.equal(await readFile(victim, "utf8"), "sentinel");
  fs.unlinkSync(path.join(site.history, "cpu.max"));
  await assert.rejects(async () => api.resourceGroup(site.history, grant).setup());
  assert.deepEqual(await readdir(site.history), []);
});

fixtureTest("evaluation stubbed bootstrap checks mount, namespace and descriptor gates", {
  skip: process.platform !== "linux" ? "Stubbed bootstrap uses Linux proc files" : false,
}, async () => {
  const { bootstrap } = await loadSupervisor("evaluate-contribution");
  // Exercise the real gate without requiring a delegated mount namespace on CI.
  const setup = String.raw`
import builtins, io, os, sys, types
if sys.argv[6] == "fd":
  os.pipe()
else:
  for fd in [int(name) for name in os.listdir("/proc/self/fd") if int(name) > 2]:
    try:
      os.close(fd)
    except OSError:
      pass
original = builtins.open
def fixture_open(file, *args, **kwargs):
  if file == "/proc/self/status":
    rows = original(file).readlines()
    assert any(line.startswith("NoNewPrivs:") for line in rows)
    assert any(line.startswith("CapEff:") for line in rows)
    fields = dict(NoNewPrivs="1", CapEff="0", CapPrm="0", CapBnd="0", CapAmb="0")
    if sys.argv[6] in fields:
      fields[sys.argv[6]] = "0" if sys.argv[6] == "NoNewPrivs" else "1"
    return io.StringIO("".join(k + ": " + v + "\n" for k,v in fields.items()))
  if file == "/proc/net/dev":
    return io.StringIO("".join(original(file).readlines()[:2]) + "lo: 0\n")
  if file == "/proc/self/mountinfo":
    assert any(line.split()[4] == "/" for line in original(file))
    return io.StringIO(sys.argv[5])
  return original(file, *args, **kwargs)
builtins.open = fixture_open
os.getcwd = lambda: "/work"
def statvfs(point):
  blocks = 17 if point == sys.argv[6] else 16
  return types.SimpleNamespace(f_flag=os.ST_RDONLY, f_blocks=blocks, f_frsize=4096)
os.statvfs = statvfs
`;
  const root = "10 1 8:1 /runtime / ro,relatime - ext4 /dev/root rw";
  const pivot = "9 1 0:4 /newroot / rw,nosuid - tmpfs tmpfs rw";
  const work = "11 1 0:1 / /work rw - tmpfs tmpfs rw";
  const shm = "13 1 0:3 / /dev/shm rw,nodev - tmpfs shm rw,size=64k";
  const mask = "12 1 0:2 /null /proc/kcore rw,nosuid shared:5 - devtmpfs udev rw";
  const run = (rows, fault = "") => childProcess.spawnSync("python3",
    ["-I", "-S", "-c", setup + bootstrap, "65536", "a,b,c,d,e,f", "0:42", "/bin/true", rows.join("\n") + "\n", fault],
    { input: "1", encoding: "utf8", timeout: 5000,
      stdio: fault === "fd" ? "pipe" : ["pipe", "pipe", "pipe", "pipe"] });
  for (const rows of [[pivot, root, work], [root, shm, mask, work], [root, work, "14 1 0:5 / /dev rw - tmpfs tmpfs rw"]]) {
    const clean = run(rows);
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stdout, "READY\n");
  }
  const badMounts = ["12 1 0:2 /ctr/hostname /etc/hostname rw - tmpfs tmpfs rw",
    "12 1 0:2 /dir /dev rw - tmpfs tmpfs rw", "12 1 0:2 / /tmp rw - tmpfs tmpfs rw",
    "12 1 0:2 /other /proc/kcore rw - devtmpfs udev rw", "12 1 0:42 / /dev rw - tmpfs tmpfs rw",
    "12 1 0:2 /host /dev/shm rw - tmpfs tmpfs rw", "12 1 0:2 / / rw - tmpfs tmpfs rw"];
  for (const [rows, fault] of [[[pivot, work]], ...badMounts.map(row => [[root, work, row]]),
    ...["/dev/shm", "/work", "NoNewPrivs", "CapEff", "fd"].map(field => [[root, work, shm], field])]) {
    const result = run(rows, fault);
    assert.equal(result.status, 125, result.stderr || JSON.stringify({ rows, fault }));
    assert.equal(result.stdout, "");
  }
});

fixtureTest("evaluation mountinfo drops empty rows and decodes escaped path bytes once", async () => {
  const { parseMountPoints } = await loadSupervisor("evaluate-contribution");
  assert.deepEqual(parseMountPoints(hostMountInfo), ["/", "/shared files"]);
  assert.deepEqual(parseMountPoints("1 2 0:1 / /a\\011b\\012c\\134040 rw - tmpfs tmpfs rw\r\n\r\n"),
    ["/a\tb\nc\\040"]);
  assert.throws(() => parseMountPoints("1 2 0:1 /\n"), /mountinfo/);
});

fixtureTest("evaluation teardown handles read-only files, mounted staging and residual directories", async t => {
  const { api, site } = await evaluationHost(t);
  const source = path.join(site.history, "source");
  await mkdir(source);
  await write(source, "data", "contents");
  await write(source, "tool", "#!/bin/false");
  fs.chmodSync(path.join(source, "data"), 0o444);
  fs.chmodSync(path.join(source, "tool"), 0o555);
  fs.chmodSync(source, 0o555);
  assert.match(api.treeDigest(source), /^[0-9a-f]{64}$/);
  const encoded = source.replaceAll("\\", "\\134").replaceAll(" ", "\\040");
  const mounted = () => api.parseMountPoints(hostMountInfo + "35 27 0:1 / " + encoded + " rw - tmpfs tmpfs rw\n");
  assert.throws(() => api.removeSource(source, { mounts: mounted }), /staging-mounted/);
  const mounts = () => api.parseMountPoints(hostMountInfo);
  assert.throws(() => api.removeSource(source, { mounts, entries: () => ["source"] }), /staging-remains/);
  assert.equal(fs.existsSync(source), false);
});

fixtureTest("evaluation guarded launch requires READY and kills on watchdog loss or combined output", async t => {
  for (const [behavior, expected] of [["bad", "prelaunch-proof"], ["pass", "log-limit"], ["timeout", "elapsed-limit"]]) {
    const { api, initialize, controls, grant, run } = await evaluationHost(t);
    initialize();
    grant.elapsed_ms = 10000;
    grant.log_bytes = behavior === "pass" ? 8 : 32;
    const events = [];
    const group = {
      attest: () => events.push("attest"), sample: () => events.push("sample"), kill: () => events.push("kill"),
    };
    const tools = { spawn: recordingChildren(events, behavior), namespace: String, groupRoot: "fixture",
      mountInfo: () => hostMountInfo };
    controls.launch = (g, monitor) => api.guardedLaunch(g, "source", "test", group, monitor,
      () => events.push("release"), tools);
    const result = await run();
    assert.equal(result.status, expected);
    assert.ok(events.includes("kill"));
    if (behavior === "bad") assert.ok(!events.includes("release"));
    if (behavior === "pass") {
      assert.equal(result.log_bytes, 8);
      assert.ok(events.indexOf("attest") >= 0 && events.indexOf("release") > events.indexOf("attest"));
      assert.ok(events.lastIndexOf("sample") > events.indexOf("release"));
    }
  }
});

fixtureTest("evaluation production controls verify real Git pins and settle both recorded providers", async t => {
  for (const provider of ["bwrap", "podman"]) {
    const { api, tools, site, events, grant, signRecord, qualification, comparison } = await evaluationRuntime(t, provider);
    assert.deepEqual(api.qualified(site, tools), qualification);
    assert.deepEqual(api.comparison(site, tools), comparison);
    const controls = api.linuxControls(site, tools);
    const raw = signRecord(grant);
    assert.equal((await api.evaluate(site, "preflight", raw, controls)).status, "ready");
    assert.deepEqual(events, []);
    const result = await api.evaluate(site, "run", raw, controls);
    assert.equal(result.status, "completed", JSON.stringify({ result, events }));
    assert.equal(result.log_bytes, 11);
    assert.equal(result.disposed, true);
    assert.deepEqual(events.filter(e => e !== "sample"), [
      "setup", "object", "object", "object", "watchdog", "provider", "attest", "settle",
      ...(provider === "podman" ? ["removed"] : []),
    ]);
    assert.deepEqual(await readdir(path.join(tools.state, "scratch")), []);
    if (provider === "bwrap") {
      const blocked = api.linuxControls(site, { ...tools, mounts: () => api.parseMountPoints("invalid") });
      await blocked.prepare(grant);
      assert.equal(await blocked.dispose(grant), false);
      const staging = path.join(tools.state, "scratch");
      const retained = await readdir(staging);
      assert.equal(retained.length, 1);
      api.removeSource(path.join(staging, retained[0]), tools);
    }
  }
});

fixtureTest("evaluation rejects stale comparisons, package drift and oversized Git responses", async t => {
  const { api, tools, site, signRecord, qualification, comparison } = await evaluationRuntime(t, "bwrap");
  for (const field of ["evaluator_sha256", "record_io_sha256"]) {
    await write(tools.policy, "qualification.json", signRecord({ ...qualification, [field]: digest("changed") }));
    assert.throws(() => api.qualified(site, tools), /qualification-drift/);
  }
  await write(tools.policy, "qualification.json", signRecord(qualification));
  for (const file of [tools.evaluator, tools.recordIO, path.dirname(tools.recordIO)]) {
    const stat = target => {
      const info = tools.stat(target);
      if (target === file) info.uid = 1000;
      return info;
    };
    assert.throws(() => api.qualified(site, { ...tools, stat }), /trust-custody/);
  }
  assert.throws(() => api.openSite({ ...tools, policy: path.join(tools.policy, "runtime") + path.sep + ".." }),
    /redirected-trust/);
  for (const delta of [{ observed_at: new Date(0).toISOString() }, { commit_sha: comparison.base_sha },
    { merge_base_sha: comparison.commit_sha }]) {
    await write(tools.policy, "comparison.json", signRecord({ ...comparison, ...delta }));
    assert.throws(() => api.comparison(site, tools), delta.observed_at ? /stale-source/ : /comparison-drift/);
  }
  await write(tools.policy, "comparison.json", signRecord(comparison));
  await write(tools.policy, "snapshot.json", "other");
  assert.throws(() => api.comparison(site, tools), /comparison-drift/);
  for (const code of ["ENOBUFS", "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"]) {
    const command = () => { throw Object.assign(Error("limit"), { code }); };
    assert.throws(() => api.sourceObject("blob", comparison.commit_sha, { ...tools, command }), /object-limit/);
  }
});

testRunnerAdapterFrames();

testRunnerSettlement();

testClaimExtension();

testIntegrationDeadline();
