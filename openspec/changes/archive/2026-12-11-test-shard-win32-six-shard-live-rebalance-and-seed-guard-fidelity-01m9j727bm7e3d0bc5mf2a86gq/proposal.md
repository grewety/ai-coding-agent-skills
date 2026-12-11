---
metadata_version: 1
artifact: proposal
change: test-shard-win32-six-shard-live-rebalance-and-seed-guard-fidelity-01m9j727bm7e3d0bc5mf2a86gq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/616
---

## Why

Wave 78 Blacksmith Windows jobs 4/6 and 6/6 repeatedly trailed the lighter
shards. Earlier calibration already balanced the median weights, but the
live suite timings show that both jobs still group expensive subprocess work.

## What Changes

- Spread those suites across the six-shard layout while preserving existing
  hotspot separations, replay ceilings, and the complete 75-file inventory.
- Validate Blacksmith replay seeds against the caller's hotspot rules and
  verify the median load and two-lane peak of each former tail shard.
- Record the resulting separation contract in the scheduling spec.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs Blacksmith Windows hotspot separation,
  shard balance, and seed validation.

## Impact

Eight-shard Windows and both macOS layouts retain their exact assignments.
The Driver owns local implementation, verification, and the single commit.
The Supervisor owns independent review and publication.
