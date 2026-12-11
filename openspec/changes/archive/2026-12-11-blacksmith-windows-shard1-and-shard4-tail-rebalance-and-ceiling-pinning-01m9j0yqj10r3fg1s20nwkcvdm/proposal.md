---
metadata_version: 1
artifact: proposal
change: blacksmith-windows-shard1-and-shard4-tail-rebalance-and-ceiling-pinning-01m9j0yqj10r3fg1s20nwkcvdm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/595
---

## Why

Across five Wave 75 Blacksmith Windows runs, shards 1 and 4 had median durations of 152 and 149 seconds while shard 5 took 99 seconds. The two slow shards repeatedly combined heavy subprocess suites.

## What Changes

- Separate the observed tail pairs in the six-shard Windows layout while retaining prior hotspot, balance, and replay constraints.
- Export and pin the immutable Wave 71 Blacksmith replay ceilings and report a calibration count mismatch explicitly.
- Verify all 75 suites are assigned once and preserve the eight-shard Windows and both macOS layouts.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` documents the six-shard Windows separations and replay ceilings.

## Impact

The change affects the Blacksmith Windows shard planner, its regression tests, and the native test scheduling specification.
