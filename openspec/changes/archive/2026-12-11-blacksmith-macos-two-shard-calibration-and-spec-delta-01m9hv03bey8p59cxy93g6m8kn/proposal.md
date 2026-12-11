---
metadata_version: 1
artifact: proposal
change: blacksmith-macos-two-shard-calibration-and-spec-delta-01m9hv03bey8p59cxy93g6m8kn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/574
---

## Why

The two Blacksmith macOS jobs took 151 and 160 seconds on Wave 72 PR #572. Their assignment still used GitHub-hosted file weights, which underpredicted the difference between the two shards on Blacksmith.

## What Changes

- Calibrate the two-shard macOS layout with measured Blacksmith medians and replay the recorded spans.
- Specify the Blacksmith macOS and Windows calibration rules alongside the existing hosted smoothing rules.
- Share the hosted six-shard Windows replay limits between the scheduler and its regression test.

## Scope

Keep all four shard layouts deterministic and disjoint. Preserve the hosted replay ceilings and both Windows assignments. Local implementation, verification, and one commit are in scope. Independent review and publication belong to the Supervisor.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` applies runner-specific calibration to the Blacksmith layouts.

## Impact

Updates the calibration data, shard planner, and its existing regression suite. The workflow and 75-file inventory remain unchanged.
