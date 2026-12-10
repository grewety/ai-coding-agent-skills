---
metadata_version: 1
artifact: proposal
change: ci-win-shard-delivery-ops-operator-separation-and-w58-recalibration-01m9fc42f0tpj3zb7b95sfes4m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/499
---

## Why

The slowest Windows job in Wave 58 took 326 seconds. Delivery Operations and
Operator Workflow shared that job, with file spans of 190.908 and 117.073
seconds. Hosted spans from Waves 57 and 58 cover the full post-sharding
inventory on both native platforms.

## What Changes

- Place Delivery Operations and Operator Workflow on different Windows shards.
- Recalibrate Windows and macOS weights for all 75 test files from the same
  three hosted runs, with more weight on recent spans.
- Verify hotspot placement, modeled load and two-lane headroom, and replay the
  current native layouts with each recorded set of spans.

## Capabilities

### Modified Capabilities

- `native-test-scheduling`: Native shard calibration, Windows hotspot placement,
  and replay bounds for the current layouts.

## Impact

Updates the partitioner, its hosted weight data, and its regression tests.
