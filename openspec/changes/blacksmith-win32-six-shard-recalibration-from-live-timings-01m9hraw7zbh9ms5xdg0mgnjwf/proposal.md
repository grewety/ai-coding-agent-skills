---
metadata_version: 1
artifact: proposal
change: blacksmith-win32-six-shard-recalibration-from-live-timings-01m9hraw7zbh9ms5xdg0mgnjwf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/567
---

## Why

Blacksmith Windows shard 5/6 ran last on all three Wave 71 pull requests.
It combined Task-Guided PR-fix Lineage, Delivery Operations Briefs, Worktree
Lifecycle, and Review Git Safety. The six-shard scheduler used per-file
calibration from GitHub-hosted Windows runs.

## What Changes

- Calibrate the six-shard Windows layout with Wave 71 Blacksmith file timings.
- Check the new replay ceilings and retain the Wave 57–59 replay guarantees
  and the eight-shard Windows fallback.
- Verify that both Windows layouts assign all 75 test files exactly once.

## Capabilities

This scheduling change uses `skip_specs: true`. The Driver owns local
verification and one commit. The Supervisor owns independent review and
publication.
