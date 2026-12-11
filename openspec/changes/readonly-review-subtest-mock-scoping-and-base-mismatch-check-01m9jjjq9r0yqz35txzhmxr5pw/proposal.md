---
metadata_version: 1
artifact: proposal
change: readonly-review-subtest-mock-scoping-and-base-mismatch-check-01m9jjjq9r0yqz35txzhmxr5pw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/653
---

## Why

A candidate report captured after a sibling merge can describe a different base
from the commit being reviewed. That mismatch surfaced as a coverage limitation
in Wave 83-A. Wave 83-C also found a subtest that used its parent’s mocks and
retirement guidance that singled out Windows unnecessarily.

## What Changes

- Reject a candidate report with a full repository base SHA that differs from
  the resolved review base. Preserve compatibility with reports that omit it.
- Scope the throwing observer and launch mocks to their subtest.
- Clarify when sandboxed Drivers should copy dependencies and verify that failed
  primary dependency inspection preserves the retirement refusal.

## Capabilities

This change uses `skip_specs: true` and preserves the existing
worktree read-only review and retirement contracts.

## Impact

The Driver owns the offline verification and one local candidate commit. The
Supervisor owns independent review and publication.
