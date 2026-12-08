---
metadata_version: 1
artifact: proposal
change: ci-tail-shard-rebalance-and-review-worktree-longpath-headroom-01m9ae6aemefkxqvgvygrggndz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/331
---

## Why

Two Wave 22 runs showed recurring Windows jobs near six minutes and a macOS job at 5m56s. Worktree review also needs the same Windows path rules as the native supervisor. The reviewer package needs room for future maintenance.

## What Changes

- Rebalance the existing native CI jobs using Wave 22 timings and assert that the leading suites from the former tails are separated.
- Apply consistent working-directory and batch-path handling to both Windows reviewer launchers.
- Consolidate three reviewer references, synchronize package versions and installation guides, and preserve the public CLIs and shared helper bytes.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs calibrated native CI job assignments.
- `contained-independent-review` governs Windows launch paths and reviewer package headroom.

## Impact

The change affects the CI shard planner, review launchers, package inventory and companion documentation. The hosted timing target is 4m30s and requires comparable hosted runs.
