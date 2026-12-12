---
metadata_version: 1
artifact: proposal
change: worktree-retire-win-retry-and-metadata-error-guard-01m9n4gdrfc05zjjv6725h2kef
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/827
---

## Why

On Windows a temporary file lock can leave a worktree directory behind after Git drops its registration. Starting retirement again then fails the ownership check. Separately, a metadata reader that rejects with null can hide the original failure behind a TypeError.

## What Changes

- Retry transient removal failures within the verified retirement call and delete the branch only after cleanup succeeds.
- Qualify metadata read failures with the artifact path and preserve the original thrown value.

## Capabilities

These fixes preserve the current retirement and validation contracts. No specification changes are required.

## Impact

Only the two repository scripts and their fixture tests change. No installed skills, publication workflows or CLI flags change.
