---
metadata_version: 1
artifact: proposal
change: ci-w37-shard-recalibration-fixture-estimates-and-macos-headroom-01m9c95rqh81j3j52jz7qaq8bv
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/410
---

## Why

Wave 37 PR #408 (run `48209622051`) cut several fixture runtimes, leaving the existing Windows and macOS job weights out of date. Incremental review also retained roughly 155 seconds of worker estimates against roughly 53–57 seconds of hosted file wall time.

## What Changes

- Recalibrate both platform weight tables and the native two-lane estimate guards while preserving hotspot separation and historical macOS replay.
- Rescale incremental review per-test estimates proportionally. Expand the Operator Workflow and Delivery Operations Supervisor suites to four workers where effective concurrency permits.
- Align the PR-fix lineage scenario with the other fixture assignment scenarios.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs job allocation, fixture splitting, and wall-time estimates.

## Impact

The native matrix and standalone fixture entry points retain complete coverage. The Driver prepares and verifies one local candidate. Supervisor review and publication are separate steps. Workflow files, packaged skills, current specs, and archives are outside the edit scope.
