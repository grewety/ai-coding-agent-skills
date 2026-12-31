import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { basename } from "node:path";
import { readFileSync } from "node:fs";
import { makePrivateTempDir } from "./helpers/private-temp.mjs";
import { discoverTestFiles, testFiles, nativeFixtureConcurrency, nativeFixtureConcurrencyFromEnv } from "./test-shards.mjs";

const sharded = (options) => nativeFixtureConcurrency({ sharded: true, ...options });

test("sharded native runs keep the platform process limit bounded by the CPU count", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 3 }), 3);
  assert.equal(sharded({ platform: "darwin", parallelism: 4 }), 4);
  assert.equal(sharded({ platform: "darwin", parallelism: 6 }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 8 }), 6);
  assert.equal(sharded({ platform: "linux", parallelism: 8 }), 4);
  assert.equal(sharded({ platform: "win32", parallelism: 4 }), 4);
  assert.equal(sharded({ platform: "win32", parallelism: 8 }), 8);
  assert.equal(sharded({ platform: "win32", parallelism: 16 }), 8);
});

test("a single available CPU still schedules one fixture process", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 1 }), 1);
  assert.equal(sharded({ platform: "win32", parallelism: 1 }), 1);
});

test("unsharded native runs keep the smaller of four processes and the CPU count and ignore the override", () => {
  assert.equal(nativeFixtureConcurrency({ platform: "win32", parallelism: 8 }), 4);
  assert.equal(nativeFixtureConcurrency({ platform: "darwin", parallelism: 2 }), 2);
  assert.equal(nativeFixtureConcurrency({ platform: "darwin", parallelism: 8, override: "12" }), 4);
  assert.equal(nativeFixtureConcurrency({ platform: "win32", parallelism: 8, override: "12" }), 4);
});

test("serial runs use exactly one process and ignore the override", () => {
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8 }), 1);
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8, override: "12" }), 1);
});

test("the override is bounded and malformed values fall back to the computed bound", () => {
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "1" }), 1);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "6" }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: " 6 " }), 6);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "32" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "33" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: "99" }), 32);
  assert.equal(sharded({ platform: "darwin", parallelism: 3, override: 6 }), 6);
  for (const override of ["", "abc", "0", "-4", "3.5", 0, -1, 3.5]) {
    assert.equal(sharded({ platform: "darwin", parallelism: 3, override }), 3,
      `override ${JSON.stringify(override)}`);
  }
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "abc" }), 8);
  assert.equal(sharded({ platform: "win32", parallelism: 16, override: "0" }), 8);
});

test("environment override wiring reads AI_SKILLS_TEST_CONCURRENCY only for sharded native runs", () => {
  const env = { AI_SKILLS_TEST_CONCURRENCY: "6" };
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: true, platform: "darwin", parallelism: 3 }, env), 6);
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: false, platform: "darwin", parallelism: 8 }, env), 4);
  assert.equal(nativeFixtureConcurrencyFromEnv({ sharded: true, serial: true, platform: "win32", parallelism: 8 }, env), 1);
  const moduleUrl = new URL("./test-shards.mjs", import.meta.url).href;
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `import { nativeFixtureConcurrencyFromEnv } from ${JSON.stringify(moduleUrl)}; process.stdout.write(String(nativeFixtureConcurrencyFromEnv({ sharded: true, platform: "darwin", parallelism: 3 })));`],
    { env: { ...process.env, AI_SKILLS_TEST_CONCURRENCY: "6" }, encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, "6");
});

test("promoted suites are independent Linux jobs even with batching enabled", t => {
  const promoted = [
    "docs-site", "openspec-policy-context", "wave-train-watchdog", "wave-train-runner-derivation",
    "wave-train-runner-tick", "wave-train-runner-tick-custody", "wave-train-runner-tick-closeout",
    "wave-train-runner-tick-recovery", "wave-train-runner-tick-guards", "wave-train-runner-tick-settlement",
  ]
    .map(name => name + ".test.mjs");
  const inventory = discoverTestFiles();
  assert.ok(!inventory.includes("wave-train-runner-tick-helpers.mjs"));
  const documentation = readFileSync(new URL("./documentation.test.mjs", import.meta.url), "utf8");
  for (const file of promoted) {
    assert.ok(inventory.includes(file));
    assert.ok(!documentation.includes("./" + file.replace(".test.", ".")) && !documentation.includes("./" + file));
    assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /node:test/);
  }
  for (const parallelism of [2, 8]) {
    const files = testFiles(inventory, makePrivateTempDir("batch-", t), undefined, parallelism);
    assert.ok(files.some(path => basename(path).startsWith("batch-")));
    const wrappers = files.map(path => readFileSync(path, "utf8"));
    for (const file of promoted) {
      assert.equal(files.filter(path => basename(path) === file).length, 1, file);
      assert.equal(wrappers.filter(source => source.includes("/" + file)).length, 1, file);
    }
  }
});
