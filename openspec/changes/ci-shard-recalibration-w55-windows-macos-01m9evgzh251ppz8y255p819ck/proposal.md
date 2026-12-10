---
metadata_version: 1
artifact: proposal
change: ci-shard-recalibration-w55-windows-macos-01m9evgzh251ppz8y255p819ck
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/484
---

## Why

In Wave 55, Windows shard 4/8 took 324 seconds and shard 7/8 took 175 seconds. The slow shard combined Delivery Operations, Review Candidate, and Read-Only Review.

## What Changes

- Recalibrate Windows and macOS from all 75 file spans per platform in each of Waves 53, 54, and 55.
- Separate Delivery Operations, its Supervisor suite, Review Candidate, and Read-Only Review on both native layouts.
- Check every suite's calculated weight, native inventory coverage, hotspot placement, and replay ceilings.

## Scope

The scope includes `scripts/shard-weights.json`, `scripts/test-shard.mjs`, `tests/test-shard.test.mjs`, and the OpenSpec change artifacts. All 75 suites still run once per platform across eight Windows jobs and four macOS jobs.

The `native-test-scheduling` delta updates the Deterministic native CI job shards requirement with the new calibration, hotspot placement, and replay limits.

The Driver's authority covers local changes, verification, and one commit. The Supervisor owns review and remote delivery.
