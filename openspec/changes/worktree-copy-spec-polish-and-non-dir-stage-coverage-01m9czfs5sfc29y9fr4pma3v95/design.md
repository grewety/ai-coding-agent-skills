---
metadata_version: 1
artifact: design
change: worktree-copy-spec-polish-and-non-dir-stage-coverage-01m9czfs5sfc29y9fr4pma3v95
---
## Context

The lifecycle CLI creates dependency staging directly in the linked worktree. If copying fails, it checks that the staging entry is a directory before removing it and reports any cleanup error while retaining the original copy failure as its cause.

## Goals / Non-Goals

- Clarify the copy-mode and retirement requirements while preserving the existing scenarios.
- Verify the non-directory guard and the preserved copy failure with a deterministic fixture.
- Keep runtime code outside this change.

## Decisions

- Replace only the isolated dependency requirement’s prose in a `MODIFIED` delta and carry over its eight scenarios verbatim.
- Locate the single staging entry directly in the worktree during the injected copy failure. This keeps both cleanup tests independent of the package fixture’s nesting depth.
- In the new test, move the staging directory aside and place a regular file at its former path before throwing the copy error. Assert that the guard leaves the file intact and that the outer error retains the worktree and branch context and the original cause.

## Risks / Trade-offs

- The test intercepts the copy in the current process to control the order of events. It restores the filesystem mock before fixture cleanup.
