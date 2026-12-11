---
metadata_version: 1
artifact: proposal
change: test-shard-win32-shard6-tight-ceiling-and-seed-hygiene-01m9jgsq719zq86bpx7ehb1ks3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/645
---

## Why

Lock in the modeled load achieved by the Wave 82-A Blacksmith Windows
rebalance and reduce the number of filenames required to use replay seeds.

## What Changes

- Pin the modeled shard 6/6 sum and two-lane peak to the achieved bounds.
- Remove light replay seeds whose placement can be handled by the scheduler.
- Apply the shared hotspot regression-test independence requirement to all
  scenarios.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs Blacksmith Windows replay and hotspot tests.

## Impact

All 75 files remain covered. Windows eight-shard and both macOS layouts
retain their ordered assignments. This phase delivers one local commit.
The Supervisor owns independent review and publication.
