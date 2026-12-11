---
metadata_version: 1
artifact: proposal
change: retry-recursive-tempdir-cleanup-across-remaining-test-suites-01m9hwye33yceqvmb724mmc73p
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/582
---

## Why

Recursive fixture cleanup can encounter transient filesystem errors on macOS
and Windows. The retry policy already used by the delivery operations
Supervisor fixtures should cover the remaining high-churn teardown sites.

## What Changes

- Use the shared scratch cleanup helper in the delivery operations suite and
  its Wave-Train fixtures.
- Apply the same retry limits to recursive cleanup in the Pages parity,
  CI supply-chain, and implementer sandbox suites.

## Capabilities

This test-only change uses `skip_specs: true`.
