---
metadata_version: 1
artifact: proposal
change: test-shard-test-eager-span-validation-and-placement-wording-01m9k5vy0tfdg09v6c8f732zk1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/708
---

## Why

The shard tests validate calibration spans as callers iterate, so a caller
that stops early can leave later entries unchecked. The exclusion diagnostic
also needs to say that the file should run outside shard 4/6.

## What Changes

- Validate the complete calibration inventory and every span entry before
  returning the entries.
- Restore the placement wording for the shard 4/6 exclusion and preserve
  the membership checks.

## Capabilities

This test-only change uses `skip_specs: true`.

## Impact

Scope is limited to the shard test suite and these artifacts. Preserve all
75 test files, the existing assertions, and the runner's layout and timing
behavior. The Driver owns local verification and one commit. The Supervisor
owns independent review and publication.
