---
metadata_version: 1
artifact: tasks
change: shadow-store-wave-recap-and-orphan-check-01may0p06bty8bfpzdbamx55gt
---

# Tasks

## 1. Deliver reliable shadow-store auditing

- [x] 1.1 After accepted charter review, exact approval and separate bounded local grant, implement clean vault HEAD projection for shadow drift requests, findings, all-specs and retirement; preserve existing store protections. Keep preview and `--findings` on the same clean vault `HEAD`; run `--write-recap` and `--write-briefs` together or commit them before a subsequent audit, and document this in `docs/delivery-operations.md`. Recognize shadow stores from vault `openspec/specs/` or `openspec/changes/archive/` when checkout `openspec/` is absent and the store is not external. Exempt shadow OpenSpec Markdown only from orphan warnings, retaining hygiene and link failures. Reconcile the Later-only issue-intake scenario. Add nested regressions in `retirementFixture` and `testWaveScopes`, including request identity changing after a new vault commit and archived-only retirement evidence, without changing top-level fixture titles or shard manifests. Update the runtime provenance release reference from 1.39.15 to 1.39.16. Synchronize wiki and CLI 1.39.16, bundle 1.49.23 and all scoped companions. Keep `wiki-overlap.mjs` and `wiki-wave-recap.mjs` strictly below the 46,000-byte `scriptWarnBytes` threshold with zero new `headroomAlerts`; verify README and other script headroom, run the Goal Contract gates, and obtain independent exact-candidate review. Promote the current spec only through authorized archive.

Stop at local finish readiness or on material drift, uncertain custody, failed gates or exhausted authority. Publication and integration require separate finish authority.
