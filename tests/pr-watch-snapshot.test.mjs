import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { main, parseArgs, snapshot } from "../skills/delivery-operations/release-train-supervisor/scripts/pr-watch-snapshot.mjs";

const argv = ["--repo", "example/project", "--pr", "42"];
const head = "a".repeat(40);
const now = Date.parse("2026-01-02T00:02:00Z");
const prefix = "repos/example/project";
const runsPath = prefix + "/actions/runs?head_sha=" + head + "&per_page=20";
const jobsPath = prefix + "/actions/runs/100/attempts/1/jobs?per_page=100";
const checkPath = prefix + "/check-runs/201";
const acquisition = "The job was not acquired by Runner of type hosted even after multiple attempts.";

test("PR snapshot help exits zero without a repository selector", () => {
  const cli = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/pr-watch-snapshot.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8", shell: false });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.match(result.stdout, /^Usage: pr-watch-snapshot\.mjs --repo OWNER\/REPO --pr NUMBER/);
});

const connection = (...nodes) => ({ totalCount: nodes.length, pageInfo: { hasNextPage: false }, nodes });
const check = (conclusion, required = true, extra = {}) => ({
  __typename: "CheckRun", name: required ? "verify" : "Aikido Security: Deep Review",
  isRequired: required, status: "COMPLETED", conclusion, ...extra,
});
const run = (status, conclusion) => ({ id: 100, head_sha: head, run_attempt: 1, status, conclusion });
const job = (status, conclusion, steps, extra = {}) => ({
  id: 200, head_sha: head, run_id: 100, name: "test (windows-latest, 1)",
  labels: ["windows-latest"], status, conclusion, steps, started_at: "2026-01-02T00:00:00Z", ...extra,
});
const step = (name, status, conclusion) => ({ name, status, conclusion });
const actions = status => ({ components: [
  { id: "another-component", name: "Actions", status: "major_outage" },
  { id: "br0l2tvcx85d", name: "Actions", status },
] });

function fixture({
  checks = [], threads = connection(), runs = [], jobs = [], responses = {}, status = "operational",
  pr = {}, current = {}, graphErrors, committedDate, forcePush,
} = {}) {
  const pullRequest = {
    state: "OPEN", isDraft: false, headRefOid: head, createdAt: "2026-01-02T00:00:00Z",
    mergeStateStatus: "BLOCKED", reviewThreads: threads,
    commits: { nodes: [{ commit: { oid: head, committedDate, statusCheckRollup: { contexts: connection(...checks) } } }] },
    timelineItems: { nodes: forcePush ? [forcePush] : [] },
    ...pr,
  };
  const calls = [];
  const transport = {
    async gh(args) {
      calls.push(args);
      if (args[1] === "graphql") {
        assert.deepEqual(args.slice(0, 5), ["api", "graphql", "--hostname", "github.com", "-f"]);
        assert.match(args[5], /^query=\s*query\(/u);
        assert.deepEqual(args.slice(6), ["-f", "owner=example", "-f", "repo=project", "-F", "pr=42"]);
        return {
          ...(graphErrors ? { errors: graphErrors } : {}),
          data: { repository: { pullRequest: args[5].includes("reviewThreads") ? pullRequest : { ...pullRequest, ...current } } },
        };
      }
      assert.deepEqual(args.slice(0, 5), ["api", "--hostname", "github.com", "--method", "GET"]);
      if (Object.hasOwn(responses, args[5])) return responses[args[5]];
      if (args[5] === runsPath) return { workflow_runs: runs, total_count: runs.length };
      if (args[5] === jobsPath) return { jobs, total_count: jobs.length };
      assert.fail("Unexpected GitHub endpoint");
    },
    async status() {
      calls.push(["status"]);
      return actions(status);
    },
  };
  return { calls, transport, observe: () => snapshot(argv, transport, now, async () => {}) };
}

test("CLEAN accepts optional Deep Review success or skip and requires GitHub merge cleanliness", async () => {
  for (const [runConclusion, conclusion] of [["success", "SUCCESS"], ["skipped", "SKIPPED"]]) {
    const report = fixture({ pr: { mergeStateStatus: "CLEAN" }, runs: [run("completed", runConclusion)],
      checks: [check("SUCCESS"), check(conclusion, false)], threads: connection({ isResolved: true }),
      responses: { [jobsPath]: { jobs: [], total_count: 101 } } });
    assert.deepEqual(await report.observe(), { state: "CLEAN", repository: "example/project", pr: 42, head,
      mergeStateStatus: "CLEAN", unresolvedThreads: 0, workflowRuns: 1 });
    assert.equal(report.calls.length, 3);
  }
  for (const checks of [[check("SKIPPED")], [check("SUCCESS"), check("FAILURE", false)], [check("SUCCESS")]]) {
    const pr = { mergeStateStatus: checks.length === 1 && checks[0].conclusion === "SUCCESS" ? "BLOCKED" : "CLEAN" };
    await assert.rejects(fixture({ pr, checks, runs: [run("completed", "success")] }).observe(), /does not support/u);
  }
});

test("successful workflow runs preserve active rollup checks without fetching jobs", async () => {
  for (const status of ["IN_PROGRESS", "QUEUED"]) {
    const mock = fixture({
      runs: [run("completed", "success")], jobs: [job("completed", "success", [])],
      checks: [check(null, true, { status, detailsUrl: "https://github.com/example/project/actions/runs/100/job/200" })],
    });
    const report = await mock.observe();
    assert.equal(report.state, "RUNNING");
    assert.deepEqual(report.jobs, []);
    assert.deepEqual(report.activeChecks, [{ name: "verify", status }]);
    assert.equal(mock.calls.length, 3);
  }
});

test("RUNNING includes queued and running jobs with per-OS timing and active steps", async () => {
  const report = await fixture({ runs: [run("in_progress", null)], jobs: [
    job("in_progress", null, [step("Build", "in_progress", null)]),
    job("queued", null, [], { id: 201, name: "test (macos-latest)", labels: [],
      started_at: null, created_at: "2026-01-02T00:01:00Z" }),
  ] }).observe();
  assert.equal(report.state, "RUNNING");
  assert.deepEqual(report.jobs, [
    { runId: 100, jobId: 200, name: "test (windows-latest, 1)", os: "windows",
      status: "IN_PROGRESS", elapsedMinutes: 2, activeStep: "Build" },
    { runId: 100, jobId: 201, name: "test (macos-latest)", os: "macos",
      status: "QUEUED", elapsedMinutes: 1, activeStep: null },
  ]);
  const pending = { __typename: "StatusContext", context: "verify", state: "PENDING", isRequired: true };
  const checkOnly = await fixture({ checks: [pending] }).observe();
  assert.equal(checkOnly.state, "RUNNING");
  assert.deepEqual(checkOnly.jobs, []);
  assert.deepEqual(checkOnly.activeChecks, [{ name: "verify", status: "PENDING" }]);
  assert.equal(checkOnly.activeRuns, 0);
});

test("exact-head snapshots remain running while a matrix check precedes the aggregate", async () => {
  const matrix = check(null, false, { name: "Verify skills (windows-latest)", status: "IN_PROGRESS" });
  const settled = { ...matrix, status: "COMPLETED", conclusion: "SUCCESS" };
  const security = check("SUCCESS", true, { name: "Aikido Security: check code" });
  assert.equal((await fixture({ checks: [matrix, security] }).observe()).state, "RUNNING");
  assert.equal((await fixture({ checks: [settled, security, check("SUCCESS")],
    runs: [run("completed", "success")], pr: { mergeStateStatus: "CLEAN" } }).observe()).state, "CLEAN");
  await assert.rejects(fixture({ checks: [settled, security],
    runs: [run("completed", "success")] }).observe(), /does not support/u);
  const duplicate = { __typename: "StatusContext", context: "verify", state: "SUCCESS", isRequired: true };
  const report = fixture({ checks: [matrix, check("SUCCESS"), duplicate] });
  await assert.rejects(report.observe(), /Required check name is ambiguous/u);
  assert.equal(report.calls.length, 1);
});

function runnerFixture({ annotation = acquisition, checks, steps = [], checkApp = "github-actions",
  siblings = [], threads, workflow = run("completed", "failure"), shard = {}, current, responses } = {}) {
  return fixture({
    runs: [workflow],
    jobs: [job("completed", "cancelled", steps, { ...shard, check_run_url: "https://api.github.com/" + checkPath }), ...siblings],
    threads, current,
    checks: checks ?? [check("CANCELLED", true, {
      detailsUrl: "https://github.com/example/project/actions/runs/100/job/200",
    })],
    responses: {
      [checkPath]: { id: 201, head_sha: head, app: { slug: checkApp }, output: { annotations_count: 1 } },
      [checkPath + "/annotations?per_page=100"]: [{ annotation_level: "failure", message: annotation }],
      ...responses,
    },
  });
}

test("RUNNER_OUTAGE_RERUNNABLE requires empty steps and a bound GitHub annotation", async () => {
  const mock = runnerFixture();
  const report = await mock.observe();
  assert.equal(report.state, "RUNNER_OUTAGE_RERUNNABLE");
  assert.deepEqual(report.reruns, [{
    runId: 100, command: "gh run rerun 100 --failed",
    jobs: [{ runId: 100, jobId: 200, name: "test (windows-latest, 1)", os: "windows", status: "CANCELLED" }],
  }]);
  assert.ok(mock.calls.some(args => args[5] === checkPath + "/annotations?per_page=100"));
  assert.ok(mock.calls.every(args => args[0] === "api"));
  await assert.rejects(runnerFixture({ annotation: "Cancelled by user" }).observe(), /runner acquisition/u);
  await assert.rejects(runnerFixture({ steps: [step("Set up job", "completed", "success")] }).observe(), /runner acquisition/u);
  await assert.rejects(runnerFixture({ checkApp: "other-app" }).observe(), /provenance/u);
  await assert.rejects(runnerFixture({ checks: [check("FAILURE")] }).observe(), /Additional check failures/u);
});

const aggregate = job("completed", "failure", [step("Evaluate verification results", "completed", "failure")], {
  id: 202, name: "verify", labels: ["ubuntu-latest"],
});
const aggregateChecks = [
  check("CANCELLED", false, { name: "Verify skills (windows-latest, 1)",
    detailsUrl: "https://github.com/example/project/actions/runs/100/job/200" }),
  check("FAILURE", true, { detailsUrl: "https://github.com/example/project/actions/runs/100/job/202" }),
];

test("failed verify aggregate with a bound runner-acquisition outage advises a rerun", async () => {
  const report = await runnerFixture({ siblings: [aggregate], checks: aggregateChecks }).observe();
  assert.equal(report.state, "RUNNER_OUTAGE_RERUNNABLE");
  assert.deepEqual(report.reruns, [{
    runId: 100, command: "gh run rerun 100 --failed",
    jobs: [{ runId: 100, jobId: 200, name: "test (windows-latest, 1)", os: "windows", status: "CANCELLED" }],
  }]);
});

const macShard = { name: "Verify skills (macos-latest, 1)", labels: ["macos-latest"] };
const aggregateUrl = aggregateChecks[1].detailsUrl;
const pendingAggregate = check(null, true, { status: "IN_PROGRESS", detailsUrl: aggregateUrl });
const cancelledAggregate = { ...aggregate, conclusion: "cancelled", steps: [] };

test("in-progress workflows stay running while their verification aggregate settles", async () => {
  const queued = { ...aggregate, status: "queued", conclusion: null, steps: [] };
  const evaluating = { ...queued, status: "in_progress", steps: [step("Evaluate verification results", "in_progress", null)] };
  for (const [verify, checkRun] of [
    [null, null],
    [queued, { ...pendingAggregate, status: "PENDING" }],
    [evaluating, pendingAggregate],
    [aggregate, pendingAggregate],
  ]) {
    const checks = [aggregateChecks[0]];
    if (checkRun) checks.push(checkRun);
    const mock = runnerFixture({ workflow: run("in_progress", null), siblings: verify ? [verify] : [], checks });
    const report = await mock.observe();
    assert.equal(report.state, "RUNNING");
    assert.equal(report.activeRuns, 1);
    assert.equal(report.jobs.length, verify === queued || verify === evaluating ? 1 : 0);
    assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
  }
});

test("completed workflows reconcile stale rollup checks for exact terminal jobs", async () => {
  const staleShard = { ...aggregateChecks[0], status: "QUEUED", conclusion: null };
  const passed = job("completed", "success", [], { id: 203 });
  const stalePassed = check(null, false, { name: "Passed shard", status: "IN_PROGRESS",
    detailsUrl: aggregateUrl.replace("/202", "/203").toUpperCase() });
  for (const [verify, checkRun] of [
    [aggregate, pendingAggregate],
    [cancelledAggregate, pendingAggregate],
    [cancelledAggregate, check("CANCELLED", true, { detailsUrl: aggregateUrl })],
  ]) {
    const workflow = run("completed", verify.conclusion);
    const checks = [{ ...staleShard, name: macShard.name }, checkRun, stalePassed];
    const mock = runnerFixture({ workflow, siblings: [verify, passed], shard: macShard, checks });
    const report = await mock.observe();
    assert.equal(report.state, "RUNNER_OUTAGE_RERUNNABLE");
    assert.equal(report.head, head);
    assert.deepEqual(report.reruns, [{
      runId: 100, command: "gh run rerun 100 --failed",
      jobs: [{ runId: 100, jobId: 200, name: macShard.name, os: "macos", status: "CANCELLED" }],
    }]);
    assert.deepEqual(mock.calls.map(args => args[5]).filter(path => path?.startsWith(prefix + "/check-runs/")),
      [checkPath, checkPath + "/annotations?per_page=100"]);
  }
});

test("zero-step cancelled verify requires a verified outage sibling in the same run", async () => {
  const noSibling = fixture({ runs: [run("completed", "cancelled")], jobs: [cancelledAggregate], checks: [pendingAggregate] });
  await assert.rejects(noSibling.observe(), /runner acquisition/u);
  assert.ok(noSibling.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));

  const otherRun = { ...run("completed", "cancelled"), id: 101 };
  const elsewhere = runnerFixture({ checks: [aggregateChecks[0]], responses: {
    [runsPath]: { workflow_runs: [run("completed", "failure"), otherRun], total_count: 2 },
    [jobsPath.replace("/100/", "/101/")]: { jobs: [{ ...cancelledAggregate, run_id: 101 }], total_count: 1 },
  } });
  await assert.rejects(elsewhere.observe(), /runner acquisition/u);
});

test("finalizing verify preserves active work, competing failures and provenance checks", async () => {
  const options = { checks: [aggregateChecks[0], pendingAggregate] };
  const executing = job("in_progress", null, [step("Run tests", "in_progress", null)], { id: 203 });
  const failed = { ...executing, status: "completed", conclusion: "failure",
    steps: [step("Run tests", "completed", "failure")] };
  const active = runnerFixture({ ...options, siblings: [aggregate, executing] });
  const running = await active.observe();
  assert.equal(running.state, "RUNNING");
  assert.equal(running.activeRuns, 0);
  assert.equal(running.jobs[0].jobId, 203);
  const failure = runnerFixture({ ...options, siblings: [aggregate, failed] });
  assert.equal((await failure.observe()).state, "REAL_CI_FAILURE");
  const activeFailure = runnerFixture({
    ...options,
    workflow: run("in_progress", null),
    siblings: [executing, { ...failed, id: 204 }],
  });
  assert.equal((await activeFailure.observe()).state, "REAL_CI_FAILURE");
  for (const mock of [active, failure, activeFailure]) assert.ok(!mock.calls.some(args => args[5] === checkPath));

  const unrelated = { ...pendingAggregate, detailsUrl: aggregateUrl.replace("/runs/100/", "/runs/101/") };
  const unbound = runnerFixture({ checks: [aggregateChecks[0], unrelated], siblings: [aggregate] });
  const unboundReport = await unbound.observe();
  assert.equal(unboundReport.state, "RUNNING");
  assert.deepEqual(unboundReport.jobs, []);
  assert.deepEqual(unboundReport.activeChecks, [{ name: "verify", status: "IN_PROGRESS" }]);
  assert.ok(!unbound.calls.some(args => args[5] === checkPath));

  const unverified = runnerFixture({ ...options, siblings: [aggregate], annotation: "Cancelled by user" });
  assert.equal((await unverified.observe()).state, "REAL_CI_FAILURE");
  const unexplainedVerify = { ...aggregate, steps: [step("Set up job", "completed", "success")] };
  await assert.rejects(runnerFixture({ siblings: [unexplainedVerify], checks: aggregateChecks }).observe(),
    /runner acquisition/u);
  const moved = runnerFixture({ ...options, siblings: [aggregate], current: { headRefOid: "b".repeat(40) } });
  await assert.rejects(moved.observe(), /head or merge state changed/u);
});

test("unresolved review threads preempt a possible aggregate runner outage without annotation reads", async () => {
  const thread = connection({
    isResolved: false, path: "src/index.js", line: 12, comments: { nodes: [{ bodyText: "Review this" }] },
  });
  const mock = runnerFixture({ siblings: [aggregate], checks: aggregateChecks, threads: thread });
  assert.equal((await mock.observe()).state, "AIKIDO_THREAD");
  assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));

  const executing = job("in_progress", null, [step("Run tests", "in_progress", null)], { id: 203 });
  const activeThread = runnerFixture({
    workflow: run("in_progress", null),
    siblings: [executing],
    checks: [aggregateChecks[0], pendingAggregate],
    threads: thread,
  });
  assert.equal((await activeThread.observe()).state, "AIKIDO_THREAD");
  assert.ok(activeThread.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
});

test("active checks preempt a possible aggregate runner outage without annotation reads", async () => {
  for (const status of ["QUEUED", "IN_PROGRESS"]) {
    const active = check(null, false, { status });
    const mock = runnerFixture({ siblings: [aggregate], checks: [...aggregateChecks, active] });
    const report = await mock.observe();
    assert.equal(report.state, "RUNNING");
    assert.equal(report.activeRuns, 0);
    assert.deepEqual(report.jobs, []);
    assert.deepEqual(report.activeChecks, [{ name: active.name, status }]);
    assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
  }
});

test("active checks defer outage assessment and settled unexplained checks fail closed", async () => {
  const [cancelled, failedAggregate] = aggregateChecks;
  const active = { ...cancelled, status: "IN_PROGRESS", conclusion: null };
  const unrelatedFailure = check("FAILURE", false, { name: "Unrelated check" });
  const observations = [
    runnerFixture({ checks: [active, unrelatedFailure] }),
    runnerFixture({ checks: [cancelled, unrelatedFailure] }),
    runnerFixture({ checks: [cancelled, failedAggregate, unrelatedFailure], siblings: [aggregate] }),
  ];
  await assert.rejects(observations[0].observe(), /Additional check failures/u);
  await assert.rejects(observations[1].observe(), /Additional check failures/u);
  const report = await observations[2].observe();
  assert.equal(report.state, "REAL_CI_FAILURE");
  assert.deepEqual(report.failures.map(({ jobId }) => jobId), [202]);
  for (const mock of observations) {
    assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
  }
});

test("two failed verify jobs in one run remain real failures without annotation reads", async () => {
  const second = { ...aggregate, id: 203 };
  const secondCheck = check("FAILURE", false, {
    name: "Second aggregate", detailsUrl: "https://github.com/example/project/actions/runs/100/job/203",
  });
  const mock = runnerFixture({ siblings: [aggregate, second], checks: [...aggregateChecks, secondCheck] });
  const report = await mock.observe();
  assert.equal(report.state, "REAL_CI_FAILURE");
  assert.deepEqual(report.failures.map(({ jobId }) => jobId), [202, 203]);
  assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
});

test("aggregate recognition requires the exact case-sensitive verify job name", async () => {
  for (const name of ["Verify", "verify ", "ci / verify"]) {
    const mock = runnerFixture({ siblings: [{ ...aggregate, name }], checks: aggregateChecks });
    assert.equal((await mock.observe()).state, "REAL_CI_FAILURE");
    assert.ok(mock.calls.every(args => !args[5]?.startsWith(prefix + "/check-runs/")));
  }
});

test("a failed matrix step takes precedence over an aggregate failure and runner outage", async () => {
  const matrix = job("completed", "failure", [step("Run tests", "completed", "failure")], {
    id: 203, name: "Verify skills (macos-latest, 2)", labels: ["macos-latest"],
  });
  const mock = runnerFixture({ siblings: [aggregate, matrix], checks: aggregateChecks });
  const report = await mock.observe();
  assert.equal(report.state, "REAL_CI_FAILURE");
  assert.deepEqual(report.failures.map(({ jobId, steps }) => ({ jobId, steps })), [
    { jobId: 202, steps: ["Evaluate verification results"] }, { jobId: 203, steps: ["Run tests"] },
  ]);
  assert.ok(!mock.calls.some(args => args[5] === checkPath));
});

test("failed verify aggregate stays a real failure without a verified outage sibling", async () => {
  const observations = [
    fixture({ runs: [run("completed", "failure")], jobs: [aggregate], checks: [aggregateChecks[1]] }),
    runnerFixture({ siblings: [aggregate], checks: aggregateChecks, annotation: "Cancelled by user" }),
    runnerFixture({ siblings: [aggregate], checks: [...aggregateChecks, check("FAILURE", false)] }),
  ];
  for (const mock of observations) {
    const report = await mock.observe();
    assert.equal(report.state, "REAL_CI_FAILURE");
    assert.deepEqual(report.failures.map(({ jobId }) => jobId), [202]);
  }
});

test("GITHUB_ACTIONS_OUTAGE uses the Actions component when exact-head runs are absent", async () => {
  for (const status of ["degraded_performance", "partial_outage", "major_outage"]) {
    const report = await fixture({ status }).observe();
    assert.equal(report.state, "GITHUB_ACTIONS_OUTAGE");
    assert.equal(report.actionsStatus, status);
  }
  const queued = fixture({ status: "major_outage", runs: [run("queued", null)] });
  assert.equal((await queued.observe()).state, "RUNNING");
  assert.ok(!queued.calls.some(args => args[0] === "status"));
});

test("WEBHOOK_MISSING_REOPENABLE requires zero runs, operational Actions and strictly over 90 seconds", async () => {
  assert.equal((await fixture().observe()).state, "WEBHOOK_MISSING_REOPENABLE");
  const edge = await fixture({ pr: { createdAt: "2026-01-02T00:00:30Z" } });
  await assert.rejects(edge.observe(), /does not support/u);
  await assert.rejects(fixture({ status: "under_maintenance" }).observe(), /does not support/u);
});

test("the webhook grace window follows the current head of an old PR", async () => {
  const edge = "2026-01-02T00:00:30Z";
  const expired = "2026-01-02T00:00:29Z";
  const recent = fixture({ committedDate: edge });
  await assert.rejects(recent.observe(), /does not support/u);
  assert.match(recent.calls[0][5], /oid committedDate/u);
  assert.equal((await fixture({ committedDate: expired }).observe()).state, "WEBHOOK_MISSING_REOPENABLE");

  const forcePush = { createdAt: edge, afterCommit: { oid: head } };
  await assert.rejects(fixture({ committedDate: expired, forcePush }).observe(), /does not support/u);
  assert.equal((await fixture({ committedDate: expired,
    forcePush: { ...forcePush, afterCommit: { oid: "b".repeat(40) } },
  }).observe()).state, "WEBHOOK_MISSING_REOPENABLE");
});

test("AIKIDO_THREAD includes unresolved security and review threads as bounded display data", async () => {
  const input = {
    isResolved: false, path: "src/\x1bmain\u202e.js", line: null, originalLine: 3,
    comments: { nodes: [{ bodyText: "\n\0Check this:\r\n " + "$(...); && " + "x".repeat(500) }] },
  };
  const mock = fixture({ threads: connection(input, { ...input, isResolved: true },
    { ...input, path: "test.js", line: 9, comments: { nodes: [{ bodyText: "Review this" }] } },
    { ...input, comments: { nodes: [{ bodyText: "x".repeat(239) + "🙂!" }] } }) });
  const report = await mock.observe();
  assert.equal(report.state, "AIKIDO_THREAD");
  assert.equal(report.unresolvedThreads, 3);
  assert.equal(report.threads[0].file, "src/ main .js");
  assert.equal(report.threads[0].line, 3);
  assert.equal(report.threads[0].summary.length, 240);
  assert.match(report.threads[0].summary, /^Check this: \$\(\.\.\.\); && /u);
  assert.deepEqual(report.threads[1], { file: "test.js", line: 9, summary: "Review this" });
  assert.equal(report.threads[2].summary, "x".repeat(239) + "🙂");
  assert.ok(!mock.calls.flat().some(arg => arg.includes("Check this")));
});

test("REAL_CI_FAILURE includes failed steps, with control characters stripped from job and step names", async () => {
  const mock = fixture({ runs: [run("completed", "failure")], jobs: [
    job("completed", "failure", [step("Build", "completed", "success"), step("Run\n unit tests", "completed", "failure")],
      { name: "verify\u0007 linux", labels: ["ubuntu-latest"] }),
  ] });
  const report = await mock.observe();
  assert.equal(report.state, "REAL_CI_FAILURE");
  assert.deepEqual(report.failures, [{ runId: 100, jobId: 200, name: "verify linux", os: "linux", status: "FAILURE",
    steps: ["Run unit tests"] }]);
  assert.ok(!mock.calls.some(args => args[5]?.includes("check-runs")));
});

test("CLI identifiers and argument shape are validated before transport", async () => {
  assert.deepEqual(parseArgs(argv), { owner: "example", repo: "project", pr: 42 });
  for (const badArgs of [[], [...argv, "--extra"], [...argv, "--json", "--json"], ["--repo", "x/..", "--pr", "42"],
    ["--repo", "--json", "example/project", "--pr", "42"], ["--repo", "example/project", "--pr", "--json", "42"],
    ["--repo", "example/project\n", "--pr", "42"], ["--repo", "x/y?write=1", "--pr", "42"],
    ["--repo", "\u212a/project", "--pr", "42"],
    ["--repo", "x/y", "--pr", "42\n"], ["--repo", "x/y", "--pr", "0"], ["--repo", "x/y", "--pr", "2147483648"]]) {
    const mock = fixture();
    await assert.rejects(snapshot(badArgs, mock.transport, now), /Usage/u);
    assert.deepEqual(mock.calls, []);
  }
  const cli = fileURLToPath(new URL("../skills/delivery-operations/release-train-supervisor/scripts/pr-watch-snapshot.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [cli], { encoding: "utf8", shell: false });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(JSON.parse(result.stderr).error, /^Usage/u);
});

test("the optional --json flag preserves the CLI output", async () => {
  const outputs = [];
  for (const flags of [argv, [...argv, "--json"], ["--json", ...argv], argv.toSpliced(2, 0, "--json")]) {
    const mock = fixture({ checks: [check("SUCCESS")], pr: { mergeStateStatus: "CLEAN" } });
    const exit = await main(flags, mock.transport, {
      stdout: { write: output => outputs.push(output) }, stderr: { write: assert.fail },
    });
    assert.equal(exit, 0);
    assert.equal(mock.calls.length, 3);
  }
  assert.deepEqual(outputs, Array(4).fill(outputs[0]));
});

const retryCases = [
  ["head or merge state changed during observation", {
    checks: [check("SUCCESS")], pr: { mergeStateStatus: "CLEAN" }, current: { headRefOid: "b".repeat(40) },
  }],
  ["Evidence does not support a PR snapshot state", { pr: { createdAt: "2026-01-02T00:02:00Z" } }],
];

for (const [reason, input] of retryCases) {
  test(`retries a fresh observation once after ${reason}`, async () => {
    const first = fixture(input);
    const fresh = fixture({ checks: [check("SUCCESS")], pr: { mergeStateStatus: "CLEAN" } });
    let active = first.transport;
    let delays = 0;
    const transport = {
      gh: args => active.gh(args),
      status: () => active.status(),
    };
    const report = await snapshot(argv, transport, now, async () => {
      assert.equal(first.calls.length, 3);
      assert.deepEqual(fresh.calls, []);
      delays += 1;
      active = fresh.transport;
    });
    assert.equal(delays, 1);
    assert.equal(first.calls.length, 3);
    assert.equal(fresh.calls.length, 3);
    assert.equal(report.state, "CLEAN");
    assert.equal(report.head, head);
  });

  test(`fails closed after a single retry when ${reason} persists`, async () => {
    const mock = fixture(input);
    let delays = 0;
    await assert.rejects(snapshot(argv, mock.transport, now, async () => { delays += 1; }),
      new RegExp(reason, "u"));
    assert.equal(delays, 1);
    assert.equal(mock.calls.length, 6);
  });
}

test("incomplete evidence and transport errors do not trigger a retry", async () => {
  const mock = fixture({ graphErrors: [{ message: "incomplete" }] });
  const noDelay = () => assert.fail("non-transient failure reached the retry delay");
  await assert.rejects(snapshot(argv, mock.transport, now, noDelay), /incomplete evidence/u);
  assert.equal(mock.calls.length, 1);

  const failure = new Error("PR head or merge state changed during observation");
  let queries = 0;
  await assert.rejects(snapshot(argv, {
    gh: async () => {
      queries += 1;
      throw failure;
    },
  }, now, noDelay), failure);
  assert.equal(queries, 1);
});

test("CLI distinguishes a PR still waiting for its first checks", async () => {
  const mock = fixture({ pr: { createdAt: new Date().toISOString() } });
  const sink = { write() {} };
  assert.equal(await main(argv, mock.transport, { stdout: sink, stderr: sink, waitForRetry: async () => {} }), 75);
});

test("CLI emits one compact state on success and fails closed on incomplete or changed evidence", async () => {
  const success = fixture({ checks: [check("SUCCESS")], pr: { mergeStateStatus: "CLEAN" } });
  for (const [mock, expected, retryCount = 0] of [
    [success, "CLEAN"],
    [fixture({ graphErrors: [{ message: "private token or unexpected markup" }] }), null],
    [fixture({ current: { headRefOid: "b".repeat(40) } }), null, 1],
    [fixture({ pr: { headRefOid: head + "\n" } }), null],
    [fixture({ pr: { state: "CLOSED" } }), null],
    [fixture({ threads: { ...connection(), pageInfo: { hasNextPage: true } } }), null],
    [fixture({ responses: { [runsPath]: { total_count: 1, workflow_runs: [] } } }), null],
    [fixture({ runs: [{ ...run("queued", null), id: "100; echo unsafe" }] }), null],
    [fixture({ runs: [run("queued", null)], jobs: [job("queued", null, null)] }), null],
    [{ transport: { gh: async () => { throw new Error("private token or unexpected markup"); } } }, null],
  ]) {
    const stdout = [];
    const stderr = [];
    let retries = 0;
    const exit = await main(argv, mock.transport, {
      stdout: { write: output => stdout.push(output) }, stderr: { write: output => stderr.push(output) },
      waitForRetry: async () => { retries += 1; },
    });
    assert.equal(retries, retryCount);
    if (expected) {
      assert.equal(exit, 0);
      assert.equal(stdout.length, 1);
      assert.equal(JSON.parse(stdout[0]).state, expected);
      assert.deepEqual(stderr, []);
    } else {
      assert.equal(exit, 1);
      assert.deepEqual(stdout, []);
      assert.equal(stderr.length, 1);
      assert.equal(typeof JSON.parse(stderr[0]).error, "string");
      assert.doesNotMatch(stderr[0], /private token|unexpected markup/u);
    }
  }
});
