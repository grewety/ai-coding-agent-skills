---
metadata_version: 1
artifact: proposal
change: readonly-review-env-extraction-and-spec-surface-cleanup-01m9jchj0n81015yfznynqqrgv
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/630
---

## Why

The repository review runner has grown close to its script budget. Wave 80-A review also identified gaps in how the spec explains unfinished Windows PATH entries and how tests cover the Git ancestry command.

## What Changes

- Extract default OAuth refresh environment containment and Windows PATH parsing into a dedicated script while preserving the refresh controls and POSIX behavior.
- Keep the ancestry helper private and verify the revision terminator through the runner alongside a real long-worktree dry run.
- Clarify that an unmatched Windows PATH quote discards the unfinished entry through the end of the input.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` clarifies fail-closed Windows PATH parsing.

## Impact

This change covers local source, tests, and OpenSpec artifacts. Independent review and publication remain with the Supervisor.
