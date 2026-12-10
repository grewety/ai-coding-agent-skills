---
metadata_version: 1
artifact: proposal
change: ci-shard-recalibration-w57-and-protected-finish-split-01m9f7g3xjt958xjbzc0hf7nap
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/494
---

## Why

Wave 56 and Wave 57 hosted timings capture the current Windows and macOS
test inventory. Protected Finish still has three fixtures that combine
independent scenarios and limit the benefit of four fixture workers.

## What Changes

- Calibrate native shard weights from the three recorded hosted runs and
  check that Protected Finish and Delivery Runtime use different Windows shards.
- Register the six Protected Finish cases independently and regenerate the
  measured fixture inventory and four-worker load estimates.
- Retain assertion and platform guard coverage and record comparable
  Windows timings for standalone and sharded execution.

## Capabilities

### New Capabilities

### Modified Capabilities

- `native-test-scheduling`: Hosted file-weight calibration and Protected Finish fixture scheduling.

## Impact

Updates the native shard calibration, the Protected Finish fixture registrations,
and their scheduling tests and duration data. The matrix and scheduling code
continue to use the existing inventory and placement rules.
