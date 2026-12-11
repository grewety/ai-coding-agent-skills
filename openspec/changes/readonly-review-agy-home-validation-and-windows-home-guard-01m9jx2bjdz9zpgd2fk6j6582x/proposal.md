---
metadata_version: 1
artifact: proposal
change: readonly-review-agy-home-validation-and-windows-home-guard-01m9jx2bjdz9zpgd2fk6j6582x
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/679
---

## Why

The host AgY adapter can expose a raw filesystem error for an invalid
profile. On Windows it can also forward an external HOME path that does not
name an existing directory.

## What Changes

- Report `Invalid AgY host home` for missing or non-directory profiles.
- Forward Windows HOME only when it resolves to an existing external
  directory. Use the validated profile as the fallback.
- Exercise both behaviors with isolated fixtures and the existing mock transport.

## Capabilities

This correction uses `skip_specs: true` and preserves the current worktree
read-only review contracts.

## Impact

Existing valid external Windows HOME paths retain their original spelling.
The Driver owns the local gates and one candidate commit. The Supervisor owns
independent review and GitHub publication. Live client calls are outside this
phase's scope.
