---
metadata_version: 1
artifact: proposal
change: wave-drift-6b7ec6a273727646c4b6-01matcr2000j87nbxg77xxxw8w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1080
---

## Why

The framework-feedback handoff spec limits the message to relative brief paths and the strict wiki-check result. The Herdr guide also requires the uncommitted custody status and permits a non-private worktree identifier, so the current spec gives reviewers a narrower contract than the one the Supervisor follows.

## What Changes

- Require the status `uncommitted, awaiting upstream custody` in the Herdr handoff and in the wave record when briefs remain unnotified.
- Permit a non-private linked vault worktree label or branch name in either record and explicitly exclude machine-local paths and usernames from both.
- Preserve the informational handoff, the existing notification grant and target selection, and nonblocking continuation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision` defines which evidence the live Herdr handoff and the unnotified record carry.

## Impact

The planned change is a single capability delta compatible with the existing Herdr guide and test. Runtime changes, skill packaging, direct edits to the current spec, and the wiki-delivery-sync sibling are outside this plan. Phase 1 ends at an uncommitted plan for Supervisor charter review. Any further execution requires the matching decision and grant, and protected publication requires separate finish authority.
