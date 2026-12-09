---
metadata_version: 1
artifact: proposal
change: ci-w36-shard-recalibration-fixture-expansion-and-csc-backoff-01m9c7czch6w9cdf2bez41mjwh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/405
---

## Why

Wave 36 PR #403 (run `48204800572`) left the slowest Windows job at 229 seconds and the slowest macOS job at 253 seconds. Four expensive suites still shared work among three fixture processes each. Windows compiler pre-warm retried immediately, leaving little time for a transient file lock to clear.

## What Changes

- Recalibrate Windows and macOS file weights from the Wave 36 run and update the native hotspot and balance checks. Preserve the historical two-shard macOS cohorts.
- Raise both PR-fix lineage suites, OpenSpec integration, and low-touch delivery to four fixture shards when capacity permits. Use proportional per-test estimates for fixture allocation.
- Wait 250 milliseconds by default before the single Windows compiler pre-warm retry.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs native job allocation, fixture splitting, and Windows cache recovery.

## Impact

The 13-job CI matrix and standalone fixture entry points retain complete test coverage. Comparable hosted measurements are required to assess the roughly three-minute matrix target.
