---
metadata_version: 1
artifact: proposal
change: ci-w44-shard-recalibration-and-readonly-review-tail-split-01m9d4s9z8gbe508bhvxnkapqt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/445
---

## Why

Wave 44 PR #443 (run `48276910979`) took 4m08s on Windows shard 1/8
and 1m51s on shard 4/8. macOS shard 2/4 took 3m52s and shard 1/4
took 1m58s. In the read-only review suite, a single candidate-report fixture
accounted for 71,788 ms of the previous standalone Windows timing inventory.

## What Changes

- Split candidate-report diagnostics into independent timed fixtures while
  preserving the inputs, assertions and standalone suite.
- Recalibrate both native job inventories from their Wave 44 measurements,
  including the first macOS measurement of the four-worker review layout.
- Keep existing hotspot separations, adjust macOS placement to fit them,
  and give historical two-shard replay appropriate timing headroom.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

Windows and macOS keep the same native job counts and use refreshed
weights and fixture loads. The predicted job balance is a local estimate.
Comparable hosted runs are required to credit a hosted improvement.
