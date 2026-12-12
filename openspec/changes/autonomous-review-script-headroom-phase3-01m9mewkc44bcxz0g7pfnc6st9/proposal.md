---
metadata_version: 1
artifact: proposal
change: autonomous-review-script-headroom-phase3-01m9mewkc44bcxz0g7pfnc6st9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/782
---

## Why

Four reviewer scripts are within 20 bytes of the 40,000-byte cap. Routine maintenance needs more room in each file.

## What Changes

- Consolidate repeated logic within review-spend, review-preflight, review-direct-worktree, and review-inputs. Each script must be smaller than 39,200 bytes.
- Synchronize the reviewer skill at 0.38.15 and its Claude bundle at 1.28.15 across packaging, documentation, and test expectations.

## Impact

Exports, diagnostics, JSON fields, safety checks, execution behavior, and package inventory stay the same. The change declares no spec deltas. The Driver owns local verification and one commit. The Supervisor owns independent review and publication.
