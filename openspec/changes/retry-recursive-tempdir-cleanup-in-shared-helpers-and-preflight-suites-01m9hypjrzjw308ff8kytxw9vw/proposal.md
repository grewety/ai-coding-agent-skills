---
metadata_version: 1
artifact: proposal
change: retry-recursive-tempdir-cleanup-in-shared-helpers-and-preflight-suites-01m9hypjrzjw308ff8kytxw9vw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/590
---

## Why

Recursive fixture teardown on macOS and Windows can fail intermittently
when the filesystem returns `ENOTEMPTY`, `EBUSY`, or `EPERM`. Extend the
retry policy used in #575 and #582 to the six files in this change.

## What Changes

- Retry recursive teardown in the Git fixture template, delivery runtime
  setup, implementer runtime fixtures, and test shard helpers.
- Apply the same policy within the delivery preflight and Herdr lifecycle
  watch suites, using options local to each suite.
- Preserve existing force settings, single-file removals, and native
  test scheduling. The Driver owns local implementation and verification.
  The Supervisor owns independent review and publication.

## Capabilities

This test-only change uses `skip_specs: true`.
