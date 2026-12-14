---
metadata_version: 1
artifact: proposal
change: harden-review-file-read-bounds-01m9vb0dnrnhh281c9paet5y5h
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/951
---

## Why

Git metadata can redirect a review cache probe through a link or exhaust memory before the probe decides whether to reuse results.

## What Changes

Bound store and diff metadata reads, validate file identity and exercise both cache decisions. Update reviewer and bundle pins.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` requires bounded regular files for Git metadata.

## Impact

Only local reviewer cache eligibility and its distribution companions change.
