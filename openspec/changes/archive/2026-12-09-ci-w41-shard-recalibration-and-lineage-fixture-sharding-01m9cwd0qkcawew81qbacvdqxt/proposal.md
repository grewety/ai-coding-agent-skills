---
metadata_version: 1
artifact: proposal
change: ci-w41-shard-recalibration-and-lineage-fixture-sharding-01m9cwd0qkcawew81qbacvdqxt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/430
---

## Why

Wave 41 PR #428 showed uneven verification times across Windows and macOS jobs.
Its timings provide a new calibration baseline, and the Goal-First lineage and
Briefs worker estimates need fresh per-test measurements.

## What Changes

- Refresh fixture timings for Goal-First PR-fix lineage and Delivery Operations
  Briefs, and cap Goal-First workers on low-CPU Linux hosts.
- Recalibrate all native Windows and macOS shard weights and distribute the
  heavy suites observed together in the Wave 41 tail jobs.
- Verify modeled load and separation locally and require comparable hosted
  measurements to credit the wall-time targets.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` updates fixture scheduling and native job calibration.

## Impact

The change affects the local fixture scheduler, native CI job assignments,
timing data, and scheduling tests. The native matrix continues to use one
Ubuntu job, four macOS jobs, and eight Windows jobs.
