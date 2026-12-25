---
metadata_version: 1
artifact: proposal
change: harden-readfile-containment-982-01maphvagq2snntprzqqb07s0w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/982
---

## Why

Issue #982 identifies two paths where a directory or Git configuration can be replaced before use. A redirected sync can leave a claim undurable, and an unsafe config read can block or exhaust memory.

## What Changes

Verify directory identity before syncing Wave-Train records and bound the reviewer’s Git configuration hash to a stable regular file of at most 1 MiB.

## Capabilities

### Modified Capabilities

- `release-train-supervision` — verify the directory used for durable claims and constrain review input reads.

## Impact

Update both skills, their bundles, version references and offline tests. Keep record helpers, installed profiles, remote state and scanner findings unchanged.
