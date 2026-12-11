---
metadata_version: 1
artifact: proposal
change: delivery-preflight-fake-clock-and-three-site-tempdir-cleanup-retries-01m9j0yqm32apqsx4a3ebsqgw3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/596
---

## Why

The delivery preflight regression test for an incomplete check-run rollup
waits two real seconds to reach its simulated deadline. Recursive fixture
cleanup in nine suites can also fail intermittently when a filesystem keeps
temporary files or directories busy.

## What Changes

- Use a fake clock to exercise deadline exhaustion in the legacy-only rollup test.
- Enable bounded retries at 27 directory cleanup sites across nine suites.
- Preserve existing force settings and leave single-file removals untouched.

## Capabilities

This test-only change uses `skip_specs: true`.
