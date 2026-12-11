---
metadata_version: 1
artifact: proposal
change: pr-watch-remove-dead-eof-code-and-transport-precedence-test-01m9jywjcbq1kck2vkwzkjpsa7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/688
---

## Why

GitHub CLI reports transport EOF in stderr. The PR watch retry classifier
also accepts a synthetic EOF error code that GitHub CLI exits cannot produce.

## What Changes

Remove the unused EOF error-code entry, cover transport retry when the
command error message echoes an HTTP status, and update OpenSpec Delivery
and its bundle to 1.24.14.

## Capabilities

This correction uses `skip_specs: true`.

## Impact

PR watch retains its JSON fields, exact-head matching, and settlement behavior.
The Driver owns local verification and the candidate commit. The Supervisor owns
independent review and GitHub publication.
