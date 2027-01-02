import { deepEqual, doesNotThrow, equal, match, notDeepEqual, ok, rejects, throws } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  activeCalibration, balanceMacosReplay, suiteHint, testChildEnvironment, windowsPlacementMs,
  assertBlacksmithWindowsReplayConfig, assertBlacksmithWindowsSeedGroups, assertShippedBlacksmithWindowsSeedGroups,
  blacksmithWindowsReplayCeilings, estimateShardFileDuration as shardDuration, hostedWindowsSixShardCeilings, partitionTestFiles,
} from "../scripts/test-shard.mjs";
import {
  discoverFixtureNames, estimateTestFileDuration, fixtureWorkerCount, nestedEnvironment, parseFixtureNames, prepareWindowsFixtureCache,
  printTimings, regularFile, runFixtureWorkers, runTestFiles, shardedFixtureJobs,
} from "./test-shards.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { buildWindowsReviewFixture, prewarmWindowsReviewFixture, publishWindowsReviewFixture } from "./review-direct-fixture.mjs";
import packageManifest from "../package.json" with { type: "json" };
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };

const testUrl = file => new URL(file, import.meta.url);
const cli = fileURLToPath(testUrl("../scripts/test-shard.mjs"));
const runnerFile = "test-shards.mjs";
const testSuffix = ".test.mjs";
const testFile = name => name + testSuffix;
const testFiles = (...names) => names.map(testFile);
const inventory = readdirSync(testUrl(".")).filter(name => name.endsWith(testSuffix)).sort();
const { calibration } = shardWeights;
const { blacksmithMacos, blacksmithWindows, windowsSixShardSplitSpansMs } = calibration;
const supervisorFiles = Object.keys(calibration.supervisorSplit.fixtureTotalsMs);
// Calibration order, with the first five cases sharing the configuration fixture.
const policyGroups = [
  ["pipeline policy: configuration, templates and effort ceilings", "testPolicyConfiguration"],
  ["pipeline policy: root precedence and legacy custody", "testPolicyRoots"],
  ["pipeline policy: migration and composite approvals", "testPolicyMigration"],
  ["pipeline policy: templates and future fields", "testPolicyTemplates"],
  ["pipeline policy: pinned checks and correction", "testPolicyCorrection"],
  ["pipeline policy: mandatory gate timeout", "testPolicyTimeout"],
  ["pipeline policy: template review settlement", "testPolicySettlement"],
  ["pipeline policy: claim retention on exhaustion", "testPolicyExhaustion"],
  ["pipeline policy: triage exhaustion", "testPolicyTriage"],
  ["pipeline policy: Windows approval replacement", "testPolicyCustody"],
  ["pipeline policy: patrol and runner evidence", "testPolicyRecovery"],
];
const briefsFiles = Object.keys(calibration.briefsSplit.fixtureTotalsMs);
const splitFiles = [...supervisorFiles, ...briefsFiles];
const promoted = new Set([
  "docs-site", "openspec-policy-context", "wave-train-watchdog", "wave-train-runner-derivation", "wave-train-runner-tick",
]
  .map(name => name + ".test.mjs"));
// Run 52834254255 included the five promoted suites, before advisory dispatch and the tick split.
const dispatchSuite = testFile("review-dispatch");
const ticks = testFiles("wave-train-runner-tick", "wave-train-runner-tick-custody", "wave-train-runner-tick-closeout",
  "wave-train-runner-tick-recovery", "wave-train-runner-tick-guards", "wave-train-runner-tick-settlement");
const settlement = testFile("wave-train-runner-tick-settlement");
const additions = new Set([dispatchSuite, ...ticks.slice(1)]);
const recordedInventory = inventory.filter(file => !additions.has(file));
const bundled = recordedInventory.filter(name => !promoted.has(name));
const historicalWindows = bundled.filter(file =>
  !splitFiles.includes(file) || Object.hasOwn(windowsSixShardSplitSpansMs.blacksmithWindows, file));
const sixShardSpans = { ...blacksmithWindows.spansMs, ...windowsSixShardSplitSpansMs.blacksmithWindows };
const sixShardHosted = { ...calibration.windowsSpansMs, ...windowsSixShardSplitSpansMs.windowsSpansMs };
const inventoryFor = (total, platform) => platform === "win32" && total === 6 ? historicalWindows : inventory;
const timingPrefix = "TEST_SHARD_TIMINGS_MS ";

test("candidate identifies missing and stale calibrated suites per platform", async t => {
  const { checkShardInventory } = await import("../scripts/check-candidate.mjs");
  const root = makePrivateTempDir("candidate-shard-", t);
  for (const dir of ["scripts", "tests"]) mkdirSync(path.join(root, dir));
  for (const file of ["new.test.mjs", "helper.mjs"]) writeFileSync(path.join(root, "tests", file), "");
  const weights = path.join(root, "scripts/shard-weights.json");
  const current = { "new.test.mjs": 100 };
  writeFileSync(weights, JSON.stringify({ win32: {}, darwin: { ...current, "old.test.mjs": 100 } }));
  const failures = [];
  const report = { fail: message => failures.push(message) };
  deepEqual(checkShardInventory(root, report).platforms, {
    win32: { uncalibrated: ["new.test.mjs"], stale: [] },
    darwin: { uncalibrated: [], stale: ["old.test.mjs"] },
  });
  match(failures.join(" "), /tests\/new\.test\.mjs.*scripts\/shard-weights\.json/);
  match(failures.join(" "), /tests\/old\.test\.mjs/);
  writeFileSync(weights, JSON.stringify({ win32: current, darwin: current }));
  checkShardInventory(root, { fail: message => { throw Error(message); } });
});

function runCli(args) {
  return runNode([cli, ...args]);
}

function cliOutput(...args) {
  return successfulOutput(runCli(args));
}

function cliJson(...args) {
  return JSON.parse(cliOutput(...args, "--json"));
}

function listedFiles(...args) {
  return cliOutput(...args, "--list").trimEnd().split(/\r?\n/);
}

function successfulOutput({ status, stderr, stdout }) {
  equal(status, 0, stderr + stdout);
  return stdout;
}

function assertRejectedCli(args, error) {
  const { status, stderr, stdout } = runCli([...args, "--json"]);
  const input = JSON.stringify(args);
  equal(status, 1, input);
  match(stderr, error, input);
  equal(stdout, "");
}

function assertRejectedInputs(error, inputs) {
  for (const args of inputs) assertRejectedCli(args, error);
}

function shardsFor(total, platform, options) {
  return partitionTestFiles(inventoryFor(total, platform), total, platform, options);
}

function windowsLayout(weights) {
  return shardsFor(6, "win32", { blacksmithWindowsWeights: weights });
}

function assertRecordedLayout(total, platform, cohorts, maxLoadRatio, wallLimit) {
  const files = platform === "win32" ? historicalWindows : recordedInventory;
  const shards = partitionTestFiles(files, total, platform);
  equal(shards.length, total);
  equal(shards.flat().length, platform === "win32" ? 78 : 89);
  deepEqual(shards.flat().sort(), files);
  assertCohortsSeparated(shards, cohorts);
  const replayWeight = platform === "darwin" ? macosReplayWeight : estimatedDuration(platform, total);
  assertShardBalance(shards, replayWeight, maxLoadRatio, wallLimit, 0);
  return shards;
}

function assertInventory(shards, total, platform) {
  const files = inventoryFor(total, platform);
  deepEqual(shards, partitionTestFiles(files.toReversed(), total, platform));
  deepEqual(shards.flat().sort(), files, platform);
}

function estimatedDuration(platform, total) {
  return file => shardDuration(file, platform, total);
}

function shardIndex(shards, file) {
  return shards.findIndex(files => files.includes(file));
}

function assertSeparated(shards, cohort) {
  const placements = cohort.map(file => shardIndex(shards, file));
  ok(placements.every(index => index >= 0), `Missing hotspot: ${cohort.join(", ")}`);
  equal(new Set(placements).size, cohort.length, `Co-located hotspots: ${cohort.join(", ")}`);
}

function assertCohortsSeparated(shards, cohorts) {
  for (const cohort of cohorts) assertSeparated(shards, cohort);
}

function assertInvalidWindowsOptions(option, values, name, message) {
  const expected = { name, message: `${option} ${message}` };
  for (const [platform, total] of blacksmithLayouts) {
    for (const value of values) {
      throws(() => shardsFor(total, platform, { [option]: value }), expected);
    }
  }
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function max(values) {
  return Math.max(...values);
}

function positiveDuration(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function runFixtureCode(code, overrides) {
  const env = { ...process.env, ...overrides };
  delete env.NODE_TEST_CONTEXT;
  const runner = JSON.stringify(testUrl(runnerFile).href);
  return successfulOutput(runNode(["--input-type=module", "--eval",
    `const runner = await import(${runner}); ${code}`], env));
}

function runNode(args, env) {
  const result = spawnSync(process.execPath, args, { encoding: "utf8", env });
  if (result.error) throw result.error;
  return result;
}

function setFixtureEnv(t, name, value) {
  const previous = process.env[name];
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
  process.env[name] = value;
}

test("the npm test:shard script points to the shard CLI", () => {
  equal(packageManifest.scripts["test:shard"], "node scripts/test-shard.mjs");
});

for (const total of [1, 2, 3, 4, 6, 8]) {
  test(`partitioning into ${total} shard(s) covers the complete inventory exactly once`, () => {
    const shards = shardsFor(total);
    equal(shards.length, total);
    assertInventory(shards, total);
    for (const platform of ["linux", "darwin", "win32"]) {
      const assigned = shardsFor(total, platform);
      assertInventory(assigned, total, platform);
      ok(assigned.every(files => files.length > 0), platform);
    }

    for (const [index, filenames] of shards.entries()) {
      ok(filenames.length > 0);
      deepEqual(cliJson("--shard", `${index + 1}/${total}`, "--list"), filenames);
    }
  });

  test(`partitioning into ${total} shard(s) balances Windows and macOS duration estimates`, () => {
    function checkBalance(platform, files, duration) {
      const weights = files.map(duration);
      const lowerBound = Math.max(sum(weights) / total, max(weights));
      const loads = partitionTestFiles(files, total, platform).map(shard => sum(shard.map(duration)));
      ok(max(loads) <= 1.15 * lowerBound, `${platform} estimated loads: ${loads.join(", ")}`);
    }
    for (const platform of ["win32", "darwin"]) {
      const active = activeCalibration(calibration)[`${platform}/${total}`];
      const estimate = estimatedDuration(platform, total);
      if (active) {
        // Score the replay with historical medians and the live layout with its own spans.
        checkBalance(platform, recordedInventory, estimate);
        checkBalance(platform, inventory, file => active.provisionalMs?.[file] ?? active.spansMs[file]);
      } else {
        checkBalance(platform, inventoryFor(total, platform), estimate);
      }
    }
  });
}

const lineage = ["goal-first", "task-guided"].map(name => testFile("item55-pr-fix-lineage-" + name));
const [goalFirst, taskGuided] = lineage;
const directReview = testFiles("review-direct-receipts", "review-direct-runtime");
const [directReceipts, directRuntime] = directReview;
const [operations, briefs, supervisor] = testFiles(
  "delivery-operations", "delivery-operations-briefs", "delivery-operations-supervisor",
);
const supervisorRunner = testFile("delivery-operations-supervisor-runner");
const [lowTouch, protectedFinish, deliveryRuntime] = testFiles("low-touch-delivery", "protected-finish", "delivery-runtime");
const [readOnly, incremental] = testFiles("run-readonly-review", "review-incremental");
const [workflow, integration] = testFiles("operator-workflow", "openspec-integration");
const [gates, candidateReview, records] = testFiles(
  "gate-capture", "review-candidate", "record-io-containment",
);
const installation = testFile("local-profile-installation");
const [shardSuite, metadata, references] = testFiles("test-shard", "openspec-metadata", "openspec-references");
const documentation = testFile("documentation");
const candidateCheck = testFile("check-candidate");
const [finishCredits, retention, openspecDelivery] = testFiles(
  "item55-finish-credits", "evidence-retention", "openspec-delivery",
);
const [envProbe, portfolio] = testFiles("delivery-operations-env-probe", "delivery-operations-portfolio");
const calibratedSuites = [...splitFiles, operations, envProbe, portfolio, protectedFinish, ...lineage, readOnly];
const wave55Hotspots = [operations, supervisor, candidateReview, readOnly];
const wave48WindowsHotspots = [workflow, incremental, readOnly, taskGuided];
const hotspotNeighbors = {
  win32: [
    [deliveryRuntime, [briefs, protectedFinish, ...lineage]],
    [incremental, [integration, directReceipts]],
    [integration, [directReceipts]],
    [lowTouch, [workflow, taskGuided, readOnly, protectedFinish, briefs, goalFirst, integration]],
  ],
  darwin: [
    [briefs, [supervisor]],
    [directRuntime, lineage],
    [deliveryRuntime, [incremental, taskGuided]],
    [lowTouch, [workflow]],
    [protectedFinish, directReview],
    [candidateReview, [operations, supervisor, readOnly]],
    [readOnly, [incremental, lowTouch, directReceipts, taskGuided]],
  ],
};
const tailCohorts = {
  win32: [
    [briefs, integration],
    [protectedFinish, lowTouch, directReceipts],
    // Waves 22, 23 and 25.
    [briefs, directRuntime],
    [lowTouch, supervisor],
    [briefs, directReceipts, operations],
    [deliveryRuntime, supervisor],
    [briefs, taskGuided],
    [briefs, gates],
    // Wave 41, PR #428 jobs 8/8 and 6/8.
    [briefs, incremental, candidateReview, documentation],
    [readOnly, supervisor, directReceipts],
    // Wave 42.
    [protectedFinish, supervisor, incremental],
    [lowTouch, deliveryRuntime],
    // Wave 43.
    [readOnly, goalFirst],
    [integration, supervisor, operations],
    [deliveryRuntime, operations],
    [taskGuided, documentation],
  ],
  darwin: [
    [directRuntime, deliveryRuntime],
    [lowTouch, taskGuided],
    // Waves 23 and 25.
    [directRuntime, lowTouch],
    [incremental, protectedFinish],
    [incremental, lowTouch],
    [incremental, briefs],
    // Wave 41, PR #428 job 1/4.
    [lowTouch, directReceipts, goalFirst],
    // Wave 42.
    [workflow, directReceipts],
    // Wave 43.
    [protectedFinish, lowTouch],
    [protectedFinish, taskGuided],
    [readOnly, workflow],
  ],
};

// Assign the heaviest remaining work to the lightest lane, breaking ties by lane order.
function scheduleLanes(weights, count) {
  const lanes = Array(count).fill(0);
  for (const weight of weights.toSorted((a, b) => b - a)) {
    lanes[lanes.indexOf(Math.min(...lanes))] += weight;
  }
  return lanes;
}

function shardLoads(shards, weightOf) {
  return shards.map(files => {
    const [left, right] = scheduleLanes(files.map(weightOf), 2);
    return { sum: left + right, peak: Math.max(left, right) };
  });
}

function assertShardBalance(shards, weightOf, maxLoadRatio, wallLimit, minHeadroom) {
  ok(shards.every(files => files.length >= 5), `File counts: ${shards.map(files => files.length).join(", ")}`);
  const loads = shardLoads(shards, weightOf);
  const totals = loads.map(load => load.sum);
  ok(max(totals) <= maxLoadRatio * Math.min(...totals), `Estimated loads in ms: ${totals.join(", ")}`);
  const peak = max(loads.map(load => load.peak));
  ok(peak <= wallLimit * (1 - minHeadroom),
    `Estimated peak of ${peak} ms leaves less than ${minHeadroom * 100}% headroom under ${wallLimit} ms`);
}

function replayLoads(shards, runs, spansMs) {
  return runs.map((run, index) => [run, shardLoads(shards, file => promoted.has(file) ? 0 : spansMs[file][index])]);
}

test("macOS replay respects separation and colocation on both sides of an improving swap", () => {
  const setup = testFile("agent-setup");
  const preflight = testFile("delivery-preflight");
  const original = [[candidateCheck, setup], [documentation, preflight]];
  const replay = (separate, together) => {
    const bins = original.map(files => ({ files: [...files] }));
    balanceMacosReplay(bins, separate, together);
    return bins.map(bin => bin.files);
  };
  const improved = [[documentation, setup], [candidateCheck, preflight]];
  deepEqual(replay([], []), improved);
  deepEqual(replay([[candidateCheck, documentation]], []), improved);
  for (const pair of improved) deepEqual(replay([pair], []), original);
  for (const pair of original) deepEqual(replay([], [pair]), original);
});

test("the two-shard Blacksmith macOS layout covers the full inventory and keeps hotspot pairs apart", () => {
  const cohorts = [lineage, directReview, [protectedFinish, lowTouch], [operations, supervisor], briefsFiles];
  assertRecordedLayout(2, "darwin", cohorts, 1.005, 125_000);
  const live = shardsFor(2, "darwin");
  assertCohortsSeparated(live, cohorts);
  // New suites trigger duration-based placement using the refreshed spans.
  const active = activeCalibration(calibration)["darwin/2"];
  const spansMs = { ...active.spansMs, ...active.provisionalMs };
  const loads = live.map(files => sum(files.map(file => spansMs[file] ?? shardDuration(file, "darwin", 2))));
  ok(max(loads) <= 1.005 * Math.min(...loads), loads.join(", "));
});

test("live macOS shards separate incremental and candidate review even with a new suite", () => {
  for (const files of [inventory, [...inventory, runnerFile]]) {
    const shards = partitionTestFiles(files, 2, "darwin");
    assertSeparated(shards, testFiles("review-incremental", "review-candidate"));
    deepEqual(shards.flat().sort(), files.toSorted());
    deepEqual(partitionTestFiles(files.toReversed(), 2, "darwin"), shards);
  }
});

test("macOS run 53251720752 attempt 2 detects the old tail and bounds the revised layout", () => {
  const { replay } = blacksmithMacos;
  const { jobs, workerMs, testMs } = replay;
  const original = jobs.map(Object.keys);
  const spans = Object.assign({}, ...jobs);
  deepEqual(original.map(files => files.length), [47, 48]);
  deepEqual(original.flat().sort(), inventory);
  ok(Object.values(spans).every(positiveDuration));
  deepEqual(Object.keys(workerMs).sort(), inventory.filter(file => fixtureWorkerCount(file, "darwin", 6) > 1));
  for (const [file, workers] of Object.entries(workerMs)) {
    equal(workers.length, fixtureWorkerCount(file, "darwin", 6), file);
    ok(workers.every(ms => positiveDuration(ms) && ms <= spans[file]), file);
  }
  equal(createHash("sha256").update(JSON.stringify(replay)).digest("hex"),
    "42d45cd9b2dac2c3b4a81bda8b5ad0ac3d4aceec264d746704b4ab585b381c0b");
  deepEqual(testMs, [279_000, 245_000]);
  deepEqual(replay.wallMs.map((ms, i) => ms - testMs[i]), [12_000, 12_000]);
  for (const file of testFiles("review-incremental", "review-candidate")) ok(original[0].includes(file));

  // Independently replay the native queue. A split file's span includes
  // overlapping workers and time spent waiting for later workers to start.
  const project = files => {
    const lanes = Array(6).fill(0);
    for (const { name, shard, count } of shardedFixtureJobs(files, "darwin", 6)) {
      lanes.sort((a, b) => a - b);
      lanes[0] += count === 1 ? spans[name] : workerMs[name][shard];
    }
    return max(lanes);
  };
  const gap = ([a, b]) => Math.abs(a - b);
  const baseline = original.map(project);
  const residuals = baseline.map((ms, i) => ms - testMs[i]);
  const report = "macOS baseline residuals (predicted - observed): " +
    residuals.map((ms, i) => `${i + 1}/2 ${ms >= 0 ? "+" : ""}${ms / 1000}s`).join(", ");
  ok(residuals.every(ms => Math.abs(ms) <= 25_000) && max(baseline) >= 248_000 && gap(baseline) > 20_000,
    report + "; projection withheld");
  const revised = shardsFor(2, "darwin").map(project);
  console.log(report, "projected ms", revised, "peak", max(revised), "gap", gap(revised));
  ok(max(revised) < 248_000 && gap(revised) <= 20_000, revised.join(", "));
});

const measuredRun = calibration.blacksmithRun52749950330;

const windowsComparison = {
  originalHash: "3d67854c0a9e8adbed007c6636cff0595bbdf00ac5dc08dbaf6250524e38c73b",
  runner: "blacksmith-4vcpu-windows-2025",
  wallSeconds: [390, 265, 1018, 601, 364, 417, 469, 353, 431, 327, 244, 252],
  before: [449_604, 424_871, 1_061_439, 570_484, 365_514, 391_350, 440_568, 373_766, 404_866, 407_231, 381_738, 344_851],
  after: [449_604, 424_871, 976_825, 570_484, 367_427, 391_350, 440_568, 402_955, 404_866, 439_263, 381_738, 366_331],
  peaks: [1_061_439, 976_825],
  moves: [
    ["agent-setup.test.mjs", 3, 12],
    ["agy-implementer.test.mjs", 3, 12],
    ["bounded-worker.test.mjs", 3, 12],
    ["evidence-retention.test.mjs", 3, 5],
    ["implementer-observations.test.mjs", 3, 12],
    ["intent-driven-adr.test.mjs", 3, 10],
    ["native-test-scheduling.test.mjs", 3, 12],
    ["openspec-metadata.test.mjs", 10, 12],
    ["pr-watch.test.mjs", 3, 12],
    ["protected-finish.test.mjs", 3, 8],
    ["run-readonly-review.test.mjs", 8, 3],
  ],
};

const macosComparison = {
  originalHash: "a90375b33959d9135f5971788cb25cbb6c5c743c524bb179d6664eceb141d11e",
  runner: "blacksmith-6vcpu-macos-latest",
  wallSeconds: [359, 265],
  before: [749_237, 671_398],
  after: [741_384, 679_251],
  peaks: [749_237, 741_384],
  moves: [
    ["ci-supply-chain.test.mjs", 1, 2],
    ["delivery-status.test.mjs", 1, 2],
    ["external-verification.test.mjs", 2, 1],
    ["generator-safety.test.mjs", 2, 1],
    ["herdr-lifecycle-watch.test.mjs", 2, 1],
    ["herdr-selection.test.mjs", 2, 1],
    ["implementer-observations.test.mjs", 2, 1],
    ["implementer-sandbox.test.mjs", 2, 1],
    ["openspec-naming.test.mjs", 2, 1],
    ["openspec-policy.test.mjs", 2, 1],
    ["pr-watch-snapshot.test.mjs", 1, 2],
    ["publishing.test.mjs", 1, 2],
    ["record-io-containment.test.mjs", 1, 2],
    ["release-notes.test.mjs", 1, 2],
    ["skills.test.mjs", 1, 2],
    ["worker-handoff.test.mjs", 1, 2],
  ],
};

test("fully measured tick layouts seed rounded weights without provisionalMs", () => {
  // Change only the child's JSON module before the scheduler reads it at import.
  const output = runFixtureCode(`
    import weights from "${testUrl("../scripts/shard-weights.json")}" with { type: "json" };
    const ticks = ${JSON.stringify(ticks)};
    for (const layout of ["win32/12", "darwin/2"]) {
      const row = weights.calibration.blacksmithActive[layout];
      delete row.provisionalMs;
      for (const [i, file] of ticks.entries()) row.spansMs[file] = 1001 + i * 100;
    }
    const { estimateShardFileDuration } = await import("${testUrl("../scripts/test-shard.mjs")}");
    console.log(JSON.stringify([["win32", 12], ["darwin", 2]].map(([platform, total]) =>
      ticks.map(file => estimateShardFileDuration(file, platform, total)))));
  `);
  deepEqual(JSON.parse(output), [[1100, 1200, 1300, 1400, 1500, 1600], [1100, 1200, 1300, 1400, 1500, 1600]]);
});

test("tick child mode rejects missing and empty names without registering parent tests", () => {
  const code = `
    import { tickCases } from "${testUrl("./wave-train-runner-tick-helpers.mjs")}";
    const suite = tickCases(() => { throw Error("unexpected test registration"); }, import.meta.url);
    suite.test("parent", () => {});
    suite.isolated("known", () => {});
    suite.runIsolated();
  `;
  for (const args of [[], [""]]) {
    const result = runNode([
      "--input-type=module", "--eval", code, "--", fileURLToPath(testUrl(ticks[0])), "--tick-case", ...args,
    ]);
    equal(result.status, 1, result.stderr);
    match(result.stderr, /Missing or unknown tick case/);
  }
});

test("active placement uses the complete PR #1279 snapshot without historical fallback", () => {
  equal(inventory.length, 95);
  equal(recordedInventory.length, 89);
  const active = activeCalibration(calibration);
  equal(active.run, "52972684484");
  equal(active.commit, "e34c6ed0573fa3b4a49a0e143716be6373970c04");
  equal(active.attempt, 1);
  equal(active.ubuntuJobId, 164012342202);
  equal(new Set([active.ubuntuJobId, ...active["win32/12"].jobIds, ...active["darwin/2"].jobIds]).size, 15);
  throws(() => activeCalibration({}), /Missing active Blacksmith run/);
  // Pin the shard-ordered job IDs together with all measured spans.
  const digests = {
    "win32/12": "b4b611e7701ba17778a58332dc087044c4bfd54b4141f329128310bea39668b9",
    "darwin/2": "59b317b4686b5f85f92567989665b3167a581c0fa1f25c80cf80de78e1013cde",
  };
  for (const [layout, dispatch, observed] of [
    ["win32/12", 33321, [205059, 138775, 120884, 176447, 181863, 174997]],
    ["darwin/2", 6678, [7621, 1947, 11617, 8906, 2889, 9257]],
  ]) {
    const [platform, total] = layout.split("/");
    const { spansMs: costs, jobIds, previousTickMs, provisionalMs } = active[layout];
    equal(jobIds.length, Number(total));
    equal(previousTickMs, undefined);
    equal(provisionalMs, undefined);
    deepEqual(Object.keys(costs).sort(), inventory);
    const snapshot = JSON.stringify([jobIds, inventory.map(file => [file, costs[file]])]);
    equal(createHash("sha256").update(snapshot).digest("hex"), digests[layout]);
    equal(costs[dispatchSuite], dispatch);
    deepEqual(ticks.map(file => costs[file]), observed);
    ok(Object.values(costs).every(positiveDuration));
    for (const file of ticks) {
      equal(shardDuration(file, platform, Number(total)), Math.ceil(costs[file] / 100) * 100);
      equal(shardWeights[platform][file], 100);
    }
    const windows = platform === "win32";
    for (const files of shardsFor(Number(total), platform)) {
      const lanes = scheduleLanes(files.map(file => costs[file]), windows ? 2 : 3);
      ok(max(lanes) <= (windows ? 226_000 : 225_000), layout + " peak " + max(lanes));
      if (windows && files.some(file => ticks.includes(file))) {
        const limit = files.includes(settlement) ? 15_000 : 45_000;
        for (const file of files) ok(ticks.includes(file) || costs[file] < limit, file);
      }
    }
  }
});

test("Windows tick companion limits exclude the exact boundary even with a partial inventory", () => {
  const output = runFixtureCode(`
    import weights from "${testUrl("../scripts/shard-weights.json")}" with { type: "json" };
    const ticks = ${JSON.stringify(ticks)};
    const { spansMs } = weights.calibration.blacksmithActive["win32/12"];
    const heavy = Array.from({ length: 11 }, (_, index) => "heavy-" + index + ".test.mjs");
    for (const file of heavy) spansMs[file] = 240000;
    const { partitionTestFiles } = await import("${testUrl("../scripts/test-shard.mjs")}");
    const results = ticks.map(tick => {
      const limit = tick === "${settlement}" ? 15000 : 45000;
      return [limit - 1, limit].map(ms => {
        spansMs["probe.test.mjs"] = ms;
        const shards = partitionTestFiles([tick, ...heavy, "probe.test.mjs"], 12, "win32");
        return shards.find(group => group.includes("probe.test.mjs")).includes(tick);
      });
    });
    console.log(JSON.stringify(results));
  `);
  deepEqual(JSON.parse(output), ticks.map(() => [true, false]));
});

test("current layouts cover every suite exactly once in either discovery order", () => {
  for (const [platform, total] of [["linux", 1], ["win32", 6], ["win32", 8], ["win32", 12], ["darwin", 2], ["darwin", 4]]) {
    const live = partitionTestFiles(inventory, total, platform);
    equal(live.length, total);
    deepEqual(live.flat().sort(), inventory);
    equal(live.filter(files => files.includes(dispatchSuite)).length, 1);
    deepEqual(partitionTestFiles(inventory.toReversed(), total, platform), live);
  }
});

test("PR #1266 placement preserves the bundled replay", () => {
  const active = calibration.blacksmithRun52834254255;
  equal(active.run, "52834254255");
  equal(active.refreshRun, "52861165436");
  for (const [platform, total, digest, wall, refreshed, loads] of [
    ["win32", 12, "53841c225d879de4af3e2aa087ac52dc8a7289116719e8e814ce9c95851e82db",
      [116, 306, 923, 86, 244, 72, 101, 132, 52, 387, 147, 238],
      [24310, 3425, 26368, 2247, 16102, 576942],
      [323870, 347574, 347604, 63225, 322085, 44192, 73393, 234251, 600850, 349466, 322042, 347338]],
    ["darwin", 2, "cb0dcf0f0c91e45ddf9d2332a1049e208ba40675f64b8ac6fc0ef641fe3f06f5",
      [254, 214], [7263, 2551, 10313, 944, 3061, 17445], [570450, 570451]],
  ]) {
    const { shards, spansMs, refreshJobIds, bundledDocumentationMs, wallSeconds } = active[`${platform}/${total}`];
    deepEqual(shards.flat().sort(), bundled);
    deepEqual(Object.keys(spansMs).sort(), recordedInventory);
    const original = { ...spansMs, [documentation]: bundledDocumentationMs };
    for (const name of promoted) delete original[name];
    equal(createHash("sha256").update(JSON.stringify(original)).digest("hex"), digest);
    deepEqual(wallSeconds, wall);
    const suites = [documentation, ...promoted];
    deepEqual(new Set(Object.keys(refreshJobIds)), new Set(suites));
    deepEqual(suites.map(name => spansMs[name]), refreshed);
    const current = partitionTestFiles(recordedInventory, total, platform);
    deepEqual(current.flat().sort(), recordedInventory);
    const load = files => sum(files.map(file => spansMs[file]));
    const refined = current.map(load);
    if (platform === "win32") {
      assertSeparated(current, suites);
      const tick = testFile("wave-train-runner-tick");
      assertSeparated(current, [tick, supervisor, testFile("delivery-operations-supervisor-runner-preclaim")]);
      // Tick alone exceeds the initial peak. Check refinement of the remaining jobs.
      const initialPeak = max(shards.map(load));
      equal(initialPeak, 536636);
      ok(max(current.map(files => load(files.filter(file => file !== tick)))) < initialPeak);
    }
    for (const files of current) deepEqual(files, files.toSorted());
    deepEqual(refined, loads);
  }
});

test("historical Blacksmith placement uses complete measured spans and improves both original layouts", () => {
  equal(measuredRun.run, "52749950330");
  for (const [platform, total, digest] of [
    ["win32", 12, "ebc1f0e909cf109348c2f31365889e9cad4be940483ccfaf6b4976b9a219bcb2"],
    ["darwin", 2, "fea3bf6dfdbcff9143827e13aa7d10aa4bebb9d4aae328f460a3b4e991f3be19"],
  ]) {
    const { shards: original, spansMs } = measuredRun[`${platform}/${total}`];
    deepEqual(Object.keys(spansMs).sort(), bundled);
    deepEqual(original.flat().sort(), bundled);
    equal(createHash("sha256").update(JSON.stringify(spansMs, bundled)).digest("hex"), digest);
    const shards = partitionTestFiles(bundled, total, platform);
    deepEqual(shards.flat().sort(), bundled);
    const loads = groups => groups.map(files => sum(files.map(file => spansMs[file])));
    const before = loads(original);
    const after = loads(shards);
    const expected = platform === "win32" ? windowsComparison : macosComparison;
    equal(createHash("sha256").update(JSON.stringify(original)).digest("hex"), expected.originalHash);
    equal(measuredRun[`${platform}/${total}`].runner, expected.runner);
    deepEqual(measuredRun[`${platform}/${total}`].wallSeconds, expected.wallSeconds);
    deepEqual(before, expected.before);
    deepEqual(after, expected.after);
    deepEqual([max(before), max(after)], expected.peaks);
    const moves = bundled.map(file => [file, shardIndex(original, file) + 1, shardIndex(shards, file) + 1])
      .filter(([, from, to]) => from !== to);
    deepEqual(moves, expected.moves);
    if (platform === "win32") {
      const companions = shards[shardIndex(shards, documentation)].filter(file => file !== documentation);
      ok(companions.length < 12);
      ok(sum(companions.map(file => spansMs[file])) < 249_629);
      ok(after[2] < 1_061_439 && max(after) <= max(before));
    } else {
      ok(Math.abs(after[0] - after[1]) < 77_839);
    }
  }
});

test("twelve Blacksmith Windows shards separate split suites and bound recorded work", () => {
  const shards = partitionTestFiles(recordedInventory, 12, "win32");
  equal(shards.length, 12);
  deepEqual(shards.flat().sort(), recordedInventory);
  const cohorts = [
    lineage, directReview, wave55Hotspots, wave48WindowsHotspots,
    [lowTouch, workflow], [protectedFinish, deliveryRuntime, lowTouch, readOnly],
  ];
  const evaluation = testFile("delivery-operations-supervisor-evaluation");
  const preclaim = testFile("delivery-operations-supervisor-runner-preclaim");
  cohorts.push(
    [supervisorRunner, candidateReview], [evaluation, deliveryRuntime],
    [briefsFiles[1], protectedFinish], [preclaim, directRuntime],
  );
  const live = shardsFor(12, "win32");
  assertCohortsSeparated(shards, [...cohorts, [...splitFiles, goalFirst, lowTouch, integration]]);
  assertCohortsSeparated(live, [...cohorts, supervisorFiles, [...briefsFiles, goalFirst, lowTouch, integration]]);
  assertSeparated(live, [...ticks, supervisor, preclaim]);
  assertSeparated(live, [operations, protectedFinish]);
  assertSeparated(live, [protectedFinish, candidateReview, goalFirst]);
  ok(live[0].includes(settlement));
  const active = activeCalibration(calibration)["win32/12"];
  const costs = { ...active.spansMs, ...active.provisionalMs };
  const partial = inventory.filter(file => file !== testFile("delivery-operations-supervisor-runner-recovery"));
  const reduced = partitionTestFiles(partial, 12, "win32");
  deepEqual(reduced.flat().sort(), partial);
  assertSeparated(reduced, [protectedFinish, deliveryRuntime, lowTouch, readOnly]);
  const tickJobs = live.filter(files => files.some(file => ticks.includes(file)));
  const otherJobs = live.filter(files => !tickJobs.includes(files));
  equal(tickJobs.length, 6);
  equal(otherJobs.length, 6);
  const companions = live[0].filter(file => file !== settlement);
  ok(sum(companions.map(file => costs[file])) < 15_000);
  const predicted = tickJobs.filter(files => !files.includes(settlement))
    .map(files => sum(files.map(file => costs[file])));
  ok(max(predicted) <= 1.005 * Math.min(...predicted), predicted.join(", "));
  const peaks = otherJobs.map(files => max(scheduleLanes(files.map(file => costs[file]), 2)));
  assertSeparated(live, [taskGuided, protectedFinish, portfolio]);
  assertSeparated(live, [operations, taskGuided, protectedFinish]);
  const sums = otherJobs.map(files => sum(files.map(file => costs[file])));
  for (const [index, total] of sums.entries()) {
    const shard = index + 7;
    const [minSum, maxSum, peakLimit] = shard === 8 ? [380_000, 395_000, 200_000]
      : shard === 9 || shard === 10 ? [390_000, 415_000, 210_000]
      : [430_000, 445_000, 226_000];
    ok(total >= minSum && total <= maxSum, shard + "/12 sum " + total);
    ok(peaks[index] <= peakLimit, shard + "/12 peak " + peaks[index]);
  }
  equal(shardIndex(live, operations), 7);
  equal(shardIndex(live, taskGuided), 9);
  const heavy = Object.keys(active.spansMs).filter(file => !ticks.includes(file) && costs[file] >= 45_000);
  for (const file of heavy) ok(otherJobs.some(files => files.includes(file)), file);
  assertSeparated(live, heavy.toSorted((a, b) => costs[b] - costs[a]).slice(0, 6));
  const anchors = [
    supervisorRunner, integration, goalFirst, supervisor, testFile("delivery-operations-supervisor-runner-recovery"),
    preclaim, testFile("delivery-operations-supervisor-runner-boundary"), evaluation,
    testFile("delivery-operations-supervisor-lifecycle"), lowTouch, ...briefsFiles,
  ];
  // Only historical replay can put all twelve anchors on distinct shards.
  deepEqual(anchors.map(file => shardIndex(shards, file)), Array.from({ length: 12 }, (_, i) => i));
  const { spansMs } = calibration.blacksmithWindowsRun52506583519;
  deepEqual(Object.keys(spansMs).sort(), bundled);
  equal(createHash("sha256").update(JSON.stringify(spansMs)).digest("hex"),
    "cdd205576cb7cd6b0bb727761cd78fba14339bd302e3b587c8c076c3de2b05bc");
  deepEqual(windowsPlacementMs, spansMs);
  equal(max(fixtureShards[supervisorRunner]), 360_966);
  for (const file of supervisorFiles) {
    equal(windowsPlacementMs[file], spansMs[file], file);
    equal(max(fixtureShards[file]), windowsPlacementMs[file], file);
  }

  const loads = shards.map(files => sum(files.filter(file => !promoted.has(file)).map(file => windowsPlacementMs[file])));
  equal(max(loads), 511_239);
  equal(loads[5], spansMs[preclaim]);
  const remaining = [];
  for (const [index, anchor] of anchors.entries()) {
    if (spansMs[anchor] >= 488_000) {
      ok(loads[index] - spansMs[anchor] <= 2_500, anchor);
    } else {
      remaining.push(loads[index]);
    }
  }
  equal(remaining.length, 8);
  ok(max(remaining) < 485_000, remaining.join(", "));
  ok(max(remaining) <= 1.35 * Math.min(...remaining), remaining.join(", "));

  const observed = calibration.blacksmithWindowsTwelve;
  deepEqual(observed.runs, ["52266799586", "52274185213"]);
  equal(observed.runner, "blacksmith-4vcpu-windows-2025");
  const baseline = observed.shards.map(shard => shard.files);
  equal(createHash("sha256").update(JSON.stringify(baseline)).digest("hex"),
    "f6803eb7a7e64e4ee1bc3367fb418ba363d156e1bdbf1ab3533c041050694414");
  deepEqual(observed.shards.map(({ spansMs, wallSeconds }) => [...spansMs, ...wallSeconds]), [
    [259302, 252289, 283, 280], [202442, 185867, 229, 214], [168031, 170076, 201, 198],
    [211811, 166396, 243, 195], [207443, 176788, 239, 204], [198820, 186636, 226, 213],
    [257293, 253261, 285, 283], [339880, 287902, 369, 310], [208091, 189083, 236, 219],
    [141249, 156452, 170, 187], [202750, 219356, 233, 247], [182876, 185291, 215, 209],
  ]);
  const placement = calibration.blacksmithWindowsPlacement;
  deepEqual(placement.runs, ["52442292922", "52399320030"]);
  equal(createHash("sha256").update(JSON.stringify(placement.shards)).digest("hex"),
    "34ec6caf78eb578b01a225ea550ebc231979c47b57cfbf339172dcf440bd54bf");
  // Freeze the non-test residuals from the latest run independently of
  // placement so reshuffling files cannot change the baseline.
  const overhead = [26_362, 27_511, 32_271, 28_642, 24_300, 26_767, 26_975, 27_432, 25_197, 26_649, 25_716, 27_187];
  const original = placement.shards.map(({ filesMs, spansMs, wallSeconds }, index) => {
    const files = Object.keys(filesMs);
    ok(files.includes(anchors[index]));
    for (const [file, spans] of Object.entries(filesMs)) {
      equal(spans.length, 2);
      ok(spans.every(positiveDuration));
    }
    // File spans overlap. The original job includes setup and build time
    // outside the measured shard interval.
    for (const [i, elapsed] of spansMs.entries()) {
      const times = Object.values(filesMs).map(pair => pair[i]);
      ok(max(times) <= elapsed && elapsed <= sum(times) + 1_000);
      ok(elapsed < wallSeconds[i] * 1_000);
    }
    equal(spansMs[0] + overhead[index], wallSeconds[0] * 1_000);
    return files;
  });
  deepEqual(original.flat().sort(), bundled);
  deepEqual(placement.shards.map(({ spansMs }, i) => spansMs[0] + overhead[i]),
    [451_000, 255_000, 199_000, 393_000, 325_000, 904_000, 518_000, 237_000, 563_000, 216_000, 212_000, 215_000]);
});

test("run 52464123191 replays the historical policy and runner weights", () => {
  const placement = calibration.blacksmithWindowsPlacement;
  equal(calibration.pipelinePolicy.run, "52464123191");
  const { fixtureDurationsMs, supervisorWork, runnerLanesMs } = calibration.pipelinePolicy.snapshot;
  equal(supervisorWork, 2_919_951);
  equal(placement.fixtureWorkMs, 7_379_731);
  const historicalSupervisorWork = 2_730_057;
  const rate = placement.fixtureWorkMs / historicalSupervisorWork;
  const { policyMs, heartbeatMs, runnerMs, tapMs, wallSeconds, caseMs } = calibration.pipelinePolicy;
  const heartbeat = "Supervisor heartbeat wiring preserves authority and requires comparable ROI evidence";
  equal(fixtureDurationsMs[heartbeat], Math.round((heartbeatMs - policyMs) / rate));
  equal(caseMs.length, 15);
  equal(policyMs - sum(caseMs), 500);
  const policyWeights = Object.entries(fixtureDurationsMs)
    .filter(([name]) => name.startsWith("pipeline policy: "));
  const normalized = [sum(caseMs.slice(0, 5)), ...caseMs.slice(5)].map(ms => Math.round(ms / rate));
  const residual = Math.round(policyMs / rate) - sum(normalized);
  equal(residual, 184);
  deepEqual(policyWeights, policyGroups.map(([title], index) => [
    title, normalized[index] + (title === "pipeline policy: pinned checks and correction" ? residual : 0),
  ]));
  const fixtureWorkMs = Math.round(placement.fixtureWorkMs - 7 * rate + policyMs);
  equal(fixtureWorkMs, 7_893_036);
  equal(supervisorWork, historicalSupervisorWork - 7 + Math.round(policyMs / rate) + fixtureDurationsMs[heartbeat]);

  // Replay the old runner before the 7 ms heartbeat and final 1 ms fixture.
  // The actual lane was the lightest. The busiest gives a conservative upper bound.
  const runnerNames = discoverFixtureNames([supervisorRunner]);
  const previous = runnerNames.filter(name => !name.startsWith("pipeline policy: "));
  equal(previous.length, 15);
  const lanes = scheduleLanes(previous.map(name => fixtureDurationsMs[name]).filter(ms => ms > 7), 4);
  deepEqual(lanes, runnerLanesMs);
  deepEqual(runnerLanesMs, [91_689, 91_324, 93_835, 90_430]);
  const stacked = lanes.map(ms => Math.round(ms * rate) + policyMs);
  ok(Math.min(...stacked) <= runnerMs && runnerMs <= max(stacked));
  ok(max(Object.values(calibration.pipelinePolicy.companionsMs)) < runnerMs);
  equal(tapMs - runnerMs, 35);
  equal(wallSeconds * 1_000 - tapMs, 26_045);
});

test("six Blacksmith Windows shards cover the pinned inventory and keep hotspot cohorts apart", () => {
  const finishNeighbors = [deliveryRuntime, taskGuided, "implementer-runtime.test.mjs", gates];
  const lowTouchNeighbors = [candidateReview, operations, "openspec-orchestration-core.test.mjs"];
  const shards = assertRecordedLayout(6, "win32", [
    [briefs, supervisor],
    [protectedFinish, lowTouch, readOnly], // Wave 69
    [taskGuided, briefs, "worktree-lifecycle.test.mjs", "review-git-safety.test.mjs"], // Wave 71
    wave55Hotspots, wave48WindowsHotspots, directReview, lineage,
    ...finishNeighbors.map(file => [protectedFinish, file]),
    ...lowTouchNeighbors.map(file => [lowTouch, file]),
    [taskGuided, installation],
    [supervisor, finishCredits], [supervisor, candidateCheck], [goalFirst, gates],
  ], 1.03, 90_000);
  const work = shards.map(files => sum(files.map(estimatedDuration("win32", 6))));
  ok(max(work) <= 176_800, `Median-weight summed work in ms: ${work.join(", ")}`);
});

for (const [platform, total] of [["win32", 6], ["win32", 12], ["win32", 8], ["darwin", 2], ["darwin", 4]]) {
  test(`${platform}/${total} separates Supervisor suites in full and partial inventories`, () => {
    const full = inventoryFor(total, platform);
    for (const files of [full, full.filter(file => file !== retention)]) {
      const shards = partitionTestFiles(files, total, platform);
      assertSeparated(shards, [supervisor, supervisorRunner]);
      deepEqual(shards.flat().sort(), files);
      if (files === full && platform === "win32" && total === 6) {
        // The Supervisor job-overhead replays use these zero-based positions.
        equal(shardIndex(shards, supervisor), 2);
        equal(shardIndex(shards, supervisorRunner), 4);
      }
    }
  });
}

test("Blacksmith Windows bounds the six shard sums and spread on run 52139924260", () => {
  const { spansMs } = shardWeights.calibration.blacksmithWindowsReplay52139924260;
  const files = Object.keys(spansMs).sort();
  equal(files.length, 77);
  for (const file of files) ok(inventory.includes(file), `Missing replay file: ${file}`);
  ok(Object.values(spansMs).every(positiveDuration));
  equal(sum(Object.values(spansMs)), 1_772_428);
  const shards = partitionTestFiles(files, 6, "win32");
  const loads = shards.map(shard => sum(shard.map(file => spansMs[file])));
  ok(max(loads) <= 375_000, `Worst shard exceeds 375 s: ${loads.join(", ")} ms`);
  ok(max(loads) - Math.min(...loads) <= 140_000, `Spread exceeds 140 s: ${loads.join(", ")} ms`);
});

test("Blacksmith Windows separates briefs and supervisor without the full seed inventory", () => {
  const files = historicalWindows.filter(file => file !== retention);
  const shards = partitionTestFiles(files, 6, "win32");
  assertSeparated(shards, [briefs, supervisor]);
  deepEqual(shards.flat().sort(), files);
  deepEqual(partitionTestFiles(files.toReversed(), 6, "win32"), shards);
});

test("Blacksmith Windows pins suite placements and caps load on shards 4 and 6", () => {
  const shards = windowsLayout();
  for (const [placement, group, expected, ...files] of [
    ["on shard 1/6", shards[0], true, retention, directReceipts],
    ["on shard 2/6", shards[1], true, taskGuided, openspecDelivery],
    ["on shard 5/6", shards[4], true, shardSuite],
    ["on shards 1–3", shards.slice(0, 3).flat(), true, candidateCheck, gates],
    ["outside shard 4/6", shards[3], false, finishCredits, "implementer-claims.test.mjs", installation],
  ]) {
    for (const file of files) equal(group.includes(file), expected, `${file} should run ${placement}`);
  }
  const loads = shardLoads(shards, estimatedDuration("win32", 6));
  for (const [metric, label, absoluteCap] of [
    ["sum", "median-weight sum", 175_500],
    ["peak", "median-weight two-lane peak", 88_500],
  ]) {
    const values = loads.map(load => load[metric]);
    const ordered = values.toSorted((a, b) => a - b);
    const bounds = [
      ["absolute cap", absoluteCap],
      ["101% of the mean", 1.01 * (sum(values) / values.length)],
      ["101% of the median", 1.01 * ((ordered[2] + ordered[3]) / 2)],
      ["101% of the other shards' maximum", 1.01 * max([...values.slice(0, 3), values[4]])],
    ];
    for (const index of [3, 5]) {
      for (const [bound, cap] of bounds) {
        ok(values[index] <= cap, `Shard ${index + 1}/6 ${label}: ${values[index]} ms exceeds ${bound} (${cap} ms)`);
      }
    }
  }
  // Pin Wave 82-A static weights. Live times include runner overhead and contention.
  ok(loads[5].sum <= 171_800, `Shard 6/6 median-weight sum: ${loads[5].sum} ms`);
  ok(loads[5].peak <= 85_900, `Shard 6/6 median-weight two-lane peak: ${loads[5].peak} ms`);
});

test("the Blacksmith Windows scheduling suite stays on shard 5 as light weights change the layout", () => {
  const { weightsMs } = blacksmithWindows;
  const liveWeights = structuredClone(weightsMs);
  const originalWeights = new Map(historicalWindows.map(file => [file, shardDuration(file, "win32", 6)]));
  const baseline = windowsLayout();
  for (const [file, delta] of [
    [records, -250],
    ["bounded-worker.test.mjs", 250],
    [installation, -1_000],
    [retention, 1_000],
    ["agent-setup.test.mjs", -2_500],
    ["publishing.test.mjs", 2_500],
  ]) {
    const weights = new Map(originalWeights);
    weights.set(file, originalWeights.get(file) + delta);
    const shards = windowsLayout(weights);
    const context = `Changing ${file} by ${delta} ms`;
    notDeepEqual(shards, baseline, `${context} should change the layout`);
    assertSeparated(shards, [briefs, supervisor]);
    deepEqual(shards.flat().sort(), historicalWindows, `${context} should preserve coverage`);
    ok(shards[4].includes(shardSuite), `${context} moved the scheduling suite`);
  }
  deepEqual(weightsMs, liveWeights);
  for (const [file, weight] of originalWeights) equal(shardDuration(file, "win32", 6), weight);
  deepEqual(windowsLayout(), baseline);
});

test("win32/6 uses split weights and replay spans for the recorded inventory", () => {
  const shards = partitionTestFiles(recordedInventory, 6, "win32");
  deepEqual(shards.flat().sort(), recordedInventory);
  equal(createHash("sha256").update(JSON.stringify(shards)).digest("hex"),
    "68be81a642c875dea583ed469d20b4f63eb226788191b2cdbd6768751b15b533");
  // Reference layout with both historical span overlays removed and live weights supplied.
  equal(createHash("sha256").update(JSON.stringify(partitionTestFiles(bundled, 6, "win32"))).digest("hex"),
    "8a0c1e51692a8f82467e6dbf644c23190462cecb23231c98abb30110ba214b4c");
});

// Preserve the ordered pre-promotion assignments alongside live inventory checks.
for (const [platform, total, expected] of [
  ["win32", 6, "ae1d374b4f106674adca00fedbf39e6b0f77183edc2ebc915f58b7c13f2ad13f"],
  ["win32", 12, "ae86bd226caf88c937e3c92ff719b69a0da0bd264a6e1e3b8a4c27614c68a6d4"],
  ["win32", 8, "7df70906b91227a9bdbc51f218af54d2a7b84b9e9f874ff3afb79151403c2cac"],
  ["darwin", 2, "a08a8e3279424181f9fbbfaa60e3289cd0ca4ea62a71c9841a7f9dba72c09715"],
  ["darwin", 4, "bb77fe6a9ce8412f28d6add08cacd9c0da627408a5a05c3fe7b19c9d121f03b3"],
]) {
  test(`${platform}/${total} preserves its ordered shard assignments`, () => {
    const shards = shardsFor(total, platform);
    assertInventory(shards, total, platform);
    const prior = partitionTestFiles(total === 6 ? historicalWindows : bundled, total, platform);
    equal(createHash("sha256").update(JSON.stringify(prior)).digest("hex"), expected);
  });
}

for (const [platform, total, layout, maxLoadRatio, wallLimit, minHeadroom] of [
  ["win32", 8, "eight-shard Windows CI layout", 1.002, 225_000, 0.20],
  ["darwin", 4, "four-shard macOS replay", 1.001, 160_000, 0.08],
]) {
  test(`the ${layout} meets the estimated time and spread targets`, () => {
    assertShardBalance(shardsFor(total, platform), estimatedDuration(platform, total), maxLoadRatio, wallLimit, minHeadroom);
  });

  test(`the ${layout} separates the hottest suites`, () => {
    const shards = shardsFor(total, platform);
    if (platform === "win32") {
      const duration = estimatedDuration(platform);
      const heaviest = inventory.toSorted((a, b) => duration(b) - duration(a)).slice(0, total);
      assertCohortsSeparated(shards, [heaviest, wave48WindowsHotspots, wave55Hotspots]);
    } else {
      assertSeparated(shards, [protectedFinish, lowTouch, ...directReview]);
      equal(shardIndex(shards, protectedFinish), shardIndex(shards, goalFirst));
    }
    for (const [anchor, files] of hotspotNeighbors[platform]) {
      for (const file of files) assertSeparated(shards, [anchor, file]);
    }
    assertCohortsSeparated(shards, [lineage, directReview, ...tailCohorts[platform]]);
  });
}

for (const [label, pair] of [
  ["Delivery Operations and Operator Workflow", [operations, workflow]],
  ["Protected Finish and Delivery Operations Briefs", [protectedFinish, briefs]],
]) {
  test(`win32/8 keeps ${label} on different shards`, () => {
    assertSeparated(shardsFor(8, "win32"), pair);
  });
}

// Portfolio carries the largest share of the old anchor. Check both lanes of
// the remaining runtime suite as it now fits alongside heavier files.
test("the Windows delivery operations runtime shard stays within 140 seconds on both lanes", () => {
  const files = shardsFor(8, "win32").find(shard => shard.includes(operations));
  ok(max(scheduleLanes(files.map(estimatedDuration("win32")), 2)) <= 140_000);
});

for (const [anchor, ceilingSeconds] of [[portfolio, 140], [protectedFinish, 145]]) {
  test(`the Windows ${anchor} companion lane stays at or below ${ceilingSeconds} seconds`, () => {
    const files = shardsFor(8, "win32").find(shard => shard.includes(anchor));
    const weightOf = estimatedDuration("win32");
    ok(files.every(file => weightOf(file) <= weightOf(anchor)), `${anchor} must fit on the first lane`);
    const [, companion] = scheduleLanes(files.map(weightOf), 2);
    ok(companion <= ceilingSeconds * 1_000, `${anchor} companion lane: ${companion} ms`);
  });
}

test("fixture split estimates and platform job weights have separate inventories", () => {
  ok(Object.keys(fixtureShards).length > 0);
  for (const [file, estimates] of Object.entries(fixtureShards)) {
    ok(inventory.includes(file), file);
    ok(Array.isArray(estimates) && estimates.length > 1, file);
    ok(estimates.every(positiveDuration), file);
  }
  deepEqual(Object.keys(shardWeights).sort(), ["calibration", "darwin", "win32"]);
  for (const platform of ["darwin", "win32"]) {
    const weights = shardWeights[platform];
    deepEqual(Object.keys(weights).sort(), inventory, `${platform} calibration inventory`);
    for (const [file, weight] of Object.entries(weights)) {
      ok(inventory.includes(file), file);
      ok(Number.isSafeInteger(weight) && weight >= 100 && weight % 100 === 0,
        `${platform} has invalid calibration weight ${weight} for ${file}`);
      equal(shardDuration(file, platform), weight);
    }
    ok(!Object.hasOwn(weights, runnerFile), platform);
    assertUnmeasuredWeight(platform);
  }
});

const blacksmithLayouts = [["win32", 6], ["win32", 12], ["darwin", 2]];
const hostedRuns = ["48479797995", "48490642657", "48494840076"];
const blacksmithWindowsRuns = ["48717129518", "48716512369", "48717735568"];
const blacksmithMacosRuns = [...blacksmithWindowsRuns, "48720658192", "48723594760"];
const hosted = { win32: calibration.windowsSpansMs, darwin: calibration.macosSpansMs };

test("split delivery suites preserve each original native replay span", () => {
  const { fixtureTotalsMs } = calibration.deliveryOperationsSplit;
  const suites = [envProbe, portfolio, operations];
  for (const file of suites) equal(fixtureTotalsMs[file], sum(fixtureShards[file]));
  for (const [spans, original] of [
    [hosted.win32, [128161, 190908, 162855]],
    [hosted.darwin, [37082, 54530, 38824]],
    [blacksmithWindows.spansMs, [54262, 50972, 58208]],
    [blacksmithMacos.spansMs, [16169, 16631, 15950, 13405, 19265]],
  ]) {
    for (const [index, duration] of original.entries()) {
      equal(sum(suites.map(file => spans[file][index])), duration);
      for (const file of [envProbe, portfolio]) {
        equal(spans[file][index], Math.round(duration * fixtureTotalsMs[file] / sum(Object.values(fixtureTotalsMs))));
      }
    }
  }
});

function assertSplit(split, residual, count, expectedTotal, originals) {
  const { fixtureTotalsMs, originalSpansMs } = split;
  const files = Object.keys(fixtureTotalsMs);
  equal(files.length, count);
  ok(files.includes(residual));
  for (const file of files) equal(fixtureTotalsMs[file], sum(fixtureShards[file]));
  const total = sum(Object.values(fixtureTotalsMs));
  equal(total, expectedTotal);
  const tables = {
    windowsSpansMs: hosted.win32, macosSpansMs: hosted.darwin,
    blacksmithWindows: blacksmithWindows.spansMs, blacksmithMacos: blacksmithMacos.spansMs,
  };
  deepEqual(originalSpansMs, originals);
  for (const [key, spans] of Object.entries(tables)) {
    for (const [index, duration] of originals[key].entries()) {
      equal(sum(files.map(file => spans[file][index])), duration);
      for (const file of files.filter(file => file !== residual)) {
        equal(spans[file][index], Math.round(duration * fixtureTotalsMs[file] / total));
      }
    }
  }
}

test("Supervisor and Briefs estimates apportion each unsplit span without changing replay totals", () => {
  assertSplit(calibration.supervisorSplit, supervisor, 7, 12_065_419, {
    windowsSpansMs: [136766, 169244, 149045],
    macosSpansMs: [30644, 54286, 23565],
    blacksmithWindows: [77315, 70069, 74153],
    blacksmithMacos: [11074, 10144, 10403, 12594, 12516],
  });
  assertSplit(calibration.briefsSplit, briefs, 2, 250_043, {
    windowsSpansMs: [129666, 77509, 116573],
    macosSpansMs: [23431, 34262, 38879],
    blacksmithWindows: [44299, 36748, 46144],
    blacksmithMacos: [11300, 8793, 8908, 11584, 11262],
  });
});

function checkedSpans(spansMs, count) {
  deepEqual(Object.keys(spansMs).sort(), bundled);
  const entries = Object.entries(spansMs);
  for (const [file, spans] of entries) {
    equal(spans.length, count, file);
    ok(spans.every(positiveDuration), file);
  }
  return entries;
}

function assertUnmeasuredWeight(platform, total) {
  equal(shardDuration(runnerFile, platform, total), estimateTestFileDuration(runnerFile, platform));
}

test("both native job weight tables smooth the hosted spans for every file", () => {
  deepEqual(calibration.runs, hostedRuns);
  equal(calibration.formula, "Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100");
  ok(!Object.hasOwn(calibration, "exception"));
  for (const [platform, spansMs] of Object.entries(hosted)) {
    for (const [file, [w57, w58, w59]] of checkedSpans(spansMs, 3)) {
      const weight = Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100;
      equal(shardWeights[platform][file], weight, `${platform}/${file}`);
    }
  }
});

for (const [platform, liveTotal, hostedTotal, runner, calibration, expectedRuns] of [
  ["win32", 12, 8, "blacksmith-4vcpu-windows-2025", blacksmithWindows, blacksmithWindowsRuns],
  ["darwin", 2, 4, "blacksmith-6vcpu-macos-latest", blacksmithMacos, blacksmithMacosRuns],
]) {
  test(`${platform}/${liveTotal} uses runner-specific median weights and ${platform}/${hostedTotal} keeps hosted weights`, () => {
    const { runner: calibratedRunner, runs, formula, spansMs, weightsMs } = calibration;
    equal(calibratedRunner, runner);
    deepEqual(runs, expectedRuns);
    equal(formula, "Math.ceil(median(spansMs) / 100) * 100");
    deepEqual(Object.keys(weightsMs).sort(), inventory);
    for (const [file, spans] of checkedSpans(spansMs, expectedRuns.length)) {
      const median = spans.toSorted((a, b) => a - b)[Math.floor(spans.length / 2)];
      const weight = Math.ceil(median / 100) * 100;
      equal(weightsMs[file], weight, file);
      equal(shardDuration(file, platform, liveTotal), weight, file);
      equal(shardDuration(file, platform, hostedTotal), shardWeights[platform][file], file);
    }
    assertUnmeasuredWeight(platform, liveTotal);
  });
}

test("the six-shard Windows replay ceilings stay pinned to their baselines", () => {
  for (const [ceilings, expected] of [
    [hostedWindowsSixShardCeilings, [[197_234, 394_402], [197_604, 394_843], [186_163, 371_190]]],
    [blacksmithWindowsReplayCeilings, [[92_000, 182_000], [90_000, 178_000], [102_000, 195_000]]],
  ]) {
    deepEqual(ceilings, expected);
    ok(Object.isFrozen(ceilings));
    ok(ceilings.every(Object.isFrozen));
  }
});

test("Blacksmith Windows rejects a replay run count without matching ceilings", () => {
  const runs = ["run-1", "run-2"];
  const ceilings = [[92_000, 182_000], [90_000, 178_000]];
  doesNotThrow(() => assertBlacksmithWindowsReplayConfig(runs, ceilings));
  throws(() => assertBlacksmithWindowsReplayConfig(runs.slice(0, 1), ceilings), {
    name: "Error",
    message: "Blacksmith Windows replay runs and ceilings must have the same count",
  });
});

test("Blacksmith Windows rejects conflicting pairs within any replay seed group", () => {
  const [a, b, c, d, e] = [..."abcde"].map(testFile);
  const seeds = [[a], [b, c, d]];
  doesNotThrow(() => assertBlacksmithWindowsSeedGroups(seeds, [[a, d]]));
  throws(() => assertBlacksmithWindowsSeedGroups(seeds, [[c, d, e]]), {
    name: "Error",
    message: "Blacksmith Windows win32/6 seed group conflicts with hotspot separation: b.test.mjs, c.test.mjs, d.test.mjs",
  });
});

test("the shipped Blacksmith Windows seed groups satisfy the six-shard hotspot rules", () => {
  doesNotThrow(assertShippedBlacksmithWindowsSeedGroups);
});

test("the Windows partitioner rejects a shipped seed that conflicts with caller hotspot rules", () => {
  throws(() => shardsFor(6, "win32", { blacksmithWindowsHotspots: [[candidateCheck, openspecDelivery]] }),
    /win32\/6 seed group conflicts with hotspot separation: .*check-candidate\.test\.mjs.*openspec-delivery\.test\.mjs/);
});

{
  const file = records;
  for (const [label, option, badShape, message, badRange] of [
    ["hotspot groups", "blacksmithWindowsHotspots", [null, ["a.test.mjs"], [[42]], Array(1), [Array(1)]],
      "must be an array of arrays of strings"],
    ["weight entries", "blacksmithWindowsWeights", [
      { [file]: 100 }, null, false, "", [file], [[file]], [[file, 100, 200]], Array(1),
      new Map([[42, 100]]), [["", 100]], [[file, "100"]],
    ], "must be a Map or iterable of [non-empty string, number] entries",
    [-1, NaN, Infinity, -Infinity].map(weight => [[file, weight]])],
  ]) {
    test(`the partitioner rejects malformed Blacksmith Windows ${label}`, () => {
      assertInvalidWindowsOptions(option, badShape, "TypeError", message);
      if (badRange) assertInvalidWindowsOptions(option, badRange, "RangeError", "weights must be finite and non-negative");
    });
  }
}

test("the partitioner accepts Blacksmith Windows weight maps and entry iterables", () => {
  const file = records;
  const entries = [[file, blacksmithWindows.weightsMs[file] - 250], ["unselected.test.mjs", 0]];
  const baseline = windowsLayout();
  const fromMap = windowsLayout(new Map(entries));
  notDeepEqual(fromMap, baseline);
  deepEqual(fromMap.flat().sort(), historicalWindows);
  for (const weights of [entries, entries.values()]) {
    deepEqual(windowsLayout(weights), fromMap);
  }
  deepEqual(
    shardsFor(2, "darwin", { blacksmithWindowsWeights: entries }),
    shardsFor(2, "darwin"),
  );
});

test("the partitioner reads each getter-backed Blacksmith Windows weight index once", () => {
  const file = records;
  const weight = blacksmithWindows.weightsMs[file] - 250;
  const reads = [0, 0];
  const entry = Object.defineProperties([file, weight], {
    0: { get: () => reads[0]++ === 0 ? file : 42 },
    1: { get: () => reads[1]++ === 0 ? weight : "invalid" },
  });

  const expected = windowsLayout([[file, weight]]);
  notDeepEqual(expected, windowsLayout());
  const actual = windowsLayout([entry]);
  deepEqual(reads, [1, 1]);
  deepEqual(actual, expected);
});

const macosCeilings = [[255_000, 125_000], ...Array(4).fill([270_000, 135_000]), [277_300, 139_000]];

// These ceilings and the original tick filename predate the split.
function macosReplayWeight(name) {
  return blacksmithMacos.weightsMs[name];
}

function macosReplays(shards) {
  return [
    ["Medians", shardLoads(shards, macosReplayWeight)],
    ...replayLoads(shards, blacksmithMacosRuns, blacksmithMacos.spansMs),
  ];
}

test("all macOS companion moves and swaps leave no further legal gap reduction", () => {
  const { shards: original, spansMs } = measuredRun["darwin/2"];
  const anchors = new Set([
    ...splitFiles.filter(file => file !== testFile("delivery-operations-supervisor-runner-boundary")),
    ...lineage, ...directReview, operations, protectedFinish, lowTouch,
  ]);
  const shards = partitionTestFiles(bundled, 2, "darwin");
  for (const file of anchors) equal(shardIndex(shards, file), shardIndex(original, file), file);
  const gap = groups => Math.abs(groups.reduce((diff, files) => sum(files.map(file => spansMs[file])) - diff, 0));
  const improving = groups => {
    const current = gap(groups);
    const choices = groups.map(files => [null, ...files.filter(file => !anchors.has(file))]);
    let count = 0;
    for (const left of choices[0]) {
      for (const right of choices[1]) {
        const candidate = [
          [...groups[0].filter(file => file !== left), right].filter(Boolean),
          [...groups[1].filter(file => file !== right), left].filter(Boolean),
        ];
        if (gap(candidate) >= current) continue;
        const runs = macosReplays(candidate);
        const sums = runs[0][1].map(load => load.sum);
        if (max(sums) > 1.005 * Math.min(...sums)) continue;
        if (runs.every(([, loads], i) => loads.every(load =>
          load.sum <= macosCeilings[i][0] && load.peak <= macosCeilings[i][1]))) count++;
      }
    }
    return count;
  };
  deepEqual([gap(original), gap(shards)], [77_839, 62_133]);
  deepEqual([improving(original), improving(shards)], [37, 0]);
});

test("both Blacksmith macOS shards stay within the median and five historical replay ceilings", () => {
  const shards = partitionTestFiles(recordedInventory, 2, "darwin");
  // Each pair records summed work and two-lane peak in milliseconds.
  const original = [
    [[246_600, 123_300], [246_600, 123_300]],
    [[257_024, 128_521], [265_388, 132_708]],
    [[224_188, 112_099], [227_685, 113_861]],
    [[237_968, 118_986], [236_653, 118_328]],
    [[241_261, 120_644], [229_476, 114_759]],
    [[277_238, 138_634], [277_237, 138_623]],
  ];
  const expected = [
    [[246_500, 123_300], [246_700, 123_400]],
    [[256_855, 128_431], [265_557, 132_791]],
    [[224_549, 112_286], [227_324, 113_680]],
    [[238_047, 119_026], [236_574, 118_291]],
    [[241_217, 120_609], [229_520, 114_765]],
    [[277_182, 138_606], [277_293, 138_654]],
  ];
  const baseline = macosReplays(measuredRun["darwin/2"].shards);
  deepEqual(baseline.map(([, loads]) => loads.map(({ sum, peak }) => [sum, peak])), original);
  // Run 48723594760 totals 554,475 ms, so one shard needs at least 277,238 ms.
  const runs = macosReplays(partitionTestFiles(bundled, 2, "darwin"));
  for (const [i, [, loads]] of macosReplays(shards).entries()) {
    for (const { sum, peak } of loads) ok(sum <= macosCeilings[i][0] && peak <= macosCeilings[i][1]);
  }
  for (const [index, [run, loads]] of runs.entries()) {
    const results = loads.map(({ sum, peak }) => [sum, peak]);
    const [sumCeiling, peakCeiling] = macosCeilings[index];
    for (const [shard, [sum, peak]] of results.entries()) {
      ok(sum <= sumCeiling && peak <= peakCeiling, `${run} shard ${shard + 1}: ${sum} ms sum, ${peak} ms peak`);
    }
    deepEqual(results, expected[index], run);
  }
});

for (const [platform, total, ceilings, wave = "57–59", runs = hostedRuns, spans = hosted[platform]] of [
  ["win32", 6, hostedWindowsSixShardCeilings, "57–59", hostedRuns, sixShardHosted],
  ["win32", 8, [[195_000, 350_000], [200_000, 330_000], [180_000, 330_000]]],
  ["darwin", 4, [[145_000, 280_000], [160_000, 315_000], [150_000, 290_000]]],
  ["win32", 6, blacksmithWindowsReplayCeilings, "71", blacksmithWindowsRuns, sixShardSpans],
]) {
  test(`${platform}/${total} stays within the Wave ${wave} replay ceilings`, () => {
    const files = platform === "win32" && total === 6 ? historicalWindows : recordedInventory;
    const replays = replayLoads(partitionTestFiles(files, total, platform), runs, spans);
    for (const [index, [run, loads]] of replays.entries()) {
      const [laneCeiling, summedCeiling] = ceilings[index];
      const peak = max(loads.map(load => load.peak));
      const summedPeak = max(loads.map(load => load.sum));
      ok(peak <= laneCeiling, `Run ${run} replay peak: ${peak} ms`);
      ok(summedPeak <= summedCeiling, `Run ${run} replay summed peak: ${summedPeak} ms`);
    }
  });
}

function spanDigest(files, spans) {
  const entries = files.toSorted().map(file => [file, spans[file]]);
  return createHash("sha256").update(JSON.stringify(entries)).digest("hex");
}

test("the six-shard replay keeps its original spans and rounded medians", () => {
  equal(spanDigest(historicalWindows, sixShardSpans),
    "27ec8e66bf32e7b72134326501a76989acc6b5eadf1c55a2cef73efe2223ba78");
  for (const file of historicalWindows) {
    const median = sixShardSpans[file].toSorted((a, b) => a - b)[1];
    equal(shardDuration(file, "win32", 6), Math.ceil(median / 100) * 100, file);
  }
});

test("the original Wave 71 assignments retain their recorded replay ceilings", () => {
  const { shards, originalSpansMs } = calibration.wave71WindowsReplay;
  const files = shards.flat();
  // Wave 71 is the calibration wave. Its original inventory at cfb521cf contained 75 files.
  equal(shards.length, 6);
  equal(files.length, 75);
  equal(new Set(files).size, files.length);
  const spans = { ...blacksmithWindows.spansMs, ...originalSpansMs };
  equal(spanDigest(files, spans), "7190a4c5d636c3b6b9b0f60eaa33762e45ff662855773644dfa9fc8ed3898e03");
  for (const [index, [, loads]] of replayLoads(shards, blacksmithWindowsRuns, spans).entries()) {
    const [peak, total] = blacksmithWindowsReplayCeilings[index];
    ok(loads.every(load => load.peak <= peak && load.sum <= total));
  }
});

test("read-only review fixtures preserve the Wave 44 worker peak reduction", () => {
  const currentMax = max(fixtureShards[readOnly]);
  // Wave 44 split the fixture for empty, non-object, and invalid candidate reports.
  ok(currentMax <= 50_000, `Estimated peak in ms: ${currentMax}`);
  ok(currentMax <= 0.70 * 71_788);
});

test("low-touch fixture workers preserve the Wave 47 peak and spread targets", () => {
  const loads = fixtureShards[lowTouch];
  const peak = max(loads);
  ok(peak <= 5_000, `Estimated peak in ms: ${peak}`);
  ok(peak <= 1.05 * Math.min(...loads), `Estimated worker loads in ms: ${loads.join(", ")}`);
});

test("lineage fixtures preserve the Wave 46 worker peak reductions", () => {
  for (const file of lineage) {
    ok(max(fixtureShards[file]) < 135_000, file);
  }
});

test("sharded jobs retain matching worker estimates and start the longest first", () => {
  const name = testFile("operator-workflow");
  const jobs = shardedFixtureJobs([name], "darwin", 4);
  deepEqual(jobs, [3, 1, 2, 0].map(shard => ({
    name, count: 4, shard, duration: fixtureShards[name][shard],
  })));
});

test("capped jobs divide file totals and break duration ties by filename then shard", () => {
  const name = testFile("operator-workflow");
  const duration = sum(fixtureShards[name]) / 3;
  const files = [testFile("z-unmeasured"), name, testFile("a-unmeasured")];
  const expected = [
    ...[0, 1, 2].map(shard => ({ name, count: 3, shard, duration })),
    ...[files[2], files[0]].map(name => ({ name, count: 1, shard: 0, duration: 0 })),
  ];
  deepEqual(shardedFixtureJobs(files, "win32", 3), expected);
  deepEqual(shardedFixtureJobs(files.toReversed(), "win32", 3), expected);
});

const linuxWorkers = [[1, 1], [2, 2], [3, 2], [4, 2], [5, 4]];
const nativeWorkers = [[8, 4], [4, 4], [3, 3]];
for (const file of calibratedSuites) {
  test(`${file} uses two workers on low-CPU Linux and four at native capacity`, () => {
    for (const [platform, cases] of [["linux", linuxWorkers], ["darwin", nativeWorkers], ["win32", nativeWorkers]]) {
      for (const [capacity, workers] of cases) {
        equal(fixtureWorkerCount(file, platform, capacity), workers, `${platform} at capacity ${capacity}`);
      }
    }
  });
}

test("fixture discovery reads one inventory amid reporter output", () => {
  const frame = 'FIXTURE_NAMES_JSON ["first","second"]';
  deepEqual(parseFixtureNames(`TAP version 13\r\n${frame}\r\n1..0\n`), ["first", "second"]);
  throws(() => parseFixtureNames('["unframed"]'), /received 0/);
  throws(() => parseFixtureNames(`${frame}\n${frame}`), /received 2/);
  throws(() => parseFixtureNames("FIXTURE_NAMES_JSON ["), SyntaxError);
  for (const invalid of [null, {}, [], [1], [" "], ["same", "same"]]) {
    throws(() => parseFixtureNames("FIXTURE_NAMES_JSON " + JSON.stringify(invalid)), /unique, nonempty/);
  }
});

function assertFixtureInventory(files, count, digest) {
  const names = discoverFixtureNames(files);
  equal(names.length, count);
  equal(new Set(names).size, names.length);
  equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"), digest);
}

test("the two Briefs suites register all 49 titles exactly once", () => {
  assertFixtureInventory(briefsFiles, 49,
    "962be6494cbe333293cc2553a31f812e69f81591af1b4cd3c66564b9a3426602");
});

test("the seven Supervisor suites register all 171 titles exactly once", () => {
  equal(supervisorFiles.length, 7);
  assertFixtureInventory(supervisorFiles, 171,
    "5c38c6597881832ddb3a9eb8c6c9717cf5859d321b71efe8661c4d36e2da83f6");
});

test("direct Node execution runs the policy configuration group once", () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const output = successfulOutput(runNode(["--test", "--test-reporter=tap", "--test-name-pattern=^pipeline policy:",
    fileURLToPath(testUrl(supervisor))], env));
  equal(output.match(/^ok \d+ - pipeline policy: configuration,/gm)?.length, 1, output);
  match(output, /^# pass 6\r?$/m);
});

test("pipeline policy groups register directly with isolated config roots and restore the environment", () => {
  // Probe the group callbacks without replaying live policy work in the shard suite.
  const shim = `export * from ${JSON.stringify(testUrl(runnerFile).href)};
    export const fixtureTest = globalThis.captureFixture;`;
  const result = runFixtureCode(`
    globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: 4 };
    const { default: assert } = await import("node:assert/strict");
    const { existsSync } = await import("node:fs");
    const groups = await import(${JSON.stringify(testUrl("delivery-operations-pipeline-policy.mjs").href)});
    const { registerHooks } = await import("node:module");
    const expected = new Map(${JSON.stringify(policyGroups)});
    assert.deepEqual(Object.keys(groups).sort(), [...expected.values()].sort());
    globalThis.captureFixture = (title, ...args) => {
      if (!title.startsWith("pipeline policy: ")) return;
      assert.ok(expected.has(title), title);
      assert.equal(args.at(-1), groups[expected.get(title)], title);
      expected.delete(title);
    };
    // Keep the runner helpers, capturing registrations without executing the suites.
    const shim = ${JSON.stringify("data:text/javascript," + encodeURIComponent(shim))};
    const hooks = registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === "./test-shards.mjs") return { url: shim, shortCircuit: true };
        return nextResolve(specifier, context);
      },
    });
    for (const url of ${JSON.stringify(supervisorFiles.map(file => testUrl(file).href))}) await import(url);
    hooks.deregister();
    assert.deepEqual([...expected.keys()], []);
    const keys = ["XDG_CONFIG_HOME", "OPENSPEC_DELIVERY_CONFIG_ROOT", "OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT"];
    const roots = new Set();
    const titles = [];
    for (const key of keys) process.env[key] = "ambient-" + key;
    for (const group of Object.values(groups)) {
      const cleanup = [];
      let root;
      try {
        await group({
          after: fn => cleanup.push(fn),
          test(title) {
            titles.push(title);
            root = process.env.XDG_CONFIG_HOME;
            assert.ok(existsSync(root));
            for (const key of keys.slice(1)) assert.equal(process.env[key], undefined);
          },
        });
        assert.ok(!roots.has(root));
        roots.add(root);
      } finally {
        for (const fn of cleanup) await fn();
      }
      assert.ok(!existsSync(root));
      for (const key of keys) assert.equal(process.env[key], "ambient-" + key);
    }
    console.log(JSON.stringify({ groups: roots.size, titles }));
  `);
  const { groups, titles } = JSON.parse(result);
  equal(groups, 11);
  equal(titles.length, 15);
  equal(new Set(titles).size, 15);
  equal(createHash("sha256").update(JSON.stringify(titles.sort())).digest("hex"),
    "073d0b64c2695079bad308881ed2bc1dd1086afd174088fd2216e686087ebf60");
});

const balancedFixtureSuites = [...calibratedSuites, lowTouch];
for (const file of [workflow, incremental, ...balancedFixtureSuites]) {
  const count = file === incremental ? 3 : 4;
  test(`${file} worker estimates sum to its recorded per-test durations`, () => {
    const names = discoverFixtureNames([file], count);
    if (briefsFiles.includes(file)) {
      equal(names.length, file === briefs ? 25 : 24);
      equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"), file === briefs
        ? "02033a7028e4685d7f99a233b54dfe1f805fcfec1f16551495c490b7bbd32f54"
        : "c7a50d95327bfdfa9f55cad6cc4c95a6a69d8ea9434261ceb7b403680abb4cb9");
    }
    if (file === goalFirst) {
      equal(names.length, 8);
      equal(createHash("sha256").update(JSON.stringify(names.toSorted())).digest("hex"),
        "46fe66644e5d2cab9dd4ee38cd7dcd2d19c922d00dd06b0cb071cfc37f38f6e3");
    }
    if (file === taskGuided) equal(names.length, 7);
    if (file === readOnly) equal(names.length, 23);
    if (file === operations) equal(names.length, 30);
    if (file === envProbe) equal(names.length, 5);
    if (file === portfolio) equal(names.length, 13);
    if (file === lowTouch) {
      ok(names.includes("candidate export includes custom artifacts and omits reserved vault preimages and postimages"));
      ok(names.includes("configured reviewer requires an independent seal before offline or live admission"));
    }
    const durations = names.map(name => {
      ok(Object.hasOwn(fixtureDurations, name), `${file} has no recorded duration for "${name}"`);
      const duration = fixtureDurations[name];
      ok(positiveDuration(duration), `Invalid duration for "${name}"`);
      return duration;
    });
    ok(durations.length > count);
    const workers = fixtureShards[file];
    equal(workers.length, count);
    if (file === goalFirst) ok(max(durations) < 95_298, file);
    if (file === protectedFinish) {
      ok(names.length >= 25, `Discovered ${names.length} Protected Finish fixtures`);
      for (const [estimate, cap, label] of [
        [max(durations), 65_000, "Largest Protected Finish fixture"],
        [max(workers), 130_000, "Estimated Protected Finish peak"],
      ]) ok(estimate <= cap, `${label}: ${estimate} ms`);
    }
    if (file === protectedFinish || file === incremental) {
      const lightest = Math.min(...workers);
      const spread = workers.join(", ");
      if (file === incremental) ok(max(durations) <= lightest, spread);
      ok(max(workers) <= 1.05 * lightest, `${file}: ${spread}`);
    }
    equal(sum(workers), sum(durations));
    if (balancedFixtureSuites.includes(file)) deepEqual(workers, scheduleLanes(durations, count));
  });
}

test("the lightest rounded weights can still occupy their own CI shards", () => {
  const files = Object.entries(shardWeights.darwin)
    .sort(([, left], [, right]) => left - right)
    .slice(0, 2).map(([file]) => file);
  deepEqual(partitionTestFiles(files, files.length, "darwin").flat().sort(), files.sort());
});

test("Windows fixture publication accepts EBUSY only when a completed cache file exists", async (t) => {
  const root = makePrivateTempDir("shard-rename-", t);
  const [cached, staging] = ["cached.exe", "staging.exe"].map(file => path.join(root, file));
  const busy = Object.assign(new Error("sharing violation"), { code: "EBUSY" });
  const renameFixture = t.mock.fn(async () => { throw busy; });

  const publish = () => publishWindowsReviewFixture(staging, cached, renameFixture);
  await rejects(publish(), busy);
  mkdirSync(cached);
  await rejects(publish(), busy);
  const completed = path.join(cached, "completed.exe");
  writeFileSync(completed, "completed fixture");
  await publishWindowsReviewFixture(staging, completed, renameFixture);
  deepEqual(renameFixture.mock.calls.at(-1).arguments, [staging, completed]);
  equal(readFileSync(completed, "utf8"), "completed fixture");
});

test("Windows fixture pre-warm retries once and warns only when workers must compile locally", async (t) => {
  const failure = new Error("compiler unavailable");
  const warn = t.mock.fn();
  let backoffFinished = false;
  const wait = t.mock.fn(async () => {
    await Promise.resolve();
    backoffFinished = true;
  });
  const transient = t.mock.fn(async () => {
    ok(backoffFinished, "retry waits for the backoff");
  });
  const fail = async () => { throw failure; };
  transient.mock.mockImplementationOnce(fail);
  for (const [compile, retryDelayMs, success, attempts, delays, warnings] of [
    [t.mock.fn(async () => {}), undefined, true, 1, [], 0],
    [transient, undefined, true, 2, [[250]], 0],
    [t.mock.fn(fail), 0, false, 2, [[250], [0]], 1],
  ]) {
    equal(await prepareWindowsFixtureCache(compile, warn, { wait, retryDelayMs }), success);
    equal(compile.mock.callCount(), attempts);
    deepEqual(wait.mock.calls.map(call => call.arguments), delays);
    equal(warn.mock.callCount(), warnings);
    if (warnings) match(warn.mock.calls[0].arguments[0], /compile locally: compiler unavailable/);
  }
});

test("Windows fixture pre-warm publishes only a completed binary and workers reuse it",
  { skip: process.platform !== "win32" }, async (t) => {
    const root = makePrivateTempDir("shard-csc-", t);
    const [templates, bin] = ["templates", "bin"].map(dir => path.join(root, dir));
    mkdirSync(templates);
    mkdirSync(bin);
    const missingCompiler = { ...process.env, SystemRoot: root };
    await rejects(prewarmWindowsReviewFixture(templates, missingCompiler), { code: "ENOENT" });
    deepEqual(readdirSync(templates), []);

    const cached = await prewarmWindowsReviewFixture(templates);
    deepEqual(readdirSync(templates), [path.basename(cached)]);
    const contents = readFileSync(cached);
    equal(contents.subarray(0, 2).toString("ascii"), "MZ");

    setFixtureEnv(t, "AI_SKILLS_GIT_TEMPLATES", templates);
    const build = (client, env) => buildWindowsReviewFixture(bin, client, env);
    deepEqual(readFileSync(await build("claude", missingCompiler)), contents);
    equal(readFileSync(path.join(bin, "node-path.txt"), "utf8"), process.execPath);

    setFixtureEnv(t, "AI_SKILLS_WINDOWS_FIXTURE_LOCAL", "1");
    await rejects(build("local", missingCompiler), { code: "ENOENT" });
    const local = await build("local");
    equal(readFileSync(local).subarray(0, 2).toString("ascii"), "MZ");
  });

test("a timed fixture run ends with one deterministic per-file wall-time summary", () => {
  const filenames = testFiles("openspec-naming", "native-test-scheduling");
  const stdout = runFixtureCode(
    `process.exitCode = await runner.runTestFiles(${JSON.stringify(filenames)});`,
    { TEST_SHARD_TIMINGS: "1" },
  );
  const lines = stdout.trimEnd().split(/\r?\n/);
  const summaries = lines.filter(line => line.startsWith(timingPrefix));
  deepEqual(summaries, lines.slice(-1));
  const timings = JSON.parse(summaries[0].slice(timingPrefix.length));
  deepEqual(Object.keys(timings), filenames.sort());
  for (const duration of Object.values(timings)) {
    ok(positiveDuration(duration), duration);
  }
});

test("incomplete timing files leave other measurements intact", (t) => {
  const scratch = makePrivateTempDir("shard-timings-", t);
  const root = path.join(scratch, "timings");
  const inRoot = name => path.join(root, name);
  const outside = path.join(scratch, "outside");
  const outsideTiming = "outside.timing.json";
  mkdirSync(inRoot("00001"), { recursive: true });
  mkdirSync(outside);
  writeFileSync(path.join(outside, outsideTiming), "[100,200]");
  symlinkSync(outside, inRoot("linked"), process.platform === "win32" ? "junction" : "dir");
  mkdirSync(inRoot("directory.json"));
  for (const [file, contents] of [
    ["first.json", "[100,200]"], ["last.json", "[150,325]"],
    ["00001/nested.timing.json", "[110,245]"], ["reversed.json", "[200,100]"],
    ["truncated.json", "[150,"], ["wrong-shape.json", '["100",200]'],
  ]) writeFileSync(inRoot(file), contents);
  const log = t.mock.method(console, "log", () => {});
  const files = [
    ["complete", "first.json", "last.json"],
    ["escaped", ["..", "outside", outsideTiming].join(path.sep)],
    ["linked", `linked${path.sep}${outsideTiming}`],
    ["missing", "missing.json"],
    ["nested", `00001${path.sep}nested.timing.json`],
    ["not-a-file", "directory.json"],
    ["reversed", "reversed.json"],
    ["truncated", "first.json", "truncated.json"],
    ["wrong-shape", "wrong-shape.json"],
  ].map(([name, ...paths]) => [testFile(name), paths.map(file => root + path.sep + file)]);
  printTimings(new Map(files), root);
  const expected = 'TEST_SHARD_TIMINGS_MS {"complete.test.mjs":225,"escaped.test.mjs":null,"linked.test.mjs":null,'
    + '"missing.test.mjs":null,"nested.test.mjs":135,"not-a-file.test.mjs":null,"reversed.test.mjs":null,'
    + '"truncated.test.mjs":null,"wrong-shape.test.mjs":null}';
  deepEqual(log.mock.calls.map(call => call.arguments), [[expected]]);
});

test("promoted suites can be targeted directly and no longer resolve as helpers", async () => {
  const files = [...promoted];
  deepEqual(listedFiles("--files", files.join(",")), files);
  for (const name of files) {
    equal(await suiteHint(inventory, name.replace(".test.", ".")), "");
  }
  equal(await suiteHint(files, "../test-shards.mjs"), "");
  equal(await suiteHint(files, runnerFile, () => { throw Error("unreadable suite"); }), "");
  throws(() => partitionTestFiles(files, 0, "darwin"), /Shard count/);
  throws(() => partitionTestFiles(files, files.length + 1, "win32"), /Shard count/);
});

test("Blacksmith inventory drift falls back to deterministic estimates without dropping new files", () => {
  const files = [...inventory, runnerFile];
  for (const [platform, total] of [["darwin", 2], ["win32", 12]]) {
    const shards = partitionTestFiles(files, total, platform);
    deepEqual(shards.flat().sort(), files.toSorted());
    deepEqual(shards, partitionTestFiles(files.toReversed(), total, platform));
  }
});

test("the Ubuntu CI job retains the full inventory", () => {
  deepEqual(shardsFor(1, "linux"), [inventory]);
  deepEqual(partitionTestFiles([...inventory].reverse(), 1, "linux"), [inventory]);
});

test("the shard CLI lists filenames without running tests", () => {
  deepEqual(listedFiles("--shard", "1/1"), inventory);
});

test("the shard CLI rejects invalid input before running tests", () => {
  for (const [shard, error = /^Expected --shard/] of [
    ["0/3"], ["abc"], ["1/0"], ["1/3\n"],
    ["4/3", /^Shard index must be/],
    [`1/${inventory.length + 1}`, /^Shard count must be/],
  ]) {
    assertRejectedCli(["--shard", shard, "--list"], error);
  }
  equal(runCli(["--shard", "1/3", "--unknown"]).status, 1);
});

const targetedFiles = [shardSuite, references, metadata];
test("the shard CLI lists comma-separated targeted files in caller order", () => {
  const files = `${shardSuite}, ./tests/${references},.\\tests\\${metadata}`;
  deepEqual(listedFiles("--files", files), targetedFiles);
});

test("native and Linux parallel workers apply childEnvironment after isolation", () => {
  const stdout = runFixtureCode([
    "for (const serial of [true, false]) {",
    "  let calls = 0;",
    "  const status = await runner.runTestFiles(['openspec-naming.test.mjs'], [], {",
    "    serial, childEnvironment(env) {",
    "      if ('GIT_SHARD_PROBE' in env) throw new Error('unfiltered environment');",
    "      calls++;",
    "      return env;",
    "    },",
    "  });",
    "  if (status || calls !== 1) throw new Error('worker environment hook failed');",
    "}",
    "console.log('both runs passed');",
  ].join("\n"), { GIT_SHARD_PROBE: "1" });
  match(stdout, /both runs passed/);
});

test("strict fixture probes block Node coverage injection without changing the worker environment", t => {
  const directory = makePrivateTempDir("coverage-", t);
  const source = Object.freeze({ Node_V8_Coverage: directory, KEEP: "yes" });
  deepEqual(nestedEnvironment(source), { KEEP: "yes", NODE_V8_COVERAGE: undefined });
  const output = runFixtureCode(`
    process.env.NODE_V8_COVERAGE = ${JSON.stringify(directory)};
    const env = { node_v8_coverage: "alias", NODE_V8_COVERAGE: "override", KEEP: "yes" };
    const probe = ["-p", "JSON.stringify([process.env.KEEP, 'NODE_V8_COVERAGE' in process.env, 'node_v8_coverage' in process.env])"];
    const child = runner.spawnFixtureSync(process.execPath, probe, { env, encoding: "utf8" });
    if (child.status) throw Error(child.stderr);
    console.log(JSON.stringify([JSON.parse(child.stdout), env.NODE_V8_COVERAGE, process.env.NODE_V8_COVERAGE]));
  `);
  deepEqual(JSON.parse(output), [["yes", false, false], "override", directory]);
});

test("overlapping launches release the POSIX mask only after the last exit", { skip: process.platform === "win32" }, () => {
  runFixtureCode(`
    const { default: assert } = await import("node:assert/strict");
    for (const original of [0o002, 0o047, 0o077]) {
      for (const first of [0, 1]) {
        process.umask(original);
        const gates = [Promise.withResolvers(), Promise.withResolvers()];
        const calls = gates.map(gate => runner.runTestFiles([], [], {
          serial: true, runNative: () => gate.promise,
        }));
        assert.equal(process.umask(), original | 0o022);
        gates[first].reject(Error("failed worker"));
        await assert.rejects(calls[first], /failed worker/);
        assert.equal(process.umask(), original | 0o022);
        gates[1 - first].resolve(0);
        assert.equal(await calls[1 - first], 0);
        assert.equal(process.umask(), original);
      }
    }
  `);
});

test("Linux native and fallback workers never use a rejected scratch base", { skip: process.platform !== "linux" }, t => {
  const root = makePrivateTempDir("scratch-selection-", t);
  const output = runFixtureCode(`
    const { default: assert } = await import("node:assert/strict");
    const { default: fs } = await import("node:fs");
    const { syncBuiltinESMExports } = await import("node:module");
    const { join, dirname } = await import("node:path");
    const parent = fs.realpathSync(${JSON.stringify(root)});
    fs.mkdirSync(join(parent, ".git"), { mode: 0o700 });
    const root = join(parent, "synthetic");
    fs.mkdirSync(root, { mode: 0o700 });
    const preferred = join(root, "preferred");
    const fallback = join(root, "fallback");
    for (const base of [preferred, fallback]) fs.mkdirSync(base, { mode: 0o700 });
    process.env.XDG_RUNTIME_DIR = preferred;
    process.env.TMPDIR = fallback;
    const { mkdtempSync, mkdirSync, lstatSync, accessSync } = fs;
    let scenario, attempts, inherited;
    // Simulate one eligible tmpfs even on hosts without shared memory.
    fs.statfsSync = dir => ({ type: dir === preferred ? 0x01021994 : 0, bavail: 2 ** 20, bsize: 4096 });
    // The synthetic filesystem ends at root. Keep real markers inside it.
    const external = new Set();
    for (let dir = parent; !external.has(dir); dir = dirname(dir)) external.add(dir);
    fs.accessSync = (file, mode) => {
      if (file === "/usr/bin/git" || file === "/usr/bin/python3") {
        if (scenario === "tools") throw Error("missing tool");
        return;
      }
      return accessSync(file, mode);
    };
    fs.mkdtempSync = prefix => {
      if (prefix.endsWith("/st-")) attempts.push(dirname(prefix));
      const dir = mkdtempSync(prefix);
      if (scenario === "setgid" && dirname(dir) === preferred) {
        const info = lstatSync(dir);
        assert.equal(info.uid, process.getuid());
        assert.equal(info.mode & 0o777, 0o700);
        assert.equal(info.mode & 0o2000, lstatSync(preferred).mode & 0o2000);
        assert.equal(info.mode & 0o5000, 0);
        inherited = info.mode & 0o7777;
      }
      if (scenario === "sticky" && dirname(dir) === preferred) fs.chmodSync(dir, 0o1700);
      if (scenario === "link" && dirname(dir) === preferred) {
        fs.rmdirSync(dir);
        fs.symlinkSync(fallback, dir);
      }
      if (prefix.endsWith("/st-") && (scenario === "all" || (scenario === "mode" && dirname(dir) === preferred))) {
        fs.chmodSync(dir, 0o755);
      }
      return dir;
    };
    fs.lstatSync = (file, ...args) => {
      if (args[0]?.throwIfNoEntry === false && external.has(dirname(file))) return undefined;
      const stat = lstatSync(file, ...args);
      if (stat && scenario === "uid" && dirname(file) === preferred) stat.uid++;
      return stat;
    };
    fs.mkdirSync = (file, options) => {
      if (scenario === "write" && file.endsWith("/git-templates")) throw Error("full preferred base");
      return mkdirSync(file, options);
    };
    syncBuiltinESMExports();
    assert.deepEqual(runner.preferredScratchRoots(), [preferred]);
    fs.mkdirSync(join(root, ".git"));
    assert.deepEqual(runner.preferredScratchRoots(), []);
    const native = () => runner.runTestFiles(["openspec-references.test.mjs"], [], { serial: true });
    attempts = [];
    await assert.rejects(native, /private scratch/);
    assert.deepEqual(attempts, []);
    fs.rmdirSync(join(root, ".git"));
    fs.mkdirSync(join(preferred, ".agents"));
    assert.equal(await native(), 0);
    assert.deepEqual(attempts, [fallback]);
    fs.mkdirSync(join(fallback, "AGENTS.md"));
    attempts = [];
    await assert.rejects(native, /private scratch/);
    assert.deepEqual(attempts, []);
    fs.rmdirSync(join(preferred, ".agents"));
    assert.equal(await native(), 0);
    assert.deepEqual(attempts, [preferred]);
    fs.rmdirSync(join(fallback, "AGENTS.md"));
    process.env.TMPDIR = join(root, "absent");
    attempts = [];
    assert.equal(await native(), 0);
    assert.deepEqual(attempts, [preferred]);
    process.env.TMPDIR = fallback;
    for (scenario of ["mode", "sticky", "uid", "link", "all", "write", "tools", "setgid"]) {
      if (scenario === "setgid") fs.chmodSync(preferred, 0o2700);
      attempts = [];
      const launch = () => runner.runTestFiles(["openspec-references.test.mjs"], [], {
        serial: !["write", "tools"].includes(scenario), parallelism: 2,
        runWorkers() { throw Error("unexpected parallel launch"); },
        childEnvironment(env) {
          if (scenario === "all") throw Error("unsafe launch");
          return env;
        },
      });
      if (scenario === "all") await assert.rejects(launch, /private scratch/);
      else assert.equal(await launch(), 0, scenario);
      const single = scenario === "tools" || scenario === "setgid";
      assert.deepEqual(attempts, single ? [preferred] : [preferred, fallback], scenario);
      for (const base of [preferred, fallback]) assert.deepEqual(fs.readdirSync(base), []);
    }
    console.log("Inherited scratch mode " + inherited.toString(8));
  `);
  match(output, /Inherited scratch mode (?:2700|700)/);
  t.diagnostic(output.trim().split("\n").at(-1));
});

test("a failed native launch restores the caller's mask and keeps timing slots", { skip: process.platform === "win32" }, async () => {
  const original = process.umask();
  const file = "example.test.mjs";
  await rejects(runTestFiles([file], [], {
    serial: true, timings: true,
    async runNative(files, args, { timings }) {
      equal(process.umask(), original | 0o022);
      deepEqual(timings, new Map([[file, []]]));
      throw new Error("launch failed");
    },
  }), /launch failed/);
  equal(process.umask(), original);
});

test("native and Linux worker launches forward only the transformed environment", () => {
  for (const [options, expected] of [
    [{ args: ["--test-only"], concurrency: 2 }, ["--test-only", "--test-concurrency=2"]],
    [{ linuxParallelism: 2 }, ["--test-concurrency=8"]],
  ]) {
    const parent = { GIT_SHARD_PROBE: "1", NODE_OPTIONS: "--trace-warnings", KEEP: "yes", NODE_V8_COVERAGE: "worker" };
    const transform = env => {
      deepEqual(env, { KEEP: "yes", NODE_V8_COVERAGE: "worker" });
      return { WORKER: "yes" };
    };
    const capture = (args, { env }) => ({ args, env });
    const launch = hook => runFixtureWorkers(["worker.mjs"], hook, { ...options, run: capture, parent });
    deepEqual(launch(transform), {
      args: [...expected, "worker.mjs"], env: { WORKER: "yes" },
    });
    throws(() => launch(() => { throw new Error("blocked"); }), /blocked/);
  }
});

test("runTestFiles dispatches parallel Linux workers with the caller's isolated environment", async () => {
  const calls = [];
  const options = {
    platform: "linux", parallelism: 2, serial: false, timings: false,
    prepareLinux: () => {
      calls.push("prepare");
      return { files: ["worker.mjs"], dispose: () => calls.push("dispose") };
    },
    childEnvironment(env) {
      deepEqual(env, { KEEP: "yes" });
      calls.push("transform");
      return { WORKER: "yes" };
    },
    runWorkers: (files, hook, settings) => runFixtureWorkers(files, hook, {
      ...settings, parent: { KEEP: "yes", GIT_DIR: "private", NODE_OPTIONS: "private" },
      run: (args, { env }) => ({ args, env }),
    }),
    runNative: (files, args, { sharded }) => ({ sharded }),
  };
  const launch = overrides => runTestFiles(["example.test.mjs"], [], { ...options, ...overrides });
  deepEqual(await launch(), { args: ["--test-concurrency=8", "worker.mjs"], env: { WORKER: "yes" } });
  deepEqual(calls.splice(0), ["prepare", "transform", "dispose"]);
  deepEqual(await launch({ serial: true }), { sharded: false });
  deepEqual(await launch({ platform: "darwin" }), { sharded: true });
  deepEqual(await launch({ parallelism: 1 }), { sharded: false });
  deepEqual(calls, []);
});

test("Windows shard children find Git's shell without changing the parent environment", () => {
  const root = path.win32.join("C:", "Mock Git");
  const tools = path.win32.join("C:", "tools");
  const bin = path.win32.join(root, "usr", "bin");
  for (const dir of ["cmd", "bin", "mingw64\\bin"]) {
    const git = path.win32.join(root, dir);
    for (const key of ["Path", "PATH", "pAtH"]) {
      const original = tools + ';"' + git + '"';
      const env = Object.freeze({ [key]: original, KEEP: "yes" });
      const files = new Set([git + "\\git.exe", bin + "\\sh.exe"]);
      const exists = file => files.has(file);
      deepEqual(testChildEnvironment(env, "win32", exists), { [key]: original + ";" + bin, KEEP: "yes" });
      deepEqual(testChildEnvironment(env, "linux", exists), env);
      files.add(tools + "\\sh.exe");
      deepEqual(testChildEnvironment(env, "win32", exists), env);
      files.clear();
      files.add(git + "\\git.exe");
      deepEqual(testChildEnvironment(env, "win32", exists), env);
    }
  }
});

test("Windows shell fallback appends usr/bin then bin only when each supplies sh", () => {
  const root = path.win32.join("C:", "Mock Git");
  const cmd = path.win32.join(root, "cmd");
  const usr = path.win32.join(root, "usr", "bin");
  const bin = path.win32.join(root, "bin");
  const files = new Set([cmd + "\\git.exe", usr + "\\sh.exe", bin + "\\sh.exe"]);
  const enrich = env => testChildEnvironment(env, "win32", file => files.has(file));
  const env = Object.freeze({ Path: cmd, KEEP: "yes" });
  const both = enrich(env);
  deepEqual(both, { ...env, Path: [cmd, usr, bin].join(";") });
  equal(enrich(both), both);
  files.delete(usr + "\\sh.exe");
  deepEqual(enrich(env), { ...env, Path: [cmd, bin].join(";") });
  for (const empty of [{}, { PATH: "" }]) equal(enrich(empty), empty);
});

test("direct Windows fixtures find Git sh while explicit PATH overrides stay isolated", {
  skip: process.platform !== "win32" && "requires Git for Windows",
}, t => {
  const git = spawnSync("git", ["--exec-path"], { encoding: "utf8" });
  equal(git.status, 0, git.stderr);
  const root = path.resolve(git.stdout.trim(), "../../..");
  const cmd = path.join(root, "cmd");
  if (!regularFile(path.join(cmd, "git.exe")) ||
      (!regularFile(path.join(root, "usr", "bin", "sh.exe")) && !regularFile(path.join(root, "bin", "sh.exe")))) {
    t.skip("requires standard Git for Windows layout");
    return;
  }
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toUpperCase() === "PATH") delete env[key];
  env.Path = cmd;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { equal, throws } from "node:assert/strict";
    import { spawnFixtureSync } from "${testUrl("./test-shards.mjs")}";
    import { shell } from "${testUrl("./delivery-operations-fixture.mjs")}";
    const original = process.env.PATH;
    const run = options => spawnFixtureSync("sh", ["-c", "exit 0"], options);
    for (const env of [{ Path: original }, { PATH: "" }, {}]) {
      equal(run({ env }).error?.code, "ENOENT");
    }
    const result = run();
    equal(result.status, 0, result.error?.message);
    equal(shell('printf "%s" "$FIXTURE_VALUE"', { FIXTURE_VALUE: "bound" }), "bound");
    throws(() => shell("exit 0", { pAtH: original }), { code: "ENOENT" });
    equal(process.env.PATH, original);
  `], { env, encoding: "utf8" });
  equal(child.status, 0, child.stderr);
});

test("suite hints follow re-exports and dynamic imports and skip nonexistent helpers", async () => {
  const sources = {
    "star.test.mjs": 'export * from "./test-shards.mjs";',
    "named.test.mjs": "export { runTestFiles as run } from './test-shards.mjs';",
    "dynamic.test.mjs": 'const runner = await import("./test-shards.mjs");',
    "comment.test.mjs": '// import("./test-shards.mjs")',
  };
  let reads = 0;
  const read = file => {
    reads++;
    return sources[path.basename(file)];
  };
  const suites = Object.keys(sources);
  equal(await suiteHint(suites, "typo.mjs", read), "");
  equal(reads, 0);
  equal(await suiteHint(suites, runnerFile, read),
    ". Try --files tests/star.test.mjs,tests/named.test.mjs,tests/dynamic.test.mjs");
  assertRejectedCli(["--file", "scripts/test-shards.mjs"], /^Unknown test filename: scripts\/test-shards\.mjs\s*$/);
});

test("suite hints accept complete dynamic template specifiers and ignore interpolation", async () => {
  const sources = {
    "plain.test.mjs": 'await import(`./test-shards.mjs`);',
    "variable.test.mjs": 'await import(`./${name}`);',
    "suffix.test.mjs": 'await import(`./test-shards.mjs${suffix}`);',
  };
  equal(await suiteHint(Object.keys(sources), runnerFile, file => sources[path.basename(file)]),
    ". Try --files tests/plain.test.mjs");
});

test("targeting helpers rejects them and identifies registered importing suites", () => {
  assertRejectedCli(["--files", "tests/delivery-operations-wave-train.mjs"],
    new RegExp("Unknown test filename: .*--files " +
      [portfolio, ...supervisorFiles.toSorted(), operations].map(file => "tests/" + file.replaceAll(".", "\\.")).join(",")));
  assertRejectedCli(["--files", "tests/wiki-issue-intake.mjs"],
    /Unknown test filename: .*--files tests\/delivery-operations-briefs-intake\.test\.mjs/);
});

test("the shard CLI combines repeated --file and --files options and emits JSON without execution", () => {
  deepEqual(cliJson(
    "--file", `.\\tests\\${shardSuite}`,
    "--files", references,
    "--file", `./tests/${metadata}`,
  ), targetedFiles);
});

test("the shard CLI rejects invalid targeted selections before execution", () => {
  const fileArgs = files => files.map(file => ["--file", file]);
  assertRejectedInputs(/Unknown test filename/, fileArgs([
    "missing.test.mjs", `../tests/${shardSuite}`, `./tests/../${shardSuite}`,
    ".\\tests\\missing.test.mjs", `./${shardSuite}`,
  ]));
  assertRejectedInputs(/Empty test filename/, [
    ...fileArgs(["tests/", "./tests/", " "]),
    ["--files", `${shardSuite},,${metadata}`],
  ]);
  for (const flag of ["--file", "--files"]) {
    assertRejectedCli([flag], new RegExp(`^Missing value for ${flag}\\s*$`));
  }
  const slash = `tests/${shardSuite}`;
  const backslash = `tests\\${shardSuite}`;
  assertRejectedInputs(/Duplicate test filename/, [
    ["--file", shardSuite, "--file", slash],
    ["--files", `${shardSuite},${backslash}`],
    ["--files", `./${slash},.\\${backslash}`],
  ]);
  assertRejectedInputs(/Cannot mix --shard/, [
    ["--shard", "1/3", "--files", shardSuite],
    ["--file", shardSuite, "--shard", "1/3"],
  ]);
});

test("the shard CLI help documents both modes and inspection options", () => {
  const stdout = cliOutput("--help");
  for (const option of ["--shard", "--files", "--file", "--list", "--json"]) {
    ok(stdout.includes(option), option);
  }
});
