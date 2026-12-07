---
metadata_version: 1
artifact: proposal
change: readonly-review-cli-and-archive-automation-01m95pv375eh3s2hk2pnp7bf2e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/264
---
# Proposal

## Why

Independent reviews need a repeatable worktree invocation on Windows and POSIX. Archive closeout needs to preserve promoted requirements and stamp new current specs automatically.

## What Changes

- Add a worktree review entrypoint to the existing Direct-CLI package with explicit client/model selection, read-only execution and structured receipts.
- Detect already-promoted deltas at archive time and stamp identity metadata on newly created current specs.

## Capabilities

### New Capabilities

- `worktree-readonly-review` provides independent review of an exact clean worktree revision.

### Modified Capabilities

- `openspec-protected-finish` gains promotion detection and metadata-aware archive automation.

## Impact

Update both delivery and reviewer packages, versioned distribution metadata, documentation and tests. Preserve existing packet review and protected-finish authority. Local execution covers implementation, tests, build and local commits. Publication and integration require separate authority.

The worktree runner targets Windows and Linux. macOS worktree execution is outside the scope of this change.
