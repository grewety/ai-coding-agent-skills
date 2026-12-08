import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { estimateShardFileDuration, partitionTestFiles } from "../scripts/test-shard.mjs";
import shardWeights from "../scripts/shard-weights.json" with { type: "json" };
import fixtureShards from "./fixture-shards.json" with { type: "json" };

const cli = fileURLToPath(new URL("../scripts/test-shard.mjs", import.meta.url));
const allTestFiles = readdirSync(new URL(".", import.meta.url)).filter(name => name.endsWith(".test.mjs")).sort();

function runCli(args) {
  const result = spawnSync(process.execPath, [cli, "--shard", ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

for (const total of [1, 2, 3, 4, 6]) {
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
const hotspotPairs = {
  win32: [["delivery-operations-briefs.test.mjs", "openspec-integration.test.mjs"]],
  darwin: lineageSuites.map(name => [name, "delivery-runtime.test.mjs"]),
};
// The leading suites on Wave 22's recurring Windows tails and the macOS
// 5m56s job. These cohorts come from the old assignment and timing record.
const formerTailCohorts = {
  win32: [
    ["delivery-operations-briefs.test.mjs", "review-direct-runtime.test.mjs"],
    ["low-touch-delivery.test.mjs", "delivery-operations-supervisor.test.mjs"],
  ],
  darwin: [[
    "item55-pr-fix-lineage-task-guided.test.mjs",
    "review-incremental.test.mjs",
    "review-direct-receipts.test.mjs",
  ]],
};
const wave23TailCohorts = {
  win32: [
    ["delivery-operations-briefs.test.mjs", "review-direct-receipts.test.mjs", "delivery-operations.test.mjs"],
    ["delivery-runtime.test.mjs", "delivery-operations-supervisor.test.mjs"],
  ],
  darwin: [
    ["review-direct-runtime.test.mjs", "item55-pr-fix-lineage-task-guided.test.mjs", "low-touch-delivery.test.mjs"],
    ["review-incremental.test.mjs", "protected-finish.test.mjs", "item55-pr-fix-lineage-goal-first.test.mjs"],
  ],
};

for (const [platform, total] of [["win32", 6], ["darwin", 3]]) {
  test(`${platform} CI shards cover the inventory within the estimated time and spread targets`, () => {
    const shards = partitionTestFiles(allTestFiles, total, platform);
    assert.deepEqual(shards.flat().sort(), allTestFiles);
    assert.deepEqual(shards, partitionTestFiles([...allTestFiles].reverse(), total, platform));
    assert.ok(shards.every(files => files.length >= 5), `File counts: ${shards.map(files => files.length).join(", ")}`);
    const loads = shards.map(files => files.reduce((sum, name) => sum + estimateShardFileDuration(name, platform), 0));
    assert.ok(Math.max(...loads) <= 255_000, `Estimated loads in ms: ${loads.join(", ")}`);
    assert.ok(Math.max(...loads) <= 1.10 * Math.min(...loads), `Estimated loads in ms: ${loads.join(", ")}`);
  });

  test(`${platform} CI shards separate the hottest suites`, () => {
    const shards = partitionTestFiles(allTestFiles, total, platform);
    const shardOf = name => shards.findIndex(files => files.includes(name));
    const heaviest = [...allTestFiles]
      .sort((a, b) => estimateShardFileDuration(b, platform) - estimateShardFileDuration(a, platform))
      .slice(0, total);
    assert.equal(new Set(heaviest.map(shardOf)).size, total, `Hottest suites: ${heaviest.join(", ")}`);
    for (const [left, right] of [lineageSuites, directReviewSuites, ...hotspotPairs[platform]]) {
      assert.ok(shardOf(left) >= 0 && shardOf(right) >= 0, `Missing hotspot: ${left} or ${right}`);
      assert.notEqual(shardOf(left), shardOf(right), `Co-located hotspots: ${left} and ${right}`);
    }
    for (const cohort of [...formerTailCohorts[platform], ...wave23TailCohorts[platform]]) {
      const placements = cohort.map(shardOf);
      assert.ok(placements.every(index => index >= 0), `Missing former hotspot: ${cohort.join(", ")}`);
      assert.equal(new Set(placements).size, cohort.length, `Co-located former hotspots: ${cohort.join(", ")}`);
    }
  });
}

test("fixture split estimates and platform job weights have separate inventories", () => {
  assert.ok(Object.keys(fixtureShards).length > 0);
  for (const [file, estimates] of Object.entries(fixtureShards)) {
    assert.ok(allTestFiles.includes(file), file);
    assert.ok(Array.isArray(estimates) && estimates.length > 1, file);
    assert.ok(estimates.every(estimate => Number.isSafeInteger(estimate) && estimate > 0), file);
  }
  assert.deepEqual(Object.keys(shardWeights).sort(), ["darwin", "win32"]);
  for (const [platform, weights] of Object.entries(shardWeights)) {
    assert.ok(Object.keys(weights).length > 0, platform);
    for (const [file, weight] of Object.entries(weights)) {
      assert.ok(allTestFiles.includes(file), file);
      assert.ok(Number.isSafeInteger(weight) && weight > 0, file);
      assert.equal(estimateShardFileDuration(file, platform), weight);
    }
  }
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
