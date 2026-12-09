---
metadata_version: 1
artifact: proposal
change: portfolio-scheduler-budgets-circuit-breakers-and-refinery-01m9e49ae4mkmd3ep3x2fm1gq2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/475
---

## Why

Independent repositories need a shared dispatch view. Saturated budgets, repeated failures and concurrent integration on one repository need local controls that leave healthy repositories available.

## What Changes

- Add an opt-in portfolio planner, private budget and circuit ledgers, and explicit ledger commands.
- Add a per-repository Refinery checklist bound to Git and operator-provided verification evidence.
- Ship the runtime through the existing wiki bootstrap and delivery operations package.

## Capabilities

### Modified Capabilities

- `delivery-wiki` adds advisory cross-project planning and private records.
- `release-train-supervision` adds serialized per-repository integration.

## Impact

Wiki and Supervisor packages, starter ownership, npm CLI routing, and offline verification. Existing phase grants and single-project planning remain in force.
