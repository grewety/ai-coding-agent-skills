---
metadata_version: 1
artifact: proposal
change: backlog-revisit-and-brief-grooming-01mapvqm9fck5nzpxbzf34tvpr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1025
---

## Why

Operators need to see stale scope, released dependencies and possible duplicate work before choosing the next wave. Manual deletion or reordering can leave dangling references or accidentally retire active work.

## What Changes

- Audit the backlog offline and preview the current ranking.
- Guard deletion and dependency edits with identity, reference, revision and wiki checks.
- Add a read-only Supervisor revisit entry point with itemized approval and no automatic dispatch.

## Capabilities

### Modified Capabilities

- `delivery-wiki` owns the audit, safe local edits and compatible starter runtime.
- `release-train-supervision` owns the Backlog Revisit Card and approval boundary.

## Impact

Ship wiki and CLI 1.35.0, Supervisor 1.27.0 and operations bundle 1.43.0 with synchronized documentation and tests. Preserve existing commands and earlier upgrade inventories. Authority covers local implementation, verification and commit only. Exclude live vault changes, remote writes, publishing and dispatch.
