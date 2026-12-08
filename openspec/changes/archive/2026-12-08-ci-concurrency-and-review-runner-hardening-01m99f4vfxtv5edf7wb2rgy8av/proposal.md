---
metadata_version: 1
artifact: proposal
change: ci-concurrency-and-review-runner-hardening-01m99f4vfxtv5edf7wb2rgy8av
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/291
---

## Why

Superseded main verification consumes runners needed by newer changes. The four Windows jobs have uneven elapsed times, and the local candidate gate misses documentation regressions detected in CI. The repository review runner also treats unrelated ref updates as worktree changes and cannot follow up on approved reviews with advisory findings.

## What Changes

- Cancel superseded verification per ref and recalibrate Windows test-file weights from Wave 15 aggregates.
- Check operations version pins and selected documentation and workflow contracts in the local candidate gate.
- Scope review integrity to the reviewed checkout and pinned base, allow explicitly selected Claude OAuth, and carry advisory low findings from an approved prior review into delta prompts.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs verification cancellation and Windows scheduling.
- `delivery-preflight-automation` adds read-only candidate checks.
- `worktree-readonly-review` hardens checkout integrity, authentication, and delta verdict handling.

## Impact

Scope is limited to the verification workflow, repository scripts, focused tests and this OpenSpec change. The full verification inventory, least-privilege CI settings and isolated reviewer authentication remain supported. The Driver owns local implementation and commits. The Supervisor owns independent review and publication.
