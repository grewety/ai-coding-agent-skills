---
metadata_version: 1
artifact: proposal
change: worktree-copy-normative-spec-and-cleanup-failure-coverage-01m9cwd0w8tx1dpm8bk97y3jw1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/431
---

## Why

The dependency-copy requirement describes link containment in its scenarios but needs explicit normative language. The lifecycle tests also leave two outcomes unverified: the diagnostic when staging cleanup fails and the survival of a linked worktree's own target after dependency removal.

## What Changes

- Require copied links to resolve within the copy and reject dangling or escaping source links before worktree creation.
- Verify staging cleanup diagnostics and the original error cause using deterministic filesystem failures.
- Verify that removing copied dependencies preserves the linked worktree's tracked link target.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` makes the isolated dependency copy guarantees explicit.

## Impact

This change covers the active OpenSpec artifacts and worktree lifecycle tests. Existing CLI options and fail-closed behavior remain compatible. The Driver owns local implementation, verification, and the candidate commit. The Supervisor owns independent review and publication.
