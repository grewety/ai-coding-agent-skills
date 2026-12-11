---
metadata_version: 1
artifact: proposal
change: test-shard-win32-shard5-seed-stability-and-shard1-balance-01m9jjjq5c3k0x40pqqkw6p4bf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/651
---

## Why

The Blacksmith Windows replay layout must keep its scheduling suite on shard
5/6 as test weights change. Wave 83 CI also showed variable wall times on
shards 1/6 and 6/6, which warrants checking the modeled balance.

## What Changes

- Restore the scheduling suite to shard 5/6's replay seeds and verify its
  placement under small changes to unrelated light suite weights.
- Audit the six-shard modeled load and clarify how shard 6/6's bounds relate to
  live CI measurements.

## Capabilities

The existing `native-test-scheduling` specification covers these placements
and load bounds.

## Impact

The 75-file inventory and the Windows eight-shard and both macOS layouts
retain their existing coverage and ordering.
