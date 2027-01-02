import assert from "node:assert/strict";
import fs, { fstatSync, writeFileSync } from "node:fs";
import { mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { fixtureTest as test, testChildEnvironment } from "./test-shards.mjs";
import {
  boot, commitFixture, date, digest, emptyRecap, exampleId, exists, retainRecap, gitIn, loadWiki, markdown, note, privateFixtureDirectory,
  read, registerProject, removeScratch, repoPair, run, scratch, skills, snapshotFiles, write,
} from "./delivery-operations-fixture.mjs";

export async function portfolioFixture(t, { prepare, listStores } = {}) {
  const { root, vault: primary, repo } = await repoPair(t);
  const betaRepo = path.join(root, "beta");
  const records = path.join(root, "records");
  await mkdir(betaRepo);
  await mkdir(records, { mode: 0o700 });
  privateFixtureDirectory(records);
  gitIn(betaRepo, "init", "-qb", "main");
  gitIn(betaRepo, "remote", "add", "origin", "https://github.com/team/beta.git");
  const repositories = { alpha: repo, beta: betaRepo };
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, primary);
  for (const [project, repositoryRoot] of Object.entries(repositories)) {
    await prepare?.(project, repositoryRoot);
    commitFixture(repositoryRoot);
    await registerProject(root, primary, () => addProject(primary, {
      project, repository: "team/" + project, repositoryRoot, confirm: true,
    }, { listStores }));
  }
  gitIn(primary, "add", "--all");
  commitFixture(primary);
  const vault = path.join(root, "linked-wiki");
  gitIn(primary, "worktree", "add", "-qb", "portfolio-fixture", vault);
  const put = async (project, slug, props = {}, lane = "next") => {
    const id = `${slug}-01arz3ndektsv4rrffq69g5fav`;
    const relative = `projects/${project}/briefs/${lane}/${id}.md`;
    await write(vault, relative, markdown({ data: {
      type: "brief", project, slug, change_id: id, lane, status: "ready",
      updated: date, depends_on: "none", scope_paths: `src/${slug}.mjs`, ...props,
    }, body: "# Brief\n" }));
    return id;
  };
  const at = "2026-01-12T12:00:00Z";
  const invoke = (command, ...args) => {
    const env = { ...process.env };
    // This portfolio uses one shared store across both projects.
    if (args.includes("--records-root")) delete env.XDG_STATE_HOME;
    return run(process.execPath, [path.join(vault, "scripts/wiki.mjs"), command, "--root", vault, ...args],
      { env: testChildEnvironment(env) });
  };
  const portfolio = (command, args, now = at) => JSON.parse(invoke(command,
    "--records-root", records, ...(now === null ? [] : ["--now", now]), "--json", ...args));
  const plan = (limit = 3, now = at) => portfolio("wave-plan", ["--all-projects", "--portfolio", "--max-drivers", String(limit)], now);
  const budget = (args, now = at) => portfolio("budget-status", args, now);
  const outcome = (project, change, event, result, stage = "verification", ...flags) =>
    portfolio("circuit-record", ["--project", project, "--change", change, "--event", event,
      "--outcome", result, "--stage", stage, "--reason", event + " evidence", ...flags]);
  return { invoke, put, records, vault, primary, repositories, portfolio, plan, budget, outcome };
}

export function offlineOpenSpec(home, { version = "2.5.0", binary = "openspec", preview = {}, config = {},
  worksets = [], report, calls = [] } = {}) {
  const windows = binary !== "openspec";
  const paths = windows ? path.win32 : path.posix;
  const bin = windows ? "C:/fixture" : "/fixture";
  const executable = paths.join(bin, binary);
  const entry = paths.join(bin, "node_modules/@fission-ai/openspec/bin/openspec.js");
  return {
    platform: windows ? "win32" : "linux", home, env: { PATH: bin },
    filesystem: { statSync: file => ({ isFile: () => [executable, entry].includes(file) }),
      realpathSync: file => file, accessSync() {} },
    command(file, argv, options) {
      calls.push({ file, argv, options });
      const args = windows ? argv.slice(1) : argv;
      const json = data => ({ status: 0, stdout: JSON.stringify(data) });
      switch (args.join(" ")) {
        case "version --json": return report ?? json({ schemaVersion: 1, version,
          install: windows ? { scope: "global", packageManager: "npm" } : { scope: "standalone", packageManager: null } });
        case "--version": return { status: 0, stdout: version };
        case "config list --json": return json(config);
        case "workset list --json": return json({ worksets, status: [] });
        case "update --dry-run --json": return json({ notes: [], changes: [], failures: [], asks: false, ...preview });
        default: return { status: 1 };
      }
    },
  };
}

export async function testCoreRotation(t, loadWiki) {
  await t.test("Core rotation launches a direct agent, validates space and scopes stale cleanup", async t => {
    const { executeRotation } = await loadWiki("session-rotation");
    const root = await scratch(t);
    privateFixtureDirectory(root);
    const base = { adapter: "herdr-core", env: { HC_TERMINAL_ID: "t1" }, wikiRoot: root, recordsRoot: root,
      skipCleanCheck: true, deadline: new Date(Date.now() + 600_000).toISOString(),
      wavesRemaining: 2, maxWallHours: 1, autoPromote: false, agent: "codex", zeroTouch: false,
      verifyTimeoutMs: 100, verifyIntervalMs: 50 };
    const pointer = "Read the authorized handover.";
    const terminal = (address, { state = "live", argv = ["codex"], foregroundName = "codex",
      status = { app: "codex", state: "working" }, ...extra } = {}) => ({
      address, name: "supervisor-" + address, cwd: root, created_ms: 10, pid: 24, state, argv,
      foreground: state === "live" ? { pid: 25, name: foregroundName, argv: [foregroundName, ...argv.slice(1)], cwd: root } : null,
      status: state === "live" ? status : null, labels: { "herdr.space": "alpha" }, ...extra,
    });
    const success = data => ({ status: 0, stdout: JSON.stringify(data) });
    const missing = { status: 3, stderr: '{"error":{"kind":"not_found"}}' };
    const cases = [
      { name: "inherits", expected: ["herdr.space=alpha", "ovis.workspace=team"], cleaned: ["t3", "t9"] },
      { name: "override", space: "beta", expected: ["herdr.space=beta"], cleaned: ["t4"] },
      { name: "matching-override", space: "alpha", expected: ["herdr.space=alpha", "ovis.workspace=team"], cleaned: ["t3", "t9"] },
      { name: "outside", callerLabels: {}, expected: [], cleaned: ["t5"], screen: true },
      { name: "no-caller", env: {}, expected: [], cleaned: ["t5"] },
      { name: "failed-lookup", missingCaller: true, noLaunch: true },
      { name: "override-failed-lookup", space: "alpha", missingCaller: true, expected: ["herdr.space=alpha"], cleaned: [] },
      { name: "antigravity", launchAgent: "agy", app: "antigravity", cleaned: ["t3", "t9"] },
      { name: "interpreter", foregroundName: "node", argv0: "C:\\Tools\\codex.EXE", screen: true, cleaned: ["t3", "t9"] },
      { name: "foreground-shell", foregroundName: "/bin/bash", fails: true },
      { name: "argv-shell", argv0: "C:\\Tools\\pwsh.EXE", fails: true },
      { name: "unrecognized-agent", app: "unrecognized", fails: true },
      { name: "mismatched-agent", app: "claude-code", fails: true },
      { name: "failed-message-observed", sent: false, fails: true },
      { name: "failed-message-receipt", receiptSent: false, fails: true },
      { name: "wrong-space", wrongSpace: true, fails: true },
      { name: "idle", idle: true, fails: true },
      { name: "uncertain-launch", launchFailed: true, fails: true },
    ];
    for (const example of cases) await t.test(example.name, () => {
      let now = 0;
      const state = new Map([
        ["t1", terminal("t1", { labels: example.callerLabels ?? {
          "herdr.space": "alpha", "ovis.workspace": "team", "herdr.tab": "tab", "herdr.seen": "1",
        } })],
        ["t3", terminal("t3", { state: "finished" })],
        ["t4", terminal("t4", { state: "finished", labels: { "herdr.space": "beta" } })],
        ["t5", terminal("t5", { state: "finished", labels: {} })],
        ["t6", terminal("t6", { state: "finished", labels: { "herdr.space": "alpha", role: "driver" } })],
        ["t7", terminal("t7", { state: "finished", argv: ["/bin/bash"], labels: {
          "herdr.space": "alpha", role: "supervisor", "rotation.attempt": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        } })],
        ["t8", terminal("t8", { status: { app: "codex", state: "idle" } })],
        ["t9", terminal("t9", { argv: ["C:\\Tools\\codex.exe"], status: { app: "codex", state: "retired" } })],
        ["ta", terminal("ta", { state: "finished", cwd: path.join(root, "other") })],
      ]);
      const mutations = [];
      let launch;
      const runner = (command, args) => {
        if (command === process.execPath) return args.includes("--pointer") ? { status: 0, stdout: pointer } :
          success({ handover: { recommendation: { mode: "sequential", briefs: [{}] } }, rotation_prompt: "Core rotation fixture" });
        assert.equal(command, "hc");
        const [verb, target] = args;
        if (verb === "server") return success({ version: "0.1.23", core: { id: "a".repeat(32) } });
        if (verb === "get") {
          if (target === "t1" && example.missingCaller) return missing;
          const entry = state.get(target) ?? [...state.values()].find(item => item.name === target);
          return entry ? success(entry) : missing;
        }
        if (verb === "run") {
          launch = args;
          const split = args.indexOf("--");
          const labels = Object.fromEntries(args.slice(0, split).flatMap((arg, i) =>
            arg === "--label" ? [args[i + 1].split("=")] : []));
          assert.ok(args.slice(0, split).includes("--json"));
          const launchArgs = example.launchAgent === "agy" ? ["agy", "-i", pointer] :
            ["codex", "--no-daemon", "-c", "tui.notifications=false", "--approve-for-me", "-C", root, "--", pointer];
          assert.deepEqual(args.slice(split + 1), launchArgs);
          assert.ok(args.includes("--outlive-parent"));
          for (const key of ["herdr.tab", "herdr.seen"]) assert.equal(Object.hasOwn(labels, key), false);
          if (example.expected) {
            assert.deepEqual(Object.entries(labels).filter(([key]) => key.startsWith("herdr.") || key.startsWith("ovis."))
              .map(([key, value]) => key + "=" + value), example.expected);
          }
          if (example.wrongSpace) labels["herdr.space"] = "stray";
          state.set("t2", terminal("t2", { name: args[args.indexOf("--name") + 1], labels,
            argv: [example.argv0 ?? launchArgs[0], ...launchArgs.slice(1)],
            foregroundName: example.foregroundName ?? launchArgs[0],
            ...(example.sent === false && { first_message: { sent: false } }),
            status: example.screen ? null : { app: example.app ?? "codex", state: example.idle ? "idle" : "working" } }));
          return example.launchFailed ? { status: 1, stdout: '{"address":"t2"}' } :
            success({ address: "t2", first_message: { sent: example.receiptSent ?? true } });
        }
        if (verb === "read") return success({ text: example.idle ? "Running…" : "• Working (2s)" });
        if (verb === "ls") return success({ terminals: [...state.values()].map(({ address, status }) => ({
          address, agent: status?.app ?? null,
        })) });
        if (verb === "kill") {
          mutations.push([verb, target]);
          Object.assign(state.get(target), { state: "killed", foreground: null, status: null });
          return success({});
        }
        if (verb === "rm") {
          mutations.push([verb, target]);
          state.delete(target);
          return success({});
        }
        assert.fail(args.join(" "));
      };
      const options = { ...base, wave: example.name, ...(example.env && { env: example.env }),
        agent: example.launchAgent ?? base.agent, space: example.space, now: () => now, sleep: ms => { now += ms; } };
      const result = executeRotation(options, runner);
      if (example.noLaunch) {
        assert.equal(launch, undefined);
        assert.match(result.reason, /caller/);
      } else {
        assert.ok(launch);
        assert.equal(result.newHandle, "t2");
      }
      assert.equal(result.safeToRetirePredecessor, !(example.fails || example.noLaunch));
      assert.deepEqual(result.closedStaleHandles ?? [], example.cleaned ?? []);
      assert.deepEqual(mutations.filter(([verb]) => verb === "rm").map(([, address]) => address), example.cleaned ?? []);
      if (example.cleaned?.includes("t9")) assert.ok(mutations.some(([verb, address]) => verb === "kill" && address === "t9"));
      for (const address of ["t1", "t6", "t7", "t8", "ta"]) assert.ok(state.has(address));
      if (example.fails) {
        const retry = executeRotation(options, (command, args, settings) => {
          assert.notEqual(args[0], "run");
          return runner(command, args, settings);
        });
        assert.equal(retry.newHandle, "t2");
        assert.match(retry.reason, /reconcile/i);
      }
    });
    assert.throws(() => executeRotation({ ...base, adapter: undefined, env: { HC_TERMINAL_ID: "t1", HERDR_ENV: "1" } },
      () => assert.fail("Ambiguous runtime reached a terminal command")), /identify one Herdr runtime/);
    const preview = executeRotation({ ...base, adapter: undefined, env: { HC_TERMINAL_ID: "t1" }, wave: "implicit", dryRun: true },
      (command, args) => command === "hc" && args[0] === "server" ? success({ version: "0.1.23", core: { id: "a".repeat(32) } }) :
        command === "hc" ? success(terminal("t1")) : args.includes("--pointer") ? { status: 0, stdout: pointer } :
          success({ handover: { recommendation: { mode: "sequential", briefs: [{}] } }, rotation_prompt: "Dry run" }));
    assert.equal(preview.adapter, "herdr-core");
    assert.ok(preview.launchArgv.includes("--outlive-parent"));
  });

  await t.test("rotation budgets every wave-plan call and preserves Orca and standalone routes", async t => {
    const { executeRotation } = await loadWiki("session-rotation");
    const root = await scratch(t);
    privateFixtureDirectory(root);
    for (const name of ["alpha", "beta", "wiki"]) await mkdir(path.join(root, "projects", name), { recursive: true });
    const base = { adapter: "orca", env: {}, wikiRoot: root, recordsRoot: root, skipCleanCheck: true,
      deadline: new Date(Date.now() + 600_000).toISOString(), wavesRemaining: 2, maxWallHours: 1, autoPromote: false };
    const pointers = [];
    const fixtureNode = path.join(root, "bin", "node");
    for (const route of ["full", "pointer", "diagnosis"]) {
      const timeout = { status: 1, stderr: "", error: Object.assign(new Error(`spawnSync ${fixtureNode} ETIMEDOUT`), { code: "ETIMEDOUT" }) };
      const result = executeRotation({ ...base, wave: route, dryRun: true }, (command, args, options) => {
        assert.equal(command, process.execPath);
        assert.ok(options.timeoutMs > 3 * 60_000);
        const step = args.includes("--pointer") ? "pointer" : args.includes("--readiness-lint") ? "diagnosis" : "full";
        pointers.push(step);
        if (route === step) return timeout;
        return { status: 0, stdout: JSON.stringify({ rotation_prompt: "Fixture", handover: { recommendation: {
          mode: route === "diagnosis" ? "empty" : "sequential", briefs: route === "diagnosis" ? [] : [{}],
        } } }) };
      });
      assert.match(result.reason, /wave-plan.*timed out after 195000 ms/);
      assert.ok(!result.reason.includes(fixtureNode));
      assert.equal(result.safeToRetirePredecessor, false);
    }
    assert.deepEqual(pointers, ["full", "full", "pointer", "full", "diagnosis"]);
    for (const adapter of ["orca", "herdr"]) {
      const calls = [];
      const result = executeRotation({ ...base, adapter, project: "alpha", wave: adapter, closeOldPanes: false },
        (command, args, options) => {
          if (command === process.execPath) {
            assert.equal(options.timeoutMs, 75_000);
            return { status: 0, stdout: args.includes("--pointer") ? "Read the handover." :
              JSON.stringify({ rotation_prompt: "Fixture", handover: { recommendation: { mode: "sequential", briefs: [{}] } } }) };
          }
          assert.equal(command, adapter);
          calls.push(args.slice(0, 2).join(" "));
          const stdout = adapter === "orca" ? JSON.stringify({ result: { handle: "new", screen: "Working" } }) :
            args[1] === "split" ? "new" : "Working";
          return { status: 0, stdout };
        });
      assert.equal(result.safeToRetirePredecessor, true);
      assert.ok(calls.includes(adapter === "orca" ? "terminal create" : "pane split"));
      assert.ok(calls.includes(adapter === "orca" ? "terminal read" : "pane send-text"));
    }
  });
}

export function testWaveReadiness({ loadWiki, waveFixture, recommendedIds, blockersFor }) {
  test("wave readiness ignores a shared category contract and retains package conflicts", async (t) => {
    await t.test("historical shipments release dependencies without triggering repeated plans", async child => {
      const { vault, put, plan } = await waveFixture(child);
      const old = await put("old", { status: "shipped", shipped_date: "2026-01-02", shipped_commit: "abcdef0",
        receipt_sha256: "none", summary: "Done", lane: "shipped" }, { lane: "shipped/2026-01" });
      const later = await put("later", { depends_on: old }, { lane: "later" });
      const active = await put("active", {}, { lane: "now" });
      const blocked = await put("blocked", { depends_on: active });
      gitIn(vault, "add", ".");
      commitFixture(vault);
      const first = plan("--project", "alpha");
      assert.deepEqual(first.nextPromotionCandidates, [later]);
      assert.equal(first.revisitTrigger, undefined);
      assert.equal(first.source, "default");
      assert.ok(blockersFor(first, blocked).length);
      assert.deepEqual(plan("--project", "alpha"), first);
      const prompt = () => plan("--project", "alpha", "--emit-prompt").prompt;
      await put("conflict", { scope_paths: "src/active.mjs" });
      gitIn(vault, "add", ".");
      commitFixture(vault);
      assert.match(prompt(), /blocked: overlap-check failed \(path_overlap\)/);
      const profile = "projects/alpha/PROJECT.md";
      await write(vault, profile, (await read(vault, profile)).replace("---\n", "---\nnext_promotion_policy: after-wave\n"));
      gitIn(vault, "add", ".");
      commitFixture(vault);
      const deferred = plan("--project", "alpha");
      assert.equal(deferred.revisitStatus, "deferred");
      assert.equal(deferred.nextPromotionCandidates, undefined);
      const entry = plan().nextPromotions.find(row => row.project === "alpha");
      assert.equal(entry.nextPromotionPolicy, "after-wave");
      assert.equal(entry.source, "PROJECT.md");
      assert.match(prompt(), /blocked: overlap-check failed \(path_overlap\)/);
      assert.equal(gitIn(vault, "status", "--porcelain"), "");
    });
    for (const checkout of ["shared", "dedicated"]) {
      await t.test(checkout + " pointer permits only verified store metadata", async child => {
        const { root, repo, vault } = await waveFixture(child);
        const { planWave, checkDriverStore } = await loadWiki("wiki-wave");
        const store = path.join(root, "store");
        await mkdir(path.join(store, ".openspec-store"), { recursive: true });
        await write(store, ".openspec-store/store.yaml", "id: remote\n");
        const listStores = () => ({ status: 0, stdout: JSON.stringify({ stores: [{ id: "remote", root: store }] }) });
        const plan = () => planWave(vault, { project: "alpha", readinessLint: true, listStores }).storeGuards[0];
        const dedicated = checkout === "dedicated";
        const config = dedicated ? "openspec/config.yml" : "openspec/config.yaml";
        const ignore = "openspec/.local/.gitignore";
        const bind = async project => {
          await mkdir(path.join(project, "openspec/.local"), { recursive: true });
          await write(project, ignore, "*\n");
          await write(project, "openspec/.local/store-checkout.yaml", JSON.stringify({ version: 1, project, path: store, store: "remote" }));
        };
        await mkdir(path.join(repo, "openspec"));
        await write(repo, config, dedicated ? "store: { id: remote, checkout: dedicated }\n" : "store: remote\n");
        if (dedicated) {
          await bind(repo);
          await write(repo, "openspec/.gitignore", ".local/\n");
        }
        gitIn(repo, "add", "openspec");
        commitFixture(repo);
        assert.equal(plan().mode, "external-store");
        assert.equal(plan().blocked, false);
        await mkdir(path.join(vault, "projects/alpha/openspec/specs"), { recursive: true });
        assert.equal(plan().mode, "external-store");
        assert.equal(plan().untracked, false);
        const driver = path.join(root, "driver");
        gitIn(repo, "worktree", "add", "-qb", "driver", driver);
        if (dedicated) await bind(driver);
        const head = gitIn(driver, "rev-parse", "HEAD").trim();
        const check = sha => checkDriverStore(vault, "alpha", driver, "external-store", sha, listStores);
        assert.equal(check(head).blocked, false);
        if (dedicated) {
          await write(repo, ignore, "*\r\n");
          assert.equal(plan().blocked, true);
          await write(repo, ignore, "*\n");
          for (const altered of ["*", "!\n", "*\nextra\n"]) {
            await write(driver, ignore, altered);
            assert.throws(() => check(head), /Unexpected product/);
          }
          await write(driver, ignore, "*\n");
          const extra = "openspec/.local/unexpected";
          await write(driver, extra, "stub");
          assert.throws(() => check(head), /Unexpected product/);
          await rm(path.join(driver, extra));
          const file = path.join(driver, ignore);
          await rm(file);
          await mkdir(file);
          assert.throws(() => check(head), /Unexpected product/);
          await fs.promises.rmdir(file);
          await fs.promises.link(path.join(repo, ignore), file);
          assert.throws(() => check(head), /Unexpected product/);
          await rm(file);
          if (process.platform !== "win32") {
            await symlink(path.join(repo, ignore), file);
            assert.throws(() => check(head), /Unexpected product/);
            await rm(file);
          }
          await write(driver, ignore, "*\n");
          assert.equal(check(head).blocked, false);
        }
        assert.throws(() => check("HEAD"), /full Driver HEAD/);
        await write(driver, "openspec/stub.md", "unexpected");
        assert.throws(() => check(head), /Unexpected product/);
        gitIn(driver, "add", "openspec/stub.md");
        commitFixture(driver);
        const bad = gitIn(driver, "rev-parse", "HEAD").trim();
        gitIn(driver, "rm", "-r", "--cached", "--", "openspec/stub.md");
        await rm(path.join(driver, "openspec/stub.md"));
        assert.throws(() => check(bad), /conflicts/);
        await write(repo, config, "store: [");
        assert.equal(plan().mode, "unknown");
        assert.equal(plan().blocked, true);
      });
    }
    await t.test("shadow store readiness and exact Driver inspection preserve stubs", async child => {
      const { root, repo, vault, put } = await waveFixture(child);
      const { planWave, inspectStoreGuard, checkDriverStore, waveHandover, renderWavePlan } = await loadWiki("wiki-wave");
      const project = "alpha";
      const store = path.join(root, "store");
      await mkdir(path.join(store, ".openspec-store"), { recursive: true });
      await write(store, ".openspec-store/store.yaml", "id: remote\n");
      const listStores = () => ({ status: 0, stdout: JSON.stringify({ stores: [{ id: "remote", root: store }] }) });
      const plan = () => planWave(vault, { project, readinessLint: true, listStores });
      const specs = "projects/alpha/openspec/specs";
      await mkdir(path.join(vault, specs), { recursive: true });
      await write(vault, specs + "/original.md", "rich spec");
      const driver = path.join(root, "driver");
      gitIn(repo, "worktree", "add", "-qb", "driver", driver);
      const check = () => inspectStoreGuard(vault, project, driver, listStores);
      const head = gitIn(driver, "rev-parse", "HEAD").trim();
      const integrate = mode => checkDriverStore(vault, project, driver, mode, head, listStores);
      assert.equal(integrate("shadow-store").mode, "shadow-store");
      assert.throws(() => checkDriverStore(vault, project, driver, "shadow-store", "0".repeat(40)), /HEAD changed/);
      await mkdir(path.join(driver, "openspec"));
      assert.equal(check().untracked, true);
      await write(driver, "openspec/stub.md", "stub");
      assert.match(integrate("shadow-store").message, /verify the diff/);
      assert.throws(() => inspectStoreGuard(vault, project, vault), /another repository/);
      const id = await put("guarded", { scope_specs: "auth/session", scope_paths: "none" });
      const missing = "missing scope openspec/specs/auth/session";
      const { doctor } = await loadWiki("wiki-check");
      const checkScope = expected => {
        assert.equal(plan().readiness.some(row => row.message.includes(missing)), expected);
        const checks = doctor(vault, { readinessLint: true, listStores }).checks;
        assert.equal(checks.some(row => row.message.includes(missing)), expected);
      };
      checkScope(true);
      await mkdir(path.join(vault, specs, "auth/session"), { recursive: true });
      await write(vault, specs + "/auth/session/spec.md", "# Session");
      checkScope(false);
      await put("guarded", { scope_paths: "openspec/specs/auth/session/spec.md" });
      checkScope(false);
      await put("guarded", { scope_paths: "none" }, { body: "## Scope\nSee openspec/specs/auth/session/spec.md\n" });
      checkScope(false);
      const broken = { body: "# Brief\n[broken](absent.md)\n" };
      await write(repo, ".git/info/exclude", "openspec/\n");
      await mkdir(path.join(repo, "openspec"));
      const change = "openspec/changes/" + id;
      await mkdir(path.join(repo, change, "specs/auth/session"), { recursive: true });
      await write(repo, change + "/proposal.md", "# Proposal");
      await write(repo, change + "/specs/auth/session/spec.md", "# Session delta");
      await put("guarded", { scope_paths: "none" });
      checkScope(false);
      await fs.promises.rename(path.join(repo, "openspec/changes"), path.join(root, "saved-changes"));
      await put("guarded", { scope_specs: "auth/session", scope_paths: "unknown/file.md" }, broken);
      const diagnostics = () => {
        const result = plan();
        assert.deepEqual(recommendedIds(result), []);
        const checks = doctor(vault, { readinessLint: true, listStores }).checks;
        for (const message of ["Broken Markdown link", "missing scope unknown/file.md", "Cannot verify OpenSpec store"]) {
          assert.ok(result.readiness.some(row => row.message.includes(message)), message);
          assert.ok(checks.some(row => row.message.includes(message)), message);
        }
        assert.ok(result.readiness.some(row => row.message.includes("Unexpected product openspec/")));
        assert.equal(result.storeGuards[0].untracked, true);
      };
      await fs.promises.rename(path.join(vault, specs, "auth/session"), path.join(vault, "session"));
      await symlink(path.join(vault, "session"), path.join(vault, specs, "auth/session"), "junction");
      diagnostics();
      await fs.promises.unlink(path.join(vault, specs, "auth/session"));
      await fs.promises.rename(path.join(vault, "session"), path.join(vault, specs, "auth/session"));
      assert.match(renderWavePlan(plan(), { prompt: true, root: vault }), /Never create product openspec/);
      assert.equal(plan().storeGuards[0].untracked, true);
      const profile = "projects/alpha/PROJECT.md";
      const original = await read(vault, profile);
      await write(vault, profile, original.replace("---\n", "---\nopenspec_mode: external-store\nopenspec_store: remote\n"));
      await fs.promises.rename(path.join(vault, specs), path.join(vault, "saved"));
      assert.equal(check().blocked, true);
      assert.throws(() => integrate("external-store"), /Unexpected product/);
      diagnostics();
      assert.equal(waveHandover(plan()).blockers[0].type, "openspec_store");
      assert.equal(blockersFor(plan(), id)[0].type, "openspec_store");
      await write(repo, "openspec/local.md", "tracked");
      gitIn(repo, "add", "-f", "openspec/local.md");
      commitFixture(repo);
      assert.match(plan().readiness[0].message, /conflicts/);
      await write(vault, profile, original);
      await fs.promises.rename(path.join(vault, "saved"), path.join(vault, specs));
      assert.equal(plan().storeGuards[0].mode, "none");
      checkScope(true);
      assert.equal(await read(driver, "openspec/stub.md"), "stub");
      assert.equal(await read(vault, specs + "/original.md"), "rich spec");
      await fs.promises.rename(path.join(vault, specs), path.join(vault, "saved"));
      await symlink(path.join(vault, "saved"), path.join(vault, specs), "junction");
      assert.equal(plan().storeGuards[0].mode, "unknown");
      assert.deepEqual(recommendedIds(plan()), []);
    });
    await t.test("wave refuses cleared provenance on declared manual intake", async child => {
      const { vault, put, plan } = await waveFixture(child);
      const change = await put("manual-gap", { intake_origin: "external-manual" });
      const result = plan("--project", "alpha");
      assert.ok(!recommendedIds(result).includes(change));
      assert.match(JSON.stringify(blockersFor(result, change)), /external-evidence-unverified|intake-review-required/);
      assert.ok(await exists(path.join(vault, "projects/alpha/briefs/next", change + ".md")));
    });
    await t.test("waiting submissions neither dispatch nor release dependent work", async child => {
      const { put, plan, vault } = await waveFixture(child);
      const profile = "projects/alpha/PROJECT.md";
      await write(vault, profile, (await read(vault, profile)).replace(/^---\n/,
        "---\nmerge_authority: external\nupstream_repository: parent/alpha\n"));
      const id = await put("waiting", { status: "contributed", upstream_pr: "https://github.com/parent/alpha/pull/1",
        contributed_commit: "a".repeat(40), contributed_date: date }, { lane: "contributed" });
      const dependent = await put("dependent", { depends_on: id });
      const available = await put("available");
      const result = plan("--project", "alpha", "--max-drivers", "1");
      assert.deepEqual(recommendedIds(result), [available]);
      assert.match(JSON.stringify(blockersFor(result, dependent)), /contributed|unshipped/);
    });
    const { vault, repo, put, plan, invoke } = await waveFixture(t);
    const category = "skills/delivery-operations";
    const categoryFile = `${category}/AGENTS.md`;
    const firstSkill = `${category}/wiki-delivery-sync`;
    const secondSkill = `${category}/release-train-supervisor`;
    for (const directory of [firstSkill, secondSkill]) await mkdir(path.join(repo, directory), { recursive: true });
    await write(repo, categoryFile, "# Category contract\n");
    gitIn(repo, "add", "--", categoryFile);
    gitIn(repo, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "record fixture contract");
    const projectPath = "projects/alpha/PROJECT.md";
    const original = await read(vault, projectPath);
    const profile = original.replace("---\n", `---\nparallel_companions: ${categoryFile}\n`);
    await write(vault, projectPath, profile + `\n## Parallelism & Conflict Playbook\n\nReconcile ${categoryFile} on rebase.\n`);
    const putWithCompanion = async (slug, file) => {
      const id = await put(slug);
      const brief = `projects/alpha/briefs/next/${id}.md`;
      await write(vault, brief, (await read(vault, brief)).replace(/^scope_paths: .+$/m, `scope_paths: ${file}, ${categoryFile}`));
      return id;
    };
    const first = await putWithCompanion("wiki", `${firstSkill}/wiki.mjs`);
    const second = await putWithCompanion("supervisor", `${secondSkill}/supervisor.mjs`);
    const { doctor, wavePlan } = await loadWiki("wiki");
    const options = { project: "alpha", readinessLint: true, ...offlineOpenSpec(repo) };
    const ready = () => wavePlan(vault, options);
    const initial = ready();
    assert.deepEqual(new Set(recommendedIds(initial)), new Set([first, second]), JSON.stringify(initial.excluded));
    assert.ok(initial.readiness.every(({ message }) => !message.includes("unsequenced scope overlap")));
    const third = await putWithCompanion("another-wiki", `${firstSkill}/scaffold.mjs`);
    const overlaps = ready().readiness.filter(({ message }) => message.includes("unsequenced scope overlap"));
    assert.equal(overlaps.length, 1);
    assert.ok([first, third, firstSkill].every((part) => overlaps[0].message.includes(part)));
    assert.doesNotMatch(overlaps[0].message, /AGENTS\.md/);
    await write(repo, "AGENTS.md", "<!-- openspec-minimum: invalid -->\n");
    gitIn(repo, "add", "AGENTS.md");
    gitIn(repo, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "invalid pin");
    const held = ready();
    assert.deepEqual(recommendedIds(held), []);
    assert.ok(held.readiness.some(({ message }) => message.includes("openspec-minimum")));
    const check = doctor(vault, options).checks.find(item => item.name === "local:alpha:openspec");
    assert.equal(check.status, "fail");
    assert.match(check.message, /openspec-minimum/);
    for (const flag of ["--emit-prompt", "--emit-handover"]) {
      const blocked = plan("--project", "alpha", flag);
      assert.deepEqual(recommendedIds(blocked), []);
      assert.match(JSON.stringify(blocked), /openspec-minimum/);
    }
    assert.throws(() => invoke("brief-claim", "acquire", "--project", "alpha", "--change-id", first),
      error => /openspec-minimum/.test(error.stderr));
  });
}

export function testWaveTrain({ loadWiki, waveFixture, recommendedIds, blockersFor }) {
  test("runtime upgrade recognizes both previous wave inventories and rejects unowned modules", async (t) => {
    const root = await scratch(t);
    gitIn(root, "init", "-q");
    const { initVault, upgradeVault, inspectVaultBaseline } = await loadWiki("scaffold");
    initVault(root);
    const wave = "scripts/wiki-wave.mjs";
    const recap = "scripts/wiki-wave-recap.mjs";
    const claims = "scripts/wiki-claims.mjs";
    const manifestFile = "scripts/runtime-manifest.json";
    const recorded = inspectVaultBaseline(root).recorded;
    const recordedPath = "_meta/baseline/1.json";
    assert.equal(recorded?.skill_version, "1.52.0");
    const recordedBytes = await read(root,recordedPath);
    await write(root,recordedPath,recordedBytes.replace(`"skill_version": "${recorded.skill_version}"`, '"skill_version": "1.7.2"'));
    assert.equal(inspectVaultBaseline(root).recorded.skill_version,"1.7.2");
    const manifest = JSON.parse(await read(root, manifestFile));
    for (const file of [claims, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
      "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs", "scripts/wiki-env-probe.mjs",
      "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/wiki-contribution-intake.mjs", "scripts/session-rotation.mjs",
      "scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
      "scripts/wiki-brief-grooming.mjs", "scripts/wiki-review-gates.mjs", "scripts/wiki-markdown.mjs",
      "scripts/session-rotation-adapters.mjs", "scripts/wiki-vault-lock.mjs", "scripts/wiki-bus.mjs", "scripts/wiki-fleet-status.mjs", "scripts/local-config.mjs", "scripts/wiki-context.mjs", "scripts/wiki-pitfalls.mjs", "scripts/wiki-train-control.mjs"]) {
      delete manifest[file];
      await rm(path.join(root, file));
    }
    const recapBytes = await read(root, recap);
    delete manifest[recap];
    await write(root, manifestFile, JSON.stringify(manifest));
    await rm(path.join(root, recap));
    assert.ok(upgradeVault(root, { dryRun: true }).changes.some(({ path, action }) => path === recap && action === "create"));
    await write(root, recap, recapBytes, "wx");
    assert.throws(() => upgradeVault(root, { dryRun: true }), /Unowned runtime path.*wiki-wave-recap/);
    await rm(path.join(root, recap));
    delete manifest[wave];
    await write(root, manifestFile, JSON.stringify(manifest));
    await rm(path.join(root, wave));
    const { changes } = upgradeVault(root, { dryRun: true });
    assert.ok(changes.some(({ path, action }) => path === wave && action === "create"));
    assert.ok(changes.some(({ path, action }) => path === recap && action === "create"));
    const originalManifest = await read(root, manifestFile);
    assert.throws(() => upgradeVault(root, { confirm: true }), /Atomic conditional replacement unavailable/);
    assert.equal(await read(root, manifestFile), originalManifest);
    assert.equal(await exists(path.join(root, wave)), false);
    assert.equal(await exists(path.join(root, recap)), false);
    await write(root, wave, "// Local addition\n", "wx");
    assert.throws(() => upgradeVault(root, { dryRun: true }), /Unowned runtime path: scripts\/wiki-wave\.mjs/);
    assert.equal(await read(root, wave), "// Local addition\n");
  });

  test("wave-plan favors eligible improvements, suggests narrower paths and emits advisory JSON", async (t) => {
    await t.test("rotation and recap carry bounds, audit shipped fixes and validate seven answers", async (t) => {
      const { vault, root, invoke, put } = await waveFixture(t);
      const handover = path.join(root, "handover.md");
      const prompt = path.join(root, "rotation.md");
      const args = ["wave-plan", "--project", "alpha", "--emit-rotation", "--handover-file", handover,
        "--rotation-file", prompt, "--pause-file", path.join(root, "pause"), "--hold", "one", "--hold", "two", "--pointer"];
      assert.throws(() => invoke(...args), /empty next lane/);
      assert.equal(await exists(prompt), false);
      const next = await put("next-item");
      let pointer;
      for (const mask of [0o002, 0o022, 0o077]) {
        const previous = process.umask(mask);
        try { pointer = invoke(...args); } finally { process.umask(previous); }
        if (process.platform !== "win32") {
          for (const file of [handover, prompt]) assert.equal(fs.statSync(file).mode & 0o777, 0o600);
        }
      }
      if (process.platform !== "win32") {
        const original = fs.statSync(handover).ino;
        fs.chmodSync(prompt, 0o644);
        assert.throws(() => invoke(...args), /permissions/);
        assert.equal(fs.statSync(handover).ino, original);
        fs.chmodSync(prompt, 0o600);
        const waves = path.join(root, "waves");
        fs.mkdirSync(waves, { mode: 0o700 });
        fs.chmodSync(waves, 0o755);
        const nested = args.map(value => value === prompt ? path.join(waves, "wave-1/prompt.md") : value);
        assert.throws(() => invoke(...nested), /owner-private directory/);
        fs.rmdirSync(waves);
      }
      assert.ok(pointer.length <= 500 && !pointer.includes("\n"));
      assert.match(pointer, /one \| two/);
      const { renderRotationPrompt } = await loadWiki("wiki-wave");
      const advisory = JSON.parse(await read(root, "handover.md"));
      const bounds = { pointer: true, holds: ["one", "two"], rotationFile: "r".repeat(350) };
      const compact = renderRotationPrompt(advisory, bounds);
      assert.ok(compact.length <= 500 && compact.includes("one | two") && compact.includes(bounds.rotationFile));
      const overlong = "a".repeat(260);
      assert.throws(() => renderRotationPrompt(advisory, {
        ...bounds, rotationFile: overlong, handoverFile: overlong,
      }), /500/);
      assert.match(await read(root, "rotation.md"), /one \| two/);
      assert.equal(JSON.parse(await read(root, "handover.md")).recommendation.briefs[0].changeId, next);
      gitIn(vault, "add", "--", "projects/alpha/briefs/next/" + next + ".md");
      gitIn(vault, "-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "record recommendation");
      const rotationEnv = Object.fromEntries(Object.entries(process.env)
        .filter(([name]) => !/^(?:HC_|HERDR_)/i.test(name)));
      const rotate = (...flags) => run(process.execPath, [path.join(vault, "scripts/session-rotation.mjs"),
        "rotate", "--wave", "test", "--records-root", root, "--deadline", new Date(Date.now() + 600000).toISOString(),
        "--project", "alpha", "--waves-remaining", "2", "--dry-run", "--json", ...flags], { env: rotationEnv });
      assert.throws(() => rotate(), /--adapter/);
      assert.throws(() => rotate("--adapter", "orca"), /--max-wall-hours/);
      assert.throws(() => rotate("--adapter", "orca", "--max-wall-hours", "1"), /--auto-promote/);
      const rotated = JSON.parse(rotate("--adapter", "orca", "--max-wall-hours", "1", "--auto-promote", "false",
        "--hold", "one", "--hold=--effort high"));
      assert.match(rotated.pointer, /one \| --effort high/);
      assert.equal(await exists(rotated.rotationFile), false);
      const shipped = await put("fix", {}, { lane: "shipped/2026-01" });
      const file = "projects/alpha/briefs/shipped/2026-01/" + shipped + ".md";
      await write(vault, file, (await read(vault, file)).replace("lane: shipped/2026-01", "lane: shipped"));
      const pitfalls = "runbooks/pitfalls.md";
      const retired = [1, 2, 3].map(number => `${number}. Done [fix: [[${shipped}]]]\n`);
      const heading = "## Active Rules\n";
      const kept = "4. Pending\n5. Keep [external]\n";
      await write(vault, pitfalls, heading + retired.join("") + kept);
      const record = { schema_version: 1, project: "alpha", wave_id: "wave-retro", date, state: "completed",
        friction_log: { source: "log.json", sha256: "a".repeat(64) } };
      const recap = (...flags) => JSON.parse(invoke("wave-recap", "--project", "alpha", "--evidence-root", root,
        "--wave-record", "wave.json", ...flags));
      await write(root, "wave.json", JSON.stringify(record));
      const audit = { active_count: 5, target_max: 15, untracked_count: 1, shipped_fix_links: [shipped], needs_pruning: true };
      assert.deepEqual(recap().pitfalls_audit, audit);
      const { auditPitfalls, RETROSPECTIVE_KEYS, validateRetrospective } = await loadWiki("wiki-wave-recap");
      const answers = Object.fromEntries(RETROSPECTIVE_KEYS.map((key) => [key, "answer"]));
      assert.equal(RETROSPECTIVE_KEYS.length, 7);
      assert.throws(() => validateRetrospective({ ...answers, speed_critical_path: " " }));
      await write(root, "wave.json", JSON.stringify({ ...record, retrospective: {} }));
      assert.throws(() => recap("--prune-pitfalls"), /seven retrospective/);
      await write(root, "wave.json", JSON.stringify(record));
      await write(root, "answers.json", JSON.stringify(answers));
      const flags = ["--retrospective", "answers.json", "--prune-pitfalls"];
      const plain = recap(...flags);
      const plainText = await read(vault, pitfalls);
      assert.equal(plainText, heading + "1. Pending\n2. Keep [external]\n");
      const metadata = ['applies_to: {"platform":["linux"]}', "`x` applies_to: {}", "applies_to `x`: {}"];
      await write(vault, pitfalls, heading + retired.map((rule, index) => rule + "   " + metadata[index] + "\n").join("") + kept);
      const query = platform => JSON.parse(run(process.execPath, [path.join(vault, "scripts/wiki.mjs"),
        "pitfalls", "--root", vault, "--json", "--platform", platform]));
      for (const [platform, expectedRules] of [["linux", [1, 4, 5]], ["windows", [4, 5]]]) {
        assert.deepEqual(query(platform).rules.map(rule => rule.number), expectedRules);
        assert.deepEqual(auditPitfalls(vault), audit);
        assert.deepEqual(recap().pitfalls_audit, audit);
      }
      const tagged = recap(...flags, "--write-recap");
      assert.deepEqual(tagged.retrospective, answers);
      assert.deepEqual(tagged.pitfalls_audit, plain.pitfalls_audit);
      assert.equal(await read(vault, pitfalls), plainText);
      const { checkVault } = await loadWiki("wiki-check");
      assert.deepEqual(checkVault(vault).filter(item => item.file.includes("wave-retro.md")), []);
      assert.match(await read(vault, "logs/wave-recaps/alpha/wave-retro.md"), /## Retrospective[\s\S]*### 7/);
    });
    const { invoke, put, plan, repo, vault } = await waveFixture(t);
    const improvement = await put("improve", { track: "loop-improvement", scope_paths: "src/one", priority: 1 }, {
      body: "## Scope\n- `phase/guard?`\n- `scope.concept`\n",
    });
    const feature = await put("feature", { scope_paths: "src/one/feature.mjs, src/one/other.mjs", priority: 100 });
    const disjoint = await put("disjoint", { scope_paths: "src/two" });
    const unsafe = await put("unsafe", { track: "loop-improvement", scope_paths: "../other", priority: 999 });
    const governance = await put("unresolved-governance", { track: "loop-improvement", gate: "human-required", priority: 999 });
    const expected = [improvement, disjoint];
    const snapshot = await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]);
    const result = plan();
    assert.deepEqual(recommendedIds(result), expected);
    assert.equal(result.claimStatus, undefined);
    assert.equal(result.topSingle.changeId, improvement);
    assert.match(blockersFor(result, unsafe)[0].detail, /Unsafe scope path/);
    assert.equal(blockersFor(result, governance)[0].type, "human_required");
    assert.equal(blockersFor(result, feature)[0].type, "path_overlap");
    assert.equal(result.decouplingHints[0].coarsePath, "src/one");
    assert.equal(result.decouplingHints.length, 2);
    const comparison = JSON.parse(invoke("overlap-check", "--project", "alpha", improvement, disjoint, "--json"));
    assert.deepEqual(comparison.briefs[0].paths, ["src/one"]);
    const raw = invoke("wave-plan", "--project", "alpha", "--emit-handover");
    assert.equal(raw.split("\n").length, 1);
    const handover = JSON.parse(raw);
    assert.equal(handover.schema_version, 1);
    assert.equal(handover.authority, "none");
    assert.deepEqual(handover.recommendation.briefs.map(({ changeId }) => changeId), expected);
    assert.deepEqual(handover.provisional_hints, [
      { kind: "coarse_path_collision", project: "alpha", changeIds: [improvement, feature], coarsePath: "src/one", occurrences: 2 },
    ]);
    assert.equal(handover.omitted_collision_hints, 0);
    assert.equal(handover.evidence.brief_lane, "next");
    for (const { source, sha256 } of handover.evidence.briefs) assert.equal(sha256, digest(await read(vault, source)));
    assert.throws(() => invoke("wave-plan", "--emit-handover", "--emit-prompt"), /Select one/);
    assert.deepEqual(await Promise.all([snapshotFiles(vault), snapshotFiles(repo)]), snapshot);
  });

  test("wave planning rechecks governance on the same bytes as scope and eligibility", async (t) => {
    const { vault, put } = await waveFixture(t);
    const { planWave } = await loadWiki("wiki-wave");
    const safeA = await put("safe-a");
    const safeB = await put("safe-b");
    for (const [limit, expected] of [["1", [safeA]], ["3", [safeA, safeB]]]) {
      const guarded = await put("guarded", { priority: 100, track: "loop-improvement" });
      const file = path.join(vault, "projects/alpha/briefs/next", guarded + ".md");
      const originalRead = fs.readFileSync;
      let changed = false;
      fs.readFileSync = (name, options) => {
        // The lane's readText uses a UTF-8 argument. Change the brief before the
        // overlap assessment reads the bytes it will hash.
        if (name === file && options === undefined && !changed) {
          changed = true;
          writeFileSync(file, originalRead(file, "utf8").replace("status: ready", "status: ready\ngate: human-required"));
        }
        return originalRead(name, options);
      };
      syncBuiltinESMExports();
      try {
        const result = planWave(vault, { project: "alpha", maxDrivers: limit });
        assert.ok(changed);
        assert.equal(result.topSingle.changeId, safeA);
        assert.deepEqual(recommendedIds(result), expected);
        assert.equal(blockersFor(result, guarded)[0].type, "human_required");
      } finally {
        fs.readFileSync = originalRead;
        syncBuiltinESMExports();
      }
    }
  });

  test("wave handover caps distinct collision hints by count and JSON bytes", async () => {
    const { waveHandover } = await loadWiki("wiki-wave");
    const base = { project: "alpha", maxDrivers: 1, recommendation: { mode: "empty", briefs: [], sharedCompanions: [] } };
    const hints = (size) => Array.from({ length: 25 }, (_, i) => ({
      project: "alpha", changeIds: ["a", "b"], coarsePath: "path/" + "a".repeat(size) + i,
    }));
    const byCount = waveHandover({ ...base, decouplingHints: hints(1) });
    assert.equal(byCount.provisional_hints.length, 20);
    assert.equal(byCount.omitted_collision_hints, 5);
    const byBytes = waveHandover({ ...base, decouplingHints: hints(650) });
    assert.ok(byBytes.provisional_hints.length > 0 && byBytes.provisional_hints.length < 20);
    assert.ok(Buffer.byteLength(JSON.stringify(byBytes.provisional_hints)) <= 4096);
    assert.equal(byBytes.provisional_hints.length + byBytes.omitted_collision_hints, 25);
  });

  test("wave recap reports only the approved relative verification source and error category", async (t) => {
    const { root, invoke } = await waveFixture(t);
    const records = path.join(root, "records");
    const alias = "nested/verification.json";
    await mkdir(path.join(records, "nested"), { recursive: true });
    privateFixtureDirectory(records);
    const args = ["--project", "alpha", "--evidence-root", records, "--wave-record", alias];
    const expectStderr = (command, reason) => assert.throws(command, (error) => {
      assert.equal(String(error.stderr).trim(), `Wave verification record ${alias}: ${reason}`);
      return true;
    });
    expectStderr(() => invoke("wave-recap", ...args), "missing");
    await write(records, alias, 'private-fragment: "hidden content"');
    expectStderr(() => invoke("wave-recap", ...args), "malformed JSON");
    expectStderr(() => invoke("wave-plan", "--emit-handover", ...args), "malformed JSON");
    await rm(path.join(records, alias));
    await mkdir(path.join(records, alias));
    expectStderr(() => invoke("wave-recap", ...args), "unreadable");
  });

  test("one verification record yields distinct handovers for unavailable and measured zero", async (t) => {
    const { root, invoke } = await waveFixture(t);
    const record = "verification.json";
    const source = "friction.json";
    const header = { schema_version: 1, project: "alpha", wave_id: "wave-zero" };
    const log = JSON.stringify({ ...header, complete: true, events: [] });
    const sha256 = digest(log);
    await write(root, record, JSON.stringify({ ...header, date, state: "completed", friction_log: { source, sha256 } }));
    const handover = () => JSON.parse(invoke("wave-plan", "--emit-handover", "--project", "alpha",
      "--evidence-root", root, "--wave-record", record)).evidence.recap;
    const unavailable = handover();
    assert.deepEqual(unavailable.friction, { source, sha256, status: "unavailable", reason: "missing", receipt_retries: null });
    await write(root, source, log);
    const measured = handover();
    assert.equal(measured.sha256, unavailable.sha256);
    assert.deepEqual(measured.friction, { source, sha256, status: "measured", reason: null, receipt_retries: 0 });
  });

  test("wave-recap audits closed evidence, classifies feedback and independently gates writes", async (t) => {
    const { trainPreflight } = await import(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
    const id = "private-store";
    const shadowPass = "Verified vault shadow store";
    const externalPass = "Verified registered OpenSpec store";
    async function checkStore(child, { profile = "", local = "", target = "project", shadow = "present",
      config, activeSpecs, alternate, registration, escape, expected = "Unverified OpenSpec store", calls = 1 } = {}) {
      const { vault, repo } = await repoPair(child);
      const recordsRoot = privateFixtureDirectory(await scratch(child));
      const project = path.join(vault, "projects/alpha");
      const directory = path.join(project, "openspec");
      const external = await scratch(child);
      const roots = { project, vault, repo, external, other: path.join(vault, "projects/beta"), directory };
      await mkdir(project, { recursive: true });
      let root = roots[target];
      const linkType = process.platform === "win32" ? "junction" : "dir";
      if (registration === "direct") {
        root = path.join(await scratch(child), "registered");
        await symlink(project, root, linkType);
      }
      if (registration === "alias") {
        const alias = path.join(await scratch(child), "projects");
        await symlink(path.dirname(project), alias, linkType);
        root = path.join(alias, "alpha");
      }
      await mkdir(path.join(vault, "_meta"));
      await write(vault, ".gitignore", "/_meta/local.md\n");
      await write(project, "PROJECT.md", "---\nproject_key: alpha\nrepository: team/alpha\n" + profile + "---\n");
      const fields = local === "root" ? "    openspec_store_root: " + JSON.stringify(external) + "\n" : local;
      await write(vault, "_meta/local.md", "---\nprojects:\n  - project_key: alpha\n    repository: team/alpha\n" +
        "    project_path: projects/alpha\n    repository_root: " + JSON.stringify(repo) + "\n" + fields + "---\n");
      if (shadow === "linked") {
        await symlink(external, directory, linkType);
      } else if (shadow === "empty") {
        await mkdir(directory);
      } else if (shadow !== "missing") {
        if (shadow !== "archive-only") await mkdir(path.join(directory, "specs"), { recursive: true });
        await mkdir(path.join(directory, "changes/archive"), { recursive: true });
      }
      if (config || alternate) {
        await mkdir(path.join(repo, "openspec"));
        if (config) await write(repo, "openspec/config.yaml", config);
        if (alternate) await write(repo, "openspec/config.yml", alternate);
      }
      if (activeSpecs) await mkdir(path.join(repo, "openspec/specs"), { recursive: true });
      if (target !== "project" || local === "root") {
        const metadataRoot = local === "root" ? external : root;
        await mkdir(path.join(metadataRoot, ".openspec-store"), { recursive: true });
        await write(metadataRoot, ".openspec-store/store.yaml", "id: " + id + "\n");
      }
      const now = Date.now();
      await write(recordsRoot, "grant.json", JSON.stringify({
        schema_version: 1, project: "alpha", grant_id: "bounded", issued_at_ms: now,
        expires_at_ms: now + 600000, max_wall_hours: 1, max_waves: 1, store_id: id,
        pause_file: "wave-train.pause", auto_promote_loop_improvements: false, decisionRecordsRoot: recordsRoot,
      }));
      let count = 0;
      let swapped = false;
      const entry = { id, root, available: registration !== "unavailable" };
      const stores = registration === "missing" ? [] : registration === "duplicate" ? [entry, entry] : [entry];
      const report = await trainPreflight({
        project: "alpha", root: vault, recordsRoot,
        isDirectory: shadow === "unusable" ? file => file !== directory : undefined,
        listStores() {
          count++;
          // Swap after project validation so the store check must verify containment itself.
          if (escape) {
            const source = escape === "projects" ? path.dirname(project) : project;
            const outside = path.join(external, escape);
            fs.renameSync(source, outside);
            fs.symlinkSync(outside, source, linkType);
            if (escape === "alpha") entry.root = outside;
            swapped = true;
          }
          return { status: 0, stdout: JSON.stringify({ stores }) };
        },
      });
      const pass = expected === shadowPass || expected === externalPass;
      assert.equal(report.authority, "none");
      assert.ok(report.checks.slice(0, 4).every(check => check.status === "pass"), JSON.stringify(report));
      const check = report.checks[4];
      assert.equal(check.id, "openspec_store");
      assert.equal(check.reason, expected);
      assert.equal(check.status, pass ? "pass" : "fail");
      assert.equal(report.ok, pass);
      if (!pass) assert.match(check.remedy, /Verify/);
      assert.equal(count, calls);
      assert.equal(swapped, Boolean(escape));
      const serialized = JSON.stringify(report);
      for (const secret of [vault, repo, recordsRoot, root, external, id]) {
        assert.ok(!serialized.includes(secret));
        assert.ok(!serialized.includes(JSON.stringify(secret).slice(1, -1)));
      }
    }
    await t.test("grant alone verifies the registered vault project", child => checkStore(child, { expected: shadowPass }));
    await t.test("grant verifies an archive-only vault shadow store", child =>
      checkStore(child, { shadow: "archive-only", expected: shadowPass }));
    await t.test("canonical project identity accepts an ancestor alias", child =>
      checkStore(child, { registration: "alias", expected: shadowPass }));
    for (const escape of ["projects", "alpha"]) {
      await t.test("grant rejects escaping link at " + escape, child => checkStore(child, { escape }));
    }
    await t.test("grant rejects a direct link to the project root", child =>
      checkStore(child, { registration: "direct" }));
    await t.test("grant rejects active in-repo specs", child => checkStore(child, { activeSpecs: true }));
    for (const shadow of ["present", "missing"]) {
      await t.test("external grant with shadow " + shadow, child =>
        checkStore(child, { target: "external", shadow, expected: externalPass }));
    }
    for (const target of ["repo", "vault", "other", "directory"]) {
      await t.test("grant rejects collision with " + target, child => checkStore(child, { target }));
    }
    for (const registration of ["missing", "unavailable", "duplicate"]) {
      await t.test("shadow rejects " + registration + " registration", child => checkStore(child, { registration }));
    }
    for (const shadow of ["missing", "empty", "linked", "unusable"]) {
      await t.test("grant rejects " + shadow + " shadow", child => checkStore(child, { shadow }));
    }
    const pointer = "store: { id: " + id + " }\n";
    for (const [source, options] of Object.entries({
      "PROJECT.md ID": { profile: "openspec_store: " + id + "\n" },
      "private ID": { local: "    openspec_store: " + id + "\n" },
      "private root": { local: "root" },
      "external mode": { profile: "openspec_mode: external-store\n" },
      "conflicting ID": { profile: "openspec_store: different\n", calls: 0 },
      "product pointer": { config: pointer },
      "ambiguous config": { config: "schema: spec-driven\n", alternate: pointer, calls: 0 },
      "standalone config.yml pointer": { alternate: pointer },
      "in-repo mode": { profile: "openspec_mode: in-repo\n", calls: 0 },
      "masked pointer": { config: pointer, activeSpecs: true },
      "malformed pointer": { config: "store: [\n", calls: 0 },
    })) {
      await t.test(source + " prevents grant shadow shortcut", child => checkStore(child, options));
    }

    await t.test("session thresholds and visible successor verification use synthetic transcripts and adapters", async (t) => {
      const root = await scratch(t);
      const { checkSessionSize, buildAgentLaunchCommand, executeRotation, resolveExecutable } = await loadWiki("session-rotation");
      await write(root, "log", '{"type":"compaction"}');
      assert.equal(checkSessionSize({ transcript: path.join(root, "log") }).status, "rotate_required");
      assert.equal(checkSessionSize({ usedPct: 90 }).status, "rotate_required");
      for (const agent of ["pi", "opencode", "gemini", "kilo"]) {
        assert.throws(() => buildAgentLaunchCommand({ agent, pointer: "Continue" }), /fail-closed/);
      }
      assert.ok(buildAgentLaunchCommand({ agent: "codex", pointer: "Continue", wikiRoot: root })
        .args.includes("--dangerously-bypass-approvals-and-sandbox"));
      const recordsRoot = path.join(root, "records");
      await mkdir(recordsRoot, { mode: 0o700 });
      privateFixtureDirectory(recordsRoot);
      const base = { adapter: "orca", env: {}, wikiRoot: root, recordsRoot, wave: "next", wavesRemaining: 2,
        maxWallHours: 1.5, autoPromote: false, holds: ["defer billing", "--effort high"],
        deadline: new Date(Date.now() + 600000).toISOString(), currentTerminal: "old" };
      const noRun = () => assert.fail("Refused rotation must not launch commands");
      for (const [field, value, error] of [
        ["adapter", undefined, /--adapter/], ["adapter", "other", /--adapter/],
        ["maxWallHours", undefined, /--max-wall-hours/], ["maxWallHours", Infinity, /--max-wall-hours/],
        ["maxWallHours", 0, /--max-wall-hours/], ["autoPromote", undefined, /--auto-promote/],
        ["autoPromote", "yes", /--auto-promote/], ["deadline", "bad", /--deadline/],
      ]) assert.throws(() => executeRotation({ ...base, [field]: value }, noRun), error);
      assert.equal(executeRotation({ ...base, pauseFile: path.join(root, "log") }, noRun).halted, true);
      assert.match(executeRotation(base, () => ({ status: 0, stdout: " M file" })).reason, /dirty/);
      const stray = executeRotation({ ...base, repoRoot: root }, (_, args) => ({
        status: 0, stdout: args.includes("worktree") ? "worktree primary\nworktree stray" : "",
      }));
      assert.match(stray.reason, /linked worktree/);
      const empty = executeRotation(base, (command, args) => {
        if (command === "git") return { status: 0, stdout: "" };
        assert.equal(command, process.execPath);
        const recommendation = { mode: "empty", briefs: [] };
        return { status: 0, stdout: JSON.stringify(args.includes("--readiness-lint") ?
          { recommendation, excluded: [], readiness: [] } : { rotation_prompt: "empty", handover: { recommendation } }) };
      });
      assert.match(empty.reason, /empty next/);
      assert.equal(empty.safeToRetirePredecessor, false);
      const env = { PATH: recordsRoot + ";" + root, ORCA_CLI_COMMAND: path.join(root, "missing.exe") };
      await write(root, "orca.exe", "fixture");
      await write(root, "herdr.exe", "fixture");
      const resolve = (command) => resolveExecutable(command, { platform: "win32", env });
      assert.equal(resolve("orca"), path.join(root, "orca.exe"));
      assert.equal(resolve("herdr"), path.join(root, "herdr.exe"));
      await mkdir(path.join(root, "Programs", "herdr-core"), { recursive: true });
      await write(path.join(root, "Programs", "herdr-core"), "hc.exe", "fixture");
      assert.throws(() => resolveExecutable("herdr", { platform: "win32", env: { PATH: "", LOCALAPPDATA: root } }),
        /Cannot locate Windows executable for herdr/);
      env.ORCA_CLI_COMMAND = path.join(root, "override.exe");
      await write(root, "override.exe", "fixture");
      assert.equal(resolve("orca"), env.ORCA_CLI_COMMAND);
      const ambient = process.env.ORCA_CLI_COMMAND;
      try {
        process.env.ORCA_CLI_COMMAND = env.ORCA_CLI_COMMAND;
        assert.equal(resolveExecutable("orca", { platform: "win32", env: { PATH: root } }), path.join(root, "orca.exe"));
      } finally {
        if (ambient === undefined) delete process.env.ORCA_CLI_COMMAND;
        else process.env.ORCA_CLI_COMMAND = ambient;
      }
      if (process.platform === "win32") {
        const originalPath = process.env.PATH;
        try {
          process.env.PATH = recordsRoot;
          const missingGit = executeRotation({ ...base, dryRun: true });
          assert.equal(missingGit.safeToRetirePredecessor, false);
          assert.match(missingGit.reason, /Failed to inspect wiki Git status: Cannot locate Windows executable for git/);
        } finally {
          process.env.PATH = originalPath;
        }
      }
      const { emitWave, renderRotationPrompt } = await loadWiki("wiki-wave");
      const advisory = { recommendation: { mode: "sequential", briefs: [{ project: "alpha", changeId: "id" }] } };
      const short = { rotationFile: "r.md", handoverFile: "h.md", pauseFile: "p", holds: base.holds };
      assert.match(renderRotationPrompt(advisory, { ...short, pointer: true }), /Holds: defer billing \| --effort high/);
      const dir = "C:\\fixture\\" + "a".repeat(109) + "\\";
      const long = {
        rotationFile: dir + "rotation-prompt.md", handoverFile: dir + "handover.md", pauseFile: dir + "wave-train.pause",
        holds: ["defer " + "x".repeat(400), "--effort high"],
      };
      const pointer = renderRotationPrompt(advisory, { ...long, pointer: true });
      assert.ok(pointer.length <= 500);
      assert.doesNotMatch(pointer, /Holds:/);
      for (const file of [long.rotationFile, long.handoverFile, long.pauseFile]) assert.ok(pointer.includes(file));
      assert.ok(renderRotationPrompt(advisory, long).includes("holds: " + long.holds.join(" | ")));
      for (const adapter of ["orca", "herdr"]) {
        const options = { ...base, adapter, wave: adapter };
        const runner = (command, args) => {
          let stdout = "";
          if (command === process.execPath) {
            assert.ok(args.includes("--dry-run"));
            const holds = args.filter((arg) => arg.startsWith("--hold=")).map((arg) => arg.slice("--hold=".length));
            assert.deepEqual(holds, base.holds);
            const value = (key) => args[args.indexOf("--" + key) + 1];
            assert.equal(value("auto-promote"), "false");
            assert.equal(value("max-wall-hours"), "1.5");
            stdout = emitWave(advisory,
              { "emit-rotation": true, "dry-run": true, pointer: args.includes("--pointer"), json: args.includes("--json"),
                "pause-file": value("pause-file"), "handover-file": value("handover-file"),
                "rotation-file": value("rotation-file"), hold: holds });
          } else if (args[1] === "create") stdout = JSON.stringify({ result: { handle: "new" } });
          else if (args[1] === "split") stdout = "new";
          else if (args[1] === "read") stdout = "Working";
          else if (args[1] === "list") {
            const panes = ["new", "old", "stale", "driver"].map((id) => ({ id, handle: id, worktreePath: root,
              cwd: root, status: "idle", title: id === "driver" ? "Driver" : "Supervisor" }));
            stdout = JSON.stringify(adapter === "orca" ? { result: { terminals: panes } } : panes);
          }
          return { status: 0, stdout };
        };
        assert.equal(executeRotation({ ...options, dryRun: true }, runner).safeToRetirePredecessor, false);
        assert.equal(await exists(path.join(recordsRoot, "waves", adapter)), false);
        const result = executeRotation(options, runner);
        assert.equal(result.safeToRetirePredecessor, true);
        assert.deepEqual(result.closedStaleHandles, ["stale"]);
        assert.match(await readFile(result.rotationFile, "utf8"), /defer billing \| --effort high/);
        assert.ok(result.pointer.length <= 500);
      }
    });
    const { root, vault, repo, invoke, put } = await waveFixture(t);
    const records = path.join(root, "records");
    await mkdir(records);
    privateFixtureDirectory(records);
    const recordFile = "verification.json";
    const source = "friction.json";
    const header = { schema_version: 1, project: "alpha", wave_id: "wave-amy" };
    const events = ["receipt_retry", "receipt_retry", "cli_error", "schema_error", "shell_startup_race",
      "headroom_near_miss", "overlap_collision", "goal_drift", "governance_observation",
      "scope_drift", "invariant_drift", "ci_failure", "security_finding"];
    const log = JSON.stringify({ ...header, complete: true, events });
    const record = { ...header, date, state: "halted", friction_log: { source, sha256: digest(log) } };
    await write(records, recordFile, JSON.stringify(record));
    const options = ["--project", "alpha", "--evidence-root", records, "--wave-record", recordFile];
    const recap = (...flags) => JSON.parse(invoke("wave-recap", ...options, ...flags));
    assert.throws(() => invoke("wave-recap", "--project", "alpha", "--evidence-root", records, "--wave-record", "../verification.json"), /Invalid wave evidence path/);
    assert.throws(() => invoke("wave-plan", "--write-recap"), /only supported by wave-recap/);
    const missing = recap().friction;
    assert.equal(missing.status, "unavailable");
    assert.equal(missing.reason, "missing");
    assert.equal(missing.receipt_retries, null);
    assert.equal(missing.evidence.source, source);
    await mkdir(path.join(records, source));
    assert.equal(recap().friction.reason, "unreadable");
    await removeScratch(path.join(records, source));
    await write(records, source, log + " ");
    assert.equal(recap().friction.reason, "digest_mismatch");
    for (const [complete, observed, reason] of [[false, [], "incomplete_or_invalid"],
      [true, ["unexpected_event"], "incomplete_or_invalid"], [true, [], null]]) {
      const bytes = JSON.stringify({ ...header, complete, events: observed });
      await write(records, source, bytes);
      await write(records, recordFile, JSON.stringify({ ...record, state: "completed", friction_log: { source, sha256: digest(bytes) } }));
      const friction = recap().friction;
      if (reason) assert.equal(friction.reason, reason);
      else {
        assert.equal(friction.status, "measured");
        assert.equal(friction.receipt_retries, 0);
        assert.equal(friction.evidence.source, source);
      }
    }
    await write(records, source, log);
    await write(records, recordFile, JSON.stringify(record));
    await put("safe-next");
    const snapshot = await Promise.all([snapshotFiles(vault), snapshotFiles(repo), snapshotFiles(records)]);
    const result = recap();
    assert.equal(result.friction.receipt_retries, 2);
    assert.equal(result.friction.counts.shell_startup_race, 1);
    assert.equal(result.provisional_hints.length, 5);
    assert.equal(result.headroom.legacy_reported, 1);
    assert.equal(result.headroom.status, "unavailable");
    assert.ok(!result.candidates.some(({ kind }) => kind === "headroom_near_miss"));
    const governance = result.candidates.filter(({ gate }) => gate === "human-required");
    assert.equal(governance.length, 6);
    assert.ok(governance.every(({ status }) => status === "observation"));
    assert.ok(governance.every(({ change_id }) => !result.provisional_hints.some((hint) => hint.change_id === change_id)));
    const handover = JSON.parse(invoke("wave-plan", "--emit-handover", ...options));
    assert.deepEqual(handover.provisional_hints, result.provisional_hints);
    assert.equal(handover.evidence.recap.friction.source, source);
    assert.ok(!JSON.stringify(handover).includes(records));
    assert.deepEqual(await Promise.all([snapshotFiles(vault), snapshotFiles(repo), snapshotFiles(records)]), snapshot);
    const durable = "logs/wave-recaps/alpha/wave-amy.json";
    assert.deepEqual(recap("--write-briefs"), result);
    assert.equal(await exists(path.join(vault, durable)), false);
    for (const candidate of result.candidates) {
      const brief = note(await read(vault, `projects/alpha/briefs/later/${candidate.change_id}.md`));
      assert.equal(brief.data.lane, "later");
      assert.equal(brief.data.track, "loop-improvement");
      assert.equal(brief.data.status, candidate.status);
      assert.equal(brief.data.gate, candidate.gate);
      assert.equal(brief.data.scope_specs, "none");
      assert.ok(brief.body.includes(digest(log)));
    }
    recap("--write-recap");
    assert.deepEqual(JSON.parse(await read(vault, durable)), result);
    assert.deepEqual(recap("--write-recap", "--write-briefs"), result);
    await write(vault, durable, "retained different content");
    assert.throws(() => recap("--write-recap"), /already exists with different content/);
    assert.equal(await read(vault, durable), "retained different content");
    assert.deepEqual(await snapshotFiles(repo), snapshot[1]);
    assert.deepEqual(await snapshotFiles(records), snapshot[2]);
  });

  test("wiki hygiene allows generic Windows environment examples and flags concrete user paths", async (t) => {
    const root = await scratch(t);
    gitIn(root, "init", "-q");
    const { initVault } = await loadWiki("scaffold");
    const { checkVault } = await loadWiki("wiki-check");
    initVault(root);
    const generic = [
      "%USERPROFILE%\\AppData\\Roaming\\tool",
      "$env:USERPROFILE\\AppData\\Local\\tool",
      "${env:USERPROFILE}/AppData/LocalLow/tool",
      "$USERPROFILE/AppData/Local/tool",
      "${USERPROFILE}/AppData/Roaming/tool",
      "%APPDATA%\\tool",
      "C:\\Users\\%USERNAME%\\AppData\\Roaming\\tool",
    ];
    await write(root, "README.md", [ "# Example", "", ...generic.map((example) => "`" + example + "`") ].join("\n"));
    const rules = () => checkVault(root).filter(({ file }) => file === "README.md").map(({ rule }) => rule);
    assert.ok(!rules().includes("appdata-path"));
    await write(root, "README.md", "# Example\n\n" + generic[0] + " and C:\\Users\\example\\AppData\\Roaming\\private\n");
    assert.ok(rules().includes("appdata-path"));
    assert.ok(rules().includes("win-users-path"));
  });
}

function runnerOwner(root) {
  return JSON.parse(fs.readFileSync(path.join(root, "runner.lock", "owner.json"), "utf8"));
}

// A separate patrol process can inspect the runner's real PID without tripping
// the self-termination guard. Advance only the watchdog clock.
function assertLive(owner, elapsed) {
  const watchdog = new URL("release-train-supervisor/scripts/wave-train-watchdog.mjs", skills);
  const program = [
    "import { recover } from " + JSON.stringify(watchdog.href) + ";",
    "const owner = JSON.parse(process.argv[2]);",
    "const runtime = {clock: () => owner.progress_at + " + elapsed + ", kill() { throw Error('kill'); }};",
    "console.log(await recover(owner, {}, {}, () => {}, runtime));",
  ];
  assert.equal(run(process.execPath, ["--input-type=module", "-e", program.join("\n"), process.execPath, JSON.stringify(owner)]), "live");
}

export function runnerTools(loadWiki) {
  const loadTrain = () => import(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));

  const load = name => import(new URL("release-train-supervisor/scripts/" + name + ".mjs", skills));

  async function runnerFixture(t) {
    const { grantDigest } = await loadTrain();
    const { busCommand } = await loadWiki("wiki-bus");
    const root = privateFixtureDirectory(await scratch(t));
    const vault = await scratch(t);
    const incoming = path.join(vault, "inbox", "incoming");
    await mkdir(incoming, { recursive: true });
    const grant = { schema_version: 1, project: "alpha", grant_id: "bounded", issued_at_ms: Date.now() - 1000,
      expires_at_ms: Date.now() + 7200000, max_wall_hours: 1, max_waves: 3,
      pause_file: "wave-train.pause", auto_promote_loop_improvements: false };
    const step = (id, role, adapter, depends_on = []) => ({ id, role, adapter, depends_on, timeout: 5000,
      readOnly: role !== "driver", ...(role === "gate" ? {} :
        { model: { codex: "gpt-6.3-astra", claude: "claude-opus-5-6", agy: "gemini-4-neon" }[adapter],
          effort: "medium", prompt: "Review {{change}} with {{inputs}}" }) });
    const primary = step("primary", "review", "claude");
    const second = step("second", "review", "agy", ["primary"]);
    const jobs = { preflight: [step("lint", "gate", "shell")], implement: [step("driver", "driver", "codex")],
      verify_and_review: [{ parallel: [step("e2e", "gate", "shell"), primary, second] }],
      fix: [step("correction", "driver", "codex", ["primary"])], integrate: [], recap: [step("retro", "recap", "claude", ["primary"])], relay: [] };
    const pipeline = { schema_version: 1, project: grant.project, max_review_rounds: 2, cancel_gates_on_reject: true,
      max_concurrent_by_stage: Object.fromEntries(Object.keys(jobs).map(key => [key, 3])),
      stages: Object.entries(jobs).map(([name, steps]) => ({ name, steps })) };
    const save = (file, value) => fs.writeFileSync(path.join(root, file), JSON.stringify(value), { mode: 0o600 });
    const live = request => ({ ...request, observed_at: Date.now(), run_state: "active", adapter: "herdr",
      revoked: false, phase_authority: true, live_scope_verified: true, adapter_qualified: true,
      goal_drift: false, scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false,
      custody_verified: true, budget_available: true, native_operation_verified: true, evidence_verified: true,
      wiki_write_authority: true, root: vault, independent: true, repair_authorized: true, incoming,
      relay_authority: true, binding_verified: true, sanitized: true, duplicate: false });
    const host = { project: grant.project, vault, adapter: "herdr", grant: grantDigest(grant),
      pipelines: [digest(JSON.stringify(pipeline) + "\n")] };
    let first = true;
    async function scenario(label, graph = pipeline, maxWaves = 1) {
      const directory = first ? root : privateFixtureDirectory(await scratch(t));
      first = false;
      const selected = { ...grant, max_waves: maxWaves, grant_id: label, expires_at_ms: Date.now() + 18000000 };
      await write(directory, "grant.json", JSON.stringify(selected));
      await write(directory, "pipeline.json", JSON.stringify(graph));
      const site = { ...host, grant: grantDigest(selected), pipelines: [digest(JSON.stringify(graph) + "\n")] };
      return { directory, site, selected };
    }
    return { scenario, host, live, pipeline, vault, step, root, grant, save };
  }

  return { loadTrain, load, runnerFixture };
}

// Keep each mode's own test context and cleanup while scheduling related modes together.
function runnerCases(label, groups, run) {
  for (const modes of groups) {
    test("runner: " + label + " " + modes.join(", "), async t => {
      for (const mode of modes) await t.test(label + " " + mode, child => run(child, mode));
    });
  }
}

export function testRunnerExit() {
  const { load } = runnerTools(loadWiki);
  test("runner: fast exits report child status even with unread stdin", async t => {
    const { execute, adapter, SecretInPatch, authorityFailure } = await load("agent-adapters");
    await t.test("only an unstarted readiness timeout is a stall", async () => {
      for (const reason of ["CanceledByReconciliation", "Unconfirmed process tree cancellation", "Grant changed",
        "Paused", "Custody lost", "Revoked", "Review rounds exhausted"]) {
        assert.equal(authorityFailure(new Error(reason)), true);
      }
      assert.equal(authorityFailure(new SecretInPatch("sealed")), true);
      const shell = adapter("shell", { qualified: true, readOnly: true, isolated: true,
        ready: () => new Promise(resolve => setTimeout(resolve, 50)) }, () => assert.fail("Started before readiness"));
      const result = await shell.invoke({ readOnly: true, schema: "gate", timeout: 5000, stallTimeoutMs: 5 });
      assert.deepEqual(result, { stalled: true, neverStarted: true });
    });
    const vault = await scratch(t);
    await t.test("direct spawn publishes process identity before input and app-server refuses unknown custody", async () => {
      const { processIdentity } = await load("agent-adapters");
      let receipt;
      await execute(process.execPath, ["-e", "process.stdin.resume()"], { cwd: vault, input: "synthetic",
        timeout: 10000, onSpawn(identity) {
          receipt = identity;
          assert.equal(identity.group, identity.pid);
          assert.deepEqual(processIdentity(identity.pid), identity);
        } });
      assert.match(receipt.start, /^[0-9a-f]{64}$/);
      const turn = () => assert.fail("Unverified turn");
      const app = adapter("codex-app-server", { qualified: true, readOnly: false, turn });
      const invoke = () => app.invoke({ cwd: vault, schema: "driver", readOnly: false, timeout: 5000,
        custody: () => assert.fail("Unverified receipt") });
      await assert.rejects(invoke(), /custody/);
      turn.custody = () => processIdentity(process.pid);
      await assert.rejects(invoke(), /custody/);
    });
    const run = (input, code) => execute(process.execPath, ["-e", "process.exit(" + code + ")"],
      { cwd: vault, input, timeout: 5000 });
    const inputs = ["", "x".repeat(65536)];
    // Exceed the Linux pipe buffer so a write can still be pending at exit.
    if (process.platform === "linux") inputs.push("x".repeat(1048576));
    for (const input of inputs) {
      assert.equal(await run(input, 0), "");
      await assert.rejects(run(input, 7), { exitCode: 7 });
    }
  });
}

export function testRunnerPipeline() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: pipeline schema compiles and previews dry-run status", async t => {
    const { pipeline, root, grant, save } = await runnerFixture(t);
    const { compilePipeline } = await load("pipeline-schema");
    assert.deepEqual(compilePipeline(pipeline), pipeline);
    for (const [edit, reason] of [[{ readOnly: false }, /Invalid pipeline/],
      [{ depends_on: ["second"] }, /cyclic/], [{ prompt: "{{secret}}" }, /Invalid agent or prompt/],
      [{ cwd: "../other" }, /Unsafe cwd/], [{ timeout: 0 }, /Invalid pipeline/], [{ id: "second" }, /Duplicate/]]) {
      const bad = structuredClone(pipeline);
      Object.assign(bad.stages[2].steps[0].parallel[1], edit);
      assert.throws(() => compilePipeline(bad), reason);
    }
    for (const key of ["grant", "scope_paths", "template", "unknown", "max_waves"]) {
      assert.throws(() => compilePipeline({ ...pipeline, [key]: true }), /Unexpected or missing schema field/);
    }
    for (const value of [0, -1, 1.5, 101]) {
      assert.throws(() => compilePipeline({ ...pipeline, max_review_rounds: value }), /Invalid pipeline/);
      assert.throws(() => compilePipeline({ ...pipeline,
        max_concurrent_by_stage: { ...pipeline.max_concurrent_by_stage, fix: value } }), /Invalid pipeline/);
    }
    assert.throws(() => compilePipeline({ ...pipeline, integration_timeout_ms: Infinity }), /integration deadline/);
    assert.throws(() => compilePipeline({ ...pipeline, cancel_gates_on_reject: false }), /Invalid pipeline/);
    assert.throws(() => compilePipeline({ ...pipeline, stages: pipeline.stages.toReversed() }), /Invalid pipeline/);
    const waived = structuredClone(pipeline);
    waived.stages[2].steps[0].parallel.shift();
    assert.throws(() => compilePipeline(waived), /Missing required stage role/);
    assert.throws(() => compilePipeline(Buffer.from('{"schema_version":1,"schema_version":1}')), /Duplicate/);
    save("grant.json", grant);
    save("pipeline.json", pipeline);
    const runner = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train-runner.mjs", skills));
    const preview = command => JSON.parse(run(process.execPath, [runner, command, "--records-root", root, "--json"]));
    assert.equal(preview("dry-run").pipeline_sha256, digest(JSON.stringify(pipeline) + "\n"));
    assert.equal(preview("status").stage, "idle");
    assert.deepEqual((await readdir(root)).sort(), ["grant.json", "pipeline.json"]);
    await t.test("pipeline publication binds preview, authority, guard and exact rollback bytes", async () => {
      const { configure } = await load("wave-train-pipeline");
      const file = path.join(root, "pipeline.json");
      const original = fs.readFileSync(file);
      const edit = prompt => configure(root, { prompt });
      for (const prompt of ["post-ship deploy", "add deploy {}", "remove lint", "remove second and lint",
        "remove primary", "add preflight " + JSON.stringify({ ...pipeline.stages[0].steps[0], id: "x", depends_on: ["x"] })]) {
        assert.throws(() => edit(prompt));
      }
      assert.equal(edit("move e2e before second").after.stages[2].steps[0].parallel[1].id, "e2e");
      assert.equal(edit("remove second").after.stages[2].steps[0].parallel.length, 2);
      const prompt = "add preflight " + JSON.stringify({ ...pipeline.stages[0].steps[0], id: "format" });
      const preview = edit(prompt);
      assert.deepEqual(edit(prompt), preview);
      assert.equal(preview.authority.confirmation_required, true);
      const options = { prompt, apply: preview.preview_sha256 };
      assert.throws(() => configure(root, options), /confirmation/);
      options.confirm = true;
      assert.throws(() => configure(root, options, () => { throw new Error("fault"); }), /fault/);
      assert.deepEqual(fs.readFileSync(file), original);
      const contend = () => assert.throws(() => fs.mkdirSync(path.join(root, "runner.acquire")), /EEXIST/);
      configure(root, options, contend);
      const rollback = { rollback: preview.snapshot };
      rollback.apply = configure(root, rollback).preview_sha256;
      for (const name of ["runner.lock", "bounded-wave-1"]) {
        const directory = path.join(root, name);
        await mkdir(directory, { mode: 0o700 });
        if (name !== "runner.lock") save(name + "/state.json", { stage: "IMPLEMENT" });
        for (const request of [options, rollback]) assert.throws(() => configure(root, request), /Conflict/);
        await removeScratch(directory);
      }
      configure(root, rollback, contend);
      assert.deepEqual(fs.readFileSync(file), original);
      const removal = edit("remove second");
      configure(root, { prompt: "remove second", apply: removal.preview_sha256 });
      const reverse = { rollback: removal.snapshot };
      reverse.apply = configure(root, reverse).preview_sha256;
      assert.throws(() => configure(root, reverse), /confirmation/);
      configure(root, { ...reverse, confirm: true });
      assert.deepEqual(fs.readFileSync(file), original);
      fs.appendFileSync(file, " ");
      assert.throws(() => configure(root, options), /Conflict/);
      assert.equal(fs.readFileSync(file, "utf8"), original + " ");
      save("pipeline.json", pipeline);
    });
    await t.test("add, remove, add and rollback reuse the same verified history edge", async () => {
      const { configure } = await load("wave-train-pipeline");
      const apply = options => {
        const preview = configure(root, options);
        configure(root, { ...options, apply: preview.preview_sha256, confirm: true });
        return preview.snapshot;
      };
      const extra = { ...pipeline.stages[2].steps[0].parallel[1], id: "extra" };
      const add = { prompt: "add verify_and_review " + JSON.stringify(extra) };
      apply(add);
      apply({ prompt: "remove extra" });
      const snapshot = apply(add);
      apply({ rollback: snapshot });
      assert.equal(digest(await read(root, "pipeline.json")), snapshot);
    });
    await t.test("private patrol pins approvals, checks stops and serializes restarts", async t => {
      const { enroll, patrol, readRegistry } = await load("wave-train-watchdog");
      const { host, live, vault, root: directory, save: writeJson, grant: selected } = await runnerFixture(t);
      const registry = path.join(root, "registry.json");
      const module = "export default { ..." + JSON.stringify({ ...host, grant: undefined, policy_required: false }) + ", observe: request => ({ ..." +
        JSON.stringify(live({})) + ", ...request, observed_at: Date.now() }) }";
      await writeFile(path.join(directory, "runner-host.mjs"), module, { mode: 0o600 });
      for (const field of ["closeout_public_key", "recovery_public_key"]) {
        selected[field] = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).toString("base64");
      }
      selected.host_sha256 = digest(module);
      selected.pipeline_sha256 = digest(JSON.stringify(pipeline));
      host.grant = (await load("wave-train-lifecycle")).grantDigest(selected);
      writeJson("grant.json", selected);
      writeJson("pipeline.json", pipeline);
      const binding = { project: "alpha", root: directory, vault, host_sha256: digest(module), grant_sha256: host.grant };
      await enroll(registry, binding);
      assert.equal(readRegistry(registry)[0].grant_sha256, host.grant);
      let calls = 0;
      const pass = async () => (await patrol(registry, { execute(file, args, options) {
        calls++;
        assert.equal(file, process.execPath);
        assert.deepEqual(args.slice(1, 3), ["tick", "--once"]);
        assert.equal(options.env.STATE_ROOT, root);
        assert.equal(options.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT, args.at(-1));
        return '{"status":"observed"}';
      } }))[0].status;
      assert.equal(await pass(), "observed");
      writeJson("wave-train.pause", {});
      assert.equal(await pass(), "held");
      await rm(path.join(directory, "wave-train.pause"));
      const rows = readRegistry(registry);
      rows[0].restarts = [Date.now(), Date.now(), Date.now()];
      save("registry.json", rows);
      assert.equal(await pass(), "held");
      rows[0].restarts = [];
      save("registry.json", rows);
      await writeFile(path.join(directory, "runner-host.mjs"), "throw Error('wrong pin')");
      assert.equal(await pass(), "held");
      assert.equal(calls, 1);
      await enroll(registry, binding, true);
      assert.deepEqual(readRegistry(registry), []);
    });
  });
}

async function turn(t, operation = "phase1-propose") {
  const { load, runnerFixture } = runnerTools(loadWiki);
  const { root, grant } = await runnerFixture(t);
  const tick = await load("runner-tick");
  const wrapper = await load("runner-wrapper");
  const custody = await load("runner-custody");
  const integration = await load("runner-integration");
  const member = { change_id: "sample", worktree: root, brief: path.join(root, "sample.md"), lane: "now",
    stage: "brief", repository: "team/demo", base: "main", initial_head: "b".repeat(40),
    checks: ["unit"], reviewer: "auditor", max_attempts: 5, max_spend: 10, scope_paths: ["src"] };
  const wave = { schema_version: 1, wave_id: "bounded-wave-1", grant_id: grant.grant_id, wave_ordinal: 1,
    started_at: new Date().toISOString(), members: [member], closeout: {} };
  for (const dir of ["sample", "waves"]) await mkdir(path.join(root, dir), { mode: 0o700 });
  custody.writeCheckpoint(root, wave);
  const here = wrapper.machine();
  const slot = tick.intent(tick.newSlot(wave, member), operation, 1, 60000, here, false);
  const directory = wrapper.launchDir(root, slot);
  await mkdir(directory, { mode: 0o700 });
  custody.writeCheckpoint(root, slot);
  const readSlot = () => custody.readCheckpoint(root, "slot", member.change_id);
  return { root, grant, tick, wrapper, custody, integration, member, wave, here, slot, directory, readSlot };
}

async function interrupted(t, operation, where = "after") {
  const { root, wave, member, integration, custody } = await turn(t);
  const payload = { head: member.initial_head };
  let output, calls = 0, interrupt = true;
  const ctx = { root, signal: AbortSignal.timeout(60000), authorize() {}, host: {
    effect({ mode, id }) {
      if (mode === "lookup") return output ?? { id, status: "absent", retry_safe: true };
      if (interrupt && where === "before") throw Error("interrupted");
      calls++;
      output = { id, status: "verified", artifact: payload };
      if (interrupt) throw Error("interrupted");
    },
  } };
  const run = () => integration.reconcileEffect(ctx, custody.readCheckpoint(root, "wave", wave.wave_id),
    operation, member, payload, value => assert.deepEqual(value, payload));
  await assert.rejects(run(), /interrupted/);
  interrupt = false;
  await run();
  await run();
  assert.equal(calls, 1);
  output = null;
  await assert.rejects(run(), /evidence/);
  assert.equal(calls, 1);
}

export function testPipelineDeadlines() {
  test("runner: pipeline deadlines and uncertain Driver custody", async t => {
    const { tick, slot, here, root, readSlot } = await turn(t);
    await tick.reap(root, slot, { ...here, boot_id: "other" }, "alpha");
    assert.equal(readSlot().tick.hold, "foreign-owner");
    assert.throws(() => tick.intent(slot, "run-gates", 1, 86400001, here, false));
    const { boundedTurn } = await runnerTools(loadWiki).load("agent-adapters");
    const controller = new AbortController();
    const pending = boundedTurn(controller.signal, () => new Promise(resolve => {
      controller.signal.addEventListener("abort", () => resolve({ verdict: "pass" }), { once: true });
    }));
    controller.abort(Error("deadline expired"));
    await assert.rejects(pending, /deadline expired/);
    const retained = readSlot();
    assert.equal(retained.spend, 1);
    assert.equal(retained.gates, null);
    assert.equal(retained.tick.consumed, false);
    await tick.reap(root, retained, { ...here, boot_id: "other" }, "alpha");
    assert.deepEqual(readSlot(), retained);
    const { slot: fresh, custody, directory, root: second, readSlot: readSecond } = await turn(t);
    const expired = Date.parse(fresh.deadline_at) + 1;
    assert.equal(tick.sample(fresh, expired, fresh.tick.elapsed + 60001).overdue, true);
    custody.writeCheckpoint(second, fresh);
    assert.equal(readSecond().last_tick_at, new Date(expired).toISOString());
    assert.deepEqual(await readdir(directory), []);
  });
}

export function testSettlementCrashes() {
  test("runner: patrol repairs final and idle settlement crashes", async t => {
    for (const point of ["before", "after"]) await interrupted(t, "settlement", point);
  });
}

export function testRunnerAdapterFrames() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: adapters parse stream frames, scrub secrets and paths, and pin CLI args", async t => {
    const { vault, root, save } = await runnerFixture(t);
    const { agyResult, adapter, scrub, checkDiff } = await load("agent-adapters");
    const frame = { event: "init", conversation_id: "one", init: { cwd: vault, permission_mode: "strict", model: "gemini-4-neon" } };
    const delta = { event: "step_update", step_update: { conversation_id: "one", step_type: "agent_response",
      state: "DONE", text_delta: "answer" } };
    const last = { event: "result", result: { status: "SUCCESS", conversation_id: "one", num_turns: 1, response: "answer" } };
    const parse = (...frames) => agyResult(frames.map(x => JSON.stringify(x)).join("\n"), vault, "gemini-4-neon");
    assert.equal(parse(frame, delta, last), "answer");
    assert.throws(() => parse(frame, delta, delta, last));
    assert.throws(() => parse(frame, { ...delta, step_update: { ...delta.step_update, tool_name: "write" } }, last));
    assert.doesNotMatch(scrub("token=synthetic-value"), /synthetic-value/);
    const gate = { qualified: true, readOnly: true, isolated: true, file: process.execPath, argv: ["--version"] };
    const requestGate = { schema: "gate", readOnly: true, cwd: vault, timeout: 5000 };
    assert.equal((await adapter("shell", gate).invoke(requestGate)).ok, true);
    assert.equal((await adapter("shell", { ...gate, isolated: false }).invoke(requestGate)).ok, false);
    for (const secret of ['"password":"synthetic"', "token = 'synthetic'", 'api_key="synthetic"',
      '\\"secret\\":\\"synthetic\\"', "authorization: Bearer synthetic", "secret: 'synthetic text'", "token = `synthetic`"]) {
      assert.doesNotMatch(scrub(secret), /synthetic/);
      assert.throws(() => checkDiff("+" + secret), /suspected secret/);
    }
    assert.doesNotMatch(scrub("clientSecret:\n  synthetic"), /synthetic/);
    for (const prefix of ["ghp_", "github_pat_", "sk-"]) {
      assert.throws(() => checkDiff("+" + prefix + "synthetic"), /suspected secret/);
    }
    for (const code of ["const token = await next()", "token: string", "secret: ${{ secrets.NAME }}"]) {
      assert.equal(checkDiff(code), code);
    }
    for (const value of ["omit", "include", "same-origin"]) {
      const code = 'fetch(url, { credentials: "' + value + '" })';
      assert.equal(checkDiff(code), code);
    }
    for (const type of ["string", "number", "boolean", "object", "undefined"]) {
      const code = 'token: "' + type + '"';
      assert.equal(checkDiff(code), code);
    }
    for (const key of ["clientSecret", "accessToken", "apiKey", "privateKey", "oauthClientSecret"]) {
      const literal = key + ' = "synthetic"';
      assert.throws(() => checkDiff(literal), /suspected secret/);
      assert.doesNotMatch(scrub(literal), /synthetic/);
      const reference = key + " = await readConfig()";
      assert.equal(checkDiff(reference), reference);
    }
    for (const prose of ["Use a bearer token", "Bearer authentication is required",
      "Uses bearer authentication.", "bearer token-based auth", "bearer abcdefghijklmnopqrs.",
      'Authorization: "Bearer ${HINDSIGHT_API_KEY}"', 'Authorization: "bEaReR ${NAME}"', 'Authorization: "Bearer "']) {
      assert.equal(checkDiff(prose), prose);
    }
    assert.throws(() => checkDiff("Bearer demo_1234.example"), /suspected secret/);
    assert.throws(() => checkDiff('Authorization: "Bearer synthetic"'), /suspected secret/);
    const posix = path.posix.join("/", "home", "fixture", "project");
    for (const location of ["file://" + posix, "file:///" + ["C:", "work", "project"].join("/")]) {
      assert.equal(scrub(location), "[path]");
    }
    assert.equal(scrub("cwd:" + posix), "cwd:[path]");
    assert.equal(scrub(posix), "[path]");
    assert.equal(scrub("src/home/index.ts:12"), "src/home/index.ts:12");
    assert.equal(scrub(path.posix.join("/", "private", "var", "folders", "fixture")), "[path]");
    assert.equal(scrub(path.posix.join("/", "export", "home", "alice", "project")), "[path]");
    for (const flag of ["-I", "-L"]) {
      assert.equal(scrub(flag + path.posix.join("/", "home", "alice", "include")), flag + "[path]");
    }
    assert.equal(scrub("cwd:" + path.win32.join("C:", "Users", "fixture", "project")), "cwd:[path]");
    for (const url of ["https://example.test", "http://example.test"]) assert.equal(scrub(url + posix), url + posix);
    const leaves = scrub({ apiKey: "synthetic", nested: [{ authorization: "synthetic", token: 123 }],
      safe: "https://example.test/a\nelse:\n  x", path: path.win32.join("C:", "work", "sample") });
    assert.deepEqual(leaves, { apiKey: "[redacted]", nested: [{ authorization: "[redacted]", token: "[redacted]" }],
      safe: "https://example.test/a\nelse:\n  x", path: "[path]" });
    const settings = path.join(root, "settings.json");
    save("settings.json", {});
    const argsSeen = {};
    for (const name of ["claude", "agy"]) {
      const qualified = { ...gate, settings, settingsDigest: digest("{}"), toolsDenied: true, commandsDenied: true,
        stdinVerified: true };
      const runtime = adapter(name, qualified, async (file, args) => {
        argsSeen[name] = args;
        return name === "claude" ? "answer" : [frame, delta, last].map(item => JSON.stringify(item)).join("\n");
      });
      const model = name === "claude" ? "claude-opus-5-6" : "gemini-4-neon";
      assert.equal((await runtime.invoke({ ...requestGate, schema: "review", model, effort: "high" })).output, "answer");
    }
    assert.deepEqual(argsSeen.claude, ["--print", "--model", "claude-opus-5-6", "--effort", "high", "--tools", "",
      "--setting-sources", "", "--disable-slash-commands", "--safe-mode", "--restricted", "--strict-mcp-config",
      "--mcp-config", '{"mcpServers":{}}', "--no-session-persistence"]);
    assert.deepEqual(argsSeen.agy, ["--mode", "plan", "--disable-slash-commands", "--settings", settings,
      "--input-format", "stream-json", "--output-format", "stream-json", "--continue=false", "--conversation=",
      "--model", "gemini-4-neon", "--effort", "high"]);
  });
}

export function testRunnerCancellation() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: codex and shell adapters cancel process trees cleanly", async t => {
    const { vault, root } = await runnerFixture(t);
    const { adapter } = await load("agent-adapters");
    const gate = { qualified: true, readOnly: true, isolated: true, file: process.execPath, argv: ["--version"] };
    const requestGate = { schema: "gate", readOnly: true, cwd: vault, timeout: 5000 };
    for (const mode of ["pause", "timeout", "replacement", "error", "retire", "finished", "invalid"]) {
      const pause = new AbortController();
      let terminal, killed = 0, cleanupReads = 0;
      const agent = adapter("codex", { ...gate, readOnly: false, send() {
          if (mode === "finished") terminal.state = "finished";
          return true;
        },
        mayRetire: () => mode === "retire",
        handover() {
          if (mode === "retire" || mode === "finished") return { head: "a".repeat(40) };
          if (mode === "error") throw new Error("Handover failure");
          if (mode === "replacement") terminal.id = "other";
          if (mode !== "timeout") pause.abort();
          return null;
        } }, async (file, args, options) => {
        if (file === process.execPath && args[1] === "--runner-attempt") {
          terminal = { address: "t2", id: "owned", state: "live", cwd: vault,
            labels: { attempt: args[2], "herdr.space": "alpha" } };
          return JSON.stringify({ ...terminal, space: "alpha", attempt: args[2] });
        }
        assert.equal(options.signal.aborted, false);
        if (args[0] === "kill") {
          assert.deepEqual(args, ["kill", "t2"]);
          killed++;
          terminal.state = "killed";
          return "";
        }
        if (killed) {
          assert.deepEqual(args, ["ls", "--all", "--json"]);
          cleanupReads++;
        }
        if (mode === "invalid") return JSON.stringify({ terminals: terminal });
        return JSON.stringify(mode === "pause" ? [terminal] : { terminals: [terminal] });
      });
      const result = agent.invoke({ cwd: vault, timeout: mode === "timeout" ? 40 : 5000,
        readOnly: false, schema: "driver", signal: pause.signal });
      if (["retire", "finished"].includes(mode)) assert.equal((await result).ok, true);
      else if (mode === "error") assert.equal((await result).ok, false);
      else await assert.rejects(result, ["replacement", "invalid"].includes(mode) ? /Unconfirmed process tree cancellation/ :
        mode === "timeout" ? /timeout/i : /abort/i);
      assert.equal(killed, ["replacement", "finished", "invalid"].includes(mode) ? 0 : 1);
      assert.equal(cleanupReads, killed);
    }
    const controller = new AbortController();
    const marker = path.join(root, "ready.json");
    const program = [
      "const child = require('node:child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 5000)']);",
      "child.once('spawn', () => require('node:fs').writeFileSync(process.argv[1], JSON.stringify([process.pid, child.pid])));",
    ].join("\n");
    const slow = adapter("shell", { ...gate, argv: ["-e", program, marker] });
    const waiting = slow.invoke({ ...requestGate, signal: controller.signal, timeout: 15000 });
    for (let i = 0; i < 250 && !fs.existsSync(marker); i++) await delay(20);
    const pids = JSON.parse(await readFile(marker, "utf8"));
    controller.abort();
    await assert.rejects(waiting, /abort/i);
    const alive = pid => {
      try { process.kill(pid, 0); return true; }
      catch (error) { assert.equal(error.code, "ESRCH"); return false; }
    };
    for (let i = 0; i < 100 && pids.some(alive); i++) await delay(20);
    assert.ok(pids.every(pid => !alive(pid)), "Gate tree must exit before the next round");
  });
}

export function testRunnerSettlement() {
  test("deterministic runner cancels, resumes, relays and settles", async t => {
    for (const op of ["retire-timers", "relay", "settlement"]) await interrupted(t, op);
  });
}

export function testTrustedAdmission() {
  test("runner: trusted admission receives only the approved config locations and denies missing evidence", async t => {
    const { root, grant, save, host, live } = await runnerTools(loadWiki).runnerFixture(t);
    const { observe } = await runnerTools(loadWiki).load("wave-train-runner");
    save("grant.json", grant);
    const request = { nonce: randomUUID(), operation: "tick-claim", project: grant.project };
    for (const field of ["nonce", "live_scope_verified", "adapter_qualified", "custody_verified", "phase_authority"]) {
      host.observe = input => {
        assert.deepEqual(input, request);
        const reply = live(input);
        delete reply[field];
        return reply;
      };
      await assert.rejects(observe({ root, grant, host }, request));
    }
  });
}

export function testBeforeClaim(groups) {
  runnerCases("before claim", groups, async (t, mode) => {
    const { load, runnerFixture } = runnerTools(loadWiki);
    const { grant, vault, pipeline } = await runnerFixture(t);
    const { coordinatedClaim } = await load("between-wave-update");
    const notice = { schema_version: 1, version: "2.0.0", git_sha: "a".repeat(40),
      released_at: new Date().toISOString(), requires_skill_sync: true, requires_wiki_runtime_sync: true,
      resolved_friction_keys: ["cache-failure"] };
    await mkdir(path.join(vault, "broadcast"), { mode: 0o700 });
    if (mode !== "offline") await write(vault, "broadcast/release.json", JSON.stringify(mode === "malformed" ? {} : notice));
    const state = { effects: {} };
    const events = [];
    let inspections = 0;
    const update = {
      inspect: () => ({ exclusive: true, authorized: true, verified: true, clean: mode !== "dirty",
        siblingLock: mode === "locked", waveMutation: false, version: "1.0.0",
        git_sha: mode === "race" && inspections++ ? "c".repeat(40) : "b".repeat(40) }),
      snapshot: () => digest("baseline"),
      apply() { events.push("apply"); return mode === "apply"; },
      doctor: () => true, strictCheck: () => true, verify: () => true,
      rollback() { events.push("rollback"); return true; },
      verifyBaseline() { events.push("verify"); return mode !== "unknown"; },
    };
    const ctx = { pipeline: { ...pipeline, update_policy: "auto" }, grant, state, signal: AbortSignal.timeout(10000),
      host: { vault, hubBus: vault, update, withClaimLock: (directory, run) => run("exclusive") },
      check: () => ({ update_authorized: true }), action: () => ({ number: 1, emitted: true }),
      save: value => Object.assign(state, value) };
    const run = () => coordinatedClaim(ctx, () => {
      events.push("claim");
      ctx.save({ claim: true, stage: "IMPLEMENT" });
    });
    if (mode === "unknown") {
      await assert.rejects(run(), /Unverified framework baseline/);
      assert.deepEqual(events, ["apply", "rollback", "verify"]);
      return;
    }
    await run();
    assert.equal(state.updateStatus, { apply: "updated", rollback: "restored", offline: "warning", dirty: "skipped",
      locked: "skipped", malformed: "held", race: "held" }[mode]);
    assert.deepEqual(events, mode === "rollback" ? ["apply", "rollback", "verify", "claim"] :
      mode === "apply" ? ["apply", "claim"] : ["claim"]);
  });
}

export function testDiscovery() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: preclaim discovery and challenge identity", async t => {
    await runnerFixture(t);
    await t.test("discovery is private, exact and conservative across clock steps", async t => {
      const { readDiscovery, statusServer } = await load("wave-train-watchdog");
      const { processStartMs } = await load("agent-adapters");
      const root = privateFixtureDirectory(await scratch(t));
      const registry = path.join(root, "registry.json");
      fs.writeFileSync(registry, "[]", { mode: 0o600 });
      const folder = path.join(root, "discovery");
      const server = statusServer(registry, "127.0.0.1");
      t.after(() => server.close());
      assert.equal(fs.existsSync(folder), false);
      await new Promise((resolve, reject) => server.once("listening", resolve).once("error", reject));
      const [name] = await readdir(folder);
      const id = name.slice(0, -5);
      const file = path.join(folder, name);
      const record = JSON.parse(await readFile(file));
      assert.deepEqual(Object.keys(record).sort(), ["address", "instance_id", "pid", "process_start_ms", "protocol_version"]);
      assert.equal(record.address, "http://127.0.0.1:" + server.address().port);
      assert.equal(readDiscovery(registry, id).status, "live");
      const url = record.address + "/api/v1/state";
      const response = await fetch(url);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), []);
      assert.equal((await fetch(url + "?env=private")).status, 404);
      for (const method of ["POST", "PUT", "DELETE", "PATCH", "HEAD"]) {
        assert.equal((await fetch(url, { method })).status, 405);
      }
      if (process.platform !== "win32") {
        for (const [target, mode] of [[folder, 0o700], [file, 0o600]]) {
          assert.equal(fs.statSync(target).mode & 0o777, mode);
          fs.chmodSync(target, mode | 0o004);
          assert.throws(() => readDiscovery(registry, id));
          fs.chmodSync(target, mode);
        }
      }
      const copy = randomUUID();
      const other = path.join(folder, copy + ".json");
      const replace = changes => fs.writeFileSync(other,
        JSON.stringify({ ...record, instance_id: copy, ...changes }), { mode: 0o600 });
      for (const changes of [{ token: "private" }, { instance_id: id }, { pid: "1" }, { protocol_version: 2 },
        { process_start_ms: Date.now() + 60000 }, ...["localhost:0", "127.0.0.1:65536", "127.1:8", "localhost:01",
          "user@localhost:80", "[::1]:3/", "localhost:4?", "localhost:4#x", "example.org:5"].map(host => ({ address: "http://" + host }))]) {
        replace(changes);
        assert.throws(() => readDiscovery(registry, copy));
      }
      const inspect = fn => readDiscovery(registry, copy, { prune: true, inspect: fn }).status;
      replace({ address: "http://[::1]:80" });
      assert.equal(inspect(() => { throw Error("unknown"); }), "held");
      let boot = 1600000000;
      const linux = () => processStartMs(42, { platform: "linux", probe() {}, exec: () => "100",
        read: file => file === "/proc/stat" ? "btime " + boot :
          file.endsWith("boot_id") ? id : "42 (worker) S " + "0 ".repeat(18) + "500" });
      const initial = linux();
      assert.equal(initial.process_start_ms, boot * 1000 + 5000);
      replace({ process_start_ms: initial.process_start_ms });
      fs.writeFileSync(path.join(root, copy + ".boot"), initial.anchor, { mode: 0o600 });
      boot += 60;
      assert.equal(inspect(linux), "held");
      boot -= 60;
      assert.equal(inspect(linux), "live");
      assert.equal(inspect(() => ({ ...initial, process_start_ms: initial.process_start_ms + 10000 })), "stale");
      assert.equal(fs.existsSync(other), false);
      replace({ address: "http://localhost:65535" });
      assert.equal(inspect(() => null), "stale");
      for (const [platform, stamp, tolerance] of [["darwin", "Thu Jan  1 00:01:00 1970", 1000], ["win32", "60000", 1]]) {
        const result = processStartMs(42, { platform, probe() {}, exec: () => stamp });
        assert.equal(result.process_start_ms, 60000);
        assert.equal(result.tolerance, tolerance);
      }
      replace({});
      await new Promise(resolve => server.close(resolve));
      assert.deepEqual(await readdir(folder), [path.basename(other)]);
      const second = statusServer(registry, "127.0.0.1");
      await new Promise((resolve, reject) => second.once("listening", resolve).once("error", reject));
      const changed = path.join(folder, (await readdir(folder)).find(item => item !== path.basename(other)));
      fs.appendFileSync(changed, " ");
      await new Promise(resolve => second.close(resolve));
      assert.ok(fs.existsSync(changed));
    });
  });
}

export function testReadinessStalls() {
  test("runner: preclaim readiness stalls and lost response", async t => {
    const { boundedTurn } = await runnerTools(loadWiki).load("agent-adapters");
    const controller = new AbortController();
    const pending = boundedTurn(controller.signal, () => new Promise(() => {}));
    controller.abort();
    await assert.rejects(pending, /abort/i);
    await interrupted(t, "tick-move");
  });
}

export function testResumeCustody() {
  test("runner: preclaim resume and legacy custody", async t => {
    const { root, integration, grant, tick } = await turn(t);
    assert.throws(() => tick.assertLegacy(root, grant));
    for (const file of ["state.json", "sample/state.json", "old-wave-1.claim.json"]) {
      const target = path.join(root, file);
      assert.equal(integration.legacyEvidence(root, grant), false);
      await writeFile(target, "{}");
      assert.equal(integration.legacyEvidence(root, grant), true);
      await rm(target);
    }
    const cli = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train-runner.mjs", skills));
    for (const command of ["start", "resume"]) assert.throws(() =>
      run(process.execPath, [cli, command, "--records-root", root, "--json"]));
  });
}

export function testLiveDrain() {
  test("runner: live drain waits for exit and enforces polling deadlines", async t => {
    const { tick, slot } = await turn(t);
    const handle = { pid: 123, start: digest("process") };
    const proof = { pid: 123, code: 0, stopped: false };
    assert.equal(tick.supervisorExited(handle, null, () => null), false);
    assert.equal(tick.supervisorExited(handle, proof, () => handle), false);
    assert.equal(tick.supervisorExited(handle, proof, () => null), true);
    assert.equal(tick.sample(slot, Date.parse(slot.deadline_at) + 60000, slot.tick.elapsed + 120000).overdue, true);
  });
}

export function testHistoryPagination() {
  test("runner: live drain handles long publication history", async t => {
    const { custody } = await turn(t);
    const history = custody.pages(cursor => {
      const start = Number(cursor);
      return { totalCount: 5000, nodes: Array.from({ length: 100 }, (_, i) => ({ id: String(start + i) })),
        pageInfo: { hasNextPage: start !== 4900, endCursor: String(start + 100) } };
    });
    assert.equal(history.length, 5000);
    assert.throws(() => custody.pages(() => ({ totalCount: 2, nodes: [{ id: "same" }],
      pageInfo: { hasNextPage: true, endCursor: "again" } })));
  });
}

export function testPreclaimRecovery() {
  test("runner: preclaim recovery, lease, writer and challenge identity", async t => {
    const { root, tick, grant } = await turn(t);
    const lease = await tick.acquireTick(root);
    try {
      assert.equal(await tick.acquireTick(root), null);
      lease.verifyOwner();
      assert.throws(() => tick.assertLegacy(root, grant));
    } finally { await lease.release(); }
    assert.throws(lease.verifyOwner);
  });
}

export function testReviewRejection(groups) {
  const { load } = runnerTools(loadWiki);
  runnerCases("review rejection survives", groups, async (t, mode) => {
    const { adapter, execute } = await load("agent-adapters");
    const cwd = privateFixtureDirectory(await scratch(t));
    const settings = path.join(cwd, "settings.json");
    await writeFile(settings, "{}", { mode: 0o600 });
    const runtime = adapter(mode === "agy-protocol" ? "agy" : "claude", { qualified: true, readOnly: true,
      isolated: true, file: process.execPath, toolsDenied: true, commandsDenied: true, stdinVerified: true,
      settings, settingsDigest: digest("{}") }, (file, args, options) => {
      if (mode === "stdout-only") throw Object.assign(Error("Reviewer failed"), { stdout: "REQUEST_CHANGES", exitCode: 7 });
      if (mode === "agy-protocol") return '{"event":"result","response":"REQUEST_CHANGES"}';
      const padding = mode === "oversized" ? 17000 : 0;
      return execute(file, ["-e", 'console.log("REQUEST_CHANGES"+" ".repeat(' + padding + '));process.exitCode=7'], options);
    });
    const result = await runtime.invoke({ schema: "review", readOnly: true, cwd, timeout: 5000 });
    assert.equal(result.ok, false);
    assert.ok(result.rejection || result.stdout?.includes("REQUEST_CHANGES"));
  });
}

export function testAdapterCheckpoints() {
  test("runner: adapter checkpoints before spawn", async t => {
    const { wrapper, slot, readSlot, directory } = await turn(t);
    assert.equal(readSlot().state, "launching");
    wrapper.claimLaunch(directory, { launch_id: slot.launch_id, pid: process.pid });
    assert.throws(() => wrapper.claimLaunch(directory, { launch_id: slot.launch_id }));
    assert.equal(readSlot().attempts, 1);
    assert.equal(readSlot().spend, 1);
  });
}

export function testOfflineCustody() {
  test("runner: offline event recovery and retained leases", async t => {
    const { wrapper, slot, readSlot, directory, tick, root, here } = await turn(t);
    wrapper.claimLaunch(directory, { launch_id: slot.launch_id, pid: process.pid, start_token: "unknown" });
    await tick.reap(root, slot, here, "alpha");
    assert.ok(readSlot().tick.hold);
    assert.equal(readSlot().tick.consumed, false);
    assert.throws(() => wrapper.claimLaunch(directory, {}));
  });
}

function deadPid() {
  for (let pid = 2147483647; pid > 2147483600; pid--) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === "ESRCH") return pid;
    }
  }
  assert.fail("Cannot confirm an unused PID");
}

export function testRestartCustody() {
  test("runner: manual restart and patrol settlement", async t => {
    const { root, grant, integration, tick, wrapper, slot, directory, here, readSlot } = await turn(t);
    const manual = await tick.acquireTick(root);
    assert.equal(await tick.acquireTick(root), null);
    await manual.release();
    const owner = { ...here, launch_id: slot.launch_id, pid: deadPid(), start_token: digest("former process") };
    wrapper.claimLaunch(directory, owner);
    assert.throws(() => wrapper.claimLaunch(directory, { ...owner, pid: process.pid }));
    wrapper.save(path.join(directory, "result.json"), { ...owner, operation: slot.tick.operation,
      head: slot.head, wave_id: slot.wave_id, change_id: slot.change_id, planCommit: null, planDigest: null,
      code: 125, started: false, stopped: true, result: null });
    for (let restart = 0; restart < 2; restart++) {
      const patrol = await tick.acquireTick(root);
      try {
        await tick.reap(root, readSlot(), here, grant.project);
        assert.equal(readSlot().tick.consumed, true);
        assert.equal(readSlot().state, "exited");
        assert.equal(readSlot().spend, 1);
        assert.equal(readSlot().attempts, 1);
        assert.equal(readSlot().planCommit, null);
      } finally { await patrol.release(); }
    }
    const position = integration.tickPosition(root, grant, 2);
    assert.equal(position.current.wave_ordinal, 1);
    assert.equal(await integration.closeWave({ root, grant }, position.current), false);
    assert.deepEqual(integration.tickPosition(root, grant, 2), position);
  });
}

export function testParallelFailure() {
  test("runner: parallel failure replay retains the recorded failing peer and digest", async t => {
    const { tick, root, slot, custody, readSlot } = await turn(t);
    const other = { ...slot, change_id: "peer" };
    await mkdir(path.join(root, "peer"), { mode: 0o700 });
    custody.writeCheckpoint(root, other);
    tick.requestHold(root, "alpha", slot, "gate");
    const evidence = digest(JSON.stringify(readSlot()));
    assert.equal(custody.readCheckpoint(root, "slot", "peer").tick.hold, null);
    assert.equal(readSlot().tick.hold, "gate");
    assert.equal(digest(JSON.stringify(readSlot())), evidence);
  });
}

export function testSettlementBoundary() {
  runnerCases("terminal boundary", [["reject", "reject-repair"], ["double-stall", "recap"]], async (t, mode) => {
    const { root, wave, grant, integration } = await turn(t);
    assert.equal(await integration.closeWave({ root, grant }, wave), false);
    await interrupted(t, mode === "recap" ? "wave-recap" : "settlement", mode === "reject" ? "before" : "after");
  });
  runnerCases("uncertain write requires reconciliation for", [["codex-app-server", "codex", "codex-direct"]],
    async (t, adapter) => {
      const { root, wave, member, integration } = await turn(t);
      const ctx = { root, signal: AbortSignal.timeout(10000), host: { effect(request) {
        assert.equal(request.mode, "lookup");
        return { status: "unknown", id: request.id };
      } } };
      await assert.rejects(integration.reconcileEffect(ctx, wave, "fix", member, { adapter }, assert.fail));
      assert.deepEqual(wave.closeout, {});
    });
}

export function testBoundedRecovery(groups) {
  runnerCases("bounded recovery", groups, async (t, mode) => {
    const { root, slot, tick, here, readSlot } = await turn(t);
    if (["stop", "forbidden", "stall"].includes(mode)) {
      tick.requestHold(root, "alpha", slot, mode);
      assert.equal(readSlot().tick.hold, mode);
      assert.equal(readSlot().tick.consumed, false);
      return;
    }
    const repair = tick.intent(slot, slot.tick.operation, 1, 20000, here, true);
    assert.equal(repair.spend, 2);
    assert.throws(() => tick.intent(repair, repair.tick.operation, 1, 20000, here, true));
    if (mode === "exhaust") {
      const { selection } = await runnerTools(loadWiki).load("wave-train-runner");
      assert.throws(() => selection({ pipeline: { max_triage_attempts: 1 } }, "phase2-apply", 1, true, 2000), /exhausted/);
    }
  });
}

export function testCredentialLiterals() {
  test("runner: credential literals hold the sealed patch before dispatch", async t => {
    const { tick, member, slot, directory } = await turn(t);
    const worktree = await scratch(t);
    const git = (...args) => gitIn(worktree, ...args);
    git("init", "-qb", "change/sample");
    git("remote", "add", "origin", "https://github.com/team/demo.git");
    await writeFile(member.brief, "---\nchange_id: sample\nlane: now\nstage: brief\nscope_paths: src\n---\n");
    const commit = async text => {
      await writeFile(path.join(worktree, "src"), text);
      git("add", "src");
      git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture");
      return git("rev-parse", "HEAD");
    };
    const initial_head = await commit("base");
    const inspect = head => tick.inspectDiff({ ...member, worktree, initial_head }, { ...slot, head, planCommit: initial_head }, directory);
    for (const literal of ['const password = "synthetic"', 'api_key = "synthetic"', "Authorization: Bearer synthetic123"]) {
      const head = await commit(literal);
      assert.throws(() => inspect(head), error => /suspected secret/.test(error.message) && !error.message.includes("synthetic"));
      assert.deepEqual(await readdir(directory), []);
    }
    inspect(await commit("const password = process.env.TEST_VALUE"));
  });
}

export function testTerminalEvidence() {
  for (const mode of ["exhaustion", "gate", "driver", "repair", "lost", "uncertain"]) {
    test("runner: terminal evidence for " + mode, async t => {
      const operations = { gate: "run-gates", driver: "phase2-apply", repair: "review-fix" };
      const { root, wave, grant, integration, custody, slot, tick, member, readSlot, here } = await turn(t, operations[mode]);
      if (mode === "exhaustion") {
        assert.throws(() => integration.tickPosition(root, grant, 0));
      } else if (mode === "lost" || mode === "uncertain") {
        await tick.reap(root, slot, { ...here, boot_id: "unverified" }, "alpha");
        assert.ok(readSlot().tick.hold);
        assert.equal(readSlot().spend, slot.spend);
        if (mode === "lost") await interrupted(t, "settlement");
      } else {
        assert.equal(slot.tick.operation, operations[mode]);
        assert.throws(() => integration.reviewed(root, member, readSlot()));
      }
      assert.equal(await integration.closeWave({ root, grant }, wave), false);
      const terminal = digest(mode);
      custody.writeCheckpoint(root, { ...wave, closeout: { terminal } });
      assert.throws(() => integration.tickPosition(root, grant, 3));
      assert.equal(custody.readCheckpoint(root, "wave", wave.wave_id).closeout.terminal, terminal);
    });
  }
}

export function testClaimExtension() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  for (const initial of [false, true]) {
    test("runner: extension between claim and close, prior pin " + initial, async t => {
      const { scenario } = await runnerFixture(t);
      const { recordExtension } = await load("wave-train-extensions");
      const { site, directory, selected } = await scenario("extensions-" + initial);
      let pin;
      function extend(changeId) {
        pin = recordExtension({ directory, grant: selected, changeId, extendHours: 1, extendWaves: 1,
          expectedReceipt: pin, readAuthority: () => ({ authorized: true, revoked: false, grant_sha256: site.grant,
            change_id: changeId, directory, hours: 1, waves: 1, reference: "test", expires_at_ms: selected.expires_at_ms }) },
        site.grant).receipt;
      }
      if (initial) extend(exampleId);
      const { effectiveBounds } = await load("wave-train-extensions");
      const prior = pin;
      extend("extra-" + exampleId);
      assert.deepEqual(effectiveBounds(directory, selected, site.grant, prior).receipt, pin);
      assert.equal(pin.count, initial ? 2 : 1);
    });
  }
}

export function testTerminalRecap() {
  test("runner: terminal recap waits for parallel peers and marks only absent external inputs", async t => {
    const { member, wave, root, integration } = await turn(t);
    wave.members.push({ ...member, change_id: "peer" });
    assert.equal(await integration.closeWave({ root }, wave), false);
    assert.deepEqual(wave.closeout, {});
  });
  test("runner: terminal recap excludes the previous rejection when the correction gate fails", async t => {
    const { slot, custody } = await turn(t);
    slot.planCommit = slot.head;
    slot.planDigest = digest("plan");
    slot.gates = "awaiting";
    slot.review = { verdict: "findings" };
    assert.throws(() => custody.validateSlot(slot));
    slot.review = null;
    custody.validateSlot(slot);
  });
}

export function testRejectionDrains(modes) {
  for (const mode of modes) {
    test("runner: required rejection drains " + mode + " gate and always runs after hook", async t => {
      const { wrapper, directory, slot } = await turn(t);
      const events = [];
      const handle = { kind: "core", terminal: "t1", server: "fixture", space: "isolated", attempt: slot.launch_id };
      const host = { verifyContainment: () => true,
        runContained() { events.push("run"); return { code: 1, stopped: mode === "abort-error" }; },
        treeEmpty() { events.push("drain"); return true; } };
      const result = await wrapper.adapterWorkload(host, handle, "core", { directory, launch_id: slot.launch_id },
        async () => events.push("authorized"));
      assert.deepEqual(events, ["authorized", "run", "drain"]);
      assert.equal(result.code, 1);
    });
  }
}

export function testIntegrationDeadline() {
  test("runner: CI outlasts twenty polls, resumes its original deadline and records partial relay", async t => {
    const { slot, tick, root, wave, custody, readSlot, integration, member } = await turn(t);
    const deadline = slot.deadline_at;
    const pr = { state: "OPEN", head: slot.head, draft: false, merged: false, mergeable: "MERGEABLE", merge: "CLEAN",
      base: "a".repeat(40), unresolved: 0, review: "APPROVED", checks: [{ name: "unit", verdict: "RUNNING" }] };
    for (let i = 0; i < 21; i++) {
      const current = readSlot();
      const timing = tick.sample(current, Date.parse(current.last_tick_at) + 1000, current.tick.elapsed + 1000);
      assert.equal(timing.overdue, false);
      assert.throws(() => integration.cleanPull(pr, member, current.head));
      custody.writeCheckpoint(root, current);
      assert.equal(await integration.closeWave({ root }, wave), false);
    }
    assert.equal(readSlot().deadline_at, deadline);
    assert.equal(readSlot().spend, 1);
    pr.checks[0].verdict = "SUCCESS";
    assert.throws(() => integration.cleanPull(pr, member, "f".repeat(40)));
    integration.cleanPull(pr, member, readSlot().head);
    assert.deepEqual(custody.readCheckpoint(root, "wave", wave.wave_id).closeout, {});
    await interrupted(t, "relay");
  });
  test("runner: a dirty PR enters FIX immediately even with a missing webhook", async t => {
    const { integration, member, slot } = await turn(t);
    // Historical fixture name. A dirty PR now holds before any dispatch.
    assert.throws(() => integration.cleanPull({ state: "OPEN", head: slot.head, merged: false, draft: false,
      mergeable: "CONFLICTING", merge: "DIRTY" }, member, slot.head));
  });
}

export function testWebhookGrace() {
  test("runner: webhook grace is bounded by the CI deadline and stays expired on resume", async t => {
    const { slot, tick, root, custody, readSlot, directory } = await turn(t);
    const deadline = Date.parse(slot.deadline_at);
    const wake = deadline + 10000;
    assert.equal(tick.sample(slot, wake, slot.tick.elapsed + 5).overdue, false);
    assert.equal(slot.tick.grace, true);
    custody.writeCheckpoint(root, slot);
    const resumed = readSlot();
    assert.equal(Date.parse(resumed.deadline_at), deadline + 30000);
    assert.equal(tick.sample(resumed, wake + 65000, resumed.tick.elapsed + 1).overdue, true);
    custody.writeCheckpoint(root, resumed);
    const expired = readSlot();
    const rollback = tick.sample(expired, deadline, expired.tick.elapsed + 10);
    assert.equal(rollback.rollback, true);
    assert.equal(rollback.overdue, true);
    assert.equal(expired.deadline_at, resumed.deadline_at);
    assert.equal(expired.attempts, 1);
    assert.deepEqual(await readdir(directory), []);
  });
}

export function testCorrectionRounds(limits) {
  for (const rounds of limits) {
    test("runner: external correction with " + rounds + " allowed rounds", async t => {
      const { load, runnerFixture } = runnerTools(loadWiki);
      const { pipeline } = await runnerFixture(t);
      const { selection } = await load("wave-train-runner");
      pipeline.max_review_rounds = rounds;
      const policy = { pipeline, pin: {} };
      assert.equal(selection(policy, "review-fix", 0, false, 5000).timeout_ms, 5000);
      assert.throws(() => selection(policy, "review-fix", rounds, false, 5000), /Review rounds exhausted/);
    });
  }
}

export function testEffectReconciliation(stage) {
  test("runner: reconcile pre-call, lost acknowledgement and unknown outcomes during " + stage, async t => {
    const effects = stage === "execution" ? ["push", "create-pr", "merge", "contribute", "retire-timers"] :
      ["archive", "brief-ship", "wave-recap", "pitfalls", "relay"];
    for (const op of effects) for (const point of ["before", "after"]) await interrupted(t, op, point);
  });
}

export function testWaveTrainLifecycle(loadWiki) {
  const { loadTrain } = runnerTools(loadWiki);
  async function lifecycleProcesses(t) {
    const { spawn } = await import("node:child_process");
    const { createInterface } = await import("node:readline");
    const { grantDigest } = await loadTrain();
    const directory = privateFixtureDirectory(await scratch(t));
    const { vault } = await repoPair(t);
    const script = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
    const operator = generateKeyPairSync("ed25519");
    const { waveSettlementBytes } = await loadTrain();
    const grant = { schema_version: 1, grant_id: "rotate", project: "wiki", issued_at_ms: Date.now() - 1000,
      recovery_public_key: operator.publicKey.export({ type: "spki", format: "der" }).toString("base64"),
      expires_at_ms: Date.now() + 7200000, max_waves: 3, max_wall_hours: 1, pause_file: "wave-train.pause",
      auto_promote_loop_improvements: false };
    const save = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value), { mode: 0o600 });
    save("grant.json", grant);
    save("handover.json", { grant_sha256: grantDigest(grant), planned: [exampleId] });
    const args = ["--claim-dir", directory, "--records-root", directory, "--change-id", exampleId,
      "--project", grant.project, "--handover", path.join(directory, "handover.json")];
    async function launch(command, extra = [], mode = "live") {
      const child = spawn(process.execPath, [script, command, ...args, ...extra], {
        stdio: ["ignore", "pipe", "pipe", "pipe"], timeout: 25000, env: { ...process.env, RECORDS_ROOT: directory },
      });
      const pipe = child.stdio[3];
      // A refused or timed-out probe may close before the parent finishes writing.
      pipe.on("error", () => {});
      let stdout = "", stderr = "";
      child.stdout.on("data", data => stdout += data);
      child.stderr.on("data", data => stderr += data);
      const requests = createInterface({ input: pipe });
      requests.on("error", () => requests.close());
      requests.on("line", line => {
        if (mode === "silent") return;
        if (mode === "closed") return pipe.end();
        if (mode === "partial") return pipe.write("{");
        if (mode === "empty") return pipe.write("\n");
        if (mode === "trailing") return pipe.write("{}\nextra");
        if (mode === "overflow") return pipe.write("x".repeat(16384) + "\n");
        if (mode === "invalid-utf8") return pipe.write(Buffer.from([0xff, 10]));
        const response = { ...JSON.parse(line), adapter: "herdr", revoked: false, phase_authority: true,
          live_scope_verified: true, adapter_qualified: true, goal_drift: false, scope_drift: false,
          invariant_drift: false, ci_failure: false, security_finding: false, native_operation_verified: true,
          evidence_verified: true, wiki_write_authority: true, root: vault };
        if (mode === "stale") response.nonce = "replayed";
        pipe.write(JSON.stringify(response) + "\n");
      });
      const code = await new Promise((resolve, reject) => child.on("error", reject).on("close", resolve));
      assert.notEqual(code, null, "must fail closed without external termination");
      assert.doesNotMatch(stdout + stderr, /PRIVATE KEY|\.pk8|settlement_public_key/);
      if (code !== 0) throw new Error(stderr);
      return JSON.parse(stdout);
    }
    await Promise.all(["silent", "partial", "closed", "stale", "empty", "trailing", "overflow"].map(async mode => {
      const start = Date.now();
      await assert.rejects(launch("claim-wave", [], mode), /Live authority/);
      if (["silent", "partial"].includes(mode)) assert.ok(Date.now() - start >= 4900);
    }));
    await assert.rejects(launch("claim-wave", [], "invalid-utf8"), /Invalid live authority response/);
    assert.equal(await exists(path.join(directory, "rotate-wave-1.claim.json")), false);
    const claimed = await launch("claim-wave");
    const claim = JSON.parse(await read(directory, "rotate-wave-1.claim.json"));
    assert.deepEqual(claimed, { wave: 1, claim_id: claim.claim_id });
    const keys = path.join(directory, "keys");
    const file = path.join(keys, (await readdir(keys)).find(name => name.endsWith(".pk8")));
    const original = await readFile(file);
    const folder = path.join(directory, "rotate-wave-1");
    await mkdir(folder, { mode: 0o700 });
    const evidence = { project: grant.project, claim_id: claim.claim_id, grant_sha256: grantDigest(grant), wave: 1,
      adapter: "herdr", outcome: "never_launched", handover_sha256: claim.handover_sha256,
      no_pending_launch_verified: true, shipments: [], unshipped: { [exampleId]: "Dispatch was cancelled before launch." } };
    save("rotate-wave-1/launch.json", evidence);
    const recap = emptyRecap(claim, { ...evidence, evidence_sha256: digest(JSON.stringify(evidence)) });
    const close = () => launch("close-wave", ["--wave", "1", "--claim-id", claim.claim_id, "--root", vault,
      "--launch-evidence", path.join(folder, "launch.json"), "--recap", path.join(folder, "proposed.json")]);
    for (const invalid of [{ answers: { ...recap.answers, 7: "TODO" } },
      { roi: { ...recap.roi, evidence_sha256: digest("unbound") } }, { drift: { ...recap.drift, rationale: "" } }]) {
      save("rotate-wave-1/proposed.json", { ...recap, ...invalid });
      await assert.rejects(close(), /recap/);
    }
    save("rotate-wave-1/proposed.json", recap);
    if (process.platform !== "win32") {
      fs.chmodSync(file, 0o640);
      await assert.rejects(close(), /claimant key permissions/);
      fs.chmodSync(file, 0o600);
    }
    await rm(file);
    await assert.rejects(close(), /claimant key/);
    await writeFile(file, generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }), { mode: 0o600 });
    await assert.rejects(close(), /claimant key/);
    await writeFile(file, original);
    save("rotate-wave-1/launch.json", { ...evidence, claim_id: "wrong" });
    await assert.rejects(close(), /mismatch/);
    save("rotate-wave-1/launch.json", evidence);
    assert.equal(await exists(folder + ".settled.json"), false);
    assert.equal((await close()).status, "settled");
    assert.equal(await exists(file), false);
    assert.equal((await close()).status, "settled");
    boot((await loadWiki("scaffold")).initVault, vault);
    gitIn(vault, "config", "user.name", "Wiki test");
    gitIn(vault, "config", "user.email", "wiki@example.com");
    await write(vault, "projects/wiki/briefs/now/" + exampleId + ".md", markdown({ body: "# Brief\n", data: {
      type: "brief", project: "wiki", lane: "now", change_id: exampleId, slug: "pin-note",
      title: "Pin note", scope_specs: "none", status: "active", updated: date, depends_on: "none" } }));
    gitIn(vault, "add", ".");
    commitFixture(vault);
    save("handover.json", { grant_sha256: grantDigest(grant), planned: [exampleId], previous: 1 });
    const second = await launch("claim-wave");
    const next = JSON.parse(await read(directory, "rotate-wave-2.claim.json"));
    const home = path.join(directory, "rotate-wave-2");
    await mkdir(home, { mode: 0o700 });
    const candidate = "c".repeat(40);
    const commit = "d".repeat(40);
    const review = { project: grant.project, change_id: exampleId, integrated: commit,
      verification: { head: candidate, passed: true }, review: { head: candidate, verdict: "APPROVE", independent: true } };
    const receipt = digest(JSON.stringify(review));
    const native = { project: grant.project, claim_id: next.claim_id, grant_sha256: grantDigest(grant), wave: 2,
      adapter: next.adapter, outcome: "launched", handover_sha256: next.handover_sha256,
      prior_session: "one", successor_session: "two", native_session_verified: true, fresh_session_verified: true,
      shipments: [{ change_id: exampleId, candidate, commit, receipt, summary: "Integrated change" }] };
    save("rotate-wave-2/launch.json", native);
    const friction = { schema_version: 1, project: grant.project, wave_id: "second", complete: true, events: [] };
    const verification = { schema_version: 1, project: grant.project, wave_id: "second", date, state: "completed",
      shipped_change_ids: [exampleId], friction_log: { source: "friction.json", sha256: digest(JSON.stringify(friction)) } };
    save("rotate-wave-2/verification.json", verification);
    const drift = { scope: "shipped", requests: [], findings: [], complete: true };
    const proposed = { ...emptyRecap(next, { ...native, evidence_sha256: digest(JSON.stringify(native)) }),
      shipment_count: 1, shipped_ids: [exampleId], shipment_receipts: [receipt],
      drift: { status: "complete", rationale: "No capability was changed.", evidence_sha256: digest(JSON.stringify(drift) + "\n") } };
    save("rotate-wave-2/proposed.json", proposed);
    const recover = ["--recovery-signature", path.join(directory, "recovery.json")];
    const finish = () => launch("close-wave", ["--wave", "2", "--claim-id", second.claim_id, "--root", vault,
      "--launch-evidence", path.join(home, "launch.json"), "--recap", path.join(home, "proposed.json"), ...recover]);
    const signRecovery = (claim, launch, recap) => sign(null, waveSettlementBytes(claim, { ...launch,
      evidence_sha256: digest(JSON.stringify(launch)), recap_sha256: digest(JSON.stringify(recap)) }),
    operator.privateKey).toString("base64");
    const signature = signRecovery(next, native, proposed);
    const lost = path.join(keys, (await readdir(keys)).find(name => name.endsWith(".pk8")));
    await rm(lost);
    await writeFile(lost + ".json", JSON.stringify({ changeId: "wrong" }));
    await assert.rejects(finish(), /mismatch/);
    await rm(lost + ".json");
    const before = gitIn(vault, "rev-parse", "HEAD");
    save("rotate-wave-2/" + exampleId + ".json", { ...review, review: { ...review.review, independent: false } });
    await assert.rejects(finish(), /Unverified/);
    assert.equal(gitIn(vault, "rev-parse", "HEAD"), before);
    save("rotate-wave-2/" + exampleId + ".json", review);
    save("recovery.json", { signature: signature.slice(0, -2) });
    await assert.rejects(finish(), /Invalid operator recovery signature/);
    assert.equal(gitIn(vault, "rev-parse", "HEAD"), before);
    save("recovery.json", { signature });
    await assert.rejects(finish(), /Incomplete wave audit/);
    assert.equal(await exists(home + ".settled.json"), false);
    save("rotate-wave-2/friction.json", friction);
    assert.equal((await finish()).status, "settled");
    await writeFile(lost, "corrupt", { mode: 0o640 });
    assert.equal((await finish()).status, "settled");
    assert.equal(await exists(lost), false);
    save("handover.json", { grant_sha256: grantDigest(grant), planned: [exampleId], previous: 2 });
    await launch("claim-wave");
    const old = JSON.parse(await read(directory, "rotate-wave-3.claim.json"));
    old.schema_version = 1;
    delete old.settlement_public_key;
    save("rotate-wave-3.claim.json", old);
    const third = path.join(directory, "rotate-wave-3");
    await mkdir(third, { mode: 0o700 });
    const empty = { ...evidence, wave: 3, claim_id: old.claim_id, handover_sha256: old.handover_sha256 };
    const summary = emptyRecap(old, { ...empty, evidence_sha256: digest(JSON.stringify(empty)) });
    save("rotate-wave-3/launch.json", empty);
    save("rotate-wave-3/proposed.json", summary);
    save("recovery.json", { signature: signRecovery(old, empty, summary) });
    assert.equal((await launch("close-wave", ["--wave", "3", "--claim-id", old.claim_id, "--root", vault,
      "--launch-evidence", path.join(third, "launch.json"), "--recap", path.join(third, "proposed.json"),
      ...recover])).status, "settled");
    assert.equal(gitIn(vault, "rev-list", "--count", before + "..HEAD"), "1");
    assert.equal(gitIn(vault, "status", "--short"), "");
    assert.deepEqual(JSON.parse(await read(folder, "recap.json")), recap);
  }

  test("short Wave-Train requests require explicit entry and reject ambiguous bounds", async (t) => {
    await t.test("native claim, bounded live pipe and close across rotation", lifecycleProcesses);
    const { parseWaveTrainRequest, parseSupervisorRequest } = await loadTrain();
    for (const command of ["next", "revisit"]) await t.test(command + " validates the project without creating records or selecting a train", async t => {
      const cwd = await scratch(t);
      await write(cwd, "hot.md", "Keep this handover unchanged.\n");
      const before = await snapshotFiles(cwd);
      const script = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
      const validate = (...args) => run(process.execPath, [script, ...args], {
        cwd, env: { ...process.env, RECORDS_ROOT: cwd },
      });
      for (const project of [null, "alpha-2", "wiki"]) {
        const args = project ? [command, project] : [command];
        const expected = { command, project, readOnly: true };
        assert.deepEqual(parseSupervisorRequest(args), expected);
        assert.deepEqual(JSON.parse(validate(...args)), expected);
        assert.throws(() => parseWaveTrainRequest(args), /explicit wave-train/);
      }
      for (const tokens of [["alpha", "beta"], ["alpha", "max-waves=1"], ["--help"], ["auto-promote=true"],
        ["../alpha"], ["Alpha"], [""], ["a b"], ["a\n"], ["alpha-"], ["a--b"], ["a".repeat(101)]]) {
        assert.throws(() => validate(command, ...tokens),
          error => error.status === 1 && error.stdout === "" && error.stderr.includes("Usage: " + command + " [<project>]"));
      }
      assert.throws(() => parseSupervisorRequest([command, null]), /Usage:/);
      assert.deepEqual(await readdir(cwd), ["hot.md"]);
      assert.deepEqual(await snapshotFiles(cwd), before);
    });
    const defaults = { project: null, max_waves: 3, max_wall_hours: 6, pause_file: "wave-train.pause",
      auto_promote_loop_improvements: true };
    assert.deepEqual(parseWaveTrainRequest(["wave-train"]), defaults);
    assert.deepEqual(parseWaveTrainRequest(["wave-train", "alpha"]), { ...defaults, project: "alpha" });
    assert.deepEqual(parseWaveTrainRequest(["wave-train", "beta", "auto-promote=false", "max-waves=2", "max-wall-hours=1.5"]),
      { ...defaults, project: "beta", max_waves: 2, max_wall_hours: 1.5, auto_promote_loop_improvements: false });
    assert.deepEqual(parseWaveTrainRequest(["wave-train", "max-waves=1", "auto-promote=true"]), { ...defaults, max_waves: 1 });
    assert.equal(parseWaveTrainRequest(["wave-train", "max-wall-hours=1.001"]).max_wall_hours, 1.001);
    assert.equal(parseWaveTrainRequest(["wave-train", "max-wall-hours=0.000002500"]).max_wall_hours, 0.0000025);
    assert.throws(() => parseWaveTrainRequest([]), /explicit wave-train/);
    const cli = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
    assert.deepEqual(JSON.parse(run(process.execPath, [cli, "wave-train"])), defaults);
    assert.throws(() => run(process.execPath, [cli]), /explicit wave-train/);
    assert.throws(() => run(process.execPath, [cli, "wave-train", "auto-promote=flase"]),
      (error) => error.stdout === "" && /Invalid auto-promote/.test(error.stderr));
    const rejected = [
      ["auto-promote=flase"], ["auto-promote=TRUE"], ["auto-promote=false=true"], ["auto-promote=true\n"],
      ["max-waves=0"], ["max-waves=1.5"], ["max-waves=9007199254740992"], ["max-wall-hours=Infinity"],
      ["max-wall-hours=0.000000001"], ["max-wall-hours=1.0000000000000001"], ["max-wall-hours=0.0000001"],
      ["max-wall-hours=-1"], ["max-wall-hours="], ["pause-file=elsewhere"],
      ["max-waves=2", "max-waves=2"], ["auto-promote=false", "auto-promote=true"],
      ["max-waves=2", "--max-waves=3"], ["alpha", "beta"], ["max-waves=2", "alpha"],
    ];
    for (const args of rejected) assert.throws(() => parseWaveTrainRequest(["wave-train", ...args]), /Wave-Train|Invalid/);
  });

  test("Wave-Train request bounds cannot assert live capability status or confer relay authority", async (t) => {
    const cwd = await scratch(t);
    const cli = fileURLToPath(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));
    const request = (...args) => run(process.execPath, [cli, "wave-train", "alpha", ...args],
      { cwd, env: { ...process.env, RECORDS_ROOT: cwd } });
    const before = await snapshotFiles(cwd);
    for (const waves of [1, 2]) {
      assert.deepEqual(JSON.parse(request(`max-waves=${waves}`, "auto-promote=false")), {
        project: "alpha", max_waves: waves, max_wall_hours: 6, pause_file: "wave-train.pause",
        auto_promote_loop_improvements: false,
      });
    }
    for (const override of ["continuous=on", "auto_recap=off", "upstream_feedback_relay=on"]) {
      assert.throws(() => request(override), error => error.status === 1 && error.stdout === "");
    }
    assert.deepEqual(await snapshotFiles(cwd), before);
  });

  test("short Wave-Train CLI runs through a symlinked package directory", async (t) => {
    const root = await scratch(t);
    const installed = path.join(root, "release-train-supervisor");
    await symlink(fileURLToPath(new URL("release-train-supervisor/", skills)), installed, "junction");
    const cli = path.join(installed, "scripts", "wave-train.mjs");
    const request = JSON.parse(run(process.execPath, [cli, "wave-train", "alpha", "max-waves=2"]));
    assert.equal(request.project, "alpha");
    assert.equal(request.max_waves, 2);
    assert.throws(() => run(process.execPath, [cli, "wave-train", "auto-promote=flase"]),
      (error) => error.status === 1 && error.stdout === "" && /Invalid auto-promote/.test(error.stderr));
  });

  async function trainFixture(t, settings = {}) {
    const directory = privateFixtureDirectory(await scratch(t));
    const train = await loadTrain();
    const grant = { schema_version: 1, grant_id: "train-one", project: "alpha", issued_at_ms: 1000,
      expires_at_ms: 7_200_000, max_waves: 2, max_wall_hours: 1, pause_file: "pause-train-one",
      auto_promote_loop_improvements: false, ...settings };
    const proposal = (wave, adapter = "herdr") => {
      const handoverSha256 = digest(`handover for wave ${wave}`);
      const live = { grant_sha256: train.grantDigest(grant), revoked: false, phase_authority: true,
        live_scope_verified: true, handover_sha256: handoverSha256, adapter, adapter_qualified: true,
        goal_drift: false, scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false };
      return { live, input: { directory, grant, handoverSha256, readLive: () => live, clock: () => 2000,
        settlementKey:generateKeyPairSync("ed25519").privateKey } };
    };
    return { ...train, directory, grant, proposal,
      settleWave: input => train.settleWave({ ...input, settlement: retainRecap(input) }) };
  }

  test("Wave-Train claims stop at the exact decimal wall-time deadline", async (t) => {
    const { parseWaveTrainRequest } = await loadTrain();
    const request = parseWaveTrainRequest(["wave-train", "max-wall-hours=1.001"]);
    const { claimWave, directory, grant, proposal } = await trainFixture(t, {
      max_wall_hours: request.max_wall_hours, pause_file: request.pause_file,
    });
    const { input } = proposal(1);
    const deadline = grant.issued_at_ms + 3_603_600;
    assert.throws(() => claimWave({ ...input, clock: () => deadline }), /outside its time bounds/);
    assert.deepEqual(await readdir(directory), []);
    assert.equal(claimWave({ ...input, clock: () => deadline - 1 }).wave, 1);
  });

  test("legacy Wave-Train grants retain the wall deadline for a numeric fraction of an hour", async (t) => {
    const { claimWave, grant, proposal } = await trainFixture(t, { max_wall_hours: 1 / 60 });
    const { input } = proposal(1);
    const deadline = grant.issued_at_ms + 60_000;
    assert.throws(() => claimWave({ ...input, clock: () => deadline }), /outside its time bounds/);
    assert.equal(claimWave({ ...input, clock: () => deadline - 1 }).wave, 1);
  });

  test("Wave-Train stops for missing authority, pause, expiry and every governance stop", async (t) => {
    const { claimWave, directory, grant, proposal } = await trainFixture(t);
    const { input, live } = proposal(1);
    assert.throws(() => claimWave({ ...input, grant: undefined }), /invalid Wave-Train grant/);
    for (const invalid of [{ max_waves: 0 }, { max_wall_hours: Infinity }, { pause_file: "../pause" },
      { auto_promote_loop_improvements: "false" }]) {
      assert.throws(() => claimWave({ ...input, grant: { ...grant, ...invalid } }), /invalid Wave-Train grant/);
    }
    for (const clock of [() => 999, () => 3_601_000, () => grant.expires_at_ms]) {
      assert.throws(() => claimWave({ ...input, clock }), /outside its time bounds/);
    }
    const pause = path.join(directory, grant.pause_file);
    await writeFile(pause, "paused");
    assert.throws(() => claimWave(input), /paused/);
    await rm(pause);
    await symlink(path.join(directory, "nowhere"), pause);
    assert.throws(() => claimWave(input), /paused/);
    await rm(pause);
    for (const stop of [{ revoked: true }, { phase_authority: false }, { live_scope_verified: false },
      { grant_sha256: digest("different grant") }, { handover_sha256: digest("bad handover") },
      { adapter_qualified: false }, { adapter: "unknown" }, ...["goal_drift", "scope_drift", "invariant_drift",
        "ci_failure", "security_finding"].map((key) => ({ [key]: true }))]) {
      assert.throws(() => claimWave({ ...input, readLive: () => ({ ...live, ...stop }) }), /live authority or safety/);
    }
    assert.deepEqual(await readdir(directory), []);
    let readCount = 0;
    assert.throws(() => claimWave({ ...input, readLive: () => {
      if (++readCount === 3) writeFileSync(pause, "paused");
      return live;
    } }), /paused/);
    await rm(pause);
    assert.throws(() => claimWave(input), /Unresolved wave claim/);
  });

  test("Wave-Train refuses to publish a claim without a retained claimant key or prebound recovery key", async (t) => {
    const { claimWave, directory, grant, proposal } = await trainFixture(t);
    assert.equal(grant.recovery_public_key, undefined);
    const { input } = proposal(1);
    assert.throws(() => claimWave({ ...input, settlementKey: undefined }), /requires a retained claimant key or a prebound operator recovery key/);
    assert.deepEqual(await readdir(directory), []);
  });

  test("short-entry pause basename retains grant confinement and fail-closed checks", async (t) => {
    const { claimWave, directory, grant, proposal } = await trainFixture(t, { pause_file: "wave-train.pause" });
    const { input } = proposal(1);
    for (const pause_file of ["../wave-train.pause", "elsewhere/wave-train.pause", "wave-train.pause-old"]) {
      assert.throws(() => claimWave({ ...input, grant: { ...grant, pause_file } }), /invalid Wave-Train grant/);
    }
    const pause = path.join(directory, grant.pause_file);
    for (const create of [() => writeFile(pause, "paused"), () => mkdir(pause),
      () => symlink(path.join(directory, "missing"), pause)]) {
      await create();
      assert.throws(() => claimWave(input), /paused/);
      assert.deepEqual(await readdir(directory), [grant.pause_file]);
      await removeScratch(pause);
    }
    assert.equal(claimWave(input).wave, 1);
  });

  test("exclusive final-wave claim survives interleaved contenders and lost acknowledgement", async (t) => {
    const { claimWave, settleWave, directory, grant, proposal } = await trainFixture(t, { max_waves: 1 });
    const first = proposal(1);
    const contender = proposal(1, "orca");
    let reads = 0;
    let winner;
    // Both attempts reach the final wave with an empty inventory before either publishes.
    assert.throws(() => claimWave({ ...first.input, readLive: () => {
      if (++reads === 2) winner = claimWave(contender.input);
      return first.live;
    } }), { code: "EEXIST" });
    assert.equal(winner.wave, 1);
    assert.deepEqual(await readdir(directory), ["train-one-wave-1.claim.json"]);
    assert.equal(JSON.parse(await read(directory, "train-one-wave-1.claim.json")).claim_id, winner.claim_id);
    assert.throws(() => claimWave(proposal(2).input), /Unresolved wave claim/);
    const settlement = { claim_id: winner.claim_id, outcome: "launched", evidence_sha256: digest("native readback"),
      native_session_verified: true, fresh_session_verified: true, prior_session: "prior",
      successor_session: "fresh", handover_sha256: winner.handover_sha256 };
    const publicClaim=JSON.parse(await read(directory,"train-one-wave-1.claim.json"));
    const keyless={...settlement,claim_id:publicClaim.claim_id,handover_sha256:publicClaim.handover_sha256};
    assert.throws(() => settleWave({directory,grant,wave:1,settlement:keyless}),/winning claimant credential/);
    assert.equal(await exists(path.join(directory,"train-one-wave-1.settled.json")),false);
    assert.throws(() => settleWave({ directory, grant, wave: 1, settlement, settlementKey:generateKeyPairSync("ed25519").privateKey }),
      /winning claimant credential/);
    assert.equal(JSON.parse(await read(directory,"train-one-wave-1.claim.json")).settlementKey,undefined);
    assert.throws(() => settleWave({ directory, grant, wave: 1, settlement: { ...settlement, fresh_session_verified: false } }),
      /lacks verified launch evidence/);
    const settle = () => settleWave({ directory, grant, wave: 1, settlement, settlementKey:winner.settlementKey });
    settle();
    settle();
    assert.throws(() => claimWave(proposal(2).input), /exhausted/);
  });

  test("operator recovery signs the exact wave and outcome after the claimant key is lost", async (t) => {
    const operator = generateKeyPairSync("ed25519");
    const { claimWave, settleWave, directory, grant, proposal } = await trainFixture(t, {
      recovery_public_key:operator.publicKey.export({type:"spki",format:"der"}).toString("base64"),
    });
    const { waveSettlementBytes } = await import(new URL("release-train-supervisor/scripts/wave-train.mjs",skills));
    claimWave({...proposal(1).input,settlementKey:undefined});
    const claim=JSON.parse(await read(directory,"train-one-wave-1.claim.json"));
    const settlement={claim_id:claim.claim_id,outcome:"never_launched",evidence_sha256:digest("recovered"),no_pending_launch_verified:true};
    Object.assign(settlement,retainRecap({directory,grant,wave:1,settlement}));
    const recoverySignature=sign(null,waveSettlementBytes(claim,settlement),operator.privateKey).toString("base64");
    assert.throws(()=>settleWave({directory,grant,wave:1,settlement:{...settlement,evidence_sha256:digest("different")},recoverySignature}),/signed operator recovery/);
    settleWave({directory,grant,wave:1,settlement,recoverySignature});
    assert.equal(claimWave(proposal(2).input).wave,2);
  });

  test("wave claim refuses a symlinked sync directory", { skip: process.platform === "win32" }, async (t) => {
    const { claimWave, directory, proposal } = await trainFixture(t);
    const { input } = proposal(1);
    const moved = directory + "-moved";
    const { fsyncSync } = fs;
    let swapped = false;
    const sync = t.mock.method(fs, "fsyncSync", fd => {
      fsyncSync(fd);
      if (!swapped && fstatSync(fd).isDirectory() && fs.existsSync(path.join(directory, "train-one-wave-1.claim.json"))) {
        fs.renameSync(directory, moved);
        fs.symlinkSync(moved, directory);
        swapped = true;
      }
    });
    syncBuiltinESMExports();
    try {
      assert.throws(() => claimWave(input), /Expected a canonical wave directory/);
    } finally {
      sync.mock.restore();
      syncBuiltinESMExports();
      if (swapped) {
        fs.unlinkSync(directory);
        fs.renameSync(moved, directory);
      }
    }
  });

  for (const field of ["dev", "ino"]) {
    test(`wave claim rejects a directory ${field} mismatch after open`, { skip: process.platform === "win32" }, async t => {
      const { claimWave, proposal } = await trainFixture(t);
      const { input } = proposal(1);
      const original = fs.fstatSync;
      const stat = t.mock.method(fs, "fstatSync", (...args) => {
        const opened = original(...args);
        if (opened.isDirectory()) opened[field] = -1;
        return opened;
      });
      syncBuiltinESMExports();
      try {
        assert.throws(() => claimWave(input), { message: "Wave directory changed before sync" });
      } finally {
        stat.mock.restore();
        syncBuiltinESMExports();
      }
    });
  }

  test("wave claim preserves its published identity across a POSIX directory sync failure", { skip: process.platform === "win32" }, async (t) => {
    const { claimWave, settleWave, directory, grant, proposal } = await trainFixture(t);
    const { fsyncSync } = fs;
    const sync = t.mock.method(fs, "fsyncSync", (fd) => {
      if (fstatSync(fd).isDirectory()) throw Object.assign(new Error("Fixture directory sync failed"), { code: "EIO" });
      return fsyncSync(fd);
    });
    syncBuiltinESMExports();
    const { input } = proposal(1);
    try {
      assert.throws(() => claimWave(input), /Fixture directory sync failed/);
    } finally {
      sync.mock.restore();
      syncBuiltinESMExports();
    }
    const record = JSON.parse(await read(directory, "train-one-wave-1.claim.json"));
    assert.match(record.claim_id, /^[0-9a-f-]{36}$/);
    assert.throws(() => claimWave(input), /Unresolved wave claim/);
    assert.deepEqual(JSON.parse(await read(directory, "train-one-wave-1.claim.json")), record);
    settleWave({directory,grant,wave:1,settlementKey:input.settlementKey,
      settlement:{claim_id:record.claim_id,outcome:"never_launched",evidence_sha256:digest("no native launch"),no_pending_launch_verified:true}});
    assert.equal(claimWave(proposal(2).input).wave,2);
  });

  test("wave claim rejects orphaned settlements, gaps and a newly occupied slot", async (t) => {
    const { claimWave, settleWave, directory, grant, proposal } = await trainFixture(t);
    const claim = claimWave(proposal(1).input);
    settleWave({ directory, grant, wave: 1, settlementKey:claim.settlementKey, settlement: { claim_id: claim.claim_id,
      outcome: "never_launched", evidence_sha256: digest("settlement"), no_pending_launch_verified: true } });
    const slot = path.join(directory, "train-one-wave-1.claim.json");
    const original = await readFile(slot);
    await rm(slot);
    assert.throws(() => claimWave(proposal(2).input), /settlement has no matching claim/);
    assert.equal(await exists(slot), false);
    await rm(path.join(directory, "train-one-wave-1.settled.json"));
    const later = path.join(directory, "train-one-wave-2.claim.json");
    await writeFile(later, original);
    assert.throws(() => claimWave(proposal(1).input), /not contiguous/);
    await rm(later);
    const { input, live } = proposal(1);
    let reads = 0;
    assert.throws(() => claimWave({ ...input, readLive: () => {
      if (++reads === 2) writeFileSync(path.join(directory, "train-one-wave-1.settled.json"), "{}");
      return live;
    } }), /settlement slot is already occupied/);
    assert.equal(await exists(slot), false);
  });

  test("exact grant IDs isolate overlapping claim namespaces in one directory", async (t) => {
    const { claimWave, settleWave, grantDigest, directory, grant, proposal } = await trainFixture(t, { grant_id: "train-wave" });
    const east = { ...grant, grant_id: "train-wave-east", pause_file: "pause-train-wave-east" };
    const overlapping = { ...grant, grant_id: "train-wave-wave-east", pause_file: "pause-train-wave-wave-east" };
    const { input, live } = proposal(1);
    const claimFor = (other) => claimWave({ ...input, grant: other, readLive: () => ({ ...live, grant_sha256: grantDigest(other) }) });
    const eastClaim = claimFor(east);
    assert.equal(claimFor(overlapping).wave, 1);
    const westClaim = claimWave(input);
    assert.equal(eastClaim.wave, 1);
    assert.equal(westClaim.wave, 1);
    assert.notEqual(westClaim.claim_id, eastClaim.claim_id);
    settleWave({ directory, grant, wave: 1, settlementKey:westClaim.settlementKey, settlement: { claim_id: westClaim.claim_id,
      outcome: "never_launched", evidence_sha256: digest("west"), no_pending_launch_verified: true } });
    assert.equal(claimWave(proposal(2).input).wave, 2);
  });

  test("identical settlement retry syncs the directory and propagates sync failures", async (t) => {
    const { claimWave, settleWave, directory, grant, proposal } = await trainFixture(t);
    const claim = claimWave(proposal(1).input);
    const settlement = { claim_id: claim.claim_id, outcome: "never_launched",
      evidence_sha256: digest("verified never launched"), no_pending_launch_verified: true };
    const settle = () => settleWave({ directory, grant, wave: 1, settlement, settlementKey:claim.settlementKey });
    const originalSync = fs.fsyncSync;
    let calls = 0;
    fs.fsyncSync = (fd) => {
      if (fstatSync(fd).isDirectory() && ++calls <= 2) throw Object.assign(new Error("interrupted directory sync"), { code: "EIO" });
      return originalSync(fd);
    };
    syncBuiltinESMExports();
    try {
      if (process.platform === "win32") {
        settle();
        const published = await read(directory,"train-one-wave-1.settled.json");
        settle();
        assert.equal(await read(directory,"train-one-wave-1.settled.json"),published);
        assert.equal(JSON.parse(published).claim_id,claim.claim_id);
        assert.equal(calls,0);
        return;
      }
      assert.throws(settle, /interrupted directory sync/);
      assert.equal(await exists(path.join(directory, "train-one-wave-1.settled.json")), true);
      assert.throws(settle, /interrupted directory sync/);
      settle();
      assert.equal(calls, 3);
    } finally {
      fs.fsyncSync = originalSync;
      syncBuiltinESMExports();
    }
  });

  test("Wave-Train rotation binds fresh Herdr, Orca and Antigravity conversations and gates promotion", async (t) => {
    const { claimWave, settleWave, promotionDisposition, directory, grant, proposal } = await trainFixture(t, { max_waves: 3 });
    const guide = await readFile(new URL("release-train-supervisor/references/wave-train.md", skills), "utf8");
    assert.match(guide, /0% carried conversation context/);
    assert.match(guide, /\| Herdr \|.*fresh pane.*new-session/);
    assert.match(guide, /\| Orca \|.*orca\.dev.*fresh terminal and native agent session/);
    assert.match(guide, /\| Antigravity \|.*agy conversations list.*new-conversation/);
    const operational = { status: "brief", gate: "full-delivery" };
    assert.equal(promotionDisposition(grant, operational), "later");
    const auto = { ...grant, auto_promote_loop_improvements: true };
    assert.equal(promotionDisposition(auto, operational), "eligible-for-gated-promotion");
    assert.equal(promotionDisposition(auto, { status: "observation", gate: "human-required" }), "human-required");
    assert.match(guide, /full\s+charter, independent review, CI and security gates/);
    const adapters = {
      herdr: (prior, handover) => ({ prior, successor: "herdr-native-02", accepted: digest(handover) }),
      orca: (prior, handover) => ({ prior, successor: "orca-native-17", accepted: digest(handover) }),
      antigravity: (prior, handover) => ({ prior, successor: "agy-conversation-23", accepted: digest(handover) }),
    };
    let prior = "initial-supervisor";
    for (const [index, [adapter, launch]] of Object.entries(adapters).entries()) {
      const wave = index + 1;
      const { input } = proposal(wave, adapter);
      const claim = claimWave(input);
      assert.equal(claim.adapter, adapter);
      assert.equal(claim.handover_sha256, input.handoverSha256);
      assert.throws(() => claimWave(proposal(wave + 1, adapter).input), /Unresolved wave claim/);
      const ack = launch(prior, `handover for wave ${wave}`);
      const settlement = { claim_id: claim.claim_id, outcome: "launched", evidence_sha256: digest(JSON.stringify(ack)),
        native_session_verified: true, fresh_session_verified: true, prior_session: ack.prior,
        successor_session: ack.successor, handover_sha256: ack.accepted };
      const settle = (observation) => settleWave({ directory, grant, wave, settlement: observation, settlementKey:claim.settlementKey });
      assert.throws(() => settle({ ...settlement, successor_session: prior }), /lacks verified launch evidence/);
      assert.throws(() => settle({ ...settlement, handover_sha256: digest("other bytes") }), /lacks verified launch evidence/);
      assert.throws(() => claimWave(proposal(wave + 1, adapter).input), /Unresolved wave claim/);
      settle(settlement);
      prior = ack.successor;
      assert.throws(() => claimWave(input), /handover already claimed/);
    }
    assert.throws(() => claimWave(proposal(4).input), /exhausted/);
  });
}
