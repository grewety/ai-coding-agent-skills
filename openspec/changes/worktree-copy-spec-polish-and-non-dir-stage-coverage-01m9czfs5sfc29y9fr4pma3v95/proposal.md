---
metadata_version: 1
artifact: proposal
change: worktree-copy-spec-polish-and-non-dir-stage-coverage-01m9czfs5sfc29y9fr4pma3v95
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/436
---
## Why

The Wave 42-B review found ambiguous wording in the isolated dependency requirement, an uncovered staging cleanup guard, and a test that inferred the staging path from the package fixture’s depth.

## What Changes

- Clarify the lifecycle CLI’s copy-mode options and retirement witness while preserving the explicit link containment requirements and all eight scenarios.
- Exercise failed-copy cleanup when a regular file occupies the staging path and verify that the error identifies the staging path, guard failure, created worktree and branch, and original cause.
- Discover the staging entry directly in the linked worktree so the cleanup tests can accommodate changes to the dependency fixture layout.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` — Clarify the isolated worktree dependency requirement.

## Impact

The change affects the capability delta and lifecycle tests. The CLI’s runtime behavior stays the same.
