---
metadata_version: 1
artifact: proposal
change: ci-8-shard-windows-rebalance-agent-setup-resilience-and-spec-headroom-01m9b0vr28bhhsceepnhtr4x3r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/360
---
## Why

Wave 27 Windows verification had uneven shard times and intermittent agent-setup fixture failures. The OpenSpec integration spec also needs more room for future deltas.

## What Changes

- Expand Windows verification to eight shards and rebalance Windows and macOS using the Wave 27 timing records.
- Tolerate temporary Windows fixture locks and cold shim launches while retaining timeout and descendant-settlement assertions.
- Compact the projected integration spec to at most 33,000 UTF-8 bytes and clarify explicit repository selection and passing archive projections.

## Capabilities

- `native-test-scheduling` updates matrix coverage, weight calibration and Windows fixture resilience.
- `openspec-integration` retains existing requirements and clarifies candidate CLI and projection behavior.

## Impact

The Driver can edit the scoped code, tests and OpenSpec artifacts, run the four local gates, commit on the named branch and record the local handover. Skill packages and versions, hosted checks, review, publication and archival remain outside this phase. Ubuntu and macOS retain their current job counts and all platforms retain their full test inventories.
