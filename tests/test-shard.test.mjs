import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { estimateShardFileDuration, partitionTestFiles } from "../scripts/test-shard.mjs";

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
    for (const cohort of formerTailCohorts[platform]) {
      const placements = cohort.map(shardOf);
      assert.ok(placements.every(index => index >= 0), `Missing former hotspot: ${cohort.join(", ")}`);
      assert.equal(new Set(placements).size, cohort.length, `Co-located former hotspots: ${cohort.join(", ")}`);
    }
  });
}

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
