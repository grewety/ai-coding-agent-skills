---
metadata_version: 1
artifact: proposal
change: test-shard-win32-shard6-rebalance-and-spec-wording-precision-01m9jegfh2fq3q0aad7e3k84af
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/637
---

## Why

Wave 81 Blacksmith Windows shard 6 averaged 160 seconds and peaked at 166,
while shards 4 and 1 averaged 122 and 124 seconds. Redistribute work from
shard 6 and restore the precise scheduling language flagged in review.

## What Changes

- Rebalance the six-shard Blacksmith Windows layout within existing hotspot
  and replay limits, and pin the resulting placement and modeled load.
- State that regression tests verify placements independently of the scheduler
  and identify the exact caller rule that conflicts with a replay seed group.
- Clarify how Blacksmith refinement uses the starting layout.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs Blacksmith Windows partitioning,
  hotspot verification and replay seed validation.

## Impact

All 75 files remain covered. Windows eight-shard and both macOS layouts
retain their exact assignments. This phase delivers a local candidate
commit. The Supervisor owns independent review and publication.
