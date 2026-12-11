---
metadata_version: 1
artifact: proposal
change: test-shard-targeted-files-runner-and-seed-replay-guards-01m9j38x4q0911eayaphcx78qd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/602
---

## Why

Scoped verification needs a direct entry point to the fixture runner and its timing summary. Blacksmith Windows replay seeds also need validation against future hotspot changes.

## What Changes

- Accept explicit test file selections and inspect them without execution.
- Reject conflicting Blacksmith Windows seed groups before placement and test replay count validation without mutating calibration data.

## Capabilities

### Modified Capabilities

- `native-test-scheduling`: Add targeted file selection to the shard runner.

## Impact

The shard CLI, its unit suite, and the native test scheduling specification change. The 75-file inventory and existing shard layouts stay fixed.
