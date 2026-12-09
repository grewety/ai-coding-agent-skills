---
metadata_version: 1
artifact: proposal
change: worktree-copy-cleanup-file-substitution-and-teardown-coverage-01m9d74nhj85np6fjm7v2tbs9p
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/451
---
## Why

The Wave 45-B review identified a missing regression for a regular file at the copied dependency root and asked for explicit teardown of the copy displaced by the existing linked-root test.

## What Changes

- Verify that opt-in copy retirement refuses a regular file at the worktree dependency root and preserves the file, the worktree, and the primary YAML package witness.
- Remove the displaced dependency copy explicitly during the linked-root test's teardown.
- Add a regular-file rejection scenario to the worktree dependency requirement.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` — Specify regular-file rejection during opt-in copy retirement.

## Impact

The tests cover existing lifecycle CLI behavior. Issue #451 tracks the coverage and teardown. The Driver phase brief authorizes local verification, one local commit, and a private handover. The Supervisor owns independent review and publication.
