---
metadata_version: 1
artifact: proposal
change: ci-w47-shard-recalibration-and-low-touch-mode-guard-01m9ddd7rvcc1g8v3cq06xttch
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/460
---

## Why

Wave 47 PR #458 (run `48302114308`) measured Low-Touch Delivery at
104,729 ms on Windows and 73,008 ms on macOS after the fixture split.
Windows job 8/8 took 4m42s with Goal-First PR-fix lineage and Delivery
Runtime together. The standalone seal fixture also depended on the host's
umask for its configuration file permissions.

## What Changes

- Recalibrate both native weight tables from the 75 hosted file spans per platform.
- Separate Windows Goal-First PR-fix lineage from Delivery Runtime and
  explicitly keep macOS Protected Finish apart from Direct-CLI review runtime.
- Guard modeled headroom and record both hosted baseline ranges.
- Create the standalone seal fixture's host configuration with private permissions.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs fixture scheduling and job partitioning.

## Impact

The native matrix keeps its job counts. Comparable hosted candidate runs
are required to confirm wall-clock improvements. This phase ends with a
verified local candidate for independent review.
