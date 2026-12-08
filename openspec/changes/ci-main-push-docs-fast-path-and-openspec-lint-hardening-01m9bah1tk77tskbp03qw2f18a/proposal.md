---
metadata_version: 1
artifact: proposal
change: ci-main-push-docs-fast-path-and-openspec-lint-hardening-01m9bah1tk77tskbp03qw2f18a
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/370
---
## Why

OpenSpec archive pushes to main currently start all eleven native jobs. The scenario lint misses several malformed bullet forms, and Windows agent setup teardown can leave later fixtures with an invalid PATH.

## What Changes

- Route verified, allowlisted main push diffs through the focused Ubuntu checks.
- Reject malformed scenario bullets, require calibrated weights for the current native test inventory, and distinguish the macOS model guard from hosted timing targets.
- Restore PATH before Windows fixture removal and retry transient cleanup errors within a fixed budget.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates CI routing and native fixture and shard checks.
- `openspec-integration` tightens the scenario bullet check.

## Impact

CI routing and local verification tests change. Current specs and archived records stay untouched during implementation.
