---
metadata_version: 1
artifact: proposal
change: readonly-review-observer-throw-test-and-worktree-copy-isolation-01m9jgsq9gt0r5pemk2cjgfqt2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/646
---

## Why

The read-only review runner needs regression coverage for failures in its ancestry observer.
A sandboxed Windows Driver that cannot traverse a dependency junction may install dependencies
in the linked checkout. If the primary dependency directory has also been emptied or removed,
the retirement refusal should explain how to restore it.

## What Changes

- Verify that the exact observer error rejects the review before reviewer launch.
- Extend the existing retirement refusal with recovery guidance when the primary
  dependency directory is missing or empty.
- Verify that retiring an emptied dependency copy preserves the primary checkout's dependencies.

## Impact

The existing worktree dependency and review contracts cover the behavior. This change uses
`skip_specs: true` and keeps the existing dependency modes and create defaults.
