---
metadata_version: 1
artifact: proposal
change: cli-help-guard-and-review-parity-coverage-01m9c031p2bezdr4pfnr8mwpgb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/391
---
## Why

Worktree lifecycle help can fail when the command includes an option from the other action. The review and Pages parity suites need focused coverage for the post-review ancestry check and the default per-file read limit.

## What Changes

- Handle explicit action help before strict validation, up to the option terminator.
- Verify that the review runner withholds a verdict when the pinned base is no longer an ancestor after the reviewer returns.
- Verify the Pages parity API forwards its default 100 MiB limit to the reader.

## Capabilities

- `worktree-readonly-review`

## Impact

The Driver prepares the local candidate and handover. The Supervisor owns independent review and publication. Review runner and Pages parity implementation changes are out of scope.
