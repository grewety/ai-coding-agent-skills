---
metadata_version: 1
artifact: design
change: worktree-copy-normative-spec-and-cleanup-failure-coverage-01m9cwd0w8tx1dpm8bk97y3jw1
---

## Context

Copy mode preflights source links, copies into a temporary staging directory, and publishes the local dependency directory after copying succeeds. Retirement removes contained links and their copied dependency directory before asking Git to remove the worktree.

## Decisions

- Update the isolated dependency requirement body and preserve all current scenarios.
- Inject synchronous copy and cleanup errors in the test. Assert that the public function reports the staging path and both failures, preserves the original copy error in the cause chain, and identifies the worktree and branch.
- Observe the linked worktree's tracked witness immediately after real dependency removal. Let Git finish the normal retirement sequence.

## Verification

Run the lifecycle tests, strict OpenSpec validation, metadata validation with issue readiness, the distribution build, and the candidate gate against the brief's base.
