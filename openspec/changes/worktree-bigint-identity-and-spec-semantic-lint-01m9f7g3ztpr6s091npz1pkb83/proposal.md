---
metadata_version: 1
artifact: proposal
change: worktree-bigint-identity-and-spec-semantic-lint-01m9f7g3ztpr6s091npz1pkb83
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/495
---

## Why

Worktree dependency identity checks can lose precision for large filesystem
IDs. OpenSpec archive projection can also accept a replacement requirement
that drops a scenario or changes its meaning.

## What Changes

- Read exact filesystem identities when the worktree lifecycle helper requests
  BigInt stats. Preserve default stats and existing path checks.
- Detect dropped scenarios, inverted cadences, merged literals, and conflated
  fail-closed outcomes in modified requirements before archive.
- Restore the literal GitHub branch ruleset fields in the delivery wiki delta.

## Capabilities

### Modified Capabilities

- `delivery-wiki`

## Impact

The change covers the lifecycle and candidate scripts, their offline tests,
and the delivery wiki delta. The Driver is authorized to verify and commit
locally. The Supervisor owns independent review and subsequent delivery.
