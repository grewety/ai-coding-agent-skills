import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { estimateShardFileDuration, partitionTestFiles } from "../scripts/test-shard.mjs";
import { estimateTestFileDuration, fixtureWorkerCount, prepareWindowsFixtureCache, printTimings } from "./test-shards.mjs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { buildWindowsReviewFixture, prewarmWindowsReviewFixture, publishWindowsReviewFixture } from "./review-direct-fixture.mjs";
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import fixtureDurations from "./fixture-durations.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };

const cli = fileURLToPath(new URL("../scripts/test-shard.mjs", import.meta.url));
const allTestFiles = readdirSync(new URL(".", import.meta.url)).filter(name => name.endsWith(".test.mjs")).sort();

function runCli(args) {
  const result = spawnSync(process.execPath, [cli, "--shard", ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

for (const total of [1, 2, 3, 4, 8]) {
  test(`${total} CI shard(s) cover the complete inventory exactly once`, () => {
    const shards = partitionTestFiles(allTestFiles, total);
    assert.equal(shards.length, total);
    assert.deepEqual(shards, partitionTestFiles([...allTestFiles].reverse(), total));
    assert.deepEqual(shards.flat().sort(), allTestFiles);
    for (const platform of ["linux", "darwin", "win32"]) {
      const assigned = partitionTestFiles(allTestFiles, total, platform);
      assert.deepEqual(assigned, partitionTestFiles([...allTestFiles].reverse(), total, platform));
      assert.deepEqual(assigned.flat().sort(), allTestFiles, platform);
      assert.ok(assigned.every(files => files.length > 0), platform);
    }

    for (const [index, filenames] of shards.entries()) {
      assert.ok(filenames.length > 0);
      const { status, stderr, stdout } = runCli([`${index + 1}/${total}`, "--list", "--json"]);
      assert.equal(status, 0, stderr);
      assert.deepEqual(JSON.parse(stdout), filenames);
    }
  });

  test(`${total} CI shard(s) balance Windows and macOS duration estimates`, () => {
    for (const platform of ["win32", "darwin"]) {
      const weights = new Map(allTestFiles.map(name => [name, estimateShardFileDuration(name, platform)]));
      const average = [...weights.values()].reduce((sum, duration) => sum + duration, 0) / total;
      const lowerBound = Math.max(average, ...weights.values());
      const loads = partitionTestFiles(allTestFiles, total, platform)
        .map(files => files.reduce((sum, name) => sum + weights.get(name), 0));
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
const wave41TailCohorts = {
  win32: [
    // PR #428, Windows jobs 8/8 and 6/8.
    [briefsSuite, "review-incremental.test.mjs", "review-candidate.test.mjs", "documentation.test.mjs"],
    [readonlySuite, "delivery-operations-supervisor.test.mjs", directReviewSuites[0]],
  ],
  // PR #428, macOS job 1/4.
  darwin: [[lowTouchSuite, directReviewSuites[0], lineageSuites[0]]],
};
const wave42TailCohorts = {
  win32: [
    ["protected-finish.test.mjs", "delivery-operations-supervisor.test.mjs", "review-incremental.test.mjs"],
    [lowTouchSuite, "delivery-runtime.test.mjs"],
  ],
  darwin: [["operator-workflow.test.mjs", directReviewSuites[0]]],
};
const wave43TailCohorts = {
  win32: [
    [readonlySuite, lineageSuites[0]],
    ["openspec-integration.test.mjs", "delivery-operations-supervisor.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations.test.mjs"],
    [lineageSuites[1], "documentation.test.mjs"],
  ],
  darwin: [
    ["protected-finish.test.mjs", lowTouchSuite],
    ["protected-finish.test.mjs", lineageSuites[1]],
    [readonlySuite, "operator-workflow.test.mjs"],
  ],
};
const wave48WindowsHotspots = [
  "operator-workflow.test.mjs",
  "review-incremental.test.mjs",
  readonlySuite,
  lineageSuites[1],
];
const hotspotPairs = {
  win32: [["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"]],
  darwin: [
    ["review-direct-runtime.test.mjs", "delivery-runtime.test.mjs"],
    ["low-touch-delivery.test.mjs", lineageSuites[1]],
  ],
};
// Retained separations from the Wave 22 native tails.
const formerTailCohorts = {
  win32: [
    ["delivery-operations-briefs.test.mjs", "review-direct-runtime.test.mjs"],
    ["low-touch-delivery.test.mjs", "delivery-operations-supervisor.test.mjs"],
  ],
  darwin: [],
};
const wave23TailCohorts = {
  win32: [
    ["delivery-operations-briefs.test.mjs", "review-direct-receipts.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations-supervisor.test.mjs"],
  ],
  darwin: [
    ["review-direct-runtime.test.mjs", "low-touch-delivery.test.mjs"],
    ["review-incremental.test.mjs", "protected-finish.test.mjs"],
  ],
};
const wave25TailCohorts = {
  win32: [
    ["delivery-operations-briefs.test.mjs", "item55-pr-fix-lineage-task-guided.test.mjs"],
    ["delivery-operations-briefs.test.mjs", "gate-capture.test.mjs"],
  ],
  darwin: [
    ["review-incremental.test.mjs", "low-touch-delivery.test.mjs"],
    ["review-incremental.test.mjs", "delivery-operations-briefs.test.mjs"],
  ],
};

// Model two lanes of whole files. Hosted wall time is measured separately.
function estimateLanes(files, weightOf) {
  const weights = files.map(weightOf).sort((a, b) => b - a);
  const lanes = [0, 0];
  for (const weight of weights) lanes[lanes[0] <= lanes[1] ? 0 : 1] += weight;
  return lanes;
}

function assertShardBalance(shards, platform, maxLoadRatio, wallLimit, minHeadroom) {
  assert.ok(shards.every(files => files.length >= 5), `File counts: ${shards.map(files => files.length).join(", ")}`);
  const loads = shards.map(files => files.reduce((sum, name) => sum + estimateShardFileDuration(name, platform), 0));
  assert.ok(Math.max(...loads) <= maxLoadRatio * Math.min(...loads), `Estimated loads in ms: ${loads.join(", ")}`);
  const peak = Math.max(...shards.flatMap(files => estimateLanes(files, name => estimateShardFileDuration(name, platform))));
  assert.ok(peak <= wallLimit * (1 - minHeadroom),
    `Estimated ${platform} peak of ${peak} ms leaves less than ${minHeadroom * 100}% headroom under ${wallLimit} ms`);
}

test("darwin/2 historical replay keeps the two original hotspot cohorts on opposite shards", () => {
  const shards = partitionTestFiles(allTestFiles, 2, "darwin");
  const incrementalCohort = shards.find(files => files.includes("review-incremental.test.mjs"));
  const lineageCohort = shards.find(files => files.includes(lineageSuites[0]));
  assert.notEqual(incrementalCohort, lineageCohort);
  for (const name of [lineageSuites[1], directReviewSuites[1]]) {
    assert.ok(incrementalCohort.includes(name), name);
  }
  for (const name of [directReviewSuites[0], "protected-finish.test.mjs", "low-touch-delivery.test.mjs",
    "delivery-operations-briefs.test.mjs", "delivery-runtime.test.mjs"]) {
    assert.ok(lineageCohort.includes(name), name);
  }
  assertShardBalance(shards, "darwin", 1.005, 315_000, 0.08);
});

for (const [platform, total, maxLoadRatio, wallLimit, minHeadroom] of [
  ["win32", 8, 1.002, 225_000, 0.20],
  ["darwin", 4, 1.001, 160_000, 0.08],
]) {
  test(`${platform}/${total} native shards meet the estimated time and spread targets`, () => {
    assertShardBalance(partitionTestFiles(allTestFiles, total, platform), platform, maxLoadRatio, wallLimit, minHeadroom);
  });

  test(`${platform}/${total} shards separate the hottest suites`, () => {
    const shards = partitionTestFiles(allTestFiles, total, platform);
    const shardOf = name => shards.findIndex(files => files.includes(name));
    const anchors = platform === "win32" ? wave48WindowsHotspots
      : ["protected-finish.test.mjs", lowTouchSuite, ...directReviewSuites];
    const anchorPlacements = anchors.map(shardOf);
    assert.ok(anchorPlacements.every(index => index >= 0), `Missing anchor suite: ${anchors.join(", ")}`);
    assert.equal(new Set(anchorPlacements).size, anchors.length, `Co-located suites: ${anchors.join(", ")}`);
    if (platform === "win32") {
      assert.notEqual(shardOf("delivery-runtime.test.mjs"), shardOf(lineageSuites[0]));
      assert.notEqual(shardOf("delivery-runtime.test.mjs"), shardOf(lineageSuites[1]));
      assert.notEqual(shardOf("review-incremental.test.mjs"), shardOf("openspec-integration.test.mjs"));
      assert.notEqual(shardOf("review-incremental.test.mjs"), shardOf(directReviewSuites[0]));
      assert.notEqual(shardOf("openspec-integration.test.mjs"), shardOf(directReviewSuites[0]));
      for (const name of ["operator-workflow.test.mjs", lineageSuites[1], readonlySuite,
        "protected-finish.test.mjs", briefsSuite, lineageSuites[0], "openspec-integration.test.mjs"]) {
        assert.notEqual(shardOf(lowTouchSuite), shardOf(name), name);
      }
      const wave26Tail = ["protected-finish.test.mjs", "low-touch-delivery.test.mjs", "review-direct-receipts.test.mjs"];
      const placements = wave26Tail.map(shardOf);
      assert.ok(placements.every(index => index >= 0), `Missing hotspot: ${wave26Tail.join(", ")}`);
      assert.equal(new Set(placements).size, wave26Tail.length, `Co-located hotspots: ${wave26Tail.join(", ")}`);
    }
    if (platform === "darwin") {
      assert.equal(shardOf("protected-finish.test.mjs"), shardOf(lineageSuites[0]));
      assert.notEqual(shardOf("delivery-operations-briefs.test.mjs"), shardOf("delivery-operations-supervisor.test.mjs"));
      assert.notEqual(shardOf(lineageSuites[0]), shardOf(directReviewSuites[1]));
      assert.notEqual(shardOf("review-incremental.test.mjs"), shardOf("delivery-runtime.test.mjs"));
      assert.notEqual(shardOf(lineageSuites[1]), shardOf("delivery-runtime.test.mjs"));
      assert.notEqual(shardOf(lowTouchSuite), shardOf("operator-workflow.test.mjs"));
      assert.notEqual(shardOf("protected-finish.test.mjs"), shardOf(directReviewSuites[0]));
      assert.notEqual(shardOf("protected-finish.test.mjs"), shardOf(directReviewSuites[1]));
      assert.notEqual(shardOf(lineageSuites[1]), shardOf(directReviewSuites[1]));
      for (const name of ["review-incremental.test.mjs", lowTouchSuite, directReviewSuites[0], lineageSuites[1]]) {
        assert.notEqual(shardOf(readonlySuite), shardOf(name), name);
      }
    }
    for (const [left, right] of [lineageSuites, directReviewSuites, ...hotspotPairs[platform]]) {
      assert.ok(shardOf(left) >= 0 && shardOf(right) >= 0, `Missing hotspot: ${left} or ${right}`);
      assert.notEqual(shardOf(left), shardOf(right), `Co-located hotspots: ${left} and ${right}`);
    }
    for (const cohort of [...formerTailCohorts[platform], ...wave23TailCohorts[platform],
      ...wave25TailCohorts[platform], ...wave41TailCohorts[platform], ...wave42TailCohorts[platform],
      ...wave43TailCohorts[platform]]) {
      const placements = cohort.map(shardOf);
      assert.ok(placements.every(index => index >= 0), `Missing cohort member: ${cohort.join(", ")}`);
      assert.equal(new Set(placements).size, cohort.length, `Co-located cohort members: ${cohort.join(", ")}`);
    }
  });
}

test("the Windows Protected Finish shard keeps its companion lane below 110 seconds", () => {
  const files = partitionTestFiles(allTestFiles, 8, "win32").find(shard => shard.includes("protected-finish.test.mjs"));
  const [, companion] = estimateLanes(files, file => estimateShardFileDuration(file, "win32"));
  assert.ok(companion <= 110_000, `Protected Finish companion lane: ${companion} ms`);
});

test("fixture split estimates and platform job weights have separate inventories", () => {
  assert.ok(Object.keys(fixtureShards).length > 0);
  for (const [file, estimates] of Object.entries(fixtureShards)) {
    assert.ok(allTestFiles.includes(file), file);
    assert.ok(Array.isArray(estimates) && estimates.length > 1, file);
    assert.ok(estimates.every(estimate => Number.isSafeInteger(estimate) && estimate > 0), file);
  }
  assert.deepEqual(Object.keys(shardWeights).sort(), ["calibration", "darwin", "win32"]);
  for (const platform of ["darwin", "win32"]) {
    const weights = shardWeights[platform];
    assert.deepEqual(Object.keys(weights).sort(), [...allTestFiles].sort(), `${platform} calibration inventory`);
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

// Hosted file spans in ms, ordered [W46 PR #453, W47 PR #458, W48 PR #461].
// Each row holds the Windows spans followed by the macOS spans.
const hostedSpans = [
  ["agent-setup.test.mjs", [14014, 17571, 15856], [500, 1017, 517]],
  ["agy-implementer.test.mjs", [217, 294, 274], [111, 141, 178]],
  ["approach-convergence.test.mjs", [205, 158, 149], [137, 143, 111]],
  ["bounded-worker.test.mjs", [136, 93, 113], [68, 83, 52]],
  ["change-guard.test.mjs", [257, 646, 344], [216, 221, 205]],
  ["check-candidate.test.mjs", [26849, 21995, 31411], [5326, 9194, 5040]],
  ["ci-supply-chain.test.mjs", [12518, 12102, 13970], [2129, 2657, 2116]],
  ["claude-packaging.test.mjs", [21982, 21632, 34262], [7681, 14675, 4938]],
  ["delivery-operations-briefs.test.mjs", [162651, 71741, 60693], [31885, 30284, 22252]],
  ["delivery-operations-supervisor.test.mjs", [103751, 107450, 104910], [25349, 27368, 23271]],
  ["delivery-operations.test.mjs", [57516, 74976, 80232], [24550, 17520, 29126]],
  ["delivery-preflight.test.mjs", [31994, 38099, 30601], [22809, 12746, 15618]],
  ["delivery-runtime.test.mjs", [92683, 136118, 59746], [32019, 38685, 65875]],
  ["delivery-status.test.mjs", [169, 94, 123], [89, 101, 66]],
  ["documentation.test.mjs", [35073, 49957, 40710], [18243, 9976, 12147]],
  ["evidence-retention.test.mjs", [3176, 3564, 3278], [2380, 2035, 1793]],
  ["executable-specs-and-tdd.test.mjs", [1305, 802, 1485], [966, 959, 999]],
  ["external-verification.test.mjs", [3447, 5586, 3262], [2589, 3029, 2672]],
  ["gate-capture.test.mjs", [49919, 39894, 54873], [20322, 18378, 16658]],
  ["generator-safety.test.mjs", [488, 232, 343], [253, 246, 172]],
  ["git-environment.test.mjs", [33599, 32128, 33144], [20098, 15313, 11227]],
  ["herdr-lifecycle-watch.test.mjs", [312, 244, 228], [106, 83, 245]],
  ["herdr-pane-state.test.mjs", [558, 537, 778], [48, 55, 244]],
  ["herdr-selection.test.mjs", [2430, 3168, 1872], [1503, 1554, 2187]],
  ["implementer-claims.test.mjs", [3326, 5492, 3869], [903, 748, 716]],
  ["implementer-observations.test.mjs", [224, 127, 211], [62, 111, 123]],
  ["implementer-runtime.test.mjs", [6763, 23835, 8307], [2794, 3012, 1765]],
  ["implementer-sandbox.test.mjs", [3351, 5161, 4251], [954, 1330, 1529]],
  ["intent-driven-adr.test.mjs", [62551, 56372, 47034], [33648, 23602, 27475]],
  ["item55-finish-credits.test.mjs", [580, 588, 549], [220, 233, 428]],
  ["item55-pr-fix-lineage-goal-first.test.mjs", [86705, 138942, 109278], [85989, 78052, 42041]],
  ["item55-pr-fix-lineage-task-guided.test.mjs", [117140, 142169, 159907], [76970, 57144, 63665]],
  ["item55-review-concurrency.test.mjs", [120, 155, 135], [98, 56, 66]],
  ["local-profile-installation.test.mjs", [15472, 19421, 16531], [4797, 6931, 4276]],
  ["low-touch-delivery.test.mjs", [167232, 104729, 73343], [61834, 73008, 81467]],
  ["low-touch-review.test.mjs", [13458, 15146, 13363], [6090, 5547, 4520]],
  ["native-installation.test.mjs", [12933, 5400, 13704], [1341, 1574, 1258]],
  ["native-test-scheduling.test.mjs", [423, 311, 190], [122, 103, 111]],
  ["openspec-delivery.test.mjs", [11904, 7662, 10838], [4760, 4119, 4510]],
  ["openspec-integration.test.mjs", [82779, 90858, 66392], [48509, 30465, 27977]],
  ["openspec-metadata.test.mjs", [13962, 12379, 8483], [8525, 7478, 7652]],
  ["openspec-naming.test.mjs", [4576, 6727, 4669], [2684, 3018, 2649]],
  ["openspec-orchestration-core.test.mjs", [363, 319, 285], [187, 332, 261]],
  ["openspec-policy.test.mjs", [174, 126, 115], [102, 123, 73]],
  ["openspec-references.test.mjs", [67, 262, 115], [70, 69, 40]],
  ["openspec-routing.test.mjs", [3132, 2301, 1451], [1224, 1929, 1227]],
  ["openspec-worker-continuation.test.mjs", [134, 128, 147], [92, 74, 67]],
  ["openspec-workspace.test.mjs", [21952, 22310, 16361], [9750, 12732, 8641]],
  ["operator-workflow.test.mjs", [94037, 91670, 163091], [63748, 77267, 44588]],
  ["orca-environment-support.test.mjs", [149, 94, 80], [84, 74, 54]],
  ["orchestration-corrections.test.mjs", [131, 115, 156], [63, 236, 81]],
  ["pages-parity.test.mjs", [3639, 2674, 4027], [2813, 2051, 1571]],
  ["planning-boundary.test.mjs", [12080, 24453, 15166], [5507, 6329, 5115]],
  ["pr-watch-snapshot.test.mjs", [212, 242, 294], [305, 191, 132]],
  ["pr-watch.test.mjs", [550, 449, 470], [294, 379, 206]],
  ["protected-finish.test.mjs", [157229, 202904, 114744], [99621, 64452, 46099]],
  ["publishing.test.mjs", [3356, 4336, 2185], [2063, 1054, 1210]],
  ["record-io-containment.test.mjs", [137, 155, 167], [74, 116, 58]],
  ["release-notes.test.mjs", [4658, 6353, 5479], [2546, 2664, 1437]],
  ["review-candidate.test.mjs", [54805, 48452, 36173], [23018, 24930, 24782]],
  ["review-direct-receipts.test.mjs", [77176, 70512, 54145], [90340, 78849, 68926]],
  ["review-direct-runtime.test.mjs", [78949, 75253, 69581], [87388, 121056, 79499]],
  ["review-git-safety.test.mjs", [23719, 31984, 27148], [16691, 15928, 15942]],
  ["review-incremental.test.mjs", [79814, 43919, 139360], [81054, 81042, 77328]],
  ["run-implementer.test.mjs", [3861, 2780, 2329], [897, 900, 918]],
  ["run-readonly-review.test.mjs", [144286, 49263, 123766], [57632, 36526, 28878]],
  ["skills.test.mjs", [203, 206, 152], [80, 87, 84]],
  ["terminal-adapters.test.mjs", [217, 99, 147], [132, 105, 85]],
  ["test-shard.test.mjs", [15657, 8486, 10182], [6611, 5815, 5249]],
  ["well-known-skills.test.mjs", [998, 1608, 872], [826, 383, 297]],
  ["wiki-bootstrap-installers.test.mjs", [42161, 33748, 59410], [25012, 25420, 28556]],
  ["worker-handoff.test.mjs", [2593, 2890, 2931], [721, 640, 572]],
  ["workflow-hardening.test.mjs", [213, 276, 269], [138, 111, 106]],
  ["worktree-lifecycle.test.mjs", [31082, 24076, 21988], [17544, 17323, 14450]],
  ["xdg-records.test.mjs", [168, 126, 215], [8000, 11386, 7318]],
];

test("both native job weight tables smooth the hosted spans for every file", () => {
  assert.deepEqual(hostedSpans.map(([file]) => file), allTestFiles);
  for (const [file, windows, macos] of hostedSpans) {
    for (const [platform, spans] of [["win32", windows], ["darwin", macos]]) {
      const calibration = file === lowTouchSuite ? spans.slice(1) : spans;
      const mean = calibration.reduce((sum, span) => sum + span, 0) / calibration.length;
      const upperSmoothed = 0.9 * mean + 0.1 * Math.max(...calibration);
      assert.equal(shardWeights[platform][file], Math.ceil(upperSmoothed / 100) * 100, `${platform}/${file}`);
    }
  }
});

test("all three hosted Windows replays keep the two-lane peak at or below 205 seconds", () => {
  const shards = partitionTestFiles(allTestFiles, 8, "win32");
  for (const [index, wave, laneLimit] of [[0, "W46", 170_000], [1, "W47", 205_000], [2, "W48", 165_000]]) {
    const spans = new Map(hostedSpans.map(([file, windows]) => [file, windows[index]]));
    const peak = Math.max(...shards.flatMap(files => estimateLanes(files, file => spans.get(file))));
    assert.ok(peak <= laneLimit, `${wave} replay peak: ${peak} ms`);

    // Compare summed work for the current inventory. W46 ran the pre-split
    // Low-Touch suite, so substitute its first post-split span for this comparison.
    if (wave === "W46") spans.set(lowTouchSuite, hostedSpans.find(([file]) => file === lowTouchSuite)[1][1]);
    const summedPeak = Math.max(...shards.map(files => files.reduce((sum, file) => sum + spans.get(file), 0)));
    assert.ok(summedPeak < 300_000, `${wave} replay summed peak: ${summedPeak} ms`);
  }
});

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

for (const file of [briefsSuite, "delivery-operations-supervisor.test.mjs", ...lineageSuites, readonlySuite]) {
  test(`${file} uses two workers on low-CPU Linux and four at native capacity`, () => {
    assert.equal(fixtureWorkerCount(file, "linux", 1), 1);
    for (const capacity of [2, 3, 4]) assert.equal(fixtureWorkerCount(file, "linux", capacity), 2);
    assert.equal(fixtureWorkerCount(file, "linux", 5), 4);
    for (const platform of ["darwin", "win32"]) {
      assert.equal(fixtureWorkerCount(file, platform, 8), 4);
      assert.equal(fixtureWorkerCount(file, platform, 4), 4);
      assert.equal(fixtureWorkerCount(file, platform, 3), 3);
    }
  });
}

for (const [file, count] of [["operator-workflow.test.mjs", 4], ["review-incremental.test.mjs", 3],
  [briefsSuite, 4], ...lineageSuites.map(file => [file, 4]), [readonlySuite, 4], [lowTouchSuite, 4]]) {
  test(`${file} worker estimates sum to its recorded per-test durations`, () => {
    const runner = new URL("./test-shards.mjs", import.meta.url).href;
    const suite = new URL(file, import.meta.url).href;
    const marker = "FIXTURE_NAMES_JSON ";
    const code = `const { fixtureNames } = await import(${JSON.stringify(runner)});
      globalThis[Symbol.for("ai-coding-agent-skills fixture shard")] = { index: 0, count: ${count} };
      await import(${JSON.stringify(suite)});
      console.log(${JSON.stringify(marker)} + JSON.stringify(fixtureNames()));`;
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const { status, stderr, stdout } = spawnSync(process.execPath, ["--input-type=module", "--eval", code], {
      encoding: "utf8",
      env,
    });
    assert.equal(status, 0, stderr);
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
      assert.ok(Number.isSafeInteger(duration) && duration > 0, `Invalid duration for "${name}"`);
      return duration;
    });
    assert.ok(durations.length > count);
    const workers = fixtureShards[file];
    assert.equal(workers.length, count);
    assert.equal(workers.reduce((sum, duration) => sum + duration, 0),
      durations.reduce((sum, duration) => sum + duration, 0));
    if (file === briefsSuite || lineageSuites.includes(file) || file === readonlySuite || file === lowTouchSuite) {
      const expectedLoads = Array(count).fill(0);
      for (const duration of durations.toSorted((a, b) => b - a)) {
        const lightest = expectedLoads.indexOf(Math.min(...expectedLoads));
        expectedLoads[lightest] += duration;
      }
      assert.deepEqual(workers, expectedLoads);
    }
    if (file === "review-incremental.test.mjs") {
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
  const prewarm = t.mock.fn(async () => {});
  assert.equal(await prepareWindowsFixtureCache(prewarm, warn, { wait }), true);
  assert.equal(prewarm.mock.callCount(), 1);
  assert.equal(wait.mock.callCount(), 0);

  const transient = t.mock.fn(async () => {
    assert.ok(backoffFinished, "retry waits for the backoff");
  });
  transient.mock.mockImplementationOnce(async () => { throw failure; });
  assert.equal(await prepareWindowsFixtureCache(transient, warn, { wait }), true);
  assert.equal(transient.mock.callCount(), 2);
  assert.deepEqual(wait.mock.calls[0].arguments, [250]);
  assert.equal(warn.mock.callCount(), 0);

  const unavailable = t.mock.fn(async () => { throw failure; });
  assert.equal(await prepareWindowsFixtureCache(unavailable, warn, { retryDelayMs: 0, wait }), false);
  assert.equal(unavailable.mock.callCount(), 2);
  assert.equal(wait.mock.callCount(), 2);
  assert.deepEqual(wait.mock.calls[1].arguments, [0]);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(warn.mock.calls[0].arguments[0], /compile locally: compiler unavailable/);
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

    const previous = process.env.AI_SKILLS_GIT_TEMPLATES;
    process.env.AI_SKILLS_GIT_TEMPLATES = templates;
    t.after(() => {
      if (previous === undefined) delete process.env.AI_SKILLS_GIT_TEMPLATES;
      else process.env.AI_SKILLS_GIT_TEMPLATES = previous;
    });
    const executable = await buildWindowsReviewFixture(bin, "claude", missingCompiler);
    assert.deepEqual(readFileSync(executable), contents);
    assert.equal(readFileSync(path.join(bin, "node-path.txt"), "utf8"), process.execPath);

    const previousLocal = process.env.AI_SKILLS_WINDOWS_FIXTURE_LOCAL;
    process.env.AI_SKILLS_WINDOWS_FIXTURE_LOCAL = "1";
    t.after(() => {
      if (previousLocal === undefined) delete process.env.AI_SKILLS_WINDOWS_FIXTURE_LOCAL;
      else process.env.AI_SKILLS_WINDOWS_FIXTURE_LOCAL = previousLocal;
    });
    await assert.rejects(buildWindowsReviewFixture(bin, "local", missingCompiler), { code: "ENOENT" });
    const local = await buildWindowsReviewFixture(bin, "local");
    assert.equal(readFileSync(local).subarray(0, 2).toString("ascii"), "MZ");
  });

test("a timed fixture run ends with one deterministic per-file wall-time summary", () => {
  const runner = new URL("./test-shards.mjs", import.meta.url).href;
  const filenames = ["openspec-naming.test.mjs", "native-test-scheduling.test.mjs"];
  const code = `const { runTestFiles } = await import(${JSON.stringify(runner)});
    process.exitCode = await runTestFiles(${JSON.stringify(filenames)});`;
  const env = { ...process.env, TEST_SHARD_TIMINGS: "1" };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ["--input-type=module", "--eval", code], {
    encoding: "utf8", env,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const lines = result.stdout.trimEnd().split(/\r?\n/);
  const prefix = "TEST_SHARD_TIMINGS_MS ";
  const summaries = lines.filter(line => line.startsWith(prefix));
  assert.deepEqual(summaries, lines.slice(-1));
  const timings = JSON.parse(summaries[0].slice(prefix.length));
  assert.deepEqual(Object.keys(timings), filenames.sort());
  for (const duration of Object.values(timings)) {
    assert.ok(Number.isSafeInteger(duration) && duration > 0, duration);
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
  assert.deepEqual(partitionTestFiles(allTestFiles, 1, "linux"), [allTestFiles]);
  assert.deepEqual(partitionTestFiles([...allTestFiles].reverse(), 1, "linux"), [allTestFiles]);
});

test("the shard CLI lists filenames without running tests", () => {
  const { status, stderr, stdout } = runCli(["1/1", "--list"]);
  assert.equal(status, 0, stderr);
  assert.deepEqual(stdout.trimEnd().split(/\r?\n/), allTestFiles);
});

test("the shard CLI rejects invalid indices, totals and flags before running tests", () => {
  for (const shard of ["0/3", "4/3", "abc", "1/0", "1/3\n", `1/${allTestFiles.length + 1}`]) {
    const { status, stdout } = runCli([shard, "--list", "--json"]);
    assert.equal(status, 1, JSON.stringify(shard));
    assert.equal(stdout, "");
  }
  assert.equal(runCli(["1/3", "--unknown"]).status, 1);
});
