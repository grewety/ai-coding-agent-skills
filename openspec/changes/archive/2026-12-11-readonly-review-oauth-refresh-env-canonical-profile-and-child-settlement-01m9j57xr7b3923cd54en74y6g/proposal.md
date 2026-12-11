---
metadata_version: 1
artifact: proposal
change: readonly-review-oauth-refresh-env-canonical-profile-and-child-settlement-01m9j57xr7b3923cd54en74y6g
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/610
---

## Why

Expired host OAuth credentials need a refresh that respects checkout boundaries, works with the host's network configuration, and allows time for the child to exit after cancellation.

## What Changes

- Check the canonical Claude profile path before starting refresh.
- Forward the host runtime, temporary directory, proxy and CA variables needed by the refresh child.
- Kill the child on cancellation and wait for exit or close within a one-second grace period.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review`

## Impact

The default Claude host OAuth refresh and its offline regression tests are affected.
