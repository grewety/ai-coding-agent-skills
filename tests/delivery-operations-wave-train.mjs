import childProcess from "node:child_process";
import { boot, commitFixture, exampleId, loadWiki, markdown, privateNote, registerProject, repoPair, seedExistingBrief, wikiCli } from "./delivery-operations-fixture.mjs";
import assert from "node:assert/strict";
import fs, { fstatSync, writeFileSync } from "node:fs";
import { mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { generateKeyPairSync, sign } from "node:crypto";
import path from "node:path";
import nodeTest from "node:test";
import { fileURLToPath } from "node:url";
import { date, digest, exists, gitIn, note, privateFixtureDirectory, read, removeScratch, run, scratch, skills, snapshotFiles, write } from "./delivery-operations-fixture.mjs";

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

export function testWaveTrain({ test = nodeTest, loadWiki, waveFixture, recommendedIds, blockersFor }) {
  test("wave readiness ignores a shared category contract and retains package conflicts", async (t) => {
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
    assert.equal(recorded?.skill_version, "1.39.0");
    const recordedBytes = await read(root,recordedPath);
    await write(root,recordedPath,recordedBytes.replace(`"skill_version": "${recorded.skill_version}"`, '"skill_version": "1.7.2"'));
    assert.equal(inspectVaultBaseline(root).recorded.skill_version,"1.7.2");
    const manifest = JSON.parse(await read(root, manifestFile));
    for (const file of [claims, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
      "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs", "scripts/wiki-env-probe.mjs",
      "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/wiki-contribution-intake.mjs", "scripts/session-rotation.mjs",
      "scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
      "scripts/wiki-brief-grooming.mjs", "scripts/wiki-review-gates.mjs", "scripts/wiki-markdown.mjs"]) {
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

  const loadTrain = () => import(new URL("release-train-supervisor/scripts/wave-train.mjs", skills));

  test("short Wave-Train requests require explicit entry and reject ambiguous bounds", async (t) => {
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
    return { ...train, directory, grant, proposal };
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

export async function testWaveScopes(t, openSpecReports) {
  await t.test("OpenSpec 2.4 lifecycle pins and change diagnostics stay offline", async t => {
    const { repo } = await repoPair(t);
    const { inspectPlanning, validSpecKey, extractSpecNamesFromText } = await loadWiki("wiki-briefs");
    for (const key of ["a//b", "/a", "auth/../b", "auth/o--b", "b/", "a".repeat(201)]) assert.ok(!validSpecKey(key));
    assert.deepEqual([...extractSpecNamesFromText("specs/a/b/spec.md openspec/specs/auth/oauth-token/spec.md")],
      ["a/b", "auth/oauth-token"]);
    await mkdir(path.join(repo, "openspec/packs/presets"), { recursive: true });
    const config = text => write(repo, "openspec/config.yaml", text);
    const trigger = "{ on: change.apply.before, action: verify, mode: auto }";
    const source = ["lifecycle:", "  actions:", "    verify:", "      instructions: |", "        Review the build",
      "  triggers: [" + trigger + "]"].join("\n");
    const inspect = () => inspectPlanning(repo).lifecycle;
    await config(source);
    const summary = inspect();
    assert.equal(summary.status, "ok");
    assert.equal(summary.auto_triggers.length, 1);
    assert.match(summary.issues.join(), /untrusted mode: auto/);
    const { parseConfig } = await loadWiki("scaffold-paths");
    assert.equal(parseConfig("text: |\n  Review").text, "Review");
    for (const [marker, ending] of [["|", "\n"], ["|-", ""], ["|+", "\n\n\n"]]) {
      assert.equal(parseConfig("text: " + marker + "\n  Review\n\n\nnext: yes").text, "Review" + ending);
    }
    await config(source.replace("build", "build  \n\n"));
    assert.equal(inspect().lifecycle_sha256, summary.lifecycle_sha256);
    const pin = { trusted_lifecycle_sha256: summary.lifecycle_sha256 };
    assert.deepEqual(inspectPlanning(repo, {}, pin).findings, []);
    assert.deepEqual(inspectPlanning(repo, pin, { lifecycle_policy: "hold" }).findings, summary.issues);
    const guidance = "operations:\n  archive:\n    guidance:\n      - Before archiving: run npm test";
    await config(guidance + "\n" + source);
    const clean = inspectPlanning(repo, {}, pin);
    assert.deepEqual(clean.findings, []);
    assert.deepEqual(clean.lifecycle.operations, ["archive"]);
    assert.equal(clean.lifecycle.lifecycle_sha256, summary.lifecycle_sha256);
    assert.deepEqual(clean.lifecycle.auto_triggers, summary.auto_triggers);
    for (const bad of ["skillsScope: local", "githubCopilot: { cloudAgent: 1 }", "operations: []",
      "operations: { other: {} }", "operations: { apply: { guidance: text } }", "operations: ["]) {
      await config(bad + "\n" + source);
      const invalid = inspectPlanning(repo, {}, pin).lifecycle;
      assert.equal(invalid.status, "invalid", bad);
      assert.match(invalid.issues.join(), /Invalid/);
      assert.equal(invalid.lifecycle_sha256, summary.lifecycle_sha256, bad);
      assert.deepEqual(invalid.auto_triggers, summary.auto_triggers, bad);
    }
    await config(source.replace("build", "tests"));
    assert.match(inspectPlanning(repo, pin).findings.join(), /untrusted/);
    for (const bad of [source + "\nlifecycle: {}", source.replace("verify:", "verify: &unsafe"),
      source.replace("instructions:", "title: one\n      title: two\n      instructions:"),
      source.replace("auto", "always"), source.replace("action: verify", "action: missing"),
      source.replace(trigger, trigger + ", " + trigger), "lifecycle: *alias", "lifecycle: { policy: auto }",
      "presets: [{ path: C:foo, use: [demo] }]", "presets: [{ repo: remote, use: [demo] }]"]) {
      await config(bad);
      assert.equal(inspect().status, "invalid", bad);
    }
    await write(repo, "openspec/packs/presets/demo.yaml", source);
    const remote = sha => "{ repo: org/repo, sha: " + sha.repeat(40) + ", use: [remote] }";
    await config("presets: [{ path: packs, use: [demo] }, " + remote("a") + "]");
    const linked = inspect().lifecycle_sha256;
    assert.notEqual(linked, summary.lifecycle_sha256);
    assert.equal(inspect().auto_triggers.length, 1);
    await config("presets: [{ path: ./packs/, use: [demo] }, " + remote("A") + "]");
    assert.equal(inspect().lifecycle_sha256, linked);
    const trusted = { lifecycle_policy: "trusted" };
    const repin = () => ({ ...trusted, trusted_lifecycle_sha256: inspect().lifecycle_sha256 });
    await config("presets: [" + remote("a") + "]");
    assert.match(inspectPlanning(repo, trusted).findings.join(), /uninspected preset lifecycle \(remote\)/);
    const pinned = repin();
    assert.match(inspectPlanning(repo, { trusted_lifecycle_sha256: pinned.trusted_lifecycle_sha256 }).findings.join(),
      /uninspected preset lifecycle/);
    assert.deepEqual(inspectPlanning(repo, pinned).findings, []);
    await config("presets: [" + remote("b") + "]");
    assert.match(inspectPlanning(repo, pinned).findings.join(), /uninspected preset lifecycle/);
    assert.deepEqual(inspectPlanning(repo, repin()).findings, []);
    await config("presets: [{ path: packs, use: [missing] }]");
    assert.match(inspect().issues.join(), /uninspected preset lifecycle \(missing\)/);
    const outside = path.resolve(repo, "../outside/presets");
    await mkdir(outside, { recursive: true });
    await write(outside, "demo.yaml", source);
    await config('presets: [{ path: "../../outside", use: [demo] }]');
    const reads = t.mock.method(fs, "readFileSync");
    syncBuiltinESMExports();
    try {
      const escaped = inspect();
      assert.match(escaped.issues.join(), /uncontained local preset path/);
      assert.deepEqual(escaped.auto_triggers, []);
      assert.ok(!reads.mock.calls.some(call => call.arguments[0] === path.join(outside, "demo.yaml")));
    } finally {
      reads.mock.restore();
      syncBuiltinESMExports();
    }
    await mkdir(path.join(repo, "openspec/changes/area/sub"), { recursive: true });
    await mkdir(path.join(repo, "openspec/changes/demo/specs/area"), { recursive: true });
    await write(repo, "openspec/changes/area/sub/proposal.md", "# Proposal");
    await write(repo, "openspec/changes/demo/specs/area/notes.md", "# Delta");
    await write(repo, "openspec/changes/demo/.openspec.yaml", "preset: absent\nissue: 3\nx-extra: ok\nskip_specs: true");
    const findings = inspectPlanning(repo).findings.join();
    for (const pattern of [/nested change/, /unlinked preset/, /skip_specs/, /unknown .*issue/]) assert.match(findings, pattern);
    assert.doesNotMatch(findings, /x-extra/);
  });
  async function retirementFixture(t, external) {
    const { root, vault, repo } = await repoPair(t);
    const { initVault, addProject } = await loadWiki("scaffold");
    const { auditWave } = await loadWiki("wiki-wave-recap");
    boot(initVault, vault);
    const store = external ? path.join(root, "store") : repo;
    const spec = "openspec/specs/auth/token/spec.md";
    const archive = "openspec/changes/archive/2026-01-01-" + exampleId;
    for (const folder of ["openspec/specs/auth/token", archive + "/specs/auth/old"]) {
      await mkdir(path.join(store, folder), { recursive: true });
    }
    if (external) {
      gitIn(store, "init", "-qb", "main");
      await mkdir(path.join(store, ".openspec-store"));
      await write(store, ".openspec-store/store.yaml", "id: fork-one\n");
      await mkdir(path.join(repo, "openspec"));
      await write(repo, "openspec/config.yaml", "store: fork-one\n");
    }
    await write(store, spec, "See src.mjs\nSecond line\n");
    await write(store, archive + "/specs/auth/old/spec.md", "## REMOVED Requirements\n\n### Requirement: Old\n");
    await write(store, archive + "/.openspec.yaml", "schema: spec-driven\nretire_capabilities: true\n");
    await write(repo, "src.mjs", "export const test = true;\n");
    for (const dir of new Set([repo, store])) {
      gitIn(dir, "add", ".");
      commitFixture(dir);
    }
    await registerProject(root, vault, () => addProject(vault, { project: "alpha", repository: "team/alpha",
      repositoryRoot: repo, ...(external && { openspecStore: "fork-one", openspecStoreRoot: store }), confirm: true }));
    const lane = "projects/alpha/briefs/shipped/2026-01";
    await mkdir(path.join(vault, lane), { recursive: true });
    await write(vault, lane + "/" + exampleId + ".md", markdown({ data: {
      type: "brief", project: "alpha", slug: exampleId.slice(0, -27), change_id: exampleId, lane: "shipped",
      status: "shipped", updated: date, scope_specs: "auth/token, auth/old" }, body: "# Shipped\n" }));
    const header = { schema_version: 1, project: "alpha", wave_id: "audit" };
    const log = JSON.stringify({ ...header, events: [], complete: true });
    await write(root, "log.json", log);
    await write(root, "wave.json", JSON.stringify({ ...header, date, state: "completed", shipped_change_ids: [exampleId],
      friction_log: { source: "log.json", sha256: digest(log) } }));
    const audit = options => auditWave(vault, { project: "alpha", waveRecord: "wave.json", evidenceRoot: root, ...options }).drift;
    return { audit, root, repo, store, archive, spec };
  }
  await t.test("in-repo retirement requires a pure removal", async t => {
    const { audit, repo, archive } = await retirementFixture(t, false);
    assert.deepEqual(audit().retired_capabilities, ["auth/old"]);
    const delta = archive + "/specs/auth/old/spec.md";
    const removal = await read(repo, delta);
    for (const heading of ["## ADDED Requirements", "## MODIFIED Requirements", "  ##  MODIFIED Requirements"]) {
      await write(repo, delta, removal + "\n" + heading + "\n\n### Requirement: Still active\n");
      gitIn(repo, "add", delta);
      commitFixture(repo);
      assert.throws(() => audit(), /Missing canonical spec/);
    }
  });
  await t.test("nested drift binds clean pointer store and product commits and verifies retirement", async t => {
    const { audit, root, repo, store, archive, spec } = await retirementFixture(t, true);
    const { requests, retired_capabilities } = audit();
    assert.deepEqual(retired_capabilities, ["auth/old"]);
    assert.equal(audit({ allSpecs: true }).requests[0].capability, "auth/token");
    const [request] = requests;
    assert.equal(request.head, gitIn(repo, "rev-parse", "HEAD").trim());
    assert.equal(request.store_head, gitIn(store, "rev-parse", "HEAD").trim());
    assert.deepEqual(request.paths, ["src.mjs"]);
    const record = lines => write(root, "results.json", JSON.stringify([{ request_id: request.request_id,
      findings: [{ key: "missing", confirmed: true, type: "spec-ahead", summary: "Check token", citations: lines }] }]));
    await record([spec + ":2", "src.mjs:1"]);
    assert.ok(audit({ findings: "results.json" }).complete);
    await write(root, "results.json", JSON.stringify([{ request_id: request.request_id,
      findings: [{ key: "missing", confirmed: true, type: "spec-ahead", summary: "Check token",
        spec_citations: [spec + ":2"], code_citations: ["src.mjs:1"] }] }]));
    assert.ok(audit({ findings: "results.json" }).complete);
    await record([spec + ":2", "src.mjs:2"]);
    assert.throws(() => audit({ findings: "results.json" }), /Invalid drift citation/);
    commitFixture(store);
    assert.notEqual(audit().requests[0].request_id, request.request_id);
    await write(store, archive + "/.openspec.yaml", "schema: spec-driven\n");
    assert.throws(() => audit(), /clean OpenSpec store/);
    gitIn(store, "add", ".");
    commitFixture(store);
    assert.throws(() => audit(), /Missing canonical spec/);
  });
  await t.test("external store separates clean product worktrees from proposal and capability evidence", async t => {
    const { root, vault, repo } = await repoPair(t);
    const store = path.join(root, "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await write(store, ".openspec-store/store.yaml", "version: 1\n'id': fork-one # pinned\nremote: https://example.invalid/repo\n");
    await mkdir(path.join(store, "openspec/specs"), { recursive: true });
    await write(store, "openspec/config.yml", [
      "context: >-", "  Use foo: bar", "  store: ignored", "rules:", "  proposal:",
      "    - Use foo: bar", "operations:", "  apply:", "    guidance:", "      - >-", "        multi-line", "        continuation",
      "githubCopilot: {}", "presets: []", "lifecycle: {}", "references: [fork-one]",
    ].join("\n"));
    const { initVault } = await loadWiki("scaffold");
    const { lintNextBriefs } = await loadWiki("wiki-overlap");
    boot(initVault, vault);
    commitFixture(repo);
    const hooks = offlineOpenSpec(root);
    const bin = path.join(root, "fixture-bin");
    const windows = process.platform === "win32";
    const entry = path.join(bin, windows ? "node_modules/@fission-ai/openspec/bin/openspec.js" : "openspec");
    await mkdir(path.dirname(entry), { recursive: true });
    if (windows) await write(bin, "openspec.cmd", "@exit /b 1\n");
    await writeFile(entry, [
      "#!/usr/bin/env node",
      "if (process.env.OPENSPEC_NO_UPDATE_CHECK !== '1') process.exit(1);",
      "const reports = " + JSON.stringify(openSpecReports(windows)) + ";",
      "const report = reports[process.argv.slice(2).join(' ')];",
      "if (!report) process.exit(1);",
      "console.log(JSON.stringify(report));",
    ].join("\n"), { mode: 0o755 });
    const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault], {
      env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH },
    });
    const flags = ["--openspec-store", "fork-one", "--openspec-store-root", store];
    await registerProject(root, vault, () => invoke("project-add", "--project", "alpha", "--repository", "team/alpha",
      "--repository-root", repo, ...flags, "--confirm"));
    const file = "projects/alpha/PROJECT.md";
    const profile = await read(vault, file);
    assert.match(profile, /openspec_store: fork-one/);
    assert.ok(!profile.includes(store));
    const local = await read(vault, privateNote);
    const report = JSON.parse(invoke("env-probe", ...flags, "--json"));
    assert.equal(report.projects[1].reciprocalPointerStatus, "not-applicable");
    assert.ok(!report.verification.pendingActions.some(action => /reciprocal/i.test(action)));
    assert.equal(await read(vault, privateNote), local);
    assert.match(invoke("doctor", "--json"), /not-applicable \(external-store\)/);

    const id = "feature-01arz3ndektsv4rrffq69g5fav";
    await write(vault, `projects/alpha/briefs/next/${id}.md`, markdown({ data: {
      type: "brief", project: "alpha", slug: "feature", change_id: id, lane: "next", status: "ready",
      updated: date, depends_on: "none", scope_paths: "none", scope_specs: "planned",
    }, body: "# Brief\n" }));
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    assert.match(invoke("reconcile", "--json"), /"pending": false/);
    const plan = () => invoke("wave-plan", "--project", "alpha", "--max-drivers", "2", "--readiness-lint", "--json");
    const before = JSON.parse(plan());
    assert.equal(before.topSingle?.changeId, id);
    assert.deepEqual(before.readiness, []);
    const { doctor, wavePlan } = await loadWiki("wiki");
    const { readBindings } = await loadWiki("scaffold");
    const original = readBindings(local);
    const shared = local.replace(JSON.stringify(original), JSON.stringify([{ ...original[0],
      repository_root: path.join(root, "unused"), openspec_store_root: path.join(root, "unused-store"),
      ["repository_root_" + process.platform]: repo, ["openspec_store_root_" + process.platform]: store }]));
    await write(vault, privateNote, shared);
    const { findLocalBinding } = await loadWiki("wiki-briefs");
    assert.equal(findLocalBinding(shared, "Target Repository", "alpha", null, "team/alpha"), repo);
    assert.equal(JSON.parse(invoke("env-probe", "--json")).projects[1].repository_root, repo);
    assert.match(invoke("reconcile", "--json"), /"pending": false/);
    assert.equal(JSON.parse(plan()).topSingle?.changeId, id);
    assert.equal(await read(vault, privateNote), shared);
    const binding = { ...original[0] };
    delete binding.openspec_store_root;
    const setBinding = entry => write(vault, privateNote, local.replace(JSON.stringify(original), JSON.stringify([entry])));
    await setBinding(binding);
    const registry = stores => () => ({ status: 0, stdout: JSON.stringify({ stores, status: [] }) });
    const { checks } = doctor(vault, { ...hooks, listStores: registry([]) });
    assert.ok(checks.some(check => check.name === "local:alpha:store" && check.status === "fail" && /fork-one/.test(check.message)));
    assert.ok(checks.some(check => check.name === "gh"));
    const listStores = registry([{ id: "fork-one", root: store }]);
    const planned = wavePlan(vault, { ...hooks, project: "alpha", readinessLint: true, listStores });
    assert.equal(planned.topSingle?.changeId, id);
    assert.deepEqual(planned.readiness, []);
    await setBinding({ ...binding, repository_root: path.join(root, "absent") });
    const { envProbe } = await loadWiki("wiki-env-probe");
    const missing = envProbe(vault, { listStores, command: (file, args, options) =>
      args.includes("-C") ? childProcess.spawnSync(file, args, options) : {} });
    assert.equal(missing.projects[1].reciprocalPointerStatus, "checkout-unverified");
    assert.equal(missing.projects[1].openspecStoreRoot, store);
    const { createOverlapCheck } = await loadWiki("wiki-overlap");
    assert.doesNotThrow(() => createOverlapCheck(vault, "alpha", { listStores: () => assert.fail("unexpected registry lookup") }));
    assert.throws(() => wavePlan(vault, { project: "alpha", listStores }), /unverified/);
    await write(vault, privateNote, local);
    const wt = path.join(root, id);
    gitIn(repo, "worktree", "add", "-qb", "change/" + id, wt);
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    assert.equal(JSON.parse(plan()).topSingle?.changeId, id);
    const change = "openspec/changes/" + id;
    await mkdir(path.join(store, change, "specs/billing"), { recursive: true });
    assert.match(lintNextBriefs(vault, "alpha").join(), /Missing or invalid proposal/);
    await write(store, change + "/.openspec.yaml", "schema: custom\n");
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await mkdir(path.join(store, change, "docs"));
    await write(store, change + "/docs/plan.md", "See specs/auth/oauth/spec.md");
    await mkdir(path.join(store, change, "specs/auth/token"), { recursive: true });
    await write(store, change + "/specs/auth/token/spec.md", "# Token");
    await write(store, change + "/.openspec.yaml", "preset: demo\n");
    assert.match(lintNextBriefs(vault, "alpha").join(), /unlinked preset demo/);
    await write(store, change + "/.openspec.yaml", "schema: [");
    assert.match(lintNextBriefs(vault, "alpha").join(), /invalid .openspec.yaml/);
    await rm(path.join(store, change, ".openspec.yaml"));
    await write(store, change + "/proposal.md", "# Proposal\n");
    await write(store, change + "/specs/billing/spec.md", "# Billing\n");
    const other = await seedExistingBrief(vault, "alpha", "other", "Other");
    const now = `projects/alpha/briefs/now/${other}.md`;
    await write(vault, now, (await read(vault, now)).replace("lane: now", "scope_specs: billing\nlane: now"));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    const { checkVault } = await loadWiki("wiki-check");
    await write(vault, file, profile.replace("fork-one", "../private"));
    assert.ok(checkVault(vault).some(finding => finding.file === file && /openspec_store/.test(finding.message)));
    await write(vault, file, profile.replace("fork-one", "different"));
    assert.throws(() => lintNextBriefs(vault, "alpha"), /disagrees/);
    await write(vault, file, profile.replace("openspec_store: fork-one\n", ""));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await write(vault, file, profile.replace("openspec_store: fork-one", "openspec_mode: external-store"));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    await write(vault, file, profile.replace("openspec_store: fork-one\n", ""));
    await write(vault, privateNote, local.replace(/,"openspec_store":"fork-one","openspec_store_root":"[^"]+"/, ""));
    assert.match(lintNextBriefs(vault, "alpha").join(), /Missing change directory in matching worktree/);
    for (const checkout of [repo, wt]) assert.deepEqual(fs.readdirSync(checkout), [".git"]);
    await mkdir(path.join(repo, "openspec/.local"), { recursive: true });
    const configure = text => write(repo, "openspec/config.yaml", text);
    await configure("store: { id: fork-one, checkout: dedicated }\n");
    await write(repo, "openspec/.local/store-checkout.yaml", JSON.stringify({ project: repo, path: store, store: "fork-one" }));
    await write(repo, "openspec/.gitignore", ".local/\n");
    gitIn(repo, "add", "openspec");
    commitFixture(repo);
    await mkdir(path.join(wt, "openspec/.local"), { recursive: true });
    await write(wt, "openspec/config.yaml", await read(repo, "openspec/config.yaml"));
    const checkout = "openspec/.local/store-checkout.yaml";
    await write(wt, checkout, await read(repo, checkout));
    assert.match(lintNextBriefs(vault, "alpha").join(), /worktree-lifecycle/);
    await write(wt, checkout, JSON.stringify({ project: wt, path: store, store: "fork-one" }));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    const empty = path.join(root, "empty-store");
    await mkdir(path.join(empty, ".openspec-store"), { recursive: true });
    await write(empty, ".openspec-store/store.yaml", "id: fork-one\n");
    await write(wt, checkout, JSON.stringify({ project: wt, path: empty, store: "fork-one" }));
    assert.deepEqual(lintNextBriefs(vault, "alpha"), []);
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), e => /spec_overlap/.test(e.stdout));
    const { reconcile } = await loadWiki("wiki");
    const verify = pattern => {
      assert.match(JSON.stringify(doctor(vault, { ...hooks, listStores }).checks), pattern);
      assert.match(reconcile(vault, { listStores }).messages.join(), pattern);
      const observation = envProbe(vault, { listStores, command: (file, args, options) =>
        args.includes("-C") ? childProcess.spawnSync(file, args, options) : {} });
      assert.match(observation.projects[1].relationships.join(), pattern);
    };
    await configure("store: { id: fork-one, checkout: dedicated }\n");
    gitIn(vault, "add", "--all");
    commitFixture(vault);
    assert.deepEqual(wavePlan(vault, { ...hooks, project: "alpha", readinessLint: true }).readiness, []);
    await configure("store: [");
    verify(/root_pointer_invalid/);
    const pointer = "store: fork-one\nskillsScope: project\ngithubCopilot: { cloudAgent: false }\n";
    await configure(pointer + "presets: []\nlifecycle: {}\nreferences: [ignored]\ncontext: text\nrules: {}\noperations: {}\n");
    verify(/inertPointerDeclarations: references, presets, lifecycle, context, rules, operations/);
    await configure(pointer);
    assert.doesNotMatch(reconcile(vault, { listStores }).messages.join(), /inertPointerDeclarations/);
    await write(store, "openspec/config.yml", "references: [fork-one, { id: missing, remote: https://example.invalid }]");
    verify(/Unavailable OpenSpec reference: missing/);
    await write(store, "openspec/config.yml", [
      "skillsScope: ignored-in-store", "githubCopilot: { cloudAgent: ignored }",
      "operations:", "  apply: { guidance: [Review] }", "  archive:", "    guidance:",
      "      - Before archiving: run npm test",
      "lifecycle:", "  actions: { check: { instructions: Review } }",
      "  triggers: [{ on: custom.review, action: check, mode: auto }]",
    ].join("\n"));
    verify(/untrusted mode: auto/);
    assert.match(lintNextBriefs(vault, "alpha", { listStores }).join(), /untrusted mode: auto/);
    const summary = doctor(vault, { ...hooks, listStores }).checks.find(check => check.name === "local:alpha:lifecycle").lifecycle;
    assert.match(summary.lifecycle_sha256, /^[a-f0-9]{64}$/);
    const probe = JSON.parse(invoke("env-probe", ...flags, "--json"));
    const lifecycle = probe.projects.find(entry => entry.project_key === "alpha").lifecycle;
    for (const result of [summary, probe.projects.find(entry => entry.project_key === "alpha")]) {
      assert.equal(result.skillsScope, "project");
      assert.deepEqual(result.operations, ["apply", "archive"]);
    }
    assert.equal(lifecycle.lifecycle_sha256, summary.lifecycle_sha256);
    assert.equal(summary.status, "ok");
    assert.deepEqual(summary.auto_triggers, lifecycle.auto_triggers);
    assert.deepEqual(lifecycle.auto_triggers, [{ on: "custom.review", action: "check", mode: "auto" }]);
    const { renderOverview } = await loadWiki("wiki-env-probe");
    assert.ok(renderOverview(probe).includes("alpha lifecycle ok, SHA-256 " + summary.lifecycle_sha256 + ", automatic triggers 1."));
    const previous = await read(vault, privateNote);
    const [active] = readBindings(previous);
    await setBinding({ ...active, trusted_lifecycle_sha256: summary.lifecycle_sha256 });
    assert.deepEqual(lintNextBriefs(vault, "alpha", { listStores }), []);
    await write(vault, privateNote, previous);
    await mkdir(path.join(repo, "openspec/changes"));
    verify(/root_pointer_ignored/);
    await configure("store: [");
    verify(/root_pointer_invalid/);
  });
  const { root, vault, repo } = await repoPair(t);
  const { initVault, addProject } = await loadWiki("scaffold"); boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, {project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true}));
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault]);
  const a = await seedExistingBrief(vault, "alpha", "one", "One");
  const b = await seedExistingBrief(vault, "alpha", "two", "Two");
  const first = `projects/alpha/briefs/now/${a}.md`, second = `projects/alpha/briefs/now/${b}.md`;
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: none\nscope_specs: shared\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /spec_overlap/.test(error.stdout));
  await write(vault, second, (await read(vault, second)).replace("scope_specs: shared", "scope_specs: other"));
  assert.match(invoke("overlap-check", "--project", "alpha", a, b), /overlap-check ok/);
  await write(vault, first, (await read(vault, first)).replace("scope_specs: shared", "scope_specs: billing/invoices"));
  const pathScope = (await read(vault, second)).replace("scope_paths: none", "scope_paths: openspec/specs/billing/invoices/spec.md");
  await write(vault, second, pathScope);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), (error) => /path_overlap/.test(error.stdout));
  const withPunctuation = note(pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: docs"));
  const { overlapCheck } = await loadWiki("wiki");
  for (const reference of ["openspec/specs/billing/invoices.", "openspec/specs/billing/invoices/",
    "[Requirements](openspec/specs/billing/invoices/spec.md#requirements)"]) {
    withPunctuation.body = `# Brief\n\n## Scope\n\nUpdate ${reference} and **openspec/specs/billing/taxes/spec.md**.\n`;
    await write(vault, second, markdown(withPunctuation));
    const compared = overlapCheck(vault, { project: "alpha", changeIds: [a, b] });
    assert.deepEqual(compared.briefs[1].specs, ["billing/invoices", "billing/taxes", "other"]);
    assert.ok(compared.conflicts.some(({ type }) => type === "spec_overlap"));
  }
  const projectFile = "projects/alpha/PROJECT.md";
  const project = await read(vault, projectFile);
  await rm(path.join(vault, projectFile));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Missing or invalid PROJECT.md/);
  await write(vault, projectFile, project.replace(/^(repo|repository):.*\n/gm, ""));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /disagrees with private binding/);
  await write(vault, projectFile, project);
  await write(vault, second, pathScope.replace("scope_paths: openspec/specs/billing/invoices/spec.md", "scope_paths: none"));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: none", "scope_paths: none, docs"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", a, b), /Invalid explicit brief scope/);
}
