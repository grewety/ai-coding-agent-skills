---
metadata_version: 1
artifact: proposal
change: posix-herdr-core-session-support-01map3nrprjes7vycr18jc0jvq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/999
---

## Why

POSIX Core terminals cannot be inspected or selected for isolated work without a standalone daemon.

## What Changes

Support explicit Core inspection on Linux/WSL2 and macOS and separately pinned Linux Codex launches. Preserve Windows and standalone behavior, isolated review and private prompts. No remote writes, installed profile changes or lifecycle qualification. Issue creation awaits separate finish authority.

## Capabilities

### Modified Capabilities

- `openspec-integration` — bind Core transport separately from worker authority.

## Impact

Reviewer scripts, offline tests, adapter guidance and version companions. Local implementation and commits only.
