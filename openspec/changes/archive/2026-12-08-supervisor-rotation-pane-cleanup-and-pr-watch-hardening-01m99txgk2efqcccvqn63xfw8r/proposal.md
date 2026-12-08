---
metadata_version: 1
artifact: proposal
change: supervisor-rotation-pane-cleanup-and-pr-watch-hardening-01m99txgk2efqcccvqn63xfw8r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/304
---

GitHub Issue: #304

## Why

Old Supervisor panes accumulate across wave rotations. Unpublished sibling
candidates can also trigger avoidable CI runs if first published behind the
target. A single GitHub readback race can interrupt an otherwise usable PR snapshot.

## What Changes

- Document verified Supervisor pane retirement, the pre-push update for sibling
  candidates, and the targeted Driver gate boundary.
- Accept optional `--json` and retry the read-only PR snapshot once on transient
  head or classification drift.
- Compact the Supervisor entrypoint and update the operations distribution pins.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-watch-snapshot` adds CLI compatibility and a bounded retry for transient drift.
- `path-containment-and-self-improvement` adds the Wave-Train rotation and speed
  procedures derived from operational retrospectives.

## Impact

Supervisor guidance and its standalone CLI change. No terminal adapter is
newly qualified. Driver gates and protected publication continue to follow
the adopting project's verified authority.
