---
metadata_version: 1
artifact: proposal
change: complete-remaining-recursive-tempdir-cleanup-retries-across-all-test-suites-01m9j38x9eqdz4pm031wek89dy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/604
---

## Why

Transient filesystem errors can interrupt recursive removal of test fixtures
and make otherwise passing suites fail, especially on Windows.

## What Changes

- Enable bounded retries at the 31 remaining recursive removal sites across
  20 test suites.
- Preserve each removal's existing force setting and leave single-file
  removals untouched.

## Capabilities

This test-only change uses `skip_specs: true`.
