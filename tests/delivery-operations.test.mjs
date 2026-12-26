import { fixtureTest, testChildEnvironment } from "./test-shards.mjs";
import childProcess from "node:child_process";
import fs from "node:fs";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import {
  boot, commitFixture, date, digest, exampleId, exists, gitIn, loadWiki, markdown, privateNote,
  privateFixtureDirectory, read, registerProject, removeScratch, repoPair, run, scratch, seedExistingBrief, snapshotFiles, wiki, wikiCli, write,
} from "./delivery-operations-fixture.mjs";
import "./delivery-operations-workflows.mjs";
import { offlineOpenSpec, testCoreRotation } from "./delivery-operations-wave-train.mjs";

async function testWindowsCoreDrivers(t) {
  const { invocation, runCoreLifecycle, selectCoreProfile } = await import("../skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs");
  await t.test("plain and test profiles enforce their launch restrictions", () => {
    assert.throws(() => selectCoreProfile({ adapter: "core", profile: "test", probe: "echo", space: "alpha" }, "win32", {}),
      /isolated Core without a space override/);
    const plain = { adapter: "core", profile: "regular", route: "plain", agent: "codex" };
    for (const readOnly of [undefined, false, "true"]) {
      assert.throws(() => selectCoreProfile({ ...plain, readOnly }, "win32", {}), /explicitly authorized read-only review/);
    }
    const approved = { ...plain, readOnly: true };
    assert.equal(selectCoreProfile(approved, "win32", {}), "regular");
    const exe = "C:\\Tools\\codex.exe";
    const custody = { platform: "win32", cwd: "C:\\Fixture\\worktree", privateRoots: ["C:\\Fixture\\private"],
      canonicalize: file => file };
    for (const args of [["-s", "workspace-write"], ["--sandbox", "read-only"], ["--sandbox=read-only"],
      ["-s=read-only"], ["-c", 'sandbox_mode="read-only"'],
      ['--config=sandbox_workspace_write.writable_roots=["C:/Fixture/worktree"]']]) {
      assert.throws(() => invocation({ ...approved, args }, exe, custody), /fixed read-only sandbox/);
    }
    const { argv } = invocation(approved, exe, custody);
    assert.deepEqual(argv.slice(argv.indexOf("-s"), argv.indexOf("-s") + 2), ["-s", "read-only"]);
    assert.equal(argv.filter(option => option === "-s").length, 1);
  });
  const root = await scratch(t);
  const codex = "C:\\Tools\\codex.EXE";
  const base = { profile: "regular", route: "integrated", direct: true, callerId: "t1",
    agent: "codex", name: "fixture-driver", launch: [codex, "--no-daemon"], attempt: "fixture",
    coreId: "a".repeat(32), workspace: { path: root, id: "fixture-worktree" }, prompt: "Keep $USD literal.",
    readyMarker: "READY", timeoutSeconds: 10, completed: text => text.endsWith("COMPLETE") };
  const expectedSpace = ["herdr.space=alpha", "ovis.workspace=team"];
  for (const example of [
    { name: "inherits", expected: expectedSpace },
    { name: "override", space: "beta", expected: ["herdr.space=beta"] },
    { name: "same-override", space: "alpha", expected: expectedSpace },
    { name: "outside-space", callerLabels: {}, expected: [] },
    { name: "no-caller", callerId: null, expected: [] },
    { name: "failed-caller", missingCaller: true, refusal: /caller/ },
    { name: "explicit-space-without-caller-proof", space: "alpha", missingCaller: true, expected: ["herdr.space=alpha"] },
    { name: "test-isolation", profile: "test", route: "probe", direct: false, expected: [] },
    { name: "antigravity", agent: "agy", foregroundName: "agy", app: "antigravity", launch: ["C:\\Tools\\agy.exe"] },
    { name: "path-prefixed-argv", foregroundName: "node.EXE", app: null },
    { name: "foreground-shell", foregroundName: "C:\\Tools\\bash.EXE", failure: /startup deadline/ },
    { name: "argv-shell", argv0: "C:\\Tools\\cmd.exe", failure: /startup deadline/ },
    { name: "mismatched-status", app: "claude-code", failure: /startup deadline/ },
    { name: "message-failed-observed", firstMessageSent: false, failure: /startup deadline/ },
    { name: "message-failed-receipt", receiptSent: false, failure: /initial message was not sent/ },
    { name: "space-mismatch", wrongSpace: true, failure: /outside the resolved space/ },
  ]) await t.test(example.name, async () => {
    let ticking = 0;
    let output;
    let sent;
    let argv;
    let callerReads = 0;
    const request = { ...base, ...example };
    const result = await runCoreLifecycle(request, {
      persist() {},
      identify(file) { assert.equal(file, root); return request.workspace; },
      now: () => ticking,
      pause: async ms => { ticking += ms; },
      call(args) {
        const [verb, json, target] = args;
        const missing = () => Object.assign(new Error("not found"), { status: 3, stderr: '{"error":{"kind":"not_found"}}' });
        assert.equal(json, "--json");
        if (verb === "server") return JSON.stringify({ version: "0.1.23", core: { id: request.coreId } });
        if (verb === "get") {
          if (target === "t1") {
            callerReads++;
            if (example.missingCaller) throw missing();
            return JSON.stringify({ address: "t1", state: "live", labels: example.callerLabels ?? {
              "herdr.space": "alpha", "ovis.workspace": "team", "herdr.tab": "tab", "herdr.seen": "1",
            } });
          }
          if (output) return JSON.stringify(output);
          throw missing();
        }
        if (verb === "run") {
          assert.equal(argv, undefined);
          argv = args;
          const split = args.indexOf("--");
          assert.deepEqual(args.slice(split + 1), request.launch);
          const labels = Object.fromEntries(args.slice(0, split).flatMap((arg, i) =>
            arg === "--label" ? [args[i + 1].split("=")] : []));
          assert.deepEqual(Object.entries(labels).filter(([key]) => key !== "attempt").map(pair => pair.join("=")),
            example.expected ?? expectedSpace);
          if (example.wrongSpace) labels["herdr.space"] = "stray";
          const observedArgv = [example.argv0 ?? request.launch[0], ...request.launch.slice(1)];
          const foregroundName = example.foregroundName ?? "codex.exe";
          output = { name: request.name, address: "t2", cwd: root, state: "live", created_ms: 10, pid: 24, labels,
            argv: observedArgv, foreground: { pid: 25, cwd: root, name: foregroundName, argv: [foregroundName, ...observedArgv.slice(1)] },
            status: example.app === null ? null : { app: example.app ?? "codex", state: "working" },
            ...(example.firstMessageSent === false && { first_message: { sent: false } }) };
          return JSON.stringify({ address: "t2", first_message: { sent: example.receiptSent ?? true } });
        }
        if (verb === "read") return JSON.stringify({ text: sent ? "READY\nCOMPLETE" : "READY" });
        if (verb === "send") { sent = args[3]; return "{}"; }
        if (verb === "wait") return "{}";
        if (verb === "kill") { Object.assign(output, { state: "killed", foreground: null, status: null }); return "{}"; }
        if (verb === "rm") { output = null; return "{}"; }
        assert.fail(args.join(" "));
      },
    });
    if (example.refusal) {
      assert.equal(argv, undefined);
      assert.match(result.failure, example.refusal);
    } else if (example.failure) {
      assert.equal(sent, undefined);
      assert.match(result.failure, example.failure);
      assert.equal(result.terminalRemoved, true);
      assert.equal(result.cleanupFailure, undefined);
      assert.equal(output, null);
    } else {
      assert.equal(sent, request.prompt);
      assert.equal(result.completed, true);
      assert.equal(result.terminalRemoved, true);
    }
    if (example.profile === "test") assert.equal(callerReads, 0);
  });
}

async function portfolioFixture(t, { prepare, listStores } = {}) {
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

const scheduled = (plan) => plan.recommendation.briefs.map(({ changeId }) => changeId);

const excludedBy = (plan, project, type) => plan.excluded.some(({ brief, blockers }) =>
  brief.project === project && blockers.some((blocker) => blocker.type === type));

fixtureTest("heartbeat is fast, offline, pause-first and dispatches only eligible work", async (t) => {
  const { put, records, vault, repositories, portfolio, budget, outcome } = await portfolioFixture(t);
  const args = ["--all-projects"];
  const { heartbeat } = await loadWiki("wiki-heartbeat");
  const at = "2026-01-12T12:00:00Z";
  let onlineCalls = 0;
  const start = performance.now();
  const idle = portfolio("heartbeat", args);
  const elapsed = Math.round(performance.now() - start);
  const cliBudgetMs = process.platform === "win32" ? 5000 : 2000;
  assert.ok(elapsed < cliBudgetMs, `offline idle heartbeat took ${elapsed} ms`);
  assert.deepEqual(idle, { schema_version: 1, action: "noop", reason: "idle",
    signals: [], proposed: [], halts: [], selected: [], projects: ["alpha", "beta"] });
  const providers = { online: () => { onlineCalls += 1; return []; } };
  const options = { project: "alpha", "records-root": records, now: at };
  const inProcessStart = performance.now();
  assert.equal(heartbeat(vault, options, providers).action, "noop");
  const inProcessElapsed = Math.round(performance.now() - inProcessStart);
  assert.ok(inProcessElapsed < 2000, `in-process idle heartbeat took ${inProcessElapsed} ms`);
  assert.equal(onlineCalls, 0);
  assert.equal(heartbeat(vault, { ...options, online: true }, providers).action, "noop");
  assert.equal(onlineCalls, 1);
  const extraPause = path.join(records, "scheduler.pause");
  await write(records, "wave-train.pause", "");
  const pauseOptions = { ...options, online: true, "pause-file": extraPause };
  const globallyPaused = heartbeat(vault, pauseOptions, providers);
  assert.equal(globallyPaused.action, "halt");
  assert.equal(globallyPaused.reason, "pause-file");
  assert.equal(onlineCalls, 1);
  await rm(path.join(records, "wave-train.pause"));
  await write(records, "scheduler.pause", "");
  const locallyPaused = heartbeat(vault, pauseOptions, providers);
  assert.equal(locallyPaused.action, "halt");
  assert.equal(locallyPaused.reason, "pause-file");
  assert.equal(onlineCalls, 1);
  await rm(extraPause);
  const alpha = await put("alpha", "alpha-next");
  const beta = await put("beta", "beta-next");
  await put("beta", "governance", { gate: "human-required", priority: 999 });
  await put("beta", "incomplete", { depends_on: "", priority: 998 });
  const dispatch = portfolio("heartbeat", [...args, "--max-drivers", "2"]);
  assert.equal(dispatch.action, "dispatch");
  assert.deepEqual(dispatch.selected.map(({ changeId }) => changeId), [alpha, beta]);
  await put("alpha", "occupied", {}, "now");
  assert.equal(portfolio("heartbeat", ["--project", "beta", "--max-drivers", "1"]).action, "noop");
  await write(repositories.alpha, "dirty.md", "dirty");
  assert.equal(portfolio("heartbeat", [...args, "--max-drivers", "2"]).selected[0].changeId, beta);
  await rm(path.join(repositories.alpha, "dirty.md"));
  await write(records, "portfolio-alpha-budget.json", "{");
  assert.equal(portfolio("heartbeat", ["--project", "alpha"]).reason, "corrupt-state");
  assert.equal(portfolio("heartbeat", [...args, "--max-drivers", "2"]).selected[0].changeId, beta);
  await rm(path.join(records, "portfolio-alpha-budget.json"));
  budget(["--project", "alpha", "--daily-runs", "1", "--record-run", "spent"]);
  assert.equal(portfolio("heartbeat", ["--project", "alpha"]).reason, "budget-paused");
  outcome("beta", beta, "fail-1", "fail");
  outcome("beta", beta, "fail-2", "fail");
  assert.equal(portfolio("heartbeat", args).action, "halt");
  outcome("beta", beta, "fail-3", "fail");
  assert.equal(portfolio("heartbeat", ["--project", "beta"]).reason, "circuit-open");
});

fixtureTest("heartbeat blocks pending governance while allowing an eligible sibling to dispatch", async (t) => {
  const { put, records, vault, portfolio } = await portfolioFixture(t);
  const name = "portfolio-alpha-signals.json";
  const alpha = ["--project", "alpha"];
  const record = {
    schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:05:00Z",
    signals: [{ kind: "flaky-tests", key: "regression", baseline: 2, target: 0 }],
    pending: [{ kind: "decision-card", count: 1 }, { kind: "halt", count: 2 }],
  };
  const awaitingDecision = { project: "alpha", reason: "pending-governance", pending: record.pending };
  const alphaId = await put("alpha", "alpha-next");
  await write(records, name, JSON.stringify(record));
  const only = portfolio("heartbeat", alpha);
  assert.equal(only.action, "halt");
  assert.equal(only.reason, "pending-governance");
  assert.deepEqual(only.halts, [awaitingDecision]);
  assert.deepEqual(only.selected, []);
  const noDispatchableSibling = portfolio("heartbeat", ["--all-projects"]);
  assert.equal(noDispatchableSibling.action, "halt");
  assert.equal(noDispatchableSibling.reason, "pending-governance");
  const betaId = await put("beta", "beta-next");
  const mixed = portfolio("heartbeat", ["--all-projects"]);
  assert.equal(mixed.action, "dispatch");
  assert.deepEqual(mixed.selected.map(({ changeId }) => changeId), [betaId]);
  assert.deepEqual(mixed.halts, [awaitingDecision]);

  await rm(path.join(vault, "projects/alpha/briefs/next", `${alphaId}.md`));
  record.updated_at = "2026-01-12T12:00:00Z";
  await write(records, name, JSON.stringify(record));
  const noStaging = portfolio("heartbeat", [...alpha, "--propose-later"]);
  assert.equal(noStaging.action, "halt");
  assert.equal(noStaging.reason, "pending-governance");
  assert.deepEqual(noStaging.proposed, []);
  const later = path.join(vault, "projects/alpha/briefs/later");
  assert.deepEqual((await readdir(later)).filter((name) => name.endsWith(".md")), []);

  await write(records, name, JSON.stringify({ ...record, pending: [{ kind: "halt", count: 0 }] }));
  const { heartbeat } = await loadWiki("wiki-heartbeat");
  const lateStop = heartbeat(vault, { project: "alpha", "records-root": records, now: record.updated_at,
    "propose-later": true }, {
    local: () => {
      writeFileSync(path.join(records, name), JSON.stringify(record));
      return [];
    },
  });
  assert.equal(lateStop.action, "halt");
  assert.deepEqual(lateStop.halts, [awaitingDecision]);
  assert.deepEqual(lateStop.proposed, []);
  assert.deepEqual((await readdir(later)).filter((name) => name.endsWith(".md")), []);
});

fixtureTest("heartbeat accepts bounded ledger clock skew and rejects events beyond it", async (t) => {
  const { put, records, portfolio, budget } = await portfolioFixture(t);
  const id = await put("alpha", "alpha-next");
  const select = ["--project", "alpha"];
  const ahead = new Date(Date.now() + 30_000).toISOString();
  budget([...select, "--record-run", "cross-host-clock"], ahead);
  const accepted = portfolio("heartbeat", select, null);
  assert.equal(accepted.action, "dispatch");
  assert.equal(accepted.selected[0].changeId, id);
  budget([...select, "--daily-runs", "1"], ahead);
  assert.equal(portfolio("heartbeat", select, null).reason, "budget-paused");
  const name = "portfolio-alpha-budget.json";
  const ledger = JSON.parse(await read(records, name));
  ledger.entries[0].at = Date.now() + 120_000;
  await write(records, name, JSON.stringify(ledger));
  const corrupt = portfolio("heartbeat", select, null);
  assert.equal(corrupt.action, "halt");
  assert.equal(corrupt.reason, "corrupt-state");
});

fixtureTest("heartbeat accepts observation clock skew while preserving the explicit replay cutoff", async (t) => {
  const { records, vault } = await portfolioFixture(t);
  const { heartbeat } = await loadWiki("wiki-heartbeat");
  const now = Date.parse("2026-01-12T12:00:00Z");
  const options = { project: "alpha", "records-root": records };
  const providers = { local: () => [] };
  const evidence = {
    schema_version: 1, project: "alpha", pending: [],
    signals: [{ kind: "flaky-tests", key: "regression", baseline: 2, target: 0 }],
  };
  const save = (offset) => write(records, "portfolio-alpha-signals.json", JSON.stringify({
    ...evidence, updated_at: new Date(now + offset).toISOString(),
  }));
  const runAt = (opts) => {
    t.mock.timers.enable({ apis: ["Date"], now });
    try { return heartbeat(vault, opts, providers); }
    finally { t.mock.timers.reset(); }
  };
  await save(60_000);
  const live = runAt(options);
  assert.equal(live.reason, "signals-found-read-only");
  assert.deepEqual(live.signals.map(({ kind }) => kind), ["flaky-tests"]);
  const replay = runAt({ ...options, now: new Date(now).toISOString() });
  assert.notEqual(replay.reason, "corrupt-state");
  assert.deepEqual(replay.signals, []);
  await save(60_001);
  const corrupt = runAt(options);
  assert.equal(corrupt.action, "halt");
  assert.equal(corrupt.reason, "corrupt-state");
});

fixtureTest("heartbeat harvests all evidence classes, measures ROI and bounds Later writes", async (t) => {
  await t.test("external store headroom measures untracked store specs", async t => {
    const { primary, portfolio } = await portfolioFixture(t);
    const store = path.join(path.dirname(primary), "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: fork\n");
    await mkdir(path.join(store, "openspec/specs/billing"), { recursive: true });
    await write(store, "openspec/specs/billing/spec.md", " ".repeat(43000));
    const local = await read(primary, privateNote);
    await write(primary, privateNote, local.replace('{"repository":"team/alpha"', () =>
      '{"openspec_store_root":' + JSON.stringify(store) + ',"repository":"team/alpha"'));
    const result = portfolio("heartbeat", ["--project", "alpha"]);
    assert.ok(result.signals.some(row => row.kind === "spec-bytes" && row.roi_metric.baseline === 43000));
    await mkdir(path.join(store, "openspec/specs", "deep/".repeat(9)), { recursive: true });
    assert.equal(portfolio("heartbeat", ["--project", "alpha"]).reason, "signal-evidence-unavailable");
  });
  const { outcome, put, records, repositories, vault, portfolio } = await portfolioFixture(t);
  const privateEvidence = (signals, updated_at = "2026-01-12T12:00:00Z") =>
    write(records, "portfolio-alpha-signals.json", JSON.stringify({ schema_version: 1, project: "alpha", updated_at, signals, pending: [] }));
  const rows = [
    { kind: "main-ci", key: "CI", baseline: 1, target: 0 },
    { kind: "security", key: "Regression", baseline: 2, target: 0 },
    { kind: "ci-wall-time", key: "Wall", baseline: 100, target: 98 },
    { kind: "flaky-tests", key: "Timing", baseline: 4, target: 0 },
  ];
  const args = ["--project", "alpha"];
  await privateEvidence([rows[2]]);
  const low = portfolio("heartbeat", [...args, "--propose-later"]);
  assert.equal(low.reason, "roi-floor-not-met");
  assert.deepEqual(low.proposed, []);
  await privateEvidence(rows, "9999-01-01T00:00:00Z");
  assert.equal(portfolio("heartbeat", args).reason, "corrupt-state");
  await privateEvidence(rows);
  for (const dir of ["scripts", "openspec/specs/fixture", "runbooks", "skills/category/fixture/references"]) {
    await mkdir(path.join(repositories.alpha, dir), { recursive: true });
  }
  await write(repositories.alpha, "scripts/large.mjs", " ".repeat(50_000));
  await write(repositories.alpha, "openspec/specs/fixture/spec.md", " ".repeat(43_000));
  await write(repositories.alpha, "runbooks/pitfalls.md", "1. Rule\n".repeat(14));
  await write(repositories.alpha, "skills/category/fixture/SKILL.md", "# Fixture");
  for (let index = 0; index < 45; index += 1) {
    await write(repositories.alpha, `skills/category/fixture/references/note-${index}.md`, "fixture");
  }
  gitIn(repositories.alpha, "add", "--all");
  commitFixture(repositories.alpha);
  await mkdir(path.join(vault, "logs/wave-recaps/alpha"), { recursive: true });
  const { auditPitfalls } = await loadWiki("wiki-wave-recap");
  const { checkLogs } = await loadWiki("wiki-check");
  await t.test("recap recognizes inline external tags outside fences", () => {
    const audit = auditPitfalls(vault, [
      "## Active Rules", "1. Keep `[external]`", "2. Keep [external]", "3. Pending",
      "   ~~~", "   `[external]`", "4. Example [external]", "   ~~~", "4. Fix [fix: [[pending]]]",
    ].join("\n"));
    assert.equal(audit.active_count, 4);
    assert.equal(audit.untracked_count, 1);
  });
  await t.test("recap paths require one project and a valid wave slug", () => {
    const invalid = ["alpha.md", "alpha/sub/wave.md", "alpha/-wave.md", "A/wave.md", "alpha/" + "a".repeat(101) + ".md"];
    const findings = [];
    checkLogs(["alpha/wave-1.md", ...invalid].map(name => ["logs/wave-recaps/" + name, "# Wave"]), findings);
    assert.deepEqual(findings.map(item => item.file), invalid.map(name => "logs/wave-recaps/" + name));
  });
  for (const [wave_id, date] of [["first", "2026-01-10"], ["second", "2026-01-11"]]) {
    await write(vault, `logs/wave-recaps/alpha/${wave_id}.json`, JSON.stringify({
      schema_version: 1, project: "alpha", wave_id, date, state: "completed",
      friction: { status: "measured", counts: { cli_error: 2 } },
      signals: [{ kind: "ci-wall-time", key: " wall ", baseline: 200, target: 197 }],
    }));
  }
  const before = gitIn(vault, "status", "--porcelain");
  const found = portfolio("heartbeat", args);
  assert.equal(found.reason, "signals-found-read-only");
  assert.equal(gitIn(vault, "status", "--porcelain"), before);
  assert.deepEqual(new Set(found.signals.map(({ kind }) => kind)), new Set([
    ...rows.map(({ kind }) => kind), "script-bytes", "spec-bytes", "pitfalls-count", "skill-files", "friction",
  ]));
  const signalByKind = (kind) => found.signals.find((item) => item.kind === kind);
  assert.equal(signalByKind("ci-wall-time").roi_metric.baseline, 100);
  assert.equal(signalByKind("security").gate, "human-required");
  assert.deepEqual(signalByKind("skill-files").roi_metric,
    { metric: "skill-files", baseline: 46, target: 39, delta: 7, unit: "files", score: 7 / 46 });
  assert.ok(signalByKind("script-bytes").roi_metric.target < 49_500 * 0.85);
  assert.ok(signalByKind("script-bytes").roi_metric.score >= 0.15);
  const privateConfig = "portfolio-alpha-signals.json";
  const evidence = JSON.parse(await read(records, privateConfig));
  await write(records, privateConfig, JSON.stringify({ ...evidence, headroom_thresholds: { "script-bytes": 50_001 } }));
  assert.ok(!portfolio("heartbeat", args).signals.some(({ kind }) => kind === "script-bytes"));
  await write(records, privateConfig, JSON.stringify({ ...evidence, headroom_thresholds: { "script-bytes": "50001" } }));
  assert.equal(portfolio("heartbeat", args).reason, "corrupt-state");
  await write(records, privateConfig, JSON.stringify(evidence));
  for (const [lane, kind] of [["now", "main-ci"], ["next", "security"], ["later", "flaky-tests"], ["parked", "script-bytes"]]) {
    await put("alpha", `${lane}-duplicate`, { status: "parked", signal_key: signalByKind(kind).signal_key.toUpperCase() }, lane);
  }
  const waiting = await put("alpha", "waiting-signal", { signal_key: signalByKind("spec-bytes").signal_key }, "contributed");
  assert.ok(!portfolio("heartbeat", args).signals.some(item => item.kind === "spec-bytes"));
  await rm(path.join(vault, "projects/alpha/briefs/contributed/" + waiting + ".md"));
  const quarantined = signalByKind("friction").change_id;
  outcome("alpha", quarantined, "friction-1", "fail");
  outcome("alpha", quarantined, "friction-2", "fail");
  const staged = portfolio("heartbeat", [...args, "--propose-later", "--max-proposals", "2"]);
  assert.equal(staged.reason, "signals-proposed-to-later");
  assert.equal(staged.proposed.length, 2);
  assert.match(staged.next_action, /linked vault worktree.*primary checkout clean/);
  assert.deepEqual(new Set(staged.signals.map(({ kind }) => kind)),
    new Set(["ci-wall-time", "spec-bytes", "pitfalls-count", "skill-files"]));
  for (const item of staged.proposed) {
    const note = await read(vault, `projects/alpha/briefs/later/${item.change_id}.md`);
    assert.match(note, /^lane: later$/m);
    assert.deepEqual(JSON.parse(note.match(/^roi_metric: (.+)$/m)[1]), item.roi_metric);
    assert.ok(item.roi_metric.score >= 0.1);
  }
  const remaining = portfolio("heartbeat", [...args, "--propose-later"]);
  assert.equal(remaining.proposed.length, 1);
  assert.ok(remaining.proposed[0].roi_metric.score >= 0.15);
  assert.equal(portfolio("heartbeat", [...args, "--propose-later"]).reason, "roi-floor-not-met");
  const projectNote = "projects/alpha/PROJECT.md";
  await write(vault, projectNote, (await read(vault, projectNote)).replace(/^---\r?\n/, "---\nroi_floor: NaN\n"));
  assert.equal(portfolio("heartbeat", args).reason, "corrupt-state");
});

fixtureTest("portfolio digest renders measured outcomes, budget, circuits and pending counts without private text", async (t) => {
  const { budget, invoke, outcome, portfolio, records, vault } = await portfolioFixture(t);
  const id = exampleId;
  const secret = "C:\\fixture\\private-user\\token.txt";
  await mkdir(path.join(vault, "projects/alpha/briefs/shipped/2026-01"), { recursive: true });
  await mkdir(path.join(vault, "logs/wave-recaps/alpha"), { recursive: true });
  await write(vault, `projects/alpha/briefs/shipped/2026-01/${id}.md`, markdown({ data: {
    type: "brief", project: "alpha", lane: "shipped", change_id: id, shipped_date: "2026-01-10",
    title: secret, roi_result: JSON.stringify({ metric: "ci-wall-time", baseline: 150, actual: 120, unit: "seconds" }),
  }, body: secret }));
  await write(vault, "logs/wave-recaps/alpha/paused-wave.json", JSON.stringify({
    schema_version: 1, project: "alpha", wave_id: "paused-wave", date: "2026-01-12", state: "halted", reason: secret,
  }));
  await write(records, "portfolio-alpha-signals.json", JSON.stringify({
    schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:00:00Z", signals: [],
    pending: [{ kind: "decision-card", count: 2, reason: secret }, { kind: "halt", count: 1, path: secret }],
  }));
  budget(["--project", "alpha", "--daily-usd", "5", "--record-run", "run", "--spend-usd", "2"]);
  outcome("alpha", id, "failure-1", "fail");
  outcome("alpha", id, "failure-2", "fail");
  const relative = "logs/2026-01/2026-01-12-portfolio-digest.md";
  assert.deepEqual(portfolio("portfolio-digest", ["--project", "alpha", "--period", "daily"]).projects[0].shipped, []);
  const weekly = portfolio("portfolio-digest", ["--all-projects", "--period", "weekly"]);
  assert.equal(await exists(path.join(vault, relative)), false);
  assert.equal(weekly.projects.length, 2);
  const [alpha] = weekly.projects;
  assert.deepEqual(alpha.shipped, [{ change_id: id, date: "2026-01-10" }]);
  assert.deepEqual(alpha.roi_deltas, [{ change_id: id, metric: "ci-wall-time", delta: 30, unit: "seconds" }]);
  assert.equal(alpha.budget.usage.daily.usd, 2);
  assert.deepEqual(alpha.circuit.quarantined, [id]);
  assert.equal(alpha.halted_waves, 1);
  assert.deepEqual(alpha.pending, [{ kind: "decision-card", count: 2 }, { kind: "halt", count: 1 }]);
  const rendered = invoke("portfolio-digest", "--all-projects", "--records-root", records,
    "--now", "2026-01-12T12:00:00Z", "--write");
  assert.ok(rendered.startsWith((await read(vault, relative)).trimEnd()));
  assert.match(rendered, /Review and commit the vault changes before the next heartbeat/);
  assert.match(rendered, /30 seconds improvement/);
  assert.doesNotMatch(rendered + JSON.stringify(weekly), /private-user|token\.txt|Users\\/);
});

fixtureTest("portfolio digest includes in-skew pending governance only for live observations", async (t) => {
  const { records, vault } = await portfolioFixture(t);
  const { portfolioDigest } = await loadWiki("wiki-wave-recap");
  const now = "2026-01-12T12:00:00Z";
  const pending = [{ kind: "decision-card", count: 2 }, { kind: "halt", count: 1 }];
  await write(records, "portfolio-alpha-signals.json", JSON.stringify({
    schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:01:00Z", signals: [], pending,
  }));
  const options = { project: "alpha", "records-root": records };
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(now) });
  const [live] = portfolioDigest(vault, options).projects;
  const [replay] = portfolioDigest(vault, { ...options, now }).projects;
  assert.deepEqual(live.pending, pending);
  assert.deepEqual(replay.pending, []);
});

fixtureTest("heartbeat reports dirty primary checkout after authorized vault writes", async (t) => {
  const { primary, records, portfolio } = await portfolioFixture(t);
  const args = ["--project", "alpha", "--root", primary];
  await write(records, "portfolio-alpha-signals.json", JSON.stringify({
    schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:00:00Z",
    signals: [{ kind: "flaky-tests", key: "measured", baseline: 2, target: 0 }], pending: [],
  }));
  const staged = portfolio("heartbeat", [...args, "--propose-later"]);
  assert.equal(staged.proposed.length, 1);
  assert.match(staged.next_action, /Review and commit/);
  assert.equal(portfolio("heartbeat", args).reason, "dirty-or-unverified-wiki-checkout");
  const note = path.join(primary, "projects/alpha/briefs/later", `${staged.proposed[0].change_id}.md`);
  await rm(note);
  assert.equal(portfolio("heartbeat", args).action, "noop");

  const digest = portfolio("portfolio-digest", [...args, "--write"]);
  assert.match(digest.next_action, /Review and commit/);
  assert.equal(portfolio("heartbeat", args).reason, "dirty-or-unverified-wiki-checkout");
});

fixtureTest("portfolio ranking rounds across repositories, honors priorities and keeps overlap local", async (t) => {
  const { invoke, put, records, vault, repositories, plan, budget, outcome } = await portfolioFixture(t);
  const alpha = await put("alpha", "alpha-work", { scope_paths: "src/shared.mjs" });
  const overlap = await put("alpha", "blocked", { scope_paths: "src/shared.mjs", updated: "2026-01-13" });
  const disjoint = await put("alpha", "disjoint");
  const beta = await put("beta", "beta-work", { scope_paths: "src/shared.mjs", updated: "2026-01-11" });
  const status = gitIn(vault, "status", "--porcelain");
  assert.deepEqual(scheduled(plan(1)), [beta]);
  const parallel = plan();
  assert.deepEqual(scheduled(parallel), [beta, alpha, disjoint]);
  assert.match(parallel.nextHint, /release-train-supervisor.*cross-project wave/);
  assert.ok(parallel.excluded.some(({ brief, blockers }) => brief.changeId === overlap &&
    blockers.some(({ type }) => type === "path_overlap")));
  assert.deepEqual(await readdir(records), []);
  assert.equal(gitIn(vault, "status", "--porcelain"), status);
  const legacy = JSON.parse(invoke("wave-plan", "--project", "alpha", "--json"));
  assert.equal(legacy.project, "alpha");
  assert.equal(legacy.portfolio, undefined);
  assert.deepEqual(scheduled(legacy), [overlap, disjoint]);
  assert.doesNotMatch(invoke("wave-plan", "--project", "alpha"), /Budget|global driver limit/);

  budget(["--project", "beta", "--record-dispatch", "dispatch-beta"]);
  assert.deepEqual(scheduled(plan(2)), [alpha, beta]);
  budget(["--project", "alpha", "--record-dispatch", "dispatch-alpha"], "2026-01-12T12:01:00Z");
  assert.deepEqual(scheduled(plan(1, "2026-01-12T12:02:00Z")), [beta]);

  const low = await put("alpha", "loop-low", { priority: 2, track: "loop-improvement" });
  const high = await put("alpha", "loop-high", { priority: 9, track: "loop-improvement" });
  assert.deepEqual(scheduled(plan(2, "2026-01-12T12:02:00Z")), [high, low]);
  await put("beta", "urgent", { classification: "security", status: "parked" });
  const urgent = await put("beta", "security", { classification: "security", priority: 4 });
  assert.deepEqual(scheduled(plan(1, "2026-01-12T12:02:00Z")), [urgent]);
  outcome("alpha", alpha, "broken-main", "fail", "ci", "--main-ci");
  const broken = plan(1, "2026-01-12T12:02:00Z");
  assert.equal(broken.portfolio.projects.alpha.circuit.main_ci.broken, true);
  assert.deepEqual(scheduled(broken), [urgent]);
  const recovery = await put("alpha", "restore-main", { priority: 5, track: "ci-recovery" });
  assert.deepEqual(scheduled(plan(1, "2026-01-12T12:02:00Z")), [recovery]);
  outcome("alpha", alpha, "green-main", "pass", "ci", "--main-ci");
  assert.deepEqual(scheduled(plan(1, "2026-01-12T12:02:00Z")), [urgent]);
  await write(repositories.alpha, "dirty.md", "dirty primary\n");
  assert.deepEqual(scheduled(plan(1, "2026-01-12T12:02:00Z")), [urgent]);
  assert.ok(excludedBy(plan(), "alpha", "project_check_failed"));
});

fixtureTest("portfolio counts both repositories' active Now briefs against the global Driver cap", async (t) => {
  const { put, plan, invoke, budget } = await portfolioFixture(t);
  await put("alpha", "active-alpha", {}, "now");
  await put("beta", "active-beta", {}, "now");
  const monitor = "release-train-supervisor to monitor active Drivers until a slot is free.";
  assert.equal(plan(2).nextHint, monitor);
  await put("alpha", "next-alpha");
  const beta = await put("beta", "next-beta");
  const full = plan(2);
  assert.equal(full.availableSlots, 0);
  assert.ok(excludedBy(full, "beta", "driver_limit"));
  assert.equal(full.nextHint, monitor);
  budget(["--project", "alpha", "--daily-runs", "1", "--record-run", "active-run"]);
  const withSlot = plan(3);
  assert.equal(withSlot.activeDrivers, 2);
  assert.equal(withSlot.availableSlots, 1);
  assert.deepEqual(scheduled(withSlot), [beta]);
  const saturated = plan(1);
  assert.equal(saturated.activeDrivers, 2);
  assert.equal(saturated.availableSlots, 0);
  assert.deepEqual(scheduled(saturated), []);
  assert.equal(saturated.topSingle, null);
  assert.ok(excludedBy(saturated, "beta", "driver_limit"));
  assert.match(saturated.nextHint, /wiki-delivery-sync.*readiness blockers/);
  const legacy = JSON.parse(invoke("wave-plan", "--project", "beta", "--max-drivers", "1", "--json"));
  assert.equal(legacy.activeDrivers, undefined);
  assert.deepEqual(scheduled(legacy), [beta]);
});

fixtureTest("portfolio rejects future writes and isolates future persisted ledger entries on live reads", async (t) => {
  const { put, records, plan, portfolio, budget, outcome } = await portfolioFixture(t);
  const alpha = await put("alpha", "next-alpha");
  const beta = await put("beta", "next-beta");
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const project = ["--project", "alpha"];
  const usage = [...project, "--record-run", "usage"];
  const reset = [...project, "--change", alpha];
  const failure = [...reset, "--event", "failure", "--outcome", "fail", "--stage", "ci", "--reason", "failed checks"];
  const clockError = /more than 60 seconds ahead/;
  assert.throws(() => budget(usage, future), clockError);
  assert.throws(() => portfolio("circuit-record", failure, future), clockError);
  assert.throws(() => portfolio("circuit-reset", reset, future), clockError);
  assert.deepEqual(await readdir(records), []);
  budget(usage);
  outcome("alpha", alpha, "failure", "fail", "ci");
  for (const kind of ["budget", "circuit"]) {
    const file = `portfolio-alpha-${kind}.json`;
    const record = JSON.parse(await read(records, file));
    record.entries[0].at = Date.parse(future);
    await write(records, file, JSON.stringify(record));
  }
  const live = plan(3, null);
  assert.ok(excludedBy(live, "alpha", "budget_unavailable"));
  assert.ok(excludedBy(live, "alpha", "circuit_unavailable"));
  assert.deepEqual(scheduled(live), [beta]);
  assert.throws(() => budget(["--all-projects"], null), (error) => error.status === 1 && clockError.test(error.stdout));
  assert.throws(() => budget([...project, "--record-run", "new-usage"], null), clockError);
  assert.throws(() => portfolio("circuit-reset", reset, null), clockError);
  assert.ok(scheduled(plan()).includes(alpha));
});

fixtureTest("portfolio rolling budgets warn, pause and isolate broken budget records", async (t) => {
  const { put, records, plan, budget } = await portfolioFixture(t);
  const alpha = await put("alpha", "alpha");
  const beta = await put("beta", "beta");
  const set = ["--project", "alpha"];
  budget([...set, "--daily-usd", "10", "--weekly-usd", "20", "--daily-runs", "5", "--weekly-runs", "10"]);
  const run = [...set, "--record-run", "usage-one", "--spend-usd", "8", "--runs", "4"];
  budget(run);
  budget(run);
  let snapshot = plan();
  assert.ok(scheduled(snapshot).includes(alpha));
  assert.deepEqual(snapshot.portfolio.projects.alpha.budget.signals.map(({ metric, level }) => [metric, level]),
    [["usd", "warning"], ["runs", "warning"]]);
  budget([...set, "--record-run", "usage-two", "--spend-usd", "2"]);
  snapshot = plan();
  assert.deepEqual(scheduled(snapshot), [beta]);
  assert.ok(excludedBy(snapshot, "alpha", "budget_paused"));
  const nextDay = "2026-01-13T12:00:00Z";
  const [reset] = budget(["--all-projects"], nextDay).projects;
  assert.deepEqual(reset.usage, { daily: { usd: 0, runs: 0 }, weekly: { usd: 10, runs: 5 } });
  assert.ok(scheduled(plan(3, nextDay)).includes(alpha));
  budget([...set, "--record-run", "weekly-usage", "--spend-usd", "10", "--runs", "5"], "2026-01-14T12:00:00Z");
  const weekly = plan(3, "2026-01-15T12:00:00Z");
  assert.deepEqual(scheduled(weekly), [beta]);
  assert.deepEqual(weekly.portfolio.projects.alpha.budget.signals.map(({ window, level }) => [window, level]),
    [["weekly", "paused"], ["weekly", "paused"]]);
  assert.ok(scheduled(plan(3, "2026-01-21T12:00:00Z")).includes(alpha));
  const file = "portfolio-alpha-budget.json";
  await write(records, file, '{"schema_version":1}');
  assert.deepEqual(scheduled(plan()), [beta]);
  assert.ok(excludedBy(plan(), "alpha", "budget_unavailable"));
  assert.throws(() => budget([...set, "--daily-usd", "1"]), /Invalid portfolio ledger/);
  await rm(path.join(records, file));
  await mkdir(path.join(records, file));
  assert.deepEqual(scheduled(plan()), [beta]);
  assert.ok(excludedBy(plan(), "alpha", "budget_unavailable"));
});

fixtureTest("portfolio circuit quarantine clears only the applicable streak and isolates corrupt records", async (t) => {
  const { put, records, plan, portfolio, outcome } = await portfolioFixture(t);
  const alpha = await put("alpha", "alpha");
  const alternate = await put("alpha", "alternate");
  const beta = await put("beta", "beta");
  outcome("alpha", alpha, "failed1", "fail");
  outcome("alpha", alpha, "failed2", "fail", "review");
  const tripped = plan();
  assert.deepEqual(new Set(scheduled(tripped)), new Set([alternate, beta]));
  assert.match(tripped.excluded.find(({ brief }) => brief.changeId === alpha).blockers[0].detail, /review: failed2 evidence/);
  outcome("alpha", alternate, "failed3", "fail");
  const projectTripped = plan();
  assert.deepEqual(scheduled(projectTripped), [beta]);
  assert.ok(excludedBy(projectTripped, "alpha", "project_quarantined"));
  portfolio("circuit-record", ["--project", "alpha", "--project-failures", "4", "--brief-failures", "3"]);
  assert.ok(excludedBy(plan(), "alpha", "project_quarantined"));
  portfolio("circuit-reset", ["--project", "alpha", "--reason", "Resolved project issue"]);
  assert.deepEqual(new Set(scheduled(plan())), new Set([alternate, beta]));
  portfolio("circuit-reset", ["--project", "alpha", "--change", alpha]);
  assert.ok(scheduled(plan()).includes(alpha));
  outcome("alpha", alpha, "failed4", "fail");
  outcome("alpha", alpha, "passed1", "pass");
  outcome("alpha", alpha, "failed5", "fail");
  const healthy = plan().portfolio.projects.alpha.circuit;
  assert.equal(healthy.project.failures, 1);
  assert.equal(healthy.briefs[alpha].failures, 1);
  assert.ok(scheduled(plan()).includes(alpha));

  const file = "portfolio-alpha-circuit.json";
  await write(records, file, "{");
  assert.deepEqual(scheduled(plan()), [beta]);
  assert.ok(excludedBy(plan(), "alpha", "circuit_unavailable"));
  assert.throws(() => portfolio("circuit-reset", ["--project", "alpha"]), /JSON|property|position/i);
  await rm(path.join(records, file));
  await mkdir(path.join(records, file));
  assert.ok(excludedBy(plan(), "alpha", "circuit_unavailable"));
});

fixtureTest("env-probe uses bounded direct commands and platform-specific defaults", async (t) => {
  const { validateMetadata } = await import("../scripts/validate-openspec-metadata.mjs");
  const { inspectPlanning } = await loadWiki("wiki-briefs");
  const root = await scratch(t);
  await mkdir(path.join(root, "openspec/specs/demo"), { recursive: true });
  await write(root, "openspec/specs/demo/spec.md",
    "---\nmetadata_version: 1\nartifact: spec\ncapability: demo\n---\n# Demo\n");
  const configure = source => write(root, "openspec/config.yaml", "schema: spec-driven\n" + source);
  for (const scope of ["unset", "project", "global"]) {
    await configure((scope === "unset" ? "" : "skillsScope: " + scope + "\n") +
      "githubCopilot: { cloudAgent: true }\noperations:\n  apply:\n    guidance: [Test]\n  archive: {}\n");
    await validateMetadata({ root });
    const { lifecycle, findings } = inspectPlanning(root);
    assert.deepEqual(findings, []);
    assert.equal(lifecycle.skillsScope, scope);
    assert.deepEqual(lifecycle.operations, ["apply", "archive"]);
  }
  for (const bad of ["skillsScope: false", "skillsScope: local", "githubCopilot: { cloudAgent: 1 }",
    "operations: { apply: { guidance: [false] } }", "operations: { unknown: {} }", "operations: []"]) {
    await configure(bad);
    await assert.rejects(validateMetadata({ root }), /Invalid/);
    assert.equal(inspectPlanning(root).lifecycle.status, "invalid");
  }
  await t.test("environment hints flag conflicting lockfiles and duplicate ownership", async () => {
    const probe = await loadWiki("wiki-env-probe");
    const runtime = await loadWiki("wiki-runtime");
    assert.strictEqual(probe.setupHints, runtime.setupHints);
    assert.strictEqual(probe.noteOwnership, runtime.noteOwnership);
    assert.deepEqual(runtime.setupHints(["package-lock.json"]), ["npm ci --offline --ignore-scripts"]);
    assert.match(runtime.setupHints(["package-lock.json", "pnpm-lock.yaml"])[0], /^Confirm which/);
    const note = "## Workspace & Worktree Policy\n- alpha: external-adr005";
    assert.equal(runtime.noteOwnership(note).get("alpha"), "external-adr005");
    assert.equal(runtime.noteOwnership(note + "\n- alpha: orca-managed").get("alpha"), null);
  });
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  for (const [platform, binary, version, ready] of [["linux", "openspec", "2.3.9", false],
    ["linux", "openspec", "2.4.0", false], ["linux", "openspec", "2.5.0", true],
    ["linux", "openspec", "2.4.1", false], ["linux", "openspec", "2.4.2", true],
    ["win32", "openspec.exe", "2.4.2", true], ["win32", "openspec.cmd", "3.0.0", true],
    ["darwin", "openspec", "2.4.2-beta", false]]) {
    const paths = platform === "win32" ? path.win32 : path.posix;
    const bin = paths.resolve(platform === "win32" ? "C:/fixture" : "/fixture");
    const file = paths.join(bin, binary);
    const js = paths.join(bin, "node_modules/@fission-ai/openspec/bin/openspec.js");
    const npm = binary.endsWith(".cmd") || platform === "darwin";
    const calls = [];
    const observe = online => envProbe(bin, { platform, env: { PATH: bin, OPENSPEC_NO_UPDATE_CHECK: "1" }, home: bin, online,
      filesystem: { statSync: name => ({ isFile: () => [file, js].includes(name) }),
        realpathSync: () => npm ? js : file, accessSync() {} },
      vaultRoot: () => bin, baseline: () => ({}), wikiCheck: () => [], verifyPrivate() {},
      command(program, args, options) {
        calls.push([program, args, options.shell]);
        assert.equal(options.env.OPENSPEC_NO_UPDATE_CHECK, online ? undefined : "1");
        if (version === "2.3.9" && args.includes("version")) return { status: 1, stderr: "unknown command 'version'" };
        return { status: 0, stdout: args.includes("--version") ? version : JSON.stringify({
          schemaVersion: 1, version, update: { status: "available", command: "private" },
          install: npm ? { scope: online ? "global" : "project", packageManager: "npm" } :
            { scope: "standalone", packageManager: null },
        }) };
      },
    }).tools.openspec;
    const result = observe(false);
    assert.equal(result.origin, npm ? "npm" : "standalone");
    assert.deepEqual(result.capabilities, { store: ready, doctor: ready, context: ready });
    const expected = binary.endsWith(".cmd") ? [process.execPath, [js, "version", "--json"], false] :
      [file, ["version", "--json"], false];
    assert.deepEqual(calls, version === "2.3.9" ? [expected, [file, ["--version"], false]] : [expected]);
    if (binary.endsWith(".cmd")) {
      const online = observe(true);
      assert.equal(online.update, "available");
      assert.equal(online.ready, true);
      assert.deepEqual(calls.at(-1), [process.execPath, [js, "version", "--json", "--check"], false]);
      assert.equal(JSON.stringify(online).includes("private"), false);
    }
  }
  for (const platform of ["linux", "darwin", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? "C:/Fixture" : "/fixture";
    const root = paths.join(home, "vault");
    const bin = paths.join(home, "bin");
    const socket = paths.join(home, "agent.sock");
    const calls = [];
    const files = new Set((windows ? ["codex.exe", "openspec.cmd", "git.exe", "py.exe"] :
      ["codex", "openspec", "git", "tmux"]).map((file) => paths.join(bin, file)));
    const observation = envProbe(root, {
      platform, arch: "arm64", home,
      env: { PATH: bin, SHELL: windows ? "pwsh.exe" : "/bin/zsh", SSH_AUTH_SOCK: socket, TMUX: `${socket},1,0`,
        ...(platform === "darwin" ? { XDG_STATE_HOME: "/fixture/custom-state" } : {}), API_TOKEN: "sentinel-secret" },
      filesystem: {
        statSync: (file) => ({ isFile: () => files.has(file) }),
        lstatSync: (file) => file === socket && !windows ? { isSocket: () => true } : undefined,
        accessSync() {},
        readdirSync: () => ["openssh-ssh-agent"],
      },
      command(file, args, options) {
        calls.push({ file, args, options });
        if (args.includes("check-ignore")) return { status: 0 };
        if (args.includes("ls-files")) return { status: 0, stdout: "" };
        if (args.includes("core.hooksPath")) return { status: 0, stdout: ".githooks\n" };
        if (args.includes("list-sessions")) return { status: 0, stdout: "sentinel-secret" };
        if (file.includes("openspec")) return { status: null, error: { code: "ETIMEDOUT" } };
        return { status: 0, stdout: "codex 1.2.3 sentinel-secret", stderr: "sentinel-secret" };
      },
      vaultRoot: () => root, baseline: () => ({ status: "recorded", runtimeVerified: true }),
      wikiCheck: () => [], verifyPrivate() {},
    });
    assert.deepEqual(observation.platform, { os: platform, arch: "arm64", shell: windows ? "pwsh" : "zsh" });
    assert.equal(observation.tools.codex.version, "1.2.3");
    assert.equal(observation.tools.openspec.version, null);
    assert.equal(observation.tools.claude.status, "missing");
    assert.equal(observation.tools.python.command, windows ? "py" : "python");
    assert.equal(observation.multiplexers.tmux.reachable, windows ? null : true);
    assert.equal(observation.multiplexers.workspaces, null);
    assert.equal(observation.projects[0].worktreePolicy.mode, "primary-checkout");
    assert.equal(observation.ssh.transport, windows ? "windows-openssh-pipe" : "ssh-auth-sock");
    assert.equal(observation.projects[0].recordsRoot, platform === "darwin" ? "/fixture/custom-state/openspec-delivery/wiki" :
      windows ? paths.join(home, "AppData", "Local", "openspec-delivery", "wiki", "state") :
        "/fixture/.local/state/openspec-delivery/wiki");
    assert.deepEqual(observation.multiplexers.worktrunk, { installed: false, binary: null, version: null,
      herdrPlugin: { detected: false, source: null } });
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000 && !options.env.API_TOKEN));
    assert.ok(calls.every(({ file }) => !file.endsWith(".cmd")));
    assert.doesNotMatch(JSON.stringify(observation), /sentinel-secret/);
    const output = renderOverview(observation);
    for (const title of ["Vault & Git", "Registered Projects", "Local Environment & _meta/local.md",
      "Workspace & Multiplexer Setup", "Verification & Next Steps"]) assert.ok(output.includes(`## ${title}`));
    assert.match(output, /Optional — not configured/);
  }
});

fixtureTest("env-probe discovers Worktrunk and observes the Herdr plugin without dispatching it", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  for (const platform of ["linux", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? "C:\\Fixture" : "/fixture";
    const vault = paths.join(home, "vault");
    const store = paths.join(home, "AppData", "Local", "Microsoft", "wInDoWsApPs");
    const aliasDir = paths.join(home, "alias");
    const unrelatedDir = paths.join(home, "other");
    const toolsDir = paths.join(home, "verified tools");
    const executable = (dir, name) => paths.join(dir, name + (windows ? ".exe" : ""));
    const storeWt = executable(store, "wt");
    const alias = executable(aliasDir, "wt");
    const other = executable(unrelatedDir, "wt");
    const wt = executable(toolsDir, "wt");
    const gitWt = executable(toolsDir, "git-wt");
    const explicit = executable(toolsDir, "worktrunk");
    const herdr = executable(toolsDir, "herdr");
    const calls = [];
    function probe(files, plugins = [], unavailable = []) {
      calls.length = 0;
      return envProbe(vault, {
        platform, home, vaultRoot: () => vault, baseline: () => ({}), wikiCheck: () => [],
        env: { PATH: [store, aliasDir, unrelatedDir, toolsDir].join(paths.delimiter) },
        filesystem: {
          statSync: file => ({ isFile: () => files.includes(file) }),
          lstatSync: () => undefined,
          realpathSync: file => file === alias ? storeWt : file,
          accessSync() {},
        },
        command(file, args, options) {
          calls.push({ file, args, options });
          if (file === other) return { status: 0, stdout: "Windows Terminal 1.24.0" };
          if (unavailable.includes(file)) return { status: 0, stdout: "Unrelated tool 1.0.0" };
          if (file === explicit) return { status: 0, stdout: "worktrunk 0.80.1\n" };
          if (file === gitWt) return { status: 0, [windows ? "stderr" : "stdout"]: "git-wt v0.80.1\n" };
          if (file === wt) return { status: 0, stdout: "wt v0.80.1\n" };
          if (args.join(" ") === "plugin list --json") {
            return { status: 0, stdout: JSON.stringify({ result: { plugins } }) };
          }
          return { status: 0, stdout: "" };
        },
      });
    }
    if (windows) {
      assert.equal(probe([storeWt, alias]).multiplexers.worktrunk.installed, false);
      assert.deepEqual(calls, []);
      assert.equal(probe([storeWt, alias, other]).multiplexers.worktrunk.installed, false);
      assert.deepEqual(calls.map(({ file }) => file), [other]);
    }
    const binaries = [...(windows ? [storeWt, alias] : []), explicit, gitWt, other, wt];
    assert.equal(probe(binaries).multiplexers.worktrunk.binary, explicit);
    assert.deepEqual(calls.map(({ file }) => file), [explicit]);
    assert.equal(probe(binaries, [], [explicit]).multiplexers.worktrunk.binary, gitWt);
    assert.deepEqual(calls.map(({ file }) => file), [explicit, gitWt]);
    assert.equal(probe(binaries, [], [explicit, gitWt]).multiplexers.worktrunk.binary, wt);
    assert.deepEqual(calls.map(({ file }) => file), [explicit, gitWt, other, wt]);
    const observation = probe([...binaries, herdr],
      [{ plugin_id: "worktrunk", plugin_root: "private-plugin-path" }]);
    assert.deepEqual(observation.multiplexers.worktrunk, { installed: true, binary: explicit, version: "0.80.1",
      herdrPlugin: { detected: true, source: "herdr-plugin-list" } });
    assert.ok(calls.every(({ options, file }) => options.shell === false && options.timeout === 3000 &&
      file !== storeWt && file !== alias));
    assert.deepEqual(calls.filter(({ args }) => args[0] === "plugin").map(({ args }) => args), [["plugin", "list", "--json"]]);
    assert.doesNotMatch(JSON.stringify(observation), /private-plugin-path/);
    assert.match(renderOverview(observation),
      /Workspace & Multiplexer Setup[\s\S]*Worktrunk \(wt\): 0\.80\.1[\s\S]*herdr-worktrunk: detected[\s\S]*preview wt \/ herdr-worktrunk bindings/);
    assert.deepEqual(probe([herdr], [{ plugin_id: "other.worktrunk" }]).multiplexers.worktrunk.herdrPlugin,
      { detected: false, source: "herdr-plugin-list" });
  }
});

fixtureTest("env-probe excludes GNOME Orca and resolves only supported Linux launchers", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  const vault = "/fixture/vault";
  const bin = "/usr/bin";
  const screenReader = "/usr/bin/orca";
  const override = "/fixture/Orca Tools/orca";
  const calls = [];
  const run = (extraEnv = {}, extraFiles = [], resolved = {}) => {
    calls.length = 0;
    const installed = new Set([screenReader, ...extraFiles]);
    return envProbe(vault, {
      platform: "linux", home: "/fixture", env: { PATH: bin, ...extraEnv },
      vaultRoot: () => vault,
      baseline: () => ({ status: "recorded", runtimeVerified: true }),
      filesystem: {
        statSync: (file) => ({ isFile: () => installed.has(file) }),
        lstatSync: () => undefined,
        realpathSync: (file) => resolved[file] ?? file,
        accessSync() {},
      },
      command(file, args, options) {
        calls.push({ file, args, options });
        const responses = { repo: { repos: [] }, worktree: { worktrees: [] } };
        return { status: 0, stdout: JSON.stringify(responses[args[0]] ?? {}) };
      },
    });
  };
  for (const env of [{}, { ORCA_CLI_COMMAND: "orca" }, { ORCA_CLI_COMMAND: screenReader }]) {
    const observation = run(env);
    assert.equal(observation.multiplexers.orca.status, "missing");
    assert.equal(observation.multiplexers.workspaces, null);
    assert.deepEqual(calls, []);
    assert.doesNotMatch(renderOverview(observation), /Verify Orca registration|Check the running Orca app|runtime_unavailable/);
  }
  const alias = "/usr/bin/orca-ide";
  const aliased = run({}, [alias], { [alias]: screenReader });
  assert.equal(aliased.multiplexers.orca.status, "missing");
  assert.deepEqual(calls, []);
  const dev = "/usr/bin/orca-dev";
  assert.equal(run({}, [dev]).multiplexers.orca.status, "missing");
  for (const [env, expected] of [
    [{ ORCA_CLI_COMMAND: override, ORCA_DEV_REPO_ROOT: "/fixture/source" }, override],
    [{ ORCA_DEV_REPO_ROOT: "/fixture/source" }, dev],
    [{}, alias],
  ]) {
    const observation = run(env, [override, dev, alias]);
    assert.equal(observation.multiplexers.workspaces.orca.status, "reachable");
    assert.equal(observation.multiplexers.orca.path, expected);
    assert.deepEqual(calls.map(({ file, args }) => [file, args.join(" ")]), [
      [expected, "--version"], [expected, "repo list --json"], [expected, "worktree list --json"],
    ]);
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000));
  }
});

fixtureTest("env-probe reconciles workspace observations and product policies across operating systems", async () => {
  const { envProbe, renderOverview } = await loadWiki("wiki-env-probe");
  for (const platform of ["linux", "darwin", "win32"]) {
    const windows = platform === "win32";
    const paths = windows ? path.win32 : path.posix;
    const home = windows ? "C:/Fixture" : "/fixture";
    const bin = paths.join(home, "bin");
    const vault = paths.join(home, "vault");
    const repo = paths.join(home, "app");
    const managed = paths.join(home, "managed");
    const other = paths.join(home, "other");
    const orca = platform === "linux" ? "orca-ide" : windows ? "orca.exe" : "orca";
    const herdr = windows ? "hc.exe" : "herdr";
    const installed = new Set([orca, herdr, ...(windows ? ["git.exe", "codex.cmd", "claude.exe", "herdr.exe"] :
      ["git", "codex", "claude", "omp", "mastracode"])]);
    const project = (key, root) => ({ project_key: key, project_path: "projects/" + key,
      repository: "fixture/" + key, ["repository_root_" + platform]: root });
    const localPath = paths.join(vault, privateNote);
    const bindings = JSON.stringify([project("app", repo), project("managed", managed), project("other", other)]);
    const configRoot = paths.join(home, "config-override");
    const cacheRoot = paths.join(home, "cache-override");
    const files = new Map([
      [localPath, `---\nprojects: ${bindings}\n---\n\n## Workspace & Worktree Policy\n- app: external-adr005\n- Host label: workspace-secret\n`],
      [paths.join(repo, "orca.yaml"), "scripts:\n  setup: |\n    never-emit-hook-secret\n"],
      [paths.join(configRoot, "host.json"), '{"schemaVersion":1,"private":"never-emit-host-secret"}'],
      ...["package.json", "pnpm-lock.yaml", "pyproject.toml", "Cargo.toml", "go.mod"]
        .map((file) => [paths.join(repo, file), "never-emit-manifest-secret"]),
      [paths.join(managed, "package-lock.json"), "{}"],
    ]);
    const calls = [];
    let offline = false;
    let invalidOrca = false;
    let linkedWiki = false;
    let plainWorkspaces = null;
    const json = (value) => ({ status: 0, stdout: JSON.stringify(value) });
    const config = {
      platform, home,
      env: { PATH: bin, OPENSPEC_DELIVERY_CONFIG_ROOT: configRoot, OPENSPEC_DELIVERY_CACHE_ROOT: cacheRoot,
        OPENSPEC_DELIVERY_RECORDS_ROOT: "", API_TOKEN: "sentinel-secret" },
      filesystem: {
        statSync: (file) => ({ isFile: () => installed.has(paths.basename(file)) }),
        lstatSync: (file) => files.has(file) ? { isFile: () => true } : undefined,
        accessSync() {},
        readdirSync: () => [],
      },
      containedPath: (base, leaf) => paths.join(base, leaf),
      readFileBytes: (file) => files.has(file) ? Buffer.from(files.get(file)) : null,
      command(file, args, options) {
        const name = paths.basename(file);
        calls.push({ name, args, options });
        if (args[0] === "--version") return { status: 0, stdout: "1.2.3" };
        if (args.includes("check-ignore") || args.includes("ls-files")) return { status: 0, stdout: "" };
        if (name === orca) {
          if (offline) return { status: null, error: { code: "ETIMEDOUT" } };
          if (invalidOrca) return { status: 0, stdout: "invalid-orca-secret" };
          if (args[0] === "repo") return json({ ok: true, result: { repos: [
            { id: "wiki-id", path: vault, externalWorktreeVisibilityLegacy: false },
            { id: "app-id", path: repo, externalWorktreeVisibility: "show" },
            { id: "managed-id", path: managed, externalWorktreeVisibility: "hide", hookSettings: { scripts: { setup: "local-hook-secret" } } },
          ] } });
          return json({ result: { worktrees: [
            { repoId: "wiki-id", path: linkedWiki ? paths.join(home, "linked-wiki") : vault, isMain: !linkedWiki },
            { id: "app-id::cache", path: paths.join(cacheRoot, "worktrees", "one") },
            { repoId: "managed-id", path: paths.join(home, "orca", "two"), ownership: "orca-managed" },
          ] } });
        }
        if (name === herdr) {
          if (offline) return windows ? json({ running: false }) : { status: 1, stderr: "offline-secret" };
          if (windows) return args[0] === "server" ? json({ core: { id: "active-core" }, pid: 123 }) :
            json({ terminals: [{ address: "t5", cwd: vault }, { address: "remote/t5", cwd: repo }] });
          if (args[0] === "integration") return { status: 0, stdout: [
            "codex: current (v2)", "claude: not installed", "omp: outdated (v1)",
            "mastracode: not installed", "hermes: not installed", "unknown: integration-secret",
          ].join("\n") };
          if (plainWorkspaces !== null) return { status: 0, stdout: plainWorkspaces };
          return json({ result: { workspaces: [{ cwd: vault }, { cwd: repo, label: "workspace-label-secret" }] } });
        }
        return { status: 1 };
      },
      vaultRoot: () => vault, baseline: () => ({ status: "recorded", runtimeVerified: true }),
      wikiCheck: () => [], verifyPrivate() {}, repositoryState: () => "verified",
    };
    const observation = envProbe(vault, config);
    const [wikiProject, appProject, managedProject, otherProject] = observation.projects;
    assert.equal(observation.schemaVersion, 1);
    assert.equal(observation.multiplexers.workspaces.orca.command, orca.replace(/\.exe$/, ""));
    assert.equal(observation.multiplexers.workspaces.orca.status, "reachable");
    assert.equal(observation.multiplexers.workspaces.herdr.mode, windows ? "windows-core" : "posix-standalone");
    assert.equal(observation.multiplexers.workspaces.herdr.status, "reachable");
    assert.deepEqual(observation.multiplexers.workspaces.herdr.integrations, windows ?
      { codex: "unverified", claude: "unverified" } : { codex: "installed", claude: "missing", omp: "installed", mastracode: "missing" });
    assert.equal(wikiProject.worktreePolicy.orca.externalWorktreeVisibility, "inherit");
    assert.equal(wikiProject.worktreePolicy.linkedWorktreeWarning, false);
    assert.equal(wikiProject.worktreePolicy.herdr.registered, windows ? null : true);
    assert.equal(wikiProject.worktreePolicy.herdr.coreTerminalObserved, windows ? true : null);
    assert.equal(appProject.worktreePolicy.herdr.coreTerminalObserved, windows ? false : null);
    assert.equal(appProject.worktreePolicy.mode, "external-adr005");
    assert.equal(appProject.worktreePolicy.modeSource, "private-note");
    assert.equal(appProject.worktreePolicy.orca.externalWorktreeVisibility, "show");
    assert.equal(appProject.worktreePolicy.setupHook.repoTracked, true);
    assert.equal(appProject.configRoot, configRoot);
    assert.equal(appProject.hostConfig.schemaVersion, 1);
    assert.deepEqual(appProject.worktreePolicy.toolchainManifests, ["package.json", "pnpm-lock.yaml", "pyproject.toml", "Cargo.toml", "go.mod"]);
    assert.equal(managedProject.worktreePolicy.mode, "orca-managed");
    assert.equal(managedProject.worktreePolicy.orca.externalWorktreeVisibility, "hide");
    assert.equal(managedProject.worktreePolicy.setupHook.localHookDetected, true);
    assert.equal(otherProject.worktreePolicy.mode, "unconfigured");
    assert.equal(otherProject.worktreePolicy.recommendedMode, "external-adr005");
    assert.equal(otherProject.worktreePolicy.orca.registered, false);
    assert.ok(calls.every(({ options }) => options.shell === false && options.timeout === 3000 && !options.env.API_TOKEN));
    if (windows) assert.ok(calls.filter(({ name, args }) => name === herdr && args[0] !== "--version")
      .every(({ options }) => options.env.XDG_STATE_HOME === paths.join(bin, herdr)));
    const runtimeCalls = () => calls.filter(({ name, args }) => [orca, herdr].includes(name) && args[0] !== "--version")
      .map(({ args }) => args.join(" "));
    assert.deepEqual(runtimeCalls(), ["repo list --json", "worktree list --json", ...(windows ?
      ["server status --json", "ls --json"] : ["integration status", "workspace list", "plugin list --json"])]);
    const report = renderOverview(observation);
    assert.match(report, /Workspace & Multiplexer Setup[\s\S]*primary-checkout[\s\S]*external-adr005[\s\S]*tracked orca\.yaml/);
    assert.match(report, /Manual UI or host steps/);
    assert.match(report, /Confirm the worktree owner, visibility and setup hook for other separately\./);
    assert.doesNotMatch(report, /Confirm the worktree owner, visibility and setup hook for (?:app|managed) separately\./);
    if (!windows) assert.match(report, /herdr integration install claude/);
    assert.doesNotMatch(JSON.stringify(observation) + report, /-secret/);
    linkedWiki = true;
    const linked = envProbe(vault, config);
    assert.equal(linked.projects[0].worktreePolicy.mode, "primary-checkout");
    assert.equal(linked.projects[0].worktreePolicy.orca.worktreeCount, 1);
    assert.equal(linked.projects[0].worktreePolicy.linkedWorktreeWarning, true);
    assert.ok(linked.verification.pendingActions.some((action) => /Linked wiki worktrees omit gitignored _meta\/local\.md/.test(action)));
    assert.match(renderOverview(linked), /Linked wiki worktrees omit gitignored _meta\/local\.md/);
    if (!windows) {
      plainWorkspaces = "Workspaces:\r\n* w1 Wiki (cwd: " + vault + ")\r\n[w2] app-label-secret\t" + repo + "\r\nw3 label only\r\n";
      const plain = envProbe(vault, config);
      assert.equal(plain.multiplexers.workspaces.herdr.status, "reachable");
      assert.equal(plain.projects[0].worktreePolicy.herdr.registered, true);
      assert.equal(plain.projects[1].worktreePolicy.herdr.registered, true);
      assert.equal(plain.projects[2].worktreePolicy.herdr.registered, null);
      assert.doesNotMatch(JSON.stringify(plain) + renderOverview(plain), /app-label-secret/);
      plainWorkspaces = "No workspaces.\n";
      const empty = envProbe(vault, config);
      assert.equal(empty.multiplexers.workspaces.herdr.status, "reachable");
      assert.equal(empty.projects[0].worktreePolicy.herdr.registered, false);
      plainWorkspaces = "unexpected output\n";
      assert.equal(envProbe(vault, config).multiplexers.workspaces.herdr.status, "runtime_unavailable");
    }
    invalidOrca = true;
    const invalid = envProbe(vault, config);
    assert.equal(invalid.multiplexers.workspaces.orca.status, "runtime_unavailable");
    assert.equal(invalid.projects[0].worktreePolicy.orca.registered, null);
    offline = true;
    calls.length = 0;
    const unavailable = envProbe(vault, config);
    assert.deepEqual(runtimeCalls(), ["repo list --json", ...(windows ? ["server status --json"] :
      ["integration status", "workspace list", "plugin list --json"])]);
    assert.equal(unavailable.multiplexers.workspaces.herdr.status, "runtime_unavailable");
    assert.equal(unavailable.projects[1].worktreePolicy.mode, "external-adr005");
    assert.match(renderOverview(unavailable), /runtime_unavailable/);
  }
});

fixtureTest("env-probe preserves private YAML and projects only allowed host configuration fields", async (t) => {
  await t.test("Hermes bindings preserve projects-only grammar and reject ambiguous profile names", async t => {
    const { readBindings, wikiHermesProfile } = await loadWiki("scaffold-paths");
    const { repo } = await repoPair(t);
    const entry = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const note = value => `---\nprojects: ${JSON.stringify([{ ...entry, hermes_profile: value }])}\n---\n`;
    assert.deepEqual(readBindings(note("web-lead")), [{ ...entry, hermes_profile: "web-lead" }]);
    assert.equal(readBindings(`---\nprojects:\n  - project_key: web\n    project_path: projects/web\n    repository: team/alpha\n    repository_root: ${JSON.stringify(repo)}\n    hermes_profile: web_lead\n---`)[0].hermes_profile, "web_lead");
    for (const value of ["default", "Default", "--all", "a/b", "a\\b", "a b", "a\n", "", null, 2, "a".repeat(65)]) {
      assert.throws(() => readBindings(note(value)));
    }
    assert.throws(() => readBindings("---\nprojects: []\nextra: bad\n---"));
    const heading = "## Async Decision Gate & Orchestrator\n";
    assert.equal(wikiHermesProfile(heading + "- wiki: lead\n## Other\n- wiki: ignored"), "lead");
    assert.equal(wikiHermesProfile("## Other\n- wiki: ignored"), undefined);
    assert.equal(wikiHermesProfile(heading + "```md\n- wiki: example\n```"), undefined);
    for (const bad of ["- wiki:", "- wiki: default", "- wiki: a\n- wiki: b", "- wiki: a b"]) {
      assert.throws(() => wikiHermesProfile(heading + bad));
    }
  });

  await t.test("Hermes discovery handles quoted directories and skips store aliases and non-executables", async t => {
    const { hermesExecutable } = await loadWiki("scaffold-paths");
    const root = await scratch(t);
    const alias = path.join(root, "WindowsApps");
    const tools = path.join(root, "verified tools");
    const name = process.platform === "win32" ? "hermes.exe" : "hermes";
    for (const dir of [alias, tools]) {
      await mkdir(dir);
      await writeFile(path.join(dir, name), "", { mode: 0o755 });
    }
    if (process.platform !== "win32") await writeFile(path.join(root, name), "", { mode: 0o644 });
    const first = process.platform === "win32" ? alias : root;
    assert.throws(() => hermesExecutable(first), /Hermes unavailable/);
    assert.equal(hermesExecutable([first, '"' + tools + '"'].join(path.delimiter)), path.join(tools, name));
  });

  await t.test("Hermes director checks exact vault, project and repository before returning a profile", async t => {
    const { verifyHermes } = await loadWiki("scaffold-paths");
    const { vault, repo } = await repoPair(t);
    const local = path.join(vault, privateNote);
    await mkdir(path.dirname(local));
    await writeFile(path.join(vault, ".gitignore"), privateNote + "\n");
    const row = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const configure = (entry, body = "") => writeFile(local, `---\nprojects: ${JSON.stringify([entry])}\n---\n${body}`);
    await configure(row);
    const calls = [];
    const expected = `vault=${vault} project=web repo=team/alpha`;
    const check = (project, stdout, extra = {}) => verifyHermes(vault, project, (args, options) => {
      assert.equal(options.shell, false);
      assert.ok(options.timeout > 0 && options.maxBuffer <= 65536);
      calls.push(args);
      return { status: 0, stdout, ...extra };
    });
    assert.deepEqual(check("web", expected + "\r\n"), { status: "pass", profile: "alpha-supervisor" });
    assert.deepEqual(calls.pop(), ["profile", "describe", "alpha-supervisor"]);
    assert.equal(check("web", "Profile: alpha-supervisor\r\nDescription:  " + expected + "\r\nOther: text\r\n").status, "pass");
    for (const output of ["Description: " + expected + "\nDescription: " + expected,
      "Other: " + expected + "\nDescription: unrelated", "Profile: alpha-supervisor\nOther: " + expected,
      "Profile: default\nDescription: " + expected]) {
      assert.equal(check("web", output).status, "fail");
    }
    for (const bad of ["", expected + "x", expected.replace("team/", "other/"), expected.replace("web", "web2"),
      expected.replace(vault, vault + "-other"), expected.split(" repo")[0], expected + "\n" + expected,
      "warning: " + expected, "[auto] " + expected]) {
      assert.equal(check("web", bad).status, "fail");
    }
    for (const result of [{ status: 1 }, { signal: "SIGTERM" }, { error: new Error("timeout") }]) {
      assert.equal(check("web", expected, result).status, "fail");
    }
    const wikiText = `vault=${vault} project=wiki`;
    assert.equal(check("wiki", wikiText).profile, "wiki-supervisor");
    assert.equal(check("wiki", expected).status, "fail");
    await configure({ ...row, hermes_profile: "web-lead" }, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    assert.equal(check("web", expected).profile, "web-lead");
    assert.equal(check("wiki", wikiText).profile, "vault-lead");
    calls.length = 0;
    assert.equal(check("missing", expected).status, "fail");
    await configure({ ...row, project_key: "wiki", project_path: "projects/wiki" });
    assert.equal(check("wiki", wikiText).status, "fail");
    await configure({ ...row, repository: "other/alpha" });
    assert.equal(check("web", expected).status, "fail");
    await configure({ ...row, hermes_profile: "default" });
    assert.equal(check("web", expected).status, "fail");
    assert.deepEqual(calls, []);
  });

  await t.test("Hermes env-probe keeps version inventory separate from configured supervision", async t => {
    const { envProbe } = await loadWiki("wiki-env-probe");
    const { root, vault, repo } = await repoPair(t);
    const local = path.join(vault, privateNote);
    await mkdir(path.dirname(local));
    await writeFile(path.join(vault, ".gitignore"), privateNote + "\n");
    const binary = name => path.join(root, process.platform === "win32" ? name + ".exe" : name);
    for (const name of ["git", "hermes"]) await writeFile(binary(name), "", { mode: 0o755 });
    const calls = [];
    const row = { project_key: "web", project_path: "projects/web", repository: "team/alpha", repository_root: repo };
    const configure = (entry, body = "") => writeFile(local, `---\nprojects: ${JSON.stringify([entry])}\n---\n${body}`);
    const observe = hermesProject => envProbe(vault, {
      env: { PATH: root }, home: root, hermesProject, baseline: () => ({}), wikiCheck: () => [],
      command(file, args) {
        if (file === binary("git")) return { status: 0, stdout: "" };
        calls.push(args);
        if (args[0] === "--version") return { status: 0, stdout: "Hermes 1.0.3" };
        return { status: 0, stdout: args[2] === "vault-lead" ? `vault=${vault} project=wiki` :
          args[2] === "wrong" ? "private-error-data" : `vault=${vault} project=web repo=team/alpha` };
      },
    });
    await configure(row);
    const idle = observe();
    assert.equal(idle.tools.hermes.version, "1.0.3");
    assert.deepEqual(idle.projects.map(p => p.hermesSupervisor.status), ["skip", "skip"]);
    assert.deepEqual(calls, [["--version"]]);
    const collision = { ...row, project_key: "wiki", project_path: "projects/wiki" };
    await configure(collision);
    const unconfigured = observe();
    assert.deepEqual(unconfigured.projects.map(p => p.hermesSupervisor.status), ["skip", "skip"]);
    assert.ok(!unconfigured.verification.pendingActions.some(action => /Hermes/.test(action)));
    assert.deepEqual(observe("wiki").projects.map(p => p.hermesSupervisor.status), ["fail", "fail"]);
    await configure({ ...collision, hermes_profile: "product-lead" });
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail", "fail"]);
    await configure(collision, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail", "fail"]);
    assert.ok(calls.every(args => args[0] === "--version"));
    await configure(row);
    assert.equal(observe("web").projects[1].hermesSupervisor.profile, "alpha-supervisor");
    await configure({ ...row, hermes_profile: "wrong" }, "## Async Decision Gate & Orchestrator\n- wiki: vault-lead");
    const failed = observe();
    assert.deepEqual(failed.projects.map(p => p.hermesSupervisor.status), ["pass", "fail"]);
    assert.ok(failed.verification.pendingActions.some(action => /web.*Hermes/.test(action)));
    assert.doesNotMatch(JSON.stringify(failed), /private-error-data/);
    await rename(binary("hermes"), binary("unavailable"));
    assert.deepEqual(observe().projects.map(p => p.hermesSupervisor.status), ["fail", "fail"]);
    await configure({ ...row, hermes_profile: "default" });
    const unverified = observe();
    assert.equal(unverified.localConfig.bodyState, "unverified");
    assert.equal(unverified.verification.wikiCheckOk, false);
    assert.equal(unverified.projects[0].hermesSupervisor.status, "skip");
    assert.ok(!unverified.verification.pendingActions.some(action => /Hermes/.test(action)));
    assert.equal(observe("wiki").projects[0].hermesSupervisor.status, "fail");
  });

  const { root, vault, repo } = await repoPair(t, "https://github.com/example/app.git");
  const { envProbe } = await loadWiki("wiki-env-probe");
  boot((await loadWiki("scaffold")).initVault, vault);
  const yaml = `---\r\nprojects:\r\n  - project_key: app\r\n    repository: example/app\r\n    project_path: projects/app\r\n    repository_root: ${JSON.stringify(repo)}\r\n---\r\n\r\n# Operator notes\r\nnever-print-note-secret\r\n`;
  await write(vault, privateNote, yaml);
  await write(repo, ".gitignore", "/_meta/local.md\n");
  await mkdir(path.join(repo, "_meta"));
  await write(repo, privateNote, `---\nproject_key: app\nproject_path: projects/app\nrepository: example/app\nvault_root: ${JSON.stringify(vault)}\n---\n`);
  const config = path.join(root, "probe-config");
  const hostDir = path.join(config, "openspec-delivery", "app");
  const host = path.join(hostDir, "host.json");
  await mkdir(hostDir, { recursive: true });
  const configuration = { schemaVersion: 4, reviewer: { client: "claude", model: "claude-opus-5-5", token: "secret-one" },
    env: { ANTHROPIC_API_KEY: "secret-two" }, apiKey: "secret-three" };
  await writeFile(host, JSON.stringify(configuration));
  const env = { ...process.env, XDG_CONFIG_HOME: config, OPENSPEC_DELIVERY_CONFIG_ROOT: "",
    OPENSPEC_DELIVERY_RECORDS_ROOT: path.join(root, "records"), OPENSPEC_DELIVERY_CACHE_ROOT: path.join(root, "cache") };
  const probe = () => envProbe(vault, { env, command: (file, args, options) =>
    args.includes("-C") ? childProcess.spawnSync(file, args, options) : {} });
  const before = await snapshotFiles(vault);
  const report = probe();
  assert.deepEqual(report.localConfig, { present: true, safe: true, gitignored: true, untracked: true,
    frontmatterFormat: "block-yaml", bodyState: "populated", projectCount: 1 });
  const hostConfig = report.projects[1].hostConfig;
  assert.equal(report.projects[1].reciprocalPointerStatus, "verified");
  assert.equal(report.projects[1].configRoot, hostDir);
  assert.equal(report.projects[1].recordsRoot, env.OPENSPEC_DELIVERY_RECORDS_ROOT);
  assert.equal(report.projects[1].worktreesRoot, path.join(env.OPENSPEC_DELIVERY_CACHE_ROOT, "worktrees"));
  assert.equal(hostConfig.reviewerModel, "claude-opus-5-5");
  assert.match(hostConfig.configurationSha256, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(report), /secret-(?:one|two|three)|never-print-note-secret/);
  assert.deepEqual(await snapshotFiles(vault), before);
  configuration.reviewer.token = "different-secret";
  await writeFile(host, JSON.stringify(configuration));
  assert.equal(probe().projects[1].hostConfig.configurationSha256, hostConfig.configurationSha256);
  gitIn(vault, "add", "-f", "--", privateNote);
  const tracked = probe();
  assert.equal(tracked.localConfig.safe, false);
  assert.equal(tracked.localConfig.untracked, false);
  assert.equal(tracked.localConfig.bodyState, "unverified");
  assert.equal(tracked.projects.length, 1);
  gitIn(vault, "rm", "--cached", "-f", "--", privateNote);
  await write(vault, privateNote, "invalid private binding\n");
  assert.equal(probe().localConfig.bodyState, "unverified");
  await write(vault, privateNote, yaml);
  await rename(path.join(vault, privateNote), path.join(root, "private-target.md"));
  await rename(host, path.join(root, "host-target.json"));
  try {
    await symlink(path.join(root, "private-target.md"), path.join(vault, privateNote), "file");
    await symlink(path.join(root, "host-target.json"), host, "file");
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    t.diagnostic("File symlinks unavailable on this Windows host");
    return;
  }
  const linked = probe();
  assert.equal(linked.localConfig.safe, false);
  assert.equal(linked.localConfig.bodyState, "unverified");
  assert.equal(linked.projects.length, 1);
  await write(vault, "replacement.md", yaml);
  await rm(path.join(vault, privateNote));
  await rename(path.join(vault, "replacement.md"), path.join(vault, privateNote));
  assert.equal(probe().projects[1].hostConfig.present, true);
  assert.equal(probe().projects[1].hostConfig.configurationSha256, null);
});

const domainHelpers = ["scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
    "scripts/wiki-brief-grooming.mjs", "scripts/wiki-review-gates.mjs", "scripts/wiki-markdown.mjs"];

fixtureTest("the 1.10.3 runtime inventory can add env-probe without claiming preexisting files", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { canonicalBaseline, initVault, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const added = "scripts/wiki-env-probe.mjs";
  const runtimePath = "scripts/runtime-manifest.json";
  const baselinePath = "_meta/baseline/1.json";
  const ownership = JSON.parse(await read(root, runtimePath));
  const baseline = JSON.parse(await read(root, baselinePath));
  const additions = [added, "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/session-rotation.mjs", "scripts/wiki-contribution-intake.mjs",
    ...domainHelpers];
  for (const file of additions) {
    delete ownership[file];
    await rm(path.join(root, file));
  }
  const manifest = JSON.stringify(ownership, null, 2) + "\n";
  await write(root, runtimePath, manifest);
  const previous = canonicalBaseline(baseline.manifest.filter(({ path }) => !additions.includes(path)));
  await write(root, baselinePath, JSON.stringify({ ...baseline, skill_version: "1.10.3", ...previous }, null, 2) + "\n");
  const preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.previewId, preview.conflicts.join("\n"));
  assert.deepEqual(preview.changes.filter(({ action }) => action === "create").map(({ path }) => path), additions);
  await write(root, added, "// independently managed\n");
  assert.throws(() => upgradeVault(root, { dryRun: true }), /Unowned runtime path: scripts\/wiki-env-probe\.mjs/);
});

fixtureTest("1.10.1 runtime ownership allows only absent paths for newly extracted modules", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { canonicalBaseline, initVault, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const runtimePath = "scripts/runtime-manifest.json";
  const baselinePath = "_meta/baseline/1.json";
  const additions = ["scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs",
    "scripts/wiki-env-probe.mjs", "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/session-rotation.mjs", "scripts/wiki-contribution-intake.mjs",
    ...domainHelpers];
  const ownership = JSON.parse(await read(root, runtimePath));
  const baseline = JSON.parse(await read(root, baselinePath));
  for (const file of additions) {
    delete ownership[file];
    await rm(path.join(root, file));
  }
  await write(root, runtimePath, JSON.stringify(ownership) + "\n");
  const previous = canonicalBaseline(baseline.manifest.filter(({ path }) => !additions.includes(path)));
  await write(root, baselinePath, JSON.stringify({ ...baseline, skill_version: "1.10.1", ...previous }, null, 2) + "\n");
  const preview = upgradeVault(root, { dryRun: true });
  assert.equal(preview.baseline.recorded.skill_version, "1.10.1");
  assert.deepEqual(preview.changes.filter(({ action }) => action === "create").map(({ path }) => path), additions);
  await write(root, additions[0], "// local content\n");
  assert.throws(() => upgradeVault(root, { dryRun: true }), /Unowned runtime path: scripts\/scaffold-paths\.mjs/);
  assert.equal(await read(root, additions[0]), "// local content\n");
});

fixtureTest("1.8.1 pre-claims baseline remains upgradeable with local content intact", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-qb", "main");
  const { canonicalBaseline, initVault, starterFiles, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const claimPath = "scripts/wiki-claims.mjs";
  const runtimePath = "scripts/runtime-manifest.json";
  const baselinePath = "_meta/baseline/1.json";
  const previous = JSON.parse(await read(root, baselinePath));
  const runtime = JSON.parse(await read(root, runtimePath));
  const additions = new Set([claimPath, "scripts/record-io.mjs", "scripts/wiki-help.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-transition.mjs",
    "scripts/scaffold-paths.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-publication-evidence.mjs", "scripts/wiki-env-probe.mjs",
    "scripts/wiki-portfolio.mjs", "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/session-rotation.mjs", "scripts/wiki-contribution-intake.mjs",
    ...domainHelpers]);
  for (const file of additions) {
    delete runtime[file];
    await rm(path.join(root, file));
  }
  await write(root, runtimePath, JSON.stringify(runtime) + "\n");
  const preClaims = canonicalBaseline(previous.manifest.filter((entry) => !additions.has(entry.path)).map((entry) =>
    entry.path === runtimePath ? { ...entry, sha256: digest(JSON.stringify(runtime) + "\n") } : entry));
  await write(root, baselinePath, JSON.stringify({ ...previous, skill_version: "1.8.1", ...preClaims }, null, 2) + "\n");
  await write(root, "private-notes.md", "Keep this adopter note.\n");
  let preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.changes.some((change) => change.path === claimPath && change.action === "create"));
  assert.equal(preview.baseline.recorded.skill_version, "1.8.1");
  assert.equal(await exists(path.join(root, claimPath)), false);
  // Apply the reviewed existing-file reconciliation before confirming the new baseline.
  const current = starterFiles();
  for (const change of preview.changes) await write(root, change.path, current[change.path]);
  preview = upgradeVault(root, { dryRun: true });
  assert.equal(preview.changes.length, 0);
  const upgraded = upgradeVault(root, { confirm: true, previewId: preview.previewId });
  assert.equal(upgraded.recorded.skill_version, "1.38.0");
  assert.equal(await read(root, "private-notes.md"), "Keep this adopter note.\n");
  assert.ok(JSON.parse(await read(root, runtimePath))[claimPath]);
});

fixtureTest("doctor skips gh offline and reports requested authentication results", async (t) => {
  await t.test("main CI checks use the latest completed run per workflow and distinguish unavailable origins", async (t) => {
    const { vault } = await repoPair(t);
    const { mainHealthChecks } = await loadWiki("wiki-runtime");
    const { initVault } = await loadWiki("scaffold");
    const { reconcile, doctor } = await loadWiki("wiki");
    boot(initVault, vault);
    const endpoints = [];
    const options = { online: true, mainCiApi(host, endpoint) {
      endpoints.push(endpoint);
      return { workflow_runs: [
        { workflow_id: 1, status: "queued" },
        { workflow_id: 1, status: "completed", conclusion: endpoint.includes("team/wiki/") ? "failure" : "success" },
        { workflow_id: 1, status: "completed", conclusion: "failure" },
      ] };
    } };
    const check = () => mainHealthChecks(vault, [], options);
    assert.match(check()[0].message, /missing/);
    gitIn(vault, "remote", "add", "origin", "https://example.org/team/wiki");
    assert.match(check()[0].message, /not a GitHub/);
    gitIn(vault, "remote", "set-url", "origin", "https://github.com/team/wiki.git");
    assert.equal(reconcile(vault, options).drift, true);
    const spawn = childProcess.spawnSync;
    childProcess.spawnSync = (command, ...args) => command === "gh" ? { status: 0 } : spawn(command, ...args);
    syncBuiltinESMExports();
    try {
      assert.ok(doctor(vault, options).checks.some(({ name }) => name === "ci_failure"));
    } finally {
      childProcess.spawnSync = spawn;
      syncBuiltinESMExports();
    }
    await mkdir(path.join(vault, "projects/alpha"));
    await write(vault, "projects/alpha/PROJECT.md", "---\nrepo: team/alpha\n---\n");
    assert.deepEqual(check().map(({ status }) => status), ["fail", "ok"]);
    assert.ok(endpoints.includes("repos/team/alpha/actions/runs?branch=main&per_page=30"));
  });
  const { vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  boot(initVault, vault);
  const original = childProcess.spawnSync;
  const calls = [];
  let reply = { status: 0 };
  childProcess.spawnSync = (command, args, options) => {
    if (command !== "gh") return original(command, args, options);
    calls.push(args);
    return reply;
  };
  syncBuiltinESMExports();
  try {
    const check = (online) => doctor(vault, { online }).checks.find(({ name }) => name === "gh");
    assert.equal(doctor(vault).checks.some(({ name }) => name === "claim-protection"), false);
    assert.deepEqual(check(false), { name: "gh", status: "skip", message: "Skipped offline. Use --online to check GitHub authentication." });
    assert.deepEqual(calls, []);
    assert.equal(check(true).status, "ok");
    reply = { status: 1, stderr: "github.com\r\nLogin expired" };
    assert.deepEqual(check(true), { name: "gh", status: "warn",
      message: "gh unavailable or unauthenticated (github.com). Run gh auth status for details." });
    reply = { error: new Error("gh executable missing") };
    assert.match(check(true).message, /gh executable missing/);
    assert.deepEqual(calls, Array.from({ length: 3 }, () => ["auth", "status"]));
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  for (const command of ["doctor", "reconcile"]) {
    assert.match(run(process.execPath, [wikiCli, command, "--help"]),
      new RegExp(`^  node scripts/wiki\\.mjs ${command} .+\\[--online\\]`, "m"));
  }
});

fixtureTest("offline doctor does not fetch a missing promised baseline blob", async (t) => {
  const { root, vault } = await repoPair(t);
  const { initVault } = await loadWiki("scaffold");
  const { doctor } = await loadWiki("wiki");
  boot(initVault, vault);
  const baseline = "_meta/baseline/1.json";
  gitIn(vault, "add", "--", baseline);
  commitFixture(vault);
  const oid = gitIn(vault, "rev-parse", `HEAD:${baseline}`);
  gitIn(vault, "config", "extensions.partialClone", "origin");
  gitIn(vault, "config", "remote.origin.promisor", "true");
  gitIn(vault, "config", "remote.origin.url", path.join(root, "unavailable-promisor"));
  await rm(path.join(vault, ".git", "objects", oid.slice(0, 2), oid.slice(2)));
  const controlTrace = path.join(root, "control.trace");
  assert.throws(() => run("git", ["-C", vault, "cat-file", "blob", oid], {
    env: { ...process.env, GIT_NO_LAZY_FETCH: "0", GIT_ALLOW_PROTOCOL: "file", GIT_TRACE: controlTrace },
  }));
  assert.match(await readFile(controlTrace, "utf8"), /git fetch\b/);

  const trace = path.join(root, "doctor.trace");
  const original = childProcess.spawnSync;
  childProcess.spawnSync = (command, args, options) => command === "git" ?
    original(command, args, { ...options, env: { ...options.env, GIT_TRACE: trace } }) : original(command, args, options);
  syncBuiltinESMExports();
  try {
    const result = doctor(vault);
    assert.equal(result.ok, false);
    assert.match(result.checks.find(({ name }) => name === "baseline").message, /Tracked baseline evidence unavailable/);
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  const observed = await readFile(trace, "utf8");
  assert.match(observed, /git cat-file blob/);
  assert.doesNotMatch(observed, /git fetch\b/);
});

function emulateWindowsAliases(spellings) {
  const native = fs.realpathSync.native, stat = fs.statSync, lstat = fs.lstatSync;
  const mapped = (name) => spellings.get(path.normalize(name)) ?? name;
  fs.realpathSync.native = (name, ...args) => native(mapped(name), ...args);
  fs.statSync = (name, ...args) => stat(mapped(name), ...args);
  fs.lstatSync = (name, ...args) => lstat(mapped(name), ...args);
  syncBuiltinESMExports();
  return () => {
    fs.realpathSync.native = native;
    fs.statSync = stat;
    fs.lstatSync = lstat;
    syncBuiltinESMExports();
  };
}

fixtureTest("Windows checkout aliases preserve registration and custody", { skip: process.platform !== "win32" }, async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "Delivery Vault"), repo = path.join(root, "Delivery Repository");
  for (const directory of [vault, repo]) {
    await mkdir(directory);
    gitIn(directory, "init", "-q");
    gitIn(directory, "remote", "add", "origin", "https://github.com/team/alpha.git");
  }
  const shortPath = (directory) => run("cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: directory });
  let shortRepo = shortPath(repo), shortVault = shortPath(vault);
  if ([shortRepo, shortVault].some((directory) => !path.basename(directory).includes("~"))) {
    t.diagnostic("Native 8.3 aliases are unavailable. Exercising both spellings with controlled native realpath results.");
    shortRepo = path.join(root, "DELIXX~1");
    shortVault = path.join(root, "DELIXX~2");
    await mkdir(shortRepo);
    await mkdir(shortVault);
    t.after(emulateWindowsAliases(new Map([[shortRepo, repo], [shortVault, vault]])));
  }
  const { initVault, addProject, boundRepositoryState } = await loadWiki("scaffold");
  boot(initVault, vault);
  assert.equal(boundRepositoryState(shortRepo, "team/alpha"), "verified");
  assert.equal(boundRepositoryState(shortRepo, "team/other"), "repository identity mismatch");
  const nested = path.join(repo, "nested");
  await mkdir(nested);
  assert.equal(boundRepositoryState(nested, "team/alpha"), "checkout identity unavailable");
  const junction = path.join(root, "junction");
  await symlink(repo, junction, "junction");
  assert.equal(boundRepositoryState(junction, "team/alpha"), "unsafe checkout path");

  const original = childProcess.spawnSync;
  let reportedTop = shortRepo;
  childProcess.spawnSync = (command, args, options) => command === "git" && args.includes("--show-toplevel") ?
    { status: 0, stdout: reportedTop + "\n", stderr: "" } : original(command, args, options);
  syncBuiltinESMExports();
  try {
    assert.equal(boundRepositoryState(repo, "team/alpha"), "verified");
    reportedTop = junction;
    assert.equal(boundRepositoryState(repo, "team/alpha"), "unsafe checkout path");
  } finally {
    childProcess.spawnSync = original;
    syncBuiltinESMExports();
  }
  const options = { project: "alpha", repository: "team/alpha", confirm: true };
  assert.throws(() => addProject(vault, { ...options, repositoryRoot: shortVault }), /roots must differ/);
  await registerProject(root, vault, () => addProject(vault, { ...options, repositoryRoot: repo }));
  const originalNote = await readFile(path.join(vault, privateNote));
  assert.equal((await loadWiki("scaffold")).readBindings(originalNote.toString("utf8"))[0].repository_root, repo);
  assert.deepEqual(addProject(vault, { ...options, repositoryRoot: shortRepo }).changes, []);
  assert.deepEqual(await readFile(path.join(vault, privateNote)), originalNote);
  const aliasNote = Buffer.from(originalNote.toString("utf8").replace(JSON.stringify(repo), JSON.stringify(shortRepo)));
  assert.notDeepEqual(aliasNote, originalNote);
  await writeFile(path.join(vault, privateNote), aliasNote);
  assert.deepEqual(addProject(vault, { ...options, repositoryRoot: repo }).changes, []);
  assert.deepEqual(await readFile(path.join(vault, privateNote)), aliasNote);

  const invalidRoot = path.join(root, "bad" + String.fromCharCode(96) + "checkout");
  const invalidAlias = path.join(root, "BADPAT~1");
  await mkdir(invalidRoot);
  await mkdir(invalidAlias);
  gitIn(invalidRoot, "init", "-q");
  gitIn(invalidRoot, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const restore = emulateWindowsAliases(new Map([[invalidAlias, invalidRoot]]));
  try {
    assert.throws(() => addProject(vault, { ...options, repositoryRoot: invalidAlias }), /repository root/i);
    assert.deepEqual(await readFile(path.join(vault, privateNote)), aliasNote);
  } finally {
    restore();
  }
});

fixtureTest("Windows checkout verification refuses a mounted volume under either path spelling", { skip: process.platform !== "win32" }, async (t) => {
  const { root, repo } = await repoPair(t);
  const mount = path.join(root, "mounted"), checkout = path.join(mount, "checkout");
  await mkdir(checkout, { recursive: true });
  gitIn(checkout, "init", "-q");
  gitIn(checkout, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const { boundRepositoryState } = await loadWiki("scaffold");
  const nativeStat = fs.statSync, spawnSync = childProcess.spawnSync;
  const volume = nativeStat(path.parse(root).root, { bigint: true });
  let newDevice = true;
  fs.statSync = (name, options) => {
    const observed = nativeStat(name, options);
    if (path.normalize(name) === mount && options?.bigint) {
      if (newDevice) observed.dev = volume.dev + 1n;
      else observed.ino = volume.ino;
    }
    return observed;
  };
  syncBuiltinESMExports();
  try {
    assert.equal(fs.lstatSync(mount).isSymbolicLink(), false);
    assert.equal(fs.realpathSync.native(checkout), checkout);
    assert.equal(boundRepositoryState(checkout, "team/alpha"), "unsafe checkout path");
    newDevice = false;
    assert.equal(boundRepositoryState(checkout, "team/alpha"), "unsafe checkout path");
    childProcess.spawnSync = (command, args, options) => command === "git" && args.includes("--show-toplevel") ?
      { status: 0, stdout: checkout + "\n", stderr: "" } : spawnSync(command, args, options);
    syncBuiltinESMExports();
    assert.equal(boundRepositoryState(repo, "team/alpha"), "unsafe checkout path");
  } finally {
    fs.statSync = nativeStat;
    childProcess.spawnSync = spawnSync;
    syncBuiltinESMExports();
  }
});

fixtureTest("project registration rejects nested verified roots and allows siblings with the same prefix", async (t) => {
  await t.test("admission refuses conflicting explicit records and config roots", async t => {
    const { admissionRoots } = await loadWiki("wiki-contribution-intake");
    const a = await scratch(t);
    const b = await scratch(t);
    const saved = { ...process.env };
    try {
      for (const key of ["XDG_CONFIG_HOME", "XDG_STATE_HOME", "OPENSPEC_DELIVERY_RECORDS_ROOT"]) delete process.env[key];
      process.env.RECORDS_ROOT = a;
      process.env.OPENSPEC_DELIVERY_CONFIG_ROOT = b;
      assert.deepEqual(admissionRoots("wiki", { recordsRoot: a, configRoot: b }), { recordsRoot: a, configRoot: b });
      assert.throws(() => admissionRoots("wiki", { recordsRoot: b }), /records-root-ambiguous/);
      assert.throws(() => admissionRoots("wiki", { configRoot: a }), /config-root-ambiguous/);
    } finally {
      for (const key of ["XDG_CONFIG_HOME", "XDG_STATE_HOME", "OPENSPEC_DELIVERY_RECORDS_ROOT",
        "RECORDS_ROOT", "OPENSPEC_DELIVERY_CONFIG_ROOT"]) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  });
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  const elsewhere = path.join(root, "vault-product");
  const nested = path.join(vault, "nested-repository");
  const childVault = path.join(elsewhere, "nested-vault");
  for (const dir of [vault, elsewhere, childVault]) {
    await mkdir(dir);
    gitIn(dir, "init", "-q");
    gitIn(dir, "remote", "add", "origin", "https://github.com/team/alpha.git");
  }
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, vault);
  boot(initVault, childVault);
  const opts = { project: "alpha", repository: "team/alpha", confirm: true };
  assert.throws(() => addProject(childVault, { ...opts, repositoryRoot: elsewhere }), /cannot be nested/);
  await registerProject(root, vault, () => addProject(vault, { ...opts, repositoryRoot: elsewhere }));
  await mkdir(nested);
  gitIn(nested, "init", "-q");
  gitIn(nested, "remote", "add", "origin", "https://github.com/team/alpha.git");
  assert.throws(() => addProject(vault, { ...opts, repositoryRoot: nested }), /cannot be nested/);
});

fixtureTest("starter runtime rejects unsafe inputs and accepts documented bindings", async (t) => {
  await testCoreRotation(t, loadWiki);
  await t.test("Windows Core Drivers inherit only verified space labels and check the direct agent", testWindowsCoreDrivers);
  await t.test("private roots select platform overrides independently and reject ambiguous paths", async t => {
    const { readBindings } = await loadWiki("scaffold");
    const identity = { project_key: "app", project_path: "projects/app", repository: "team/app" };
    const note = fields => "---\nprojects: " + JSON.stringify([{ ...identity, ...fields }]) + "\n---";
    const resolve = (fields, platform = "linux") => readBindings(note(fields), undefined, platform)[0];
    const roots = { repository_root_win32: "C:\\work\\app", repository_root_linux: "/work/app",
      repository_root_darwin: "/Volumes/work/app", openspec_store_root_win32: "D:\\fixture\\store",
      openspec_store_root: "/store" };
    for (const platform of ["win32", "linux", "darwin"]) {
      const row = resolve(roots, platform);
      assert.equal(row.repository_root, roots["repository_root_" + platform]);
      assert.equal(row.openspec_store_root, platform === "win32" ? "D:\\fixture\\store" : "/store");
    }
    assert.equal(resolve({ repository_root: "/default", repository_root_win32: "C:\\fixture\\app" }).repository_root, "/default");
    assert.throws(() => resolve({ repository_root_win32: "C:\\fixture\\app" }), /repository_root.*linux/);
    for (const bad of [{ repository_root_bsd: "/repo" }, { openspec_store_root_mac: "/store" },
      { repository_root_win32: false }, { openspec_store_root_darwin: 1 }, { repository_root_linux: "C:\\fixture\\app" },
      { repository_root_linux: "/work/../app" }, { openspec_store_root_linux: "relative" }]) {
      assert.throws(() => resolve({ ...roots, ...bad }));
    }
    assert.throws(() => resolve({ ...roots, repository_root_win32: "/app" }, "win32"));
    const yaml = "---\nprojects:\n  - project_key: app\n    project_path: projects/app\n    repository: team/app\n" +
      "    repository_root_linux: /work/app\n    repository_root_win32: 'C:\\work\\app'\n";
    assert.equal(readBindings(yaml + "---", undefined, "linux")[0].repository_root, "/work/app");
    for (const extra of ["repository_root_linux: /other", "openspec_store_root_darwin: true", "repository_root_darwin: 42"]) {
      assert.throws(() => readBindings(yaml + "    " + extra + "\n---", undefined, "linux"));
    }
    const { root, repo } = await repoPair(t);
    const link = path.join(root, "linked");
    await symlink(repo, link, process.platform === "win32" ? "junction" : "dir");
    assert.throws(() => resolve({ ["repository_root_" + process.platform]: link }, process.platform), /link/i);
  });
  await t.test("brief bindings respect project scope and reject ambiguous worktrees", async () => {
    const cli = await loadWiki("wiki");
    const briefs = await loadWiki("wiki-briefs");
    for (const key of ["extractPath", "findLocalBinding", "findLocalWorktreeBindings", "worktreeMatchesBrief"]) {
      assert.strictEqual(cli[key], briefs[key]);
    }
    const line = "Active Worktree `alpha` `/work/" + exampleId + "`";
    assert.equal(briefs.findLocalBinding(line, "Active Worktree", "alpha", null), "/work/" + exampleId);
    assert.equal(briefs.findLocalBinding(line, "Active Worktree", "beta", null), null);
    assert.equal(briefs.extractPath("no binding"), null);
    assert.deepEqual(briefs.findLocalWorktreeBindings(line, "beta", true, ["alpha"]), []);
    const [binding] = briefs.findLocalWorktreeBindings(line, "alpha", false);
    const change = { branch: "change/" + exampleId };
    const closure = { branch: "closure/" + exampleId };
    assert.ok(briefs.worktreeMatchesBrief(change, binding.changeId));
    const changeIds = briefs.worktreeChangeIds(change, "other-" + exampleId);
    assert.equal(briefs.worktreeMatchesBrief({ changeIds }, exampleId), false);
    assert.strictEqual(briefs.selectWorktreeForBrief({ stage: "finish" }, [change, closure]), closure);
    assert.equal(briefs.selectWorktreeForBrief({}, []), null);
  });
  const { root, vault, repo } = await repoPair(t, "https://evil.example/team/alpha.git");
  commitFixture(repo);
  const { initVault, addProject, readBindings } = await loadWiki("scaffold");
  boot(initVault, vault);
  const wikiTrain = await read(vault, "projects/wiki/TRAIN.md");
  const { resumeLine } = await loadWiki("lib");
  assert.ok(wikiTrain.split("\n").includes(resumeLine("wiki")));
  assert.match(wikiTrain, /`\/release-train-supervisor wave-train <project>` or `\$release-train-supervisor wave-train <project>` for an eligible non-wiki project\./);
  const options = { project: "alpha", repository: "team/alpha", repositoryRoot: repo };
  assert.throws(() => addProject(vault, { ...options, confirm: true }), /identity/);
  gitIn(repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git");
  await registerProject(root, vault, () => addProject(vault, { ...options, confirm: true }));
  const train = await read(vault, "projects/alpha/TRAIN.md");
  const templateGuidance = (await wiki("templates/release-train.md")).split("\n")
    .find((line) => line.startsWith("For a bounded train,"));
  assert.ok(templateGuidance);
  assert.ok(train.includes(templateGuidance.replaceAll("sample-widget", "alpha")));
  assert.match(train, /`\/release-train-supervisor wave-train alpha` or `\$release-train-supervisor wave-train alpha`/);
  assert.match(train, /Plain Supervisor resume stays manual\. This guidance grants no authority\./);
  const binding = `---\nprojects:\n  - repository: team/alpha\n    project_key: alpha\n    project_path: projects/alpha\n    repository_root: ${JSON.stringify(repo)}\n---\n\n# Private bindings\n`;
  assert.equal(readBindings(binding)[0].repository_root, repo);
  for (const host of ["null", "Null", "NULL", "~"]) {
    assert.throws(() => readBindings(binding.replace("    repository_root:", `    repository_host: ${host}\n    repository_root:`)), /Invalid private binding scalar/);
  }
  assert.throws(() => readBindings(binding.replace("    project_path:", "    project_key: duplicate\n    project_path:")), /Duplicate/);
  const foreign = process.platform === "win32" ? "linux" : "win32";
  const otherRoot = foreign === "linux" ? "/fixture/app" : "C:\\fixture\\app";
  const annotated = binding.replace("    repository_root:", `    repository_root_${foreign}: '${otherRoot}'\n    repository_root_${process.platform}:`)
    .replace("  - repository: team/alpha\n    project_key: alpha", "  - project_key: alpha\n    repository: team/alpha") + "\nPrivate notes must survive.\n";
  await write(vault, "_meta/local.md", annotated);
  assert.deepEqual(addProject(vault, { ...options, confirm: true }).changes, []);
  assert.equal(await read(vault, "_meta/local.md"), annotated);
  await t.test("store registration scopes new paths to the active platform on shared rows", async () => {
    const store = path.join(root, "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: alpha\n");
    for (const note of [binding, annotated]) {
      await write(vault, privateNote, note);
      await registerProject(root, vault, () => addProject(vault, { ...options, openspecStoreRoot: store, confirm: true }));
      const saved = await read(vault, privateNote);
      assert.equal(readBindings(saved)[0].openspec_store_root, store);
      if (note === binding) assert.match(saved, /"openspec_store_root":/);
      else {
        const [other] = readBindings(saved, undefined, foreign);
        assert.equal(other.repository_root, otherRoot);
        assert.ok(!Object.hasOwn(other, "openspec_store_root"));
      }
    }
    await write(vault, privateNote, annotated);
  });
  assert.equal(await read(vault, "projects/alpha/TRAIN.md"), train);
  const beta = path.join(root, "beta$$$&");
  await mkdir(beta); run("git", ["init", "-qb", "main", beta]);
  commitFixture(beta);
  gitIn(beta, "remote", "add", "origin", "https://github.com/team/beta.git");
  await registerProject(root, vault, () => addProject(vault, { project: "beta", repository: "team/beta", repositoryRoot: beta, confirm: true }));
  assert.equal(readBindings(await read(vault, "_meta/local.md")).find((item) => item.project_key === "beta").repository_root, beta);
  const [declared] = JSON.parse((await read(vault, privateNote)).split("\n")[1].slice("projects: ".length));
  assert.equal(declared["repository_root_" + foreign], otherRoot);
  assert.equal(declared["repository_root_" + process.platform], repo);
  assert.ok(!Object.hasOwn(declared, "repository_root"));
  assert.ok((await read(vault, "_meta/local.md")).endsWith("\n\n# Private bindings\n\nPrivate notes must survive.\n"));
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault]);
  assert.match(invoke("doctor"), /local:alpha:repo.*valid git checkout/);
  gitIn(vault, "add", "--all");
  commitFixture(vault);
  assert.doesNotThrow(() => invoke("reconcile"));
  await t.test("diagnostics isolate unsafe and foreign roots while checking healthy projects", async () => {
    const { doctor, reconcile } = await loadWiki("wiki");
    const { envProbe } = await loadWiki("wiki-env-probe");
    const original = await read(vault, privateNote);
    const link = path.join(root, "alpha-link");
    await symlink(repo, link, process.platform === "win32" ? "junction" : "dir");
    try {
      for (const invalid of [link, otherRoot]) {
        const note = original.replace(JSON.stringify(repo), JSON.stringify(invalid));
        await write(vault, privateNote, note);
        assert.throws(() => readBindings(note), { invalidProject: "alpha" });
        const { checks } = doctor(vault);
        assert.ok(checks.some(c => c.name === "local:alpha:repo" && c.status === "fail"));
        assert.ok(checks.some(c => c.name === "local:beta:repo" && c.status === "ok"));
        const result = reconcile(vault);
        assert.ok(result.drift && result.pending);
        assert.ok(result.messages.includes("alpha checkout unavailable (invalid binding)"));
        assert.match(result.messages.join(), /reconcile ok \(beta /);
        const report = envProbe(vault, { command: (file, args, opts) =>
          args.includes("-C") ? childProcess.spawnSync(file, args, opts) : {} });
        assert.deepEqual(report.localConfig.invalidProjects, ["alpha"]);
        assert.equal(report.localConfig.projectCount, 2);
        assert.ok(report.verification.pendingActions.includes("alpha checkout unavailable (invalid binding)"));
        assert.deepEqual(report.projects.map(p => p.project_key), ["wiki", "beta"]);
      }
    } finally {
      await write(vault, privateNote, original);
    }
  });
  assert.throws(() => invoke("brief-new", "--project", "alpha", "--slug", "one", "--title", "One", "--lane", "now"), /Later or Parked/);
  const id = await seedExistingBrief(vault, "alpha", "one", "One");
  const other = await seedExistingBrief(vault, "alpha", "two", "Two");
  const { reconcile } = await loadWiki("wiki");
  const before = reconcile(vault).messages.filter((line) => line.startsWith("alpha "));
  const privateContents = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", privateContents + `\nActive Worktree \`alpha\`: \`${beta}\`\n`);
  assert.deepEqual(reconcile(vault).messages.filter((line) => line.startsWith("alpha ")), before);

  const first = `projects/alpha/briefs/now/${id}.md`, second = `projects/alpha/briefs/now/${other}.md`;
  const projectFile = "projects/alpha/PROJECT.md", originalProject = await read(vault, projectFile);
  const template = (await wiki("templates/project-index.md")).replaceAll("example-org/sample-widget", "team/alpha").replaceAll("sample-widget", "alpha");
  await write(vault, projectFile, template);
  const { doctor } = await loadWiki("wiki");
  assert.equal(doctor(vault).checks.find((check) => check.name === "local:alpha:repo").status, "ok");
  assert.ok(reconcile(vault).messages.some((line) => line.startsWith("alpha reciprocal")));
  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: docs, src/shared name.mjs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/other\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid explicit brief scope/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: docs, src/shared name.mjs\n", ""));
  await write(vault, second, (await read(vault, second)).replace("scope_paths: src/other\n", ""));
  const templateProposal = path.join(repo, "openspec/changes", id);
  const templateOther = path.join(repo, "openspec/changes", other);
  await mkdir(templateProposal, { recursive: true }); await mkdir(templateOther, { recursive: true });
  await writeFile(path.join(templateProposal, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  await writeFile(path.join(templateOther, "proposal.md"), `\`\`\`openspec-goal-contract\n{"scope":["shared/file.mjs"]}\n\`\`\`\n`);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), (error) => /path_overlap/.test(error.stdout));
  await removeScratch(templateProposal);
  await removeScratch(templateOther);
  const stale = path.join(root, "stale-worktree");
  gitIn(repo, "worktree", "add", "-q", "-b", `change/${id}`, stale);
  await rename(stale, `${stale}-moved`); await mkdir(stale);
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Stale worktree/);
  await rename(stale, `${stale}-replacement`); await rename(`${stale}-moved`, stale);
  gitIn(repo, "worktree", "remove", stale);
  await write(vault, projectFile, template.replace("project_key: alpha", "project_key: other"));
  assert.throws(() => doctor(vault), /Contradictory project identity/);
  await write(vault, projectFile, originalProject);

  await write(vault, first, (await read(vault, first)).replace("lane: now", "scope_paths: src/.., docs\nlane: now"));
  await write(vault, second, (await read(vault, second)).replace("lane: now", "scope_paths: src/secrets\nlane: now"));
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await write(vault, first, (await read(vault, first)).replace("scope_paths: src/.., docs\n", ""));
  const proposal = path.join(repo, "openspec/changes", id);
  await mkdir(proposal, { recursive: true });
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/..", "src/secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Unsafe scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs", "src/shared name.mjs"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract scope path/);
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{invalid}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Invalid goal contract JSON/);
  const contract = '```openspec-goal-contract\n{"scope":["docs"]}\n```\n';
  for (const extra of [contract, '```openspec-goal-contract\n{"scope":["src"]}\n', '```openspec-goal-contract extra\n```\n']) {
    await writeFile(path.join(proposal, "proposal.md"), contract + extra);
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /goal contract fence/);
  }
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["src/./secrets"]}\n```\n');
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other));
  if (process.platform !== "win32") {
    await rename(path.join(proposal, "proposal.md"), path.join(proposal, "proposal-original.md"));
    await symlink(path.join(proposal, "proposal-original.md"), path.join(proposal, "proposal.md"));
    assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Symbolic link/);
    await rm(path.join(proposal, "proposal.md"));
  }
  await writeFile(path.join(proposal, "proposal.md"), '```openspec-goal-contract\n{"scope":["docs"]}\n```\n');
  gitIn(vault, "add", "-f", "_meta/local.md");
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /private|tracked/i);
  gitIn(vault, "rm", "--cached", "-q", "_meta/local.md");
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/wrong.git");
  assert.throws(() => invoke("overlap-check", "--project", "alpha", id, other), /Repository identity/);
  gitIn(repo, "remote", "set-url", "origin", "git@github.com:team/alpha.git");
  const savedBinding = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", savedBinding.replace("team/alpha", "team/wrong"));
  assert.throws(() => invoke("doctor"));
  assert.throws(() => invoke("reconcile"));
  await write(vault, "_meta/local.md", savedBinding);

  const ship = ["brief-ship", "--project", "alpha", "--change-id", id, "--summary", "Done", "--commit", "abc1234", "--dry-run"];
  assert.throws(() => invoke(...ship, "--date", "2026-02-31"), /valid YYYY-MM-DD/);
  assert.throws(() => invoke(...ship, "--change-id", `one-8${"0".repeat(25)}`), /Invalid --change-id/);
  await write(vault, first, (await read(vault, first)).replace("project: alpha", "project: other"));
  assert.throws(() => invoke(...ship, "--date", "2026-02-28"), /identity/);
  if (process.platform !== "win32") {
    const { readLaneBriefs, readShippedBriefs } = await loadWiki("wiki");
    const invalid = path.join(vault, "projects/alpha/briefs/now", "bad\\name.md");
    await writeFile(invalid, "---\ntype: brief\n---\n");
    assert.throws(() => readLaneBriefs(vault, "alpha", "now"), /Unsupported filename/);
    await rm(invalid);
    const invalidMonth = path.join(vault, "projects/alpha/briefs/shipped", "2026\\01");
    await mkdir(invalidMonth);
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
    await removeScratch(invalidMonth);
    const shippedMonth = path.join(vault, "projects/alpha/briefs/shipped/2026-01");
    await mkdir(shippedMonth);
    await writeFile(path.join(shippedMonth, "bad\\name.md"), "---\ntype: brief\n---\n");
    assert.throws(() => readShippedBriefs(vault, "alpha"), /Unsupported filename/);
  }
  const lane = path.join(vault, "projects/alpha/briefs/next"), outside = path.join(root, "outside");
  await mkdir(outside); await rename(lane, `${lane}-original`); await symlink(outside, lane, "junction");
  assert.throws(() => invoke("view", "--project", "alpha"), /Symbolic link/);
  const { ulidPattern } = await loadWiki("lib");
  assert.equal(ulidPattern.test(`7${"z".repeat(25)}`), true);
  assert.equal(ulidPattern.test(`8${"0".repeat(25)}`), false);
});

fixtureTest("provider hosts and unborn checkouts are handled through project-add", async (t) => {
  const { root, vault, repo } = await repoPair(t, "https://git.example.test/team/alpha.git");
  const { initVault, readBindings, verifyBoundRepository } = await loadWiki("scaffold");
  boot(initVault, vault);
  const args = [wikiCli, "project-add", "--root", vault, "--project", "alpha", "--repository", "team/alpha", "--repository-root", repo, "--repository-host", "git.example.test", "--confirm"];
  assert.match(await registerProject(root, vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.match(run(process.execPath, args), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.equal(verifyBoundRepository(repo, "team/alpha", "github.com"), false);
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), true);
  const publicFiles = ["PROJECT.md", "TRAIN.md"].map((file) => `projects/alpha/${file}`);
  const customized = await Promise.all(publicFiles.map(async (file) => (await read(vault, file)) + "\nCustom notes.\n"));
  await Promise.all(publicFiles.map((file, index) => write(vault, file, customized[index])));
  const local = await read(vault, "_meta/local.md");
  await write(vault, "_meta/local.md", local.replace(",\"repository_host\":\"git.example.test\"", ""));
  await write(vault, publicFiles[0], customized[0].replaceAll("team/alpha", "team/contradictory"));
  assert.throws(() => run(process.execPath, args), /PROJECT.md disagrees/);
  await write(vault, publicFiles[0], customized[0]);
  const { addProject } = await loadWiki("scaffold");
  const migration = { project: "alpha", repository: "team/alpha", repositoryRoot: repo,
    repositoryHost: "git.example.test", confirm: true };
  assert.throws(() => addProject(vault, migration, {
    beforeLock: () => writeFileSync(path.join(vault, publicFiles[0]), customized[0].replaceAll("team/alpha", "team/contradictory")),
  }), /Scaffold source changed after read: projects\/alpha\/PROJECT.md/);
  assert.equal(await read(vault, privateNote), local.replace(",\"repository_host\":\"git.example.test\"", ""));
  await write(vault, publicFiles[0], customized[0]);
  assert.throws(() => addProject(vault, migration, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited during migration\n"),
  }), /Scaffold source changed after read: _meta\/local.md/);
  assert.match(await read(vault, privateNote), /Edited during migration/);
  assert.match(await registerProject(root, vault, () => run(process.execPath, args)), /checkout has no commits/);
  assert.equal(readBindings(await read(vault, "_meta/local.md"))[0].repository_host, "git.example.test");
  assert.deepEqual(await Promise.all(publicFiles.map((file) => read(vault, file))), customized);
  const otherRepo = path.join(root, "other");
  await mkdir(otherRepo);
  run("git", ["init", "-q", otherRepo]);
  gitIn(otherRepo, "remote", "add", "origin", "https://github.com/team/alpha.git");
  const options = { repository: "team/alpha", repositoryRoot: otherRepo, confirm: true };
  for (const repositoryHost of [null, "", "invalid host", "git.-example.test", "git.example-.test", `${"a".repeat(64)}.test`]) {
    assert.throws(() => addProject(vault, { ...options, project: "invalid", repositoryHost }), /Invalid repository host/);
    const invalid = { ...readBindings(await read(vault, privateNote))[0], repository_host: repositoryHost };
    assert.throws(() => readBindings(`---\nprojects: ${JSON.stringify([invalid])}\n---\n`), /Invalid repository host/);
  }
  await registerProject(root, vault, () => addProject(vault, { ...options, project: "other" }));
  assert.throws(() => addProject(vault, { ...options, project: "duplicate", repositoryHost: "github.com" }), /already bound/);
  const { reconcile } = await loadWiki("wiki");
  const queries = [];
  const result = reconcile(vault, { online: true, githubApi: (host, endpoint, paginate) => {
    queries.push([host, endpoint, paginate]);
    return [[]];
  } });
  assert.deepEqual(queries, Array.from({ length: 2 }, () => ["github.com", "repos/team/alpha/pulls?state=open&per_page=100", true]));
  assert.ok(result.messages.includes("alpha github verification pending (unsupported remote provider)"));
  gitIn(repo, "remote", "set-url", "origin", "https://github.com/team/alpha.git");
  assert.equal(verifyBoundRepository(repo, "team/alpha", "git.example.test"), false);
  assert.equal(verifyBoundRepository(repo,"Team/Alpha","github.com"),true);
  gitIn(repo,"remote","set-url","origin","https://git.example.test/Team/Alpha.git");
  assert.equal(verifyBoundRepository(repo,"Team/Alpha","git.example.test"),true);
  assert.equal(verifyBoundRepository(repo,"team/alpha","git.example.test"),false);
});

fixtureTest("portable wiki paths, hygiene and move retry preserve custody", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { assertUnlinkedPath, sameNativePath, moveFile } = await loadWiki("lib");
  const { checkVault } = await loadWiki("wiki-check");
  assert.equal(sameNativePath("C:/Workspace/checkout", "c:\\Workspace\\checkout", path.win32), true);
  assert.equal(sameNativePath("C:/Workspace/checkout", "D:/Workspace/checkout", path.win32), false);
  assert.equal(sameNativePath("C:/Workspace/checkout", "c:/workspace/checkout", path.win32), false);
  const inspected=[];
  assert.throws(()=>assertUnlinkedPath("c:/Sibling/checkout",path.win32,(file)=>{
    inspected.push(file);return {isSymbolicLink:()=>file.endsWith("Sibling")};
  }),{code:"WIKI_SYMLINK"});
  assert.equal(inspected.length,2);
  assert.match(inspected[1],/Sibling$/);
  const source = path.join(root, "source.md");
  const destination = path.join(root, "destination.md");
  await writeFile(source,"Original source\n");
  await write(root,"prose.md","client/home/settings client/Users/settings client/mnt/c/settings\n");
  await write(root,"absolute.md","/home/example /Users/example /mnt/c/example\n");
  const pathRules=new Set(["home-path","users-path","mount-path"]);
  const findings=checkVault(root).filter(({rule})=>pathRules.has(rule));
  assert.equal(findings.filter(({file})=>file==="prose.md").length,0);
  assert.deepEqual(new Set(findings.filter(({file})=>file==="absolute.md").map(({rule})=>rule)),pathRules);
  const denied = Object.assign(new Error("locked"), { code: "EPERM" });
  let attempts = 0;
  assert.throws(() => moveFile(root, source, destination, { platform: "win32", sleepImpl() {},
    renameImpl() { attempts++; throw denied; } }), { code: "EPERM" });
  assert.equal(attempts, 6);
  assert.equal(await exists(source), true);
  assert.equal(await exists(destination), false);
  moveFile(root, source, destination, { platform: "win32", sleepImpl() {},
    renameImpl(from, to) { if (attempts++ === 6) throw denied; fs.renameSync(from, to); } });
  assert.equal(await exists(source), false);
  assert.equal(await exists(destination), true);

  await writeFile(source,"Original source\n");
  await rm(destination);
  const replacement=path.join(root,"replacement.md");
  await writeFile(replacement,"Replacement content\n");
  assert.throws(()=>moveFile(root,source,destination,{
    platform:"win32",
    renameImpl(){throw denied;},
    sleepImpl(){fs.renameSync(replacement,source);},
  }),/Brief source identity or content changed/);
  assert.equal(await readFile(source,"utf8"),"Replacement content\n");
  assert.equal(await exists(destination),false);
});

fixtureTest("project registration rejects concurrent changes and releases its lock", async (t) => {
  const { root, vault, repo } = await repoPair(t, "https://github.com/team/race.git");
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, vault);
  const opts = { project: "race", repository: "team/race", repositoryRoot: repo, confirm: true };
  assert.throws(() => addProject(vault, opts, { beforeLock: () => appendFileSync(path.join(vault, "_meta/local.md"), "concurrent edit\n") }), /changed after/);
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
  assert.ok(!await exists(path.join(vault, "projects/race/PROJECT.md")));
  assert.throws(() => addProject(vault, opts, { beforeLock: () => { const dir = path.join(vault, "projects/race"); mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, "PROJECT.md"), "concurrent public edit\n"); } }), /changed after/);
  assert.equal(await read(vault, "projects/race/PROJECT.md"), "concurrent public edit\n");
  await rm(path.join(vault, "projects/race/PROJECT.md"));
  assert.throws(() => addProject(vault, opts, {
    beforeReplacement: () => appendFileSync(path.join(vault, privateNote), "Edited at replacement boundary\n"),
  }), /Scaffold source changed after read: _meta\/local.md/);
  assert.match(await read(vault, privateNote), /Edited at replacement boundary/);
  assert.equal(await exists(path.join(vault, "projects/race/PROJECT.md")), false);
  const ignores = await read(vault, ".gitignore");
  assert.throws(() => addProject(vault, opts, {
    beforeCreate: (name) => {
      if (name === "private-binding") writeFileSync(path.join(vault, ".gitignore"), "");
    },
  }), /Private note must be ignored and untracked/);
  assert.deepEqual(await readdir(path.join(vault, "_meta")), ["baseline", "local.md", "voice.md"]);
  await write(vault, ".gitignore", ignores);
  await registerProject(root, vault, () => addProject(vault, opts));
  assert.match(await read(vault, "_meta/local.md"), /concurrent edit/);
});

fixtureTest("portable wiki frontmatter rejects duplicate identity keys", async t => {
  const { parseFrontmatter } = await loadWiki("lib");
  assert.throws(() => parseFrontmatter("---\nproject: one\nproject: two\n---\n"), /Duplicate frontmatter key/);
  assert.equal(parseFrontmatter("---\nproject: one\n---\n").data.project, "one");

  await t.test("YAML scalar updates preserve literal text and Markdown bodies", async () => {
    const { parse } = await import("yaml");
    const { formatYamlScalar, upsertField } = await loadWiki("lib");
    for (const value of ["Fix: retry #988", 'say "hi"', "it's", "dir\\file", "- list", "? key", ": key",
      "@team", "#988", "", "  padded ", "yes", "OFF", "null", "012", "1e3", "~", "one\ntwo", "cost $&: $1"]) {
      const encoded = formatYamlScalar(value);
      assert.equal(JSON.parse(encoded), value);
      assert.equal(parse("title: " + encoded, { version: "1.1" }).title, value);
      const text = "---\r\ntitle: " + encoded + "\r\n---\r\ntitle: body\r\n";
      const parsed = parseFrontmatter(text);
      assert.deepEqual(parsed, { data: { title: value }, body: "title: body\n" });
      assert.equal(upsertField(text, "title", parsed.data.title), text.replaceAll("\r\n", "\n"));
    }
    assert.equal(formatYamlScalar(null), "null");
    assert.equal(parseFrontmatter("---\ntitle: 'it''s \\fine'\n---\n").data.title, "it's \\fine");
    assert.equal(upsertField("---\nx: null\n---\ntitle: body", "title", "new"), "---\nx: null\ntitle: new\n---\ntitle: body");
  });

  await t.test("YAML writers quote complete log, claim and brief fields", async t => {
    const { vault } = await repoPair(t);
    const { initVault } = await loadWiki("scaffold");
    boot(initVault, vault);
    const { claimLog } = await loadWiki("wiki-publication-evidence");
    const title = 'Fix: retry #988 "now" \\ later';
    const invoke = (command, ...args) => run(process.execPath, [wikiCli, command, "--root", vault,
      "--project", "wiki", "--slug", "yaml-test", "--title", title, ...args]);
    invoke("log-new", "--summary", "#988: it's ready", "--date", date);
    const log = await read(vault, "logs/2026-01/2026-01-12-yaml-test.md");
    assert.ok(log.includes("title: " + JSON.stringify(title)));
    assert.equal(parseFrontmatter(log).data.summary, "#988: it's ready");
    const id = invoke("brief-new", "--lane", "later");
    const brief = await read(vault, "projects/wiki/briefs/later/" + id + ".md");
    assert.ok(brief.includes("title: " + JSON.stringify("Change Brief — " + title)));
    assert.equal(parseFrontmatter(brief).data.github_issue, null);
    const claim = claimLog("on", id, "claim", { renewed_at: date, epoch: 1, owner: "alice" }, "abc");
    assert.ok(claim.content.includes('project: "on"'));
    assert.equal(parseFrontmatter(claim.content).data.project, "on");
    const { writeWaveRecap } = await loadWiki("wiki-wave-recap");
    const change = "recap-01arz3ndektsv4rrffq69g5fav";
    const evidence = { source: "fixture", sha256: digest("fixture") };
    writeWaveRecap(vault, { project: "wiki", date, wave_id: "wave", evidence, candidates: [
      { slug: "recap", change_id: change, kind: title, gate: "review", status: "brief", count: 1, evidence },
    ] }, { writeBriefs: true });
    const later = await read(vault, "projects/wiki/briefs/later/" + change + ".md");
    assert.ok(later.includes("title: " + JSON.stringify("Wave feedback — " + title)));
    assert.equal(parseFrontmatter(later).data.github_issue, null);
  });

  await t.test("intake compares ordered block lists by value before checking live evidence", async t => {
    const { vault } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    const { checkIssueIntakeAdmission } = await loadWiki("wiki-issue-intake");
    const id = "github-issue-42-01arz3ndektsv4rrffq69g5fav";
    const source = ["---", "type: brief", "project: wiki", "slug: github-issue-42", "change_id: " + id,
      "lane: later", "status: brief", "source_issue_sha256: " + digest("issue"), "priority: 2",
      "tags:", "  - one", "  - two", "---", "# Issue"].join("\n");
    await write(vault, "projects/wiki/briefs/later/" + id + ".md", source);
    const brief = parseFrontmatter(source).data;
    const admit = fields => checkIssueIntakeAdmission(vault, "wiki", fields);
    assert.deepEqual(brief.tags, ["one", "two"]);
    assert.equal(admit({ ...brief, priority: 2 }), "issue-approval-requires-online");
    for (const tags of [["two", "one"], ["one"], ["one", "changed"], "one,two"]) {
      assert.equal(admit({ ...brief, tags }), "intake-brief-changed");
    }
    const { tags, ...missing } = brief;
    assert.equal(admit(missing), "intake-brief-changed");
  });

  await t.test("YAML validation covers every note, preserves collections and reports safe errors", async t => {
    const { vault } = await repoPair(t);
    const { initVault } = await loadWiki("scaffold");
    const { checkVault } = await loadWiki("wiki-check");
    const { parseTrustedApprovers } = await loadWiki("lib");
    boot(initVault, vault);
    const valid = ["---", "tags:", "  - one", '  - "two #2"', "aliases:", "- 'it''s: ready'",
      "prs: [https://example.org/a#one, https://example.org/b]", "updated: 2026-01-12",
      "trusted_approvers: ['alice:12', bob:13]", "meta: {nested: [1, 'a, b'], link: https://example.org}",
      "title: \"Fix: retry #988\"", "---", "Body", "---", "x: ignored # here"].join("\r\n");
    await write(vault, "README.md", valid + "\n" + await read(vault, "README.md"));
    const metric = { metric: "ci-wall-time", score: 0.9, detail: "retry #988" };
    const id = "metric-01arz3ndektsv4rrffq69g5fav";
    const file = "projects/wiki/briefs/later/" + id + ".md";
    const brief = ["---", "type: brief", "project: wiki", "slug: metric", "change_id: " + id,
      "github_issue: null", "lane: later", "status: brief", "track: loop-improvement",
      "prs: [12]", "tags:", "  - one", "aliases:", "  - metric", "trusted_approvers:", "  - alice:12",
      "updated: " + new Date().toISOString().slice(0, 10), "roi_metric: " + JSON.stringify(metric), "---", "# Metric"].join("\n");
    await write(vault, file, brief);
    assert.equal(parseFrontmatter(brief).data.prs, "[12]");
    assert.deepEqual(JSON.parse(parseFrontmatter(brief).data.roi_metric), metric);
    const check = (...args) => run(process.execPath, [path.join(vault, "scripts/wiki-check.mjs"), "--root", vault, ...args]);
    assert.deepEqual(checkVault(vault), []);
    for (const flags of [[], ["--strict"]]) assert.match(check(...flags), /wiki-check ok/);
    assert.equal(parseTrustedApprovers(parseFrontmatter(valid).data).get(12), "alice");
    const collections = parseFrontmatter("---\ntags: [a, b]\nother: [a, b]\n---").data;
    assert.deepEqual(collections.tags, ["a", "b"]);
    assert.equal(collections.other, "[a, b]");
    const scalarFields = ["scope_paths", "scope_specs", "depends_on", "owner", "signal_key", "prs",
      "classification", "head_branch", "head_repository", "pr_head", "branch", "superseded_by"];
    const lists = scalarFields.map(key => key + ":\n  - example").join("\n");
    await write(vault, file, brief.replace("prs: [12]", lists));
    const issues = checkVault(vault).filter(row => row.file === file && row.severity === "fail");
    for (const key of scalarFields) {
      assert.ok(issues.some(row => row.rule === "brief-scalar" && row.message.startsWith(key + " ")), key);
    }
    const bad = ["Fix: secret", "value # secret", "# secret", "&anchor bad", "*alias", "!tag bad",
      "- list", "? key", "|", ">", "@bad", ",bad", "'bad", '"bad\\q"', '"ok" junk', "'ok' # secret",
      "one\ntitle: two", "[one, two", "[one, # secret]", "{a: 1, a: 2}", "{bad}", "\n  - item # secret",
      "one\ninvalid line", "bad\0hidden"];
    for (const [i, value] of bad.entries()) await write(vault, "broken-" + i + ".md", "---\ntitle: " + value + "\n---\n");
    await write(vault, "broken-end.md", "---\ntitle: never closed");
    await write(vault, file, brief.replace("type: brief", "type: brief # secret"));
    const log = "logs/2026-01/2026-01-12-malformed.md";
    await mkdir(path.dirname(path.join(vault, log)), { recursive: true });
    await write(vault, log, "---\nsummary: Fix: secret\n---\n");
    await write(vault, "broken-bytes.md", Buffer.concat([Buffer.from("---\ntitle: "), Buffer.from([255]), Buffer.from("\n---\n")]));
    gitIn(vault, "add", "broken-end.md");
    const errors = checkVault(vault).filter(item => item.rule === "frontmatter" && item.severity === "fail");
    const expected = [...bad.map((_, i) => "broken-" + i + ".md"), "broken-end.md", "broken-bytes.md", file, log];
    assert.deepEqual(errors.map(item => item.file).sort(), expected.sort());
    assert.doesNotMatch(JSON.stringify(errors), /secret/);
    for (const flags of [[], ["--strict"]]) assert.throws(() => check(...flags), /\[frontmatter\]/);
  });
});

fixtureTest("portable wiki checker detects Windows AppData paths in public notes", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  await writeFile(path.join(root, "README.md"), "# Example\n\nAppData/Roaming/private-note\n");
  const { checkVault } = await loadWiki("wiki-check");
  assert.ok(checkVault(root).some((finding) => finding.rule === "appdata-path"));
});

fixtureTest("hygiene fails closed for tracked POSIX backslash filenames", { skip: process.platform === "win32" }, async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  await writeFile(path.join(root, "private\\note.md"), "secret text\n");
  gitIn(root, "add", "--", "private\\note.md");
  const { checkVault } = await loadWiki("wiki-check");
  assert.ok(checkVault(root).some((item) => item.rule === "unsupported-filename"));
});

fixtureTest("starter initialization previews without writes and preserves conflicting files", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const preview = initVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "README.md"));
  assert.ok(!await exists(path.join(root, "README.md")));
  await writeFile(path.join(root, "README.md"), "User content\n");
  assert.throws(() => initVault(root, { confirm: true }), /reconciliation/);
  assert.equal(await readFile(path.join(root, "README.md"), "utf8"), "User content\n");
});

fixtureTest("starter vault initializes and registers two isolated repositories", async (t) => {
  await t.test("local planning permits linked ancestors but rejects linked roots and entries", async t => {
    const root = await scratch(t);
    const { resolveStore } = await loadWiki("scaffold-paths");
    const repo = path.join(root, "parent", "repo");
    const alias = path.join(root, "alias");
    const link = (target, name) => symlink(target, name, process.platform === "win32" ? "junction" : "dir");
    const resolve = repository_root => resolveStore(root, {}, { repository_root });
    await mkdir(path.join(repo, "openspec/specs"), { recursive: true });
    await link(path.dirname(repo), alias);
    assert.equal(resolve(path.join(alias, "repo")).externalStore, false);
    await link(repo, path.join(root, "linked-repo"));
    assert.throws(() => resolve(path.join(root, "linked-repo")), /Symbolic link/);
    await link(path.join(repo, "openspec/specs"), path.join(repo, "openspec/changes"));
    assert.throws(() => resolve(repo), /Unsafe path/);
  });
  await t.test("starter configs without planning directories only require pointer parsing for stores", async t => {
    const repo = await scratch(t);
    const { resolveStore } = await loadWiki("scaffold-paths");
    const resolve = () => resolveStore(repo, {}, { repository_root: repo });
    await mkdir(path.join(repo, "openspec"));
    for (const source of ["", "# starter", "  schema: spec-driven", "  references: ["]) {
      await write(repo, "openspec/config.yaml", source);
      assert.equal(resolve().externalStore, false);
    }
    for (const source of ["  store: [", "store:", '"store" broken', "store: {"]) {
      await write(repo, "openspec/config.yaml", source);
      assert.throws(resolve, { code: "root_pointer_invalid" });
    }
  });
  await t.test("local planning ignores relationship health outside explicit diagnostics", async t => {
    let calls = 0;
    const listStores = () => {
      calls++;
      return { status: 0, stdout: '{"stores":[]}' };
    };
    const { primary, records, repositories } = await portfolioFixture(t, {
      listStores,
      async prepare(project, repo) {
        if (project !== "alpha") return;
        await mkdir(path.join(repo, "openspec/specs"), { recursive: true });
        await write(repo, "openspec/config.yaml", [
          "context: Multi-line plain", "  project description", "rules:", "  proposal:",
          "    - Use foo: bar", "references: [other-store]",
        ].join("\n"));
        gitIn(repo, "add", "openspec");
      },
    });
    const { wavePlan, doctor, reconcile } = await loadWiki("wiki");
    const { checkVault } = await loadWiki("wiki-check");
    const { heartbeat } = await loadWiki("wiki-heartbeat");
    const { envProbe } = await loadWiki("wiki-env-probe");
    const options = { project: "alpha", listStores, ...offlineOpenSpec(primary) };
    assert.deepEqual(checkVault(primary), []);
    assert.deepEqual(wavePlan(primary, { ...options, readinessLint: true }).readiness, []);
    assert.equal(doctor(primary, { ...options, relationships: false }).checks
      .find(check => check.name === "local:alpha:openspec").status, "ok");
    const unsafe = { ...options, relationships: false, worksetRoots: [path.join(primary, "private-missing-member")] };
    const diagnosis = doctor(primary, unsafe).checks.find(check => check.name === "local:alpha:openspec");
    assert.equal(diagnosis.status, "fail");
    assert.match(diagnosis.message, /workset/);
    assert.doesNotMatch(JSON.stringify(diagnosis), /private-missing-member/);
    const held = wavePlan(primary, { ...unsafe, readinessLint: true });
    assert.ok(held.readiness.some(item => item.type === "openspec_prerequisite"));
    assert.doesNotMatch(JSON.stringify(held), /private-missing-member/);
    assert.equal(heartbeat(primary, { project: "alpha", "records-root": records }, { listStores }).action, "noop");
    assert.equal(calls, 0);
    const missing = /Unavailable OpenSpec reference: other-store/;
    assert.ok(doctor(primary, options).checks.some(c => c.status === "warn" && missing.test(c.message)));
    assert.match(reconcile(primary, options).messages.join(), missing);
    const probe = () => envProbe(primary, { listStores, command: (file, args, opts) =>
      args.includes("-C") ? childProcess.spawnSync(file, args, opts) : {} });
    assert.match(probe().projects[1].relationships.join(), missing);
    await mkdir(path.join(repositories.beta, "openspec"));
    await write(repositories.beta, "openspec/config.yaml", "store: { id: beta, checkout: dedicated }");
    const report = probe();
    assert.equal(report.projects[2].reciprocalPointerStatus, "resolution-failed");
    assert.match(report.verification.pendingActions.join(), /beta .*store-checkout.yaml/);
    assert.match(report.projects[1].relationships.join(), missing);
  });
  await t.test("config-only pointers bind one canonical checkout and verify governing references", async t => {
    const { root, vault, repo } = await repoPair(t);
    const { resolveStore, inspectRelationshipHealth } = await loadWiki("scaffold-paths");
    const store = path.join(root, "store");
    const local = "openspec/.local/store-checkout.yaml";
    await mkdir(path.join(repo, "openspec/.local"), { recursive: true });
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await mkdir(path.join(store, "openspec"));
    await write(store, ".openspec-store/store.yaml", "id: shared-one\n");
    const config = text => write(repo, "openspec/config.yml", text);
    const resolve = (fields = {}, runner = () => { throw new Error("unexpected registry"); }) =>
      resolveStore(vault, {}, { repository_root: repo, ...fields }, runner);
    for (const bad of ["[]", "false", "42", "{}", "{ id: ok, extra: true }", "{ id: ok, checkout: null }",
      "bad/id", "{", "one\nstore: two"]) {
      await config("store: " + bad);
      assert.throws(() => resolve(), /root_pointer_invalid/);
    }
    await config("store: shared-one");
    assert.equal(resolve({ openspec_store_root: store }).checkout, "shared");
    assert.throws(() => resolve({ openspec_store: "other" }), /Conflicting OpenSpec/);
    await config("store:\n  id: shared-one\n  checkout: dedicated\n");
    assert.throws(() => resolve({ openspec_store_root: store }), /worktree-lifecycle.*--store/);
    const valid = { version: 1, project: repo, store: "shared-one", path: store };
    for (const fields of [{ version: 2 }, { project: vault }, { store: "another" }, { path: repo }, { path: vault },
      { path: "." }, { project: "" }]) {
      await write(repo, local, JSON.stringify({ ...valid, ...fields }));
      assert.throws(() => resolve(), /dedicated|collides/);
    }
    await write(repo, local, " ".repeat(65537));
    assert.throws(() => resolve(), /dedicated/);
    await write(repo, local, Object.entries(valid).map(([k, v]) => k + ": " + JSON.stringify(v)).join("\n"));
    assert.equal(resolve().openspecStoreRoot, store);
    await write(store, "openspec/config.yaml", "references:\n  - shared-one\n  - id: peer\n    remote: https://example.invalid/a\n");
    const health = runner => inspectRelationshipHealth(vault, { repository_root: repo }, resolve(), runner);
    assert.match(health(() => ({ status: 1 }))[0].message, /Unavailable OpenSpec reference: peer/);
    const peer = path.join(root, "peer");
    await mkdir(path.join(peer, ".openspec-store"), { recursive: true });
    await write(peer, ".openspec-store/store.yaml", "id: peer\n");
    const registry = () => ({ status: 0, stdout: JSON.stringify({ stores: [{ id: "peer", root: peer }] }) });
    assert.equal(resolve({}, registry).checkout, "dedicated");
    assert.deepEqual(health(registry), []);
    await write(store, "openspec/config.yaml", "references: [shared-one, { id: peer, remote: false }]");
    assert.match(health(registry)[0].message, /Invalid OpenSpec reference/);
    for (const invalid of ["- item", "garbage", "references:\n\t- peer", "references: ['peer]",
      "references: []\nreferences: []"]) {
      await write(store, "openspec/config.yaml", invalid);
      assert.equal(health(registry)[0].code, "root_pointer_invalid");
    }
    await rename(path.join(repo, "openspec/.local"), path.join(root, "original"));
    await symlink(path.join(root, "original"), path.join(repo, "openspec/.local"), process.platform === "win32" ? "junction" : "dir");
    assert.throws(() => resolve(), /dedicated/);
  });
  await t.test("external store validation rejects ambiguous identities and unsafe roots", async t => {
    const { root, vault, repo } = await repoPair(t);
    const { resolveStore, readBindings, storeSettings } = await loadWiki("scaffold-paths");
    const binding = { project_key: "alpha", project_path: "projects/alpha", repository: "team/alpha", repository_root: repo };
    const parse = fields => readBindings("---\nprojects: " + JSON.stringify([{ ...binding, ...fields }]) + "\n---\n", vault);
    for (const id of ["../fork", repo, "fork:store", "UPPER", "a--b", "a".repeat(129), null]) {
      assert.throws(() => storeSettings({ openspec_store: id }), /Invalid openspec_store/);
      assert.throws(() => parse({ openspec_store: id }), /Invalid openspec_store/);
    }
    for (const fields of [{ openspec_mode: "unknown" }, { openspec_mode: "in-repo", openspec_store: "fork" },
      { openspec_store_root: root }]) assert.throws(() => storeSettings(fields));
    for (const dir of ["relative", repo, path.join(repo, "nested"), vault, path.join(vault, "nested")]) {
      assert.throws(() => parse({ openspec_store_root: dir }));
    }
    const store = path.join(root, "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    const link = path.join(root, "alias");
    await symlink(store, link, process.platform === "win32" ? "junction" : "dir");
    assert.throws(() => parse({ openspec_store_root: link }), /link|junction/);
    const entry = { id: "fork", root: store };
    const lookup = (stores, status = 0) => resolveStore(vault, { openspec_store: "fork" }, binding,
      () => ({ status, stdout: JSON.stringify({ stores, status: [] }) }));
    assert.throws(() => lookup([entry]), /Invalid OpenSpec store metadata/);
    assert.throws(() => lookup([{ ...entry, root }]), /collides/);
    for (const fields of ["", "id: fork\nid: fork\n"]) {
      await write(store, ".openspec-store/store.yaml", "version: 1\n" + fields);
      assert.throws(() => lookup([entry]), /ID mismatch/);
    }
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: fork\n");
    assert.equal(lookup([entry]).openspecStoreRoot, store);
    assert.throws(() => lookup([entry], 1), /Cannot resolve/);
    for (const rows of [[], [entry, entry], [{ ...entry, root: repo }], [{ ...entry, root: link }]]) assert.throws(() => lookup(rows));
    assert.throws(() => resolveStore(vault, {}, { ...binding, openspec_store_root: path.join(root, "missing") }), /missing OpenSpec store/);
    await write(store, ".openspec-store/store.yaml", "id: other\n");
    assert.throws(() => lookup([entry]), /ID mismatch/);
  });
  const root = await scratch(t);
  const vault = path.join(root, "vault");
  await mkdir(vault);
  run("git", ["init", "-q", vault]);
  const { initVault, addProject, readBindings } = await loadWiki("scaffold");
  boot(initVault, vault);
  for (const project of ["alpha", "beta"]) {
    const repo = path.join(root, project);
    await mkdir(repo);
    run("git", ["init", "-q", repo]);
    gitIn(repo, "remote", "add", "origin", `https://github.com/team/${project}.git`);
    const options = { project, repository: `team/${project}`, repositoryRoot: repo };
    const preview = addProject(vault, { ...options, dryRun: true });
    assert.ok(preview.changes.length);
    await registerProject(root, vault, () => addProject(vault, { ...options, confirm: true }));
    assert.deepEqual(addProject(vault, options).changes, []);
  }
  assert.deepEqual(readBindings(await read(vault, "_meta/local.md")).map((entry) => entry.project_key), ["alpha", "beta"]);
  const invoke = (...args) => run(process.execPath, [wikiCli, ...args, "--root", vault, "--openspec-store", "fork"]);
  assert.throws(() => invoke("env-probe"), /Select one bound --project/);
  assert.throws(() => invoke("project-add", "--project", "alpha", "--repository", "team/alpha",
    "--repository-root", path.join(root, "alpha"), "--dry-run"), /Reconcile openspec_store/);
  const { checkVault } = await loadWiki("wiki-check");
  assert.deepEqual(checkVault(vault), []);
});

fixtureTest("starter refuses linked or tracked private paths and recognizes platform paths", async (t) => {
  const root = await scratch(t);
  const vault = path.join(root, "vault"), outside = path.join(root, "outside");
  await mkdir(vault); await mkdir(outside);
  run("git", ["init", "-q", vault]);
  await symlink(outside, path.join(vault, "_meta"), "junction");
  const { initVault, portableAbsolute } = await loadWiki("scaffold");
  assert.throws(() => boot(initVault, vault), /Unsafe path/);
  assert.ok(!await exists(path.join(outside, "local.md")));
  const trackedVault = path.join(root, "tracked-vault");
  await mkdir(path.join(trackedVault, "_meta"), { recursive: true });
  run("git", ["init", "-q", trackedVault]);
  await writeFile(path.join(trackedVault, "_meta/local.md"), "keep\n");
  gitIn(trackedVault, "add", "--", "_meta/local.md");
  assert.throws(() => initVault(trackedVault), /untracked/);
  assert.equal(await readFile(path.join(trackedVault, "_meta/local.md"), "utf8"), "keep\n");
  assert.equal(portableAbsolute("C:\\work\\project"), true);
  assert.equal(portableAbsolute("\\\\server\\share\\project"), true);
  assert.equal(portableAbsolute("relative/project"), false);
});

fixtureTest("Windows rename retries are bounded and non-transient errors fail immediately", async () => {
  const { renameWithRetry } = await loadWiki("lib");
  let attempts = 0;
  renameWithRetry("from", "to", { platform: "win32", maxRetries: 2, sleepImpl: () => {},
    renameImpl: () => { if (++attempts < 3) throw Object.assign(new Error("busy"), { code: "EBUSY" }); } });
  assert.equal(attempts, 3);
  attempts = 0;
  assert.throws(() => renameWithRetry("from", "to", { platform: "win32", sleepImpl: () => {}, unlinkImpl: () => {},
    renameImpl: () => { attempts += 1; throw Object.assign(new Error("denied"), { code: "EINVAL" }); } }), /denied/);
  assert.equal(attempts, 1);
});

fixtureTest("runtime upgrade preserves local data and rejects unowned changes", async (t) => {
  await t.test("MCP documentation links pass strict checks while staged endpoints stay private", async (t) => {
    const { vault } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    const { checkVault } = await loadWiki("wiki-check");
    const docs = "https://github.com/example/mcp-serve\nhttps://docs.example.org/mcp-docs\nhttp://localhost/mcp/<bank>/\n";
    await write(vault, "links.txt", docs);
    gitIn(vault, "add", ".");
    assert.deepEqual(checkVault(vault), []);
    for (const suffix of ["", "/", "?key=private", "#fragment", ")\nnext", " more"]) {
      await write(vault, "links.txt", "https://example.org/api/mcp" + suffix);
      gitIn(vault, "add", "links.txt");
      await write(vault, "links.txt", docs);
      assert.ok(checkVault(vault).some(row => row.rule === "hindsight" && row.file === "links.txt"), suffix);
    }
  });

  await t.test("parked PR history stays out of live claims and active submissions migrate to a fork", async (t) => {
    const { vault } = await repoPair(t);
    boot((await loadWiki("scaffold")).initVault, vault);
    const { checkVault } = await loadWiki("wiki-check");
    const { verifyProjectClaims } = await loadWiki("wiki-overlap");
    const { inFlightEvidence, publicationEvidence } = await loadWiki("wiki-publication-evidence");
    const project = "projects/wiki/PROJECT.md";
    const original = await read(vault, project);
    const profile = { repo: "team/wiki", merge_authority: "operator" };
    const fork = { ...profile, merge_authority: "external", upstream_repository: "org/wiki" };
    const data = { type: "brief", project: "wiki", change_id: exampleId, slug: "pin-note", lane: "parked",
      status: "parked", upstream_pr: "https://github.com/org/wiki/pull/42", contributed_date: date, contributed_commit: "a".repeat(40) };
    const file = lane => "projects/wiki/briefs/" + lane + "/" + exampleId + ".md";
    const save = async (lane, fields) => {
      await write(vault, file(lane), markdown({ data: fields, body: "# Submission\n" }));
      gitIn(vault, "add", ".");
      return checkVault(vault);
    };
    await write(vault, project, original.replace("---\n", "---\nmerge_authority: operator\n"));
    assert.deepEqual(await save("parked", data), []);
    const { briefShip, briefMove } = await loadWiki("wiki-briefs");
    const args = { project: "wiki", "change-id": exampleId };
    const before = await read(vault, file("parked"));
    for (const dryRun of [true, false]) {
      assert.throws(() => briefShip(vault, { ...args, summary: "Integrated", commit: "b".repeat(40), date }, { dryRun }),
        /external upstream_pr/);
      assert.equal(await read(vault, file("parked")), before);
      assert.equal(await exists(path.join(vault, file("shipped/" + date.slice(0, 7)))), false);
    }
    const item = { lane: "parked", data };
    for (const config of [profile, fork]) {
      verifyProjectClaims("github.com", profile.repo, config, [item], (_, endpoint) => {
        assert.match(endpoint, /\/pulls\?state=open/);
        return [[]];
      });
    }
    const ledger = { fixture: {}, gitValue: () => "", api(_, endpoint) {
      if (endpoint === "repos/team/wiki") return { data: { full_name: profile.repo, default_branch: "main" } };
      if (endpoint.endsWith("/branches/main")) return { data: { name: "main", commit: { sha: "b".repeat(40) } } };
      if (endpoint.includes("/branches/change")) return { missing: true };
      assert.match(endpoint, /\/pulls\?state=open/);
      return { data: [] };
    } };
    const context = { repository: profile.repo, host: "github.com" };
    assert.deepEqual(inFlightEvidence(ledger, context, item).pulls, []);
    assert.equal(publicationEvidence(ledger, context, item, true).published, false);
    data.status = "contributed";
    assert.ok((await save("parked", data)).some(row => row.message.includes("bootstrap-and-migration.md")));
    await rename(path.join(vault, file("parked")), path.join(vault, file("contributed")));
    data.lane = "contributed";
    assert.ok((await save("contributed", data)).some(row => row.rule === "contribution"));
    await write(vault, project, original.replace("---\n", "---\nrepo: team/wiki\nmerge_authority: external\nupstream_repository: org/wiki\n"));
    assert.deepEqual(await save("contributed", data), []);
    await rename(path.join(vault, file("contributed")), path.join(vault, file("parked")));
    await write(vault, file("parked"), before);
    briefMove(vault, { ...args, lane: "now" });
    const resumed = (await loadWiki("lib")).parseFrontmatter(await read(vault, file("now"))).data;
    assert.equal(resumed.status, "active");
    assert.equal(resumed.upstream_pr, data.upstream_pr);
    assert.equal(resumed.contributed_date, undefined);
    assert.equal(resumed.contributed_commit, undefined);
  });

  await t.test("upgrade previews warn about new strict rules without executing vault code or writing files", async (t) => {
    const { vault } = await repoPair(t);
    const { initVault, canonicalBaseline } = await loadWiki("scaffold");
    boot(initVault, vault);
    await write(vault, "reference.txt", "https://private.example.org/mcp?token=redact-me");
    gitIn(vault, "add", ".");
    const preview = JSON.parse(run(process.execPath, [wikiCli, "upgrade", "--root", vault, "--dry-run"]));
    assert.deepEqual(preview.checkPreview.newRules, []);
    const checker = "scripts/wiki-check.mjs";
    const manifest = "scripts/runtime-manifest.json";
    const baseline = "_meta/baseline/1.json";
    const prior = JSON.parse(await read(vault, baseline));
    const owned = JSON.parse(await read(vault, manifest));
    const legacy = 'import { writeFileSync } from "node:fs"; writeFileSync(new URL("../ran", import.meta.url), "unsafe");\n';
    await write(vault, checker, legacy);
    owned[checker] = digest(legacy);
    const hygiene = "scripts/wiki-check-hygiene.mjs";
    const originalHygiene = await read(vault, hygiene);
    for (const source of [originalHygiene, legacy]) {
      await write(vault, hygiene, source);
      owned[hygiene] = digest(source);
      await write(vault, manifest, JSON.stringify(owned, null, 2) + "\n");
      const hashes = { ...owned, [manifest]: digest(await read(vault, manifest)) };
      const old = canonicalBaseline(prior.manifest.map(entry => ({ ...entry, sha256: hashes[entry.path] ?? entry.sha256 })));
      await write(vault, baseline, JSON.stringify({ ...prior, skill_version: "1.24.0", ...old }, null, 2) + "\n");
      gitIn(vault, "add", ".");
      const before = await snapshotFiles(vault);
      for (const flags of [[], ["--replace-runtime"]]) {
        const result = JSON.parse(run(process.execPath, [wikiCli, "upgrade", "--root", vault, "--dry-run", ...flags]));
        assert.ok(result.previewId);
        assert.equal(result.checkPreview.newRules.includes("hindsight"), source === legacy);
        assert.ok(result.checkPreview.findings.some(row => row.file === "reference.txt" && row.rule === "hindsight"));
        assert.doesNotMatch(JSON.stringify(result), /redact-me/);
        assert.deepEqual(await snapshotFiles(vault), before);
      }
    }
  });

  for (const version of ["1.8.0", "1.32.0"]) await t.test("managed replacement from " + version, async t => {
    const root = await scratch(t);
    gitIn(root, "init", "-qb", "main");
    const { canonicalBaseline, initVault, starterFiles, upgradeVault } = await loadWiki("scaffold");
    const { runtimePreClaims, runtimeNames } = await loadWiki("wiki-runtime");
    boot(initVault, root);
    const record = "_meta/baseline/1.json";
    const manifest = "scripts/runtime-manifest.json";
    const baseline = JSON.parse(await read(root, record));
    const owned = JSON.parse(await read(root, manifest));
    const script = "scripts/wiki.mjs";
    const docs = ["AGENTS.md", "runbooks/supervisor-dispatch.md", "concepts/delivery.md"];
    const missing = ["runbooks/agent-dispatch-contract.md", "runbooks/pitfalls.md"];
    if (version === "1.8.0") missing.push(...runtimeNames.filter(name => !runtimePreClaims.includes(name)));
    for (const file of missing) {
      await rm(path.join(root, file));
      delete owned[file];
    }
    await write(root, script, version);
    owned[script] = digest(version);
    await write(root, manifest, JSON.stringify(owned));
    const entries = baseline.manifest.filter(entry => !missing.includes(entry.path) && !docs.includes(entry.path));
    entries.find(entry => entry.path === script).sha256 = owned[script];
    await write(root, record, JSON.stringify({ ...baseline, skill_version: version,
      ...canonicalBaseline(entries) }, null, 2) + "\n");
    const custom = "## Local Overrides\nKeep my guidance.\n";
    for (const file of docs) await write(root, file, custom);
    const preview = upgradeVault(root, { dryRun: true });
    assert.equal(preview.baseline.recorded.skill_version, version);
    assert.ok(preview.changes.every(item => runtimeNames.includes(item.path) || item.path === manifest));
    const replace = { confirm: true, replaceRuntime: true, previewId: preview.previewId };
    assert.throws(() => upgradeVault(root, replace), /changed after preview/);
    replace.previewId = upgradeVault(root, { dryRun: true, replaceRuntime: true }).previewId;
    await write(root, docs[1], custom + "Edited");
    assert.throws(() => upgradeVault(root, replace), /changed after preview/);
    assert.equal(await read(root, script), version);
    replace.previewId = upgradeVault(root, { dryRun: true, replaceRuntime: true }).previewId;
    upgradeVault(root, replace);
    const ordinary = upgradeVault(root, { dryRun: true });
    upgradeVault(root, { confirm: true, previewId: ordinary.previewId });
    assert.equal(await read(root, script), starterFiles()[script].toString());
    for (const file of docs) assert.equal(await read(root, file), custom + (file === docs[1] ? "Edited" : ""));
    assert.equal(await exists(path.join(root, missing[0])), false);
  });
  await t.test("adopt binds fork bytes and preserves unmanaged content across an owned upgrade", async (t) => {
    const { vault } = await repoPair(t);
    const { adoptVault, upgradeVault, starterFiles, inspectVaultBaseline } = await loadWiki("scaffold");
    const { doctor } = await loadWiki("wiki");
    const custom = ["AGENTS.md", "runbooks/custom.md", "_meta/voice.md", "logs/example.md", "projects/wiki/PROJECT.md"];
    for (const dir of ["runbooks", "_meta", "logs", "projects/wiki", "scripts"]) {
      await mkdir(path.join(vault, dir), { recursive: true });
    }
    for (const file of custom) await write(vault, file, "local\n");
    await write(vault, "scripts/wiki.mjs", "fork");
    const preview = adoptVault(vault, { dryRun: true });
    const apply = { confirm: true, previewId: preview.previewId };
    assert.throws(() => adoptVault(vault, apply), /Acknowledge/);
    apply.acknowledgeCustomizations = true;
    await write(vault, "scripts/wiki.mjs", "changed");
    assert.throws(() => adoptVault(vault, apply), /changed after preview/);
    const adopt = (...args) => JSON.parse(run(process.execPath, [wikiCli, "adopt", "--root", vault, ...args]));
    apply.previewId = adopt("--dry-run").previewId;
    assert.equal(await read(vault, "scripts/wiki.mjs"), "changed");
    assert.equal(adopt("--confirm", "--preview-id", apply.previewId, "--acknowledge-customizations").recorded.event,
      "established");
    assert.equal(inspectVaultBaseline(vault).runtimeVerified, true);
    assert.equal(doctor(vault).checks.find((check) => check.name === "baseline").status, "ok");
    assert.throws(() => adoptVault(vault, apply), /already recorded/);
    const manifest = "scripts/runtime-manifest.json";
    const ownership = JSON.parse(await read(vault, manifest));
    const script = "scripts/wiki-contribution-intake.mjs";
    for (const file of [script, ...domainHelpers]) {
      delete ownership[file];
      await rm(path.join(vault, file));
    }
    await write(vault, "scripts/wiki.mjs", "old");
    ownership["scripts/wiki.mjs"] = digest("old");
    await write(vault, manifest, JSON.stringify(ownership));
    const ordinary = upgradeVault(vault, { dryRun: true });
    const options = { replaceRuntime: true, confirm: true, previewId: ordinary.previewId };
    assert.throws(() => upgradeVault(vault, options), /changed after preview/);
    options.previewId = upgradeVault(vault, { dryRun: true, replaceRuntime: true }).previewId;
    assert.throws(() => upgradeVault(vault, options, {
      beforeReplacement() { writeFileSync(path.join(vault, "scripts/wiki.mjs"), "concurrent"); },
    }), /source changed/);
    assert.equal(await read(vault, "scripts/wiki.mjs"), "concurrent");
    assert.equal(await exists(path.join(vault, script)), false);
    await write(vault, "scripts/wiki.mjs", "old");
    assert.equal(upgradeVault(vault, options).recorded.event, "upgrade");
    assert.ok(await exists(path.join(vault, "_meta/baseline/2.json")));
    assert.equal(await read(vault, script), starterFiles()[script].toString());
    assert.equal(inspectVaultBaseline(vault).runtimeVerified, true);
    for (const file of custom) assert.equal(await read(vault, file), "local\n");
  });
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault } = await loadWiki("scaffold");
  boot(initVault, root);
  const runtime = path.join(root, "scripts/lib.mjs");
  const manifestFile = path.join(root, "scripts/runtime-manifest.json");
  const previous = Buffer.from("// previous runtime\n");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest["scripts/lib.mjs"] = digest(previous);
  await writeFile(runtime, previous);
  await writeFile(manifestFile, JSON.stringify(manifest));
  const preview = upgradeVault(root, { dryRun: true });
  assert.ok(preview.changes.some((item) => item.path === "scripts/lib.mjs"));
  assert.throws(() => upgradeVault(root), /Confirm/);
  const approval = { confirm: true, previewId: preview.previewId };
  const privateBefore = await read(root, "_meta/local.md");
  assert.throws(() => upgradeVault(root, approval, {
    beforeLock: () => appendFileSync(manifestFile, "\n"),
  }), /Scaffold source changed after read: scripts\/runtime-manifest.json/);
  assert.throws(() => upgradeVault(root, approval), /changed after preview/);
  await writeFile(manifestFile, JSON.stringify(manifest));
  assert.throws(() => upgradeVault(root, approval, {
    beforeLock: () => appendFileSync(runtime, "// changed before locking\n"),
  }), /Scaffold source changed after read: scripts\/lib.mjs/);
  await writeFile(runtime, previous);
  assert.throws(() => upgradeVault(root, approval, {
    beforeReplacement: () => writeFileSync(runtime, "// edited at mutation boundary\n"),
  }), /Atomic conditional replacement unavailable/);
  assert.equal(await readFile(runtime, "utf8"), "// edited at mutation boundary\n");
  assert.equal(await read(root, "_meta/local.md"), privateBefore);
  await writeFile(runtime, "// user change\n");
  assert.throws(() => upgradeVault(root, { confirm: true }), /Locally modified runtime/);
});

fixtureTest("initializer rechecks collisions and uses exclusive creation", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const readme = path.join(root, "README.md");
  assert.throws(() => boot(initVault, root, {
    beforeLock: () => writeFileSync(readme, "Edited before locking\n"),
  }), /Vault changed after preview/);
  assert.equal(await readFile(readme, "utf8"), "Edited before locking\n");
  await rm(readme);
  assert.throws(() => boot(initVault, root, {
    beforeCreate: (name) => {
      if (name === "README.md") writeFileSync(readme, "Edited at creation\n");
    },
  }), /File changed at creation: README.md/);
  assert.equal(await readFile(readme, "utf8"), "Edited at creation\n");
});

fixtureTest("initializer leaves Git configuration pending and rejects drift", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const preview = initVault(root, { dryRun: true });
  assert.match(preview.gitConfig, /pending/);
  assert.throws(() => initVault(root, { confirm: true, previewId: preview.previewId }, {
    beforeLock: () => gitIn(root, "config", "--local", "core.hooksPath", "custom-hooks"),
  }), /changed after preview/);
  assert.ok(!await exists(path.join(root, "README.md")));
  assert.equal(gitIn(root, "config", "--local", "core.hooksPath"), "custom-hooks");
});

fixtureTest("scaffold lock release writes only through the original owner's descriptor", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const successor = path.join(root, ".git", "wiki-scaffold-generation-1");
  const owner = path.join(root, ".git", "original-owner-fixture");
  const { openSync } = fs;
  const open = t.mock.method(fs, "openSync", (file, ...args) => {
    if (file !== successor) return openSync(file, ...args);
    const fd = openSync(owner, ...args);
    fs.closeSync(openSync(successor, "wx"));
    return fd;
  });
  syncBuiltinESMExports();
  try {
    assert.throws(() => boot(initVault, root), /Scaffold lock ownership changed/);
  } finally {
    open.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(await readFile(owner, "utf8"), "released\n");
  assert.equal(await readFile(successor, "utf8"), "");
  assert.throws(() => boot(initVault, root), /Scaffold lock is held/);
  assert.equal(await exists(path.join(root, "README.md")), false);
});

fixtureTest("reconciliation and overlap inspect linked worktrees with an unborn primary", async (t) => {
  const { root, vault, repo } = await repoPair(t);
  const change = exampleId;
  const checkout = path.join(root, `alpha-${change}${process.platform === "win32" ? "" : " "}`);
  commitFixture(repo);
  gitIn(repo, "worktree", "add", "-qb", `change/${change}`, checkout);
  gitIn(repo, "symbolic-ref", "HEAD", "refs/heads/unborn");
  const { initVault, addProject } = await loadWiki("scaffold");
  const { overlapCheck, reconcile, gitAbsolutePath } = await loadWiki("wiki");
  boot(initVault, vault);
  await registerProject(root, vault, () => addProject(vault, { project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true }));
  const other = "other-01arz3ndektsv4rrffq69g5faw";
  const ids = [change, other];
  for (const id of ids) {
    await write(vault, `projects/alpha/briefs/now/${id}.md`, markdown({
      data: { type: "brief", project: "alpha", change_id: id, lane: "now",
        scope_paths: id, worktree_head: "a".repeat(40) }, body: "# Brief\n",
    }));
  }
  const status = reconcile(vault);
  assert.ok(status.messages.every((line) => !line.includes("stale linked worktree")));
  assert.ok(status.messages.some((line) => line.includes("checkout has no commits")));
  assert.ok(status.messages.some((line) => line.includes(change) && line.includes("worktree_head")));
  assert.ok(status.messages.some((line) => line.includes(other) && line.includes("missing_worktree")));
  gitIn(checkout, "symbolic-ref", "HEAD", `refs/heads/orphan/${change}`);
  const unborn = reconcile(vault);
  assert.ok(unborn.messages.some((line) => line.includes("unborn_head") && line.includes(change)));
  const plan = `openspec/changes/${change}`;
  await mkdir(path.join(checkout, plan), { recursive: true });
  const opts = { project: "alpha", changeIds: ids };
  const proposal = `${plan}/proposal.md`;
  assert.throws(() => overlapCheck(vault, opts), /Missing or invalid proposal file/);
  const inlineThenContract = '```inline code``` and prose\n\n```openspec-goal-contract\n' +
    JSON.stringify({ scope: [other] }) + "\n```\n";
  await write(checkout, proposal, inlineThenContract);
  assert.ok(!await exists(path.join(repo, proposal)));
  assert.ok(overlapCheck(vault, opts).conflicts.some(({ type }) => type === "path_overlap"));
  await mkdir(path.join(repo, plan), { recursive: true });
  await write(repo, proposal, "# Different proposal\n");
  assert.throws(() => overlapCheck(vault, opts), /Conflicting proposal evidence/);
  await write(repo, proposal, inlineThenContract);
  assert.ok(overlapCheck(vault, opts).conflicts.some(({ type }) => type === "path_overlap"));
  for (const directory of [repo, checkout]) await write(directory, proposal, "# Linked proposal\n");
  assert.deepEqual(overlapCheck(vault, opts).conflicts, []);
  for (const directory of [repo, checkout]) {
    const delta = `${plan}/specs/billing/invoices`;
    await mkdir(path.join(directory, delta), { recursive: true });
    await write(directory, `${delta}/spec.md`, "# Invoice delta\n");
  }
  const refund = `openspec/changes/${other}`;
  await mkdir(path.join(repo, refund, "specs/billing/refunds"), { recursive: true });
  await write(repo, `${refund}/proposal.md`, "# Refund proposal\n");
  await write(repo, `${refund}/specs/billing/refunds/spec.md`, "# Refund delta\n");
  const distinct = overlapCheck(vault, opts);
  assert.deepEqual(distinct.conflicts, []);
  assert.deepEqual(distinct.briefs.map((item) => item.specs), [["billing/invoices"], ["billing/refunds"]]);

  const { spawnSync } = childProcess;
  const inventory = (args, cwd) => cwd === repo && args[0] === "worktree" && args[1] === "list";
  const checkGitObservation = (transform, verify) => {
    const mock = t.mock.method(childProcess, "spawnSync", (program, args, settings) => {
      const observed = spawnSync(program, args, settings);
      return program === "git" ? transform(observed, args, settings.cwd) : observed;
    });
    syncBuiltinESMExports();
    try { verify(); } finally { mock.mock.restore(); syncBuiltinESMExports(); }
  };
  checkGitObservation((result, args, cwd) => inventory(args, cwd) ? { ...result, status: 1, stdout: "" } : result, () => {
    assert.throws(() => overlapCheck(vault, opts), /Worktree inventory unavailable/);
    const unavailable = reconcile(vault);
    assert.equal(unavailable.drift, true);
    assert.equal(unavailable.pending, true);
    assert.ok(unavailable.messages.includes("alpha worktree inventory unavailable"));
    assert.ok(unavailable.messages.every((message) => !message.startsWith("reconcile ok")));
  });
  checkGitObservation((result, args, cwd) => cwd === repo && args[0] === "ls-files"
    ? { ...result, status: 1, stdout: "" } : result,
  () => assert.throws(() => overlapCheck(vault, opts), /Repository file inventory unavailable/));
  const verifyStale = () => {
    assert.throws(() => overlapCheck(vault, opts), /Stale worktree identity/);
    assert.ok(reconcile(vault).messages.includes("alpha worktree unavailable (stale linked worktree registration)"));
  };
  for (const [command, replacement] of [["symbolic-ref", "refs/heads/another\n"], ["rev-parse --verify", "b".repeat(40) + "\n"]]) {
    checkGitObservation((result, args, cwd) => cwd === checkout && args.join(" ").startsWith(command + " ")
      ? { ...result, status: 0, stdout: replacement } : result, verifyStale);
  }
  const { readFileSync } = fs;
  const admin = gitAbsolutePath(checkout, "--absolute-git-dir");
  const backpointer = t.mock.method(fs, "readFileSync", (file, ...args) =>
    file === path.resolve(admin, "gitdir") ? path.join(root, "different", ".git") : readFileSync(file, ...args));
  syncBuiltinESMExports();
  try { verifyStale(); } finally { backpointer.mock.restore(); syncBuiltinESMExports(); }
});

fixtureTest("vault checker reports indexed symlinks and invalid project keys alongside valid siblings", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  gitIn(root, "config", "core.symlinks", "false");
  await write(root, "indexed.md", "README.md");
  const blob = gitIn(root, "hash-object", "-w", "indexed.md");
  gitIn(root, "update-index", "--add", "--cacheinfo", `120000,${blob},indexed.md`);
  assert.ok((await lstat(path.join(root, "indexed.md"))).isFile());
  for (const project of ["Invalid_key", "valid"]) await mkdir(path.join(root, "projects", project), { recursive: true });
  const { checkVault } = await loadWiki("wiki-check");
  const { projectNames, scannedFiles } = await loadWiki("lib");
  const rulesForVault = () => checkVault(root).map(({ file, rule }) => `${file}:${rule}`);
  const rules = rulesForVault();
  assert.ok(rules.includes("indexed.md:unsafe-path"));
  assert.ok(rules.includes("projects/Invalid_key:invalid-project-key"));
  assert.ok(rules.includes("projects/valid/PROJECT.md:missing-project-file"));
  assert.ok(rules.includes("hot.md:missing-hot"));
  assert.throws(() => projectNames(root), /Invalid project directory name/);
  await rename(path.join(root, "projects"), path.join(root, "project-dirs"));
  await write(root, "projects", "README.md");
  for (const mode of ["100644", "120000"]) {
    gitIn(root, "update-index", "--add", "--cacheinfo", `${mode},${blob},projects`);
    const findings = rulesForVault();
    assert.equal(findings.filter((rule) => rule === "projects:unsafe-path").length, 1);
    assert.ok(findings.includes("hot.md:missing-hot"));
  }
  const files = Array.from({ length: 16_000 }, (_, i) => `synthetic/index-entry-${i}.md`);
  const input = files.map((name) => `100644 ${blob}\t${name}\0`).join("");
  run("git", ["-C", root, "update-index", "-z", "--index-info"], { input });
  assert.ok(gitIn(root, "ls-files", "-z").length < 1024 ** 2);
  assert.ok(gitIn(root, "ls-files", "-z", "--stage").length > 1024 ** 2);
  assert.deepEqual(scannedFiles(root), {
    files: ["indexed.md", "projects", ...files.sort()], indexedSymlinks: new Set(["indexed.md", "projects"]),
  });
});

fixtureTest("vault checker reports unsafe entries and continues independent findings", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { checkVault } = await loadWiki("wiki-check");
  const { projectNames } = await loadWiki("lib");
  await write(root, "README.md", "# Vault\n\n[Broken](missing.md)\n");
  try {
    await symlink("README.md", path.join(root, "linked.md"));
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    t.skip("Symbolic link creation is unavailable");
    return;
  }
  gitIn(root, "add", "--", "linked.md");
  const findings = checkVault(root);
  assert.ok(findings.some((finding) => finding.file === "linked.md" && finding.rule === "unsafe-path"));
  assert.ok(findings.some((finding) => finding.file === "README.md" && finding.rule === "markdown-link"));
  await symlink("README.md", path.join(root, "projects"));
  gitIn(root, "add", "--", "projects");
  const rules = checkVault(root).map(({ file, rule }) => `${file}:${rule}`);
  assert.equal(rules.filter((rule) => rule === "projects:unsafe-path").length, 1);
  assert.ok(rules.includes("README.md:markdown-link"));
  await rm(path.join(root, "projects"));
  if (process.platform !== "win32") {
    await mkdir(path.join(root, "projects", "invalid\\key"), { recursive: true });
    assert.throws(() => projectNames(root), /Invalid project directory name/);
  }
});
