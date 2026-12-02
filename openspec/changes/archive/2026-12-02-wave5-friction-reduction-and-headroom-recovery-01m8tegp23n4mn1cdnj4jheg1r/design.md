---
metadata_version: 1
artifact: design
change: wave5-friction-reduction-and-headroom-recovery-01m8tegp23n4mn1cdnj4jheg1r
---
# Design

## Context
The delivery package has 50 files and its guard is 54,860 bytes. The paired planning and low-touch modules currently match. The existing watcher already accepts `--settle-all`, but selects named required checks and returns early for unresolved threads; its observation and reporting need careful extension. Both current capability specs are below the 45,000-byte limit.

## Goals / Non-Goals
Meet the Goal Contract and its explicit boundaries. Preserve the existing review, Git custody and finish authority protocols.

## Decisions
- Consolidate at least four small internal files into existing suitable modules, updating imports and package inventory references. Move cohesive guard logic into an existing module where dependency direction permits, retaining its exports and all checks. Verify exact size and behavior; do not shrink by removing validation. Alternatives that add new files or simply raise limits fail the headroom goal.
- Extend the existing admission checker using the same runtime and ledger identity functions; validate inputs and budgets before an exclusive private write, then run the ordinary check. Fail closed and retain existing admission custody. A separate generator requiring hand-edited JSON retains the observed friction.
- Extend `--settle-all` and its paginated exact-head check inventory to include all active runs, while preserving default required-check completion and duplicate identity checks, failure distinctions, timeout and head-change stops. Report merge state and thread observations. Do not equate settlement with successful checks or merge authority.
- Stamp only newly promoted missing frontmatter with path-derived capability identity, before metadata validation; reject malformed or conflicting existing headers and unsafe paths. Retain the normal promotion, gate and archive custody checks. Blindly overwriting headers could conceal invalid metadata.
- Cover behavioral regressions and size counts with focused synthetic tests, then run repository gates and synchronize portable docs and package versions. No sibling-owned path is included.

## Risks / Trade-offs
- Refactoring security-sensitive guard logic may change custody → preserve exports and checks and run existing regression suites.
- Missing or ambiguous check runs may appear settled → require complete inventory and fail closed.
- Large capability specs may exceed the size ceiling after promotion → measure resulting specs as a gate.
- The Supervisor independently verified issue #165 against the repository and change.

## Migration Plan
No data migration or profile writes. Ship portable package changes through the separately authorized delivery route; revert the change if regression evidence requires rollback.
