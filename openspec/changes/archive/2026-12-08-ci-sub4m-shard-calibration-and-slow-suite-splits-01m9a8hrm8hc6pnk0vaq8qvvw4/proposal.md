---
metadata_version: 1
artifact: proposal
change: ci-sub4m-shard-calibration-and-slow-suite-splits-01m9a8hrm8hc6pnk0vaq8qvvw4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/325
---

## Why

Wave 21 expanded the native CI matrix but still grouped several slow suites on the same runner. Its per-file timings make it possible to replace the earlier job-level allocation and reduce the longest estimated shard.

## What Changes

- Split PR-fix lineage and Direct-CLI review tests into two independently scheduled suites each, preserving test registrations and platform eligibility.
- Calibrate Windows and macOS assignment weights from Wave 21 and measured splits. Guard the estimate ceiling, max-to-min ratio, and separation of the slowest files.
- Place Windows calibration under deterministic native CI job shards and retain the one Ubuntu, three macOS, and six Windows jobs.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs calibrated native job partitioning and preservation of the split test inventory.

## Impact

The change affects the CI shard planner, fixture scheduling inventory, and related verification. Comparable hosted runs remain necessary to credit a wall-time improvement.
