---
metadata_version: 1
artifact: proposal
change: worktree-copy-witness-cleanup-and-dangling-link-coverage-01m9ctcd2mwb8ysgq7mf32wvk8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/426
---

## Why

Copy retirement skips the primary dependency witness, and copy failures can leave operators without enough information to identify the worktree and branch already created. Link containment at the copy and removal boundaries needs direct regression coverage.

## What Changes

- Check the primary YAML package witness before and after copy retirement.
- Clean up failed dependency staging and identify the created worktree and branch.
- Cover dangling links in the source and local copy and document the worktree boundary for retirement.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` defines dependency copy failure handling and retirement checks.

## Impact

The change covers the lifecycle CLI, its focused tests, and the worktree dependency spec delta.
