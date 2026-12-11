---
metadata_version: 1
artifact: proposal
change: readonly-review-rev-list-pathspec-and-windows-quoted-path-edge-cases-01m9j9emw9r0h3zk8j3k5pfcdp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/623
---
## Why

Git can mistake a review range for a path and fail in long Windows worktrees. The OAuth refresh child also loses valid Windows search paths when host entries contain internal quotes or quoted semicolons.

## What Changes

- Terminate Git ancestry ranges with the revision/pathspec separator.
- Parse Windows refresh search paths before canonical containment checks. Preserve literal quotes on POSIX.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` handles deep Windows worktrees and quoted host search paths.

## Impact

The repository review runner, its offline regressions, and the worktree review specification change.
