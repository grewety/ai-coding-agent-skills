---
metadata_version: 1
artifact: proposal
change: ci-w48-multi-run-shard-smoothing-and-win32-hotspot-separation-01m9dhercjg020yyv8kcqsj66y
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/463
---

## Why

Wave 48 PR #461 (run `48314786847`) used single-run weights. Windows
jobs 7/8 and 2/8 reached 5m09s and 5m00s, while the other six jobs
finished in 2m09s–3m17s. Review and workflow suites varied by up to
3.2 times across the three most recent hosted runs.

## What Changes

- Recalibrate Windows and macOS from three hosted runs, using only
  post-split Low-Touch Delivery spans.
- Separate operator workflow, incremental review, read-only review, and
  Task-Guided PR-fix lineage on Windows.
- Guard the companion lane on the Protected Finish shard and replay
  the new Windows partition against all three timing inputs.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

The native matrix keeps its job counts. Comparable hosted candidate runs
are required to confirm the targeted 60–90 second reduction in the slowest
Windows job. This phase ends with a verified local candidate for independent
review.
