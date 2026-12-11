---
metadata_version: 1
artifact: proposal
change: blacksmith-windows-six-shard-rebalance-and-protected-finish-separation-01m9hypjms8z5g3bxgj01vw381
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/588
---

## Why

Wave 74 Blacksmith Windows runs lagged the macOS matrix by 41–71 seconds. The six-shard Windows layout assigned Protected Finish and Delivery Runtime to the same shard, where their median estimates contributed 100.1 seconds to 181.7 seconds of summed work.

## What Changes

- Separate Protected Finish and Delivery Runtime on the six-shard Blacksmith Windows layout and rebalance median-weight work within the existing hotspot and replay constraints.
- Preserve the 75-file inventory and exact assignments for eight-shard Windows and both macOS layouts.
- Keep acceptance local to the scheduler, regression tests and OpenSpec artifacts. The Supervisor owns independent review and publication.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` enforces separation and balanced median-weight work in the six-shard Windows layout while retaining hosted replay ceilings.

## Impact

The Windows scheduler and its regression evidence change. Native CI matrices, fixture scheduling and timing inputs stay compatible. Comparable Blacksmith wall-clock measurements are required before crediting the approximately 140-second target.
