---
metadata_version: 1
artifact: design
change: low-touch-ledger-and-rebase-hardening-01m8hrnp177pxdch1rj6zchnj9
---
# Design

## Context

The current integrated parent selects propose-to-freeze, separate approval and local grant, exact candidate review, receipt-only proof and low-touch bounded review. Existing delivery policy binds plan and policy revision, and the watcher is exported through evidence-cli. The orchestration package owns review spend; both packages ship matching low-touch policy. See the proposal and capability deltas for behavior.

## Goals / Non-Goals

**Goals:** Preserve independently verifiable authority, spend, lineage and review evidence while permitting the explicitly adopted brief-bound local path and bounded recovery. Keep existing frozen plans and non-adopting projects compatible.

**Non-Goals:** Unattended remote publication, suppression of warnings, changing installed shared profiles, or relaxing exact-head evidence and safeguards.

## Decisions

1. Seal the brief's goal, scope, invariants, non-goals and finite execution/spend ceilings, bind its digest and verified parent policy to the proposal, and compare the frozen contract to it before recording approval and a bounded local grant. Require strict validations and a proposalFreeze-accepted zero-finding charter review, allowing only charter-validated declared deferrals and containment boundaries and no unaccepted coverage limitations. Exact-candidate implementation, PR-fix and closure reviews retain the strict empty coverageLimitations requirement. Continue only in the opted-in mode and stop on any covered post-freeze artifact edit. The alternative of treating a brief as unconditional implementation authority loses the drift check and is rejected.
2. Reserve worst-case `maxBudgetUsd * packets` durably before launch; atomically settle completed entries from valid CLI cost with retained provenance and idempotent replay. If cost is absent retain the reservation; if present but malformed stop and retain it. Separately account for finite framing/transport retries and deterministic Cycle-1 baseline resets on unchanged validated bytes, preserving original cap and process settlement. Treating a failed packet as free or releasing an unverified reservation is unsafe.
3. Derive a versioned, domain-separated digest from canonical covered contract content including proposal, specs, tasks, gates, scope and authority, with unambiguous path and byte encoding. Verify integrated policy provenance separately. Admit a rebase only on unchanged covered bytes and unchanged applicable policy; bind actual candidate, gates, reviews and finish to their exact SHA. Preserve old digest interpretation for existing approvals rather than silently migrating them.
4. During separately authorized finish, admit at most one genuine in-scope logic/custody fix and regression-test cycle, followed by independent review and exact-head gates, within frozen file scope, existing budgets and lineage rules. Escalate scope expansion, weakened safeguards, uncertain classification or false-positive disposition. Resolve duplicate check names with verified run identity, details URL and head; ambiguous associations stop. Blanket automatic disposition is rejected.
5. Add logic to existing modules where feasible: delivery-policy, operator-records, delegated-delivery and review-spend have headroom; wire minimally into delivery-cli and protected-finish. Keep both low-touch-policy copies byte-identical, both packages at most 50 files, and every script at most 65,536 bytes. Include referenced modules as cross-packet attachments in independent review so coverage limitations remain zero. Tests cover positive and negative decisions, cost replay and failures, digest/rebase, review lineage and check identity. Synchronize AGENTS, workflow, runbook, low-touch reference, affected versions and packaging inventories.

## Risks / Trade-offs

- Incorrect brief equivalence or content encoding could inherit authority for changed work → fail closed, bind all covered bytes and provenance, and test changed artifacts and policy.
- Telemetry can be absent or malformed → retain reservation on absence, stop on malformed data, and never infer spend.
- Retry and remediation automation can exceed bounds → durable counters, preflight reservations, settled processes, one-cycle ceiling and negative tests.
- Packaging headroom is narrow → enforce file and script limits and byte-identical shared modules in gates.

## Migration Plan

Adopt prospectively through an integrated parent; existing frozen plans retain their pinned policy and digest. Deliver and independently review implementation and synchronized documentation before integration. Disable the opt-in in a subsequent authorized change to roll back; preserve old ledger and evidence interpretation, and never mutate existing installed profiles as part of migration.
