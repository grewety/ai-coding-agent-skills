---
metadata_version: 1
artifact: proposal
change: ci-w39-shard-recalibration-fixture-sharding-and-test-hardening-01m9cqkc0325sg5k0zv24c2rve
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/420
---

## Why

Wave 39 PR #418 (run `48241871576`) recorded a 252-second Windows job and a 249-second macOS job. Briefs spanned 142.4 seconds on Windows alongside Low-Touch Delivery at 209.9 seconds. Fixture duration validation also missed unrecorded titles.

## What Changes

- Split independent Briefs claim scenarios into weighted fixtures and give Briefs up to four workers. Cap its workers at two on Linux runners with up to four available CPUs.
- Recalibrate both 75-file native weight tables from the Wave 39 run and separate measured tail suites.
- Require explicit duration entries for Briefs, Operator Workflow, and incremental review. Isolate inventory probes from the parent test reporter.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs native job allocation and fixture scheduling.

## Impact

The Driver prepares a local review candidate. Standalone suite execution, fixture assertions, and the native job matrix are preserved.
