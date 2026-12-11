---
metadata_version: 1
artifact: proposal
change: readonly-review-agy-live-qualification-and-dry-run-parity-01m9jsy2jx2dx98xkczbsgxn7d
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/672
---

## Why

The supervised Windows AgY review timed out because the runner omitted host
`APPDATA`, `LOCALAPPDATA`, `TEMP`, and `TMP`. Live qualification observed
settlement in 17 seconds after the runner forwarded those variables. The same
qualification found that AgY 1.5.25 in `strict` mode denied headless
`read_file` calls even with an explicit allowlist. Dry runs also omitted the
committed diff for the direct host review routes.

## What Changes

- Forward allowlisted AgY host settings after checking environment paths
  against the checkout and both Git metadata directories.
- Use `request-review` with an explicit read-only tool allowlist and sandboxed
  plan mode so AgY can read the prompt and checkout files in headless mode.
- Report denied actions and empty AgY responses as review failures.
- Generate identical live and dry-run prompts for host AgY and direct Windows
  Claude, including the exact committed candidate diff. Enforce the same
  clean-worktree guard for both live runs and `--host-auth --dry-run`.

## Impact

The repository review runner and its existing fixture suite change. The
current OpenSpec describes the behavior this change implements.
