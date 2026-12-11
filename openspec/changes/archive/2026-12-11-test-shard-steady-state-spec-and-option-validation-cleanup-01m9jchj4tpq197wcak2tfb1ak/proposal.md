---
metadata_version: 1
artifact: proposal
change: test-shard-steady-state-spec-and-option-validation-cleanup-01m9jchj4tpq197wcak2tfb1ak
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/632
---

## Why

The Blacksmith Windows spec and tests still describe a completed migration. Malformed caller hotspot rules also produce generic errors or go unnoticed.

## What Changes

- Specify and assert the current pinned placements and describe when replay seeds apply.
- Reject malformed hotspot options and shorten the scheduling spec while preserving its scenarios and invariants.
- Preserve all four native layouts, the 75-file inventory and both replay ceilings. This change covers local implementation and verification. The Supervisor owns review and publication.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs pinned placements and caller hotspot validation.

## Impact

Only callers passing malformed hotspot options see a behavior change.
