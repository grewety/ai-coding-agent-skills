---
metadata_version: 1
artifact: proposal
change: macos-ci-single-job-zero-starvation-01m9gy4nnjwjnwd5ytw6a6dkwd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/527
---

## Why

The second hosted macOS verification job exceeded the runner acquisition limit in Wave 64. One hosted macOS job removes the second runner dependency while preserving the complete test inventory.

## What Changes

- Run the full macOS inventory with `npm test` in one hosted job. Keep one Ubuntu job, eight Windows shards and the required `verify` check.
- Update matrix parity, workflow tests and contributor guidance. Retain the two- and four-shard macOS layouts as partitioning replays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` governs the ten-job matrix and the macOS replay layouts.

## Impact

Native CI uses one fewer hosted macOS runner. Test discovery, calibrated weights and workflow supply-chain controls stay in place.
