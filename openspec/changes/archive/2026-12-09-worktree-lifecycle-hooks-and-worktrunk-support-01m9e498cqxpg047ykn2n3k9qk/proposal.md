---
metadata_version: 1
artifact: proposal
change: worktree-lifecycle-hooks-and-worktrunk-support-01m9e498cqxpg047ykn2n3k9qk
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/472
---

## Why

Projects need the same setup, verification and preservation checks across worktree managers and Driver sessions.

## What Changes

- Add four opt-in worktree lifecycle stages with one JSON configuration and a portable environment.
- Discover Worktrunk and its optional Herdr plugin offline and document the adapter bindings.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` adds explicit lifecycle hook execution.
- `delivery-wiki` extends the version 1 environment inventory.

## Impact

The lifecycle CLI, wiki environment probe, optional workspace guidance and delivery operations distributions gain the new support.
