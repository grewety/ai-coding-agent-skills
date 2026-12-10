---
metadata_version: 1
artifact: proposal
change: macos-ci-two-shard-queue-relief-01m9gc64vzbdev1n27c3s91pf5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/522
---

## Why

Hosted macOS runner queue waits of 16–40 minutes across Waves 61–63 delayed native verification. Reducing the number of required macOS runner allocations addresses that bottleneck.

## What Changes

- Run macOS verification as two weighted shards with disjoint assignments covering the full test inventory.
- Keep one Ubuntu job, eight Windows shards, and the required aggregate `verify` check.
- Align the candidate matrix gate, contributor guidance, and regression tests with the eleven-job matrix.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates the hosted macOS shard count and applies the existing two-shard balance limits to the active matrix.

## Impact

The change affects native GitHub Actions scheduling and its local verification. Because each two-shard macOS job is projected around 5.5–6 minutes including checkout and build overhead, the five-minute matrix target cannot be credited for macOS without comparable hosted measurements or further rebalancing.
