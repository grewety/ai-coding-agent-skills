---
metadata_version: 1
artifact: proposal
change: ci-w35-shard-recalibration-fixture-expansion-and-csc-retry-01m9c5cc33capxsnstcs6j91qr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/400
---

## Why

The slowest native job on Wave 35 run `48198929146` took 4 minutes 14 seconds. The PR-fix lineage and protected-finish suites still concentrate work in a few fixture workers. A transient Windows compiler error during parent pre-warm can also stop the job before any worker starts.

## What Changes

- Recalibrate file weights from the Wave 35 run and update native hotspot and balance checks.
- Expand fixture shards for both PR-fix lineage suites and protected finish. Calibrate incremental review fixtures that run on macOS and Linux.
- Accept a Windows sharing violation when concurrent publication already produced the fixture executable. Retry parent pre-warm once, then let affected fixtures compile locally if both attempts fail.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs deterministic allocation, fixture cache recovery and timing evidence.

## Impact

The file scheduler, fixture runner, timing inputs and scheduler tests change. Comparable hosted measurements are needed to assess the 3-minute-15-second target for the 13-job matrix.
