---
metadata_version: 1
artifact: proposal
change: ci-w43-shard-recalibration-and-readonly-review-sharding-01m9d2qhmvg6pm76p7tmmx6j29
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/440
---

## Why

In Wave 43 PR #438 (run `48270187083`), Windows shards 7/8 and 4/8 took
2m32s and 4m45s, and macOS shards 4/4 and 3/4 took 3m53s and 5m20s.
The read-only review suite ran in one worker and shared long-running shards
on both platforms. Issue #440 tracks rebalancing and measured fixture sharding.

## What Changes

- Schedule the 20 read-only review fixtures by measured duration, with up to
  four native workers and a two-worker cap on low-CPU Linux.
- Refresh the Windows and macOS file-weight inventories from the hosted run,
  project the new read-only review load, and separate observed hotspot cohorts.
- Align the lineage requirement title and explicitly cover both lineage
  suites and the read-only review suite in the measured fixture inventory.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

The native matrix uses the new estimates and placements. A standalone Node
invocation exercises all 20 cases with their existing assertions and guards.
