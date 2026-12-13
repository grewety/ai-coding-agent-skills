---
metadata_version: 1
artifact: proposal
change: orca-driver-notification-suppression-and-supervisor-only-alerts-01m9ps9cznexbtjk75ydxbfg91
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/888
---

## Why

Routine Driver stops draw operator attention away from decisions that require human input.

## What Changes

Silence supervised Orca and Herdr Drivers and reserve alerts for numbered governance Decision Cards.

## Capabilities

### Modified Capabilities

- `release-train-supervision` requires quiet dispatch and Supervisor-owned attention.

## Impact

Update the Supervisor package, operations bundle, guides and offline tests. No global settings change.
