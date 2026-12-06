import assert from "node:assert/strict";
import test from "node:test";
import { nativeFixtureConcurrency } from "./test-shards.mjs";

const sharded = (options) => nativeFixtureConcurrency({ sharded: true, ...options });

test("sharded native runs keep the platform process limit bounded by the CPU count", () => {
  assert.equal(sharded({ platform: "darwin", parallelism: 3 }), 3);
  assert.equal(sharded({ platform: "darwin", parallelism: 8 }), 4);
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
