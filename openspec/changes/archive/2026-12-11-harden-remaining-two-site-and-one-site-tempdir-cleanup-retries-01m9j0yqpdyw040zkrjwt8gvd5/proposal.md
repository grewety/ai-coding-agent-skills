---
metadata_version: 1
artifact: proposal
change: harden-remaining-two-site-and-one-site-tempdir-cleanup-retries-01m9j0yqpdyw040zkrjwt8gvd5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/597
---

## Why

Recursive fixture teardown can fail intermittently on macOS APFS and Windows when the filesystem returns `ENOTEMPTY`, `EBUSY`, or `EPERM`.

## What Changes

- Apply the established cleanup retry options at 28 fixture teardown sites across the 20 assigned suites.
- Preserve each call's existing `force` behavior, single-file removals, and standalone suite execution.

## Capabilities

This test-only change uses `skip_specs: true`.

## Impact

Only the assigned test suites change. Successful cleanup has no retry delay.
