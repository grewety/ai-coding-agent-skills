import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { partitionTestFiles } from "../scripts/test-shard.mjs";
import { estimateTestFileDuration } from "./test-shards.mjs";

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
      const weights = new Map(allTestFiles.map(name => [name, estimateTestFileDuration(name, platform)]));
      const average = [...weights.values()].reduce((sum, duration) => sum + duration, 0) / total;
      const lowerBound = Math.max(average, ...weights.values());
      const loads = partitionTestFiles(allTestFiles, total, platform)
        .map(files => files.reduce((sum, name) => sum + weights.get(name), 0));
      assert.ok(Math.max(...loads) <= 1.15 * lowerBound, `${platform} estimated loads: ${loads.join(", ")}`);
    }
  });
}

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
