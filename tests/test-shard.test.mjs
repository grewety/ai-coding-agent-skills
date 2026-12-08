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

for (const total of [1, 2, 3, 4]) {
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

test("the four Windows CI shards cover the full inventory within the estimated time and spread targets", () => {
  const shards = partitionTestFiles(allTestFiles, 4, "win32");
  assert.deepEqual(shards.flat().sort(), allTestFiles);
  assert.deepEqual(shards, partitionTestFiles([...allTestFiles].reverse(), 4, "win32"));
  const loads = shards.map(files => files.reduce((sum, name) => sum + estimateShardFileDuration(name, "win32"), 0));
  assert.ok(Math.max(...loads) <= 330_000, `Windows estimated loads: ${loads.join(", ")}`);
  assert.ok(Math.max(...loads) <= 1.02 * Math.min(...loads), `Windows estimated loads: ${loads.join(", ")}`);
  assert.ok(shards.every(files => files.length >= 5), `Windows file counts: ${shards.map(files => files.length).join(", ")}`);
  const heavy = [...allTestFiles].sort((a, b) => estimateShardFileDuration(b, "win32") - estimateShardFileDuration(a, "win32"))
    .slice(0, 4);
  assert.equal(new Set(heavy.map(name => shards.findIndex(files => files.includes(name)))).size, 4);
  const directReview = shards.find(files => files.includes("review-direct.test.mjs"));
  assert.ok(!directReview.includes("delivery-operations.test.mjs"));
  assert.ok(!directReview.includes("low-touch-review.test.mjs"));
  const deliveryOperations = shards.find(files => files.includes("delivery-operations.test.mjs"));
  assert.ok(!deliveryOperations.includes("openspec-integration.test.mjs"),
    "The two largest suites from PR #313's slow first shard must be split");
});

test("the two macOS CI shards separate the PR #313 hotspots and balance estimated loads", () => {
  const shards = partitionTestFiles(allTestFiles, 2, "darwin");
  assert.deepEqual(shards.flat().sort(), allTestFiles);
  assert.deepEqual(shards, partitionTestFiles([...allTestFiles].reverse(), 2, "darwin"));
  const loads = shards.map(files => files.reduce((sum, name) => sum + estimateShardFileDuration(name, "darwin"), 0));
  assert.ok(Math.max(...loads) <= 400_000, `macOS estimated loads: ${loads.join(", ")}`);
  assert.ok(Math.max(...loads) <= 1.02 * Math.min(...loads), `macOS estimated loads: ${loads.join(", ")}`);
  const lineage = shards.find(files => files.includes("item55-pr-fix-lineage.test.mjs"));
  assert.ok(!lineage.includes("delivery-runtime.test.mjs"));
  assert.ok(!lineage.includes("review-direct.test.mjs"));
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
