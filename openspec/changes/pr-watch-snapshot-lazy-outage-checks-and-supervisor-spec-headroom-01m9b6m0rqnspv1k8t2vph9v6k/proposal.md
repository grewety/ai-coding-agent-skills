---
metadata_version: 1
artifact: proposal
change: pr-watch-snapshot-lazy-outage-checks-and-supervisor-spec-headroom-01m9b6m0rqnspv1k8t2vph9v6k
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/366
---

## Why

PR snapshots can fetch runner annotations before returning an unresolved thread or running state. The release train supervision spec also sits within 24 bytes of its 34,000-byte headroom threshold.

## What Changes

- Fetch runner-acquisition evidence after ruling out unresolved review threads and active work. Preserve definitive CI failures and exact-head evidence requirements.
- Compact the release train supervision spec to at most 32,800 UTF-8 bytes after archive. Preserve requirements, scenarios and fail-closed clauses.
- Update the Supervisor to 1.11.4 and the delivery-operations bundle to 1.16.6.

## Capabilities

### Modified Capabilities

- `pr-watch-snapshot` adds lazy annotation reads and clarifies aggregate matching and state precedence.
- `release-train-supervision` condenses existing requirements and scenarios while preserving their behavior.

## Impact

The Driver owns local implementation, targeted verification and the review-ready handover. The Supervisor owns independent review and publication. CI scheduling and its associated contracts are outside this change.
