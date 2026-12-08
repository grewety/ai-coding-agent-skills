---
metadata_version: 1
artifact: proposal
change: safe-worktree-lifecycle-and-archive-cli-01m993ak9078zcwerad7ba3rhc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/292
---

## Why

Linked worktree cleanup needs to protect shared dependencies on Windows and POSIX. Native OpenSpec archive can also promote a capability without the frontmatter required by this repository.

## What Changes

- Add repository-level CLIs for linked worktree creation and retirement and for OpenSpec archive validation and repair.
- Verify both CLIs against isolated Git fixtures, including native Windows junctions.
- Keep publication and integration under the existing protected finish authority.

## Capabilities

### Modified Capabilities

- `openspec-protected-finish`: Safe linked worktree lifecycle and validated archive output.

## Impact

The helpers are opt-in repository scripts. Existing delivery commands and distributed skill packages retain their current entry points. This change authorizes local implementation and verification only.
