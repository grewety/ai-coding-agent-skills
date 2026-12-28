---
metadata_version: 1
artifact: tasks
change: multi-model-review-cross-critique-round-01maye6m0nh59m0key46h04yd1
---

# Tasks

## 1. Cross-critique delivery

- [ ] 1.1 Deliver the additive opt-in post-Round-1 coordinator using two independently sealed receipts, bounded anonymous critiques, grounded synthesis and Decision Card. Check both-call and one-round admission against existing caps and record standalone bound evidence; preserve the existing two-stage flow, legacy replay and shared policy/spend scripts unchanged. Add deterministic offline coverage and synchronize scoped package, versions and guidance under the design constraints.
- [ ] 1.1c Implement durable per-pair exclusive custody outside the ledger change directory, before an atomic two-invocation, one-packet reservation on the same pinned per-change ledger. Use the verified candidate purpose, distinct derived target, `session` / `secondOpinion` slots, applicable complete caps and existing settlement exports specified in the design; retain unknown-usage holds and bind reservation and settlement identities in the standalone record. Keep the shared spend and policy modules unchanged.
- [ ] 1.1d Add deterministic offline cases in `tests/review-cross-critique.mjs` for replay with a different output path, atomic concurrent claim rejection, crash or unknown usage retaining the ledger hold, and subsequent review admission observing critique charges in that same ledger.
- [ ] 1.1e Update the exact version pins at `tests/claude-packaging.test.mjs:237` from `"0.40.0", "1.30.0"` to `"0.41.0", "1.31.0"`, and `tests/well-known-skills.test.mjs:68` from `"0.40.0"` to `"0.41.0"`.
- [ ] 1.1a Document the opt-in `--cross-critique` mode, independent sealed Round-1 inputs and two-call / one-round cap check in `docs/openspec-review-configuration.md` and `docs/openspec-operator-runbook.md`; keep sequential two-stage guidance intact.
- [ ] 1.1b Update escaped regex pins `0\\.40\\.0 \| 44` to `0\\.41\\.0 \| 45` and `1\\.30\\.0` to `1\\.31\\.0` in `tests/release-notes.test.mjs`, preserving unrelated synthetic `v1.30.0` fixtures and historical `release-train-supervisor` 1.30.0 changelog entries. Change package file count 44 to 45 and add `scripts/review-cross-critique.mjs` to `tests/well-known-skills.test.mjs` and `reviewFiles` in `tests/claude-packaging.test.mjs`.
- [ ] 1.2 Run the exact verification commands in the proposal, inspect candidate headroom and package inventory, and record results. Retain required independent review and separate authority boundaries.
