---
metadata_version: 1
artifact: proposal
change: readonly-review-env-containment-quoted-path-and-base-ancestor-diagnostics-01m9j727dmnz2s51gw5fc93jks
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/617
---

## Why

Host OAuth refresh needs to exclude paths that resolve inside the review checkout or its Git metadata and preserve valid quoted Windows search paths. When the selected review commits diverge, operators need to know which argument to correct.

## What Changes

- Apply the existing canonical path filter to the five host home, application data and system root variables.
- Normalize matched quotes on Windows `PATH` entries before filtering.
- Validate the injected refresh callback and identify ancestry mismatches in the selected review range.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review`

## Impact

The repository runner and its offline tests change. Existing refresh restrictions and checkout verification remain in effect. The Driver is authorized to verify and commit locally. The Supervisor owns independent review and publication.
