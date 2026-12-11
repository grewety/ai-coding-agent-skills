---
metadata_version: 1
artifact: proposal
change: pr-watch-http-stderr-precision-and-eof-coverage-01m9jsy2qppp6hqgpks2h4e8t6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/681
---

## Why

PR watch can retry a permanent failure when the command error message echoes
an allowlisted HTTP status. The existing EOF error-code retry path also needs
direct regression coverage.

## What Changes

Read HTTP status codes 499, 502, 503, and 504 from GitHub CLI stderr. Exercise
these diagnostics, command echoes, and the EOF error code in the existing
PR-watch suite. Update the delivery skill and bundle to 1.24.13.

## Capabilities

This correction uses `skip_specs: true`.

## Impact

PR watch retains its JSON fields, exact-head matching, and settlement behavior.
The Driver owns local verification and the candidate commit. The Supervisor owns
independent review and GitHub publication.
