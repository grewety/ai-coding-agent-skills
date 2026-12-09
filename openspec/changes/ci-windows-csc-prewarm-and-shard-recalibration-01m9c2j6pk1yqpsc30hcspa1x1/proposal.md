---
metadata_version: 1
artifact: proposal
change: ci-windows-csc-prewarm-and-shard-recalibration-01m9c2j6pk1yqpsc30hcspa1x1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/395
---

## Why

Concurrent Windows Direct-CLI fixture workers compiled the same executable at startup and hit the compiler timeout during Wave 34. Hosted timing data from that run also shows long native verification jobs whose critical paths can be shortened by redistributing files and fixtures.

## What Changes

- Precompile the Windows Direct-CLI fixture before launching affected sharded workers and publish cache entries atomically.
- Recalibrate macOS and Windows file weights from Wave 34 run `48191767778` and update hotspot and balance checks.
- Schedule weighted fixture workers for the delivery-operations and incremental review suites. Add measured fixture weights for Briefs and Supervisor.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs executable pre-warming, deterministic allocation and native timing evidence.

## Impact

The scheduling scripts, fixture harness and scheduling tests change. The Driver prepares the local candidate for Supervisor review.
