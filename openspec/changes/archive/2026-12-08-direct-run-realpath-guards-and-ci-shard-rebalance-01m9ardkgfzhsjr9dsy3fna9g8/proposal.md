---
metadata_version: 1
artifact: proposal
change: direct-run-realpath-guards-and-ci-shard-rebalance-01m9ardkgfzhsjr9dsy3fna9g8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/345
---

## Why

Linked skill installations can silently skip CLI dispatch on Node 22, and a linked worktree without dependencies gets a raw YAML import error when running the archive helper. Wave 25 exposed new native CI tail cohorts and shortened three fail-closed qualifiers in the integration spec.

## What Changes

- Resolve physical entrypoint paths and keep the shared discovery and setup scripts byte-identical.
- Give unprepared archive worktrees an actionable dependency error before writes.
- Restore integration spec qualifiers and scenario spacing within a 34,000-byte projected archive size.
- Rebalance six Windows and three macOS jobs from Wave 25 measurements.
- Bump the affected skill and bundle patch versions and synchronize their companions.

The candidate retains the native fixture inventory and concurrency settings.
The Driver owns local implementation, verification, commit and handover.
Independent review and publication remain with the Supervisor. The sibling
wiki and Supervisor implementation paths are outside this change.

## Capabilities

### Modified Capabilities

- `openspec-integration` covers direct invocation, archive diagnostics, and explicit fail-closed wording.
- `native-test-scheduling` updates job weights and hotspot separation.
