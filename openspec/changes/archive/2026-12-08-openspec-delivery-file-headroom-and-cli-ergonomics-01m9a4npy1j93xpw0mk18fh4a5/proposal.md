---
metadata_version: 1
artifact: proposal
change: openspec-delivery-file-headroom-and-cli-ergonomics-01m9a4npy1j93xpw0mk18fh4a5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/321
---

## Why

The delivery package and two current specs are near their size limits. Three
local commands lack successful help output, and the repository review runner
needs safer Windows launcher argument, path and checkout handling.

## What Changes

- Restore file and byte headroom while retaining package commands, shared
  modules, and specification requirements and scenarios.
- Add local usage output to archive, candidate check and PR snapshot.
- Validate direct Windows Claude arguments before mutation, use extended-length
  paths for the native Python launch and require a clean direct-review checkout.
- Verify locally and hand the exact commit to the Supervisor for review.

## Impact

Affected capabilities are `openspec-integration`, `delivery-wiki`,
`worktree-readonly-review` and `pr-watch-snapshot`. The W21-A CI and native
scheduling paths are outside scope. The Supervisor owns review and publication.
