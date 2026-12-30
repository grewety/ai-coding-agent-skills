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
    assert.equal(recorded?.skill_version, "1.44.0");
    const recordedBytes = await read(root,recordedPath);
    await write(root,recordedPath,recordedBytes.replace(`"skill_version": "${recorded.skill_version}"`, '"skill_version": "1.7.2"'));
    assert.equal(inspectVaultBaseline(root).recorded.skill_version,"1.7.2");
    const manifest = JSON.parse(await read(root, manifestFile));
    for (const file of [claims, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
      "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs", "scripts/wiki-env-probe.mjs",
      "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/wiki-contribution-intake.mjs", "scripts/session-rotation.mjs",
      "scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
      "scripts/wiki-brief-grooming.mjs", "scripts/wiki-review-gates.mjs", "scripts/wiki-markdown.mjs",
      "scripts/session-rotation-adapters.mjs", "scripts/wiki-vault-lock.mjs", "scripts/wiki-bus.mjs", "scripts/wiki-fleet-status.mjs", "scripts/local-config.mjs", "scripts/wiki-context.mjs"]) {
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
      const pointer = invoke(...args);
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
      await write(vault, pitfalls, "## Active Rules\n1. Done [fix: [[" + shipped + "]]]\n2. Pending\n3. Keep [external]\n");
      const record = { schema_version: 1, project: "alpha", wave_id: "wave-retro", date, state: "completed",
        friction_log: { source: "log.json", sha256: "a".repeat(64) } };
      const recap = (...flags) => JSON.parse(invoke("wave-recap", "--project", "alpha", "--evidence-root", root,
        "--wave-record", "wave.json", ...flags));
      await write(root, "wave.json", JSON.stringify(record));
      assert.deepEqual(recap().pitfalls_audit, { active_count: 3, target_max: 15, untracked_count: 1,
        shipped_fix_links: [shipped], needs_pruning: true });
      const { RETROSPECTIVE_KEYS, validateRetrospective } = await loadWiki("wiki-wave-recap");
      const answers = Object.fromEntries(RETROSPECTIVE_KEYS.map((key) => [key, "answer"]));
      assert.equal(RETROSPECTIVE_KEYS.length, 7);
      assert.throws(() => validateRetrospective({ ...answers, speed_critical_path: " " }));
      await write(root, "wave.json", JSON.stringify({ ...record, retrospective: {} }));
      assert.throws(() => recap("--prune-pitfalls"), /seven retrospective/);
      await write(root, "wave.json", JSON.stringify(record));
      await write(root, "answers.json", JSON.stringify(answers));
      assert.deepEqual(recap("--retrospective", "answers.json", "--prune-pitfalls", "--write-recap").retrospective, answers);
      assert.equal(await read(vault, pitfalls), "## Active Rules\n1. Pending\n2. Keep [external]\n");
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
    assert.equal(result.provisional_hints.length, 6);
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
    const { runTrain } = await load("wave-train-runner");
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
    const progress = { wave: 1, crash: true, pause: true, aborted: false, repairs: 0, submissions: 0, launches: 0 };
    const change = () => "wave-" + progress.wave + "-" + exampleId;
    const candidate = () => String(progress.launches).repeat(40);
    const answers = emptyRecap({}, {}).answers;
    const live = request => ({ ...request, observed_at: Date.now(), run_state: "active", adapter: "herdr",
      revoked: false, phase_authority: true, live_scope_verified: true, adapter_qualified: true,
      goal_drift: false, scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false,
      custody_verified: true, budget_available: true, native_operation_verified: true, evidence_verified: true,
      wiki_write_authority: true, root: vault, independent: true, repair_authorized: true, incoming,
      relay_authority: true, binding_verified: true, sanitized: true, duplicate: false });
    const reviews = [];
    const diff = 'else:\n  url = "https://example.test/a"\n  path = ' +
      JSON.stringify(path.win32.join("C:", "work", "demo")) + "\n  path = " + JSON.stringify(path.join(vault, "demo"));
    const host = { vault, incoming, contribution: { repo: "team/fork", upstream_repository: "team/upstream",
      upstream_branch: "main" }, project: grant.project, adapter: "herdr", observe: live,
      grant: grantDigest(grant), pipelines: [digest(JSON.stringify(pipeline) + "\n")],
      inspect: () => ({ intake: "local", merge_authority: "external", scope: digest("scope") }),
      empty: () => progress.wave === 3,
      lane: (id, lane) => lane === "now" || { change_id: id, project: "alpha", lane, status: lane,
        contributed_commit: candidate(), contributed_date: new Date().toISOString().slice(0, 10),
        upstream_pr: "https://github.com/team/upstream/pull/42" },
      command(file, args) {
        if (file?.endsWith("pr-watch-snapshot.mjs")) return { head: candidate(), repository: "team/upstream", pr: 42,
          state: "CLEAN", requiredChecks: [], observedAt: new Date().toISOString(), isCrossFork: true,
          headRepository: "team/fork", baseRepository: "team/upstream", baseRefName: "main" };
        switch (args[0]) {
          case "doctor": return { ok: true };
          case "wave-plan": return { project: "alpha", recommendation: progress.wave === 3 ? { mode: "empty", briefs: [] } :
            { mode: "sequential", briefs: [{ project: "alpha", changeId: change() }] },
            evidence: { brief_lane: "next", briefs: [{ source: "projects/alpha/briefs/next/" + change() + ".md",
              sha256: digest(change()) }] } };
          case "brief-move": return {};
          case "wave-recap": return { friction: { status: "measured" }, drift: { complete: true },
            pitfalls_audit: { active_count: 2, needs_pruning: false }, candidates: [] };
          case "inbox-submit":
            progress.submissions++;
            return busCommand(args);
          default: assert.fail("Unexpected command");
        }
      },
      workspace: () => true, candidate: () => true, verifyCandidate: () => true, diff: () => diff,
      bind: x => x, reconcile: () => assert.fail("Unexpected replay"),
      runtime(job, binding) {
        return { async invoke({ signal, promptFile }) {
          const success = output => ({ ok: true, output: JSON.stringify(output), exitCode: 0 });
          if (job.role === "driver") {
            if (job.id === "correction" && progress.launches === 1) {
              assert.ok(progress.aborted);
              assert.match(JSON.parse(await readFile(promptFile, "utf8")).prompt, /"dependencies":\{"primary":\{"verdict":"REQUEST_CHANGES"/);
            }
            progress.launches++;
            return success({ head: candidate() });
          }
          if (job.id === "e2e" && progress.launches === 1) {
            await new Promise(resolve => {
              if (signal.aborted) resolve();
              else signal.addEventListener("abort", resolve, { once: true });
            });
            progress.aborted = true;
            throw signal.reason;
          }
          if (job.role === "gate") return success({ passed: true });
          if (job.role === "review") {
            reviews.push([progress.launches, job.id]);
            if (job.id === "second") {
              const prompt = JSON.parse(await readFile(promptFile, "utf8")).prompt;
              assert.ok(prompt.endsWith(diff));
              assert.match(prompt, /primary/);
            }
            if (progress.launches === 1 && job.id === "primary") {
              return success({ verdict: "REQUEST_CHANGES", blocking: ["Correct fixture"], minor: [] });
            }
            return success({ verdict: "APPROVE", blocking: [], minor: [] });
          }
          if (!binding.repair) return { ok: true, output: "{", exitCode: 0 };
          progress.repairs++;
          return success({ seven_questions: answers, spec_drift: "No shipments for this wave.",
            quirks: [{ classification: "framework", friction_key: "gate-" + progress.wave, title: "Gate delay",
              summary: "Reduce gate delays" }] });
        } };
      },
      action({ name, folder }) {
        if (name === "linked-worktree") return { linked: true, change: change(), path: vault };
        if (name.endsWith("-driver-pr")) return { head: candidate(), submitted: true, repository: "team/upstream",
          number: 42, project: "alpha" };
        if (name.endsWith("-launch-evidence")) {
          save(path.basename(folder) + "/verification.json", { shipped_change_ids: [] });
          return { outcome: "launched", prior_session: "previous", successor_session: "fresh",
            native_session_verified: true, fresh_session_verified: true, shipments: [],
            unshipped: { [change()]: "Waiting for upstream review." } };
        }
        if (name === "retrospective-evidence") return { verified: true, friction_miner: "Reduce gate latency.",
          next: "Keep current priorities.", pitfall_changes: "No stale rules to remove.",
          governance: { hard: false, auto_promote: false, disposition: "Keep evidence private." },
          roi: { status: "not-applicable", rationale: "No integrated changes." } };
        if (name.endsWith("-retire") || name.endsWith("-retire-timers")) return { verified: true };
        assert.fail(name);
      },
      checkpoint(state) {
        if (state.stage === "FINALIZE" && progress.crash) {
          progress.crash = false;
          throw new Error("Injected interruption");
        }
        if (state.stage === "LOOP") {
          progress.wave++;
          if (progress.pause) save(grant.pause_file, {});
        }
      },
    };
    const uninterrupted = { ...host, grant: grantDigest({ ...grant, grant_id: "continuous" }),
      incoming: undefined, action(request) {
        if (request.name.endsWith("-launch-evidence")) {
          fs.writeFileSync(path.join(request.folder, "verification.json"), '{"shipped_change_ids":[]}');
          return { outcome: "launched", prior_session: "previous", successor_session: "fresh",
            native_session_verified: true, fresh_session_verified: true, shipments: [],
            unshipped: { [change()]: "Waiting for upstream review." } };
        }
        return host.action(request);
      } };
    // Each scenario gets independent ledger, signed settlement and private runner state.
    // Reuse this test's private root for its first scenario. Only multi-ledger
    // cases need another scratch directory and Windows ACL setup.
    let first = true;
    async function scenario(label, graph = pipeline, maxWaves = 1) {
      const directory = first ? root : privateFixtureDirectory(await scratch(t));
      first = false;
      const selected = { ...grant, max_waves: maxWaves, grant_id: label, expires_at_ms: Date.now() + 18000000 };
      await write(directory, "grant.json", JSON.stringify(selected));
      await write(directory, "pipeline.json", JSON.stringify(graph));
      progress.wave = 1;
      progress.launches = 5;
      const site = { ...uninterrupted, grant: grantDigest(selected), pipelines: [digest(JSON.stringify(graph) + "\n")],
        checkpoint: undefined, wait: async () => {} };
      const folder = path.join(directory, label + "-wave-1");
      return { directory, folder, site, selected, runSite: () => runTrain(directory, site),
        readState: async () => JSON.parse(await read(folder, "state.json")) };
    }
    return { scenario, progress, host, uninterrupted, live, pipeline, vault, incoming, answers,
      change, step, root, grant, save, reviews };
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
      const { enroll, patrol, statusServer } = await load("wave-train-watchdog");
      const { host, live, vault, root: directory, save: writeJson, grant: selected } = await runnerFixture(t);
      const { createDecisionCard } = await load("decision-gate-bridge");
      const { decisionInput } = await import("./delivery-operations-supervisor-helpers.mjs");
      const next = path.join(vault, "projects", "alpha", "briefs", "next");
      await mkdir(next, { recursive: true });
      await writeFile(path.join(next, "fixture.md"), "synthetic");
      const registry = path.join(root, "registry.json");
      const wiki = path.join(directory, "fixture-wiki.mjs");
      await writeFile(wiki, 'console.log(JSON.stringify({ok:true,project:"alpha",recommendation:{mode:"empty",briefs:[]}}))');
      const module = "export default { ..." + JSON.stringify({ ...host, wiki }) + ", empty: () => true, " +
        "watch: { childEvents: id => [{ ...id, seq: 1, type: 'terminal', terminalState: 'cancelled' }] }, " +
        "observe: request => ({ ..." +
        JSON.stringify(live({})) + ", ...request, observed_at: Date.now() }) }";
      const file = path.join(directory, "runner-host.mjs");
      await writeFile(file, module, { mode: 0o600 });
      writeJson("grant.json", selected);
      writeJson("pipeline.json", pipeline);
      const binding = { project: "alpha", root: directory, vault, host_sha256: digest(module), grant_sha256: host.grant };
      const start = [runner, "start", "--registry", registry, "--records-root", directory,
        "--host-sha256", binding.host_sha256, "--json"];
      assert.deepEqual(JSON.parse(run(process.execPath, start)), { reason: "empty" });
      assert.equal(JSON.parse(await read(root, "registry.json"))[0].grant_sha256, host.grant);
      const originalXdg = process.env.XDG_CONFIG_HOME;
      t.after(() => {
        if (originalXdg === undefined) delete process.env.XDG_CONFIG_HOME;
        else process.env.XDG_CONFIG_HOME = originalXdg;
      });
      const enrollmentHome = path.join(directory, "enrollment");
      process.env.XDG_CONFIG_HOME = enrollmentHome;
      await enroll(registry, binding);
      delete process.env.XDG_CONFIG_HOME;
      const launches = [];
      const pass = async () => (await patrol(registry, { launch: args => launches.push(args) }))[0].status;
      writeJson("wave-train.pause", {});
      assert.equal(await pass(), "held");
      await rm(path.join(directory, "wave-train.pause"));
      await writeFile(file, module + " ");
      assert.equal(await pass(), "held");
      await writeFile(file, module);
      writeJson("grant.json", { ...selected, max_waves: 1 });
      assert.equal(await pass(), "held");
      writeJson("grant.json", selected);
      assert.equal(launches.length, 0);
      for (let count = 0; count < 3; count++) {
        assert.equal(await pass(), "started");
        assert.ok(launches[count].includes(binding.host_sha256));
        if (!count) {
          assert.equal(await pass(), "held");
          assert.deepEqual(JSON.parse(run(process.execPath, launches[count])), { reason: "empty" });
        } else await rm(path.join(directory, "watchdog.pending.json"));
      }
      assert.equal(await pass(), "backoff");
      process.env.XDG_CONFIG_HOME = enrollmentHome;
      const { runTrain } = await load("wave-train-runner");
      let owner, operation;
      await assert.rejects(runTrain(directory, { ...host, faultPoint(when, name, id) {
        if (when === "before" && name === "round-1-driver-invoke") {
          owner = runnerOwner(directory);
          operation = id;
          throw new Error("Third launch");
        }
      } }, undefined, binding.host_sha256), /Third launch/);
      const child = { pid: 900002, group: 900002, start: digest("driver"), adapter: "codex-direct", operation };
      const checkpoint = selected.grant_id + "-wave-1/state.json";
      const state = JSON.parse(await read(directory, checkpoint));
      const attemptUuid = randomUUID();
      Object.assign(child, { parentRunId: state.parentRunId, childId: operation, attemptUuid });
      Object.assign(state.effects[operation], { adapter: child.adapter, attemptUuid });
      state.children.push({ childId: operation, attemptUuid, lastAckSeq: 0, terminalState: null });
      writeJson(checkpoint, state);
      Object.assign(owner, { pid: 900001, child });
      const lock = path.join(directory, "runner.lock");
      await mkdir(lock, { mode: 0o700 });
      writeJson("runner.lock/owner.json", owner);
      const active = new Map([[owner.pid, owner], [child.pid, child]]);
      const inspect = pid => active.get(pid) ?? null;
      const kills = [];
      let clock = owner.progress_at;
      const inspectPass = async () => (await patrol(registry, {
        inspect, clock: () => clock, absent: () => !active.has(child.pid),
        kill(identity, tree) { active.delete(identity.pid); kills.push(tree); },
        launch: args => launches.push(args),
      }))[0].status;
      assert.equal(await inspectPass(), "live");
      clock = owner.deadline + 1;
      assert.equal(await inspectPass(), "suspect");
      assert.equal(await inspectPass(), "backoff");
      assert.deepEqual(kills, [false, true]);
      assert.equal(await exists(lock), false);
      createDecisionCard({ recordsRoot: directory, project: "alpha", clock: Date.now }, decisionInput());
      assert.equal(await pass(), "held");
      assert.equal(launches.length, 3);
      assert.throws(() => statusServer(registry, "0.0.0.0"), /Loopback/);
      const server = statusServer(registry, "127.0.0.1");
      try {
        await new Promise(resolve => server.once("listening", resolve));
        const url = "http://127.0.0.1:" + server.address().port + "/api/v1/state";
        assert.deepEqual(await (await fetch(url)).json(), [{ project: "alpha", status: "held" }]);
        assert.equal((await fetch(url, { method: "POST" })).status, 405);
        assert.equal((await fetch(url + "?token=private")).status, 404);
      } finally { server.close(); }
      await enroll(registry, binding, true);
      assert.deepEqual(await patrol(registry), []);
    });
  });
}

export function testPipelineDeadlines() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: pipeline deadlines and uncertain Driver custody", async t => {
    const { scenario, pipeline, live } = await runnerFixture(t);
    await t.test("slow CLAIM and post-CI merge actions retain their own live deadlines", async () => {
      const { directory, site, runSite, folder, readState } = await scenario("operator", {
        ...pipeline, stall_timeout_ms: 10, integration_timeout_ms: 10000,
      });
      site.inspect = () => ({ intake: "local", merge_authority: "operator", scope: digest("scope") });
      const seen = [];
      site.observe = request => {
        if (request.operation === "claim-wave" && "receipt_sha256" in request && !seen.length) {
          const owner = runnerOwner(directory);
          assert.equal(owner.stage, "CLAIM");
          assert.ok(owner.active["lifecycle:claim-wave"]);
          assertLive(owner, 110000);
          seen.push("claim");
        }
        return live(request);
      };
      const action = site.action;
      site.action = request => {
        if (request.name.endsWith("-refinery")) return { claim: "fixture" };
        if (request.name.endsWith("-protected-merge")) {
          const owner = runnerOwner(directory);
          assert.equal(owner.stage, "INTEGRATE");
          assert.ok(owner.active["host:" + request.name] > owner.ci_until + 30000);
          assertLive(owner, 110000);
          seen.push("merge");
          throw new Error("Stop after merge probe");
        }
        return action(request);
      };
      site.faultPoint = (when, name) => {
        if (when === "before" && name.endsWith("-merge-check")) throw new Error("Interrupt admission");
      };
      await assert.rejects(runSite(), /Interrupt admission/);
      const state = await readState();
      state.integrationDeadline = Date.now() - 60000;
      await write(folder, "state.json", JSON.stringify(state));
      site.reconcile = () => ({ status: "verified", output: {
        merge_ready: true, record: { checklist: [{ proof: { head: state.head } }] },
      } });
      await assert.rejects(runSite(), /Stop after merge probe/);
      assert.deepEqual(seen, ["claim", "merge"]);
    });
    await t.test("Core attempt precedes launch and uncertain Driver custody survives the stage", async () => {
      const { directory, site, runSite, readState } = await scenario("core", { ...pipeline, stall_timeout_ms: 20 });
      delete site.runtime;
      site.watch = { childEvents: () => assert.fail("Uncertain Driver cannot acknowledge events") };
      const { default: processes } = await import("node:child_process");
      const spawn = processes.spawn;
      let terminal, stage, attempt, sent;
      site.checkpoint = state => {
        if (!stage && state.stage === "CLAIM") stage = runnerOwner(directory);
      };
      site.bind = ({ step }) => ({
        qualified: true, isolated: true, readOnly: step.readOnly, file: process.execPath, argv: ["-e", ""],
        send() {
          sent = runnerOwner(directory);
          terminal.state = "finished";
          throw new Error("Driver timeout");
        },
      });
      processes.spawn = (file, args, options) => {
        if (args[1] === "--runner-attempt") {
          attempt = runnerOwner(directory);
          terminal = { address: "t2", id: "owned", state: "live", cwd: site.vault,
            labels: { attempt: args[2], "herdr.space": "alpha" } };
          args = ["-e", "console.log(process.argv[1])", JSON.stringify({ ...terminal, space: "alpha", attempt: args[2] })];
        } else if (args[0] === "ls") {
          args = ["-e", "console.log(process.argv[1])", JSON.stringify([terminal])];
        }
        return spawn(file, args, options);
      };
      syncBuiltinESMExports();
      try { await assert.rejects(runSite(), /Unconfirmed Driver custody/); }
      finally {
        processes.spawn = spawn;
        syncBuiltinESMExports();
      }
      assert.equal(stage.transition, "stage");
      assert.ok(stage.deadline >= stage.progress_at + 180000);
      assert.equal(stage.child, null);
      assert.deepEqual(stage.active, {});
      assert.ok(stage.sequence < attempt.sequence && attempt.sequence < sent.sequence);
      assert.equal(attempt.child.attempt, terminal.labels.attempt);
      assert.equal(attempt.child.id, undefined);
      assert.equal(sent.child.id, terminal.id);
      assert.equal(sent.child.address, terminal.address);
      assert.ok(sent.active.driver);
      assertLive(stage, 170000);
      assertLive(attempt, 1000);
      assertLive(sent, 3000);
      const { recover } = await load("wave-train-watchdog");
      let status = "live";
      const watch = {
        terminals(uuid) {
          assert.equal(uuid, attempt.child.attempt);
          return [{ ...terminal, state: status }];
        },
        terminateTerminal(target) {
          assert.deepEqual(target, { attempt: attempt.child.attempt, id: terminal.id,
            address: terminal.address, space: "alpha" });
          status = "killed";
          return true;
        },
      };
      const dead = { ...attempt, pid: 900001 };
      assert.equal(await recover(dead, {}, { watch }, () => {}, { inspect: () => null }), "recovered");
      assert.equal(status, "killed");
      assert.equal((await readState()).hold, "Unconfirmed Driver custody");
      assert.deepEqual(runnerOwner(directory).child, sent.child);
    });
  });
}

export function testSettlementCrashes() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: patrol repairs final and idle settlement crashes", async t => {
    const { scenario, pipeline, live } = await runnerFixture(t);
    async function settlementCrash(label, maxWaves) {
      const { enroll, patrol } = await load("wave-train-watchdog");
      const { configure } = await load("wave-train-pipeline");
      const { runTrain } = await load("wave-train-runner");
      const { directory, site, readState } = await scenario(label, pipeline, maxWaves);
      const next = path.join(site.vault, "projects", site.project, "briefs", "next");
      await mkdir(next, { recursive: true });
      assert.deepEqual(await readdir(next), []);
      const registry = path.join(directory, "registry.json");
      const module = "export default { ..." + JSON.stringify(site) + ", observe: request => ({ ..." +
        JSON.stringify(live({})) + ", ...request, observed_at: Date.now() }) }";
      await writeFile(path.join(directory, "runner-host.mjs"), module, { mode: 0o600 });
      const pin = digest(module);
      await enroll(registry, { project: site.project, root: directory, vault: site.vault,
        grant_sha256: site.grant, host_sha256: pin });
      let owner;
      site.faultPoint = (when, name) => {
        if (when === "after" && name === "close-wave") {
          owner = runnerOwner(directory);
          throw new Error("Lost close response");
        }
      };
      await assert.rejects(runTrain(directory, site, undefined, pin), /Lost close response/);
      assert.equal((await readState()).stage, "SETTLE");
      const lock = path.join(directory, "runner.lock");
      await mkdir(lock, { mode: 0o700 });
      await writeFile(path.join(lock, "owner.json"), JSON.stringify({ ...owner, pid: 900001 }), { mode: 0o600 });
      let launches = 0;
      const pass = inspect => patrol(registry, { inspect, launch: () => launches++ });
      assert.equal((await pass(pid => ({ ...owner, pid })))[0].status, "live");
      assert.equal((await readState()).stage, "SETTLE");
      assert.equal((await pass(() => null))[0].status, maxWaves === 1 ? "held" : "idle");
      assert.equal(launches, 0);
      assert.equal(await exists(lock), false);
      assert.equal((await readState()).stage, "LOOP");
      fs.chmodSync(path.join(directory, "pipeline.json"), 0o600);
      const prompt = "remove second";
      configure(directory, { prompt, apply: configure(directory, { prompt }).preview_sha256 });
    }
    await t.test("patrol repairs a final settlement crash and releases pipeline edits", () => settlementCrash("final", 1));
    await t.test("patrol repairs a non-final settlement crash with an empty queue", () => settlementCrash("idle", 2));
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
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("deterministic runner cancels, resumes, relays and settles", async t => {
    const { progress, host, uninterrupted, live, pipeline, incoming, root, grant, save, reviews } =
      await runnerFixture(t);
    const { runTrain, observe, status } = await load("wave-train-runner");
    save("grant.json", grant);
    save("pipeline.json", pipeline);
    const request = { operation: "claim-wave", nonce: "probe" };
    for (const reply of [undefined, { ...live(request), observed_at: 1 }, { ...live(request), nonce: "stale" },
      { ...live(request), security_finding: undefined }, { ...live(request), run_state: "parked" }]) {
      await assert.rejects(observe({ root, grant, host: { observe: () => reply, adapter: "herdr" } }, request));
    }
    await assert.rejects(runTrain(root, { ...host, pipelines: [] }), /Unapproved pipeline/);
    save("pipeline.json", { ...pipeline, grant });
    await assert.rejects(runTrain(root, host), /Invalid pipeline without validated fallback/);
    save("pipeline.json", pipeline);
    const held = { ...host, observe: req => req.operation === "doctor" ? { ...live(req), run_state: "held" } : live(req) };
    await assert.rejects(runTrain(root, held), /hold/);
    assert.equal(progress.launches, 0);
    assert.equal(await exists(path.join(root, "bounded-wave-1.claim.json")), false);
    await assert.rejects(runTrain(root, host), /Injected interruption/);
    assert.equal(progress.submissions, 1);
    assert.equal(await exists(path.join(root, "bounded-wave-1/recap.json")), false);
    const before = await read(root, "bounded-wave-1/state.json");
    assert.equal(status(root).stage, "FINALIZE");
    assert.equal(await read(root, "bounded-wave-1/state.json"), before);
    save("grant.json", {});
    await assert.rejects(runTrain(root, host), /grant/);
    save("grant.json", grant);
    save("pipeline.json", {});
    await assert.rejects(runTrain(root, host), /paused/);
    assert.equal(status(root).paused, true);
    assert.equal(progress.launches, 2);
    assert.deepEqual(reviews, [[1, "primary"], [2, "primary"], [2, "second"]]);
    assert.equal(progress.submissions, 1);
    assert.equal(await exists(path.join(root, "bounded-wave-2.claim.json")), false);
    progress.pause = false;
    await rm(path.join(root, grant.pause_file));
    await assert.rejects(runTrain(root, host), /Invalid pipeline without validated fallback/);
    save("pipeline.json", pipeline);
    assert.deepEqual(await runTrain(root, host), { reason: "empty" });
    assert.equal(progress.launches, 3);
    // The next wave needs a fresh valid source and approval.
    assert.equal(JSON.parse(await read(root, "bounded-wave-2/state.json")).pipeline, host.pipelines[0]);
    assert.equal(progress.repairs, 2);
    assert.equal((await readdir(incoming)).length, 2);
    for (const number of [1, 2]) {
      const folder = "bounded-wave-" + number;
      const recap = await read(root, folder + "/recap.json");
      assert.equal(JSON.parse(recap).framework_relay_status, "relayed");
      assert.equal(JSON.parse(await read(root, folder + ".settled.json")).recap_sha256, digest(recap));
      assert.equal(JSON.parse(await read(root, folder + "/retrospective.json")).quirks.length, 1);
    }
    const continuous = privateFixtureDirectory(await scratch(t));
    await write(continuous, "grant.json", JSON.stringify({ ...grant, grant_id: "continuous" }));
    await write(continuous, "pipeline.json", JSON.stringify(pipeline));
    progress.wave = 1;
    assert.deepEqual(await runTrain(continuous, uninterrupted), { reason: "empty" });
    assert.equal(progress.launches, 5);
    assert.equal(progress.submissions, 2);
    assert.equal(JSON.parse(await read(continuous, "continuous-wave-2/recap.json")).framework_relay_status, "held");
  });
}

export function testTrustedAdmission() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: trusted admission receives only the approved config locations and denies missing evidence", async t => {
    const { scenario, host } = await runnerFixture(t);
    const { execute } = await load("agent-adapters");
    const { directory, folder, site, runSite } = await scenario("admission");
    const keys = ["APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME", "OPENSPEC_DELIVERY_CONFIG_ROOT", "GH_CONFIG_DIR"];
    const original = new Map(keys.map(key => [key, process.env[key]]));
    const home = path.join(directory, "config");
    const config = path.join(home, "openspec-delivery", "alpha");
    await mkdir(config, { recursive: true, mode: 0o700 });
    privateFixtureDirectory(config);
    site.inspect = () => ({ ...host.inspect(), intake: "github" });
    let checked = false;
    site.command = async (file, args, options) => {
      if (!file?.endsWith("contribution-admission.mjs")) return host.command(file, args);
      assert.equal(args[0], "--preflight");
      const query = ["-e", "console.log(JSON.stringify(process.env))"];
      const env = JSON.parse(await execute(process.execPath, query, options));
      for (const key of keys) assert.equal(env[key], process.env[key]);
      const isolated = JSON.parse(await execute(process.execPath, query, { ...options, env: {} }));
      for (const key of keys) assert.equal(isolated[key], undefined);
      checked = true;
      await execute(process.execPath, [file, ...args], options);
      assert.fail("Unpinned intake reached claim");
    };
    try {
      for (const key of keys) process.env[key] = key === "OPENSPEC_DELIVERY_CONFIG_ROOT" ? config : home;
      await assert.rejects(runSite(), /Command failed/);
    } finally {
      for (const [key, value] of original) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
    assert.equal(checked, true);
    assert.equal(await exists(folder + ".claim.json"), false);
  });
}

export function testBeforeClaim(groups) {
  const { runnerFixture } = runnerTools(loadWiki);
  runnerCases("before claim", groups, async function runCase(t, mode) {
    if (mode === "rollback") {
      await t.test("lock acquisition times out before updates", child => runCase(child, "unavailable"));
      await t.test("stalled lock release stops the wave after claim", child => runCase(child, "release"));
      await t.test("apply timeout restores the baseline under the lock", child => runCase(child, "timeout"));
      await t.test("individually bounded steps can exceed one lock timeout", child => runCase(child, "cumulative"));
    }
    const { scenario, pipeline, live, incoming, vault } = await runnerFixture(t);
    const { directory, site, runSite, readState, folder } = await scenario("update-" + mode, { ...pipeline, update_policy: "auto" });
    site.hubBus = vault;
    site.incoming = incoming;
    const notice = { schema_version: 1, version: "2.0.0", git_sha: "a".repeat(40),
      released_at: new Date().toISOString(), requires_skill_sync: true, requires_wiki_runtime_sync: true,
      resolved_friction_keys: ["cache-failure"] };
    const acks = path.join(vault, "inbox", "acks");
    await mkdir(acks, { mode: 0o700 });
    privateFixtureDirectory(acks);
    await mkdir(path.join(vault, "broadcast"), { mode: 0o700 });
    if (mode !== "offline") await write(vault, "broadcast/release.json",
      JSON.stringify(mode === "malformed" ? { ...notice, command: "untrusted" } : notice));
    let applyOwner, applySignal, betweenOwner, lockSignal, started, claimElapsed;
    const restoration = [];
    if (mode === "timeout") {
      site.claimLockTimeoutMs = 1500;
      site.updateTimeoutMs = 400;
    }
    if (mode === "cumulative") {
      site.claimLockTimeoutMs = site.updateTimeoutMs = 1200;
    }
    site.observe = req => {
      if (req.operation === "framework-update") betweenOwner = runnerOwner(directory);
      return { ...live(req), hubBus: vault, update_authorized: true };
    };
    let locked = false, checks = 0, cards = 0;
    const events = [];
    site.faultPoint = (when, name) => {
      if (when === "before" && name === "claim-wave") {
        claimElapsed = performance.now() - started;
        if (mode === "cumulative") {
          assert.equal(locked, true);
          assert.equal(runnerOwner(directory).active["host:withClaimLock"], undefined);
        }
        events.push("claim");
      }
    };
    site.withClaimLock = async (root, run, signal) => {
      lockSignal = signal;
      if (mode === "unavailable") await delay(2500, undefined, { signal });
      started = performance.now();
      if (mode === "cumulative") await delay(150, undefined, { signal });
      assert.equal(root, vault);
      locked = true;
      try { await run("exclusive"); }
      finally { locked = false; }
      if (mode === "release") {
        events.push("release");
        return new Promise(() => {});
      }
    };
    const action = site.action;
    site.action = req => {
      if (req.name === "decision-card") {
        cards++;
        return { emitted: true, number: 1 };
      }
      return action(req);
    };
    site.update = {
      inspect() {
        checks++;
        return { authorized: true, verified: true, clean: mode !== "dirty", siblingLock: mode === "locked",
          waveMutation: mode === "race" && checks === 2, exclusive: locked, version: "1.9.9", git_sha: "b".repeat(40) };
      },
      snapshot() { return digest("baseline"); },
      async apply({ signal }) {
        events.push("apply");
        if (mode === "timeout") {
          applySignal = signal;
          await delay(2500, undefined, { signal });
        }
        if (mode === "cumulative") await delay(650, undefined, { signal });
        if (mode === "apply") {
          applyOwner = runnerOwner(directory);
          applySignal = signal;
        }
        return locked;
      },
      async doctor({ signal }) {
        events.push("doctor");
        if (mode === "cumulative") await delay(650, undefined, { signal });
        return true;
      },
      strictCheck() { events.push("strict"); return ["apply", "cumulative", "release"].includes(mode); },
      verify: () => true,
      rollback({ baseline, signal }) {
        events.push("rollback");
        restoration.push({ signal, locked, aborted: signal.aborted });
        return baseline === digest("baseline");
      },
      verifyBaseline({ signal }) {
        events.push("verify");
        restoration.push({ signal, locked, aborted: signal.aborted });
        return mode !== "unknown";
      },
    };
    if (mode === "release") {
      site.claimLockTimeoutMs = 500;
      await assert.rejects(runSite(), { name: "TimeoutError" });
      assert.equal(lockSignal.reason.name, "TimeoutError");
      assert.deepEqual(events, ["apply", "doctor", "strict", "claim", "release"]);
      assert.equal((await readState()).stage, "IMPLEMENT");
      return;
    }
    if (mode === "unavailable") {
      site.claimLockTimeoutMs = 400;
      await assert.rejects(runSite(), { name: "TimeoutError" });
      assert.equal(lockSignal.aborted, true);
      assert.equal(checks, 0);
      assert.deepEqual(events, []);
      return;
    }
    if (mode === "unknown") {
      await assert.rejects(runSite(), /Unverified framework baseline/);
      await assert.rejects(runSite(), /Unverified framework baseline/);
      assert.equal(cards, 1);
      assert.equal(events.includes("claim"), false);
      return;
    }
    assert.equal((await runSite()).reason, "exhausted");
    const state = await readState();
    if (mode === "timeout") {
      assert.equal(applySignal.reason.name, "TimeoutError");
      assert.deepEqual(events, ["apply", "rollback", "verify", "claim"]);
      assert.equal(new Set([applySignal, ...restoration.map(step => step.signal)]).size, 3);
      assert.ok(restoration.every(step => step.locked && !step.aborted));
      assert.equal(state.updateStatus, "restored");
      return;
    }
    if (mode === "cumulative") {
      assert.ok(claimElapsed > site.claimLockTimeoutMs);
      assert.equal(lockSignal.aborted, false);
      assert.deepEqual(events, ["apply", "doctor", "strict", "claim"]);
      assert.equal(state.updateStatus, "updated");
      return;
    }
    assert.equal(state.updateStatus, { apply: "updated", rollback: "restored", offline: "warning", dirty: "skipped",
      locked: "skipped", malformed: "held", race: "held" }[mode]);
    if (mode === "apply") {
      await t.test("acquisition ends before updates and preserves the between-step floor", () => {
        assert.equal(betweenOwner.active.claim, undefined);
        assert.equal(betweenOwner.active["host:withClaimLock"], undefined);
        assert.equal(betweenOwner.active["host:update:snapshot"], undefined);
        assert.ok(betweenOwner.deadline >= betweenOwner.progress_at + 180000);
        assertLive(betweenOwner, 170000);
      });
      await t.test("slow update.apply retains a live runner under the claim lock", () => {
        assert.ok(applySignal instanceof AbortSignal);
        assert.equal(applyOwner.active["host:withClaimLock"], undefined);
        assert.ok(applyOwner.active["host:update:apply"]);
        assertLive(applyOwner, 110000);
      });
      assert.deepEqual(events, ["apply", "doctor", "strict", "claim"]);
      assert.equal(state.updateAck, "acknowledged");
      assert.equal((await readdir(acks)).length, 1);
    } else if (mode === "rollback") {
      assert.deepEqual(events, ["apply", "doctor", "strict", "rollback", "verify", "claim"]);
      assert.match(await read(folder, "relay.json"), /framework-update-failed/);
    } else assert.deepEqual(events, ["claim"]);
  });
}

function findUnusedPid() {
  // Start at the highest signed 32-bit PID aligned to four for Windows.
  for (let attempt = 0; attempt < 64; attempt++) {
    const candidate = 2147483644 - 4 * attempt;
    try {
      process.kill(candidate, 0);
    } catch (error) {
      if (error.code === "ESRCH") return candidate;
      if (error.code !== "EPERM") {
        throw new Error(`Failed to probe PID ${candidate}: ${error.code}`, { cause: error });
      }
    }
  }
  throw new Error("No unused PID confirmed by ESRCH after 64 probes");
}

function makeTracked({ scenario, host, pipeline, vault }) {
  return async (label, adapter, waves = 1, stallTimeout) => {
    const graph = structuredClone(pipeline);
    if (stallTimeout) graph.stall_timeout_ms = stallTimeout;
    graph.stages[1].steps[0].adapter = adapter;
    const fixture = await scenario(label, graph, waves);
    const { site, directory, readState } = fixture;
    const terminal = (id, seq = 1) => ({ ...id, seq, type: "terminal", terminalState: "succeeded" });
    site.watch = { treeExited: () => true, childEvents: (id, after) => after ? [] : [terminal(id)] };
    site.runtime = (step, binding) => step.readOnly ? host.runtime(step, binding) : {
      async invoke(request) {
        const state = await readState();
        const owner = runnerOwner(directory).child;
        assert.equal(owner.pending, true);
        assert.equal(owner.operation, binding.id);
        assert.equal(state.parentRunId, request.parentRunId);
        assert.equal(state.children.at(-1).attemptUuid, request.attemptUuid);
        assert.equal(binding.attemptUuid, owner.attemptUuid);
        assert.equal(owner.childId, binding.id);
        const pid = findUnusedPid();
        request.custody(adapter === "codex" ? { attempt: request.attemptUuid, cwd: vault, id: "owned",
          space: "alpha", address: "t2" } : { pid, group: pid, start: digest("child") });
        return host.runtime(step, binding).invoke(request);
      },
    };
    return { ...fixture, terminal };
  };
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
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: preclaim readiness stalls and lost response", async t => {
    const { scenario, host, pipeline, vault } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    for (const stalls of [1, 2]) {
      await t.test("tracked readiness stalls before custody: " + stalls, async () => {
        const { adapter } = await load("agent-adapters");
        const { site, directory, runSite, readState } = await tracked("ready-" + stalls, "codex-direct", 1, 5);
        const { runtime, action } = site;
        let calls = 0, cards = 0;
        site.runtime = (step, binding) => {
          if (step.readOnly || ++calls > stalls) return runtime(step, binding);
          return adapter(step.adapter, { ready: () => delay(50) }, () => assert.fail("Unexpected spawn"));
        };
        site.action = request => {
          if (request.name !== "decision-card") return action(request);
          cards++;
          return { number: request.data.number, emitted: true };
        };
        assert.equal((await runSite()).reason, stalls === 1 ? "exhausted" : "failed");
        const state = await readState();
        assert.equal(calls, 2);
        assert.equal(cards, stalls - 1);
        assert.deepEqual(state.children.map(row => row.terminalState),
          ["never-started", stalls === 1 ? "succeeded" : "never-started"]);
        assert.match(state.effects[state.children[1].childId].name, /-invoke-backoff$/);
        assert.equal(fs.existsSync(path.join(directory, "runner.lock")), false);
      });
    }
    await t.test("lost stall response needs the exact proof before backoff", async () => {
      const { site, directory, folder, runSite, readState } = await tracked("lost-ready", "codex-direct", 1, 5);
      const { runtime } = site;
      site.runtime = (step, binding) => step.readOnly ? runtime(step, binding) :
        { invoke: () => ({ stalled: true, neverStarted: true }) };
      site.checkpoint = state => {
        if (!state.hold && state.children[0]?.terminalState === "never-started") throw Error("lost stall");
      };
      await assert.rejects(runSite(), /custody/);
      const owner = runnerOwner(directory);
      assert.equal(owner.child.pending, true);
      fs.writeFileSync(path.join(directory, "runner.lock", "owner.json"),
        JSON.stringify({ ...owner, pid: findUnusedPid() }));
      const state = await readState();
      const effect = state.effects[owner.child.childId];
      const proof = effect.eventReceipt;
      effect.eventReceipt = digest("wrong");
      await write(folder, "state.json", JSON.stringify(state));
      await assert.rejects(runSite(), /Invalid child binding/);
      effect.eventReceipt = proof;
      await write(folder, "state.json", JSON.stringify(state));
      delete site.checkpoint;
      site.runtime = runtime;
      site.reconcile = request => {
        assert.equal(request.attemptUuid, owner.child.attemptUuid);
        return { status: "never-started" };
      };
      assert.equal((await runSite()).reason, "exhausted");
      assert.equal((await readState()).children.length, 2);
    });
  });
}

export function testResumeCustody() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: preclaim resume and legacy custody", async t => {
    const { scenario, host, pipeline, vault } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    for (const mode of ["bind", "pause", "legacy-driver", "legacy-review"]) {
      await t.test("resume before launch: " + mode, async () => {
        const { site, runSite, readState, folder, directory } = await tracked(mode, "codex-direct");
        const target = mode === "legacy-review" ? "primary" : "driver";
        site.bind = request => {
          if (request.step.id === target) {
            if (mode !== "pause") throw Error("bind failed");
            assert.ok(request.attemptUuid);
            fs.writeFileSync(path.join(directory, "wave-train.pause"), "{}");
          }
          return request;
        };
        await assert.rejects(runSite(), mode === "pause" ? /pause/i : /bind failed/);
        const state = await readState();
        assert.ok(state.children.every(child => child.terminalState === "succeeded"));
        if (mode === "pause") fs.unlinkSync(path.join(directory, "wave-train.pause"));
        if (mode.startsWith("legacy")) {
          for (const effect of Object.values(state.effects)) {
            delete effect.attemptUuid;
            delete effect.eventReceipt;
          }
          delete state.parentRunId;
          delete state.children;
          await write(folder, "state.json", JSON.stringify(state));
        }
        site.bind = host.bind;
        site.reconcile = () => ({ status: "never-started" });
        if (mode === "legacy-driver") await assert.rejects(runSite(), /Unverified legacy custody/);
        else assert.equal((await runSite()).reason, "exhausted");
      });
    }
    await t.test("legacy SETTLE repairs a lost close response with a pending read-only review", async () => {
      const { site, runSite, readState, folder, directory } = await scenario("legacy-settle");
      site.faultPoint = (phase, name) => {
        if (phase === "after" && name === "close-wave") throw Error("close lost");
      };
      await assert.rejects(runSite(), /close lost/);
      const state = await readState();
      assert.equal(state.stage, "SETTLE");
      assert.deepEqual(state.children, []);
      delete state.children;
      delete state.parentRunId;
      const review = Object.values(state.effects).find(effect => effect.name === "round-1-primary-invoke");
      assert.ok(review.digest);
      delete review.digest;
      await write(folder, "state.json", JSON.stringify(state));
      assert.equal((await runSite()).reason, "exhausted");
      assert.equal((await readState()).stage, "LOOP");
      assert.equal(fs.existsSync(path.join(directory, "runner.lock")), false);
    });
  });
}

export function testLiveDrain() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: live drain waits for exit and enforces polling deadlines", async t => {
    const { scenario, host, pipeline, vault, live } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    await t.test("app-server waits for the dedicated process to exit", async t => {
      const { spawn } = await import("node:child_process");
      const { site, runSite, terminal } = await tracked("exit-grace", "codex-app-server");
      let server;
      t.after(() => server?.kill());
      site.runtime = (step, binding) => step.readOnly ? host.runtime(step, binding) : {
        invoke(request) {
          server = spawn(process.execPath, ["-e", "process.stdin.resume()"], {
            detached: true, windowsHide: true, stdio: ["pipe", "ignore", "ignore"],
          });
          request.custody({ pid: server.pid, group: server.pid, start: digest("server") });
          return host.runtime(step, binding).invoke(request);
        },
      };
      site.watch.childEvents = id => {
        setTimeout(() => server.stdin.end(), 250);
        return [terminal(id)];
      };
      assert.equal((await runSite()).reason, "exhausted");
      assert.equal(server.exitCode, 0);
    });
    await t.test("live drain re-polls after a slow custody observation", async () => {
      const { site, runSite, readState, terminal } = await tracked("slow-poll", "codex-direct");
      let polls = 0, checks = 0;
      site.watch.childEvents = async id => {
        if (++polls === 1) return [];
        await delay(2100);
        return [terminal(id)];
      };
      site.observe = async request => {
        if (request.operation === "child-events" && polls === 1 && ++checks === 2) await delay(2100);
        return live(request);
      };
      assert.equal((await runSite()).reason, "exhausted");
      assert.equal(polls, 2);
      assert.equal((await readState()).children[0].terminalState, "succeeded");
    });
    await t.test("live drain advances past 60 seconds and stops at the 300-second overall cap", async t => {
      const { site, runSite, readState, directory } = await tracked("drain-cap", "codex-direct");
      const realNow = performance.now;
      let offset = 0;
      t.after(() => { performance.now = realNow; });
      performance.now = () => realNow.call(performance) + offset;
      let polls = 0;
      site.watch.childEvents = (id, after) => {
        polls++;
        if (polls === 1) offset += 50_000;
        else if (polls === 2) offset += 50_000;
        else if (polls >= 3) offset += 205_000;
        return [{ ...id, seq: after + 1, type: "progress", terminalState: null }];
      };
      await assert.rejects(runSite(), /custody/);
      assert.equal(polls, 3);
      const state = await readState();
      assert.equal(state.children[0].lastAckSeq, 2);
      assert.equal(state.children[0].terminalState, null);
      assert.ok(runnerOwner(directory).child);
    });
  });
}

export function testDrainHistory() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: live drain handles long publication history", async t => {
    const { scenario, host, pipeline, vault } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    await t.test("live drain waits for publication and advances past four batches", async t => {
      const { site, runSite, readState, terminal } = await tracked("long-history", "codex-direct");
      const realNow = performance.now;
      const base = realNow.call(performance);
      let tick = 0;
      t.after(() => { performance.now = realNow; });
      performance.now = () => base + ++tick;
      const seen = [];
      site.watch.childEvents = (id, after) => {
        seen.push(after);
        if (after === 25) return seen.length < 8 ? [] : [terminal(id, 26)];
        return Array.from({ length: 5 }, (_, index) => ({
          ...id, seq: after + index + 1, type: "progress", terminalState: null,
        }));
      };
      assert.equal((await runSite()).reason, "exhausted");
      assert.deepEqual(seen, [0, 5, 10, 15, 20, 25, 25, 25]);
      assert.equal((await readState()).children[0].lastAckSeq, 26);
    });
  });
}

export function testPreclaimRecovery() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: preclaim recovery, lease, writer and challenge identity", async t => {
    const { scenario, progress, pipeline, vault, live } = await runnerFixture(t);
    const { directory, folder, site, runSite } = await scenario("preclaim");
    site.faultPoint = (_, name) => { if (name === "initial-state") throw new Error("Initial crash"); };
    await assert.rejects(runSite(), /Initial crash/);
    assert.equal(await exists(path.join(folder, "state.json")), false);
    const old = await read(folder, "handover.json");
    site.faultPoint = undefined;
    progress.wave = 2;
    const lock = path.join(directory, "runner.lock");
    await mkdir(lock, { mode: 0o700 });
    const machine = digest((await import("node:os")).hostname());
    await write(lock, "owner.json", JSON.stringify({ machine, pid: process.pid }));
    await assert.rejects(runSite(), /Outstanding runner lease/);
    await write(lock, "owner.json", JSON.stringify({ machine, pid: findUnusedPid() }));
    site.observe = req => req.operation === "claim-wave" && req.receipt_sha256 !== undefined ?
      { ...live(req), handover_sha256: digest("wrong") } : live(req);
    await assert.rejects(runSite(), /mismatched live reply/);
    assert.notEqual(await read(folder, "handover.json"), old);
    assert.equal(await exists(folder + ".claim.json"), false);
    const { lifecycle } = await load("wave-train-runner");
    const state = JSON.parse(await read(folder, "state.json"));
    const selected = JSON.parse(await read(directory, "grant.json"));
    await assert.rejects(lifecycle({ root: directory, folder, host: { ...site, observe: assert.fail },
      grant: selected, state: { ...state, handover: digest("other") } }, "claim-wave"), /Live challenge mismatch/);
    assert.equal(await exists(folder + ".claim.json"), false);
    const stale = await scenario("stale");
    stale.site.checkpoint = state => fs.writeFileSync(path.join(stale.folder, "state.json"),
      JSON.stringify({ ...state, generation: state.generation + 1 }));
    await assert.rejects(stale.runSite(), /Stale writer/);
    assert.equal(await exists(stale.folder + ".claim.json"), false);
    const escaped = structuredClone(pipeline);
    escaped.stages[0].steps[0].cwd = "linked";
    const other = await scratch(t);
    await symlink(other, path.join(vault, "linked"), process.platform === "win32" ? "junction" : "dir");
    const linked = await scenario("linked", escaped);
    await assert.rejects(linked.runSite(), /Unverified workspace/);
    assert.equal(await exists(linked.folder + ".claim.json"), false);
  });
}

export function testReviewRejection(groups) {
  const { load, runnerFixture } = runnerTools(loadWiki);
  runnerCases("review rejection survives", groups, async (t, mode) => {
    const { adapter, execute } = await load("agent-adapters");
    const { scenario, host } = await runnerFixture(t);
    const { site, runSite, readState, folder } = await scenario("rejection-" + mode);
    const settings = path.join(folder, "settings.json");
    let calls = 0;
    site.triage = () => assert.fail("Rejected candidate entered triage");
    site.runtime = (step, binding) => {
      if (step.id !== (mode === "agy-protocol" ? "second" : "primary")) return host.runtime(step, binding);
      fs.writeFileSync(settings, "{}", { mode: 0o600 });
      const qualified = { qualified: true, readOnly: true, isolated: true, file: process.execPath,
        toolsDenied: true, commandsDenied: true, stdinVerified: true, settings, settingsDigest: digest("{}") };
      return adapter(step.adapter, qualified, (file, args, options) => {
        calls++;
        if (mode === "stdout-only") {
          throw Object.assign(new Error("Reviewer failed"), { stdout: "REQUEST_CHANGES", exitCode: 7 });
        }
        if (mode === "agy-protocol") return '{"event":"result","response":"REQUEST_CHANGES"}';
        const padding = mode === "oversized" ? 17000 : 0;
        const code = 'console.log("REQUEST_CHANGES" + " ".repeat(' + padding + ')); process.exitCode = 7;';
        return execute(file, ["-e", code], options);
      });
    };
    assert.equal((await runSite()).reason, "failed");
    assert.equal((await runSite()).reason, "failed");
    assert.equal(calls, 1);
    const state = await readState();
    assert.equal(state.triageAttempts, undefined);
    assert.equal(state.recap_disposition, "complete");
  });
}

export function testAdapterCheckpoints() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: adapter checkpoints before spawn", async t => {
    const { scenario, host, pipeline, vault } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    for (const adapter of ["codex", "codex-direct", "codex-app-server"]) {
      await t.test(adapter + " checkpoints before owner publication and spawn", async () => {
        for (const point of ["checkpoint", "pending"]) {
          const { site, directory, runSite, readState } = await tracked(adapter + "-" + point, adapter);
          if (point === "checkpoint") site.checkpoint = state => {
            if (state.children.length) throw Error("checkpoint crash");
          };
          else {
            const runtime = site.runtime;
            site.runtime = (step, binding) => step.readOnly ? runtime(step, binding) :
              { invoke() { throw Error("pending crash"); } };
          }
          await assert.rejects(runSite());
          const [child] = (await readState()).children;
          assert.equal(child.lastAckSeq, 0);
          const owner = runnerOwner(directory);
          if (point === "checkpoint") assert.equal(owner.child, null);
          else assert.equal(owner.child.attemptUuid, child.attemptUuid);
          await assert.rejects(runSite(), /Outstanding runner lease/);
          await removeScratch(path.join(directory, "runner.lock"));
          await assert.rejects(runSite(), /Missing child owner/);
        }
      });
    }
  });
}

export function testEventCustody() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: offline event recovery and retained leases", async t => {
    const { scenario, host, pipeline, vault, progress } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    await t.test("event intents survive crashes, reject conflicts and recover offline without another launch", async () => {
      const { site, directory, runSite, readState, terminal, folder } = await tracked("offline", "codex-direct");
      const ownerFile = path.join(directory, "runner.lock", "owner.json");
      const lost = () => fs.writeFileSync(ownerFile, JSON.stringify({ ...runnerOwner(directory), pid: findUnusedPid() }));
      site.watch.childEvents = id => [terminal(id, 2)];
      await assert.rejects(runSite(), /custody/);
      assert.ok(runnerOwner(directory).child);
      lost();
      for (const invalid of [undefined, () => [], id => [terminal(id), terminal(id)],
        id => [terminal({ ...id, parentRunId: randomUUID() })], id => Array(65).fill(terminal(id))]) {
        site.watch.childEvents = invalid;
        await assert.rejects(runSite(), /custody/);
        assert.equal((await readState()).children[0].lastAckSeq, 0);
      }
      site.watch.childEvents = (id, after) => after ? [] : [terminal(id)];
      let receipt;
      for (const phase of ["before", "after"]) {
        site.faultPoint = (when, name, key) => {
          if (when === phase && name === "child-event") {
            receipt = path.join(folder, key + ".json");
            throw Error("event crash");
          }
        };
        await assert.rejects(runSite(), /custody/);
        assert.equal(fs.existsSync(receipt), phase === "after");
        assert.equal((await readState()).children[0].lastAckSeq, 0);
      }
      delete site.faultPoint;
      site.watch.childEvents = id => [{ ...terminal(id), terminalState: "failed" }];
      await assert.rejects(runSite(), /custody/);
      site.watch.childEvents = id => [terminal(id)];
      site.reconcile = () => ({ status: "unknown" });
      await assert.rejects(runSite(), /Uncertain effect/);
      assert.equal((await readState()).children[0].terminalState, "succeeded");
      assert.equal(progress.launches, 6);
      assert.equal(fs.existsSync(ownerFile), false);
      const state = await readState();
      state.children[0].lastAckSeq = -1;
      await write(folder, "state.json", JSON.stringify(state));
      await assert.rejects(runSite(), /Invalid child/);
    });
    await t.test("a hold after the IMPLEMENT terminal checkpoint retains the exact lease", async () => {
      const { site, directory, runSite, readState, terminal } = await tracked("retained", "codex-direct");
      site.checkpoint = state => {
        if (state.children[0]?.terminalState && !state.hold) throw Error("ordinary hold");
      };
      await assert.rejects(runSite(), /custody/);
      const state = await readState();
      assert.equal(state.stage, "IMPLEMENT");
      const owner = runnerOwner(directory);
      assert.equal(owner.child.attemptUuid, state.children[0].attemptUuid);
      assert.equal(state.children[0].lastAckSeq, 1);
      const file = path.join(directory, "runner.lock", "owner.json");
      delete site.checkpoint;
      owner.pid = findUnusedPid();
      const saved = JSON.stringify(owner);
      fs.writeFileSync(file, JSON.stringify({ ...owner, child: { ...owner.child, attemptUuid: randomUUID() } }));
      await assert.rejects(runSite(), /Unbound child/);
      fs.writeFileSync(file, saved);
      site.watch.childEvents = id => [{ ...terminal(id), terminalState: "cancelled" }];
      await assert.rejects(runSite(), /custody/);
      assert.equal(await readFile(file, "utf8"), saved);
      site.watch.childEvents = id => [terminal(id)];
      site.reconcile = () => ({ status: "never-started" });
      await assert.rejects(runSite(), /Conflicting effect receipt/);
      assert.equal(progress.launches, 6);
    });
  });
}

export function testRestartCustody() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: manual restart and patrol settlement", async t => {
    const { scenario, host, pipeline, vault, progress, live } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    await t.test("manual restart drains before clearing custody and repairs a prior settled wave", async () => {
      const { site, runSite, directory, readState, terminal } = await tracked("manual", "codex", 2);
      const seen = [];
      site.watch.childEvents = (id, after) => {
        seen.push(after);
        if (!after) return [{ ...id, seq: 1, type: "progress", terminalState: null }];
        if (after === 1) return [terminal(id, 2)];
        return [terminal(id, 2)];
      };
      site.checkpoint = state => {
        if (state.children[0]?.terminalState && state.stage === "IMPLEMENT" && !state.hold &&
            !state.effects[state.children[0].childId].digest) assert.ok(runnerOwner(directory).child);
      };
      site.faultPoint = (phase, name) => {
        if (phase === "after" && name === "close-wave") throw Error("close lost");
      };
      await assert.rejects(runSite(), /close lost/);
      assert.deepEqual(seen, [0, 1]);
      assert.equal((await readState()).stage, "SETTLE");
      progress.wave = 3;
      assert.equal((await runSite()).reason, "empty");
      assert.deepEqual(seen, [0, 1, 2]);
      assert.equal((await readState()).stage, "LOOP");
    });
    await t.test("patrol relinks a settled non-final wave before repairing LOOP", async () => {
      const { enroll, patrol } = await load("wave-train-watchdog");
      const { runTrain } = await load("wave-train-runner");
      const { site, directory, readState, folder } = await tracked("patrol", "codex-app-server", 2);
      const registry = path.join(directory, "registry.json");
      const module = "export default { ..." + JSON.stringify(site) + ", observe: request => ({ ..." +
        JSON.stringify(live({})) + ", ...request, observed_at: Date.now() }), " +
        "watch: { childEvents: (id, after) => after === 1 ? [] : null } }";
      await writeFile(path.join(directory, "runner-host.mjs"), module, { mode: 0o600 });
      await mkdir(path.join(vault, "projects", "alpha", "briefs", "next"), { recursive: true });
      const pin = digest(module);
      await enroll(registry, { project: site.project, root: directory, vault, grant_sha256: site.grant, host_sha256: pin });
      let owner;
      site.faultPoint = (phase, name) => {
        if (phase === "after" && name === "close-wave") {
          owner = runnerOwner(directory);
          throw Error("lost settlement");
        }
      };
      await assert.rejects(runTrain(directory, site, undefined, pin), /lost settlement/);
      const state = await readState();
      state.effects[state.children[0].childId].eventHold = true;
      await write(folder, "state.json", JSON.stringify(state));
      const lock = path.join(directory, "runner.lock");
      await mkdir(lock, { mode: 0o700 });
      await writeFile(path.join(lock, "owner.json"), JSON.stringify({ ...owner, pid: findUnusedPid() }), { mode: 0o600 });
      const result = await patrol(registry, { inspect: () => null, launch: assert.fail });
      assert.equal(result[0].status, "idle");
      assert.equal((await readState()).stage, "LOOP");
      assert.equal(fs.existsSync(lock), false);
    });
  });
}

export function testParallelFailure() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: parallel failure replay retains the recorded failing peer and digest", async t => {
    const { scenario, host, pipeline, vault, live } = await runnerFixture(t);
    const tracked = makeTracked({ scenario, host, pipeline, vault });
    await t.test("incomplete evidence prevents close and holds siblings independently", async () => {
      const { site, runSite, directory, folder, readState, terminal } = await tracked("siblings", "codex-direct");
      let closes = 0;
      site.faultPoint = (_, name) => { if (name === "close-wave") closes++; };
      site.checkpoint = state => {
        if (state.stage !== "SETTLE" || state.hold) return;
        const first = state.children[0];
        state.effects[first.childId].eventHold = true;
        fs.writeFileSync(path.join(folder, "state.json"), JSON.stringify(state));
      };
      await assert.rejects(runSite(), /Stale writer|Outstanding child checkpoint/);
      assert.equal(closes, 0);
      delete site.checkpoint;
      const owner = runnerOwner(directory);
      assert.equal(owner.child, null);
      await write(directory, "runner.lock/owner.json", JSON.stringify({ ...owner, pid: findUnusedPid() }));
      const state = await readState();
      const first = state.children[0];
      const name = "round-2-correction-invoke";
      const childId = digest(JSON.stringify([state.grant, state.handover, state.wave, name]) + "\n");
      const attemptUuid = randomUUID();
      const identity = { parentRunId: state.parentRunId, childId, attemptUuid };
      const sibling = { childId, attemptUuid, lastAckSeq: 1, terminalState: "succeeded" };
      const proof = JSON.stringify(terminal(identity)) + "\n";
      const id = digest(JSON.stringify([state.parentRunId, childId, attemptUuid, 1]) + "\n");
      await write(folder, id + ".json", proof);
      state.children.push(sibling);
      state.effects[childId] = { attemptUuid, adapter: "codex", name, eventReceipt: digest(proof), eventHold: true };
      await write(folder, "state.json", JSON.stringify(state));
      site.watch.childEvents = id => {
        if (id.childId === first.childId) throw Error("offline");
        return [];
      };
      await assert.rejects(runSite(), /custody/);
      const after = await readState();
      assert.equal(after.effects[first.childId].eventHold, true);
      assert.equal(after.effects[childId].eventHold, undefined);
      assert.equal(runnerOwner(directory).child, null);
      assert.equal(closes, 0);
    });
    const { site, runSite, readState, folder } = await scenario("parallel-resume");
    let beforePublication, calls = 0, releaseGate;
    const gate = new Promise(resolve => { releaseGate = resolve; });
    site.runtime = (step, binding) => {
      if (!["primary", "e2e"].includes(step.id)) return host.runtime(step, binding);
      return { async invoke() {
        calls++;
        if (step.id === "e2e") await gate;
        return { ok: false, exitCode: 1 };
      } };
    };
    const action = site.action;
    site.action = request => request.name === "decision-card" ? { number: 1, emitted: true } : action(request);
    site.observe = request => ({ ...live(request), triage_authorized: true });
    site.checkpoint = state => {
      if (state.stage === "VERIFY_AND_REVIEW") {
        beforePublication = state;
        if (Object.values(state.effects).some(e => e.name === "round-1-primary-invoke" && e.digest)) releaseGate();
      }
      if (state.stage === "TRIAGE_RECOVER") throw new Error("Interrupted after diagnostic");
    };
    const diagnoses = [];
    site.triage = ({ diagnostic }) => {
      diagnoses.push(diagnostic.step);
      return JSON.stringify({ diagnosis: "Stop", recovery_action: "reset-sandbox",
        classification: "project", retry_stage: false });
    };
    await assert.rejects(runSite(), /Interrupted after diagnostic/);
    const original = await read(folder, "diagnostic-0.json");
    assert.equal(JSON.parse(original).step, "primary");
    // Recreate the publication gap with both exact receipts already on disk.
    site.checkpoint = undefined;
    const restore = state => write(folder, "state.json", JSON.stringify(state));
    site.workspace = async ({ step }) => {
      if (step.id === "primary") await new Promise(resolve => setTimeout(resolve, 20));
      return true;
    };
    const stale = structuredClone(beforePublication);
    stale.retries = { "1-primary": { count: 1, attempt: 1 } };
    const name = "round-1-primary@triage-1-invoke";
    const id = digest(JSON.stringify([stale.grant, stale.handover, stale.wave, name]) + "\n");
    const approved = JSON.stringify({ output: { verdict: "APPROVE", blocking: [], minor: [] } });
    await write(folder, id + ".json", approved);
    stale.effects[id] = { name, digest: digest(approved) };
    await restore(stale);
    await assert.rejects(runSite(), /Diagnostic drift/);
    // The simulated successful retry published its own recovery event.
    // Reset both synthetic records to the original interrupted checkpoint.
    await rm(path.join(folder, "friction-log.json"));
    await restore(beforePublication);
    assert.equal((await runSite()).reason, "failed");
    const resumed = await readState();
    assert.equal(resumed.failedStep, "primary");
    assert.equal(resumed.diagnosticDigest, digest(original));
    assert.deepEqual(diagnoses, ["primary"]);
    assert.equal(calls, 2);
  });
}

export function testTerminalBoundary() {
  const { runnerFixture } = runnerTools(loadWiki);
  runnerCases("terminal boundary", [
    ["reject", "reject-repair"],
    ["double-stall", "recap"],
  ], async (t, mode) => {
    const { scenario, pipeline, host } = await runnerFixture(t);
    const { runSite, site, readState } = await scenario("boundary-" + mode, { ...pipeline, stall_timeout_ms: 10 });
    let calls = 0, cards = 0;
    const stages = new Set();
    site.checkpoint = state => stages.add(state.stage);
    site.triage = () => assert.fail("Ineligible triage");
    const action = site.action;
    site.action = request => {
      if (request.name !== "decision-card") return action(request);
      cards++;
      return { number: request.data.number, emitted: true };
    };
    site.runtime = (step, binding) => ({ async invoke(request) {
      if (step.id === "primary" && mode.startsWith("reject")) {
        calls++;
        return { ok: true, exitCode: 0, output: mode === "reject-repair" && !binding.repair ?
          "{" : '{"verdict":"REQUEST_CHANGES"' };
      }
      if (step.id === "driver" && mode === "double-stall") {
        calls++;
        return { stalled: true, neverStarted: true };
      }
      if (step.role === "recap" && mode === "recap") return { ok: false, exitCode: 1 };
      return host.runtime(step, binding).invoke(request);
    } });
    if (mode === "recap") {
      await assert.rejects(runSite(), /recap failed/);
      assert.equal((await readState()).stage, "RECAP");
      assert.equal(stages.has("TERMINAL"), false);
    } else {
      assert.equal((await runSite()).reason, "failed");
      assert.equal((await runSite()).reason, "failed");
      assert.equal(calls, mode === "reject" ? 1 : 2);
      assert.equal(cards, mode === "double-stall" ? 1 : 0);
      for (const stage of ["TERMINAL", "RECAP", "SETTLE"]) assert.ok(stages.has(stage));
      assert.equal((await readState()).recap_disposition, "complete");
    }
    assert.equal(stages.has("TRIAGE_RECOVER"), false);
    assert.equal((await readState()).triageAttempts, undefined);
  });

  runnerCases("uncertain write requires reconciliation for", [
    ["codex-app-server", "codex", "codex-direct"],
  ], async (t, adapter) => {
    const { scenario, pipeline, host } = await runnerFixture(t);
    pipeline.stages[1].steps[0].adapter = adapter;
    const { site, runSite, readState } = await scenario("timeout-" + adapter);
    let calls = 0, reconciled = 0;
    site.triage = () => assert.fail("Uncertain write reached triage");
    site.runtime = (step, binding) => step.readOnly ? host.runtime(step, binding) : { invoke() {
      calls++;
      throw new DOMException("Turn interrupted", adapter === "codex-direct" ? "AbortError" : "TimeoutError");
    } };
    site.reconcile = request => {
      assert.equal(request.name, "round-1-driver-invoke");
      reconciled++;
      return { status: "unknown" };
    };
    await assert.rejects(runSite(), /Unconfirmed process tree cancellation/);
    const state = await readState();
    assert.equal(state.hold, "Unconfirmed process tree cancellation");
    assert.deepEqual(Object.values(state.effects).filter(item => !item.digest), [{ name: "round-1-driver-invoke" }]);
    await assert.rejects(runSite(), /Uncertain effect requires reconciliation/);
    assert.equal(reconciled, 1);
    assert.equal(calls, 1);
  });
}

export function testBoundedRecovery(groups) {
  const { runnerFixture } = runnerTools(loadWiki);
  runnerCases("bounded recovery", groups, async (t, mode) => {
    const { scenario, pipeline, host, live, incoming } = await runnerFixture(t);
    const driver = pipeline.stages[1].steps[0];
    driver.timeout = 1500000;
    driver.hooks = { before: "prepare", after: "finish" };
    const { site, runSite, folder, readState } = await scenario("bounded-" + mode,
      { ...pipeline, stall_timeout_ms: 20 });
    if (mode !== "stop") site.incoming = incoming;
    site.observe = req => ({ ...live(req), triage_authorized: true, recovery_authorized: true });
    let calls = 0, cards = 0, repairs = 0;
    const hooks = [];
    const action = site.action;
    site.action = request => {
      if (request.name === "decision-card") {
        cards++;
        return { number: request.data.number, emitted: true };
      }
      if (/driver(?:@triage-\d+)?-(?:before|after)$/.test(request.name)) {
        hooks.push(request.id);
        return { verified: true };
      }
      return action(request);
    };
    const levels = [];
    site.runtime = (step, binding) => ({ async invoke(request) {
      if (step.id === "driver") {
        levels.push([request.effort, request.timeout]);
        calls++;
        if (mode === "stall" && calls === 1) return { stalled: true, neverStarted: true };
        if (mode !== "stall" && (mode !== "recover" || calls <= 2)) {
          return { ok: false, exitCode: 17, stderr: "token=synthetic-value", stdout: "see " + path.posix.join("/", "home", "alice", "private") };
        }
      }
      return host.runtime(step, binding).invoke(request);
    } });
    site.gitStatus = () => "M " + path.posix.join("/", "private", "alice", "file");
    site.triage = ({ diagnostic, actions, fresh, readOnly, profile }) => {
      if (mode === "recover") {
        const owner = runnerOwner(path.dirname(folder));
        assert.equal(owner.stage, "TRIAGE_RECOVER");
        assert.ok(owner.active["host:triage-" + (repairs + 1) + "-diagnose"]);
        assertLive(owner, profile.timeoutMs - 1);
      }
      assert.ok(fresh && readOnly);
      assert.equal(diagnostic.exitCode, 17);
      assert.doesNotMatch(JSON.stringify(diagnostic), /alice|synthetic-value/);
      return JSON.stringify({ diagnosis: "Stale cache", classification: "framework",
        recovery_action: mode === "forbidden" ? "git push --force" : actions[mode === "repeat" ? 0 : repairs],
        retry_stage: mode !== "stop", quirk: { friction_key: "cache-failure", root_cause: "Stale " + path.posix.join("/", "home", "alice", "cache"),
          reproduction: "Retry as @alice", prevention_proposal: "Refresh cache token=synthetic-value" } });
    };
    site.recover = ({ scope }) => {
      if (mode === "recover") assertLive(runnerOwner(path.dirname(folder)), 110000);
      repairs++;
      return { scope, gates_unchanged: true, tests_unchanged: true, isolated: true, recovered: true };
    };
    if (mode === "recover") {
      let interrupted = false;
      site.checkpoint = state => {
        if (!interrupted && state.stage === "TRIAGE_RECOVER" && state.triageAttempts === 1) {
          interrupted = true;
          throw new Error("Restart triage");
        }
      };
      await assert.rejects(runSite(), /Restart triage/);
      assert.equal((await readState()).triageAttempts, 1);
    }
    const success = ["recover", "stall"].includes(mode);
    assert.equal((await runSite()).reason, success ? "exhausted" : "failed");
    const state = await readState();
    assert.equal(cards, success ? 0 : 1);
    assert.equal(repairs, { recover: 2, exhaust: 5, repeat: 1, stop: 0, forbidden: 0, stall: 0 }[mode]);
    if (mode === "stall") {
      assert.equal(calls, 2);
      assert.equal(state.triageAttempts, undefined);
      return;
    }
    assert.equal(calls, repairs + 1);
    assert.equal(new Set(hooks).size, calls * 2);
    assert.equal(state.triageAttempts, mode === "repeat" ? 2 : repairs || 1);
    const log = await read(folder, "friction-log.json");
    assert.deepEqual(JSON.parse(log), state.friction);
    assert.equal(state.friction.filter(entry => entry.result).length, state.triageAttempts);
    assert.doesNotMatch(log, /synthetic-value|alice|--force/);
    if (process.platform !== "win32") assert.equal(fs.statSync(path.join(folder, "friction-log.json")).mode & 0o777, 0o600);
    const relay = JSON.parse(await read(folder, "relay.json"));
    if (mode === "stop") assert.ok(relay.held.includes("cache-failure"));
    else assert.equal(relay.receipts.filter(item => item.friction_key === "cache-failure").length, 1);
    if (mode === "recover") {
      assert.deepEqual(levels, [["medium", 600000], ["high", 1200000], ["high", 1200000]]);
      assert.equal(state.efforts["round-1-driver@triage-1"].escalated_from, "medium");
      assert.ok(state.friction.some(entry => entry.outcome === "recovered"));
    }
  });
}

export function testCredentialLiterals() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: credential literals hold the sealed patch before dispatch", async t => {
    const { scenario } = await runnerFixture(t);
    const { site, runSite, readState } = await scenario("credential");
    site.triage = () => assert.fail("Secret in patch reached triage");
    site.diff = () => '+const password = "synthetic"';
    await assert.rejects(runSite(), /suspected secret/);
    assert.match((await readState()).hold, /suspected secret/);
  });
}

export function testTerminalEvidence() {
  const { runnerFixture } = runnerTools(loadWiki);
  for (const mode of ["exhaustion", "gate", "driver", "repair", "lost", "uncertain"]) {
    test("runner: terminal evidence for " + mode, async t => {
      const { scenario, host, uninterrupted, live, pipeline } = await runnerFixture(t);
      const { runSite, site, folder, readState } = await scenario("terminal-" + mode,
        { ...pipeline, max_review_rounds: 1 });
      if (["exhaustion", "uncertain"].includes(mode)) site.triage = () => assert.fail("Ineligible triage");
      const visited = new Set();
      let attempts = 0;
      site.checkpoint = state => visited.add(state.stage);
      site.runtime = (step, binding) => ({ async invoke(request) {
        if (step.role === "recap" && ["driver", "exhaustion"].includes(mode)) {
          const prompt = JSON.parse(await readFile(request.promptFile, "utf8")).prompt;
          assert.match(prompt, mode === "driver" ? /"primary":\{"missing":true/ : /"primary":\{"verdict":"REQUEST_CHANGES"/);
        }
        if (step.role === "driver" && mode === "uncertain") throw new Error("Unconfirmed process tree cancellation");
        if (step.role === "driver" && mode === "driver") return { ok: false, exitCode: 1 };
        if (step.id === "primary" && mode === "exhaustion") return { ok: true, exitCode: 0,
          output: JSON.stringify({ verdict: "REQUEST_CHANGES", blocking: ["Unsafe"], minor: [] }) };
        if (step.id === "primary" && mode === "repair") {
          attempts++;
          return { ok: true, exitCode: 0, output: '{"token":"synthetic"' };
        }
        if (step.id === "e2e" && ["gate", "lost"].includes(mode)) {
          return { ok: true, exitCode: 0, output: '{"passed":false}' };
        }
        return host.runtime(step, binding).invoke(request);
      } });
      if (mode === "lost") site.observe = req => req.operation === "TERMINAL" ?
        { ...live(req), phase_authority: false } : live(req);
      if (mode === "driver") site.action = request => {
        if (request.name !== "terminal-launch-evidence") return uninterrupted.action(request);
        fs.writeFileSync(path.join(folder, "verification.json"), '{"shipped_change_ids":[]}');
        return { outcome: "never_launched", no_pending_launch_verified: true, shipments: [] };
      };
      if (["lost", "uncertain"].includes(mode)) {
        await assert.rejects(runSite(), mode === "lost" ? /hold/ : /Unconfirmed process tree cancellation/);
        const state = await readState();
        assert.equal(state.recap_disposition, "incomplete");
        if (mode === "uncertain") assert.equal(state.hold, "Unconfirmed process tree cancellation");
        assert.equal(await exists(folder + ".settled.json"), false);
        return;
      }
      assert.equal((await runSite()).reason, "failed");
      assert.equal((await runSite()).reason, "failed");
      for (const stage of ["TERMINAL", "RECAP", "RELAY", "SETTLE"]) assert.ok(visited.has(stage), stage);
      assert.equal(visited.has("INTEGRATE"), false);
      const state = await readState();
      assert.equal(state.recap_disposition, "complete");
      assert.match(state.terminalReason, /failed|exhausted/);
      if (mode === "repair") assert.equal(attempts, 2);
      const launch = JSON.parse(await read(folder, "launch.json"));
      assert.ok(launch.unshipped[state.change].includes(state.terminalReason));
      assert.equal(launch.outcome, mode === "driver" ? "never_launched" : "launched");
      assert.equal(JSON.parse(await readFile(folder + ".settled.json")).recap_sha256, digest(await read(folder, "recap.json")));
    });
  }
}

export function testClaimExtension() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  for (const initial of [false, true]) {
    test("runner: extension between claim and close, prior pin " + initial, async t => {
      const { scenario, progress, live } = await runnerFixture(t);
      const { recordExtension } = await load("wave-train-extensions");
      const { site, directory, folder, selected, runSite } = await scenario("extensions-" + initial);
      let pin;
      function extend(changeId) {
        pin = recordExtension({ directory, grant: selected, changeId, extendHours: 1, extendWaves: 1,
          expectedReceipt: pin, readAuthority: () => ({ authorized: true, revoked: false, grant_sha256: site.grant,
            change_id: changeId, directory, hours: 1, waves: 1, reference: "test", expires_at_ms: selected.expires_at_ms }) },
        site.grant).receipt;
      }
      if (initial) extend(exampleId);
      let extended = false;
      site.checkpoint = state => {
        if (state.stage === "IMPLEMENT" && !extended) {
          extend("extra-" + exampleId);
          extended = true;
        }
        if (state.stage === "LOOP") progress.wave = 3;
      };
      const challenges = [];
      site.observe = req => {
        if (req.operation === "close-wave" && "receipt_sha256" in req) challenges.push(req.receipt_sha256);
        return live(req);
      };
      assert.equal((await runSite()).reason, "empty");
      assert.ok(challenges.length && challenges.every(value => value === pin.sha256));
      assert.deepEqual(JSON.parse(await read(folder, "receipt-" + pin.count + ".json")), pin);
      assert.equal(pin.count, initial ? 2 : 1);
    });
  }
}

export function testTerminalRecap() {
  const { load, runnerFixture } = runnerTools(loadWiki);
  test("runner: terminal recap waits for parallel peers and marks only absent external inputs", async t => {
    const { host, pipeline, answers, change, step, root, grant } = await runnerFixture(t);
    // The public schema allows one recap step. Exercise scheduling directly with a synthetic group.
    const { driveWave } = await load("wave-train-runner-stages");
    const graph = structuredClone(pipeline);
    const first = step("first", "recap", "claude");
    const dependent = step("dependent", "recap", "claude", ["first", "primary"]);
    dependent.prompt = "{{inputs}}";
    graph.stages.find(stage => stage.name === "recap").steps = [{ parallel: [dependent, first] }];
    const folder = privateFixtureDirectory(await scratch(t));
    await write(folder, "verification.json", '{"shipped_change_ids":[]}');
    const prompts = new Map();
    const order = [];
    const state = { stage: "RECAP", round: 1, change: change(), terminalReason: "driver failed" };
    const output = { seven_questions: answers, spec_drift: "No shipments.", quirks: [] };
    const context = {
      state, folder, root, grant, pipeline: graph, signal: new AbortController().signal,
      read: () => ({ shipments: [] }), check: () => ({}), save: fields => Object.assign(state, fields),
      put: (name, value) => prompts.set(name, value.prompt),
      effect: (name, run) => run({ id: name }),
      action() { throw new Error("Reached retrospective evidence"); },
      host: { ...host, runtime: job => ({ invoke() {
        order.push(job.id);
        return { ok: true, exitCode: 0, output: JSON.stringify(output) };
      } }) },
    };
    await assert.rejects(driveWave(context), /Reached retrospective evidence/);
    assert.deepEqual(order, ["first", "dependent"]);
    const prompt = prompts.get("round-1-dependent-invoke-prompt.json");
    const inputs = JSON.parse(prompt.split("\n")[0]);
    assert.deepEqual(inputs.dependencies, { first: output, primary: { missing: true } });

    first.depends_on = ["dependent"];
    await assert.rejects(driveWave(context), /Unresolved stage dependency/);
    assert.deepEqual(order, ["first", "dependent"]);
  });

  test("runner: terminal recap excludes the previous rejection when the correction gate fails", async t => {
    const { scenario, host } = await runnerFixture(t);
    const { site, runSite, readState } = await scenario("round-evidence");
    const reviewing = Promise.withResolvers();
    let round = 0;
    const prompts = [];
    site.runtime = (step, binding) => ({ async invoke(request) {
      if (step.role === "driver") round++;
      if (step.id === "primary") {
        if (round === 1) return { ok: true, exitCode: 0, output: JSON.stringify({
          verdict: "REQUEST_CHANGES", blocking: ["Previous rejection"], minor: [],
        }) };
        reviewing.resolve();
        await new Promise(resolve => request.signal.addEventListener("abort", resolve, { once: true }));
        throw request.signal.reason;
      }
      if (step.id === "e2e" && round === 2) {
        await reviewing.promise;
        return { ok: false, exitCode: 1 };
      }
      if (step.role === "recap") prompts.push(JSON.parse(await readFile(request.promptFile, "utf8")).prompt);
      return host.runtime(step, binding).invoke(request);
    } });
    assert.equal((await runSite()).reason, "failed");
    assert.equal(round, 2);
    assert.equal((await readState()).terminalReason, "gate failed");
    assert.ok(prompts.length);
    for (const prompt of prompts) {
      assert.match(prompt, /"primary":\{"missing":true\}/);
      assert.doesNotMatch(prompt, /Previous rejection/);
    }
  });
}

export function testRejectionDrains(modes) {
  const { runnerFixture } = runnerTools(loadWiki);
  for (const mode of modes) {
    test("runner: required rejection drains " + mode + " gate and always runs after hook", async t => {
      const { scenario, progress, host, uninterrupted, pipeline } = await runnerFixture(t);
      const graph = structuredClone(pipeline);
      graph.stages[2].steps[0].parallel[0].hooks = { before: "prepare", after: "cleanup" };
      const { site, runSite } = await scenario(mode, graph);
      progress.launches = 0;
      progress.aborted = false;
      const hooks = [];
      const started = Promise.withResolvers();
      site.action = req => {
        if (req.data.hook) {
          hooks.push(req.data.hook);
          return { verified: true };
        }
        return uninterrupted.action(req);
      };
      site.runtime = (step, binding) => ({ async invoke(request) {
        if (step.id === "e2e") started.resolve();
        if (step.id === "primary") await started.promise;
        try { return await host.runtime(step, binding).invoke(request); }
        catch (error) {
          assert.equal(error, request.signal.reason);
          if (mode === "nonzero") return { ok: false, exitCode: 143 };
          throw Object.assign(new Error("aborted"), { name: "AbortError", code: "ABORT_ERR", cause: error });
        }
      } });
      assert.equal((await runSite()).reason, "exhausted");
      assert.equal(progress.aborted, true);
      assert.deepEqual(hooks, ["prepare", "cleanup", "prepare", "cleanup"]);
    });
  }
}

export function testIntegrationDeadline() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: CI outlasts twenty polls, resumes its original deadline and records partial relay", async t => {
    const { scenario, host, live, incoming, answers, pipeline } = await runnerFixture(t);
    const { site, runSite, folder, readState } = await scenario("slow-ci", { ...pipeline, integration_timeout_ms: 300000 });
    let polls = 0, checks = 0, disposition = 0;
    site.incoming = incoming;
    site.observe = req => {
      if (req.operation === "pr-watch") checks++;
      if (req.operation === "inbox-submit") {
        const file = path.join(folder, req.payload_sha256 + "-envelope.json");
        assert.equal(digest(fs.readFileSync(file)), req.payload_sha256);
        return { ...live(req), relay_authority: ++disposition === 1 };
      }
      return live(req);
    };
    site.command = (file, args) => {
      const snapshot = host.command(file, args);
      if (!file?.endsWith("pr-watch-snapshot.mjs")) return snapshot;
      if (++polls === 1) throw Object.assign(new Error("Pending checks"), { exitCode: 75 });
      if (polls === 10) throw new Error("Monitor interrupted");
      return { ...snapshot, state: polls > 23 ? "CLEAN" : "RUNNING", authorization: "synthetic" };
    };
    site.runtime = (step, binding) => {
      if (step.role !== "recap") return host.runtime(step, binding);
      const key = binding.repair ? "first" : "invalid_key";
      return { invoke: () => ({ ok: true, exitCode: 0, output: JSON.stringify({ seven_questions: answers,
        spec_drift: "No releases to check.", quirks: [key, "second"].map(friction_key => ({
          classification: "framework", friction_key, title: "Gate delay", summary: "Reduce gate delays" })) }) }) };
    };
    await assert.rejects(runSite(), /Monitor interrupted/);
    const { integrationDeadline } = await readState();
    assert.ok(integrationDeadline > Date.now());
    assert.equal((await runSite()).reason, "exhausted");
    assert.equal((await readState()).integrationDeadline, integrationDeadline);
    assert.equal(checks, 24);
    const summary = JSON.parse(await read(folder, "relay.json"));
    assert.deepEqual(summary.held, ["second"]);
    assert.equal(summary.receipts[0].friction_key, "first");
    const final = JSON.parse(await read(folder, "recap.json"));
    assert.equal(final.framework_relay_status, "held");
    assert.equal(final.relay_evidence, digest(await read(folder, "relay.json")));
  });

  test("runner: a dirty PR enters FIX immediately even with a missing webhook", async t => {
    const { scenario, host } = await runnerFixture(t);
    const { site, runSite } = await scenario("dirty-webhook");
    let polls = 0;
    const fixes = new Set();
    site.checkpoint = state => {
      if (state.stage === "FIX") fixes.add(state.round);
    };
    site.wait = async () => assert.fail("Conflicts must bypass webhook grace");
    site.command = (file, args) => {
      const value = host.command(file, args);
      if (file?.endsWith("pr-watch-snapshot.mjs") && ++polls === 1) {
        return { ...value, state: "WEBHOOK_MISSING_REOPENABLE", mergeStateStatus: "DIRTY" };
      }
      return value;
    };
    assert.equal((await runSite()).reason, "exhausted");
    assert.deepEqual([...fixes], [2]);
    assert.equal(polls, 2);
  });
}

export function testWebhookGrace() {
  const { runnerFixture } = runnerTools(loadWiki);
  test("runner: webhook grace is bounded by the CI deadline and stays expired on resume", async t => {
    const { scenario, host, pipeline } = await runnerFixture(t);
    const { site, runSite, readState, folder } = await scenario("missing-webhook",
      { ...pipeline, integration_timeout_ms: 60000 });
    site.command = (file, args) => {
      const value = host.command(file, args);
      return file?.endsWith("pr-watch-snapshot.mjs") ? { ...value, state: "WEBHOOK_MISSING_REOPENABLE" } : value;
    };
    site.wait = async () => { throw new Error("Interrupted grace"); };
    await assert.rejects(runSite(), /Interrupted grace/);
    const state = await readState();
    assert.equal(state.webhookGrace.until, state.integrationDeadline);
    state.webhookGrace.until = Date.now() - 1;
    fs.writeFileSync(path.join(folder, "state.json"), JSON.stringify(state) + "\n");
    await assert.rejects(runSite(), /Missing CI webhook/);
    assert.equal((await readState()).stage, "INTEGRATE");
  });
}

export function testCorrectionRounds(limits) {
  const { load, runnerFixture } = runnerTools(loadWiki);
  for (const rounds of limits) {
    test("runner: external correction with " + rounds + " allowed rounds", async t => {
      const { scenario, host, live, pipeline } = await runnerFixture(t);
      const { site, runSite } = await scenario("resume-" + rounds, { ...pipeline, max_review_rounds: rounds });
      const { snapshot } = await load("pr-watch-snapshot");
      const observations = [];
      const lanes = [];
      let waits = 0;
      site.wait = async ms => {
        assert.ok(ms > 0 && ms <= 3000);
        waits++;
      };
      site.observe = req => {
        if (req.operation === "brief-move") lanes.push(req.lane);
        return live(req);
      };
      site.command = async (file, args) => {
        const value = host.command(file, args);
        if (!file?.endsWith("pr-watch-snapshot.mjs")) return value;
        if (!observations.length) {
          observations.push("AIKIDO_THREAD");
          return { ...value, state: "AIKIDO_THREAD" };
        }
        const old = new Date(Date.now() - 180000).toISOString();
        const connection = nodes => ({ nodes, totalCount: nodes.length, pageInfo: { hasNextPage: false } });
        const checks = waits ? [{ __typename: "CheckRun", isRequired: true, name: "test",
          status: "COMPLETED", conclusion: "SUCCESS" }] : [];
        const pr = { state: "OPEN", isDraft: false, headRefOid: value.head, createdAt: old,
          mergeStateStatus: "CLEAN", reviewThreads: connection([]), reviewDecision: "APPROVED",
          baseRefName: "main", baseRepository: { nameWithOwner: value.baseRepository },
          headRepository: { nameWithOwner: value.headRepository },
          commits: { nodes: [{ commit: { oid: value.head, committedDate: old,
            statusCheckRollup: { contexts: connection(checks) } } }] } };
        const result = await snapshot(args, {
          gh: argv => argv[1] === "graphql" ? { data: { repository: { pullRequest: pr } } } :
            { total_count: 0, workflow_runs: [] },
          status: () => ({ components: [{ id: "br0l2tvcx85d", status: "operational" }] }),
        });
        observations.push(result.state);
        return result;
      };
      assert.equal((await runSite()).reason, rounds === 1 ? "failed" : "exhausted");
      assert.deepEqual(observations, rounds === 1 ? ["AIKIDO_THREAD"] :
        ["AIKIDO_THREAD", "WEBHOOK_MISSING_REOPENABLE", "CLEAN"]);
      assert.deepEqual(lanes, rounds === 1 ? ["now"] : ["now", "now", "contributed"]);
    });
  }
}

export function testEffectReconciliation(stage) {
  const { runnerFixture } = runnerTools(loadWiki);
  // Keep all three interruptions for each effect on the same ledger. Both
  // fixtures run the complete workflow and verify every effect exactly once.
  test("runner: reconcile pre-call, lost acknowledgement and unknown outcomes during " + stage, async t => {
    const { scenario, progress, pipeline, incoming } = await runnerFixture(t);
    const graph = structuredClone(pipeline);
    graph.max_concurrent_by_stage.verify_and_review = 1;
    const { site, runSite, directory, folder } = await scenario("faults", graph);
    site.incoming = incoming;
    const before = new Set(), completed = new Map(), counters = new Map(), recoveries = new Set();
    const names = new Set(), start = progress.submissions;
    site.faultPoint = (phase, name, id, result) => {
      if (name === "initial-state") return;
      const group = name.startsWith("relay-") ? "relay" : name;
      if (phase === "before") {
        if (before.has(id)) return;
        before.add(id);
      } else {
        counters.set(id, (counters.get(id) ?? 0) + 1);
        completed.set(id, result);
        names.add(group);
      }
      const late = /^(integration-|round-1-retro|retrospective-|relay|close-wave)/.test(group);
      if (stage === (late ? "settlement" : "execution")) {
        throw new Error("Interrupted " + phase + " " + group);
      }
    };
    const unknown = new Set();
    site.reconcile = ({ id }) => {
      if (!unknown.has(id)) {
        unknown.add(id);
        recoveries.add("unknown");
        return { status: "unknown" };
      }
      const status = completed.has(id) ? "verified" : "never-started";
      recoveries.add(status);
      return { status, output: completed.get(id) };
    };
    let finished = false;
    for (let turn = 0; turn < 90; turn++) {
      try {
        assert.equal((await runSite()).reason, "exhausted");
        finished = true;
        break;
      } catch (error) {
        assert.match(error.message, /^(Interrupted (before|after)|Uncertain effect requires reconciliation)/);
      }
    }
    assert.equal(finished, true);
    assert.deepEqual(recoveries, new Set(["never-started", "unknown", "verified"]));
    assert.deepEqual(before, new Set(completed.keys()));
    for (const name of ["round-1-lint-invoke", "claim-wave", "claim-now", "linked-worktree", "round-1-driver-invoke",
      "round-1-primary-invoke", "round-1-second-invoke", "round-1-e2e-invoke", "integration-1-driver-pr",
      "integration-1-submit", "integration-1-retire-timers", "integration-1-launch-evidence", "integration-1-retire",
      "round-1-retro-invoke", "round-1-retro-repair", "retrospective-evidence", "relay", "close-wave"]) {
      assert.ok(names.has(name), name);
    }
    assert.ok([...counters.values()].every(count => count === 1));
    assert.equal(progress.submissions - start, 1);
    assert.equal(progress.launches, 6);
    const final = JSON.parse(await read(folder, "state.json"));
    assert.equal(final.recap_disposition, "complete");
    assert.ok(Object.values(final.effects).every(entry => entry.digest));
    assert.equal((await readdir(directory)).filter(x => x.endsWith(".claim.json")).length, 1);
    assert.equal(JSON.parse(await readFile(folder + ".settled.json")).recap_sha256, digest(await read(folder, "recap.json")));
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
