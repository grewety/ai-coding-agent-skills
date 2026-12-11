import { deepEqual, doesNotThrow, equal, match, notDeepEqual, ok, rejects, throws } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertBlacksmithWindowsReplayConfig, assertBlacksmithWindowsSeedGroups, assertShippedBlacksmithWindowsSeedGroups,
  blacksmithWindowsReplayCeilings, estimateShardFileDuration as shardDuration, hostedWindowsSixShardCeilings, partitionTestFiles,
} from "../scripts/test-shard.mjs";
import { estimateTestFileDuration, fixtureWorkerCount, prepareWindowsFixtureCache, printTimings } from "./test-shards.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { buildWindowsReviewFixture, prewarmWindowsReviewFixture, publishWindowsReviewFixture } from "./review-direct-fixture.mjs";
import packageManifest from "../package.json" with { type: "json" };
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };

const cli = fileURLToPath(new URL("../scripts/test-shard.mjs", import.meta.url));
const runnerFile = "test-shards.mjs";
const fixtureRunner = JSON.stringify(new URL(runnerFile, import.meta.url).href);
const testSuffix = ".test.mjs";
const inventory = readdirSync(new URL(".", import.meta.url)).filter(name => name.endsWith(testSuffix)).sort();
const timingPrefix = "TEST_SHARD_TIMINGS_MS ";

function runCli(args) {
  return runNode([cli, ...args]);
}

function cliOutput(...args) {
  return successfulOutput(runCli(args));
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
  return partitionTestFiles(inventory, total, platform, options);
}

function windowsLayout(weights) {
  return shardsFor(6, "win32", { blacksmithWindowsWeights: weights });
}

function assertCompleteLayout(shards, total, platform) {
  equal(shards.length, total);
  equal(shards.flat().length, 75);
  assertInventory(shards, total, platform);
}

function assertInventory(shards, total, platform) {
  deepEqual(shards, partitionTestFiles(inventory.toReversed(), total, platform));
  deepEqual(shards.flat().sort(), inventory, platform);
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
  for (const [platform, total] of blacksmithLayouts) {
    for (const value of values) {
      throws(() => shardsFor(total, platform, { [option]: value }), { name, message: `${option} ${message}` });
    }
  }
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function positiveDuration(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function runFixtureCode(code, env = { ...process.env }) {
  delete env.NODE_TEST_CONTEXT;
  return successfulOutput(runNode(["--input-type=module", "--eval", code], env));
}

function runNode(args, env) {
  const result = spawnSync(process.execPath, args, { encoding: "utf8", env });
  if (result.error) throw result.error;
  return result;
}

function setFixtureEnv(t, name, value) {
  const previous = process.env[name];
  process.env[name] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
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
      const stdout = cliOutput("--shard", `${index + 1}/${total}`, "--list", "--json");
      deepEqual(JSON.parse(stdout), filenames);
    }
  });

  test(`partitioning into ${total} shard(s) balances Windows and macOS duration estimates`, () => {
    for (const platform of ["win32", "darwin"]) {
      const duration = estimatedDuration(platform, total);
      const weights = inventory.map(duration);
      const lowerBound = Math.max(sum(weights) / total, ...weights);
      const loads = shardsFor(total, platform).map(files => sum(files.map(duration)));
      ok(Math.max(...loads) <= 1.15 * lowerBound, `${platform} estimated loads: ${loads.join(", ")}`);
    }
  });
}

const goalFirst = "item55-pr-fix-lineage-goal-first.test.mjs";
const taskGuided = "item55-pr-fix-lineage-task-guided.test.mjs";
const lineage = [goalFirst, taskGuided];
const directReceipts = "review-direct-receipts.test.mjs";
const directRuntime = "review-direct-runtime.test.mjs";
const directReview = [directReceipts, directRuntime];
const deliveryBriefs = "delivery-operations-briefs.test.mjs";
const lowTouch = "low-touch-delivery.test.mjs";
const readonlyReview = "run-readonly-review.test.mjs";
const protectedFinish = "protected-finish.test.mjs";
const supervisor = "delivery-operations-supervisor.test.mjs";
const incrementalReview = "review-incremental.test.mjs";
const deliveryRuntime = "delivery-runtime.test.mjs";
const deliveryOperations = "delivery-operations.test.mjs";
const operatorWorkflow = "operator-workflow.test.mjs";
const openspecIntegration = "openspec-integration.test.mjs";
const gateCapture = "gate-capture.test.mjs";
const candidateReview = "review-candidate.test.mjs";
const recordContainment = "record-io-containment.test.mjs";
const localInstallation = "local-profile-installation.test.mjs";
const shardSuite = "test-shard.test.mjs";
const metadata = "openspec-metadata.test.mjs";
const references = "openspec-references.test.mjs";
const documentation = "documentation.test.mjs";
const candidateCheck = "check-candidate.test.mjs";
const finishCredits = "item55-finish-credits.test.mjs";
const evidenceRetention = "evidence-retention.test.mjs";
const openspecDelivery = "openspec-delivery.test.mjs";
const calibratedSuites = [deliveryOperations, protectedFinish, ...lineage, readonlyReview];
const wave55Hotspots = [deliveryOperations, supervisor, candidateReview, readonlyReview];
const wave48WindowsHotspots = [operatorWorkflow, incrementalReview, readonlyReview, taskGuided];
const hotspotPairs = {
  win32: [[deliveryBriefs, openspecIntegration]],
  darwin: [
    [directRuntime, deliveryRuntime],
    [lowTouch, taskGuided],
  ],
};
const hotspotNeighbors = {
  win32: [
    [deliveryRuntime, [deliveryBriefs, protectedFinish, ...lineage]],
    [incrementalReview, [openspecIntegration, directReceipts]],
    [openspecIntegration, [directReceipts]],
    [lowTouch, [operatorWorkflow, taskGuided, readonlyReview,
      protectedFinish, deliveryBriefs, goalFirst, openspecIntegration]],
  ],
  darwin: [
    [deliveryBriefs, [supervisor]],
    [directRuntime, lineage],
    [deliveryRuntime, [incrementalReview, taskGuided]],
    [lowTouch, [operatorWorkflow]],
    [protectedFinish, directReview],
    [candidateReview, [deliveryOperations, supervisor, readonlyReview]],
    [readonlyReview, [incrementalReview, lowTouch, directReceipts, taskGuided]],
  ],
};
const tailCohorts = {
  win32: [
    // Waves 22, 23 and 25.
    [deliveryBriefs, directRuntime],
    [lowTouch, supervisor],
    [deliveryBriefs, directReceipts, deliveryOperations],
    [deliveryRuntime, supervisor],
    [deliveryBriefs, taskGuided],
    [deliveryBriefs, gateCapture],
    // Wave 41, PR #428 jobs 8/8 and 6/8.
    [deliveryBriefs, incrementalReview, candidateReview, documentation],
    [readonlyReview, supervisor, directReceipts],
    // Wave 42.
    [protectedFinish, supervisor, incrementalReview],
    [lowTouch, deliveryRuntime],
    // Wave 43.
    [readonlyReview, goalFirst],
    [openspecIntegration, supervisor, deliveryOperations],
    [deliveryRuntime, deliveryOperations],
    [taskGuided, documentation],
  ],
  darwin: [
    // Waves 23 and 25.
    [directRuntime, lowTouch],
    [incrementalReview, protectedFinish],
    [incrementalReview, lowTouch],
    [incrementalReview, deliveryBriefs],
    // Wave 41, PR #428 job 1/4.
    [lowTouch, directReceipts, goalFirst],
    // Wave 42.
    [operatorWorkflow, directReceipts],
    // Wave 43.
    [protectedFinish, lowTouch],
    [protectedFinish, taskGuided],
    [readonlyReview, operatorWorkflow],
  ],
};

// Model two lanes of whole files. Hosted wall time is measured separately.
function estimateLanes(files, weightOf) {
  const weights = files.map(weightOf).sort((a, b) => b - a);
  const lanes = [0, 0];
  for (const weight of weights) lanes[lanes[0] <= lanes[1] ? 0 : 1] += weight;
  return lanes;
}

function shardLoads(shards, weightOf) {
  return shards.map(files => {
    const [left, right] = estimateLanes(files, weightOf);
    return { sum: left + right, peak: Math.max(left, right) };
  });
}

function assertShardBalance(shards, platform, maxLoadRatio, wallLimit, minHeadroom) {
  ok(shards.every(files => files.length >= 5), `File counts: ${shards.map(files => files.length).join(", ")}`);
  const loads = shardLoads(shards, estimatedDuration(platform, shards.length));
  const totals = loads.map(load => load.sum);
  ok(Math.max(...totals) <= maxLoadRatio * Math.min(...totals), `Estimated loads in ms: ${totals.join(", ")}`);
  const peak = Math.max(...loads.map(load => load.peak));
  ok(peak <= wallLimit * (1 - minHeadroom),
    `Estimated ${platform} peak of ${peak} ms leaves less than ${minHeadroom * 100}% headroom under ${wallLimit} ms`);
}

function replayLoads(shards, spans, index) {
  return shardLoads(shards, file => spans[file][index]);
}

test("the two-shard Blacksmith macOS layout covers the full inventory and keeps hotspot pairs apart", () => {
  const shards = shardsFor(2, "darwin");
  assertCompleteLayout(shards, 2, "darwin");
  assertCohortsSeparated(shards, [
    lineage,
    directReview,
    [protectedFinish, lowTouch],
    [deliveryOperations, supervisor],
  ]);
  assertShardBalance(shards, "darwin", 1.005, 125_000, 0);
});

test("six Blacksmith Windows shards cover the full inventory and keep hotspot cohorts apart", () => {
  const shards = windowsLayout();
  assertCompleteLayout(shards, 6, "win32");
  assertCohortsSeparated(shards, [
    [protectedFinish, lowTouch, readonlyReview], // Wave 69
    [taskGuided, deliveryBriefs, "worktree-lifecycle.test.mjs", "review-git-safety.test.mjs"], // Wave 71
    wave55Hotspots, wave48WindowsHotspots,
    directReview, lineage, [lowTouch, candidateReview],
    [protectedFinish, deliveryRuntime],
    [protectedFinish, taskGuided],
    [protectedFinish, "implementer-runtime.test.mjs"],
    [protectedFinish, gateCapture],
    [lowTouch, deliveryOperations],
    [taskGuided, localInstallation],
    [supervisor, finishCredits],
    [supervisor, candidateCheck],
    [goalFirst, gateCapture],
    [lowTouch, "openspec-orchestration-core.test.mjs"],
  ]);
  assertShardBalance(shards, "win32", 1.03, 90_000, 0);
  const summedWork = shards.map(files => sum(files.map(file => blacksmithWindows.weightsMs[file])));
  ok(Math.max(...summedWork) <= 176_800, `Median-weight summed work in ms: ${summedWork.join(", ")}`);
});

test("Blacksmith Windows pins suite placements and caps load on shards 4 and 6", () => {
  const shards = windowsLayout();
  for (const [placement, assigned, expected, ...files] of [
    ["shard 1/6", shards[0], true, evidenceRetention, directReceipts],
    ["shard 2/6", shards[1], true, taskGuided, openspecDelivery],
    ["shard 5/6", shards[4], true, shardSuite],
    ["shards 1–3", shards.slice(0, 3).flat(), true, candidateCheck, gateCapture],
    ["outside shard 4/6", shards[3], false, finishCredits, "implementer-claims.test.mjs", localInstallation],
  ]) {
    for (const file of files) equal(assigned.includes(file), expected, `${file} should run ${placement}`);
  }
  const loads = shardLoads(shards, estimatedDuration("win32", 6));
  for (const [metric, label, absoluteCap] of [
    ["sum", "median-weight sum", 175_500],
    ["peak", "median-weight two-lane peak", 88_500],
  ]) {
    const values = loads.map(load => load[metric]);
    const ordered = values.toSorted((a, b) => a - b);
    const mean = sum(values) / values.length;
    const median = (ordered[2] + ordered[3]) / 2;
    const otherMax = Math.max(values[0], values[1], values[2], values[4]);
    for (const index of [3, 5]) {
      for (const [bound, cap] of [
        ["absolute cap", absoluteCap],
        ["101% of the mean", 1.01 * mean],
        ["101% of the median", 1.01 * median],
        ["101% of the other shards' maximum", 1.01 * otherMax],
      ]) {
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
  const originalWeights = new Map(Object.entries(weightsMs));
  const baseline = windowsLayout();
  for (const [file, delta] of [
    [recordContainment, -250],
    ["bounded-worker.test.mjs", 250],
    [localInstallation, -1_000],
    [evidenceRetention, 1_000],
    ["agent-setup.test.mjs", -2_500],
    ["publishing.test.mjs", 2_500],
  ]) {
    const weights = new Map(originalWeights);
    weights.set(file, originalWeights.get(file) + delta);
    const shards = windowsLayout(weights);
    const context = `Changing ${file} by ${delta} ms`;
    notDeepEqual(shards, baseline, `${context} should change the layout`);
    deepEqual(shards.flat().sort(), inventory, `${context} should preserve coverage`);
    ok(shards[4].includes(shardSuite), `${context} moved the scheduling suite`);
  }
  deepEqual(weightsMs, Object.fromEntries(originalWeights));
  deepEqual(windowsLayout(), baseline);
});

// Fingerprints of the exact ordered assignments retained by the Wave 85 audit.
for (const [platform, total, expected] of [
  ["win32", 6, "f9a7d2630a9415949dd37de4422ce82cff73f7664dc74ddde89f5620c9f4d75e"],
  ["win32", 8, "d1b064a3dc0f191bf03759a2912550b305b21a6aa7e050c09ed489d46b5da443"],
  ["darwin", 2, "22ec52c097df536d9dd3363152b8883a5b2953cb19804a596edeca06ced6eb38"],
  ["darwin", 4, "b163ee82b4ea35a0d99acbfa0384cdb7a4feb85dae54e3a73eabdb9c1d04bc45"],
]) {
  test(`${platform}/${total} preserves its ordered shard assignments`, () => {
    const shards = shardsFor(total, platform);
    assertInventory(shards, total, platform);
    equal(createHash("sha256").update(JSON.stringify(shards)).digest("hex"), expected);
  });
}

for (const [platform, total, maxLoadRatio, wallLimit, minHeadroom] of [
  ["win32", 8, 1.002, 225_000, 0.20],
  ["darwin", 4, 1.001, 160_000, 0.08],
]) {
  const layout = platform === "darwin" ? "four-shard macOS replay" : "eight-shard Windows CI layout";
  test(`the ${layout} meets the estimated time and spread targets`, () => {
    assertShardBalance(shardsFor(total, platform), platform, maxLoadRatio, wallLimit, minHeadroom);
  });

  test(`the ${layout} separates the hottest suites`, () => {
    const shards = shardsFor(total, platform);
    const duration = estimatedDuration(platform);
    const anchors = platform === "win32"
      ? inventory.toSorted((a, b) => duration(b) - duration(a)).slice(0, total)
      : [protectedFinish, lowTouch, ...directReview];
    assertSeparated(shards, anchors);
    if (platform === "win32") {
      assertSeparated(shards, wave48WindowsHotspots);
    }
    if (platform === "darwin") {
      equal(shardIndex(shards, protectedFinish), shardIndex(shards, goalFirst));
    }
    for (const [anchor, files] of hotspotNeighbors[platform]) {
      assertCohortsSeparated(shards, files.map(file => [anchor, file]));
    }
    const windowsCohorts = platform === "win32"
      ? [wave55Hotspots, [protectedFinish, lowTouch, directReceipts]]
      : [];
    assertCohortsSeparated(shards, [lineage, directReview, ...hotspotPairs[platform],
      ...windowsCohorts, ...tailCohorts[platform]]);
  });
}

for (const [label, pair] of [
  ["Delivery Operations and Operator Workflow", [deliveryOperations, operatorWorkflow]],
  ["Protected Finish and Delivery Operations Briefs", [protectedFinish, deliveryBriefs]],
]) {
  test(`win32/8 keeps ${label} on different shards`, () => {
    assertSeparated(shardsFor(8, "win32"), pair);
  });
}

for (const [anchor, ceilingSeconds] of [[deliveryOperations, 140], [protectedFinish, 145]]) {
  test(`the Windows ${anchor} companion lane stays at or below ${ceilingSeconds} seconds`, () => {
    const files = shardsFor(8, "win32").find(shard => shard.includes(anchor));
    const weightOf = estimatedDuration("win32");
    ok(files.every(file => weightOf(file) <= weightOf(anchor)), `${anchor} must fit on the first lane`);
    const [, companion] = estimateLanes(files, weightOf);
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

const { calibration } = shardWeights;
const { windowsSpansMs, macosSpansMs, blacksmithMacos, blacksmithWindows } = calibration;
const blacksmithLayouts = [["win32", 6], ["darwin", 2]];
const hostedRuns = ["48479797995", "48490642657", "48494840076"];
const blacksmithWindowsRuns = ["48717129518", "48716512369", "48717735568"];
const blacksmithMacosRuns = [...blacksmithWindowsRuns, "48720658192", "48723594760"];

function assertSpans(spans, count, file) {
  equal(spans.length, count, file);
  ok(spans.every(positiveDuration), file);
}

function assertUnmeasuredWeight(platform, total) {
  equal(shardDuration(runnerFile, platform, total), estimateTestFileDuration(runnerFile, platform));
}

test("both native job weight tables smooth the hosted spans for every file", () => {
  deepEqual(calibration.runs, hostedRuns);
  equal(calibration.formula, "Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100");
  ok(!Object.hasOwn(calibration, "exception"));
  for (const [platform, fileSpans] of [["win32", windowsSpansMs], ["darwin", macosSpansMs]]) {
    deepEqual(Object.keys(fileSpans).sort(), inventory);
    for (const [file, spans] of Object.entries(fileSpans)) {
      assertSpans(spans, 3, file);
      const [w57, w58, w59] = spans;
      const weight = Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100;
      equal(shardWeights[platform][file], weight, `${platform}/${file}`);
    }
  }
});

for (const [platform, liveTotal, hostedTotal, runner, calibration, expectedRuns] of [
  ["win32", 6, 8, "blacksmith-4vcpu-windows-2025", blacksmithWindows, blacksmithWindowsRuns],
  ["darwin", 2, 4, "blacksmith-6vcpu-macos-latest", blacksmithMacos, blacksmithMacosRuns],
]) {
  test(`${platform}/${liveTotal} uses runner-specific median weights and ${platform}/${hostedTotal} keeps hosted weights`, () => {
    const { runner: calibratedRunner, runs, formula, spansMs, weightsMs } = calibration;
    equal(calibratedRunner, runner);
    deepEqual(runs, expectedRuns);
    equal(formula, "Math.ceil(median(spansMs) / 100) * 100");
    deepEqual(Object.keys(spansMs).sort(), inventory);
    deepEqual(Object.keys(weightsMs).sort(), inventory);
    for (const [file, spans] of Object.entries(spansMs)) {
      assertSpans(spans, expectedRuns.length, file);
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
  deepEqual(hostedWindowsSixShardCeilings, [[197_234, 394_402], [197_604, 394_843], [186_163, 371_190]]);
  deepEqual(blacksmithWindowsReplayCeilings, [[92_000, 182_000], [90_000, 178_000], [102_000, 195_000]]);
  for (const ceilings of [hostedWindowsSixShardCeilings, blacksmithWindowsReplayCeilings]) {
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
  const [a, b, c, d, e] = [..."abcde"].map(name => name + testSuffix);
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

test("the partitioner rejects malformed Blacksmith Windows hotspot groups", () => {
  assertInvalidWindowsOptions("blacksmithWindowsHotspots", [null, ["a.test.mjs"], [[42]], Array(1), [Array(1)]],
    "TypeError", "must be an array of arrays of strings");
});

test("the partitioner rejects malformed Blacksmith Windows weight entries", () => {
  const file = recordContainment;
  const badShape = [
    { [file]: 100 }, null, false, "", [file], [[file]], [[file, 100, 200]], Array(1),
    new Map([[42, 100]]), [["", 100]], [[file, "100"]],
  ];
  const badRange = [-1, NaN, Infinity, -Infinity].map(weight => [[file, weight]]);
  const option = "blacksmithWindowsWeights";
  assertInvalidWindowsOptions(option, badShape, "TypeError", "must be a Map or iterable of [non-empty string, number] entries");
  assertInvalidWindowsOptions(option, badRange, "RangeError", "weights must be finite and non-negative");
});

test("the partitioner accepts Blacksmith Windows weight maps and entry iterables", () => {
  const file = recordContainment;
  const entries = [[file, blacksmithWindows.weightsMs[file] - 250], ["unselected.test.mjs", 0]];
  const baseline = windowsLayout();
  const fromMap = windowsLayout(new Map(entries));
  notDeepEqual(fromMap, baseline);
  deepEqual(fromMap.flat().sort(), inventory);
  for (const weights of [entries, entries.values()]) {
    deepEqual(windowsLayout(weights), fromMap);
  }
  deepEqual(
    shardsFor(2, "darwin", { blacksmithWindowsWeights: entries }),
    shardsFor(2, "darwin"),
  );
});

test("the partitioner reads each getter-backed Blacksmith Windows weight index once", () => {
  const file = recordContainment;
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

test("both Blacksmith macOS shards stay within the median and five historical replay ceilings", () => {
  const shards = shardsFor(2, "darwin");
  // Each pair records summed work and two-lane peak in milliseconds.
  const expected = [
    [[246_400, 123_200], [246_300, 123_200]],
    [[262_521, 131_262], [259_891, 129_948]],
    [[227_866, 113_934], [224_007, 112_015]],
    [[239_585, 119_794], [235_036, 117_527]],
    [[234_324, 117_167], [236_413, 118_208]],
    [[277_254, 138_631], [277_221, 138_625]],
  ];
  // Run 48723594760 totals 554,475 ms, so one shard needs at least 277,238 ms.
  const ceilings = [[255_000, 125_000], ...Array(4).fill([270_000, 135_000]), [277_300, 139_000]];
  for (const [index, run] of ["Medians", ...blacksmithMacosRuns].entries()) {
    const loads = index === 0
      ? shardLoads(shards, estimatedDuration("darwin", 2))
      : replayLoads(shards, blacksmithMacos.spansMs, index - 1);
    const results = loads.map(({ sum, peak }) => [sum, peak]);
    const [sumCeiling, peakCeiling] = ceilings[index];
    for (const [shard, [sum, peak]] of results.entries()) {
      ok(sum <= sumCeiling && peak <= peakCeiling, `${run} shard ${shard + 1}: ${sum} ms sum, ${peak} ms peak`);
    }
    deepEqual(results, expected[index], run);
  }
});

for (const [platform, total, fileSpans, runs, wave, ceilings] of [
  ["win32", 6, windowsSpansMs, hostedRuns, "57–59", hostedWindowsSixShardCeilings],
  ["win32", 8, windowsSpansMs, hostedRuns, "57–59", [[195_000, 350_000], [200_000, 330_000], [180_000, 330_000]]],
  ["darwin", 4, macosSpansMs, hostedRuns, "57–59", [[145_000, 280_000], [160_000, 315_000], [150_000, 290_000]]],
  ["win32", 6, blacksmithWindows.spansMs, blacksmithWindowsRuns, "71", blacksmithWindowsReplayCeilings],
]) {
  test(`${platform}/${total} stays within the Wave ${wave} replay ceilings`, () => {
    const shards = shardsFor(total, platform);
    for (const [index, run] of runs.entries()) {
      const [laneCeiling, summedCeiling] = ceilings[index];
      const loads = replayLoads(shards, fileSpans, index);
      const peak = Math.max(...loads.map(load => load.peak));
      ok(peak <= laneCeiling, `Run ${run} replay peak: ${peak} ms`);
      const summedPeak = Math.max(...loads.map(load => load.sum));
      ok(summedPeak <= summedCeiling, `Run ${run} replay summed peak: ${summedPeak} ms`);
    }
  });
}

test("read-only review fixtures preserve the Wave 44 worker peak reduction", () => {
  const currentMax = Math.max(...fixtureShards[readonlyReview]);
  // Wave 44 split the fixture for empty, non-object, and invalid candidate reports.
  ok(currentMax <= 50_000, `Estimated peak in ms: ${currentMax}`);
  ok(currentMax <= 0.70 * 71_788);
});

test("low-touch fixture workers preserve the Wave 47 peak and spread targets", () => {
  const loads = fixtureShards[lowTouch];
  const peak = Math.max(...loads);
  ok(peak <= 5_000, `Estimated peak in ms: ${peak}`);
  ok(peak <= 1.05 * Math.min(...loads), `Estimated worker loads in ms: ${loads.join(", ")}`);
});

test("lineage fixtures preserve the Wave 46 worker peak reductions", () => {
  for (const file of lineage) {
    ok(Math.max(...fixtureShards[file]) < 135_000, file);
  }
});

const linuxWorkers = [[1, 1], [2, 2], [3, 2], [4, 2], [5, 4]];
const nativeWorkers = [[8, 4], [4, 4], [3, 3]];
for (const file of [deliveryBriefs, supervisor, ...calibratedSuites]) {
  test(`${file} uses two workers on low-CPU Linux and four at native capacity`, () => {
    for (const platform of ["linux", "darwin", "win32"]) {
      const cases = platform === "linux" ? linuxWorkers : nativeWorkers;
      for (const [capacity, workers] of cases) {
        equal(fixtureWorkerCount(file, platform, capacity), workers, `${platform} at capacity ${capacity}`);
      }
    }
  });
}

const balancedFixtureSuites = [deliveryBriefs, ...calibratedSuites, lowTouch];
for (const file of [operatorWorkflow, incrementalReview, ...balancedFixtureSuites]) {
  const count = file === incrementalReview ? 3 : 4;
  test(`${file} worker estimates sum to its recorded per-test durations`, () => {
    const marker = "FIXTURE_NAMES_JSON ";
    const code = `const { fixtureNames } = await import(${fixtureRunner});
      globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: ${count} };
      await import(${JSON.stringify(new URL(file, import.meta.url).href)});
      console.log(${JSON.stringify(marker)} + JSON.stringify(fixtureNames()));`;
    const stdout = runFixtureCode(code);
    const frames = stdout.split(/\r?\n/).filter(line => line.startsWith(marker));
    equal(frames.length, 1, stdout);
    const names = JSON.parse(frames[0].slice(marker.length));
    equal(new Set(names).size, names.length, `${file} has duplicate fixture registrations`);
    if (lineage.includes(file)) equal(names.length, 7);
    if (file === readonlyReview) equal(names.length, 23);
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
    const largest = Math.max(...durations);
    const peak = Math.max(...workers);
    const lightest = Math.min(...workers);
    if (file === protectedFinish) {
      ok(names.length >= 25, `Discovered ${names.length} Protected Finish fixtures`);
      ok(largest <= 65_000, `Largest Protected Finish fixture: ${largest} ms`);
      ok(peak <= 130_000, `Estimated Protected Finish peak: ${peak} ms`);
      ok(peak <= 1.05 * lightest, `Protected Finish worker loads: ${workers.join(", ")}`);
    }
    equal(sum(workers), sum(durations));
    if (balancedFixtureSuites.includes(file)) {
      const expectedLoads = Array(count).fill(0);
      for (const duration of durations.toSorted((a, b) => b - a)) {
        const index = expectedLoads.indexOf(Math.min(...expectedLoads));
        expectedLoads[index] += duration;
      }
      deepEqual(workers, expectedLoads);
    }
    if (file === incrementalReview) {
      ok(largest <= lightest, workers.join(", "));
      ok(peak <= 1.05 * lightest, workers.join(", "));
    }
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
  const cached = path.join(root, "cached.exe");
  const staging = path.join(root, "staging.exe");
  const busy = Object.assign(new Error("sharing violation"), { code: "EBUSY" });
  const renameFixture = t.mock.fn(async () => { throw busy; });

  await rejects(publishWindowsReviewFixture(staging, cached, renameFixture), busy);
  mkdirSync(cached);
  await rejects(publishWindowsReviewFixture(staging, cached, renameFixture), busy);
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
    const templates = path.join(root, "templates");
    const bin = path.join(root, "bin");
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
    const executable = await buildWindowsReviewFixture(bin, "claude", missingCompiler);
    deepEqual(readFileSync(executable), contents);
    equal(readFileSync(path.join(bin, "node-path.txt"), "utf8"), process.execPath);

    setFixtureEnv(t, "AI_SKILLS_WINDOWS_FIXTURE_LOCAL", "1");
    await rejects(buildWindowsReviewFixture(bin, "local", missingCompiler), { code: "ENOENT" });
    const local = await buildWindowsReviewFixture(bin, "local");
    equal(readFileSync(local).subarray(0, 2).toString("ascii"), "MZ");
  });

test("a timed fixture run ends with one deterministic per-file wall-time summary", () => {
  const filenames = ["openspec-naming.test.mjs", "native-test-scheduling.test.mjs"];
  const code = `const { runTestFiles } = await import(${fixtureRunner});
    process.exitCode = await runTestFiles(${JSON.stringify(filenames)});`;
  const stdout = runFixtureCode(code, { ...process.env, TEST_SHARD_TIMINGS: "1" });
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
  const outside = path.join(scratch, "outside");
  mkdirSync(path.join(root, "00001"), { recursive: true });
  mkdirSync(outside);
  writeFileSync(path.join(outside, "outside.timing.json"), "[100,200]");
  symlinkSync(outside, path.join(root, "linked"), process.platform === "win32" ? "junction" : "dir");
  const timing = (name, contents) => {
    const file = path.join(root, name);
    writeFileSync(file, contents);
    return file;
  };
  const first = timing("first.json", "[100,200]");
  const last = timing("last.json", "[150,325]");
  const directory = path.join(root, "directory.json");
  mkdirSync(directory);
  const log = t.mock.method(console, "log", () => {});
  const outsideTiming = "outside.timing.json";
  const files = {
    complete: [first, last],
    escaped: [[root, "..", "outside", outsideTiming].join(path.sep)],
    linked: [path.join(root, "linked", outsideTiming)],
    missing: [path.join(root, "missing.json")],
    nested: [timing("00001/nested.timing.json", "[110,245]")],
    "not-a-file": [directory],
    reversed: [timing("reversed.json", "[200,100]")],
    truncated: [first, timing("truncated.json", "[150,")],
    "wrong-shape": [timing("wrong-shape.json", '["100",200]')],
  };
  const entries = Object.entries(files);
  const durations = { complete: 225, nested: 135 };
  printTimings(new Map(entries.map(([name, paths]) => [name + testSuffix, paths])), root);
  const expected = Object.fromEntries(entries.map(([name]) => [name + testSuffix, durations[name] ?? null]));
  deepEqual(log.mock.calls.map(call => call.arguments), [[timingPrefix + JSON.stringify(expected)]]);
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

test("the shard CLI lists comma-separated targeted files in caller order", () => {
  const files = `${shardSuite}, ./tests/${references},.\\tests\\${metadata}`;
  deepEqual(listedFiles("--files", files), [shardSuite, references, metadata]);
});

test("the shard CLI combines repeated --file and --files options and emits JSON without execution", () => {
  const stdout = cliOutput(
    "--file", `.\\tests\\${shardSuite}`,
    "--files", references,
    "--file", `./tests/${metadata}`, "--json",
  );
  deepEqual(JSON.parse(stdout), [shardSuite, references, metadata]);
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
