---
metadata_version: 1
artifact: proposal
change: blacksmith-six-shard-windows-rebalance-01m9hkn5n223dxm51td59t6w2r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/554
---

## Why

Blacksmith Windows shard 4/6 finished last among the Windows shards on each
Wave 69 pull request (#550, #551, and #552). It grouped Protected Finish,
Low-Touch Delivery, and Read-Only Review despite nearly equal weighted totals
across the six shards.

## What Changes

- Apply hotspot-aware partitioning to the six Blacksmith Windows shards.
- Verify that the layout separates the known hotspots, retains weighted
  balance and headroom, and assigns all 75 test files exactly once.
- Preserve the eight-shard GitHub-hosted Windows assignments, calibrated weights,
  and existing workflow matrices.

## Capabilities

Local test scheduling only. The change uses `skip_specs: true`. The Driver's
authority covers local implementation, verification, and one commit. The
Supervisor owns independent review and publication.
