---
metadata_version: 1
artifact: proposal
change: openspec-repo-validators-and-worktree-store-binding-readiness-01m9pt4ff17pcycb4vf605j9cy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/890
---

# Proposal

## Why

OpenSpec 2.4 can silently discard misspelled metadata or overlook misplaced deltas. A linked checkout can also lose its primary checkout's dedicated store selection.

## What Changes

Validate active change metadata and layout, project explicit capability retirement, and carry a checked local store binding through linked checkout creation and retirement.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-preflight-and-parity` covers active metadata, nested specs and retirement.
- `native-delivery-portability` covers dedicated store isolation in linked worktrees.

## Impact

Only the repository metadata validator, projector, lifecycle script and their two offline suites change alongside this plan. Preserve historical archives, spec-driven changes and unbound checkout behavior. The grant covers local verification and commit. Packaged skills, store contents, independent review, publication, integration and archive are outside this phase.
