---
metadata_version: 1
artifact: proposal
change: test-shard-weights-validation-and-win32-shard6-audit-01m9jpt79bsa1km1r0r1hv1vb2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/667
---

## Why

The Blacksmith Windows scheduler accepts caller-provided weight overrides. Invalid entries can corrupt placement and replay scores or produce a generic iterator error. Wave 85 also included a 180-second shard 6/6 job, which warrants checking the current assignment against the available replay data.

## What Changes

- Validate caller-provided weight entries before scheduling and report descriptive errors.
- Audit shard 6/6 against the existing calibration and replay ceilings, and cover the resulting layout with a deterministic regression test.

## Impact

The 75-file inventory, hotspot separations, replay ceilings, native scheduling spec, and Windows eight-shard and macOS layouts are preserved.
