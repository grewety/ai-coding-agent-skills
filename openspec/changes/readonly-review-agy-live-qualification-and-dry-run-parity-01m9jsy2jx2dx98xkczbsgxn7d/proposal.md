---
metadata_version: 1
artifact: proposal
change: readonly-review-agy-live-qualification-and-dry-run-parity-01m9jsy2jx2dx98xkczbsgxn7d
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/672
---

## Why

The supervised Windows AgY review timed out while a standalone invocation
completed. The runner omitted host runtime variables and used a tool
permission mode that could request interactive approval. Dry runs also omitted
the committed diff for the direct host review routes.

## What Changes

- Forward allowlisted AgY host settings after checking environment paths
  against the checkout and both Git metadata directories.
- Use strict headless permissions with the existing read-only tools and
  sandboxed plan mode.
- Generate identical live and dry-run prompts for host AgY and direct Windows
  Claude, including the exact committed candidate diff.

## Impact

The repository review runner and its existing fixture suite change. The
current OpenSpec describes the behavior this change implements.
