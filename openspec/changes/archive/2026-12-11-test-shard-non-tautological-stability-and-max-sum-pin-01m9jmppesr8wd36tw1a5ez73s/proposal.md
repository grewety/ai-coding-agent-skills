---
metadata_version: 1
artifact: proposal
change: test-shard-non-tautological-stability-and-max-sum-pin-01m9jmppesr8wd36tw1a5ez73s
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/659
---

## Why

The Blacksmith Windows shard 5/6 regression modifies shared calibration and
can pass even when the expected weight change has no effect on partitioning.
The inventory test also permits a 177,000 ms modeled maximum, leaving room
for the Wave 84-A improvement to regress.

## What Changes

- Verify shard 5/6 placement with isolated light-suite weight changes that
  alter the computed layout.
- Pin the six-shard modeled maximum at 176,800 ms and audit shards 1/6 and
  6/6 against the Wave 84 live timings.

## Capabilities

The existing `native-test-scheduling` specification covers these placements
and load bounds.

## Impact

The change is local to the scheduler and its regression tests. Scheduler
defaults preserve all 75 suites and the ordered Windows and macOS layouts.
