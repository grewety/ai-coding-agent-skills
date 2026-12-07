---
metadata_version: 1
artifact: proposal
change: windows-ci-shard-rebalance-and-headroom-parity-01m999fn25qe0j7r880rj0f4e7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/284
---

## Why

Wave 14 Windows verification took 144, 868 and 622 seconds across its three jobs. The local candidate gate also allows a 50th file in the OpenSpec Delivery package, which delivery preflight rejects.

## What Changes

- Calibrate Windows CI file weights against the retained run and schedule the complete inventory across four jobs.
- Enforce the package headroom limits in the local candidate gate and verify the exact boundaries.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` moves Windows verification to four duration-weighted jobs.
