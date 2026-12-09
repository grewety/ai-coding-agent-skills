---
metadata_version: 1
artifact: proposal
change: ci-w45-shard-recalibration-and-lineage-fixture-speedup-01m9d74nf7jtbkdkw3t90hjeqx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/450
---

## Why

Wave 45 PR #448 (run `48283298685`) measured Task-Guided PR-fix lineage at
155.6 seconds on Windows and 76.2 seconds on macOS, and Goal-First lineage
at 110.1 and 96.2 seconds respectively. The previous Windows two-lane
estimate peaked at 184.1 seconds against a 185-second limit.

## What Changes

- Split the longest lineage assertions into independently scheduled cases
  and reuse verified synthetic review records within a case.
- Refresh the complete Windows and macOS weight tables from Wave 45,
  projecting the lineage spans from the updated fixture worker peaks.
- Record the Wave 45 hosted baseline and retain standalone lineage coverage
  and existing hotspot separation.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

Windows and macOS retain their native job counts. The new schedules are
evaluated locally, with hosted improvement credited after a comparable run.
