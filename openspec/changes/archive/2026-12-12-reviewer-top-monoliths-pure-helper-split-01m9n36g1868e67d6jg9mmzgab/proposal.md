---
metadata_version: 1
artifact: proposal
change: reviewer-top-monoliths-pure-helper-split-01m9n36g1868e67d6jg9mmzgab
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/823
---

## Why

Three reviewer scripts exceed 40,000 bytes. Extracting independent checks restores room for maintenance while reserving the last package slot.

## What Changes

- Extract worktree evidence checks, reservation accounting and runtime validation behind compatible exports.
- Test success and rejection paths and update reviewer and plugin versions.

## Impact

Only the reviewer package, its distribution records, documentation and tests change. Public behavior and current specifications stay unchanged.
