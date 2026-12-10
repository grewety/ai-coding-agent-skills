---
metadata_version: 1
artifact: proposal
change: ci-win-shard-protected-finish-briefs-separation-and-w59-recalibration-01m9fe27g3c2eatvzgnm0ajmxd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/504
---

## Why

The Wave 59 Windows run moved the slowest job from shard 5/8 to shard 7/8. Shard 7/8 took 316 seconds while running two long suites, Protected Finish and Delivery Operations Briefs. The native shard estimates can now use three post-sharding timing captures through Wave 59.

## What Changes

- Place Protected Finish and Delivery Operations Briefs on different Windows shards.
- Recalibrate every Windows and macOS test-file weight from Waves 57–59 using linear recency weighting.
- Verify the new Windows separation and replay all three timing captures while preserving the existing native shard constraints.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates the deterministic shard placement, calibration inputs, and replay ceilings.

## Impact

The scheduler and calibration affect the existing Windows eight-shard and macOS four-shard layouts, plus the historical macOS two-shard replay. The native CI workflow and fixture-worker scheduling keep their existing contracts.
