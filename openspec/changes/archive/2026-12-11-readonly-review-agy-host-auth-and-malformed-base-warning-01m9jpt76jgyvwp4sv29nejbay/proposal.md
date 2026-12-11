---
metadata_version: 1
artifact: proposal
change: readonly-review-agy-host-auth-and-malformed-base-warning-01m9jpt76jgyvwp4sv29nejbay
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/666
---

## Why

The read-only review runner needs a way to use an existing Antigravity login.
Candidate reports with malformed base commit IDs can also bypass base parity.

## What Changes

- Allow explicit host authentication for AgY with a session-only read-only policy.
- Require every non-empty repository base string in a candidate report to be
  a full commit ID matching the resolved review base.

## Capabilities

Update `worktree-readonly-review` with the host AgY containment and candidate
report base parity requirements.

## Impact

The repository runner and its existing fixture suite change. Existing Claude
OAuth and isolated review routes retain their behavior. The Driver is authorized
to verify and commit the local candidate. The Supervisor owns live review and
publication.
