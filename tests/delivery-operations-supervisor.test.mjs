import "./feedback-loop.mjs";
import { estimateFixtureDuration, fixtureTest } from "./test-shards.mjs";
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import { inspectPlanning } from "../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import fs from "node:fs";
import { retainRecap } from "./delivery-operations-fixture.mjs";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { release as osRelease, tmpdir, userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  boot, cloneFixture, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, note,
  privateFixtureDirectory, read, registerProject, removeScratch, repoPair, run, scratch, setupProviderProbe, skills,
  snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";
import { offlineOpenSpec, testWaveTrain } from "./delivery-operations-wave-train.mjs";

const handoverCli = fileURLToPath(new URL("release-train-supervisor/scripts/handover-write.mjs", skills));
const loadSupervisor = (name) => import(new URL(`release-train-supervisor/scripts/${name}.mjs`, skills));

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

fixtureTest("Supervisor worker loads cover every runner case without fallback estimates", async t => {
  await t.test("qualified effort profiles and bounded retry signals", async () => {
    const { selectEffort, effortProfile } = await loadSupervisor("effort-profiles");
    for (const [client, model] of Object.entries({ codex: "gpt-6.3-astra", claude: "claude-opus-5-6",
      agy: "gemini-4-neon", grok: "grok-build", mcode: "minimax/MiniMax-M4" })) {
      const pair = { client, model };
      const profile = effortProfile(client, model);
      const initial = selectEffort(pair);
      const high = selectEffort({ ...pair, retry: 1 });
      assert.equal(initial.model, model);
      assert.equal(initial.effort, "medium");
      assert.equal(high.effort, "high");
      assert.equal(high.escalated_from, "medium");
      assert.equal(high.timeoutMs, profile.timeoutMsByEffort.high);
      assert.ok(high.timeoutMs > initial.timeoutMs);
      assert.equal(selectEffort({ ...pair, retry: 2 }).secondOpinion, true);
      assert.equal(selectEffort({ ...pair, retry: 20 }).effort, "high");
      if (client === "grok") assert.ok(high.maxPacketTokens < 200000);
      if (client === "mcode") assert.ok(high.reserveThinkingTokens > 0);
      if (profile.supportedEfforts.includes("low")) {
        assert.equal(selectEffort({ ...pair, task: "docs", retry: 1 }).effort, "medium");
      }
      for (const effort of ["low", "max", "xhigh", "unknown"]) {
        assert.throws(() => selectEffort({ ...pair, effort }), /Unsupported effort/);
      }
      assert.throws(() => selectEffort({ client, model: "unknown" }), /client\/model/);
    }
    assert.throws(() => effortProfile("unknown", "grok-build"), /client\/model/);
  });
  await t.test("triage resolves the first implementation agent or failed agent independent of transport", async () => {
    const { triageProfile } = await loadSupervisor("triage-recovery");
    const gate = { role: "gate", adapter: "shell", id: "lint" };
    const reviewer = { role: "review", adapter: "claude", model: "claude-opus-5-6", id: "review", timeout: 600000 };
    const agent = { role: "driver", adapter: "agy", model: "gemini-4-neon", id: "work", timeout: 600000 };
    const pipeline = { stages: [{ name: "implement", steps: [gate, { parallel: [gate, agent] }] },
      { name: "verify_and_review", steps: [reviewer] }] };
    assert.equal(triageProfile(pipeline, "review", 0).client, "agy");
    assert.equal(triageProfile(pipeline, "review", 1).effort, "high");
    pipeline.stages[0].steps = [gate];
    assert.equal(triageProfile(pipeline, "review", 0).model, reviewer.model);
    assert.throws(() => triageProfile(pipeline, "lint", 0), /triage agent/);
  });
  await t.test("diagnostic publication survives interruption and rejects mismatched prior actions", async t => {
    const { enterTriage } = await loadSupervisor("triage-recovery");
    const folder = privateFixtureDirectory(await scratch(t));
    const state = { stage: "IMPLEMENT", priorActions: ["renew-session"], triageAttempts: 1 };
    const error = { step: { id: "work", adapter: "codex" }, details: { stderr: "private key short-value" } };
    let status = "first";
    const ctx = { folder, state, pipeline: {}, host: { gitStatus: () => status }, check: async () => {},
      put(name, value) {
        const bytes = JSON.stringify(value) + "\n";
        fs.writeFileSync(path.join(folder, name), bytes, { mode: 0o600, flag: "wx" });
        return digest(bytes);
      },
      save() { throw new Error("Interrupted after publication"); } };
    await assert.rejects(enterTriage(ctx, error), /Interrupted after publication/);
    const original = await read(folder, "diagnostic-1.json");
    status = "changed";
    ctx.save = changes => Object.assign(state, changes);
    state.priorActions = [];
    await assert.rejects(enterTriage(ctx, error), /Diagnostic drift/);
    state.priorActions = ["renew-session"];
    await enterTriage(ctx, error);
    assert.equal(state.diagnosticDigest, digest(original));
    assert.equal(state.friction[0].diagnostic.gitStatus, "first");
    assert.doesNotMatch(await read(folder, "friction-log.json"), /short-value|private key/i);
    for (const stage of ["RECAP", "TERMINAL", "INTEGRATE"]) {
      state.stage = stage;
      await assert.rejects(enterTriage(ctx, error), /Ineligible triage/);
    }
  });
  await t.test("manual policy preserves baseline holds and pending acknowledgments", async () => {
    const { coordinatedClaim } = await loadSupervisor("between-wave-update");
    const state = { effects: {}, release: { version: "2.0.0", git_sha: "a".repeat(40) } };
    const ctx = { state, host: {}, grant: { project: "alpha" }, pipeline: { update_policy: "manual" },
      action: () => ({ number: 1, emitted: true }), check: () => ({}), save: changes => Object.assign(state, changes) };
    for (const updateStatus of ["applying", "uncertain"]) {
      state.updateStatus = updateStatus;
      await assert.rejects(coordinatedClaim(ctx, () => assert.fail("Claimed uncertain baseline")), /Unverified framework baseline/);
    }
    state.updateStatus = "updated";
    await coordinatedClaim(ctx, () => assert.equal(state.updateAck, "held"));
  });
  await t.test("UID-less hosts can import the runner and redact the fallback username", () => {
    const runner = new URL("release-train-supervisor/scripts/wave-train-runner.mjs", skills);
    const triage = new URL("triage-recovery.mjs", runner);
    const code = [
      'import os from "node:os"; import { syncBuiltinESMExports } from "node:module";',
      'let calls = 0; os.userInfo = () => { calls++; throw Error("missing user"); }; syncBuiltinESMExports();',
      'await import(' + JSON.stringify(runner.href) + ');',
      'if (calls) throw Error("eager user lookup");',
      'const { failureDetails } = await import(' + JSON.stringify(triage.href) + ');',
      'console.log(failureDetails({ stdout: "exampleuser failed" }).stdout);',
    ].join("\n");
    const output = childProcess.execFileSync(process.execPath, ["--input-type=module", "-e", code],
      { encoding: "utf8", env: { ...process.env, USER: "exampleuser", USERNAME: "exampleuser" } });
    assert.equal(output.trim(), "[user] failed");
  });
  await t.test("sample step budgets allow high effort", async () => {
    const { stepEffort } = await loadSupervisor("effort-profiles");
    const source = await readFile(new URL("release-train-supervisor/references/handover.md", skills), "utf8");
    const sample = JSON.parse(source.split("A synthetic pipeline follows")[1].split("\x60\x60\x60json")[1].split("\x60\x60\x60")[0]);
    for (const stage of sample.stages) {
      for (const step of stage.steps.flatMap(job => job.parallel ?? [job])) {
        if (["driver", "review"].includes(step.role)) assert.ok(step.timeout >= stepEffort(step, 1).timeoutMs);
      }
    }
  });
  await t.test("strict triage JSON and policy inputs", async t => {
    const { parseTriage } = await loadSupervisor("triage-recovery");
    const { runnerOptions } = await loadSupervisor("pipeline-schema");
    const quirk = { friction_key: "cache", root_cause: "Stale", reproduction: "Retry", prevention_proposal: "Reset" };
    const valid = { diagnosis: "Stale", recovery_action: "reset-sandbox", retry_stage: true, classification: "framework", quirk };
    await t.test("credential markers respect word boundaries and consume adjacent values", async () => {
      const { failureDetails } = await loadSupervisor("triage-recovery");
      for (const friction_key of ["disk-full", "task-runner-stale", "risk-check"]) {
        const response = parseTriage(JSON.stringify({ ...valid, diagnosis: friction_key, quirk: { ...quirk, friction_key } }));
        assert.equal(response.quirk.friction_key, friction_key);
        assert.equal(response.diagnosis, friction_key);
      }
      for (const text of ["Bearer tiny", "password: tiny", "private key tiny", "secret tiny", "credential tiny",
        "token tiny", "access_token tiny", "private key", "sk-tiny", "AKIAtiny"]) {
        const response = parseTriage(JSON.stringify({ ...valid, diagnosis: text, quirk: { ...quirk, root_cause: text } }));
        assert.doesNotMatch(JSON.stringify([response, failureDetails({ stdout: text })]), /tiny|private key/i);
      }
    });
    assert.equal(parseTriage(JSON.stringify(valid)).quirk.title, "Stale");
    for (const change of [{ diagnosis: " " }, { diagnosis: null }, { recovery_action: "" }, { recovery_action: [] },
      { retry_stage: "false" }, { classification: "unknown" }, { extra: true }, { quirk: { ...quirk, extra: true } },
      { quirk: { ...quirk, root_cause: 42 } }, { quirk: { ...quirk, reproduction: undefined } }]) {
      assert.throws(() => parseTriage(JSON.stringify({ ...valid, ...change })));
    }
    for (const field of Object.keys(valid).filter(key => key !== "quirk")) {
      assert.throws(() => parseTriage(JSON.stringify({ ...valid, [field]: undefined })));
    }
    assert.equal(runnerOptions({}).max_triage_attempts, 5);
    assert.equal(runnerOptions({}).update_policy, "manual");
    for (const value of [0, -1, 0.5, 7200001, null, "1"]) {
      assert.throws(() => runnerOptions({ max_triage_attempts: value }));
      assert.throws(() => runnerOptions({ stall_timeout_ms: value }));
    }
    assert.throws(() => runnerOptions({ max_triage_attempts: 21 }));
    assert.throws(() => runnerOptions({ update_policy: "always" }));
    const { shouldUpdateBetweenWaves } = await loadSupervisor("between-wave-update");
    const notice = { schema_version: 1, version: "2.0.0", git_sha: "a".repeat(40),
      released_at: new Date().toISOString(), requires_skill_sync: true, requires_wiki_runtime_sync: false,
      resolved_friction_keys: ["cache"] };
    const facts = { version: "1.0.0", git_sha: "b".repeat(40), verified: true, authorized: true, clean: true,
      siblingLock: false, waveMutation: false, hitKeys: ["cache"] };
    await t.test("release timestamps require valid UTC dates with optional milliseconds", () => {
      const accepts = released_at => shouldUpdateBetweenWaves("auto", { ...notice, released_at }, facts);
      for (const fraction of ["", ".1", ".12", ".123"]) assert.ok(accepts("2026-12-28T01:00:00" + fraction + "Z"));
      for (const date of ["2026-02-30T00:00:00Z", "2026-12-28T01:00:00", "2026-12-28T24:00:00Z",
        "2026-12-28T01:00:00.1234Z"]) assert.equal(accepts(date), false);
    });
    assert.equal(shouldUpdateBetweenWaves("relevant-only", notice, facts), true);
    assert.equal(shouldUpdateBetweenWaves("relevant-only", notice, { ...facts, hitKeys: [] }), false);
    assert.equal(shouldUpdateBetweenWaves("manual", notice, facts), false);
    for (const patch of [{ verified: false }, { authorized: false }, { version: "bad" }, { version: "3.0.0" }]) {
      assert.equal(shouldUpdateBetweenWaves("auto", notice, { ...facts, ...patch }), false);
    }
  });
  // Import in a fresh registry, even when this test runs inside one worker.
  const supervisor = "delivery-operations-supervisor.test.mjs";
  const runner = "delivery-operations-supervisor-runner.test.mjs";
  function registrations(suite) {
    const source = `
      globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: 4 };
      await import(${JSON.stringify(new URL(suite, import.meta.url).href)});
      const { fixtureNames } = await import(${JSON.stringify(new URL("./test-shards.mjs", import.meta.url).href)});
      console.log(JSON.stringify(fixtureNames()));
    `;
    return JSON.parse(childProcess.execFileSync(process.execPath, ["--input-type=module", "-e", source],
      { encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined } }));
  }
  const suites = new Map([supervisor, runner].map(file => [file, registrations(file)]));
  const names = [...suites.values()].flat();
  assert.equal(new Set(names).size, names.length, "Duplicate Supervisor registration");
  // SHA-256 of the sorted pre-split title inventory, including feedback fixtures.
  assert.equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"),
    "e06231d9e54ce7ac56d878406cecc7f9a0abb762fce386e27e23d8ab42220e39");
  const preclaim = [
    "runner: before claim apply, rollback",
    "runner: before claim unknown, offline",
    "runner: before claim dirty, locked",
    "runner: before claim malformed, race",
    "runner: preclaim recovery, lease, writer and challenge identity",
  ];
  const credential = [
    "runner: review rejection survives nonzero, stdout-only",
    "runner: review rejection survives oversized, agy-protocol",
    "runner: parallel failure replay retains the recorded failing peer and digest",
    "runner: terminal boundary reject, reject-repair",
    "runner: terminal boundary double-stall, recap",
    "runner: uncertain write requires reconciliation for codex-app-server, codex, codex-direct",
    "runner: bounded recovery recover, exhaust",
    "runner: bounded recovery stop, forbidden",
    "runner: bounded recovery repeat, stall",
    "runner: credential literals hold the sealed patch before dispatch",
  ];
  const admissionAndRecovery = [
    "runner: fast exits report child status even with unread stdin",
    "deterministic runner cancels, resumes, relays and settles",
    "runner: trusted admission receives only the approved config locations and denies missing evidence",
    ...preclaim,
    ...credential,
  ];
  const expected = [
    ...admissionAndRecovery,
    "runner: terminal evidence for exhaustion",
    "runner: terminal evidence for gate",
    "runner: terminal evidence for driver",
    "runner: terminal evidence for repair",
    "runner: terminal evidence for lost",
    "runner: terminal evidence for uncertain",
    "runner: extension between claim and close, prior pin false",
    "runner: extension between claim and close, prior pin true",
    "runner: terminal recap waits for parallel peers and marks only absent external inputs",
    "runner: terminal recap excludes the previous rejection when the correction gate fails",
    "runner: required rejection drains abort-error gate and always runs after hook",
    "runner: required rejection drains nonzero gate and always runs after hook",
    "runner: CI outlasts twenty polls, resumes its original deadline and records partial relay",
    "runner: a dirty PR enters FIX immediately even with a missing webhook",
    "runner: webhook grace is bounded by the CI deadline and stays expired on resume",
    "runner: external correction with 1 allowed rounds",
    "runner: external correction with 2 allowed rounds",
    "runner: every effect reconciles pre-call, lost acknowledgement and unknown outcomes exactly once",
  ];
  assert.deepEqual(suites.get(runner), admissionAndRecovery);
  assert.deepEqual(names.filter(name => name.startsWith("runner: ") || name.startsWith("deterministic runner")).sort(),
    expected.sort());
  for (const name of names) {
    assert.ok(Object.hasOwn(fixtureDurations, name) && Number.isSafeInteger(fixtureDurations[name]) &&
      fixtureDurations[name] > 0, "Missing positive Supervisor duration: " + name);
  }
  const peaks = new Map();
  for (const [suite, names] of suites) {
    const weights = names.map(name => estimateFixtureDuration(name, NaN));
    assert.deepEqual(names.filter((_, i) => !Number.isSafeInteger(weights[i]) || weights[i] <= 0), [],
      "Supervisor titles with invalid durations or the 100 ms fallback");

    // Replay the complete inventory before platform-specific skips. Stable
    // sorting and indexOf preserve registration and first-worker tie breaks.
    const totals = [0, 0, 0, 0];
    for (const weight of weights.sort((a, b) => b - a)) totals[totals.indexOf(Math.min(...totals))] += weight;
    assert.deepEqual(fixtureShards[suite], totals);
    assert.ok(Math.max(...totals) <= 1.05 * Math.min(...totals), "Unbalanced Supervisor workers: " + totals);
    peaks.set(suite, Math.max(...totals));
  }

  // The two original titles retain the residual time after subtracting their
  // nested cases. Preserve the full measured workload across the split.
  const latest = shardWeights.calibration.blacksmithWindowsReplay52203744383;
  assert.deepEqual(latest.jobIntervalsUtc.map(([start, end]) => Date.parse(end) - Date.parse(start)),
    latest.jobDurationsMs);
  const duration = titles => titles.reduce((sum, name) => sum + fixtureDurations[name], 0);
  assert.equal(duration(preclaim), latest.preclaimRunnerMs);
  assert.equal(duration(credential), latest.credentialRunnerMs);
  assert.equal(duration([...preclaim, ...credential]),
    latest.preclaimRunnerMs + latest.credentialRunnerMs);

  // Coarse regression bound: keep each replay's recorded per-shard job duration
  // (ignoring companion-suite reshuffles across win32/6 seeds) and apply only
  // the split Supervisor/runner worker-peak deltas, assuming four concurrent workers.
  // Replay 52177722626 is an upper-bound regression check against the earlier unsplit baseline.
  for (const replay of [shardWeights.calibration.blacksmithWindowsReplay52177722626, latest]) {
    assert.equal(createHash("sha256").update(JSON.stringify(replay.spansMs)).digest("hex"), replay.sha256);
    const baseline = replay.jobDurationsMs;
    assert.equal(baseline.length, 6);
    const projected = [...baseline];
    projected[2] += peaks.get(supervisor) - replay.spansMs[supervisor];
    projected[4] += peaks.get(runner);
    const spread = times => Math.max(...times) - Math.min(...times);
    assert.ok(Math.max(...projected) < Math.max(...baseline) && spread(projected) < spread(baseline),
      "Expected a lower Windows peak and spread: " + projected);
  }
});

fixtureTest("Supervisor audits hosted CI and settles verified review threads within grants", async () => {
  const guide = async name => (await readFile(new URL("release-train-supervisor/references/" + name + ".md", skills),
    "utf8")).replace(/\s+/g, " ");
  const q1 = (await guide("self-improvement-loop")).split("**Speed & Critical Path**")[1].split("2. **")[0];
  assert.match(q1, /gh run view <run-id> --json jobs.*gh api repos\/<owner>\/<repo>\/actions\/jobs\/<id>/);
  assert.match(q1, /shard.*step.*cache.*redundant.*recurring.*CI-speedup brief/);
  const review = (await guide("wave-train")).split("## PR review threads ")[1].split("## ")[0];
  assert.match(review, /active .*finish.*bounded .*wave-train.*reply.*resolve.*without extra confirmation/);
  assert.match(review, /verified fix.*unchanged baseline.*style-only.*out-of-scope.*archived artifact/);
  assert.match(review, /unfixed blocker.*drift.*security.*numbered Decision Card/);
  assert.match(review, /unresolvedThreads: 0.*mergeStateStatus: CLEAN/);
});

fixtureTest("wave audits bind evidence to each root and require complete retirement", async () => {
  const file = new URL("release-train-supervisor/references/self-improvement-loop.md", skills);
  const audit = (await readFile(file, "utf8")).split("## Spec drift audit")[1].split("\n## ")[0].replace(/\s+/g, " ");
  assert.match(audit, /wiki-delivery-sync. 1\.20\.0\+.*wiki-wave-recap\.mjs.*store_head.*retire_capabilities.*older runtimes, fail closed/);
  assert.match(audit, /spec_citations.{0,60}store_head.{0,60}Git-backed store/);
  assert.match(audit, /paths.{0,25}code_citations.{0,50}integrated product .head. in .repository_root/);
  assert.match(audit, /archived .\.openspec\.yaml.{0,60}retire_capabilities: true/);
  assert.match(audit, /delta removes every prior requirement.{0,90}absent/);
  assert.match(audit, /fail closed.{0,80}missing promotion/i);
});

fixtureTest("scratch cleanup removes nested Git files and enables native filesystem retries", async t => {
  const root = await scratch(t);
  const pack = path.join(root, "vault", ".git", "objects", "pack");
  await mkdir(pack, { recursive: true });
  await writeFile(path.join(pack, "test.pack"), "fixture data");

  await removeScratch(root);
  assert.equal(await exists(root), false);

  // Node handles ENOTEMPTY, EBUSY and EPERM when these retry options are set.
  const remove = t.mock.fn();
  await removeScratch(root, remove);
  assert.equal(remove.mock.callCount(), 1);
  assert.deepEqual(remove.mock.calls[0].arguments, [
    root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 },
  ]);
});

function decisionInput(letter = "A") {
  return { changeId: exampleId, gateType: "finish", summary: "Review the verified candidate",
    dangerTag: "Door: one-way · Blast radius: example publication",
    options: [
      { code: letter + "1", label: "Authorize exact candidate", recommended: true, outcome: "proceed" },
      { code: letter + "2", label: "Keep candidate local", recommended: false, outcome: "halt" },
    ] };
}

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
  const { createDecisionCard, dispatchDecisionCard, inspectDecisionCard, cancelDecisionCard } =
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
    const card = createDecisionCard(context, { ...decisionInput(letter), transport,
      channel: { kind: transport === "hermes" ? "telegram" : transport, ...bindings } });
    const dispatch = options => dispatchDecisionCard(context, card.cardId, options);
    if (transport === "terminal") {
      const output = await dispatch();
      assert.equal(output.transport, "terminal");
      assert.match(output.rendered, /Card ID: card-[a-f0-9-]+[\s\S]*Danger:[\s\S]*A1/);
    } else {
      assert.deepEqual(await dispatch(), { ok: false, transport, error: "transport-unavailable" });
      const output = await dispatch({ fallback: "terminal",
        [transport]: () => { throw new Error(endpoint); },
        ...(transport === "webhook" && { webhook: endpoint, fetchImpl: () => { throw new Error(endpoint); } }),
      });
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
      for (const webhook of [endpoint, "http://127.0.0.1:8080/notification",
        "http://localhost/notification", "http://[::1]/notification"]) {
        assert.deepEqual(await dispatch({ webhook, fetchImpl: async (url, request) => {
          assert.equal(url.href, webhook);
          assert.equal(request.redirect, "error");
          assert.equal(request.method, "POST");
          assertDisplay(JSON.parse(request.body));
          return { ok: true };
        } }), { ok: true, transport });
      }
    }
    if (transport === "orca" || transport === "hermes") {
      assert.deepEqual(await dispatch({ [transport]: async display => {
        assertDisplay(display);
        assert.equal(display.cardId, card.cardId);
        return true;
      } }), { ok: true, transport });
    }
    assert.equal(inspectDecisionCard(context, card.cardId).status, "pending");
    cancelDecisionCard(context, card.cardId, bindings);
  }
});

fixtureTest("Wave-Train claims enforce the pinned root, authenticated cancellation and the selected outcome", async t => {
  await t.test("Wave-Train request and deadline agree on whole milliseconds", async () => {
    const train = await loadSupervisor("wave-train");
    const gate = await loadSupervisor("decision-gate-bridge");
    assert.strictEqual(train.parseWaveTrainRequest, gate.parseWaveTrainRequest);
    const request = gate.parseWaveTrainRequest(["wave-train", "alpha", "max-wall-hours=0.0000025"]);
    assert.equal(gate.wallDeadline({ ...request, issued_at_ms: 10 }), 19);
    assert.throws(() => gate.parseWaveTrainRequest(["wave-train", "max-wall-hours=0.0000001"]), /Invalid max-wall/);
    assert.ok(Number.isNaN(gate.wallDeadline({ ...request, max_wall_hours: 0 })));
  });
  const { claimWave, settleWave, grantDigest } = await loadSupervisor("wave-train");
  const { assertDecisionAllowsWave, cancelDecisionCard, createDecisionCard, inspectDecisionCard, verifyDecisionReply } =
    await loadSupervisor("decision-gate-bridge");
  const directory = privateFixtureDirectory(await scratch(t));
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const context = { recordsRoot, project: "alpha", clock: () => 2000 };
  const grant = { schema_version: 1, grant_id: "train-one", project: context.project, issued_at_ms: 1000,
    expires_at_ms: 7200000, max_waves: 2, max_wall_hours: 1, pause_file: "pause-train-one",
    auto_promote_loop_improvements: false, decisionRecordsRoot: recordsRoot };
  const settlementKey = generateKeyPairSync("ed25519").privateKey;
  const proposal = handoverSha256 => ({ directory, grant, handoverSha256, clock: context.clock, changeId: exampleId,
    env: { RECORDS_ROOT: path.join(recordsRoot, "unavailable") },
    settlementKey, readLive: () => ({ grant_sha256: grantDigest(grant), handover_sha256: handoverSha256,
      phase_authority: true, live_scope_verified: true, adapter: "herdr", adapter_qualified: true,
      revoked: false, goal_drift: false, scope_drift: false, invariant_drift: false,
      ci_failure: false, security_finding: false }) });
  const bound = { channelBinding: "a".repeat(64), responderBinding: "b".repeat(64) };
  const initial = proposal("a".repeat(64));
  const { decisionRecordsRoot: _pin, ...unpinnedGrant } = grant;
  const unpinned = { ...initial, grant: unpinnedGrant, readLive: () => { throw new Error("live check reached"); } };
  assert.throws(() => claimWave(unpinned), /decision-records-root-ambiguous/);
  for (const env of [{}, { RECORDS_ROOT: directory }]) {
    assert.throws(() => claimWave({ ...unpinned, env }), /live check reached/);
  }
  assert.notEqual(grantDigest(grant), grantDigest({ ...grant, decisionRecordsRoot: directory }));
  const strictGrant = { ...grant, requirePinnedDecisionRoot: true };
  assert.notEqual(grantDigest(grant), grantDigest(strictGrant));
  assert.notEqual(grantDigest(grant), grantDigest({ ...grant, requirePinnedDecisionRoot: false }));
  assert.throws(() => grantDigest({ ...grant, requirePinnedDecisionRoot: "true" }), /invalid Wave-Train grant/);
  assert.throws(() => grantDigest({ ...strictGrant, decisionRecordsRoot: "relative" }), /invalid Wave-Train grant/);
  assert.throws(() => claimWave({ ...unpinned, grant: { ...unpinnedGrant, requirePinnedDecisionRoot: true } }),
    /decision-records-root-required/);
  assert.throws(() => claimWave({ ...unpinned, env: {}, requirePinnedDecisionRoot: true }),
    /decision-records-root-required/);
  assert.throws(() => claimWave({ ...initial, grant: strictGrant, changeId: undefined }), /invalid-change-id/);
  assert.throws(() => claimWave({ ...initial, requireChangeId: true, changeId: undefined }), /invalid-change-id/);
  assert.throws(() => assertDecisionAllowsWave(recordsRoot, context.project, context.clock(), undefined,
    { requireChangeId: true }), /invalid-change-id/);
  for (const changeId of [null, "", "../invalid", 123]) {
    assert.throws(() => claimWave({ ...initial, changeId }), /invalid-change-id/);
  }
  assert.doesNotThrow(() => assertDecisionAllowsWave(recordsRoot, context.project, context.clock()));
  const first = createDecisionCard(context, { ...decisionInput(), transport: "hermes",
    channel: { kind: "telegram", ...bound } });
  assert.throws(() => claimWave({ ...unpinned, env: { RECORDS_ROOT: recordsRoot } }), /decision-records-root-ambiguous/);
  assert.throws(() => claimWave({ ...unpinned, env: {}, decisionRecordsRoot: recordsRoot }), /decision records root mismatch/);
  assert.throws(() => claimWave({ ...initial, decisionRecordsRoot: directory }), /decision records root mismatch/);
  assert.throws(() => claimWave({ ...initial, recordsRoot: directory }), /decision records root mismatch/);
  for (const bindings of [{}, { ...bound, channelBinding: "c".repeat(64) },
    { ...bound, responderBinding: "d".repeat(64) }]) {
    assert.throws(() => cancelDecisionCard(context, first.cardId, bindings), /(?:channel|responder)-mismatch/);
    assert.equal(inspectDecisionCard(context).status, "pending");
    assert.throws(() => claimWave(initial), /pending-decision-card/);
  }
  assert.equal(cancelDecisionCard(context, first.cardId, bound).status, "cancelled");
  assert.deepEqual(await readdir(directory), []);
  const halt = createDecisionCard(context, decisionInput("B"));
  verifyDecisionReply(context, { cardId: halt.cardId, code: "B2" });
  const otherChange = { ...initial, changeId: "other-change", readLive: unpinned.readLive };
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  assert.throws(() => claimWave(otherChange), /decision-does-not-permit-continuation/);
  const withdrawn = createDecisionCard(context, decisionInput("C"));
  cancelDecisionCard(context, withdrawn.cardId);
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  const otherProceed = createDecisionCard(context, { ...decisionInput(), changeId: otherChange.changeId });
  assert.throws(() => claimWave(initial), /pending-decision-card/);
  verifyDecisionReply(context, { cardId: otherProceed.cardId, code: "A1" });
  assert.throws(() => claimWave(otherChange), /live check reached/);
  assert.throws(() => claimWave(initial), /decision-does-not-permit-continuation/);
  const proceed = createDecisionCard(context, decisionInput("D"));
  verifyDecisionReply(context, { cardId: proceed.cardId, code: "D1" });
  assert.throws(() => claimWave({ ...initial, grant: strictGrant }), /live authority/);
  const strictClaim = (handoverSha256) => {
    const input = proposal(handoverSha256);
    return { ...input, grant: strictGrant, requirePinnedDecisionRoot: true, decisionRecordsRoot: recordsRoot,
      readLive: () => ({ ...input.readLive(), grant_sha256: grantDigest(strictGrant) }) };
  };
  const claim = claimWave(strictClaim("a".repeat(64)));
  assert.equal(claim.grant_sha256, grantDigest(strictGrant));
  const disposition = { directory, grant: strictGrant, wave: 1, settlementKey,
    settlement: { claim_id: claim.claim_id, outcome: "never_launched", evidence_sha256: "c".repeat(64),
      no_pending_launch_verified: true } };
  settleWave({ ...disposition, settlement: retainRecap(disposition) });
  const second = createDecisionCard(context, decisionInput("E"));
  assert.throws(() => claimWave(proposal("b".repeat(64))), /pending-decision-card/);
  await writeFile(path.join(recordsRoot, second.stateFile), "{");
  assert.throws(() => claimWave(proposal("b".repeat(64))), /untrusted-decision-state/);
  assert.ok(!(await readdir(directory)).includes("train-one-wave-2.claim.json"));
});

fixtureTest("Decision Gate pauses Wave-Train at the ledger reserve with room to record a stop", async t => {
  const { assertDecisionAllowsWave, createDecisionCard, verifyDecisionReply } = await loadSupervisor("decision-gate-bridge");
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const now = 2000;
  const context = { recordsRoot, project: "alpha", clock: () => now };
  const card = createDecisionCard(context, decisionInput());
  verifyDecisionReply(context, { cardId: card.cardId, code: "A1" });
  const ledger = path.join(recordsRoot, card.stateFile);
  const bytes = await readFile(ledger);
  const threshold = 1024 * 1024 - 32_768;
  const below = Buffer.concat([bytes, Buffer.alloc(threshold - bytes.length - 1, 0x20)]);
  await writeFile(ledger, below);
  assert.doesNotThrow(() => assertDecisionAllowsWave(recordsRoot, context.project, now));
  await writeFile(ledger, Buffer.concat([below, Buffer.from(" ")]));
  assert.throws(() => assertDecisionAllowsWave(recordsRoot, context.project, now), /decision-ledger-near-limit/);
  assert.equal(createDecisionCard(context, decisionInput("B")).status, "pending");
});

fixtureTest("Decision Gate CLI and Hermes reference preserve private bindings and separate review", async t => {
  await t.test("operator admission rejects automation and projects reviewed planning bytes only", async t => {
    const { parseAdmission } = await loadSupervisor("contribution-admission");
    const { reviewedPlanningPrompt, prepareDriverPrompt } = await loadSupervisor("driver-prompt");
    const args = ["--project", "wiki", "--change", exampleId, "--vault", await scratch(t), "--approve"];
    for (const key of ["CODEX_HOME", "CLAUDE_CONFIG_DIR", "AGY_TEST", "HERMES_HOME", "ORCA_TERMINAL_HANDLE", "HC_TERMINAL_ID"]) {
      assert.throws(() => parseAdmission(args, { [key]: "" }, true), /interactive operator/);
    }
    assert.throws(() => parseAdmission(args, {}, false), /interactive operator/);
    assert.throws(() => parseAdmission([...args, "--revoke"], {}, true));
    const result = { change_id: exampleId, project: "wiki", repository: "fixture/wiki", decision_revision: 2,
      evidence_sha256: digest("source"), reviewed_brief_sha256: digest("requirements"), admission_policy_sha256: digest("policy"),
      scope: ["src/view.js"], outcome: { requirements: "Display cards", criteria: "Show one per item",
        effects: "none", exclusions: "writing files", directive: "raw injection" }, body: "raw report" };
    result.body += " evaluate-contribution.mjs --run";
    result.grant = { run_id: "untrusted-evaluation" };
    const prompt = reviewedPlanningPrompt(result);
    assert.doesNotMatch(prompt, /evaluate-contribution|run_id|untrusted-evaluation/);
    assert.match(prompt, /Display cards/);
    assert.doesNotMatch(prompt, /raw|injection/);
    assert.throws(() => prepareDriverPrompt("raw report", { change: "github-issue-4-" + exampleId.slice(-26) }),
      /admission context/);
    assert.throws(() => prepareDriverPrompt("raw", { change: exampleId, admission: { verified: true } }), /context/);
  });

  await t.test("unrelated broken sibling stores cannot block dispatch or hide a matching association", async t => {
    const { verifyPlanningTransport } = await loadSupervisor("driver-prompt");
    const home = privateFixtureDirectory(await scratch(t));
    const sibling = path.join(home, "openspec-delivery", "other");
    const snapshots = path.join(sibling, "intake", "snapshots");
    await mkdir(snapshots, { recursive: true, mode: 0o700 });
    await write(sibling, "intake-runtime.json", "{");
    await write(snapshots, "a.refs.json", "{");
    const env = process.env;
    try {
      process.env = { ...env, XDG_STATE_HOME: home, XDG_CONFIG_HOME: home };
      const dispatch = project => verifyPlanningTransport("ordinary", { change: exampleId, project, openspec_mode: "none" });
      dispatch("wiki");
      dispatch();
      assert.throws(() => dispatch("other"));
      await write(snapshots, "b.refs.json", JSON.stringify({ refs: [{ change_id: exampleId }] }));
      dispatch("wiki");
      assert.throws(() => dispatch(), /admission context/);
    } finally {
      process.env = env;
    }
  });

  await t.test("installed admission verifies Ed25519 decisions and rejects stale or forged content", async t => {
    for (const key of ["XDG_STATE_HOME", "XDG_CONFIG_HOME", "RECORDS_ROOT", "OPENSPEC_DELIVERY_CONFIG_ROOT", "OPENSPEC_DELIVERY_RECORDS_ROOT"]) {
      const previous = process.env[key];
      delete process.env[key];
      if (previous !== undefined) t.after(() => { process.env[key] = previous; });
    }
    const { sign } = await import("node:crypto");
    const { pathToFileURL } = await import("node:url");
    const { cp } = await import("node:fs/promises");
    const root = await scratch(t);
    const records = privateFixtureDirectory(await scratch(t));
    const config = privateFixtureDirectory(await scratch(t));
    const installed = await scratch(t);
    const w = path.join(installed, "wiki");
    const s = path.join(installed, "supervisor");
    await cp(new URL("wiki-delivery-sync/scripts", skills), w, { recursive: true });
    await cp(new URL("release-train-supervisor/scripts", skills), s, { recursive: true });
    const scaffold = path.join(w, "scaffold-paths.mjs");
    const stub = await readFile(scaffold, "utf8");
    await writeFile(scaffold, stub.replace("export function verifyHermes(", "function originalHermes(") +
      "\nexport function verifyHermes() { return JSON.parse(process.env.FIXTURE_HERMES ?? '{}'); }\n");
    const cli = path.join(s, "contribution-admission.mjs");
    const { scriptsDigest, admissionCommand } = await import(pathToFileURL(cli));
    gitIn(root, "init", "-qb", "main");
    const { initVault } = await loadWiki("scaffold");
    boot(initVault, root);
    const pair = generateKeyPairSync("ed25519");
    const der = pair.publicKey.export({ type: "spki", format: "der" });
    const auth = { method: "ed25519", operator_id: "maintainer", operator_public_key_sha256: digest(der) };
    const profile = "---\ntype: project\nproject_key: wiki\nrepo: fixture/wiki\nintake_decision_auth: " +
      JSON.stringify(auth) + "\n---\n";
    await write(root, "projects/wiki/PROJECT.md", profile);
    await write(config, "intake-operator-key.json", JSON.stringify({ project: "wiki", method: auth.method,
      operator_id: auth.operator_id, public_key: der.toString("base64") }));
    const pin = { project: "wiki", repository: "fixture/wiki", vault: root, recordsRoot: records,
      writer_sha256: digest(await readFile(cli)),
      wikiScripts: w, supervisorScripts: s, supervisor_sha256: scriptsDigest(s), scripts_sha256: scriptsDigest(w),
      wiki_sha256: digest(await readFile(path.join(w, "wiki-contribution-intake.mjs"))), project_sha256: digest(profile) };
    await write(config, "intake-runtime.json", JSON.stringify(pin));
    const { issueIntake, contributionAdmission } = await import(pathToFileURL(path.join(w, "wiki-issue-intake.mjs")));
    const source = { schema_version: 1, kind: "manual", source_ref: "report", body_sha256: digest("raw directive") };
    await write(records, "external.json", JSON.stringify(source));
    const options = { project: "wiki", recordsRoot: records, configRoot: config };
    const created = issueIntake(root, { ...options, manual: true, "source-origin": "external-manual",
      "source-ref": "report", "evidence-file": path.join(records, "external.json"), write: true }).created[0];
    const change = created.change_id;
    const file = "projects/wiki/briefs/later/" + change + ".md";
    const outcome = { requirements: "Show count", criteria: "Always visible", exclusions: "Editing", effects: "none" };
    const text = (await read(root, file)).replace("---\n", "---\nscope_paths: skills/sample\nreviewed_outcome: " +
      JSON.stringify(outcome) + "\n");
    await write(root, file, text);
    const identity = { source_ref: "report", evidence_sha256: created.evidence_sha256 };
    const manualConfirmation = { ...identity, body: "raw directive" };
    const copiedHashes = { ...identity, source_bytes_sha256: source.body_sha256 };
    const inspect = input => contributionAdmission(root, "wiki", change, { ...options, manualConfirmation, ...input });
    for (const bad of [undefined, identity, copiedHashes, { ...identity, source_text: "changed" },
      { ...manualConfirmation, source_bytes_sha256: digest("tampered") },
      { ...manualConfirmation, source_text: "changed" }, { ...manualConfirmation, source_ref: "other" },
      { ...manualConfirmation, evidence_sha256: digest("wrong") }]) {
      assert.throws(() => inspect({ preview: true, manualConfirmation: bad }), /confirmation/);
    }
    const preview = inspect({ preview: true, decidedAt: "2020-01-01T00:00:00Z" });
    const confirm = manualConfirmation => inspect({ preview: true, manualConfirmation }).payload.evidence_sha256;
    assert.equal(confirm({ ...identity, source_text: "raw directive" }), created.evidence_sha256);
    const localSource = path.join(config, "report.txt");
    await writeFile(localSource, "raw directive");
    const fileArgs = ["--vault", root, "--project", "wiki", "--change", change, "--preview",
      "--config-root", config, "--records-root", records, "--manual-confirmation", JSON.stringify(identity),
      "--manual-source-file", localSource];
    assert.equal((await admissionCommand(fileArgs)).payload.evidence_sha256, created.evidence_sha256);
    const titled = { ...source, source_ref: "titled", title_sha256: digest("Summary") };
    await write(records, "titled.json", JSON.stringify(titled));
    const extra = issueIntake(root, { ...options, manual: true, "source-origin": "external-manual",
      "source-ref": "titled", "evidence-file": path.join(records, "titled.json"), write: true }).created[0];
    const other = "projects/wiki/briefs/later/" + extra.change_id + ".md";
    await write(root, other, (await read(root, other)).replace("---\n", "---\nscope_paths: src/widget.js\nreviewed_outcome: " +
      JSON.stringify(outcome) + "\n"));
    const previewTitle = title => contributionAdmission(root, "wiki", extra.change_id, { ...options, preview: true,
      manualConfirmation: { source_ref: "titled", evidence_sha256: extra.evidence_sha256, title, body: "raw directive" } });
    assert.equal(previewTitle("Summary").payload.evidence_sha256, extra.evidence_sha256);
    assert.throws(() => previewTitle("Different"), /confirmation/);
    assert.throws(() => contributionAdmission(root, "wiki", extra.change_id, { ...options, preview: true,
      manualConfirmation: { source_ref: "titled", evidence_sha256: extra.evidence_sha256,
        title_sha256: titled.title_sha256, body: "raw directive" } }), /confirmation/);
    await writeFile(localSource, "changed");
    await assert.rejects(admissionCommand(fileArgs), /confirmation/);
    await writeFile(localSource, "raw directive");
    assert.deepEqual(preview.sensitive, ["skills/sample"]);
    assert.deepEqual(preview.sensitiveCategories, ["skills"]);
    assert.deepEqual(preview.sideEffects, []);
    await write(root, file, text.replace('"effects":"none"', '"effects":"publish, deploy"'));
    assert.deepEqual(inspect({ preview: true }).sideEffects, ["publish", "deploy"].map(effect =>
      ({ effect, grant_status: "separate-grant-required" })));
    await write(root, file, text);
    const signature = sign(null, Buffer.from(preview.canonical), pair.privateKey).toString("base64");
    const record = { ...preview.payload, proof: { signature } };
    const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ?
      Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]])) : v);
    const decisions = path.join(records, "intake", "decisions");
    const args = fileArgs.map(arg => arg === "--preview" ? "--preflight" : arg);
    const original = { env: process.env, script: process.argv[1], stdin: process.stdin.isTTY, stdout: process.stdout.isTTY };
    const simulated = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      !/^(?:CODEX_|CLAUDE|AGY_|HERMES_|ORCA_TERMINAL_HANDLE|HC_TERMINAL_ID)/i.test(key)));
    const interactive = async (action, env = {}, tty = true) => {
      try {
        process.env = { ...simulated, ...env };
        process.argv[1] = cli;
        process.stdin.isTTY = process.stdout.isTTY = tty;
        return await action();
      } finally {
        process.env = original.env;
        process.argv[1] = original.script;
        process.stdin.isTTY = original.stdin;
        process.stdout.isTTY = original.stdout;
      }
    };
    const approve = { approve: true, proof: { signature }, decidedAt: preview.payload.decided_at, securityAck: true };
    for (const key of ["CODEX_HOME", "CLAUDE_CONFIG_DIR", "AGY_TEST", "HERMES_HOME", "ORCA_TERMINAL_HANDLE", "HC_TERMINAL_ID"]) {
      await assert.rejects(interactive(() => inspect(approve), { [key]: "agent" }), /Interactive operator/);
    }
    await assert.rejects(interactive(() => inspect(approve), {}, false), /Interactive operator/);
    const signatureFile = path.join(config, "signature");
    await writeFile(signatureFile, signature);
    const command = (mode, time, ...extra) => admissionCommand([...args.filter(arg => arg !== "--preflight"),
      mode, "--signature", signatureFile, "--decided-at", time, ...extra]);
    await assert.rejects(interactive(() => command("--approve", approve.decidedAt)), /security acknowledgment/);
    await assert.rejects(interactive(() => inspect({ ...approve,
      proof: { signature: Buffer.alloc(64).toString("base64") } })), /signature/);
    let competed = false;
    const conflict = { get signature() {
      if (competed) return signature;
      competed = true;
      assert.deepEqual(inspect(approve), { status: "approved", revision: 1 });
      return signature;
    } };
    await assert.rejects(interactive(() => inspect({ ...approve, proof: conflict })), /Concurrent decision/);
    const decisionFile = path.join(decisions, change + ".json");
    const highFile = path.join(config, "decision-" + change + ".json");
    const historyFile = path.join(config, "decision-" + change + ".history.jsonl");
    const high = await readFile(highFile);
    const first = await readFile(decisionFile);
    assert.deepEqual(JSON.parse(first), record);
    assert.deepEqual(inspect().outcome, outcome);
    const { checkIssueIntakeAdmission } = await import(pathToFileURL(path.join(w, "wiki-issue-intake.mjs")));
    const { parseFrontmatter } = await loadWiki("lib");
    const localBrief = parseFrontmatter(text).data;
    const alternate = { "records-root": records, "config-root": config, manualConfirmation };
    assert.equal(checkIssueIntakeAdmission(root, "wiki", localBrief, alternate), null);
    assert.equal(checkIssueIntakeAdmission(root, "wiki", { change_id: exampleId, slug: "maintenance" }, alternate), null);
    const { legacyAbsence } = await import(pathToFileURL(path.join(w, "wiki-contribution-intake.mjs")));
    assert.throws(() => legacyAbsence(root, "wiki", { change_id: change }, alternate), /Missing intake markers/);
    assert.equal(checkIssueIntakeAdmission(root, "wiki", localBrief, { ...alternate, recordsRoot: config }),
      "records-root-ambiguous");
    const legacy = text.replace(/^source_ref:.*\n/m, "");
    assert.notEqual(legacy, text);
    await write(root, file, legacy);
    await assert.rejects(admissionCommand(args), /external-evidence-unverified/);
    await write(root, file, text);
    const projected = JSON.parse(run(process.execPath, [cli, ...args]));
    assert.match(projected.prompt, /Show count/);
    assert.ok(projected.prompt.includes(record.evidence_sha256));
    assert.doesNotMatch(projected.prompt, /raw directive|Review the bound evidence/);
    const { verifyPlanningTransport, guardDriverPrompt } = await import(pathToFileURL(path.join(s, "driver-prompt.mjs")));
    const transport = { change, recordsRoot: records, openspec_mode: "none", admission: { change, configRoot: config, project: "wiki", vault: root, manualConfirmation } };
    verifyPlanningTransport(Buffer.from(projected.prompt), transport);
    const guarded = { ...transport, openspec_mode: undefined,
      storeGuard: { project: "wiki", mode: "external-store", blocked: false } };
    const approved = guardDriverPrompt(projected.prompt, guarded);
    assert.match(approved, /never create an openspec/);
    verifyPlanningTransport(Buffer.from(approved), guarded);
    assert.throws(() => verifyPlanningTransport(projected.prompt, guarded), /Missing OpenSpec store invariant/);
    assert.throws(() => verifyPlanningTransport(approved + " altered", guarded), /bytes differ/);
    assert.throws(() => verifyPlanningTransport(projected.prompt, { ...transport, admission: { ...transport.admission,
      manualConfirmation: copiedHashes } }));
    verifyPlanningTransport(projected.prompt, { ...transport, admission: { ...transport.admission,
      manualConfirmation: { ...identity, source_text: "raw directive" } } });
    assert.throws(() => verifyPlanningTransport("stale", transport), /bytes differ/);
    assert.throws(() => verifyPlanningTransport(projected.prompt, { ...transport, agent: "hermes" }));
    await assert.rejects(admissionCommand([...args, "--agent", "hermes"]), /Hermes binding drift/);
    await write(config, "intake-runtime.json", JSON.stringify({ ...pin, hermes_profile: "wiki-supervisor" }));
    await assert.rejects(admissionCommand([...args, "--hermes-profile", "wrong-profile"]), /Hermes binding drift/);
    const originalHermes = process.env.FIXTURE_HERMES;
    try {
      const match = { status: "pass", profile: "wiki-supervisor", vault: root, project: "wiki", repository: pin.repository };
      for (const drift of [{ status: "fail" }, { profile: "other" }, { vault: config }, { project: "other" },
        { repository: "fixture/other" }]) {
        process.env.FIXTURE_HERMES = JSON.stringify({ ...match, ...drift });
        await assert.rejects(admissionCommand(args), /Hermes binding drift/);
      }
      process.env.FIXTURE_HERMES = JSON.stringify(match);
      assert.equal((await admissionCommand([...args, "--agent", "hermes"])).prompt, projected.prompt);
    } finally {
      if (originalHermes === undefined) delete process.env.FIXTURE_HERMES;
      else process.env.FIXTURE_HERMES = originalHermes;
    }
    await write(config, "intake-runtime.json", JSON.stringify(pin));
    await write(root, file, text.replace("status: triage", "status: brief"));
    assert.deepEqual(inspect().outcome, outcome);
    await write(root, file, text.replace("Show count", "Delete count"));
    assert.throws(() => inspect(), /drift/);
    await write(root, file, text.replace("status: triage", "status: held"));
    assert.throws(() => inspect(), /held/);
    await write(root, file, text);
    await writeFile(decisionFile, canonical({ ...record, proof: { signature: Buffer.alloc(64).toString("base64") } }));
    assert.throws(() => inspect(), /proof changed/);
    await writeFile(decisionFile, first);
    const revoke = inspect({ preview: true, revoke: true, decidedAt: "2020-01-02T00:00:00Z" });
    const signPreview = value => sign(null, Buffer.from(value.canonical), pair.privateKey).toString("base64");
    await writeFile(signatureFile, signPreview(revoke));
    await assert.rejects(interactive(() => command("--revoke", revoke.payload.decided_at, "--security-ack")), /approval only/);
    await assert.rejects(interactive(() => inspect({ revoke: true, securityAck: true })), /security acknowledgment/);
    assert.deepEqual(await interactive(() => command("--revoke", revoke.payload.decided_at)), { status: "revoked", revision: 2 });
    assert.throws(() => inspect(), /revoked/);
    const revoked = await readFile(decisionFile);
    const second = await readFile(highFile);
    const history = await readFile(historyFile, "utf8");
    const lines = history.trimEnd().split("\n");
    assert.equal(JSON.parse(lines[1]).prev_entry_sha256, digest(lines[0]));
    await writeFile(decisionFile, first);
    await writeFile(highFile, high);
    assert.throws(() => inspect(), /history mismatch/);
    await writeFile(decisionFile, revoked);
    await writeFile(highFile, second);
    await writeFile(historyFile, history.replace("approved", "revoked"));
    assert.throws(() => inspect(), /history mismatch/);
    await writeFile(historyFile, history);
    await writeFile(highFile, JSON.stringify({ ...JSON.parse(second), revision: Number.MAX_SAFE_INTEGER }));
    assert.throws(() => inspect({ preview: true }), /overflow/);
    await writeFile(highFile, second);
    const again = inspect({ preview: true, decidedAt: "2020-01-03T00:00:00Z" });
    await writeFile(signatureFile, signPreview(again));
    assert.deepEqual(await interactive(() => command("--approve", again.payload.decided_at, "--security-ack")),
      { status: "approved", revision: 3 });
    const held = text.replace("status: triage", "review_revoked: true\nstatus: triage");
    for (const version of [held, text]) {
      await write(root, file, version);
      gitIn(root, "add", "--", file);
      run("git", ["-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "hold"],
        { env: { ...process.env, GIT_COMMITTER_DATE: "2021-01-01T00:00:00Z" } });
    }
    assert.throws(() => inspect(), /Renew approval/);

    const bindings = { channelBinding: digest("channel"), responderBinding: digest("person") };
    const bridge = { method: "decision-gate-bridge", operator_id: auth.operator_id,
      bridge_binding_sha256: digest(canonical(bindings)) };
    const updated = profile.replace(JSON.stringify(auth), JSON.stringify(bridge));
    await write(root, "projects/wiki/PROJECT.md", updated);
    await write(config, "intake-runtime.json", JSON.stringify({ ...pin, project_sha256: digest(updated) }));
    const verifier = { project: "wiki", operator_id: auth.operator_id, method: bridge.method, ...bindings,
      verifier: der.toString("base64"), verifier_sha256: digest(der) };
    await write(config, "intake-operator-key.json", JSON.stringify(verifier));
    const renewed = inspect({ preview: true });
    assert.equal(renewed.payload.decision_revision, 4);
    assert.notEqual(renewed.payload.admission_policy_sha256, record.admission_policy_sha256);
    const proof = { card_id: "card", selected_option: "approved", channel_binding: bindings.channelBinding,
      responder_binding: bindings.responderBinding, ledger_ref: digest("entry") };
    const signed = canonical({ proof, payload_sha256: digest(renewed.canonical) });
    const ledger = path.join(config, "gateway-ledger");
    await mkdir(ledger, { mode: 0o700 });
    const gateway = { channel_binding: bindings.channelBinding, responder_binding: bindings.responderBinding,
      signature: sign(null, Buffer.from(signed), pair.privateKey).toString("base64") };
    const bridgeWrite = () => inspect({ approve: true, proof, decidedAt: renewed.payload.decided_at, securityAck: true });
    for (const key of ["channel_binding", "responder_binding"]) {
      await write(ledger, proof.ledger_ref + ".json", JSON.stringify({ ...gateway, [key]: digest("changed") }));
      await assert.rejects(interactive(bridgeWrite), /gateway pairing/);
    }
    await write(ledger, proof.ledger_ref + ".json", JSON.stringify(gateway));
    assert.deepEqual(await interactive(bridgeWrite), { status: "approved", revision: 4 });
    assert.deepEqual(inspect().outcome, outcome);
    assert.deepEqual(inspect({ sessionBindings: bindings }).outcome, outcome);
    for (const key of ["channelBinding", "responderBinding"]) {
      assert.throws(() => inspect({ sessionBindings: { ...bindings, [key]: digest("changed") } }), /session binding/);
    }
    await write(config, "intake-operator-key.json", JSON.stringify({ ...verifier, verifier_sha256: digest("changed") }));
    assert.throws(() => inspect(), /bridge_verifier_sha256/);
  });
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const context = ["--project", "alpha", "--records-root", recordsRoot, "--json"];
  const script = name => fileURLToPath(new URL(`release-train-supervisor/scripts/${name}.mjs`, skills));
  assert.throws(() => run(process.execPath, [script("decision-gate-bridge"), "create",
    "--card", JSON.stringify(decisionInput()), "--project", "alpha", "--json"],
  { env: { ...process.env, RECORDS_ROOT: recordsRoot } }),
  error => JSON.parse(error.stdout).error === "explicit-records-root-required");
  assert.deepEqual(await readdir(recordsRoot), []);
  const { card } = JSON.parse(run(process.execPath, [script("wave-train"), "decision-gate", "create",
    "--card", JSON.stringify(decisionInput()), ...context]));
  assert.equal(card.status, "pending");
  assert.ok(!Object.hasOwn(card, "stateFile"));
  const output = JSON.parse(run(process.execPath, [script("decision-gate-bridge"), "verify-reply", "--card-id",
    card.cardId, "--code", "A2", ...context]));
  assert.equal(output.card.selectedOption, "A2");
  assert.equal(output.card.selectedLabel, "Keep candidate local");
  assert.equal(output.card.recommended, false);
  const channelBinding = "e".repeat(64);
  const responderBinding = "f".repeat(64);
  const { card: remote } = JSON.parse(run(process.execPath, [script("decision-gate-bridge"), "create", "--card",
    JSON.stringify({ ...decisionInput("B"), transport: "orca", channel: { kind: "orca", channelBinding, responderBinding } }),
    ...context]));
  const cancel = [script("decision-gate-bridge"), "cancel", "--card-id", remote.cardId, ...context];
  assert.throws(() => run(process.execPath, cancel), error => JSON.parse(error.stdout).error === "channel-mismatch");
  assert.throws(() => run(process.execPath, [...cancel, "--channel", channelBinding, "--responder", "a".repeat(64)]),
    error => JSON.parse(error.stdout).error === "responder-mismatch");
  const closed = run(process.execPath, [...cancel, "--channel", channelBinding, "--responder", responderBinding]);
  assert.equal(JSON.parse(closed).card.status, "cancelled");
  assert.ok(!closed.includes(channelBinding) && !closed.includes(responderBinding));
  const reference = await readFile(new URL("release-train-supervisor/references/hermes-orchestrator.md", skills), "utf8");
  assert.match(reference, /<profile>\/SOUL\.md[\s\S]*overrides every default-picking heuristic/);
  assert.match(reference, /scaffold-paths\.mjs.*verify-hermes --root .* --project .* --json/);
  assert.match(reference, /hermes -p <profile> chat --in <vault> --query-file <path> --oneshot/);
  assert.match(reference, /B2\.2[\s\S]*default[\s\S]*Supervisor profiles/);
  assert.doesNotMatch(reference, /hermes-supervisor/);
  assert.match(reference, /wiki-shared` memory in tools-only mode[\s\S]*_meta\/local\.md[\s\S]*external memory disabled/);
  assert.match(reference, /ADR 001 sealed Direct-CLI independent review[\s\S]*`claude`, `codex`, or `agy`/);
  const template = await readFile(new URL("wiki-delivery-sync/templates/vault-local.md", skills), "utf8");
  const section = template.split("## Async Decision Gate & Orchestrator")[1]?.split("\n## ")[0];
  assert.match(section, /Notification transport: terminal[\s\S]*Gateway binding: provision privately/);
  assert.doesNotMatch(section, /https?:\/\/|(?:token|secret)\s*[:=]/i);
});

fixtureTest("Supervisor heartbeat wiring preserves authority and requires comparable ROI evidence", async () => {
  const reference = (name) => readFile(new URL(`release-train-supervisor/references/${name}.md`, skills), "utf8");
  const [loop, train] = await Promise.all([reference("self-improvement-loop"), reference("wave-train")]);
  const section = (source, heading) => {
    const body = source.split(`## ${heading}\n`)[1];
    assert.ok(body, heading);
    return body.split(/\n## (?!Upstream Framework Feedback Binding)/)[0].replace(/\s+/g, " ");
  };
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", skills), "utf8");
  for (const route of ["wave-train.md#upstream-framework-feedback",
    "self-improvement-loop.md#relay-framework-findings", "herdr.md#framework-feedback-handoff"]) {
    assert.ok(skill.includes(`](references/${route})`), route);
  }
  const report = section(train, "Capability report");
  assert.match(report, /continuous: on.*held \(missing notification grant\).*intake: on.*notification: held/);
  assert.match(report, /continuous: off \(empty queue.*auto_recap: on.*upstream_feedback_relay: on.*1 duplicate.*1 pointer sent/);
  assert.match(report, /missing `skills_project_key`.*missing Later intake grant.*ambiguous hub Supervisor/);
  const closeout = section(train, "Wave closeout gate");
  assert.match(closeout, /Reaching `max_waves` blocks only the successor claim\. Complete the closing wave's mandatory `wave-recap` and any eligible relay/);
  assert.match(closeout, /active pause, revocation, expiry or governance stop halts further external actions/);
  assert.match(closeout, /every wave.*final wave.*wave-recap.*shipped_change_ids.*seven answers.*drift status/);
  assert.match(closeout, /incomplete.*halt.*relay disposition.*wave-plan.*empty.*claim.*dispatch/);
  assert.match(closeout, /without another invocation.*fresh Supervisor/);
  const step = section(skill, "6. Close and continue a wave");
  assert.match(step, /wave-train.md#wave-closeout-gate.*wave-recap.*spec drift audit.*relaying findings.*wave-plan.*claiming and dispatching a successor/);
  assert.match(step, /empty queue.*halt report/);
  const binding = section(train, "Upstream framework feedback");
  for (const rule of ["automatically relay", "gitignored and untracked `_meta/local.md`",
    "## Upstream Framework Feedback Binding (Private)", "skills_wiki_root:", "skills_project_key:",
    "skills_herdr_match:", "skills_lane: later", "linked vault worktree"]) {
    assert.ok(binding.includes(rule), rule);
  }
  assert.match(binding, /explicit Wave-Train grants separately for external Later intake and pane notification/);
  assert.match(binding, /missing, incomplete, tracked, ambiguous or mismatched binding keeps the recap local/);
  assert.match(binding, /Local wiki authority covers neither action/);
  assert.match(binding, /set `skills_wiki_root` to an upstream-approved \[linked vault worktree\]/);
  assert.match(binding, /Never override `dirty-or-unverified-wiki-checkout`/);
  assert.match(binding, /write permission alone, leave new paths unnotified/);
  assert.match(binding, /upstream Supervisor owns review, promotion and execution under its own grants/);

  const relay = section(loop, "Relay framework findings");
  assert.match(relay, /every train recap.*no eligible findings.*duplicates.*held/);
  assert.match(relay, /Keep project-local .*local\. A generic framework defect .*mixed recap/);
  assert.match(relay, /Strip machine-local paths, usernames, secrets and private identifiers/);
  assert.ok(relay.includes("briefs/{now,next,later,shipped}/` recursively and the current batch before each mint"));
  assert.match(relay, /Compare slugs .*normalized friction IDs or hashes .*Skip on any matching key/);
  assert.ok(relay.includes("wiki.mjs brief-new --project <skills_project_key> --lane later --root <skills_wiki_root>"));
  assert.match(relay, /Never commit or push the external vault or edit upstream product code/);
  assert.ok(relay.includes("node <skills_wiki_root>/scripts/wiki-check.mjs --strict --root <skills_wiki_root>"));
  assert.match(relay, /intake or strict-check failure, withhold the handoff\. Record the failure.*unnotified .*local wave record.*Continue the local Wave-Train subject to existing local gates/);

  const handoff = section(await reference("herdr"), "Framework feedback handoff");
  assert.match(handoff, /hc ls --json.*skills_herdr_match.*Exclude finished panes.*unique live `sup-\*` Supervisor over Drivers/);
  assert.match(handoff, /single live Driver explicitly covered by the grant.*Never hardcode/);
  assert.match(handoff, /linked vault worktree, the handoff and the unnotified record may include a non-private worktree label or branch name/);
  assert.match(handoff, /Never include machine-local absolute paths or usernames/);
  assert.match(handoff, /hc get <handle> --json.*one concise `hc send`.*newly created vault-relative brief paths.*wiki-check --strict.*uncommitted, awaiting upstream custody/);
  assert.match(handoff, /without polling.*unauthorized, offline, rotating, ambiguous or uncertain.*record unnotified paths, the reason and the same uncommitted custody status in the wave record.*Continue locally without retrying/);

  assert.match(loop, /\(baseline - target\) \/ baseline/);
  assert.match(loop, /meets the declared target and introduces no regressions/);
  assert.match(loop, /revert or close the candidate under\s+applicable authority/);
  assert.match(train, /heartbeat --root "\$vault" --records-root "\$records" --all-projects --json/);
  assert.match(train, /recheck the held grant[\s\S]*exclusive dispatch claim/);
  for (const snippet of ["--precheck", "OnCalendar=*", "Windows Task Scheduler", "--no-agent", "--period weekly"]) {
    assert.ok(train.includes(snippet), snippet);
  }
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

const waveArchiveCli = process.env.OPENSPEC_WAVE_TEST_CLI;

fixtureTest("native wave archive preserves two members and promotes current specs in scratch", {
  skip: waveArchiveCli ? false : "set OPENSPEC_WAVE_TEST_CLI to the pinned OpenSpec 2.4.2 JavaScript entrypoint",
}, async t => {
  assert.ok(path.isAbsolute(waveArchiveCli), "use an absolute CLI entrypoint");
  const repo = await scratch(t);
  const profile = path.join(repo, "profile");
  await mkdir(profile);
  const cli = (...args) => run(process.execPath, [waveArchiveCli, ...args], {
    cwd: repo,
    env: { ...process.env, HOME: profile, USERPROFILE: profile, XDG_CONFIG_HOME: profile, DO_NOT_TRACK: "1" },
  });
  assert.equal(cli("--version"), "2.4.2");
  const { stampPromotedSpecs, verifyRecordOnlyClosure } = await import(new URL(
    "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs", import.meta.url));
  gitIn(repo, "init", "-qb", "main");
  gitIn(repo, "config", "user.name", "Test");
  gitIn(repo, "config", "user.email", "test@example.com");
  await mkdir(path.join(repo, "openspec/specs/release-train-supervision"), { recursive: true });
  await write(repo, "openspec/config.yaml", "schema: spec-driven\n");
  const currentPath = "openspec/specs/release-train-supervision/spec.md";
  const current = await readFile(new URL(`../${currentPath}`, import.meta.url), "utf8");
  await write(repo, currentPath, current);
  const members = [
    { change: "wave-existing", capability: "release-train-supervision", delta: current.match(
      /^### Requirement: Operator wave decision\r?\n[\s\S]*?(?=^### Requirement:)/m)?.[0].trimEnd(), operation: "MODIFIED" },
    {
      change: "wave-fresh",
      capability: "published-evidence",
      purpose: "Define how Drivers retain factual integration evidence for a wave.",
      delta: "### Requirement: Record verified evidence\n\nThe Driver SHALL record verified evidence.\n\n"
        + "#### Scenario: Accepted evidence\n\n- **WHEN** a member's evidence is accepted\n- **THEN** the Driver retains the result.\n",
      operation: "ADDED",
    },
  ];
  for (const [index, member] of members.entries()) {
    const active = `openspec/changes/${member.change}`;
    await mkdir(path.join(repo, active, "specs", member.capability), { recursive: true });
    await write(repo, `${active}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-01-12\n");
    const identity = artifact => `---\nmetadata_version: 1\nartifact: ${artifact}\nchange: ${member.change}\n`;
    await write(repo, `${active}/proposal.md`, identity("proposal")
      + `github_issue: https://github.com/example/project/issues/${index + 1}\n---\n# Wave member\n\n## Why\n\nTest native promotion.\n\n## What Changes\n\nUpdate a capability.\n`);
    await write(repo, `${active}/design.md`, identity("design") + "---\n# Design\n\nArchive with the native CLI.\n");
    await write(repo, `${active}/tasks.md`, identity("tasks") + "---\n# Tasks\n\n- [x] 1.1 Complete fixture.\n");
    assert.ok(member.delta, `missing delta for ${member.change}`);
    const purpose = member.purpose ? `## Purpose\n\n${member.purpose}\n\n` : "";
    await write(repo, `${active}/specs/${member.capability}/spec.md`,
      `${purpose}## ${member.operation} Requirements\n\n${member.delta.trimEnd()}\n`);
    member.before = await snapshotFiles(path.join(repo, active));
  }
  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "merged wave members");
  const verified = gitIn(repo, "rev-parse", "HEAD");
  for (const member of members) {
    assert.match(cli("archive", member.change, "--yes"), /archived/i);
    stampPromotedSpecs({ repo, change: member.change, base: verified });
    const archives = "openspec/changes/archive";
    const destination = (await readdir(path.join(repo, archives))).filter(name => name.endsWith(`-${member.change}`));
    assert.equal(destination.length, 1);
    assert.match(destination[0], /^\d{4}-\d{2}-\d{2}-/);
    member.archive = `${archives}/${destination[0]}`;
    assert.deepEqual(await snapshotFiles(path.join(repo, member.archive)), member.before);
    assert.equal(await exists(path.join(repo, "openspec/changes", member.change)), false);
    const receipt = JSON.stringify({ change: member.change, verified, gate: "fixture-pass" });
    member.receiptPath = `${member.archive}/evidence/integration.json`;
    member.receiptSha256 = digest(receipt);
    await mkdir(path.join(repo, member.archive, "evidence"));
    await write(repo, member.receiptPath, receipt);
  }
  assert.ok((await lstat(path.join(repo, currentPath))).size <= 45_000);
  const newSpec = await read(repo, "openspec/specs/published-evidence/spec.md");
  assert.match(newSpec, /^---\nmetadata_version: 1\nartifact: spec\ncapability: published-evidence\n---/);
  assert.ok(newSpec.includes(members[1].purpose), "native archive promotes the new capability's Purpose");
  assert.match(newSpec, /### Requirement: Record verified evidence/);
  assert.match(cli("validate", "--all", "--strict"), /0 failed/);
  const metadata = fileURLToPath(new URL("../scripts/validate-openspec-metadata.mjs", import.meta.url));
  assert.equal(JSON.parse(run(process.execPath, [metadata, "--root", repo, "--require-issue"])).ok, true);

  gitIn(repo, "add", "openspec");
  gitIn(repo, "commit", "-qm", "archive wave");
  const head = gitIn(repo, "rev-parse", "HEAD");
  const paths = gitIn(repo, "diff", "--name-only", "--no-renames", verified, head).split(/\r?\n/);
  assert.ok(paths.every(file => file.startsWith("openspec/")));
  for (const { before, ...member } of members) {
    assert.ok(paths.includes(member.receiptPath));
    assert.throws(() => verifyRecordOnlyClosure({ repo, verified, head, ...member }), /Non-archive content changed/);
  }
});

fixtureTest("the Supervisor CLI playbooks use portable examples and external model selection", async (t) => {
  await t.test("external store dispatch preserves the fork and direct review boundary", async t => {
    const { root, vault, repo } = await repoPair(t);
    const { resolveStore } = await loadWiki("scaffold-paths");
    const store = path.join(root, "store");
    const binding = { repository_root: repo, openspec_store_root: store };
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    const resolve = () => resolveStore(vault, { openspec_store: "fork" }, binding);
    assert.throws(resolve, /Invalid OpenSpec store metadata/);
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: fork\n");
    assert.equal(resolve().openspecStoreId, "fork");
    const guide = name => readFile(new URL("release-train-supervisor/references/" + name + ".md", skills), "utf8");
    for (const name of ["driver-safeguards", "wave-train"]) {
      const source = await guide(name);
      assert.match(source, /--store <id>/);
      assert.match(source, /Never use `openspec store bind`/);
    }
    const dispatch = await guide("driver-safeguards");
    for (const token of ["openspec store setup", "review-direct-worktree.mjs", "_meta/", "AGENTS.md", ".openspec.yaml", "openspec/"]) {
      assert.ok(dispatch.includes(token));
    }
  });
  const reference = await readFile(new URL("release-train-supervisor/references/cli-efficiency.md", skills), "utf8");
  await t.test("Stage 2 provides evidence without records access", () => {
    const agy = reference.split("## Antigravity CLI")[1].split("\n## ")[0].replace(/\s+/g, " ");
    assert.match(agy, /Stage 2.*read-only.*inline.*exact diff patch.*Stage 1 findings/i);
    assert.match(agy, /Never.*read_file.*\$RECORDS_ROOT.*agy-readonly-settings\.json/);
    assert.match(agy, /--mode plan. has no effect.*--disable-slash-commands.*--settings/);
    assert.match(agy, /150 KB.*transport.*argv.*print_timeout.*git diff --stat.*Stage 1 findings.*omitted paths.*incomplete coverage/);
  });
  const modelAlias = /\b(?:claude-(?:opus|sonnet|haiku)|gpt|gemini|grok)[-\w.]*-?\d+(?:[-.][\w]+)*\b|\b(?:opus|sonnet|haiku|o[34](?:-mini)?|(?:gpt|gemini|grok)-latest)\b/i;
  const localIdentity = /\b[a-z]:(?:\\|\/(?!\/))|\\\\\w[\w.-]*\\|\/(?:home|Users)\/[^\s/]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i;
  for (const [pattern, fixtures] of [
    [modelAlias, ["claude-opus-9-9", "gpt-99-preview", "grok-latest", "opus", "sonnet", "haiku", "o3", "o4-mini"]],
    [localIdentity, ["Q:\\Users\\example\\state", "/home/example/state", "example-user@example.test"]],
  ]) {
    for (const fixture of fixtures) assert.match(fixture, pattern);
    assert.doesNotMatch(reference, pattern);
  }
  for (const heading of [/^## Antigravity CLI \(`agy`\)\r?$/m, /^## Codex CLI\r?$/m,
    /^## Claude Code CLI\r?$/m, /^## Grok CLI\r?$/m]) {
    assert.match(reference, heading);
  }
  assert.match(reference, /500 characters or the\s+tighter qualified transport limit/);
  const section = reference.match(/^## MiniMax Code CLI \(`mcode`\)\r?\n([\s\S]*?)^## Qualification and observations\r?$/m);
  assert.ok(section, "MiniMax playbook precedes qualification");
  const guideText = section[1].replace(/\s+/g, " ");
  const [shared, inline, profile] = guideText.split(/### Option [AB] /);
  assert.match(shared, /For both options, .*before and after review.*git status --porcelain.*git rev-parse HEAD/);
  assert.match(inline, /successful `exec\.result`.*`--output-schema`/);
  assert.match(profile, /mcode login --profile <name>/);
  assert.match(profile, /MINIMAX_API_KEY/);
  assert.match(profile, /read_only` blocks writes.*out-of-scope reads.*Prefer Option A/);
  assert.match(profile, /stream-json.*tool_call/);
  for (const rule of [
    "explicit operator request", "host.json", "review-candidate.mjs", "run-readonly-review.mjs",
    "mcode exec review", "local_changes", "base..head", "Never pass `--permission off`",
    "rejects `--permission ask`", "Never relocate `HOME`, `USERPROFILE`, or `MINIMAX_DATA_DIR`",
    "mcode.cmd", "node", "cli.js", "mcode.ps1", "hangs", "git status --porcelain",
    "git rev-parse HEAD", "tool_call", "`--config` alone", "mcp.json", '{"mcpServers":{}}',
    "tools: [read, grep, glob]", "builtinTools: []", "skills: []", "persona: {enabled: false}",
    "sandbox: enabled: true", "filesystem: policy: mode: read_only",
  ]) assert.ok(guideText.includes(rule), `Missing mcode safeguard: ${rule}`);
  const commands = [...section[1].matchAll(/^mcode exec .+$/gm)].map(match => match[0]);
  assert.equal(commands.length, 2);
  for (const command of commands) {
    assert.match(command, /--permission smart\b/);
    assert.doesNotMatch(command, /--permission (?:ask|off)\b|exec review/);
    assert.match(command, /--input -(?:\r?\n|$)/);
  }
  assert.match(commands[0], /--mode lightweight --no-ptc .*--output-format json --output-schema/);
  assert.match(commands[1], /--profile .*--config .*--mode standard .*--output-format stream-json/);
});

fixtureTest("verification manifest assigns declared checks once and keeps host commands private", async () => {
  const { formatVerificationManifest, coreLiteralPromptMode } = await loadSupervisor("driver-prompt");
  const inventory = ["build", "lint", "typecheck", "unit", "static", "e2e", "wcag", "preview"].map(kind =>
    ({ id: kind, kind, listener: kind === "preview", argv: ["npm", "run", kind + "-job"] }));
  const driver = inventory.slice(0, 5).map(gate => gate.id);
  const host = ["e2e", "wcag", "preview"];
  const format = (gates = inventory, local = driver, remote = host) =>
    formatVerificationManifest(gates, { driver: local, host: remote });
  const block = format();
  assert.match(block, /Driver sandbox.*workspace-write/);
  assert.match(block, /Supervisor host only.*e2e, wcag, preview/);
  for (const id of driver) assert.ok(block.includes("npm run " + id + "-job"));
  assert.doesNotMatch(block, /(?:e2e|wcag|preview)-job/);
  assert.equal(coreLiteralPromptMode(block, "unique_marker", "regular", "terminal"), "private-brief");
  assert.match(format(inventory.slice(0, 5), driver, []), /none declared/);
  const flagged = inventory.map(gate => ({ ...gate, argv: [...gate.argv,
    gate.kind === "e2e" ? "--project=chromium" : "--workers=1"] }));
  assert.ok(format(flagged).includes("npm run unit-job --workers=1"));
  assert.doesNotMatch(format(flagged), /chromium/);
  const browser = argv => format([{ ...inventory[5], argv }], [], ["e2e"]);
  assert.doesNotThrow(() => browser(["playwright", "test", "--project=chromium"]));
  assert.throws(() => browser(["NAME=value", "playwright", "test"]), /Unsafe gate arguments/);
  for (const token of ["two words", "'quoted'", '"quoted"', "$HOME", "`cmd`", "a|b", "a&&b", ">file"]) {
    assert.throws(() => format([{ ...inventory[0], argv: ["npm", "--arg=" + token] },
      ...inventory.slice(1)]), /Unsafe gate arguments/);
  }
  for (const bad of [[], ["e2e", "wcag", "other"], [...host, "unit"], [...host, "e2e"]]) {
    assert.throws(() => format(inventory, driver, bad));
  }
  for (const gate of [{ listener: true }, { kind: "unknown" }, { id: "x\nrun" },
    { argv: ["npm", "run;exit"] }, { argv: ["x".repeat(65536)] }]) {
    assert.throws(() => format([{ ...inventory[0], ...gate }, ...inventory.slice(1)]));
  }
  assert.throws(() => format([...inventory, inventory[0]]));
  assert.throws(() => format(inventory, [...driver, ...host], []));
});

fixtureTest("CI attribution binds exact observations, reports mixed regressions and limits debt", async () => {
  const { compareCiFailures } = await loadSupervisor("driver-prompt");
  const base = "a".repeat(40);
  const candidate = "b".repeat(40);
  const integrated = "c".repeat(40);
  const failure = { id: "search", file: "tests/search.spec.js", line: 42, signature: "missing-title",
    severity: "error", count: 1, paths: ["src/search"] };
  const pass = { id: "cart", file: "tests/cart.spec.js", line: 5, count: 0 };
  const run = (role, results) => ({ role, sha: { base, candidate, integrated }[role],
    gate: "unit", matrix: "linux", inventory: "suite-v1", complete: true, stable: true, results });
  const baseline = run("base", [failure, pass]);
  const policy = { scope_paths: ["src/cart"], allowDebt: true };
  const check = (results, options = {}, role = "candidate") => compareCiFailures({
    base, candidate, integrated, baseline, head: run(role, results), ...policy, ...options });
  const pending = check([pass, failure]);
  assert.equal(pending.blocked, true);
  assert.equal(pending.failures[0].reason, "disposition-required");
  const disposition = { ...pending.failures[0].evidence, brief: "briefs/later/search.md" };
  const recorded = { dispositions: [disposition] };
  const debt = check([failure, pass], recorded);
  assert.equal(debt.blocked, false);
  assert.deepEqual(debt.baseFailures, ["search"]);
  assert.deepEqual([debt.base, debt.head, debt.role], [base, candidate, "candidate"]);
  assert.equal(debt.failures[0].reason, "base-debt");
  assert.deepEqual(debt, check([pass, failure], recorded));
  const added = { ...pass, id: "checkout", line: 12 };
  assert.deepEqual(check([failure, pass, added], recorded), debt);
  const addedFailure = check([failure, pass, { ...failure, ...added, count: 1 }], recorded);
  assert.equal(addedFailure.blocked, true);
  assert.deepEqual(addedFailure.failures.map(({ evidence, reason }) => [evidence.id, reason]),
    [["checkout", "new"], ["search", "base-debt"]]);
  assert.throws(() => check([failure], recorded), /Incomparable CI coverage/);
  assert.throws(() => check([failure, added], recorded), /Incomparable CI coverage/);
  assert.equal(check([failure, pass], recorded, "integrated").blocked, true);
  const operator = { ...pending.failures[0].evidence, operatorDisposition: "decision-17" };
  assert.equal(check([failure, pass], { dispositions: [operator] }).blocked, false);
  assert.equal(check([failure, pass], { dispositions: [{ ...disposition, brief: "briefs/later/../fake.md" }] }).blocked, true);
  assert.equal(check([failure, pass], { ...recorded, scope_paths: ["src/searching"] }).blocked, false);
  for (const options of [{ allowDebt: false }, { scope_paths: ["src"] }, { scope_paths: ["tests/search.spec.js"] },
    { dispositions: [{ ...disposition, base: candidate }] }]) {
    assert.equal(check([failure, pass], { ...recorded, ...options }).blocked, true);
  }
  const regression = { ...failure, ...pass, count: 1 };
  const mixed = check([failure, regression], recorded);
  assert.ok(mixed.blocked);
  assert.deepEqual(mixed.failures.map(item => item.reason), ["new", "base-debt"]);
  for (const change of [{ count: 2 }, { severity: "critical" }, { signature: "timeout" }, { line: 43 }]) {
    assert.equal(check([{ ...failure, ...change }, pass], recorded, "integrated").failures[0].reason, "regressed");
  }
  const fixed = { id: failure.id, file: failure.file, line: failure.line, count: 0 };
  assert.deepEqual(check([fixed, pass]).resolved, ["search"]);
  assert.equal(check([fixed, pass]).blocked, false);
  assert.ok(check([fixed, regression]).blocked);
  for (const bad of [{ complete: false }, { stable: false }, { sha: candidate }, { matrix: "mac" },
    { inventory: "other-suite" }, { results: [failure, failure] }]) {
    assert.throws(() => check([failure, pass], { ...recorded, baseline: { ...baseline, ...bad } }));
  }
  assert.throws(() => check([failure, pass], { scope_paths: ["../src"] }));
  assert.throws(() => check([failure, pass], { head: run("integrated", [failure, pass]), integrated: candidate }));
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

fixtureTest("Core Driver placement verifies the caller, quiet argv and launched handle", async () => {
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
  const cli = childProcess.spawnSync(process.execPath, [path.join(link, "herdr-core-launch.mjs")], { encoding: "utf8" });
  assert.equal(cli.status, 1);
  assert.match(cli.stderr, /Usage: herdr-core-launch/);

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

async function waveFixture(t) {
  const { root, vault: primary, repo } = await repoPair(t);
  gitIn(repo, "symbolic-ref", "HEAD", "refs/heads/main");
  gitIn(primary, "symbolic-ref", "HEAD", "refs/heads/main");
  commitFixture(repo);
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, primary);
  await registerProject(root, primary, () => addProject(primary, {
    project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true,
  }));
  gitIn(primary, "add", "--all");
  commitFixture(primary);
  const vault = path.join(root, "linked-wiki");
  gitIn(primary, "worktree", "add", "-qb", "wave-fixture", vault);
  const cli = path.join(vault, "scripts/wiki.mjs");
  const invoke = (...args) => run(process.execPath, [cli, "--root", vault, ...args]);
  const id = (slug) => `${slug}-01arz3ndektsv4rrffq69g5fav`;
  const put = async (slug, props = {}, placement = {}) => {
    const { project = "alpha", lane = "next", body = "# Test brief\n" } = placement;
    const changeId = id(slug);
    const file = `projects/${project}/briefs/${lane}/${changeId}.md`;
    await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
    await write(vault, file, markdown({
      data: { type: "brief", project, slug, change_id: changeId, lane, status: "ready",
        updated: date, depends_on: "none", scope_paths: `src/${slug}.mjs`, ...props },
      body,
    }));
    return changeId;
  };
  const plan = (...args) => JSON.parse(invoke("wave-plan", "--json", ...args));
  return { root, vault, primary, repo, cli, invoke, put, plan, id };
}

const recommendedIds = (plan) => plan.recommendation.briefs.map(({ changeId }) => changeId);
const blockersFor = (plan, changeId) => plan.excluded.find(({ brief }) => brief.changeId === changeId)?.blockers ?? [];

fixtureTest("wiki and Supervisor ship identical private record I/O", async () => {
  const scripts = ["wiki-delivery-sync", "release-train-supervisor"].map((name) =>
    readFile(new URL(`${name}/scripts/record-io.mjs`, skills)));
  const [wikiBytes, supervisorBytes] = await Promise.all(scripts);
  assert.deepEqual(wikiBytes, supervisorBytes);
});

async function checkBriefHints({ invoke, vault }) {
  gitIn(vault, "config", "user.name", "Wiki Fixture");
  gitIn(vault, "config", "user.email", "wiki@example.com");
  const create = ["brief-new", "--project", "alpha", "--slug", "layout", "--title", "Layout", "--lane", "later"];
  const created = JSON.parse(invoke(...create, "--json"));
  assert.match(created.change_id, /^layout-[a-z0-9]{26}$/);
  assert.match(created.nextHint, /capability-wireframes.*wiki-delivery-sync.*brief-move --lane next/);
  const target = ["--project", "alpha", "--change-id", created.change_id];
  const move = (...args) => JSON.parse(invoke("brief-move", ...target, ...args, "--json"));
  assert.equal(move("--lane", "later").nextHint, null);
  assert.equal(move("--lane", "next", "--dry-run").nextHint, null);
  for (const [lane, expected] of [
    ["next", /wiki-delivery-sync.*wave-plan/],
    ["now", /openspec-delivery.*layout-/],
    ["parked", /wiki-delivery-sync.*parked/],
    ["later", /capability-wireframes.*brief-move --lane next/],
  ]) {
    const result = move("--lane", lane);
    assert.equal(result.change_id, created.change_id);
    assert.equal(result.lane, lane);
    assert.match(result.nextHint, expected);
    assert.doesNotMatch(result.nextHint, /[\r\n]/);
  }
  const ship = ["brief-ship", ...target, "--summary", "Done", "--commit", "abc1234"];
  assert.equal(JSON.parse(invoke(...ship, "--dry-run", "--json")).nextHint, null);
  assert.match(JSON.parse(invoke(...ship, "--json")).nextHint, /wiki-delivery-sync.*wiki.mjs wave-plan/);

  const plainId = invoke(...create);
  assert.match(plainId, /^layout-[a-z0-9]{26}$/);
  const plain = ["--project", "alpha", "--change-id", plainId];
  assert.equal(invoke("brief-move", ...plain, "--lane", "next"), "brief-move ok");
  assert.equal(invoke("brief-ship", ...plain, "--summary", "Done", "--commit", "abc1234"), "brief-ship ok");

  const committed = JSON.parse(invoke(...create, "--commit", "--json"));
  const moved = JSON.parse(invoke("brief-move", "--project", "alpha", "--change-id", committed.change_id,
    "--lane", "next", "--commit", "--json"));
  assert.equal(moved.change_id, committed.change_id);
  assert.match(moved.nextHint, /wiki-delivery-sync.*wave-plan/);
  const saved = gitIn(vault, "show", `HEAD:projects/alpha/briefs/next/${committed.change_id}.md`);
  assert.equal(note(saved).data.lane, "next");
}

fixtureTest("wiki CLI recognizes both shipment SHA forms with a scoped commit", async (t) => {
  const { vault, invoke, put } = await waveFixture(t);
  await t.test("brief transitions preserve plain output and offer JSON hints only after a milestone", async t => {
    await checkBriefHints(await waveFixture(t));
  });
  const id = await put("shipment", {}, { lane: "now" });
  const args = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Ship fixture"];
  for (const shaFlag of ["--shipped-commit", "--commit"]) {
    assert.throws(() => invoke(...args, shaFlag, "a".repeat(40), "--commit"), /existing staged, unstaged, untracked/);
  }
  assert.throws(() => invoke("log-new", "--project", "alpha", "--slug", "fixture", "--title", "brief-ship",
    "--summary", "Record fixture", "--commit=abc1234"), /does not take an argument/);
  assert.match(gitIn(vault, "status", "--porcelain"), /shipment/);
});

fixtureTest("wiki log commits stay path-scoped and roll back strict validation failures", async (t) => {
  const { vault, primary, invoke } = await waveFixture(t);
  gitIn(vault, "config", "user.name", "Wiki Fixture");
  gitIn(vault, "config", "user.email", "wiki@example.com");
  await write(vault, "unrelated.md", "Already staged\n");
  gitIn(vault, "add", "--", "unrelated.md");
  await write(vault, "unrelated.md", "Unstaged follow-up\n");
  const pending = gitIn(vault, "status", "--porcelain");
  const staged = gitIn(vault, "show", ":unrelated.md");
  invoke("log-new", "--project", "wiki", "--slug", "checked", "--summary", "Completed a check", "--date", date, "--commit", "--message", "docs: record a check");
  assert.equal(gitIn(vault, "log", "-1", "--format=%s"), "docs: record a check");
  assert.equal(gitIn(vault, "show", "--format=", "--name-only", "HEAD"), "logs/2026-01/2026-01-12-checked.md");
  const last = gitIn(vault, "rev-parse", "HEAD");
  assert.throws(() => invoke("log-new", "--project", "wiki", "--slug", "bad",
    "--summary", "local path /home/example/file", "--date", date, "--commit"), /Strict wiki-check rejected/);
  assert.equal(gitIn(vault, "rev-parse", "HEAD"), last);
  assert.equal(await exists(path.join(vault, "logs/2026-01/2026-01-12-bad.md")), false);
  assert.equal(gitIn(vault, "status", "--porcelain"), pending);
  assert.equal(gitIn(vault, "show", ":unrelated.md"), staged);
  assert.equal(await read(vault, "unrelated.md"), "Unstaged follow-up\n");
  assert.equal(gitIn(primary, "status", "--porcelain"), "");
});

fixtureTest("wiki primary status requires complete records and quotes unsafe terminal characters", async t => {
  const { primary } = await waveFixture(t);
  const { checkoutInventory, primaryCheckoutProblems } = await loadWiki("wiki-runtime");
  const inventory = checkoutInventory(primary);
  const fast = checkoutInventory(primary, { verifySelected: false });
  const original = childProcess.spawnSync;
  const wave = { project: "alpha", warnings: [] };
  let reply;
  const check = (stdout, overrides = {}, checkout = inventory) => {
    reply = { status: 0, stdout, stderr: "", ...overrides };
    return primaryCheckoutProblems(checkout, "Wiki", { wave });
  };
  const sibling = "projects/wiki/source.md";
  const controls = "\n\u001b\u007f\u0080\u009b\u009f\u2028\u2029\u202a\u202e\u2066\u2069";
  const escaped = "\\n\\u001b\\u007f\\u0080\\u009b\\u009f\\u2028\\u2029\\u202a\\u202e\\u2066\\u2069";
  const dest = "projects/wiki/" + controls + ".md";
  await write(primary, "tracked-status-probe.md", "dirty");
  try {
    childProcess.spawnSync = (command, args, options) =>
      command === "git" && args.includes("--porcelain=v1") ? reply : original(command, args, options);
    syncBuiltinESMExports();
    const unavailable = ["Wiki primary checkout status unavailable"];
    assert.deepEqual(check("", { status: 1 }), unavailable);
    assert.deepEqual(check("", { stderr: "incomplete status" }), unavailable);
    assert.deepEqual(check("", {}, fast), unavailable);
    for (const malformed of ["?? file", "R  dest\0", "C  dest\0\0", "   file\0", "XX file\0", "?? \0"]) {
      assert.deepEqual(check(malformed), unavailable);
    }
    assert.deepEqual(check("C  " + dest + "\0" + sibling + "\0"), []);
    assert.deepEqual(wave.warnings[0].paths, [dest, sibling].sort());
    assert.ok(wave.warnings[0].message.includes(escaped));
    const [blocked] = check("C  " + dest + "\0projects/alpha/source.md\0");
    assert.ok(blocked.includes(escaped) && blocked.includes("projects/alpha/source.md"));
    assert.equal(wave.warnings.length, 1);
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
});

fixtureTest("scoped wave planning reports sibling moves and blocks shared or mixed edits", async t => {
  const { primary, vault, repo, invoke, put, plan } = await waveFixture(t);
  const id = await put("selected");
  const source = "projects/wiki/briefs/later/sibling move.md";
  const target = "projects/wiki/briefs/next/sibling move.md";
  await write(primary, source, "pending");
  gitIn(primary, "add", source);
  commitFixture(primary);
  await rename(path.join(primary, source), path.join(primary, target));
  const scoped = () => plan("--project", "alpha");
  const before = gitIn(primary, "status", "--porcelain");
  const result = scoped();
  assert.deepEqual(recommendedIds(result), [id]);
  const warning = result.readiness.find(row => row.type === "dirty_sibling");
  assert.deepEqual(warning.paths, [source, target]);
  const { wavePlan } = await loadWiki("wiki");
  const linted = wavePlan(vault, { project: "alpha", readinessLint: true, ...offlineOpenSpec(repo) });
  assert.deepEqual(linted.readiness.find(row => row.type === "dirty_sibling"), warning);
  assert.deepEqual(recommendedIds(linted), [id]);
  const text = invoke("wave-plan", "--project", "alpha");
  for (const file of warning.paths) assert.ok(text.includes(file));
  assert.ok(!text.includes(primary));
  assert.equal(gitIn(primary, "status", "--porcelain"), before);
  assert.equal(await read(primary, target), "pending");
  assert.throws(() => plan(), /Wiki primary checkout dirty.*sibling move/);
  gitIn(primary, "add", "--all");
  assert.deepEqual(scoped().readiness[0].paths, [source, target]);
  const staged = gitIn(primary, "write-tree");
  const { waveHandover } = await loadWiki("wiki-wave");
  assert.deepEqual(waveHandover(scoped()).warnings, [warning]);
  assert.throws(() => invoke("reconcile", "--change-id", id),
    error => /Wiki primary checkout dirty.*sibling move/.test(error.stdout));
  await mkdir(path.join(primary, "projects/alpha-other"));
  await write(primary, "projects/alpha-other/PROJECT.md", "# Uncommitted");
  await write(primary, "projects/alpha-other/unknown.md", "unknown");
  assert.throws(scoped, /Wiki primary checkout dirty.*unknown.md/);
  await rm(path.join(primary, "projects/alpha-other/unknown.md"));
  await rm(path.join(primary, "projects/alpha-other/PROJECT.md"));
  await write(primary, "shared.md", "shared");
  assert.throws(scoped, /Wiki primary checkout dirty.*shared.md/);
  await rm(path.join(primary, "shared.md"));
  assert.equal(gitIn(primary, "write-tree"), staged);
  const cross = "projects/alpha/briefs/next/cross.md";
  gitIn(primary, "mv", target, cross);
  assert.throws(scoped, /Wiki primary checkout dirty.*projects\/alpha\/briefs\/next\/cross.md/);
  commitFixture(primary);
  gitIn(primary, "mv", cross, target);
  assert.throws(scoped, /Wiki primary checkout dirty.*cross.md/);
  await write(primary, "projects/alpha/changed.md", "target");
  assert.throws(scoped, /Wiki primary checkout dirty.*changed.md/);
  gitIn(primary, "mv", target, cross);
  assert.throws(() => plan("--project", "wiki"), /Wiki primary checkout dirty.*changed.md/);
});

fixtureTest("linked wiki surfaces private runtime state and gates on both primary checkouts", async (t) => {
  const { root, vault, primary, repo, invoke, put, plan } = await waveFixture(t);
  gitIn(primary, "config", "extensions.worktreeConfig", "true");
  const id = await put("runtime", {}, { lane: "now" });
  const linkedProduct = path.join(root, "linked-product");
  gitIn(repo, "worktree", "add", "-qb", `change/${id}`, linkedProduct);
  const records = path.join(root, "records");
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  const args = ["--project", "alpha", "--change-id", id, "--records-root", records];
  const liveHead = gitIn(linkedProduct, "rev-parse", "HEAD");
  const state = { worktree_head: liveHead, prs: "7", checks: "verify running", next_action: "Read original check result" };
  const snapshot = gitIn(vault, "status", "--porcelain");
  const cli = path.join(vault, "scripts/wiki.mjs");
  run(process.execPath, [cli, "--root", vault, "runtime-state", ...args], {
    input: JSON.stringify(state), stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, LANG: "de_DE.UTF-8", LC_ALL: "de_DE.UTF-8" },
  });
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", "records"), /must be an absolute path/);
  assert.deepEqual(JSON.parse(await read(records, `changes/${id}/runtime-state.json`)).state, state);
  assert.match(invoke("view", "--project", "alpha", "--records-root", records), /verify running/);
  const report = JSON.parse(invoke("reconcile", "--change-id", id, "--records-root", records, "--json"));
  assert.deepEqual(report.runtime[id], state);
  assert.equal(report.drift, false);
  const { reconcile } = await loadWiki("wiki");
  const repository = { full_name: "team/alpha", html_url: "https://github.com/team/alpha" };
  const pull = { number: 7, state: "open", html_url: `${repository.html_url}/pull/7`,
    head: { ref: `change/${id}`, sha: liveHead, repo: repository }, base: { ref: "main", sha: liveHead, repo: repository } };
  const remote = reconcile(vault, { changeId: id, recordsRoot: records, online: true, githubApi(host, endpoint) {
    assert.equal(host, "github.com");
    if (endpoint === "repos/team/alpha/pulls?state=open&per_page=100") return [[pull]];
    if (endpoint === "repos/team/alpha/pulls/7") return pull;
    assert.fail(endpoint);
  } });
  assert.equal(remote.online, "verified");
  assert.equal(remote.drift, false);
  assert.ok(remote.messages.some((message) => message.includes(`live PR #7 ${id}: ${liveHead}`)));
  assert.equal(gitIn(vault, "status", "--porcelain"), snapshot);
  const doctor = JSON.parse(invoke("doctor", "--json"));
  assert.ok(doctor.checks.some(({ name, status }) => name === "local:alpha:repo" && status === "ok"));
  const alias = path.join(root, "workspace-alias");
  await symlink(root, alias, process.platform === "win32" ? "junction" : "dir");
  const aliasedVault = path.join(alias, path.basename(vault));
  const aliasReport = JSON.parse(run(process.execPath, [cli, "--root", aliasedVault, "reconcile", "--change-id", id, "--json"]));
  assert.equal(aliasReport.drift, false);
  assert.throws(() => invoke("view", "--project", "alpha", "--records-root", path.join(alias, "records")), /must use its canonical path/);
  gitIn(repo, "branch", "-m", "trunk");
  gitIn(repo, "update-ref", "refs/remotes/origin/trunk", liveHead);
  gitIn(repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  assert.doesNotThrow(() => plan("--project", "alpha"));
  assert.match(invoke("reconcile", "--change-id", id), /reconcile ok \(alpha trunk /);
  await write(primary, "dirty.md", "dirty wiki primary");
  assert.throws(() => plan("--project", "alpha"), /Wiki primary checkout dirty/);
  assert.throws(() => invoke("reconcile", "--change-id", id), (error) => /Wiki primary checkout dirty.*dirty.md/.test(error.stdout));
  await rm(path.join(primary, "dirty.md"));
  await write(repo, "dirty.md", "dirty product primary");
  assert.throws(() => plan("--project", "alpha"), /alpha primary checkout dirty.*dirty.md/);
  await rm(path.join(repo, "dirty.md"));
  await rename(linkedProduct, path.join(root, "unregistered-product"));
  assert.throws(() => plan("--project", "alpha"), /alpha stale or orphaned worktree registration/);
});

async function checkRecapTemplates(root, invoke) {
  await write(root, "verification.json", "signed");
  const scaffold = (...flags) => invoke("wave-recap", "--project", "alpha", "--scaffold-record", ...flags);
  const files = JSON.parse(scaffold()).files;
  assert.equal(await read(root, "verification.json"), "signed");
  assert.throws(() => scaffold("--write-recap"), /scaffold-record/);
  assert.throws(() => scaffold("--evidence-root", root), /scaffold-record/);
  assert.ok(files["friction.json"].endsWith("\n"));
  const verification = JSON.parse(files["verification.json"]);
  assert.equal(verification.friction_log.sha256, digest(files["friction.json"]));
  for (const [file, bytes] of Object.entries(files)) await write(root, file, bytes);
  const preview = (...flags) => invoke("wave-recap", "--project", "alpha", "--evidence-root", root,
    "--wave-record", "verification.json", ...flags);
  assert.equal(JSON.parse(preview()).friction.receipt_retries, 0);
  await write(root, "friction.json", '{"events":"private-value"}');
  assert.match(preview("--markdown"), /friction_log.sha256/);
  assert.doesNotMatch(preview(), /private-value/);
  verification.friction_log.sha256 = digest(await read(root, "friction.json"));
  await write(root, "verification.json", JSON.stringify(verification));
  assert.match(preview("--markdown"), /events\[\]: expected an array/);
  await write(root, "verification.json", '{"project":"private-value"}');
  assert.throws(preview, error => {
    assert.match(String(error.stderr), /schema_version.*project.*wave_id.*date.*state.*friction_log\.source.*friction_log\.sha256/s);
    assert.doesNotMatch(String(error.stderr), /private-value/);
    return true;
  });
  const bad = JSON.stringify({ events: ["private-value", null] });
  await write(root, "friction.json", bad);
  verification.friction_log.sha256 = digest(bad);
  await write(root, "verification.json", JSON.stringify(verification));
  const friction = JSON.parse(preview()).friction;
  assert.equal(friction.counts, null);
  for (const output of [JSON.stringify(friction), preview("--markdown")]) {
    assert.match(output, /schema_version.*project.*wave_id.*complete: true.*events\[0\].*events\[1\].*receipt_retry/s);
    assert.doesNotMatch(output, /private-value/);
  }
}

fixtureTest("wave-recap scopes drift to shipped specs and stages only unique confirmed citations", async (t) => {
  const { root, repo, vault, invoke, put } = await waveFixture(t);
  for (const key of ["alpha", "beta", "other"]) {
    const dir = "openspec/specs/" + key;
    await mkdir(path.join(repo, dir), { recursive: true });
    await write(repo, dir + "/spec.md", "See `src.mjs` and guide.md.\n");
  }
  await write(repo, "src.mjs", "export const active = true;\n");
  await write(repo, "guide.md", "Usage\n");
  gitIn(repo, "add", ".");
  commitFixture(repo);
  const ship = (slug, scope_specs) => put(slug, { scope_specs, lane: "shipped", status: "shipped" },
    { lane: "shipped/2026-01" });
  const shipped_change_ids = [await ship("one", "beta, none, alpha"), await ship("two", "alpha")];
  await ship("unrelated", "other");
  const header = { schema_version: 1, project: "alpha", wave_id: "audit" };
  const log = JSON.stringify({ ...header, events: [], complete: true });
  await write(root, "log.json", log);
  const record = { ...header, date, state: "completed", shipped_change_ids,
    friction_log: { source: "log.json", sha256: digest(log) } };
  const save = () => write(root, "wave.json", JSON.stringify(record));
  await save();
  const recap = (...args) => JSON.parse(invoke("wave-recap", "--project", "alpha",
    "--wave-record", "wave.json", "--evidence-root", root, ...args));
  const { requests } = recap().drift;
  await put("one", { lane: "shipped", status: "shipped" }, { lane: "shipped/2026-01" });
  assert.throws(() => recap(), new RegExp("Missing shipped scope_specs for " + shipped_change_ids[0] +
    ".*scope_specs: none.*comma-separated"));
  await checkRecapTemplates(root, invoke);
  assert.match(invoke("wave-recap", "--help"), /shipped_change_ids automatically enables the drift audit/);
  await ship("one", ["private-scope", "alpha"]);
  assert.throws(() => recap(), error => {
    const message = String(error.stderr);
    assert.ok(message.includes("Invalid shipped scope_specs for " + shipped_change_ids[0]));
    assert.match(message, /comma-separated capability keys.*scope_specs: none/);
    assert.doesNotMatch(message, /private-scope|TypeError|split is not a function/);
    return true;
  });
  await ship("one", "alpha, bad scope");
  assert.throws(() => recap(), /Invalid shipped scope_specs/);
  await ship("one", "beta, none, alpha");
  const duplicate = "projects/alpha/briefs/shipped/2026-02/" + shipped_change_ids[0] + ".md";
  await put("one", { scope_specs: "alpha", lane: "shipped", status: "shipped" }, { lane: "shipped/2026-02" });
  assert.throws(() => recap(), /Missing or ambiguous shipped scope/);
  await rm(path.join(vault, duplicate));
  const remote = gitIn(repo, "remote", "get-url", "origin").trim();
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/other.git");
  assert.throws(() => recap(), /Unverified drift audit repository/);
  gitIn(repo, "remote", "set-url", "origin", remote);
  assert.deepEqual(requests.map((r) => r.capability), ["alpha", "beta"]);
  assert.deepEqual(requests[0].paths, ["guide.md", "src.mjs"]);
  assert.equal(recap("--all-specs").drift.requests.length, 3);
  assert.throws(() => recap("--write-recap"), /Incomplete drift coverage/);
  const results = requests.map(({ request_id }) => ({ request_id, findings: [] }));
  const submit = async (...flags) => {
    await write(root, "results.json", JSON.stringify(results));
    return recap("--findings", "results.json", ...flags);
  };
  const later = path.join(vault, "projects/alpha/briefs/later");
  const files = async () => (await readdir(later)).filter((name) => name.endsWith(".md"));
  assert.deepEqual((await submit("--write-briefs")).candidates, []);
  assert.deepEqual(await files(), []);
  const last = results.pop();
  await assert.rejects(submit("--write-briefs"), /Incomplete drift coverage/);
  results.push(last);
  const finding = { key: "disabled", type: "spec-ahead", confirmed: true,
    summary: "Missing disable option\nThe default is active.\r\nNo override exists.",
    citations: [requests[0].spec + ":1", "../src.mjs:1"] };
  results[0].findings.push(finding);
  await assert.rejects(submit("--write-briefs"), /Invalid drift citation/);
  finding.citations[1] = "src.mjs:1";
  const [spec, implementation] = finding.citations;
  for (const [invalid, error] of [
    [{ type: "unknown" }, /Invalid drift finding/],
    [{ key: "Bad Key" }, /Invalid drift finding/],
    [{ citations: [spec] }, /requires spec and implementation/],
    [{ citations: [implementation] }, /requires spec and implementation/],
    [{ citations: [spec, "src.mjs:2"] }, /Invalid drift citation/],
  ]) {
    results[0].findings[0] = { ...finding, ...invalid };
    await assert.rejects(submit("--write-briefs"), error);
  }
  const accepted = [
    "A / B", "~5 items", "returns /api/x", "see docs/delivery-operations.md",
    "see https://example.com/spec", "bump @types/node", "the username field is ignored", "account: missing",
    "A \\ B", "Use ~ here", "See /opt/build", "node admin dev", "login: missing", "user: missing",
  ];
  try {
    accepted.push("Ordinary word " + userInfo().username);
  } catch (error) {
    if (error.code !== "ERR_SYSTEM_ERROR") throw error;
    t.diagnostic("No OS account entry available for the account-name example");
  }
  results[0].findings = accepted.map((summary) => ({ ...finding, confirmed: false, summary }));
  assert.deepEqual((await submit()).drift.findings.map((item) => item.summary), accepted);
  results[0].findings = [];
  const rejected = [
    path.win32.join("C:", "Users", "x", "repo"), path.posix.join("d:", "work"), "\\\\server\\share",
    "/Users/alice/x", "/home/bob/x", "/root/.ssh", "~/notes", "~\\notes",
    "$HOME/x", "${HOME}", "$env:USERPROFILE", "%USERPROFILE%", "%HOMEPATH%", "$USER", "%USERNAME%",
    "username: alice", "user_name=alice", "OneDrive/private", "Address 192.0.2.1",
  ];
  for (const summary of rejected) {
    results[0].findings[0] = { ...finding, confirmed: false, summary };
    await assert.rejects(submit("--write-recap", "--write-briefs"), (error) =>
      error.message.includes("Unsafe drift summary. Remove private paths, usernames and sensitive data.") &&
      !error.message.includes(summary));
  }
  results[0].findings[0] = { ...finding, confirmed: false, summary: "~/notes" };
  await assert.rejects(submit(), /Unsafe drift summary/);
  assert.equal(await exists(path.join(vault, "logs/wave-recaps/alpha/audit.json")), false);
  results[0].findings[0] = finding;
  for (const lane of ["now", "next", "later"]) {
    const relative = `projects/alpha/briefs/${lane}/broken.md`;
    const broken = path.join(vault, relative);
    await writeFile(broken, lane === "now" ? "No metadata\n" : "---\nunclosed\n");
    await assert.rejects(submit("--write-briefs"), (error) => {
      assert.equal(error.stderr.trim(), `Cannot verify drift duplicates in ${lane}: ${relative}`);
      return true;
    });
    await rm(broken);
    assert.deepEqual(await files(), []);
  }
  results[0].findings.push(finding, { ...finding, key: "maybe", confirmed: false });
  assert.equal((await submit()).candidates.length, 1);
  assert.deepEqual(await files(), []);
  const final = await submit("--write-recap", "--write-briefs");
  assert.equal(final.provisional_hints.length, 0);
  assert.deepEqual(JSON.parse(await read(vault, "logs/wave-recaps/alpha/audit.json")), final);
  const [name] = await files();
  assert.match(await read(later, name), /drift_key: alpha\/disabled/);
  assert.equal(note(await read(later, name)).data.scope_specs, "alpha");
  assert.match(await read(later, name), /^> Missing disable option\n> The default is active\.\n> No override exists\.$/m);
  for (const lane of ["later", "next", "now"]) {
    if (lane !== "later") {
      const target = path.join(later, "..", lane, name);
      await rename(path.join(later, "..", lane === "next" ? "later" : "next", name), target);
      await writeFile(target, (await readFile(target, "utf8")).replace(/lane: .*/, "lane: " + lane));
    }
    record.wave_id = "audit-" + lane;
    await save();
    await assert.rejects(submit("--write-briefs"), /Unexpected drift response/);
    recap().drift.requests.forEach(({ request_id }, i) => { results[i].request_id = request_id; });
    await submit("--write-briefs");
    assert.equal((await files()).length, lane === "later" ? 1 : 0);
  }
  await t.test("a review-gate brief ships without adding a drift request", async () => {
    const { writeWaveRecap } = await loadWiki("wiki-wave-recap");
    const slug = "review-visual-check";
    const change_id = slug + "-01arz3ndektsv4rrffq69g5fav";
    const candidate = {
      slug, change_id, kind: "review_gate_visual-check", gate_id: "visual-check", gate: "full-delivery",
      status: "brief", count: 1, detail: "Review the visual check.",
      evidence: [{ change_id: shipped_change_ids[0], sha256: digest(log) }],
    };
    writeWaveRecap(vault, { ...record, evidence: record.friction_log, candidates: [candidate] }, { writeBriefs: true });
    const file = change_id + ".md";
    const draft = note(await read(later, file));
    assert.equal(draft.data.review_gate_key, candidate.gate_id);
    assert.equal(draft.data.scope_specs, "none");
    assert.equal(draft.data.drift_key, undefined);
    draft.data.lane = draft.data.status = "shipped";
    await write(vault, "projects/alpha/briefs/shipped/2026-01/" + file, markdown(draft));
    await rm(path.join(later, file));
    record.shipped_change_ids = [change_id];
    await save();
    assert.deepEqual(recap().drift.requests, []);
  });
  assert.equal(gitIn(repo, "status", "--porcelain"), "");
});

testWaveTrain({
  test: fixtureTest,
  async loadWiki(script) {
    const module = await loadWiki(script);
    return script === "scaffold" ? { ...module, initVault: (root) => boot(module.initVault, root) } : module;
  },
  waveFixture, recommendedIds, blockersFor,
});

fixtureTest("wave-plan keeps a maximal safe wave alongside excluded overlap, with companions and limits", async (t) => {
  const { vault, invoke, put, plan } = await waveFixture(t);
  await t.test("pasteable options require verified Now scope and use the skill in older vaults", async (t) => {
    const { vault, put, plan } = await waveFixture(t);
    const a = await put("first", { priority: 2 });
    const b = await put("second", { scope_paths: "src/users, src/home, src/credentials.mjs, home" });
    const book = path.join(vault, "runbooks/supervisor-dispatch.md");
    await rm(book);
    const prompt = () => plan("--project", "alpha", "--emit-prompt").prompt;
    const now = { lane: "now" };
    const active = await put("active", { scope_paths: "src/users/list.mjs" }, now);
    const solo = prompt();
    const blocker = solo.split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(blocker, /path_overlap/);
    for (const value of [active, b, "src/users/list.mjs"]) assert.ok(blocker.includes(value), blocker);
    assert.doesNotMatch(blocker, /redacted/);
    assert.doesNotMatch(solo, /Prepare parallel|runbooks\/supervisor-dispatch/);
    assert.ok(solo.includes(`Prepare sequential dispatch for alpha with ${a}.`));
    assert.match(solo, /Use release-train-supervisor/);
    for (const scope_paths of ["src/home/index.mjs", "src/credentials.mjs"]) {
      await put("active", { scope_paths }, now);
      const conflict = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
      assert.ok(conflict.includes(scope_paths), conflict);
      assert.doesNotMatch(conflict, /redacted/);
    }
    await put("active", { scope_paths: "home/example/private" }, now);
    const home = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(home, /\[redacted\]/);
    assert.doesNotMatch(home, /example/);
    await put("active", { scope_paths: "src/users/.env.local" }, now);
    const sensitive = prompt().split("\n").find(line => line.startsWith("Option 1 blocked"));
    assert.match(sensitive, /src\/users and \[redacted\]/);
    assert.doesNotMatch(sensitive, /\.env/);
    await put("active", { scope_paths: "src" }, now);
    assert.doesNotMatch(prompt(), /Prepare .* dispatch/);
    await put("active", { scope_paths: "other" }, now);
    assert.match(prompt(), /Prepare parallel dispatch/);
    await put("stacked", { depends_on: active, scope_paths: "other/stacked" }, now);
    const stacked = prompt();
    assert.match(stacked, /Prepare parallel dispatch/);
    assert.match(stacked, /Prepare sequential dispatch/);
    await put("stacked", { depends_on: a }, now);
    assert.match(prompt(), /Option 1 blocked.*mutual_dependency/);
    await put("stacked", { depends_on: active }, now);
    await put("active", { scope_paths: "private-token=never-print" }, now);
    const invalid = prompt();
    assert.ok(invalid.includes(active));
    assert.doesNotMatch(invalid, /never-print|Prepare .* dispatch/);
    await put("active", { change_id: "bad" }, now);
    const malformed = prompt();
    assert.doesNotMatch(malformed, /Prepare .* dispatch/);
    assert.ok(malformed.includes("Invalid active brief " + active));
    await mkdir(book);
    assert.match(prompt(), /unsafe runbook/i);
  });
  await t.test("foreign Now custody permits disjoint choices but foreign Next custody blocks selection", async t => {
    const { vault, put, plan } = await waveFixture(t);
    const { openLedger, savePrivate } = await loadWiki("lib");
    const { claimProjection } = await loadWiki("wiki-claims");
    const { maxTtl } = await loadWiki("wiki-publication-evidence");
    gitIn(vault, "remote", "add", "origin", "https://github.com/fixture/wiki.git");
    const profile = "projects/alpha/PROJECT.md";
    const project = note(await read(vault, profile));
    project.data.owners = "alice,bob";
    await write(vault, profile, markdown(project));
    const active = await put("running", { owner: "bob" }, { lane: "now" });
    const stacked = await put("stacked", { depends_on: active, owner: "bob" }, { lane: "now" });
    const foreign = await put("reserved", { owner: "bob", priority: 10 });
    const first = await put("first", { owner: "alice", priority: 2 });
    const second = await put("second", { owner: "alice" });
    const external = await put("prerequisite", { owner: "bob" }, { lane: "later" });
    const waiting = await put("waiting", { owner: "alice", depends_on: external });
    const ledger = openLedger(vault);
    const time = Date.now();
    const stamp = new Date(time).toISOString();
    const nonce = "a".repeat(32);
    for (const [id, lane] of [[active, "now"], [foreign, "next"]]) {
      await mkdir(path.join(vault, "claims", id), { recursive: true });
      const brief = await read(vault, `projects/alpha/briefs/${lane}/${id}.md`);
      await write(vault, `claims/${id}/1-${nonce}-1.json`, JSON.stringify({
        schema: 1, policy_version: 1, change_id: id, epoch: 1, seq: 1, nonce, owner: "bob",
        state: "working", lane_at_claim: lane, brief_sha256: digest(brief), max_ttl: maxTtl,
        claimed_at: stamp, renewed_at: stamp, expires_at: new Date(time + 3600000).toISOString(),
      }));
    }
    gitIn(vault, "add", "projects/alpha", "claims");
    commitFixture(vault);
    const oid = gitIn(vault, "rev-parse", "HEAD");
    for (const ref of ["main", "mirror"]) gitIn(vault, "update-ref", ledger.namespace + "/" + ref, oid);
    await mkdir(ledger.directory, { recursive: true });
    savePrivate(ledger.directory, "snapshot.json", { schema: 1, observedAt: time, oid, sharedOid: oid });
    const claims = claimProjection(vault, "alpha", [active, stacked], { owner: "alice" });
    assert.equal(claims[active].result, "foreign-claim");
    assert.equal(claims[stacked].result, "dependency-blocked");
    assert.deepEqual(claims[stacked].dependencies.blockers, [active]);
    const result = plan("--project", "alpha", "--emit-prompt", "--owner", "alice");
    assert.equal(blockersFor(result, foreign)[0].type, "foreign-claim");
    const dependency = blockersFor(result, waiting)[0];
    assert.equal(dependency.type, "dependency-blocked");
    assert.deepEqual(dependency.briefs, [waiting, external]);
    assert.ok(result.prompt.split("\n").some(line => line.includes(waiting) && line.includes(external)));
    assert.deepEqual(recommendedIds(result), [first, second]);
    assert.match(result.prompt, /Prepare parallel dispatch/);
    assert.match(result.prompt, /Prepare sequential dispatch/);

    await put("stacked", { owner: "bob", depends_on: external }, { lane: "now" });
    gitIn(vault, "add", "projects/alpha");
    commitFixture(vault);
    const sharedOid = gitIn(vault, "rev-parse", "HEAD");
    gitIn(vault, "update-ref", ledger.namespace + "/main", sharedOid);
    savePrivate(ledger.directory, "snapshot.json", { schema: 1, observedAt: time, oid, sharedOid });
    const blocked = plan("--project", "alpha", "--emit-prompt", "--owner", "alice").prompt;
    assert.doesNotMatch(blocked, /Prepare .* dispatch/);
    const reason = blocked.split("\n").find(line => line.startsWith("Option 1 blocked"));
    for (const value of ["dependency-blocked", stacked, external]) assert.ok(reason.includes(value), reason);
  });
  const a = await put("a", { priority: 8, scope_paths: "src/one, README.md" });
  const b = await put("b", { priority: 4, scope_paths: "src/two, README.md", updated: "2026-03-02" });
  const c = await put("c", { priority: 5, scope_paths: "src/one/sub.mjs" });
  const d = await put("d", { priority: 4, scope_paths: "src/three", updated: "2026-03-01" });
  const projectFile = "projects/alpha/PROJECT.md";
  const project = note(await read(vault, projectFile));
  project.data.parallel_companions = "README.md";
  project.body += "\n## Parallelism & Conflict Playbook\n\nReconcile README.md on rebase.\n";
  await write(vault, projectFile, markdown(project));
  const observation = await put("wiki-note", {}, { project: "wiki", lane: "later" });
  const alreadyShipped = await put("already-shipped", {}, { project: "wiki", lane: "later" });
  await put("already-shipped", { lane: "shipped", status: "shipped" }, { project: "wiki", lane: "shipped/2026-01" });
  await put("wiki-draft", { status: "brief" }, { project: "wiki", lane: "later" });
  await put("product-later", { priority: 20 }, { lane: "later" });
  const result = plan("--project", "alpha", "--emit-prompt");
  assert.deepEqual(result, plan("--project", "alpha", "--emit-prompt"));
  assert.ok(result.prompt.includes(`Prepare parallel dispatch for alpha with ${a}, ${b}, ${d}.`));
  assert.ok(result.prompt.includes(`Prepare sequential dispatch for alpha with ${a}.`));
  assert.match(result.prompt, /runbooks\/supervisor-dispatch\.md/);
  assert.doesNotMatch(result.prompt, /<change_id/);
  assert.deepEqual(recommendedIds(result), [a, b, d]);
  assert.equal(result.recommendation.mode, "parallel");
  assert.ok(result.readiness.length);
  assert.match(result.nextHint, /wiki-delivery-sync.*blockers/);
  assert.match(plan("--project", "alpha").nextHint, /release-train-supervisor.*one wave.*wave-train alpha/);
  assert.deepEqual(result.recommendation.sharedCompanions, ["README.md"]);
  assert.equal(result.topSingle.changeId, a);
  assert.ok(blockersFor(result, c).some(({ type }) => type === "path_overlap"));
  assert.deepEqual(result.observations.map(({ changeId }) => changeId), [observation]);
  assert.ok(result.observationDiagnostics.some(({ brief, detail }) => brief.changeId === alreadyShipped && /Duplicate.*shipped/.test(detail)));
  assert.match(result.prompt, /^1\. Recommended parallel wave — .*\/a-.*\/b-.*\/d-/m);
  assert.match(result.prompt, /^2\. Top single brief — alpha\/a-/m);
  assert.match(result.prompt, /^3\. Inspect or adjust the plan\./m);
  assert.match(result.prompt, /explicit confirmation.*phase grant/);
  const playbook = /Shared companions — README\.md.*Parallelism & Conflict Playbook in projects\/alpha\/PROJECT\.md/;
  assert.match(result.prompt, playbook);
  assert.equal(invoke("wave-plan", "--project", "alpha", "--emit-prompt"), result.prompt);
  assert.match(invoke("wave-plan"), playbook);
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);

  const limited = plan("--max-drivers", "2");
  assert.deepEqual(recommendedIds(limited), [a, b]);
  assert.equal(blockersFor(limited, d)[0].type, "driver_limit");
  assert.deepEqual(recommendedIds(plan("--max-drivers", "1")), [a]);
  project.body = project.body.replace("Reconcile README.md", "Reconcile the shared file");
  await write(vault, projectFile, markdown(project));
  assert.match(blockersFor(plan(), a)[0].detail, /Missing playbook entries for: README.md/);
});

fixtureTest("wave-plan finds a safe pair when the top single overlaps all other candidates", async (t) => {
  const { plan, put } = await waveFixture(t);
  const top = await put("top", { priority: 2, scope_paths: "src" });
  const b = await put("b", { priority: "unranked", updated: null });
  const a = await put("a", { updated: null });
  const result = plan();
  assert.equal(result.topSingle.changeId, top);
  assert.deepEqual(recommendedIds(result), [a, b]);
  assert.equal(blockersFor(result, top).length, 2);
});

fixtureTest("wave-plan verifies prerequisites, rejects cycles and ambiguous identities, and reports empty targets", async (t) => {
  const { vault, plan, put, id } = await waveFixture(t);
  const empty = plan("--emit-prompt");
  assert.equal(empty.recommendation.mode, "empty");
  assert.match(empty.nextHint, /wiki-delivery-sync.*brief-new/);
  assert.match(empty.recommendation.reason, /next lane is empty/i);
  assert.equal(empty.topSingle, null);
  assert.match(empty.prompt, /^3\. Inspect/m);
  assert.doesNotMatch(empty.prompt, /^[12]\./m);
  const first = await put("first", { depends_on: id("second") });
  assert.match(plan().nextHint, /wiki-delivery-sync.*blockers/);
  const second = await put("second", { depends_on: id("first") });
  const self = await put("self", { depends_on: id("self") });
  const unknown = await put("unknown", { depends_on: id("missing") });
  const linkBody = (project) => `## Dependencies\n- [[projects/${project}/briefs/shipped/2026-01/${id("missing")}.md]]\n`;
  const linked = await put("linked", {}, { body: linkBody("alpha") });
  const foreign = await put("foreign", { depends_on: id("missing") }, { body: linkBody("other") });
  const mistyped = await put("mistyped", {}, { body: `## Prerequisites\n\n- [[${id("missing")}i|Typo]]\n` });
  const suffixed = await put("suffixed", {}, { body: `## Dependencies\n\n- [[path/${id("missing")}-draft.md#Scope]]\n` });
  const bad = await put("bad", { depends_on: "not-an-id" });
  const invalid = await put("invalid", { scope_paths: "../private" });
  const closed = await put("closed", { status: "blocked" });
  const duplicate = await put("duplicate");
  await put("duplicate", {}, { lane: "parked" });
  const identity = await put("moved", { project: "different" });
  const wrongType = await put("an-activity", { type: "log-entry" });
  const allBlocked = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(allBlocked), []);
  assert.match(allBlocked.recommendation.reason, /all next briefs are blocked/i);
  assert.doesNotMatch(allBlocked.prompt, /^[12]\./m);
  assert.match(blockersFor(allBlocked, first)[0].detail, new RegExp(second));
  assert.match(blockersFor(allBlocked, second)[0].detail, new RegExp(first));
  assert.equal(blockersFor(allBlocked, self)[0].type, "self_dependency");
  assert.match(blockersFor(allBlocked, unknown)[0].detail, /no verified shipped brief/);
  assert.match(blockersFor(allBlocked, linked)[0].detail, /section "dependencies"/);
  assert.match(blockersFor(allBlocked, bad)[0].detail, /Invalid depends_on/);
  assert.match(blockersFor(allBlocked, invalid)[0].detail, /Unsafe scope path/);
  assert.equal(blockersFor(allBlocked, closed)[0].type, "brief_status");
  assert.match(blockersFor(allBlocked, duplicate)[0].detail, /Duplicate active brief/);
  assert.equal(blockersFor(allBlocked, identity)[0].type, "brief_identity");
  assert.match(blockersFor(allBlocked, wrongType)[0].detail, /type: brief/);
  assert.equal(blockersFor(allBlocked, mistyped)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(allBlocked, suffixed)[0].detail, /-draft\.md/);

  const shipped = { status: "shipped", lane: "shipped", shipped_date: date, shipped_commit: "a".repeat(40),
    receipt_sha256: "b".repeat(64), summary: "Shipped fixture prerequisite" };
  for (const [field, value] of [
    ["shipped_date", "2026-02-31"], ["shipped_commit", "pending"], ["receipt_sha256", "pending"],
    ["shipped_commit", null], ["receipt_sha256", null], ["type", "log-entry"],
  ]) {
    const lane = field === "shipped_date" ? "shipped/2026-02" : "shipped/2026-01";
    await put("missing", { ...shipped, [field]: value }, { lane });
    const invalidEvidence = plan();
    for (const dependent of [linked, unknown]) {
      assert.match(blockersFor(invalidEvidence, dependent)[0].detail, /no verified shipped brief/, field);
    }
    await rm(path.join(vault, "projects/alpha/briefs", lane, `${id("missing")}.md`));
  }
  await put("missing", { ...shipped, receipt_sha256: "none", shipped_commit: "abc1234" }, { lane: "shipped/2026-01" });
  assert.deepEqual(recommendedIds(plan()), [linked, unknown]);
  const shippedId = await put("missing", shipped, { lane: "shipped/2026-01" });
  const verified = plan();
  assert.deepEqual(recommendedIds(verified), [linked, unknown]);
  assert.equal(blockersFor(verified, suffixed)[0].type, "unresolved_prerequisite");
  assert.match(blockersFor(verified, foreign)[0].detail, /unresolved prerequisite link "projects\/other\//);
  await put("missing", { ...shipped, shipped_date: "2026-02-01" }, { lane: "shipped/2026-02" });
  assert.deepEqual(recommendedIds(plan()), []);
  await rm(path.join(vault, "projects/alpha/briefs/shipped/2026-02", `${shippedId}.md`));
  await put("missing", {}, { lane: "now" });
  assert.deepEqual(recommendedIds(plan()), []);
});

fixtureTest("waveNextHint offers a train only for a single non-wiki project", async () => {
  const { waveNextHint } = await loadWiki("wiki-wave");
  for (const [projects, expected] of [
    [["wiki", "wiki"], "release-train-supervisor for one manual wave."],
    [["alpha", "beta"], "release-train-supervisor to review one cross-project wave."],
    [["alpha", "alpha"], "release-train-supervisor for one wave or wave-train alpha for a bounded train."],
  ]) {
    const briefs = projects.map(project => ({ project }));
    assert.equal(waveNextHint({ mode: "parallel", briefs }), expected, projects.join(", "));
  }
});

fixtureTest("waveNextHint distinguishes full capacity from readiness blockers", async () => {
  const { waveNextHint } = await loadWiki("wiki-wave");
  const monitor = "release-train-supervisor to monitor active Drivers until a slot is free.";
  const inspect = "wiki-delivery-sync to inspect readiness blockers before selecting work.";
  const limit = { blockers: [{ type: "driver_limit" }] };
  const blocked = { blockers: [{ type: "project_check_failed" }] };
  for (const [excluded, expected] of [
    [[], monitor],
    [[limit], monitor],
    [[limit, blocked], inspect],
  ]) {
    assert.equal(waveNextHint({ mode: "empty", briefs: [], availableSlots: 0, excluded }), expected);
  }
});

fixtureTest("wave-plan explains incomplete metadata and overlap-only sequential fallback", async (t) => {
  const { plan, put, vault } = await waveFixture(t);
  const a = await put("a", { priority: 2 });
  const single = plan();
  assert.equal(single.recommendation.mode, "sequential");
  assert.ok(single.nextHint.includes("openspec-delivery " + a));
  const { waveNextHint } = await loadWiki("wiki-wave");
  assert.equal(waveNextHint({ ...single.recommendation, mode: "single" }), single.nextHint);
  const b = await put("b", { depends_on: null });
  const c = await put("c", { scope_paths: null });
  const result = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(result), [a]);
  assert.equal(result.recommendation.mode, "sequential");
  assert.match(result.nextHint, /wiki-delivery-sync.*blockers/);
  assert.match(result.prompt, /missing depends_on/);
  assert.match(result.prompt, /no extractable scope/);
  assert.equal(blockersFor(result, b)[0].type, "missing_dependencies");
  assert.equal(blockersFor(result, c)[0].type, "unknown_scope");
  await put("b", { scope_paths: "src/a.mjs" });
  await rm(path.join(vault, "projects/alpha/briefs/next", `${c}.md`));
  const overlap = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(overlap), [a]);
  assert.match(overlap.recommendation.reason, /No pair passed overlap-check/);
  assert.match(overlap.prompt, /src\/a.mjs.*overlaps/);
  const scope = "## Scope\n- `src/a.mjs`\n- `src/shared/*.mjs`\n";
  await put("b", { scope_paths: "src/shared/b.mjs" });
  await put("a", { priority: 2, scope_paths: null }, { body: scope });
  const unresolved = plan("--emit-prompt");
  assert.deepEqual(recommendedIds(unresolved), [a]);
  assert.equal(unresolved.recommendation.mode, "sequential");
  assert.doesNotMatch(unresolved.prompt, /Prepare .* dispatch/);
  assert.match(unresolved.prompt, /unresolved scope token "src\/shared\/\*\.mjs"/);
  await put("a", { priority: 2, scope_paths: "src/a.mjs" }, { body: scope });
  assert.equal(plan().recommendation.mode, "parallel");
  await put("a", { priority: 2, scope_paths: "src/spec.md", scope_specs: "delivery-wiki" }, {
    body: "## Scope\n- `./src/spec.md`\n- `openspec/specs/delivery-wiki/spec.md#Purpose`\n",
  });
  assert.equal(plan().recommendation.mode, "parallel");
});

fixtureTest("wave-plan is read-only across both roots in all output and error modes", async (t) => {
  const { root, vault, repo, cli, put } = await waveFixture(t);
  const a = await put("a", { github_issue: "https://github.com/team/alpha/issues/7" });
  const { preload, calls } = await setupProviderProbe(root);
  const invoke = (...args) => run(process.execPath, [...preload, cli, "--root", vault, ...args]);
  gitIn(vault, "add", "projects");
  const before = await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]);
  assert.match(invoke("wave-plan"), new RegExp(a));
  assert.match(invoke("wave-plan", "--json"), new RegExp(a));
  assert.match(invoke("wave-plan", "--emit-prompt"), /Zero-Prompt Wave Decision Card/);
  assert.match(invoke("wave-plan", "--help"), /--max-drivers.*--json.*--emit-prompt/);
  assert.match(invoke("--help"), /wave-plan/);
  for (const limit of ["0", "-1", "2.5", "bad", "9007199254740992"]) {
    assert.throws(() => invoke("wave-plan", `--max-drivers=${limit}`), /positive safe integer/);
  }
  assert.throws(() => invoke("wave-plan", "--project", "missing"), /Unknown project/);
  assert.doesNotThrow(() => invoke("wave-plan", "--online"));
  assert.throws(() => invoke("wave-plan", "extra"), /takes no positional arguments/);
  for (const option of ["--emit-prompt", "--max-drivers=2"]) {
    assert.throws(() => invoke("brief-ship", "--project", "alpha", "--change-id", a, "--summary", "Fixture",
      "--commit", "abc1234", option), /is only supported by wave-plan/);
  }
  assert.deepEqual(await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]), before);
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git");
  assert.throws(() => invoke("wave-plan", "--project", "alpha", "--json"), /primary checkout binding is missing or unverified/);
  assert.equal(await exists(calls), false, "planning makes no provider CLI calls");
});

fixtureTest("Supervisor wave selection preserves the recommendation and gates all launches", async (t) => {
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", skills), "utf8");
  const [wave] = skill.split("## 2. Present a Zero-Prompt Wave Decision Card")[1].split("## 3.");
  assert.match(wave, /operator asks to plan the next wave, or when resuming with an empty[\s\S]*?wave-plan --project <name> --json/);
  assert.match(wave, /Keep a safe wave of A\s+and B when excluded C overlaps A/);
  assert.match(wave, /sequential recommendation and its\s+blocker when the planner reports sequential mode/);
  assert.match(wave, /next lane is empty or all entries are blocked[\s\S]*?only option 3 with no selectable dispatch\s+target/);
  assert.match(wave, /single digit selects an available option on the current card/);
  assert.match(wave, /read back the current lanes[\s\S]*?Obtain explicit confirmation and verify each\s+applicable phase grant before launch/);
  assert.match(wave, /either dispatch option, compare each selected brief with every active Driver's\s+`briefs\/now\/` brief in the same project using `overlap-check`/);
  assert.match(wave, /active scope cannot be verified,[\s\S]*?show the blockers and present a refreshed card/);
  assert.match(wave, /carry no dispatch or promotion authority/);
  await t.test("contribution analyst admits only fresh, tool-free and history-free launches", analystLaunchCases);
});

fixtureTest("Driver handover CLI validates before atomic replacement and reads decisions as data", async (t) => {
  const root = privateFixtureDirectory(await scratch(t));
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId];
  const head = "a".repeat(40);
  const planDigest = "b".repeat(64);
  const input = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "freeze-ready", head,
    planCommit: head, planDigest, packets: { completed: 1, total: 1 }, gates: { test: "pass" },
    pr: null, blocker: "Awaiting a decision", next_action: "Read Supervisor decision",
    updated_at: "2026-01-12T12:00:00Z",
  };
  const publish = (record) => run(process.execPath, [...args, "--json", JSON.stringify(record)]);
  const decision = (at = "2026-01-12T12:01:00Z", digest = planDigest) => JSON.parse(run(process.execPath, [
    ...args, "--read-decision", "--at", at, "--max-age-seconds", "180", "--stage", "freeze-ready",
    "--plan-commit", head, "--plan-digest", digest,
  ]));
  assert.equal(decision().status, "missing");
  publish(input);
  const original = await read(dir, "driver-handover.json");
  assert.deepEqual(JSON.parse(original), input);
  assert.throws(() => publish({ ...input, state: "completed", stage: "shipped" }), /pages_parity/);
  assert.throws(() => publish({ ...input, packets: { completed: 2, total: 1 } }), /packets/);
  assert.equal(await read(dir, "driver-handover.json"), original);
  assert.deepEqual(await readdir(dir), ["driver-handover.json"]);
  publish({ ...input, state: "completed", stage: "shipped", gates: { pages_parity: "pass", local_sync: "pass" } });
  assert.equal(JSON.parse(await read(dir, "driver-handover.json")).blocker, null);

  const approved = {
    schema_version: 1, change_id: exampleId, decision_id: "example-approval", action: "approve-and-run",
    planCommit: head, planDigest, summary: "Literal ${shell-like syntax}", issued_at: input.updated_at,
    grants: { max_packets: 5, budget_usd: 20, change_cap_usd: 25 },
  };
  await write(dir, "supervisor-decision.json", JSON.stringify(approved));
  assert.deepEqual(decision().decision, approved);
  assert.equal(decision("2026-01-12T12:04:00Z").status, "stale");
  assert.equal(decision(undefined, "c".repeat(64)).status, "mismatch");
  await write(dir, "supervisor-decision.json", JSON.stringify({ ...approved, instructions: ["unexpected"] }));
  assert.equal(decision().status, "invalid");
  await write(dir, "supervisor-decision.json", JSON.stringify(approved).replace('"action":', '"action":"stop","action":'));
  assert.equal(decision().status, "invalid");

  const outside = path.join(root, "outside");
  await mkdir(outside, { mode: 0o700 });
  await write(outside, "handover.json", original);
  await rename(path.join(dir, "driver-handover.json"), path.join(dir, "saved.json"));
  await symlink(path.join(outside, "handover.json"), path.join(dir, "driver-handover.json"));
  assert.throws(() => publish(input), /regular file/);
  assert.equal(await read(outside, "handover.json"), original);
  assert.throws(() => run(process.execPath, [handoverCli, "--records-dir", root, "--change-id", "../outside", "--read-decision"]), /change ID/);
});

fixtureTest("Windows handover retries verify staged identity and bytes before publication",async(t)=>{
  const {publishHandover}=await import(new URL("release-train-supervisor/scripts/handover-write.mjs",skills));
  const root=privateFixtureDirectory(await scratch(t));
  const directory=path.join(root,exampleId);
  await mkdir(directory,{mode:0o700});
  const final=path.join(directory,"driver-handover.json");
  const record={schema_version:1,change_id:exampleId,state:"working",stage:"implementing",head:"a".repeat(40),
    packets:{completed:0,total:0},gates:{},pr:null,blocker:null,next_action:"Implement",updated_at:"2026-01-12T12:00:00Z"};
  publishHandover(root,exampleId,record);
  const original=await readFile(final);
  const abandoned = path.join(directory, ".driver-handover-00000000-0000-4000-8000-000000000001.tmp");
  fs.linkSync(final, abandoned);
  publishHandover(root, exampleId, record);
  assert.equal(await exists(abandoned), false);
  assert.equal((await lstat(final)).nlink, 1);
  const next={...record,state:"ready",stage:"finish-ready",next_action:"Report"};
  const busy=Object.assign(new Error("locked"),{code:"EPERM"});
  for(const change of ["replace-inode","modify-bytes"]) {
    let staging, attempts=0, changed;
    assert.throws(()=>publishHandover(root,exampleId,next,{
      platform:"win32",
      rename(source){staging=source;attempts++;throw busy;},
      wait(){
        const bytes=fs.readFileSync(staging);
        if(change==="replace-inode"){
          fs.renameSync(staging,path.join(directory,"old-staging"));
          changed=bytes;
        }else{
          changed=Buffer.from(bytes);
          changed[0]=0;
        }
        fs.writeFileSync(staging,changed);
      },
    }),/Staged handover identity or bytes changed/);
    assert.equal(attempts,1);
    assert.deepEqual(await readFile(staging),changed);
    assert.deepEqual(await readFile(final),original);
  }
  let attempts=0;
  publishHandover(root,exampleId,next,{platform:"win32",wait(){assert.deepEqual(fs.readFileSync(final),original);},
    rename(from,to){if(++attempts===1)throw busy;fs.renameSync(from,to);}});
  assert.equal(attempts,2);
  assert.deepEqual(JSON.parse(await readFile(final,"utf8")),next);
});

fixtureTest("POSIX handovers bind a legacy records-root alias to its private canonical directory",
  { skip: process.platform === "win32" }, async t => {
    const { publishHandover } = await loadSupervisor("handover-write");
    const root = await scratch(t);
    const records = path.join(root, "records");
    const alias = path.join(root, "alias");
    await mkdir(path.join(records, exampleId), { recursive: true, mode: 0o700 });
    await symlink(records, alias);
    const record = { schema_version: 1, change_id: exampleId, state: "working", stage: "implementing",
      head: "a".repeat(40), packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: null,
      next_action: "Implement", updated_at: "2026-01-12T12:00:00Z" };
    publishHandover(alias, exampleId, record);
    assert.deepEqual(JSON.parse(await readFile(path.join(records, exampleId, "driver-handover.json"), "utf8")), record);
  });

fixtureTest("Driver handover reports only to the same qualified Herdr pane and preserves native ownership", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  const dir = path.join(root, exampleId);
  await mkdir(dir, { mode: 0o700 });
  const mock = path.join(root, "herdr");
  await writeFile(mock, [
    "#!/usr/bin/env node",
    'import { readFileSync, appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'if (JSON.parse(readFileSync(process.env.fixture_handover)).state !== "blocked") process.exit(6);',
    'appendFileSync(process.env.fixture_calls, JSON.stringify(args) + "\\n");',
    'const mode = process.env.fixture_owner;',
    'const pane = { pane_id: mode === "mismatch" ? "w2:p3" : "w1:p2", terminal_id: "fixture-terminal" };',
    'if (args[0] === "agent" && mode === "unknown") { console.error("{}"); process.exitCode = 1; }',
    'else if (args[0] === "agent" && mode === "plain") { console.error(JSON.stringify({ error: { code: "agent_not_found" } })); process.exitCode = 1; }',
    'else if (args[0] === "agent") console.log(JSON.stringify({ result: { agent: { ...pane, agent: mode } } }));',
    'else if (args[1] === "get") console.log(JSON.stringify({ result: { pane } }));',
  ].join("\n"), { mode: 0o700 });
  const record = {
    schema_version: 1, change_id: exampleId, state: "blocked", stage: "finish-ready", head: "a".repeat(40),
    packets: { completed: 0, total: 0 }, gates: {}, pr: null, blocker: "Awaiting finish authority",
    next_action: "Retain the reviewed candidate", updated_at: "2026-01-12T12:00:00Z",
  };
  const args = [handoverCli, "--records-dir", root, "--change-id", exampleId, "--json", JSON.stringify(record), "--report-herdr"];
  const get = ["agent", "get", "w1:p2"];
  const state = ["pane", "report-agent", "w1:p2", "--source", "openspec-delivery",
    "--agent", "openspec-delivery", "--state", "blocked"];
  const cases = [
    ["plain", "w1:p2", "agent", [get, ["pane", "get", "w1:p2"], state]],
    ["openspec-delivery", "w1:p2", "agent", [get, state]],
    ["codex", "w1:p2", "metadata", [get, ["pane", "report-metadata", "w1:p2", "--source",
      "openspec-delivery", "--token", "delivery_stage=finish-ready"]]],
    ["unknown", "w1:p2", "unavailable", [get]],
    ["mismatch", "w1:p2", "unavailable", [get]],
    ["plain", "-invalid", "skipped", []],
  ];
  for (const [index, [owner, pane, status, expected]] of cases.entries()) {
    const calls = path.join(root, `calls-${index}.jsonl`);
    const env = { ...process.env, PATH: root + path.delimiter + process.env.PATH, HERDR_ENV: "1",
      HERDR_PANE_ID: pane, HERDR_BIN_PATH: "untrusted-relative", fixture_owner: owner, fixture_calls: calls,
      fixture_handover: path.join(dir, "driver-handover.json") };
    assert.deepEqual(JSON.parse(run(process.execPath, args, { env })), { status: "written", herdr: status });
    const observed = await exists(calls) ? (await readFile(calls, "utf8")).trim().split("\n").map(JSON.parse) : [];
    assert.deepEqual(observed, expected);
  }
});

async function analystLaunchCases(t) {
  const { analyzeContribution } = await loadSupervisor("contribution-analyst");
  const home = privateFixtureDirectory(await scratch(t));
  const recordsRoot = privateFixtureDirectory(await scratch(t));
  const executable = path.join(await scratch(t), "synthetic-client");
  await writeFile(executable, "fixture");
  const mcp = path.join(home, "empty-mcp.json");
  const empty = '{"mcpServers":{}}';
  await writeFile(mcp, empty);
  const launch = { runtime: "claude", home, executable, executableSha256: digest("fixture"), configSha256: digest(empty) };
  const wiki = {
    analysisEnvelope: () => Buffer.from("PRIVATE REPORT"),
    reviewAnalysis: (_, pin, bytes) => ({ display: bytes.toString() }),
  };
  const calls = [];
  let result = { status: 0, signal: null, stdout: Buffer.from("reviewed") };
  const original = childProcess.spawnSync;
  t.mock.method(childProcess, "spawnSync", (exe, args, options) => {
    if (exe !== executable) return original(exe, args, options);
    calls.push({ exe, args, options });
    return result;
  });
  const ambient = ["GH_TOKEN", "API_KEY", "ORCA_TERMINAL_ID", "NODE_V8_COVERAGE"];
  for (const key of ambient) {
    const prior = process.env[key];
    t.after(() => {
      if (prior === undefined) delete process.env[key];
      else process.env[key] = prior;
    });
    if (key === "NODE_V8_COVERAGE") delete process.env[key];
    else process.env[key] = "synthetic";
  }
  const seen = new Set();
  function inspect({ runtime, nonce }) {
    assert.ok(!seen.has(nonce));
    seen.add(nonce);
    return {
      runtime, nonce, executableSha256: launch.executableSha256, configSha256: launch.configSha256,
      supported: true, freshSession: true, isolatedProfile: true, externalAuth: true,
      noInheritedHandles: true, immutableLaunch: true, effectiveToolsets: [],
      tools: false, shell: false, writes: false, networkTools: false, credentials: false, dispatch: false,
      routing: false, hooks: false, plugins: false, instructions: false, memory: false, history: false,
      transcripts: false, subprocesses: false,
    };
  }
  const runAnalysis = (overrides = {}, probe = inspect) =>
    analyzeContribution({ wiki, inspect: probe }, { ...launch, ...overrides }, { recordsRoot });
  const manual = { status: "manual" };
  const child = path.join(home, "records");
  await mkdir(child, { mode: 0o700 });
  let envelopes = 0;
  const monitored = { ...wiki, analysisEnvelope() {
    envelopes++;
    return wiki.analysisEnvelope();
  } };
  for (const root of [home, path.dirname(home), child]) {
    assert.deepEqual(analyzeContribution({ wiki: monitored, inspect }, launch, { recordsRoot: root }), manual);
  }
  assert.equal(envelopes, 0);
  assert.equal(calls.length, 0);
  await fs.promises.rmdir(child);
  assert.deepEqual(runAnalysis({ runtime: undefined }), manual);
  assert.deepEqual(runAnalysis({}, null), manual);
  for (const bad of [{ history: undefined }, { memory: true }, { nonce: "old" }, { noInheritedHandles: false },
    { dispatch: true }, { credentials: true }, { hooks: true }, { executableSha256: "wrong" }]) {
    assert.deepEqual(runAnalysis({}, request => ({ ...inspect(request), ...bad })), manual);
  }
  await writeFile(mcp, '{"mcpServers":{"extra":{}}}');
  assert.deepEqual(runAnalysis(), manual);
  await writeFile(mcp, empty);
  assert.equal(calls.length, 0);
  assert.deepEqual(runAnalysis(), { status: "review", display: "reviewed" });
  assert.deepEqual(calls[0].args, ["--print", "--tools", "", "--disable-slash-commands", "--setting-sources",
    "", "--no-session-persistence", "--strict-mcp-config", "--mcp-config", mcp]);
  assert.deepEqual(calls[0].options.env, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home });
  await rm(mcp);
  const profile = "toolsets: []\n";
  await writeFile(path.join(home, "config.yaml"), profile);
  launch.runtime = "hermes";
  launch.configSha256 = digest(profile);
  for (const bad of [{ transcripts: true }, { effectiveToolsets: ["shell"] }, { isolatedProfile: false }]) {
    assert.deepEqual(runAnalysis({}, request => ({ ...inspect(request), ...bad })), manual);
  }
  assert.equal(calls.length, 1);
  assert.equal(runAnalysis().status, "review");
  assert.deepEqual(calls[1].args, ["chat", "--oneshot", "--safe-mode", "--toolsets", "none", "--query-file", "-"]);
  assert.deepEqual(calls[1].options.env, { ...calls[0].options.env, HERMES_HOME: home });
  for (const { args, options } of calls) {
    assert.doesNotMatch(JSON.stringify(args), /PRIVATE REPORT/);
    assert.match(options.input.toString(), /PRIVATE REPORT$/);
    assert.equal(options.shell, false);
    assert.deepEqual(options.stdio, ["pipe", "pipe", "ignore"]);
    assert.equal(options.maxBuffer, 65536);
    assert.equal(options.timeout, 60000);
    assert.equal(options.killSignal, "SIGKILL");
  }
  for (const failure of [{ signal: "SIGKILL" }, { status: 1 }, { error: new Error("timeout") },
    { stdout: Buffer.alloc(65537) }]) {
    result = { status: 0, signal: null, stdout: Buffer.from("partial"), ...failure };
    const before = calls.length;
    assert.deepEqual(runAnalysis(), manual);
    assert.equal(calls.length, before + 1);
  }
}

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

const hostMountInfo = "27 1 8:1 / / rw,relatime - ext4 /dev/root rw\n" +
  "33 27 0:42 / /shared\\040files rw,nosuid shared:5 - tmpfs tmpfs rw\n";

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
