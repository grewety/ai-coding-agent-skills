---
metadata_version: 1
artifact: proposal
change: review-runtime-probe-settlement-diagnostics-and-tests-01m9k2zvpd9jmjekxwqkbnqhcn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/700
---

## Why

A Windows CI native help probe failed with a generic settlement message.
The message omitted the supervisor outcome, quiescence and exit status
needed to diagnose the failure.

## What Changes

- Append bounded settlement fields to the existing native probe error.
- Exercise the diagnostic with synthetic results and verify that captured
  child output stays private.
- Synchronize the reviewer skill and orchestration bundle versions across
  their distribution metadata.

## Scope and compatibility

This diagnostic correction uses `skip_specs: true` and preserves process
custody, the descendant grace period and the settlement acceptance condition.
The Driver owns local implementation and verification. The Supervisor owns
independent review and publication.
