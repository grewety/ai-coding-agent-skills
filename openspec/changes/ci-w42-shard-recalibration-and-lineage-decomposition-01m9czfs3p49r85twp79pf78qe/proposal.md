---
metadata_version: 1
artifact: proposal
change: ci-w42-shard-recalibration-and-lineage-decomposition-01m9czfs3p49r85twp79pf78qe
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/435
---

## Why

Wave 42 PR #433 (run `48261730457`) recorded Windows jobs from 2m15s to 5m28s
and macOS jobs from 2m48s to 3m37s. The longest Goal-First lineage fixture
measured 157.2 seconds locally. Task-Guided lineage was among the longest
observed files on both platforms.

## What Changes

- Split Goal-First finish readiness and stale-evidence controls from
  checkpoint and committed archive replay. Give Task-Guided receipt replay
  and forged-gate controls independent fixture placements.
- Remeasure both lineage suites and cap each at two workers on low-CPU Linux.
- Refresh the Windows and macOS job weights from Wave 42 and distribute the
  observed long-running cohorts across the existing jobs.
- State the retained macOS hotspot constraints against a partitioning event.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates lineage worker placement, native job
  calibration, and separation of measured hotspots.

## Impact

The fixture runner, scheduling tables and regression tests change. Comparable
hosted candidate runs are required to assess the 225-second Windows and
195-second macOS job targets.
