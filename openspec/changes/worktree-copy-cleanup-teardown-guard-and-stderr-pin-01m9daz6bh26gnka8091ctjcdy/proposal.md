---
metadata_version: 1
artifact: proposal
change: worktree-copy-cleanup-teardown-guard-and-stderr-pin-01m9daz6bh26gnka8091ctjcdy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/456
---
## Why

The Wave 46-B review found that displaced-copy teardown can mask an assertion failure and that the regular-file retirement test accepts a broader diagnostic than intended.

## What Changes

- Guard explicit displaced-copy teardown and let the fixture retry root cleanup if needed.
- Match the regular-file retirement refusal diagnostic exactly.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` — Strengthen test coverage for opt-in copy retirement.

## Impact

The tests cover existing lifecycle CLI behavior. Issue #456 tracks both review advisories.
