import assert from "node:assert/strict";
import test from "node:test";
import { nativeFixtureConcurrency } from "./test-shards.mjs";

const GiB = 1024 ** 3;
const sharded = (options) => nativeFixtureConcurrency({ sharded: true, ...options });

test("sharded native runs oversubscribe four-fold below the ceiling", () => {
  assert.equal(sharded({ parallelism: 4, totalMemoryBytes: 16 * GiB }), 16);
  assert.equal(sharded({ parallelism: 3, totalMemoryBytes: 8 * GiB }), 12);
});

test("sharded native runs stop at the absolute ceiling", () => {
  assert.equal(sharded({ parallelism: 8, totalMemoryBytes: 32 * GiB }), 20);
  assert.equal(sharded({ parallelism: 32, totalMemoryBytes: 128 * GiB }), 20);
});

test("host memory bounds sharded native concurrency", () => {
  assert.equal(sharded({ parallelism: 8, totalMemoryBytes: 1 * GiB }), 2);
  assert.equal(sharded({ parallelism: 8, totalMemoryBytes: 256 * 1024 * 1024 }), 1);
});

test("a single available CPU still schedules four sharded fixture processes", () => {
  assert.equal(sharded({ parallelism: 1, totalMemoryBytes: 8 * GiB }), 4);
});

test("serial runs use exactly one process and ignore the override", () => {
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8, totalMemoryBytes: 32 * GiB }), 1);
  assert.equal(nativeFixtureConcurrency({ serial: true, parallelism: 8, totalMemoryBytes: 32 * GiB, override: "12" }), 1);
});

test("unsharded native runs keep the smaller of four processes and the CPU count", () => {
  assert.equal(nativeFixtureConcurrency({ parallelism: 8, totalMemoryBytes: 32 * GiB }), 4);
  assert.equal(nativeFixtureConcurrency({ parallelism: 2, totalMemoryBytes: 32 * GiB }), 2);
});

test("the override is bounded and malformed values fall back to the computed bound", () => {
  assert.equal(sharded({ parallelism: 4, totalMemoryBytes: 16 * GiB, override: "6" }), 6);
  assert.equal(sharded({ parallelism: 4, totalMemoryBytes: 16 * GiB, override: "99" }), 32);
  for (const override of ["", "abc", "0", "-4", "3.5"]) {
    assert.equal(sharded({ parallelism: 4, totalMemoryBytes: 16 * GiB, override }), 16, `override ${JSON.stringify(override)}`);
  }
});
