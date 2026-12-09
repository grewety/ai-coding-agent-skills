---
metadata_version: 1
artifact: design
change: worktree-copy-cleanup-teardown-guard-and-stderr-pin-01m9daz6bh26gnka8091ctjcdy
---
## Context

The linked-root test displaces the original dependency copy inside the fixture root. A transient teardown error in its `finally` block can replace an assertion failure.

## Decisions

- Attempt recursive, forced removal of the displaced copy in `finally`. If removal throws, let the fixture's `t.after` hook retry as part of root cleanup.
- Match the complete regular-file refusal message in the JSON stderr payload, including `is not a symlink or junction`.
- Carry the current isolated worktree dependencies requirement and its nine scenarios verbatim into the delta.
