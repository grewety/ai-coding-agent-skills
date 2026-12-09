---
metadata_version: 1
artifact: proposal
change: ci-w46-shard-recalibration-and-low-touch-delivery-split-01m9daz691zazkxqthkceqjje7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/455
---

## Why

Wave 46 PR #453 (run `48295065248`) measured Low-Touch Delivery at 167.2
seconds on Windows. The candidate-export fixture included a nested
configured-reviewer seal test, so one worker carried about twice the load
of each other worker.

## What Changes

- Give the candidate-export and configured-reviewer seal cases independent
  fixture registration and retain their standalone assertions.
- Refresh the Windows and macOS weight tables from Wave 46 hosted spans.
  Use the hosted lineage measurements and project the Low-Touch Delivery
  span from its recalibrated worker peak.
- Preserve hotspot separation and require at least eight percent modeled
  headroom for the four-job macOS matrix and the two-job historical replay.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

The native matrix keeps its job counts. Comparable hosted candidate runs
are required to confirm a wall-time improvement.
