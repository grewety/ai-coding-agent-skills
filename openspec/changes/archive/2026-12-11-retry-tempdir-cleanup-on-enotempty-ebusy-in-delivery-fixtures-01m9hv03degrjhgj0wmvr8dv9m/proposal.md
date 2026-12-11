---
metadata_version: 1
artifact: proposal
change: retry-tempdir-cleanup-on-enotempty-ebusy-in-delivery-fixtures-01m9hv03degrjhgj0wmvr8dv9m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/575
---

## Why

The Wave 72 macOS check for PR #571 failed during fixture teardown when removal
of a test vault's `.git/objects/pack` directory returned `ENOTEMPTY`. Git
processes finishing near teardown can also cause transient `EBUSY` and
`EPERM` errors on Windows or macOS.

## What Changes

- Share retrying scratch-directory cleanup across the delivery operations
  fixture and the Supervisor suite's direct temporary-directory hooks.
- Verify removal of a nested Git-like tree and the native retry options in the
  existing Supervisor test file.

## Capabilities

This change is limited to test fixtures and uses `skip_specs: true`. The
Driver owns implementation, local verification, and the local commit.
The Supervisor owns independent review and publication.
