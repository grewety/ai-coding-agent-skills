import { testFleet } from "./wiki-fleet-status.mjs";
import { fixtureTest } from "./test-shards.mjs";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { mkdir, readdir, rm, symlink } from "node:fs/promises";
import path from "node:path";
import {
  commitFixture, exampleId, exists, gitIn, loadWiki, markdown, privateNote, read, wiki, write,
} from "./delivery-operations-fixture.mjs";
import { portfolioFixture } from "./delivery-operations-wave-train.mjs";
import candidateLimits from "../scripts/limits.json" with { type: "json" };

const scheduled = (plan) => plan.recommendation.briefs.map(({ changeId }) => changeId);

const excludedBy = (plan, project, type) => plan.excluded.some(({ brief, blockers }) =>
  brief.project === project && blockers.some((blocker) => blocker.type === type));

async function testGitHubPages(t) {
  const { requestGitHub, verifyRemoteClaims } = await loadWiki("wiki-overlap");
  const endpoint = "repos/team/alpha/pulls?state=open&per_page=100";
  const query = (paginate = true) => requestGitHub("github.com", endpoint, paginate);
  const verify = () => verifyRemoteClaims("github.com", "team/alpha", []);
  let response = { status: 0, stdout: "[]" };
  const gh = t.mock.method(childProcess, "spawnSync", () => response);
  syncBuiltinESMExports();
  t.after(() => {
    gh.mock.restore();
    syncBuiltinESMExports();
  });

  await t.test("claim evidence flattens complete pages and rejects unavailable output", async () => {
    const { apiResponse } = await loadWiki("lib");
    const read = () => apiResponse("github.com", endpoint, { pages: true });
    assert.deepEqual(read(), { data: [], time: null });
    assert.deepEqual(gh.mock.calls.at(-1).arguments.slice(0, 2),
      ["gh", ["api", "--hostname", "github.com", "--method", "GET", "--paginate", endpoint]]);
    response.stdout = '[{"id":2}][{"id":1}]';
    assert.deepEqual(read(), { data: [{ id: 2 }, { id: 1 }], time: null });
    const merged = Array.from({ length: 105 }, (_, index) => ({ id: index + 1 }));
    response.stdout = JSON.stringify(merged);
    assert.deepEqual(read(), { data: merged, time: null });
    for (const stdout of ["", "  ", "{}", "[,]", "[] [", "[]{}", "[] trailing"]) {
      response.stdout = stdout;
      assert.throws(read, { result: "pending-unverifiable" });
    }
    for (const failure of [{ status: 1 }, { status: 0, error: new Error("spawn failed") }]) {
      response = { ...failure, stdout: "[]" };
      assert.throws(read, { result: "pending-unverifiable" });
    }
    response = { status: 0, stdout: "[]" };
  });
  await t.test("only paginated requests collect pages", () => {
    const args = ["api", "--hostname", "github.com", "--method", "GET"];
    assert.deepEqual(verify().pulls, []);
    assert.deepEqual(gh.mock.calls.at(-1).arguments.slice(0, 2), ["gh", [...args, "--paginate", endpoint]]);
    response.stdout = '{"number":1}';
    assert.deepEqual(query(false), { number: 1 });
    assert.deepEqual(gh.mock.calls.at(-1).arguments.slice(0, 2), ["gh", [...args, endpoint]]);
  });
  await t.test("single, concatenated and wrapped pages preserve nested data and order", () => {
    const first = [{ title: '][ \\" ] [', labels: [{ name: "end\\" }] }];
    const second = [{ number: 2 }];
    response.stdout = JSON.stringify(first);
    assert.deepEqual(query(), [first]);
    for (const gap of ["", " \r\n\t"]) {
      response.stdout = JSON.stringify(first) + gap + JSON.stringify(second);
      assert.deepEqual(query(), [first, second]);
    }
    response.stdout = JSON.stringify([first, second]);
    assert.deepEqual(query(), [first, second]);
    response.stdout = "[ ]";
    assert.deepEqual(query(), [[]]);
  });
  await t.test("remote inventory sorts pulls and rejects duplicate numbers across pages", () => {
    const repo = { full_name: "team/alpha", html_url: "https://github.com/team/alpha" };
    const page = (number) => JSON.stringify([{
      number,
      state: "open",
      html_url: `${repo.html_url}/pull/${number}`,
      base: { repo, ref: "main", sha: "a".repeat(40) },
      head: { repo, ref: `topic-${number}`, sha: "b".repeat(40) },
    }]);
    response.stdout = page(10) + page(2);
    assert.deepEqual(verify().pulls.map((pull) => pull.number), [2, 10]);
    response.stdout = page(10) + page(10);
    assert.throws(verify, /Open pull request inventory changed/);
  });
  await t.test("missing or invalid pages cannot verify an inventory", () => {
    for (const output of ["", " \n"]) {
      response.stdout = output;
      assert.deepEqual(query(), []);
      assert.throws(verify, /Open pull request pagination incomplete/);
    }
    for (const output of ["{}", "[]{}", "[[],{}]", "[,]", "[] [", '[]["unterminated]', "[] trailing"]) {
      response.stdout = output;
      assert.throws(query, SyntaxError, output);
      assert.throws(verify, SyntaxError, output);
    }
    for (const failure of [{ status: 1 }, { status: 0, error: new Error("spawn failed") }]) {
      response = { ...failure, stdout: "[]" };
      assert.throws(verify, /GitHub query unavailable/);
    }
  });
}

fixtureTest("heartbeat is fast, offline, pause-first and dispatches only eligible work", async (t) => {
  await t.test("GitHub pull inventory pagination", testGitHubPages);
  await t.test("read-only fleet and grant-aligned rotation", testFleet);
  const { put, records, vault, primary, repositories, portfolio, budget, outcome } = await portfolioFixture(t);
  const local = (await read(primary, privateNote)).replace("projects: ", "roles:\n  mechanical:\n    effort: low\nprojects: ");
  const foreign = process.platform === "win32" ? "/foreign" : path.win32.join("C:", "\\", "fixture");
  await write(primary, privateNote, local.replace('{"repository":"team/alpha"', () =>
    '{"records_root":' + JSON.stringify(foreign) + ',"repository":"team/alpha"'));
  const { reconcile, wavePlan } = await loadWiki("wiki");
  assert.doesNotThrow(() => reconcile(vault));
  assert.doesNotThrow(() => wavePlan(vault, { project: "alpha" }));
  const { inspectVaultBaseline } = await loadWiki("scaffold");
  assert.equal(inspectVaultBaseline(vault).recorded?.skill_version, "1.52.0");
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
    signals: [], proposed: [], halts: [], selected: [], projects: ["alpha", "beta"],
    headroom: ["alpha", "beta"].map(project => ({ project, source: "defaults",
      defaults: { "skill-files": 46, "script-bytes": 50000, "spec-bytes": 45000,
        "skill-md-bytes": 20400, "skill-md-lines": 500, "pitfalls-count": 13 },
      defaultMaxima: { "skill-files": 150, "script-bytes": 120000, "spec-bytes": 100000,
        "skill-md-bytes": 24000, "skill-md-lines": 500 } })) });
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

async function absentPolicyBoundaryCase(t) {
  const { repositories, portfolio } = await portfolioFixture(t);
  const root = repositories.alpha;
  const skill = "skills/sample/fixture";
  await mkdir(path.join(root, "scripts"));
  await write(root, "scripts/long.mjs", "// short\n".repeat(901));
  gitIn(root, "add", "scripts/long.mjs");
  const lines = (count, bytes) => "x".repeat(bytes - count) + "\n".repeat(count - 1) + "x";
  await mkdir(path.join(root, skill, "scripts"), { recursive: true });
  await mkdir(path.join(root, skill, "assets"), { recursive: true });
  await mkdir(path.join(root, "openspec/specs/fixture"), { recursive: true });
  await mkdir(path.join(root, "openspec/specs/fixture/below"), { recursive: true });
  await write(root, `${skill}/SKILL.md`, lines(500, 24_000));
  await write(root, `${skill}/scripts/tool.mjs`, " ".repeat(120_000));
  for (let index = 0; index < 148; index++) await write(root, `${skill}/assets/${index}.txt`, "x");
  await write(root, "openspec/specs/fixture/spec.md", " ".repeat(100_000));
  await write(root, "openspec/specs/fixture/below/spec.md", " ".repeat(44_999));
  gitIn(root, "add", "skills", "openspec/specs");
  commitFixture(root);
  const run = () => portfolio("heartbeat", ["--project", "alpha"]);
  const checkLines = source => {
    const observation = run();
    assert.equal(observation.headroom[0].source, source);
    const scripts = observation.signals.filter(row => ["script-lines", "script-bytes"].includes(row.kind));
    assert.deepEqual(scripts.map(row => [row.kind, row.roi_metric.baseline]), [["script-bytes", 120_000]]);
  };
  checkLines("defaults");
  const severity = (kind, value) => run().signals.find(row => row.kind === kind && row.roi_metric.baseline === value)?.headroom.severity;
  assert.equal(severity("skill-files", 150), "warning");
  assert.equal(severity("script-bytes", 120_000), "warning");
  assert.equal(severity("spec-bytes", 100_000), "warning");
  assert.equal(severity("skill-md-bytes", 24_000), "warning");
  assert.equal(severity("skill-md-lines", 500), "warning");
  assert.equal(severity("spec-bytes", 44_999), undefined);
  const maximum = run().signals.find(row => row.kind === "spec-bytes" && row.roi_metric.baseline === 100_000);
  assert.equal(maximum.headroom.maximum, 100_000);

  await write(root, `${skill}/SKILL.md`, lines(500, 24_001));
  await write(root, `${skill}/scripts/tool.mjs`, " ".repeat(120_001));
  await write(root, "openspec/specs/fixture/spec.md", " ".repeat(100_001));
  await write(root, "openspec/specs/fixture/new.txt", "x");
  await write(root, `${skill}/assets/148.txt`, "x");
  gitIn(root, "add", "skills", "openspec/specs");
  commitFixture(root);
  assert.equal(severity("skill-files", 151), "over-limit");
  assert.equal(severity("script-bytes", 120_001), "over-limit");
  assert.equal(severity("spec-bytes", 100_001), "over-limit");
  assert.equal(severity("skill-md-bytes", 24_001), "over-limit");
  await write(root, `${skill}/SKILL.md`, lines(501, 24_000));
  gitIn(root, "add", "skills");
  commitFixture(root);
  assert.equal(severity("skill-md-lines", 501), "over-limit");

  await write(root, "scripts/limits.json", JSON.stringify(candidateLimits));
  await write(root, skill + "/scripts/tool.mjs", " ".repeat(120_000));
  gitIn(root, "add", "scripts", "skills");
  commitFixture(root);
  checkLines("repository");
  for (const [count, expected] of [[500, "warning"], [501, "over-limit"]]) {
    await write(root, skill + "/SKILL.md", "x\r\n".repeat(count));
    gitIn(root, "add", "skills");
    commitFixture(root);
    assert.equal(severity("skill-md-lines", count), expected);
  }
}

fixtureTest("heartbeat harvests all evidence classes, measures ROI and bounds Later writes", async (t) => {
  await t.test("absent policy classifies every default headroom boundary", absentPolicyBoundaryCase);
  await t.test("tracked candidate limits and unsafe untracked policy classify independently", async t => {
    const { repositories, records, portfolio } = await portfolioFixture(t);
    const root = repositories.alpha;
    const run = () => portfolio("heartbeat", ["--project", "alpha"]);
    assert.deepEqual(run().headroom[0], { project: "alpha", source: "defaults",
      defaults: { "skill-files": 46, "script-bytes": 50000, "spec-bytes": 45000,
        "skill-md-bytes": 20400, "skill-md-lines": 500, "pitfalls-count": 13 },
      defaultMaxima: { "skill-files": 150, "script-bytes": 120000, "spec-bytes": 100000,
        "skill-md-bytes": 24000, "skill-md-lines": 500 } });
    const policy = { ...candidateLimits, scriptWarnBytes: 100, packageFileWarn: 5,
      skillMdWarnBytes: 20400, specWarnBytes: 40 };
    await mkdir(path.join(root, "scripts"));
    const exclude = await read(root, ".git/info/exclude");
    await write(root, ".git/info/exclude", exclude + "\n/scripts/limits.json\n");
    await write(root, "scripts/limits.json", JSON.stringify(policy));
    assert.equal(run().headroom[0].source, "unavailable");
    await write(root, ".git/info/exclude", exclude);
    gitIn(root, "add", "scripts/limits.json");
    const packages = path.join(root, "skills/category");
    for (const [name, sizes] of [["fixture", [99, 100, 110, 111]], ["other", [124, 125, 130, 131]]]) {
      await mkdir(path.join(packages, name, "scripts"), { recursive: true });
      await write(packages, name + "/SKILL.md", "# Fixture");
      for (const size of sizes) await write(packages, name + "/scripts/" + size + ".mjs", " ".repeat(size));
    }
    await write(packages, "fixture/scripts/expanded.txt", " ".repeat(110));
    await write(packages, "other/scripts/default.txt", " ".repeat(131));
    for (const [name, files, bytes, lines] of [
      ["below", 4, 20399, 499], ["at-warning", 5, 20400, 500], ["at-limit", 7, 24000, 500], ["over-limit", 8, 24001, 501],
      ["wide", 8, 20399, 3],
    ]) {
      await mkdir(path.join(packages, name, "references"), { recursive: true });
      const ending = "\n".repeat(lines - 1);
      await write(packages, name + "/SKILL.md", ending + "é" + " ".repeat(bytes - ending.length - 2));
      for (let index = 1; index < files; index++) await write(packages, `${name}/references/${index}.md`, "Fixture");
    }
    const reviewer = "autonomous-implementation-review";
    await mkdir(path.join(packages, reviewer, "references"), { recursive: true });
    const writeReviewer = async (doc, section) => {
      await write(packages, reviewer + "/SKILL.md", "é".repeat(doc));
      await write(packages, reviewer + "/references/terminal-adapters.md",
        '<a id="herdr"></a>' + "é".repeat(section) + '<a id="openspec"></a>');
    };
    await writeReviewer(9, 10);
    for (const size of [39999, 40000, 44000, 45000]) {
      const dir = `openspec/specs/fixture-${size}`;
      await mkdir(path.join(root, dir), { recursive: true });
      await write(root, dir + "/spec.md", " ".repeat(size));
    }
    gitIn(root, "add", "skills", "openspec/specs");
    commitFixture(root);
    const result = run();
    assert.equal(result.headroom[0].source, "repository");
    const extendedPolicy = { ...policy, unrelatedBuildBudgetMs: 3000 };
    await write(root, "scripts/limits.json", JSON.stringify(extendedPolicy));
    gitIn(root, "add", "scripts/limits.json");
    commitFixture(root);
    const extended = run();
    assert.equal(extended.headroom[0].source, "repository");
    assert.deepEqual(extended.signals.map(row => [row.signal_key, row.headroom]),
      result.signals.map(row => [row.signal_key, row.headroom]));
    const liveLegacy = { ...policy, expandedPackages: ["fixture"], defaultPackageFileMax: 150,
      defaultScriptWarnBytes: 50000, defaultScriptMaxBytes: 120000 };
    await write(root, "scripts/limits.json", JSON.stringify(liveLegacy));
    gitIn(root, "add", "scripts/limits.json");
    commitFixture(root);
    assert.equal(run().headroom[0].source, "unavailable");
    await write(root, "scripts/limits.json", JSON.stringify(policy));
    gitIn(root, "add", "scripts/limits.json");
    commitFixture(root);
    const crossings = (kind, observation = result) => observation.signals.filter(row => row.kind === kind)
      .map(row => [row.roi_metric.baseline, row.headroom.severity])
      .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    assert.deepEqual(crossings("script-bytes"), [[100, "warning"], [110, "warning"], [110, "warning"],
      [111, "warning"], [124, "warning"], [125, "warning"], [130, "warning"], [131, "warning"], [131, "warning"]]);
    assert.deepEqual(crossings("skill-files"), [[5, "warning"], [6, "warning"], [6, "warning"], [7, "warning"],
      [8, "warning"], [8, "warning"]]);
    assert.deepEqual(crossings("skill-md-bytes"), [[20400, "warning"], [24000, "warning"], [24001, "over-limit"]]);
    assert.deepEqual(crossings("skill-md-lines"), [[500, "warning"], [500, "warning"], [501, "over-limit"]]);
    assert.deepEqual(crossings("reviewer-chars"), []);
    assert.deepEqual(crossings("spec-bytes"), [[39999, "warning"], [40000, "warning"], [44000, "warning"], [45000, "warning"]]);
    await writeReviewer(6500, 6501);
    await mkdir(path.join(packages, "fixture/assets/starter/scripts"), { recursive: true });
    await write(packages, "fixture/assets/starter/scripts/tool.mjs", " ".repeat(136));
    await mkdir(path.join(root, "scripts/nested"));
    await write(root, "scripts/nested/example.mjs", " ".repeat(137));
    gitIn(root, "add", "scripts/nested/example.mjs");
    gitIn(root, "add", "skills");
    commitFixture(root);
    const largeReviewer = run();
    assert.equal(largeReviewer.headroom[0].source, "repository");
    assert.deepEqual(crossings("reviewer-chars", largeReviewer), []);
    assert.deepEqual(crossings("script-bytes", largeReviewer), [...crossings("script-bytes"), [136, "warning"], [137, "warning"]]);
    await write(packages, reviewer + "/references/terminal-adapters.md", '<a id="herdr"></a>');
    gitIn(root, "add", "skills");
    commitFixture(root);
    assert.equal(run().reason, "signal-evidence-unavailable");
    await writeReviewer(6500, 6501);
    gitIn(root, "add", "skills");
    commitFixture(root);

    await mkdir(path.join(root, "scripts"), { recursive: true });
    await write(root, "scripts/over-limit.mjs", " ".repeat(120_001));
    gitIn(root, "add", "scripts/over-limit.mjs");
    commitFixture(root);
    await write(records, "portfolio-alpha-signals.json", JSON.stringify({
      schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:00:00Z", signals: [], pending: [],
      headroom_thresholds: { "script-bytes": 200_000, "spec-bytes": 45 },
    }));
    const authoritative = run().signals.find(row => row.kind === "script-bytes" && row.roi_metric.baseline === 120_001);
    assert.equal(authoritative.headroom.severity, "over-limit");
    assert.equal(authoritative.headroom.warning, 200_000);
    assert.equal(authoritative.headroom.maximum, 120_000);

    await write(records, "portfolio-alpha-signals.json", JSON.stringify({
      schema_version: 1, project: "alpha", updated_at: "2026-01-12T12:00:00Z", signals: [], pending: [],
      headroom_thresholds: { "spec-bytes": 45 },
    }));
    await write(packages, reviewer + "/references/terminal-adapters.md", "Missing anchors");
    await mkdir(path.join(root, "runbooks"), { recursive: true });
    await write(root, "runbooks/pitfalls.md", "1. Rule\n".repeat(14));
    gitIn(root, "add", "skills", "runbooks");
    const assertUnavailable = () => {
      const observation = run();
      assert.deepEqual(observation.headroom[0],
        { project: "alpha", source: "unavailable", overrides: { "spec-bytes": 45 } });
      assert.ok(!observation.signals.some(row => row.kind === "script-bytes"));
      assert.deepEqual(crossings("pitfalls-count", observation), [[14, "warning"]]);
      assert.deepEqual(crossings("spec-bytes", observation), [[39999, "warning"], [40000, "warning"], [44000, "warning"], [45000, "warning"]]);
      assert.deepEqual(observation.signals.find(row => row.kind === "spec-bytes").headroom,
        { source: "override", warning: 45, maximum: null, severity: "warning" });
    };
    const limitPath = "scripts/limits.json";
    await write(root, "scripts/limits-copy.json", JSON.stringify(policy));
    await rm(path.join(root, limitPath));
    await symlink(path.join(root, "scripts/limits-copy.json"), path.join(root, limitPath), "file");
    gitIn(root, "add", limitPath, "scripts/limits-copy.json");
    commitFixture(root);
    assertUnavailable();
    await rm(path.join(root, limitPath));
    for (const invalid of ["{", JSON.stringify({ ...policy, expandedPackages: ["fixture"] }),
      JSON.stringify(policy) + " ".repeat(65_536)]) {
      await write(root, limitPath, invalid);
      gitIn(root, "add", limitPath);
      commitFixture(root);
      assertUnavailable();
    }
  });
  await t.test("candidate headroom replay uses a pinned capture, excludes legacy recurrence and preserves audit counts", async t => {
    const { records, vault, portfolio } = await portfolioFixture(t);
    const { sha256Hex } = await loadWiki("lib");
    const { auditWave } = await loadWiki("wiki-wave-recap");
    const args = ["--project", "alpha"];
    await mkdir(path.join(vault, "logs/wave-recaps/alpha"), { recursive: true });
    const candidate = "a".repeat(40);
    const change_id = exampleId;
    const pin = async (source, value) => {
      const text = JSON.stringify(value);
      await write(records, source, text);
      return { source, sha256: sha256Hex(text) };
    };
    for (const [wave_id, date] of [["legacy-first", "2026-01-10"], ["legacy-second", "2026-01-11"]]) {
      const identity = { schema_version: 1, project: "alpha", wave_id };
      const friction_log = await pin(wave_id + "-friction.json", {
        ...identity, complete: true, events: ["headroom_near_miss", "headroom_near_miss"],
      });
      const waveRecord = wave_id + ".json";
      const record = { ...identity, date, state: "completed", friction_log };
      await pin(waveRecord, record);
      const run = () => auditWave(vault, { project: "alpha", evidenceRoot: records, waveRecord });
      const legacy = run();
      assert.equal(legacy.headroom.status, "unavailable");
      assert.equal(legacy.headroom.legacy_reported, 2);
      assert.deepEqual(legacy.candidates, []);
      await write(vault, "logs/wave-recaps/alpha/" + waveRecord, JSON.stringify(legacy));
    }
    assert.ok(!portfolio("heartbeat", args).signals.some(row => row.kind === "friction"));
    const waveRecord = "legacy-second.json";
    const record = JSON.parse(await read(records, waveRecord));
    const identity = { schema_version: 1, project: "alpha", wave_id: record.wave_id, change_id, candidate };
    const policy = await pin("policy.json", { ...candidateLimits });
    const spec = "openspec/specs/fixture/spec.md";
    const report = await pin("candidate-report.json", { ok: true, warnings: [
      { check: "byte_caps", message: "scripts/example.mjs: 50000 bytes (headroom warning at 50000)" },
    ], failures: [], checks: [
      { name: "byte_caps", status: "passed", details: [] },
      { name: "packages", status: "passed", details: [{ skill: "fixture", files: 1, skillBytes: 10, skillMdLines: 1 }] },
      { name: "archive_projection", status: "passed", details: [{ change: change_id, spec, projectedBytes: 45000 }] },
    ] });
    const measurements = [
      { kind: "script-bytes", key: "scripts/example.mjs", value: 50000, unit: "bytes" },
      { kind: "spec-bytes", key: spec, value: 45000, unit: "bytes", projected: true },
      { kind: "skill-files", key: "skills/category/fixture", value: 1, unit: "files" },
      { kind: "skill-md-bytes", key: "skills/category/fixture/SKILL.md", value: 10, unit: "bytes" },
      { kind: "skill-md-lines", key: "skills/category/fixture/SKILL.md", value: 1, unit: "lines" },
    ];
    const capture = { ...identity, policy_sha256: policy.sha256, report, measurements };
    const candidate_check = await pin("capture.json", capture);
    const observation = await pin("headroom.json", { ...identity, policy, candidate_check });
    await pin(waveRecord, { ...record, candidate_headroom: { ...observation, change_id, candidate } });
    const run = () => auditWave(vault, { project: "alpha", evidenceRoot: records, waveRecord });
    const verified = run();
    assert.equal(verified.headroom.status, "measured", JSON.stringify(verified.headroom));
    assert.deepEqual(verified.headroom.measurements.filter(row => row.kind === "script-bytes" || row.projected)
      .map(row => row.severity), ["warning", "warning"]);
    assert.equal(verified.candidates[0].count, 2);
    assert.equal(verified.headroom.legacy_reported, 2);
    const clearMeasurements = measurements.map(row => ({ ...row, value: 1 }));
    const clearReport = await pin("candidate-report.json", { ok: true, warnings: [], failures: [], checks: [
      { name: "byte_caps", status: "passed", details: [] },
      { name: "packages", status: "passed", details: [{ skill: "fixture", files: 1, skillBytes: 1, skillMdLines: 1 }] },
      { name: "archive_projection", status: "passed", details: [{ change: change_id, spec, projectedBytes: 1 }] },
    ] });
    const clearCapture = await pin("capture.json", { ...capture, report: clearReport, measurements: clearMeasurements });
    const clearObservation = await pin("headroom.json", { ...identity, policy, candidate_check: clearCapture });
    await pin(waveRecord, { ...record, candidate_headroom: { ...clearObservation, change_id, candidate } });
    const allClear = run();
    assert.equal(allClear.headroom.status, "measured");
    assert.equal(allClear.headroom.coverage.complete, true);
    assert.deepEqual(allClear.headroom.measurements.map(row => row.severity), ["clear", "clear", "clear", "clear", "clear"]);
    for (const selected of [[], [measurements.find(row => row.kind === "skill-files")]]) {
      const partialReport = await pin("partial-candidate-report.json", { ok: true, warnings: [
        { check: "byte_caps", message: "scripts/example.mjs: 50000 bytes (headroom warning at 50000)" },
      ], failures: [], checks: [
        { name: "byte_caps", status: "passed", details: [] },
        { name: "packages", status: "passed", details: [{ skill: "fixture", files: 1, skillBytes: 10, skillMdLines: 1 }] },
        { name: "archive_projection", status: "passed", details: [{ change: change_id, spec, projectedBytes: 45000 }] },
      ] });
      const selectedCapture = await pin("capture.json", { ...capture, report: partialReport, measurements: selected });
      const selectedObservation = await pin("headroom.json", { ...identity, policy, candidate_check: selectedCapture });
      await pin(waveRecord, { ...record, candidate_headroom: { ...selectedObservation, change_id, candidate } });
      const partial = run();
      assert.equal(partial.headroom.status, "measured");
      assert.equal(partial.headroom.coverage.complete, false);
      assert.equal(partial.headroom.measurements.length, selected.length);
      assert.equal(partial.candidates.length, 0);
      assert.deepEqual(partial.headroom.coverage.observed, selected.length ? ["skill-files"] : []);
    }
    await pin("capture.json", { ...capture, candidate: "b".repeat(40) });
    assert.equal(run().headroom.status, "unavailable");
    assert.deepEqual(run().candidates, []);
    const replayIdentity = async captureCandidate => {
      const candidate_check = await pin("capture.json", { ...capture, report: clearReport,
        measurements: clearMeasurements, candidate: captureCandidate });
      const repinned = await pin("headroom.json", { ...identity, policy, candidate_check });
      await pin(waveRecord, { ...record, candidate_headroom: { ...repinned, change_id, candidate } });
      return run();
    };
    assert.equal((await replayIdentity(candidate)).headroom.status, "measured");
    const wrongIdentity = await replayIdentity("b".repeat(40));
    assert.equal(wrongIdentity.headroom.status, "unavailable");
    assert.deepEqual(wrongIdentity.candidates, []);
  });
  await t.test("candidate headroom rejects contradicted cap warnings and failures", async () => {
    const { auditCandidateHeadroom } = await loadWiki("wiki-heartbeat");
    const { sha256Hex } = await loadWiki("lib");
    const identity = { schema_version: 1, project: "alpha", wave_id: "wave-cap", change_id: exampleId, candidate: "a".repeat(40) };
    const files = new Map();
    const pin = (source, value) => {
      const bytes = Buffer.from(JSON.stringify(value));
      files.set(source, bytes);
      return { source, sha256: sha256Hex(bytes) };
    };
    const legacy = { ...candidateLimits, expandedPackages: ["fixture"],
      defaultPackageFileMax: 150, scriptWarnBytes: 100, scriptMaxBytes: 110,
      defaultScriptWarnBytes: 125, defaultScriptMaxBytes: 130,
      reviewerSkillWarnChars: 5000, reviewerSkillMaxChars: 6499 };
    const replay = (check, row, warnings, failures, limits = legacy, twoKinds = false) => {
      const policy = pin("policy.json", limits);
      const companions = [
        { kind: "skill-files", key: "skills/category/fixture", value: 1, unit: "files" },
        { kind: "script-bytes", key: "scripts/clear.mjs", value: 1, unit: "bytes" },
        { kind: "spec-bytes", key: "openspec/specs/clear/spec.md", value: 1, unit: "bytes" },
        { kind: "skill-md-bytes", key: "skills/category/fixture/SKILL.md", value: 1, unit: "bytes" },
        { kind: "skill-md-lines", key: "skills/category/fixture/SKILL.md", value: 1, unit: "lines" },
      ];
      const measurements = [row, ...companions.filter(item => item.kind !== row.kind &&
        (!twoKinds || ["script-bytes", "spec-bytes"].includes(item.kind)))];
      const packageDetails = measurements.filter(item => ["skill-files", "skill-md-bytes", "skill-md-lines", "reviewer-chars"].includes(item.kind))
        .map(item => item.kind === "skill-files" ? { skill: path.posix.basename(item.key), files: item.value } :
          item.kind === "skill-md-bytes" ? { skill: path.posix.basename(path.posix.dirname(item.key)), skillBytes: item.value } :
            item.kind === "skill-md-lines" ? { skill: path.posix.basename(path.posix.dirname(item.key)), skillMdLines: item.value } :
              { skill: path.posix.basename(path.posix.dirname(item.key)), skillChars: item.value });
      const report = pin("report.json", { ok: !failures.length, warnings, failures, checks: [
        { name: "byte_caps", status: check === "byte_caps" && failures.length ? "failed" : "passed" },
        { name: "packages", status: check === "packages" && failures.length ? "failed" : "passed", details: packageDetails },
      ] });
      const candidate_check = pin("capture.json", { ...identity, policy_sha256: policy.sha256,
        report, measurements });
      const { change_id, candidate } = identity;
      const candidate_headroom = { ...pin("headroom.json", { ...identity, policy, candidate_check }), change_id, candidate };
      return auditCandidateHeadroom({ ...identity, candidate_headroom }, source => files.get(source));
    };
    const ordinary = { kind: "script-bytes", key: "skills/category/other/scripts/run.mjs", value: 115, unit: "bytes" };
    const historical = replay("packages", ordinary, [], [], legacy, true);
    assert.equal(historical.coverage.complete, true);
    assert.deepEqual(historical.coverage.observed, ["script-bytes", "spec-bytes"]);
    assert.equal(historical.measurements[0].severity, "clear");
    assert.equal(historical.measurements[0].maximum, 130);
    const partialCurrent = replay("packages", ordinary, [], [], candidateLimits, true);
    assert.equal(partialCurrent.status, "measured");
    assert.equal(partialCurrent.coverage.complete, false);
    assert.deepEqual(partialCurrent.coverage.observed, historical.coverage.observed);
    const extended = replay("packages", ordinary, [], [], { ...candidateLimits, unrelatedBuildBudgetMs: 3000 }, true);
    assert.equal(extended.status, "measured");
    assert.deepEqual(extended.measurements, partialCurrent.measurements);
    for (const expandedPackages of [["fixture", "fixture"], [""], ["invalid/slug"], [42]]) {
      const invalid = replay("packages", ordinary, [], [], { ...legacy, expandedPackages }, true);
      assert.deepEqual(invalid, { status: "unavailable", reason: "unverified" }, JSON.stringify(expandedPackages));
    }
    const root = { ...ordinary, key: "scripts/root.mjs", value: 131 };
    const advisory = replay("byte_caps", root, [{ check: "byte_caps",
      message: "scripts/root.mjs: 131 bytes (headroom warning at 125)" }], []);
    assert.equal(advisory.measurements[0].severity, "warning");
    assert.equal(advisory.measurements[0].maximum, null);
    for (const reviewerSkillMaxChars of [undefined, 1.5, 4999, "6499"]) {
      assert.equal(replay("packages", ordinary, [], [], { ...legacy, reviewerSkillMaxChars }).status, "unavailable");
    }
    assert.equal(replay("packages", { ...ordinary, unit: "lines" }, [], []).status, "unavailable");
    for (const key of ["scripts/nested/example.mjs", "scripts/example.py", "skills/category/other/scripts/tool"]) {
      assert.equal(replay("byte_caps", { ...ordinary, key, value: 1 }, [], []).status, "unavailable");
    }
    for (const [check, key, message] of [
      ["byte_caps", "scripts/nested/example.mjs", "50000 bytes (headroom warning at 50000); consider splitting by domain"],
      ["packages", "skills/category/fixture/assets/starter/scripts/tool.mjs",
        "50000/120000 bytes (headroom warning at 50000; consider splitting by domain)"],
      ["packages", "skills/category/fixture/scripts/runner", "50000/120000 bytes (headroom warning at 50000; consider splitting by domain)"],
    ]) {
      const current = replay(check, { ...ordinary, key, value: 50000 }, [{ check, message: key + ": " + message }], [], candidateLimits);
      assert.equal(current.coverage.complete, true);
      assert.equal(current.measurements.find(item => item.key === key).severity, "warning");
    }
    const spec = { kind: "spec-bytes", key: "openspec/specs/fixture/spec.md", value: 45000, unit: "bytes" };
    const specWarning = { check: "byte_caps",
      message: spec.key + ": 45000 bytes (headroom warning at 45000); consider splitting the capability by domain" };
    const currentSpec = replay("byte_caps", spec, [specWarning], [], candidateLimits);
    assert.equal(currentSpec.measurements.find(item => item.key === spec.key).severity, "warning");
    const examples = [
      ["byte_caps", "script-bytes", "scripts/example.mjs", "bytes", 125, "125 bytes (headroom warning at 125)"],
      ["packages", "script-bytes", "skills/category/fixture/scripts/example.mjs", "bytes", 111, "111/110 bytes", true],
      ["byte_caps", "spec-bytes", "openspec/specs/fixture/spec.md", "bytes", 45_000, "45000 bytes (headroom warning at 45000)"],
      ["byte_caps", "spec-bytes", "openspec/specs/fixture/spec.md", "bytes", 100_001, "100001/100000 bytes", true],
      ["packages", "reviewer-chars", "skills/autonomous-implementation-review/references/terminal-adapters.md#herdr",
        "characters", 5_800, "5800/6499 characters"],
    ];
    for (const [check, kind, key, unit, value, message, failed] of examples) {
      const row = { kind, key, value, unit };
      const findings = [{ check, message: key + ": " + message }];
      const warnings = failed ? [] : findings;
      const failures = failed ? findings : [];
      assert.equal(replay(check, row, warnings, failures).measurements?.find(item => item.kind === kind && item.key === key).severity,
        failed ? "over-limit" : "warning", key);
      for (const observation of [replay(check, { ...row, value: value + 1 }, warnings, failures),
        replay(check, row, [], []), replay(check, row, failures, warnings)]) {
        assert.deepEqual(observation, { status: "unavailable", reason: "unverified" }, key);
      }
    }
    const key = "scripts/example.mjs";
    const row = { kind: "script-bytes", key, value: 124, unit: "bytes" };
    const warnings = [{ check: "byte_caps", message: key + ": 901 lines (advisory threshold 900). Consider a split by domain." }];
    assert.equal(replay("byte_caps", row, warnings, []).measurements?.[0].severity, "clear");
  });
  await t.test("external store headroom measures untracked store specs", async t => {
    const { primary, portfolio } = await portfolioFixture(t);
    const store = path.join(path.dirname(primary), "store");
    await mkdir(path.join(store, ".openspec-store"), { recursive: true });
    await write(store, ".openspec-store/store.yaml", "version: 1\nid: fork\n");
    await mkdir(path.join(store, "openspec/specs/billing"), { recursive: true });
    await write(store, "openspec/specs/billing/spec.md", " ".repeat(45000));
    const local = await read(primary, privateNote);
    await write(primary, privateNote, local.replace('{"repository":"team/alpha"', () =>
      '{"openspec_store_root":' + JSON.stringify(store) + ',"repository":"team/alpha"'));
    const result = portfolio("heartbeat", ["--project", "alpha"]);
    assert.ok(result.signals.some(row => row.kind === "spec-bytes" && row.roi_metric.baseline === 45000));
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
  await write(repositories.alpha, "openspec/specs/fixture/spec.md", " ".repeat(45_000));
  await write(repositories.alpha, "runbooks/pitfalls.md",
    "1. Rule\n".repeat(12) + "13. Prefix\n    `x` applies_to: {}\n14. Separator\n    applies_to `x`: {}\n");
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
  assert.equal(signalByKind("pitfalls-count").roi_metric.baseline, 14);
  assert.equal(signalByKind("ci-wall-time").roi_metric.baseline, 100);
  assert.equal(signalByKind("security").gate, "human-required");
  assert.deepEqual(signalByKind("skill-files").roi_metric,
    { metric: "skill-files", baseline: 46, target: 39, delta: 7, unit: "files", score: 7 / 46 });
  assert.ok(signalByKind("script-bytes").roi_metric.target < 50_000 * 0.85);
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
    assert.match(note, /^scope_specs: none$/m);
    assert.deepEqual(JSON.parse(note.match(/^roi_metric: (.+)$/m)[1]), item.roi_metric);
    assert.ok(item.roi_metric.score >= 0.1);
  }
  const remaining = portfolio("heartbeat", [...args, "--propose-later"]);
  assert.equal(remaining.proposed.length, 1);
  assert.ok(!staged.proposed.some(item => item.change_id === remaining.proposed[0].change_id));
  assert.ok(remaining.proposed[0].roi_metric.score >= 0.15);
  assert.equal(portfolio("heartbeat", [...args, "--propose-later"]).reason, "roi-floor-not-met");
  const projectNote = "projects/alpha/PROJECT.md";
  await write(vault, projectNote, (await read(vault, projectNote)).replace(/^---\r?\n/, "---\nroi_floor: NaN\n"));
  assert.equal(portfolio("heartbeat", args).reason, "corrupt-state");
});

fixtureTest("portfolio digest renders measured outcomes, budget, circuits and pending counts without private text", async (t) => {
  const { budget, invoke, outcome, portfolio, records, vault } = await portfolioFixture(t);
  const id = exampleId;
  const secret = path.win32.join("C:", path.win32.sep, "fixture", "private-user", "token.txt");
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
  const guide = await wiki("references/wave-friction.md");
  assert.match(guide, /wave-plan --all-projects --portfolio --json/);
  assert.match(guide, /least recent\s+repository dispatch/);
  assert.match(guide, /Now briefs occupy global Driver slots/);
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
  await t.test("all-project mid-wave rotation requires both active projects to pass inspection", async child => {
    const { vault, put, invoke } = await portfolioFixture(child);
    const alpha = await put("alpha", "first", {}, "now");
    const beta = await put("beta", "second", {}, "now");
    const resume = () => JSON.parse(invoke("wave-plan", "--project", "all", "--emit-rotation",
      "--mid-wave", "--dry-run", "--json")).handover;
    gitIn(vault, "add", ".");
    commitFixture(vault);
    assert.deepEqual(scheduled(resume()), [alpha, beta]);

    const file = "projects/beta/PROJECT.md";
    const source = await read(vault, file);
    await write(vault, file, source.replace("---\n", "---\nnext_promotion_policy: unknown\n"));
    gitIn(vault, "add", file);
    commitFixture(vault);
    assert.throws(resume, /beta.*PROJECT\.md/);
  });

  await t.test("ordinary and portfolio plans isolate broken project profiles", async child => {
    const { vault, put, plan, invoke } = await portfolioFixture(child);
    const healthy = await put("alpha", "healthy");
    await put("beta", "invalid", { priority: 100 });
    await put("beta", "busy", {}, "now");
    const file = "projects/beta/PROJECT.md";
    const source = await read(vault, file);
    await write(vault, file, source.replace("---\n", "---\nnext_promotion_policy: unknown\n"));
    await mkdir(path.join(vault, "projects/missing/briefs/next"), { recursive: true });
    await put("missing", "unknown", { priority: 200 });
    await mkdir(path.join(vault, "projects/malformed"));
    await write(vault, "projects/malformed/PROJECT.md", "---\ninvalid");
    gitIn(vault, "add", ".");
    commitFixture(vault);
    const ordinary = (...args) => JSON.parse(invoke("wave-plan", "--json", ...args));
    const portfolio = plan();
    assert.equal(portfolio.activeDrivers, 1);
    for (const result of [portfolio, ordinary(), ordinary("--all-projects")]) {
      assert.deepEqual(scheduled(result), [healthy]);
      assert.equal(result.nextPromotions.find(row => row.project === "alpha").nextPromotionPolicy, "concurrent");
      for (const project of ["beta", "missing", "malformed"]) {
        const row = result.nextPromotions.find(item => item.project === project);
        assert.equal(row.nextPromotionPolicy, null);
        assert.equal(row.revisitStatus, "unavailable");
        assert.ok(row.error.length > 0 && row.error.length < 160 && !row.error.includes(vault));
        assert.ok(excludedBy(result, project, "project_check_failed"));
      }
    }
    assert.throws(() => ordinary("--project", "beta"), /next_promotion_policy/);
    assert.throws(() => ordinary("--project", "missing"), /PROJECT.md/);
    assert.throws(() => ordinary("--project", "malformed"), /frontmatter/);
    assert.throws(() => ordinary("--project", "alpha", "--all-projects"));
  });
  const { put, plan, invoke, budget, vault } = await portfolioFixture(t);
  const profile = "projects/beta/PROJECT.md";
  await write(vault, profile, (await read(vault, profile)).replace("---\n", "---\nnext_promotion_policy: after-wave\n"));
  const later = await put("alpha", "independent", {}, "later");
  await put("beta", "deferred", {}, "later");
  await put("alpha", "active-alpha", {}, "now");
  await put("beta", "active-beta", {}, "now");
  const monitor = "release-train-supervisor to monitor active Drivers until a slot is free.";
  const occupied = plan(2);
  assert.equal(occupied.nextHint, monitor);
  const [alphaPolicy, betaPolicy] = occupied.nextPromotions;
  assert.equal(alphaPolicy.source, "default");
  assert.deepEqual(alphaPolicy.nextPromotionCandidates, [later]);
  assert.equal(betaPolicy.nextPromotionPolicy, "after-wave");
  assert.equal(betaPolicy.revisitStatus, "deferred");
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
