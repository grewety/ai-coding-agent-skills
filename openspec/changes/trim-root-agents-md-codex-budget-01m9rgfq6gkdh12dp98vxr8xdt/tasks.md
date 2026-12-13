---
metadata_version: 1
artifact: tasks
change: trim-root-agents-md-codex-budget-01m9rgfq6gkdh12dp98vxr8xdt
---

## 1. Local outcome

- [x] 1.1 Deliver root `AGENTS.md` at or below 30,000 UTF-8 bytes with all obligations intact, enforce the specified warning and failure boundaries in candidate preflight, and obtain passing offline gates and independent acceptance of the exact local candidate.

## Scope

Root `AGENTS.md`, `scripts/check-candidate-contracts.mjs`, `tests/check-candidate.test.mjs` and `tests/documentation.test.mjs`. Touch `scripts/check-candidate.mjs` only if necessary to surface the specified results.

## Hard Invariants

Retain all eight markers, pins, Verification commands and Child DOX Index links verbatim. Keep both final sections intact and preserve every security, governance and tested contract. Preserve existing fixtures and other checks. Prove missing-root compatibility, multibyte boundary behavior at 30,719, 30,720, 32,768 and 32,769 bytes, warning propagation and candidate failure.

## Exclusions

No package, version, custody, host setting or current spec changes. No network-dependent tests, publication or integration.

## Gates

Run the proposal's ordered gate commands for the four affected suites, build, strict OpenSpec validation, issue metadata and full local candidate preflight against `origin/main`. Compare the root with the integrated parent and verify the 30,000-byte target separately.

## Authority

Step A ends at one validated draft commit and private handover. Implementation requires accepted charter review, exact approval and a separate bounded grant. Only the Driver may update the checkbox after exact-candidate acceptance. Stop on scope or policy drift, missing evidence, exhausted budgets or local finish readiness.
