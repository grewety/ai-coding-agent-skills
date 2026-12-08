---
metadata_version: 1
artifact: proposal
change: ci-mac2-win1-balance-and-review-runner-ergonomics-01m9a1qs57t354zjc54tdbdm4z
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/316
---

## Why

PR #313's macOS and Windows jobs took markedly different times across shards. The review runner also rejects low-only fresh approvals and requires a Codex sandbox for Claude OAuth on Windows. The finish-credit suite needs a deterministic assertion for a reader that opens the journal after a reservation is published.

## What Changes

- Recalibrate macOS and Windows shard weights from PR #313 with complete and deterministic file assignments.
- Add review CLI help, allow low-only approvals in every supported verdict format, and give Windows Claude host OAuth a direct plan-mode transport with the same worktree integrity checks.
- Verify that a reopened finish-credit journal prevents a second reservation while the first is pending.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates weighting evidence and estimated spread.
- `worktree-readonly-review` updates CLI discovery, approval handling and the Windows OAuth transport.
- `openspec-protected-finish` adds deterministic pending-reservation coverage.

## Impact

The driver owns source, OpenSpec artifacts, fast local gates and a local commit. The Supervisor owns independent review and any subsequent publication, hosted verification and archive.
