---
metadata_version: 1
artifact: tasks
change: preflight-shadow-store-grant-id-collision-01mayrqkyd90ce4dkstpxq42ma
---

# Tasks

## 1. Preflight and regression coverage

- [ ] 1.1 Implement grant-only ID classification by registered-root identity and canonical registry verification in `wave-train.mjs`, preserving external resolution, collision rejection, unbound behavior and fail-closed redacted reporting as specified in the design.
- [ ] 1.2 Add isolated deterministic subtests inside `fixtureTest(...)` `wave-recap audits closed evidence, classifies feedback and independently gates writes` in `testWaveTrain` in `tests/delivery-operations-wave-train.mjs`, invoked by `tests/delivery-operations-supervisor.test.mjs:1303`, for matching shadow; ID-only external stores with leftover shadow `specs` and `changes/archive` and with no shadow directory, both passing as `Verified registered OpenSpec store`; configured `PROJECT.md` and private `openspec_store` pointing at the vault project root staying on the external path and failing closed; repo/vault/other-project collisions, conflicting IDs, missing or unavailable registration, unusable or symlinked shadow directories and shortcut-bypass cases. Preserve top-level fixture names, the 84-file inventory, `tests/fixture-durations.json` and `tests/fixture-shards.json`.

## 2. Distribution companions

- [ ] 2.1 Verify version references using `git grep`, bump Supervisor to `1.31.18` and delivery-operations to `1.50.1`, and synchronize the scoped current documentation and tests. Update `skills/delivery-operations/release-train-supervisor/references/wave-train.md` lines 118–122 to distinguish registry-free unbound shadows from `grant.store_id`-bound shadows registered at the canonical vault project root. Preserve historical records, parallel-owned paths and `1.40.0` literals; verify script, README and AGENTS chain limits and package isolation.

## 3. Verification

- [ ] 3.1 Run the five exact commands in the proposal, inspect affected results and headroom, and retain required exact-candidate review evidence under the applicable approval and grant. Stop on material drift or failed gates.
