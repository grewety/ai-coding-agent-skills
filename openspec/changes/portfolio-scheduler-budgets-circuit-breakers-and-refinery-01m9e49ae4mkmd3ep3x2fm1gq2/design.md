---
metadata_version: 1
artifact: design
change: portfolio-scheduler-budgets-circuit-breakers-and-refinery-01m9e49ae4mkmd3ep3x2fm1gq2
---

## Context

The existing planner verifies brief identity, dependencies, custody and shared paths within one project. Portfolio planning needs to reuse those observations across registered repositories.

## Goals / Non-Goals

- Keep portfolio planning advisory, local and read-only.
- Isolate invalid records and quarantine within their repository.
- Serialize integration and bind each checklist item to the exact Git identity.
- Preserve existing dispatch, protected merge and publication authority.

## Decisions

- Keep separate budget and circuit records in an owner-private root outside Git. Validate every event before using a ledger and serialize updates to avoid losing concurrent writes.
- Rank eligible briefs by urgency, improvement track and numeric priority, then prefer repositories served least recently. Reuse pairwise checks for candidates in the same repository.
- Key Refinery custody by the canonical Git origin. Use a unique claim token and ordered evidence. The adopter runs its authorized fetch, rebase, verification and protected merge, then records exact-head evidence.

## Risks / Trade-offs

- A damaged ledger blocks its project until the operator reconciles the private record.
- A pending Refinery claim stays held across interruptions. Resume the same claim after reconciling Git and verification evidence.
