import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertBlacksmithWindowsReplayConfig, assertBlacksmithWindowsSeedGroups, assertShippedBlacksmithWindowsSeedGroups,
  blacksmithWindowsReplayCeilings, estimateShardFileDuration, hostedWindowsSixShardCeilings, partitionTestFiles,
} from "../scripts/test-shard.mjs";
import { estimateTestFileDuration, fixtureWorkerCount, prepareWindowsFixtureCache, printTimings } from "./test-shards.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { buildWindowsReviewFixture, prewarmWindowsReviewFixture, publishWindowsReviewFixture } from "./review-direct-fixture.mjs";
import packageManifest from "../package.json" with { type: "json" };
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };

const cli = fileURLToPath(new URL("../scripts/test-shard.mjs", import.meta.url));
const fixtureRunner = JSON.stringify(new URL("./test-shards.mjs", import.meta.url).href);
const allTestFiles = readdirSync(new URL(".", import.meta.url)).filter(name => name.endsWith(".test.mjs")).sort();

function runCli(args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

function runShardCli(args) {
  return runCli(["--shard", ...args]);
}

function assertSuccessfulOutput({ status, stderr, stdout }) {
  assert.equal(status, 0, stderr + stdout);
  return stdout;
}

function assertRejectedCli(args, error) {
  const { status, stderr, stdout } = runCli([...args, "--json"]);
  const input = JSON.stringify(args);
  assert.equal(status, 1, input);
  if (error) assert.match(stderr, error, input);
  assert.equal(stdout, "");
}

function partitionInventory(total, platform, options) {
  return partitionTestFiles(allTestFiles, total, platform, options);
}

function blacksmithWindowsLayout(weights) {
  return partitionInventory(6, "win32", { blacksmithWindowsWeights: weights });
}

function assertCompleteLayout(shards, total, platform) {
  assert.equal(shards.length, total);
  assert.equal(shards.flat().length, 75);
  assertInventory(shards, total, platform);
}

function assertInventory(shards, total, platform) {
  assert.deepEqual(shards, partitionTestFiles(allTestFiles.toReversed(), total, platform));
  assert.deepEqual(shards.flat().sort(), allTestFiles, platform);
}

function shardIndex(shards, file) {
  return shards.findIndex(files => files.includes(file));
}

function assertSeparated(shards, cohort) {
  const placements = cohort.map(file => shardIndex(shards, file));
  assert.ok(placements.every(index => index >= 0), `Missing hotspot: ${cohort.join(", ")}`);
  assert.equal(new Set(placements).size, cohort.length, `Co-located hotspots: ${cohort.join(", ")}`);
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function positiveDuration(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function runFixtureCode(code, env = { ...process.env }) {
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ["--input-type=module", "--eval", code], { encoding: "utf8", env });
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
  assert.equal(packageManifest.scripts["test:shard"], "node scripts/test-shard.mjs");
});

for (const total of [1, 2, 3, 4, 6, 8]) {
  test(`partitioning into ${total} shard(s) covers the complete inventory exactly once`, () => {
    const shards = partitionInventory(total);
    assert.equal(shards.length, total);
    assertInventory(shards, total);
    for (const platform of ["linux", "darwin", "win32"]) {
      const assigned = partitionInventory(total, platform);
      assertInventory(assigned, total, platform);
      assert.ok(assigned.every(files => files.length > 0), platform);
    }

    for (const [index, filenames] of shards.entries()) {
      assert.ok(filenames.length > 0);
      const args = [`${index + 1}/${total}`, "--list", "--json"];
      assert.deepEqual(JSON.parse(assertSuccessfulOutput(runShardCli(args))), filenames);
    }
  });

  test(`partitioning into ${total} shard(s) balances Windows and macOS duration estimates`, () => {
    for (const platform of ["win32", "darwin"]) {
      const weights = new Map(allTestFiles.map(name => [name, estimateShardFileDuration(name, platform, total)]));
      const average = sum([...weights.values()]) / total;
      const lowerBound = Math.max(average, ...weights.values());
      const loads = partitionInventory(total, platform)
        .map(files => sum(files.map(name => weights.get(name))));
      assert.ok(Math.max(...loads) <= 1.15 * lowerBound, `${platform} estimated loads: ${loads.join(", ")}`);
    }
  });
}

const lineageSuites = [
  "item55-pr-fix-lineage-goal-first.test.mjs",
  "item55-pr-fix-lineage-task-guided.test.mjs",
];
const directReviewSuites = ["review-direct-receipts.test.mjs", "review-direct-runtime.test.mjs"];
const briefsSuite = "delivery-operations-briefs.test.mjs";
const lowTouchSuite = "low-touch-delivery.test.mjs";
const readonlySuite = "run-readonly-review.test.mjs";
const protectedFinish = "protected-finish.test.mjs";
const supervisorSuite = "delivery-operations-supervisor.test.mjs";
const incrementalReview = "review-incremental.test.mjs";
const deliveryRuntime = "delivery-runtime.test.mjs";
const deliveryOperations = "delivery-operations.test.mjs";
const operatorWorkflow = "operator-workflow.test.mjs";
const openspecIntegration = "openspec-integration.test.mjs";
const gateCapture = "gate-capture.test.mjs";
const candidateReview = "review-candidate.test.mjs";
const recordContainment = "record-io-containment.test.mjs";
const localInstallation = "local-profile-installation.test.mjs";
const schedulingSuite = "test-shard.test.mjs";
const metadataSuite = "openspec-metadata.test.mjs";
const referencesSuite = "openspec-references.test.mjs";
const calibratedSuites = [deliveryOperations, protectedFinish];
const wave55Hotspots = [
  deliveryOperations, supervisorSuite,
  candidateReview, readonlySuite,
];
const wave48WindowsHotspots = [operatorWorkflow, incrementalReview, readonlySuite, lineageSuites[1]];
const hotspotPairs = {
  win32: [[briefsSuite, openspecIntegration]],
  darwin: [
    [directReviewSuites[1], deliveryRuntime],
    [lowTouchSuite, lineageSuites[1]],
  ],
};
const hotspotNeighbors = {
  win32: [
    [deliveryRuntime, [briefsSuite, protectedFinish, ...lineageSuites]],
    [incrementalReview, [openspecIntegration, directReviewSuites[0]]],
    [openspecIntegration, [directReviewSuites[0]]],
    [lowTouchSuite, [operatorWorkflow, lineageSuites[1], readonlySuite,
      protectedFinish, briefsSuite, lineageSuites[0], openspecIntegration]],
  ],
  darwin: [
    [briefsSuite, [supervisorSuite]],
    [directReviewSuites[1], lineageSuites],
    [deliveryRuntime, [incrementalReview, lineageSuites[1]]],
    [lowTouchSuite, [operatorWorkflow]],
    [protectedFinish, directReviewSuites],
    [candidateReview, [deliveryOperations, supervisorSuite, readonlySuite]],
    [readonlySuite, [incrementalReview, lowTouchSuite, directReviewSuites[0], lineageSuites[1]]],
  ],
};
const tailCohorts = {
  win32: [
    // Waves 22, 23 and 25.
    [briefsSuite, directReviewSuites[1]],
    [lowTouchSuite, supervisorSuite],
    [briefsSuite, directReviewSuites[0], deliveryOperations],
    [deliveryRuntime, supervisorSuite],
    [briefsSuite, lineageSuites[1]],
    [briefsSuite, gateCapture],
    // Wave 41, PR #428 jobs 8/8 and 6/8.
    [briefsSuite, incrementalReview, candidateReview, "documentation.test.mjs"],
    [readonlySuite, supervisorSuite, directReviewSuites[0]],
    // Wave 42.
    [protectedFinish, supervisorSuite, incrementalReview],
    [lowTouchSuite, deliveryRuntime],
    // Wave 43.
    [readonlySuite, lineageSuites[0]],
    [openspecIntegration, supervisorSuite, deliveryOperations],
    [deliveryRuntime, deliveryOperations],
    [lineageSuites[1], "documentation.test.mjs"],
  ],
  darwin: [
    // Waves 23 and 25.
    [directReviewSuites[1], lowTouchSuite],
    [incrementalReview, protectedFinish],
    [incrementalReview, lowTouchSuite],
    [incrementalReview, briefsSuite],
    // Wave 41, PR #428 job 1/4.
    [lowTouchSuite, directReviewSuites[0], lineageSuites[0]],
    // Wave 42.
    [operatorWorkflow, directReviewSuites[0]],
    // Wave 43.
    [protectedFinish, lowTouchSuite],
    [protectedFinish, lineageSuites[1]],
    [readonlySuite, operatorWorkflow],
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
  assert.ok(shards.every(files => files.length >= 5), `File counts: ${shards.map(files => files.length).join(", ")}`);
  const weight = name => estimateShardFileDuration(name, platform, shards.length);
  const loads = shards.map(files => sum(files.map(weight)));
  assert.ok(Math.max(...loads) <= maxLoadRatio * Math.min(...loads), `Estimated loads in ms: ${loads.join(", ")}`);
  const peak = Math.max(...shards.flatMap(files => estimateLanes(files, weight)));
  assert.ok(peak <= wallLimit * (1 - minHeadroom),
    `Estimated ${platform} peak of ${peak} ms leaves less than ${minHeadroom * 100}% headroom under ${wallLimit} ms`);
}

test("the two-shard Blacksmith macOS layout covers the full inventory and keeps hotspot pairs apart", () => {
  const shards = partitionInventory(2, "darwin");
  assertCompleteLayout(shards, 2, "darwin");
  for (const cohort of [
    lineageSuites,
    directReviewSuites,
    [protectedFinish, lowTouchSuite],
    [deliveryOperations, supervisorSuite],
  ]) {
    assertSeparated(shards, cohort);
  }
  assertShardBalance(shards, "darwin", 1.005, 125_000, 0);
});

test("six Blacksmith Windows shards cover the full inventory and keep hotspot cohorts apart", () => {
  const shards = blacksmithWindowsLayout();
  assertCompleteLayout(shards, 6, "win32");
  const wave69Hotspots = [protectedFinish, lowTouchSuite, readonlySuite];
  const wave71Hotspots = [lineageSuites[1], briefsSuite,
    "worktree-lifecycle.test.mjs", "review-git-safety.test.mjs"];
  for (const cohort of [wave69Hotspots, wave71Hotspots, wave55Hotspots, wave48WindowsHotspots,
    directReviewSuites, lineageSuites, [lowTouchSuite, candidateReview],
    [protectedFinish, deliveryRuntime],
    [protectedFinish, lineageSuites[1]],
    [protectedFinish, "implementer-runtime.test.mjs"],
    [protectedFinish, gateCapture],
    [lowTouchSuite, deliveryOperations],
    [lineageSuites[1], localInstallation],
    [supervisorSuite, "item55-finish-credits.test.mjs"],
    [supervisorSuite, "check-candidate.test.mjs"],
    [lineageSuites[0], gateCapture],
    [lowTouchSuite, "openspec-orchestration-core.test.mjs"]]) {
    assertSeparated(shards, cohort);
  }
  assertShardBalance(shards, "win32", 1.03, 90_000, 0);
  const summedWork = shards.map(files => sum(files.map(file => blacksmithWindows.weightsMs[file])));
  assert.ok(Math.max(...summedWork) <= 176_800, `Median-weight summed work in ms: ${summedWork.join(", ")}`);
});

test("Blacksmith Windows pins suite placements and caps load on shards 4 and 6", () => {
  const shards = blacksmithWindowsLayout();
  for (const [shard, file] of [
    [1, "evidence-retention.test.mjs"],
    [1, directReviewSuites[0]],
    [2, lineageSuites[1]],
    [2, "openspec-delivery.test.mjs"],
    [5, schedulingSuite],
  ]) {
    assert.ok(shards[shard - 1].includes(file), `${file} should run on shard ${shard}/6`);
  }
  const firstThreeShards = shards.slice(0, 3).flat();
  for (const file of ["check-candidate.test.mjs", gateCapture]) {
    assert.ok(firstThreeShards.includes(file), `${file} should run on shards 1–3`);
  }
  for (const file of ["item55-finish-credits.test.mjs", "implementer-claims.test.mjs", localInstallation]) {
    assert.ok(!shards[3].includes(file), `${file} should run outside shard 4/6`);
  }
  const loads = shardLoads(shards, file => estimateShardFileDuration(file, "win32", 6));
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
        assert.ok(values[index] <= cap, `Shard ${index + 1}/6 ${label}: ${values[index]} ms exceeds ${bound} (${cap} ms)`);
      }
    }
  }
  // Pin the Wave 82-A layout's static-weight sum and two-lane peak.
  // Live Blacksmith job wall times include runner overhead and contention.
  assert.ok(loads[5].sum <= 171_800, `Shard 6/6 median-weight sum: ${loads[5].sum} ms`);
  assert.ok(loads[5].peak <= 85_900, `Shard 6/6 median-weight two-lane peak: ${loads[5].peak} ms`);
});

test("the Blacksmith Windows scheduling suite stays on shard 5 as light weights change the layout", () => {
  const { weightsMs } = blacksmithWindows;
  const originalWeights = new Map(Object.entries(weightsMs));
  const baseline = blacksmithWindowsLayout();
  for (const [file, delta] of [
    [recordContainment, -250],
    ["bounded-worker.test.mjs", 250],
    [localInstallation, -1_000],
    ["evidence-retention.test.mjs", 1_000],
    ["agent-setup.test.mjs", -2_500],
    ["publishing.test.mjs", 2_500],
  ]) {
    const weights = new Map(originalWeights);
    weights.set(file, originalWeights.get(file) + delta);
    const shards = blacksmithWindowsLayout(weights);
    const context = `Changing ${file} by ${delta} ms`;
    assert.notDeepEqual(shards, baseline, `${context} should change the layout`);
    assert.deepEqual(shards.flat().sort(), allTestFiles, `${context} should preserve coverage`);
    assert.ok(shards[4].includes(schedulingSuite), `${context} moved the scheduling suite`);
  }
  assert.deepEqual(weightsMs, Object.fromEntries(originalWeights));
  assert.deepEqual(blacksmithWindowsLayout(), baseline);
});

// Fingerprints of the exact ordered assignments retained by the Wave 85 audit.
for (const [platform, total, expected] of [
  ["win32", 6, "f9a7d2630a9415949dd37de4422ce82cff73f7664dc74ddde89f5620c9f4d75e"],
  ["win32", 8, "d1b064a3dc0f191bf03759a2912550b305b21a6aa7e050c09ed489d46b5da443"],
  ["darwin", 2, "22ec52c097df536d9dd3363152b8883a5b2953cb19804a596edeca06ced6eb38"],
  ["darwin", 4, "b163ee82b4ea35a0d99acbfa0384cdb7a4feb85dae54e3a73eabdb9c1d04bc45"],
]) {
  test(`${platform}/${total} preserves its ordered shard assignments`, () => {
    const shards = partitionInventory(total, platform);
    assertInventory(shards, total, platform);
    assert.equal(createHash("sha256").update(JSON.stringify(shards)).digest("hex"), expected);
  });
}

for (const [platform, total, maxLoadRatio, wallLimit, minHeadroom] of [
  ["win32", 8, 1.002, 225_000, 0.20],
  ["darwin", 4, 1.001, 160_000, 0.08],
]) {
  const layout = platform === "darwin" ? "four-shard macOS replay" : "eight-shard Windows CI layout";
  test(`the ${layout} meets the estimated time and spread targets`, () => {
    assertShardBalance(partitionInventory(total, platform), platform, maxLoadRatio, wallLimit, minHeadroom);
  });

  test(`the ${layout} separates the hottest suites`, () => {
    const shards = partitionInventory(total, platform);
    const shardOf = name => shardIndex(shards, name);
    const anchors = platform === "win32"
      ? allTestFiles.toSorted((a, b) => estimateShardFileDuration(b, platform) - estimateShardFileDuration(a, platform))
        .slice(0, total)
      : [protectedFinish, lowTouchSuite, ...directReviewSuites];
    assertSeparated(shards, anchors);
    if (platform === "win32") {
      assertSeparated(shards, wave48WindowsHotspots);
    }
    if (platform === "darwin") {
      assert.equal(shardOf(protectedFinish), shardOf(lineageSuites[0]));
    }
    for (const [anchor, files] of hotspotNeighbors[platform]) {
      for (const file of files) {
        assertSeparated(shards, [anchor, file]);
      }
    }
    const windowsCohorts = platform === "win32"
      ? [wave55Hotspots, [protectedFinish, lowTouchSuite, directReviewSuites[0]]]
      : [];
    for (const cohort of [lineageSuites, directReviewSuites, ...hotspotPairs[platform],
      ...windowsCohorts, ...tailCohorts[platform]]) {
      assertSeparated(shards, cohort);
    }
  });
}

for (const [label, pair] of [
  ["Delivery Operations and Operator Workflow", [deliveryOperations, operatorWorkflow]],
  ["Protected Finish and Delivery Operations Briefs", [protectedFinish, briefsSuite]],
]) {
  test(`win32/8 keeps ${label} on different shards`, () => {
    assertSeparated(partitionInventory(8, "win32"), pair);
  });
}

for (const [anchor, ceilingSeconds] of [[deliveryOperations, 140], [protectedFinish, 145]]) {
  test(`the Windows ${anchor} companion lane stays at or below ${ceilingSeconds} seconds`, () => {
    const files = partitionInventory(8, "win32").find(shard => shard.includes(anchor));
    const weightOf = file => estimateShardFileDuration(file, "win32");
    assert.ok(files.every(file => weightOf(file) <= weightOf(anchor)), `${anchor} must fit on the first lane`);
    const [, companion] = estimateLanes(files, weightOf);
    assert.ok(companion <= ceilingSeconds * 1_000, `${anchor} companion lane: ${companion} ms`);
  });
}

test("fixture split estimates and platform job weights have separate inventories", () => {
  assert.ok(Object.keys(fixtureShards).length > 0);
  for (const [file, estimates] of Object.entries(fixtureShards)) {
    assert.ok(allTestFiles.includes(file), file);
    assert.ok(Array.isArray(estimates) && estimates.length > 1, file);
    assert.ok(estimates.every(positiveDuration), file);
  }
  assert.deepEqual(Object.keys(shardWeights).sort(), ["calibration", "darwin", "win32"]);
  for (const platform of ["darwin", "win32"]) {
    const weights = shardWeights[platform];
    assert.deepEqual(Object.keys(weights).sort(), allTestFiles, `${platform} calibration inventory`);
    for (const [file, weight] of Object.entries(weights)) {
      assert.ok(allTestFiles.includes(file), file);
      assert.ok(Number.isSafeInteger(weight) && weight >= 100 && weight % 100 === 0,
        `${platform} has invalid calibration weight ${weight} for ${file}`);
      assert.equal(estimateShardFileDuration(file, platform), weight);
    }
    const unmeasured = "test-shards.mjs";
    assert.ok(!Object.hasOwn(weights, unmeasured), platform);
    assert.equal(estimateShardFileDuration(unmeasured, platform), estimateTestFileDuration(unmeasured, platform));
  }
});

const { windowsSpansMs, macosSpansMs, blacksmithMacos, blacksmithWindows } = shardWeights.calibration;
const hostedRuns = ["48479797995", "48490642657", "48494840076"];
const blacksmithWindowsRuns = ["48717129518", "48716512369", "48717735568"];
const blacksmithMacosRuns = [...blacksmithWindowsRuns, "48720658192", "48723594760"];

function assertSpans(spans, count, file) {
  assert.equal(spans.length, count, file);
  assert.ok(spans.every(positiveDuration), file);
}

test("both native job weight tables smooth the hosted spans for every file", () => {
  assert.deepEqual(shardWeights.calibration.runs, hostedRuns);
  assert.equal(shardWeights.calibration.formula, "Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100");
  assert.ok(!Object.hasOwn(shardWeights.calibration, "exception"));
  for (const [platform, fileSpans] of [["win32", windowsSpansMs], ["darwin", macosSpansMs]]) {
    assert.deepEqual(Object.keys(fileSpans).sort(), allTestFiles);
    for (const [file, spans] of Object.entries(fileSpans)) {
      assertSpans(spans, 3, file);
      const [w57, w58, w59] = spans;
      const weight = Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100;
      assert.equal(shardWeights[platform][file], weight, `${platform}/${file}`);
    }
  }
});

for (const [platform, liveTotal, hostedTotal, runner, calibration, expectedRuns] of [
  ["win32", 6, 8, "blacksmith-4vcpu-windows-2025", blacksmithWindows, blacksmithWindowsRuns],
  ["darwin", 2, 4, "blacksmith-6vcpu-macos-latest", blacksmithMacos, blacksmithMacosRuns],
]) {
  test(`${platform}/${liveTotal} uses runner-specific median weights and ${platform}/${hostedTotal} keeps hosted weights`, () => {
    const { runs, formula, spansMs, weightsMs } = calibration;
    assert.equal(calibration.runner, runner);
    assert.deepEqual(runs, expectedRuns);
    assert.equal(formula, "Math.ceil(median(spansMs) / 100) * 100");
    assert.deepEqual(Object.keys(spansMs).sort(), allTestFiles);
    assert.deepEqual(Object.keys(weightsMs).sort(), allTestFiles);
    for (const [file, spans] of Object.entries(spansMs)) {
      assertSpans(spans, expectedRuns.length, file);
      const median = spans.toSorted((a, b) => a - b)[Math.floor(spans.length / 2)];
      const weight = Math.ceil(median / 100) * 100;
      assert.equal(weightsMs[file], weight, file);
      assert.equal(estimateShardFileDuration(file, platform, liveTotal), weight, file);
      assert.equal(estimateShardFileDuration(file, platform, hostedTotal), shardWeights[platform][file], file);
    }
    const unmeasured = "test-shards.mjs";
    assert.equal(estimateShardFileDuration(unmeasured, platform, liveTotal), estimateTestFileDuration(unmeasured, platform));
  });
}

test("the six-shard Windows replay ceilings stay pinned to their baselines", () => {
  assert.deepEqual(hostedWindowsSixShardCeilings, [[197_234, 394_402], [197_604, 394_843], [186_163, 371_190]]);
  assert.deepEqual(blacksmithWindowsReplayCeilings, [[92_000, 182_000], [90_000, 178_000], [102_000, 195_000]]);
  for (const ceilings of [hostedWindowsSixShardCeilings, blacksmithWindowsReplayCeilings]) {
    assert.ok(Object.isFrozen(ceilings));
    assert.ok(ceilings.every(Object.isFrozen));
  }
});

test("Blacksmith Windows rejects a replay run count without matching ceilings", () => {
  const runs = ["run-1", "run-2"];
  const ceilings = [[92_000, 182_000], [90_000, 178_000]];
  assert.doesNotThrow(() => assertBlacksmithWindowsReplayConfig(runs, ceilings));
  assert.throws(() => assertBlacksmithWindowsReplayConfig(runs.slice(0, 1), ceilings), {
    name: "Error",
    message: "Blacksmith Windows replay runs and ceilings must have the same count",
  });
});

test("Blacksmith Windows rejects conflicting pairs within any replay seed group", () => {
  const seeds = [["a.test.mjs"], ["b.test.mjs", "c.test.mjs", "d.test.mjs"]];
  assert.doesNotThrow(() => assertBlacksmithWindowsSeedGroups(seeds, [["a.test.mjs", "d.test.mjs"]]));
  assert.throws(() => assertBlacksmithWindowsSeedGroups(seeds, [["c.test.mjs", "d.test.mjs", "e.test.mjs"]]), {
    name: "Error",
    message: "Blacksmith Windows win32/6 seed group conflicts with hotspot separation: b.test.mjs, c.test.mjs, d.test.mjs",
  });
});

test("the shipped Blacksmith Windows seed groups satisfy the six-shard hotspot rules", () => {
  assert.doesNotThrow(assertShippedBlacksmithWindowsSeedGroups);
});

test("the Windows partitioner rejects a shipped seed that conflicts with caller hotspot rules", () => {
  const blacksmithWindowsHotspots = [["check-candidate.test.mjs", "openspec-delivery.test.mjs"]];
  assert.throws(() => partitionInventory(6, "win32", { blacksmithWindowsHotspots }),
    /win32\/6 seed group conflicts with hotspot separation: .*check-candidate\.test\.mjs.*openspec-delivery\.test\.mjs/);
});

test("the partitioner rejects malformed Blacksmith Windows hotspot groups", () => {
  for (const [platform, total] of [["win32", 6], ["darwin", 2]]) {
    for (const blacksmithWindowsHotspots of [null, ["a.test.mjs"], [[42]], Array(1), [Array(1)]]) {
      assert.throws(() => partitionInventory(total, platform, { blacksmithWindowsHotspots }), {
        name: "TypeError",
        message: "blacksmithWindowsHotspots must be an array of arrays of strings",
      });
    }
  }
});

test("the partitioner rejects malformed Blacksmith Windows weight entries", () => {
  const file = recordContainment;
  const badShape = [
    { [file]: 100 }, null, false, "", [file], [[file]], [[file, 100, 200]], Array(1),
    new Map([[42, 100]]), [["", 100]], [[file, "100"]],
  ];
  for (const [platform, total] of [["win32", 6], ["darwin", 2]]) {
    for (const blacksmithWindowsWeights of badShape) {
      assert.throws(() => partitionInventory(total, platform, { blacksmithWindowsWeights }), {
        name: "TypeError",
        message: "blacksmithWindowsWeights must be a Map or iterable of [non-empty string, number] entries",
      });
    }
    for (const weight of [-1, NaN, Infinity, -Infinity]) {
      const blacksmithWindowsWeights = [[file, weight]];
      assert.throws(() => partitionInventory(total, platform, { blacksmithWindowsWeights }), {
        name: "RangeError",
        message: "blacksmithWindowsWeights weights must be finite and non-negative",
      });
    }
  }
});

test("the partitioner accepts Blacksmith Windows weight maps and entry iterables", () => {
  const file = recordContainment;
  const entries = [[file, blacksmithWindows.weightsMs[file] - 250], ["unselected.test.mjs", 0]];
  const baseline = blacksmithWindowsLayout();
  const fromMap = blacksmithWindowsLayout(new Map(entries));
  assert.notDeepEqual(fromMap, baseline);
  assert.deepEqual(fromMap.flat().sort(), allTestFiles);
  for (const weights of [entries, entries.values()]) {
    assert.deepEqual(blacksmithWindowsLayout(weights), fromMap);
  }
  assert.deepEqual(
    partitionInventory(2, "darwin", { blacksmithWindowsWeights: entries }),
    partitionInventory(2, "darwin"),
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

  const expected = blacksmithWindowsLayout([[file, weight]]);
  assert.notDeepEqual(expected, blacksmithWindowsLayout());
  const actual = blacksmithWindowsLayout([entry]);
  assert.deepEqual(reads, [1, 1]);
  assert.deepEqual(actual, expected);
});

test("both Blacksmith macOS shards stay within the median and five historical replay ceilings", () => {
  const shards = partitionInventory(2, "darwin");
  // Each pair records summed work and two-lane peak in milliseconds.
  const expected = [
    [[246_400, 123_200], [246_300, 123_200]],
    [[262_521, 131_262], [259_891, 129_948]],
    [[227_866, 113_934], [224_007, 112_015]],
    [[239_585, 119_794], [235_036, 117_527]],
    [[234_324, 117_167], [236_413, 118_208]],
    [[277_254, 138_631], [277_221, 138_625]],
  ];
  // Run 48723594760 has 554,475 ms of total spans, requiring at least 277,238 ms on one shard.
  const ceilings = [[255_000, 125_000], ...Array(4).fill([270_000, 135_000]), [277_300, 139_000]];
  for (const [index, run] of ["Medians", ...blacksmithMacosRuns].entries()) {
    const weight = index === 0
      ? file => estimateShardFileDuration(file, "darwin", 2)
      : file => blacksmithMacos.spansMs[file][index - 1];
    const results = shardLoads(shards, weight).map(({ sum, peak }) => [sum, peak]);
    const [sumCeiling, peakCeiling] = ceilings[index];
    for (const [shard, [sum, peak]] of results.entries()) {
      assert.ok(sum <= sumCeiling && peak <= peakCeiling, `${run} shard ${shard + 1}: ${sum} ms sum, ${peak} ms peak`);
    }
    assert.deepEqual(results, expected[index], run);
  }
});

for (const [platform, total, fileSpans, runs, wave, ceilings] of [
  ["win32", 6, windowsSpansMs, hostedRuns, "57–59", hostedWindowsSixShardCeilings],
  ["win32", 8, windowsSpansMs, hostedRuns, "57–59", [[195_000, 350_000], [200_000, 330_000], [180_000, 330_000]]],
  ["darwin", 4, macosSpansMs, hostedRuns, "57–59", [[145_000, 280_000], [160_000, 315_000], [150_000, 290_000]]],
  ["win32", 6, blacksmithWindows.spansMs, blacksmithWindowsRuns, "71", blacksmithWindowsReplayCeilings],
]) {
  test(`${platform}/${total} stays within the Wave ${wave} replay ceilings`, () => {
    const shards = partitionInventory(total, platform);
    for (const [index, run] of runs.entries()) {
      const [laneCeiling, summedCeiling] = ceilings[index];
      const loads = shardLoads(shards, file => fileSpans[file][index]);
      const peak = Math.max(...loads.map(load => load.peak));
      assert.ok(peak <= laneCeiling, `Run ${run} replay peak: ${peak} ms`);
      const summedPeak = Math.max(...loads.map(load => load.sum));
      assert.ok(summedPeak <= summedCeiling, `Run ${run} replay summed peak: ${summedPeak} ms`);
    }
  });
}

test("read-only review fixtures preserve the Wave 44 worker peak reduction", () => {
  const currentMax = Math.max(...fixtureShards[readonlySuite]);
  // Wave 44 split the retired 'candidate report distinguishes empty, non-object, and invalid JSON' fixture.
  const previousMax = 71_788;
  assert.ok(currentMax <= 50_000, `Estimated peak in ms: ${currentMax}`);
  assert.ok(currentMax <= 0.70 * previousMax);
});

test("low-touch fixture workers preserve the Wave 47 peak and spread targets", () => {
  const loads = fixtureShards[lowTouchSuite];
  const peak = Math.max(...loads);
  assert.ok(peak <= 5_000, `Estimated peak in ms: ${peak}`);
  assert.ok(peak <= 1.05 * Math.min(...loads), `Estimated worker loads in ms: ${loads.join(", ")}`);
});

test("lineage fixtures preserve the Wave 46 worker peak reductions", () => {
  for (const file of lineageSuites) {
    assert.ok(Math.max(...fixtureShards[file]) < 135_000, file);
  }
});

for (const file of [briefsSuite, supervisorSuite, ...calibratedSuites,
  ...lineageSuites, readonlySuite]) {
  test(`${file} uses two workers on low-CPU Linux and four at native capacity`, () => {
    const linux = [[1, 1], [2, 2], [3, 2], [4, 2], [5, 4]];
    const native = [[8, 4], [4, 4], [3, 3]];
    for (const [platform, cases] of [["linux", linux], ["darwin", native], ["win32", native]]) {
      for (const [capacity, workers] of cases) {
        assert.equal(fixtureWorkerCount(file, platform, capacity), workers, `${platform} at capacity ${capacity}`);
      }
    }
  });
}

for (const [file, count] of [[operatorWorkflow, 4], [incrementalReview, 3],
  [briefsSuite, 4], ...calibratedSuites.map(file => [file, 4]), ...lineageSuites.map(file => [file, 4]),
  [readonlySuite, 4], [lowTouchSuite, 4]]) {
  test(`${file} worker estimates sum to its recorded per-test durations`, () => {
    const suite = new URL(file, import.meta.url).href;
    const marker = "FIXTURE_NAMES_JSON ";
    const code = `const { fixtureNames } = await import(${fixtureRunner});
      globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: ${count} };
      await import(${JSON.stringify(suite)});
      console.log(${JSON.stringify(marker)} + JSON.stringify(fixtureNames()));`;
    const stdout = assertSuccessfulOutput(runFixtureCode(code));
    const frames = stdout.split(/\r?\n/).filter(line => line.startsWith(marker));
    assert.equal(frames.length, 1, stdout);
    const names = JSON.parse(frames[0].slice(marker.length));
    assert.equal(new Set(names).size, names.length, `${file} has duplicate fixture registrations`);
    if (lineageSuites.includes(file)) assert.equal(names.length, 7);
    if (file === readonlySuite) assert.equal(names.length, 23);
    if (file === lowTouchSuite) {
      assert.ok(names.includes("candidate export includes custom artifacts and omits reserved vault preimages and postimages"));
      assert.ok(names.includes("configured reviewer requires an independent seal before offline or live admission"));
    }
    const durations = names.map(name => {
      assert.ok(Object.hasOwn(fixtureDurations, name), `${file} has no recorded duration for "${name}"`);
      const duration = fixtureDurations[name];
      assert.ok(positiveDuration(duration), `Invalid duration for "${name}"`);
      return duration;
    });
    assert.ok(durations.length > count);
    const workers = fixtureShards[file];
    assert.equal(workers.length, count);
    if (file === protectedFinish) {
      assert.ok(names.length >= 25, `Discovered ${names.length} Protected Finish fixtures`);
      const peakFixture = Math.max(...durations);
      assert.ok(peakFixture <= 65_000, `Largest Protected Finish fixture: ${peakFixture} ms`);
      const peak = Math.max(...workers);
      assert.ok(peak <= 130_000, `Estimated Protected Finish peak: ${peak} ms`);
      assert.ok(peak <= 1.05 * Math.min(...workers), `Protected Finish worker loads: ${workers.join(", ")}`);
    }
    assert.equal(sum(workers), sum(durations));
    if (file === briefsSuite || calibratedSuites.includes(file) || lineageSuites.includes(file) ||
        file === readonlySuite || file === lowTouchSuite) {
      const expectedLoads = Array(count).fill(0);
      for (const duration of durations.toSorted((a, b) => b - a)) {
        const lightest = expectedLoads.indexOf(Math.min(...expectedLoads));
        expectedLoads[lightest] += duration;
      }
      assert.deepEqual(workers, expectedLoads);
    }
    if (file === incrementalReview) {
      assert.ok(Math.max(...durations) <= Math.min(...workers), workers.join(", "));
      assert.ok(Math.max(...workers) <= 1.05 * Math.min(...workers), workers.join(", "));
    }
  });
}

test("the lightest rounded weights can still occupy their own CI shards", () => {
  const files = Object.entries(shardWeights.darwin)
    .sort(([, left], [, right]) => left - right)
    .slice(0, 2).map(([file]) => file);
  assert.deepEqual(partitionTestFiles(files, files.length, "darwin").flat().sort(), files.sort());
});

test("Windows fixture publication accepts EBUSY only when a completed cache file exists", async (t) => {
  const root = makePrivateTempDir("shard-rename-", t);
  const cached = path.join(root, "cached.exe");
  const staging = path.join(root, "staging.exe");
  const busy = Object.assign(new Error("sharing violation"), { code: "EBUSY" });
  const renameFixture = t.mock.fn(async () => { throw busy; });

  await assert.rejects(publishWindowsReviewFixture(staging, cached, renameFixture), busy);
  mkdirSync(cached);
  await assert.rejects(publishWindowsReviewFixture(staging, cached, renameFixture), busy);
  const completed = path.join(cached, "completed.exe");
  writeFileSync(completed, "completed fixture");
  await publishWindowsReviewFixture(staging, completed, renameFixture);
  assert.deepEqual(renameFixture.mock.calls.at(-1).arguments, [staging, completed]);
  assert.equal(readFileSync(completed, "utf8"), "completed fixture");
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
    assert.ok(backoffFinished, "retry waits for the backoff");
  });
  const fail = async () => { throw failure; };
  transient.mock.mockImplementationOnce(fail);
  for (const [compile, retryDelayMs, success, attempts, delays, warnings] of [
    [t.mock.fn(async () => {}), undefined, true, 1, [], 0],
    [transient, undefined, true, 2, [[250]], 0],
    [t.mock.fn(fail), 0, false, 2, [[250], [0]], 1],
  ]) {
    assert.equal(await prepareWindowsFixtureCache(compile, warn, { wait, retryDelayMs }), success);
    assert.equal(compile.mock.callCount(), attempts);
    assert.deepEqual(wait.mock.calls.map(call => call.arguments), delays);
    assert.equal(warn.mock.callCount(), warnings);
    if (warnings) assert.match(warn.mock.calls[0].arguments[0], /compile locally: compiler unavailable/);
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
    await assert.rejects(prewarmWindowsReviewFixture(templates, missingCompiler), { code: "ENOENT" });
    assert.deepEqual(readdirSync(templates), []);

    const cached = await prewarmWindowsReviewFixture(templates);
    assert.deepEqual(readdirSync(templates), [path.basename(cached)]);
    const contents = readFileSync(cached);
    assert.equal(contents.subarray(0, 2).toString("ascii"), "MZ");

    setFixtureEnv(t, "AI_SKILLS_GIT_TEMPLATES", templates);
    const executable = await buildWindowsReviewFixture(bin, "claude", missingCompiler);
    assert.deepEqual(readFileSync(executable), contents);
    assert.equal(readFileSync(path.join(bin, "node-path.txt"), "utf8"), process.execPath);

    setFixtureEnv(t, "AI_SKILLS_WINDOWS_FIXTURE_LOCAL", "1");
    await assert.rejects(buildWindowsReviewFixture(bin, "local", missingCompiler), { code: "ENOENT" });
    const local = await buildWindowsReviewFixture(bin, "local");
    assert.equal(readFileSync(local).subarray(0, 2).toString("ascii"), "MZ");
  });

test("a timed fixture run ends with one deterministic per-file wall-time summary", () => {
  const filenames = ["openspec-naming.test.mjs", "native-test-scheduling.test.mjs"];
  const code = `const { runTestFiles } = await import(${fixtureRunner});
    process.exitCode = await runTestFiles(${JSON.stringify(filenames)});`;
  const stdout = assertSuccessfulOutput(runFixtureCode(code, { ...process.env, TEST_SHARD_TIMINGS: "1" }));
  const lines = stdout.trimEnd().split(/\r?\n/);
  const prefix = "TEST_SHARD_TIMINGS_MS ";
  const summaries = lines.filter(line => line.startsWith(prefix));
  assert.deepEqual(summaries, lines.slice(-1));
  const timings = JSON.parse(summaries[0].slice(prefix.length));
  assert.deepEqual(Object.keys(timings), filenames.sort());
  for (const duration of Object.values(timings)) {
    assert.ok(positiveDuration(duration), duration);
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
  const unreadable = path.join(root, "directory.json");
  mkdirSync(unreadable);
  const log = t.mock.method(console, "log", () => {});

  printTimings(new Map([
    ["complete.test.mjs", [first, last]],
    ["escaped.test.mjs", [[root, "..", "outside", "outside.timing.json"].join(path.sep)]],
    ["linked.test.mjs", [path.join(root, "linked", "outside.timing.json")]],
    ["missing.test.mjs", [path.join(root, "missing.json")]],
    ["nested.test.mjs", [timing(path.join("00001", "nested.timing.json"), "[110,245]")]],
    ["not-a-file.test.mjs", [unreadable]],
    ["reversed.test.mjs", [timing("reversed.json", "[200,100]")]],
    ["truncated.test.mjs", [first, timing("truncated.json", "[150,")]],
    ["wrong-shape.test.mjs", [timing("wrong-shape.json", '["100",200]')]],
  ]), root);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [[
    'TEST_SHARD_TIMINGS_MS {"complete.test.mjs":225,"escaped.test.mjs":null,"linked.test.mjs":null,"missing.test.mjs":null,' +
    '"nested.test.mjs":135,"not-a-file.test.mjs":null,"reversed.test.mjs":null,"truncated.test.mjs":null,"wrong-shape.test.mjs":null}',
  ]]);
});

test("the Ubuntu CI job retains the full inventory", () => {
  assert.deepEqual(partitionInventory(1, "linux"), [allTestFiles]);
  assert.deepEqual(partitionTestFiles([...allTestFiles].reverse(), 1, "linux"), [allTestFiles]);
});

test("the shard CLI lists filenames without running tests", () => {
  const stdout = assertSuccessfulOutput(runShardCli(["1/1", "--list"]));
  assert.deepEqual(stdout.trimEnd().split(/\r?\n/), allTestFiles);
});

test("the shard CLI rejects invalid input before running tests", () => {
  for (const [shard, error = /^Expected --shard/] of [
    ["0/3"], ["abc"], ["1/0"], ["1/3\n"],
    ["4/3", /^Shard index must be/],
    [`1/${allTestFiles.length + 1}`, /^Shard count must be/],
  ]) {
    assertRejectedCli(["--shard", shard, "--list"], error);
  }
  assert.equal(runShardCli(["1/3", "--unknown"]).status, 1);
});

test("the shard CLI lists comma-separated targeted files in caller order", () => {
  const stdout = assertSuccessfulOutput(runCli([
    "--files", `${schedulingSuite}, ./tests/${referencesSuite},.\\tests\\${metadataSuite}`, "--list",
  ]));
  assert.deepEqual(stdout.trimEnd().split(/\r?\n/), [schedulingSuite, referencesSuite, metadataSuite]);
});

test("the shard CLI combines repeated --file and --files options and emits JSON without execution", () => {
  const stdout = assertSuccessfulOutput(runCli([
    "--file", `.\\tests\\${schedulingSuite}`,
    "--files", referencesSuite,
    "--file", `./tests/${metadataSuite}`, "--json",
  ]));
  assert.deepEqual(JSON.parse(stdout), [schedulingSuite, referencesSuite, metadataSuite]);
});

test("the shard CLI rejects invalid targeted selections before execution", () => {
  for (const file of ["missing.test.mjs", `../tests/${schedulingSuite}`,
    `./tests/../${schedulingSuite}`, ".\\tests\\missing.test.mjs", `./${schedulingSuite}`]) {
    assertRejectedCli(["--file", file], /Unknown test filename/);
  }
  for (const file of ["tests/", "./tests/", " "]) {
    assertRejectedCli(["--file", file], /Empty test filename/);
  }
  assertRejectedCli(["--files", `${schedulingSuite},,${metadataSuite}`], /Empty test filename/);
  for (const flag of ["--file", "--files"]) {
    assertRejectedCli([flag], new RegExp(`^Missing value for ${flag}\\s*$`));
  }
  const slashPath = `tests/${schedulingSuite}`;
  const backslashPath = `tests\\${schedulingSuite}`;
  for (const [args, error] of [
    [["--file", schedulingSuite, "--file", slashPath], /Duplicate test filename/],
    [["--files", `${schedulingSuite},${backslashPath}`], /Duplicate test filename/],
    [["--files", `./${slashPath},.\\${backslashPath}`], /Duplicate test filename/],
    [["--shard", "1/3", "--files", schedulingSuite], /Cannot mix --shard/],
    [["--file", schedulingSuite, "--shard", "1/3"], /Cannot mix --shard/],
  ]) {
    assertRejectedCli(args, error);
  }
});

test("the shard CLI help documents both modes and inspection options", () => {
  const stdout = assertSuccessfulOutput(runCli(["--help"]));
  for (const option of ["--shard", "--files", "--file", "--list", "--json"]) {
    assert.ok(stdout.includes(option), option);
  }
});
