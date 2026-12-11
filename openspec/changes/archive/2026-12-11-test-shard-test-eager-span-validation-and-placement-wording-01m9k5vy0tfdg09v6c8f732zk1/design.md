---
metadata_version: 1
artifact: design
change: test-shard-test-eager-span-validation-and-placement-wording-01m9k5vy0tfdg09v6c8f732zk1
---

## Context

The hosted and Blacksmith calibration tests share `checkedSpans` to validate
inventory keys, span counts, and positive durations. The Windows placement
table checks membership in specific shards and exclusion from shard 4/6.

## Decisions

- Materialize the entries and validate each one before returning the array.
  Keep the original iteration order and per-file assertion context.
- Store complete placement phrases in the table so each row supplies its own
  preposition. Keep the same shard groups and expected membership values.

## Verification

Run the targeted test suites, both OpenSpec validators, the build, and the
candidate check against the pinned base. Require fixture duration parity,
zero candidate warnings and headroom alerts, and a test file below 40,500 bytes.
