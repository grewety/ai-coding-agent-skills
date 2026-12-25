---
metadata_version: 1
artifact: proposal
change: trusted-host-path-upg-support-01map8q13n415qcp5953w5dm25
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1006
---

## Why

Codex installed with umask 002 can be rejected despite having no other writer. This blocks local reviewer discovery.

## What Changes

Allow user-owned group writes behind a private directory or with verified sole membership. Preserve owner checks, sticky directory handling, symlink validation and Windows ACL policy.

## Capabilities

### Modified Capabilities

- `openspec-integration` — POSIX executable discovery.

## Impact

Both packages share discovery code. The Driver may test and commit locally. Issue creation, publication, profile edits, host permission changes and changes to pin validation are excluded.
