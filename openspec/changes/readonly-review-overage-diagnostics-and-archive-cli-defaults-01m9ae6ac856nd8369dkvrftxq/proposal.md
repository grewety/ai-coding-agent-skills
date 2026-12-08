---
metadata_version: 1
artifact: proposal
change: readonly-review-overage-diagnostics-and-archive-cli-defaults-01m9ae6ac856nd8369dkvrftxq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/330
---

## Why

Claude can move to allowed overage during a successful review. Candidate checks also miss cumulative spec growth and stale test commands in active guides. Archive requires an explicit checkout path even when invoked from its root.

## What Changes

- Recognize an explicit overage transition and report safe protocol metadata on rejected events.
- Default the archive checkout path to the current directory.
- Check active documentation test paths and combined archive sizes locally. Accept multiline CI matrix assertions and attribute shard coverage errors to the workflow.
- Leave independent review and publication with the Supervisor.

## Capabilities

### Modified Capabilities

- worktree-readonly-review
- openspec-integration

## Impact

Repository review, archive and candidate-check CLIs and their unit tests.
