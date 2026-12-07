---
metadata_version: 1
artifact: design
change: clean-wiki-primary-checkout-and-atomic-brief-commits-01m951sw7r9x9ak67yhvdgh89b
---

## Context

The wiki already serializes local transitions and uses byte snapshots and claim custody gates. Supervisor records and verification fixtures already enforce private directory custody.

## Goals / Non-Goals

Keep both primary checkouts available for parallel work. Preserve legacy shipment syntax, claim custody and comparison guards. Keep telemetry observational and contained in private records. Publication and changes to production ACL acceptance are out of scope.

## Decisions

- Preflight exact transition paths and run strict wiki validation before committing them. Restore operation-owned writes on failure when their identity still matches.
- Preserve the shipment SHA form of `--commit`; accept `--shipped-commit` with the boolean `--commit` for local wiki commits.
- Use the existing record custody and atomic publication implementation in the independently packaged wiki runtime.
- Resolve Git primary and linked checkouts from Git registration and verify primary status before selecting new wave work.

## Risks / Trade-offs

- A failed local shipment can leave publication-pending claim custody. Preserve that state and require reconciliation.
- Stale registrations or inaccessible primary status block startup until the operator repairs the reported checkout.
