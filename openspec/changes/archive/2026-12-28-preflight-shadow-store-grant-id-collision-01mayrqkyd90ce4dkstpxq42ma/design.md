---
metadata_version: 1
artifact: design
change: preflight-shadow-store-grant-id-collision-01mayrqkyd90ce4dkstpxq42ma
---

# Design

## Context and decision

`checkStore` currently merges a grant ID into the private binding before `resolveStore`; `storeSettings` interprets any ID as external, and `checkStorePath` rejects the vault project root as a collision. `storeOwnership` recognizes shadow ownership only after resolution and checks for masked product pointers. `trainPreflight` reports the returned check without granting authority. Fix the ordering inside the Supervisor; wiki helpers remain read-only dependencies.

## Control flow and invariants

1. Read `paths.storeSettings(profile, binding)` first and reject conflicting grant and configured IDs before selecting an effective ID. Retain the single cached `listStores()` snapshot and `registeredRoot`'s unique, valid, available registry entry checks.
2. Only when `storeId` is supplied solely by `grant.json` (no configured `settings.openspecStoreId`, no `settings.openspecStoreRoot`, no explicit `external-store` mode, and no external repository pointer, including one masked by a planning directory), resolve it through the single cached `registeredRoot(registry(), storeId)`. Malformed, inaccessible or ambiguous declarations fail closed. Configured project or private `openspec_store` IDs remain on the external path, consistent with the read-only wiki helpers.
3. Enter the grant-bound vault shadow branch only if `isDirectory(root)` and `realpathSync.native(root)` strictly equals `realpathSync.native(path.join(vault, "projects", project))`. Then require `<vault>/projects/<project>/openspec` to exist and pass `isDirectory(directory)`; the production check uses lstat and directory opening, rejecting missing, symlinked or unusable directories. Return `{ id: "openspec_store", status: "pass", reason: "Verified vault shadow store" }` only after these checks. Canonicalization or registry failures fail closed. Do not equate the project root with its `openspec` child.
4. Route every other ID-bound case unchanged through `paths.resolveStore(vault, profile, selected, registry)` and existing ownership and registered-root verification. This includes ID-only external stores whether or not a leftover shadow directory exists, and configured IDs, roots, modes and pointers. Preserve `checkStorePath` collision rejection, registry/root agreement and redacted `Unverified OpenSpec store` failures. Preserve existing registry-free unbound shadow verification and the no-owner/unbound behavior when no store is configured and no shadow exists.

Update `skills/delivery-operations/release-train-supervisor/references/wave-train.md` preflight guidance (currently lines 118–122): unbound shadow stores are verified without consulting the registry; a shadow bound by `grant.store_id` must be registered at the canonical vault project root.

## Tests and distribution

Use deterministic temporary vault/repository fixtures and injected registry and directory checks. Add `await t.test(...)` cases inside the existing `fixtureTest(...)` titled `wave-recap audits closed evidence, classifies feedback and independently gates writes` in `testWaveTrain` in `tests/delivery-operations-wave-train.mjs`. The `test` alias is `fixtureTest`; `tests/delivery-operations-supervisor.test.mjs:1303` invokes `testWaveTrain`. Do not introduce a top-level fixture or test file. Cover matching grant ID and shadow pass reason; ID-only external stores with leftover vault `projects/<project>/openspec/specs` plus `changes/archive`, and without any shadow directory, both passing as `Verified registered OpenSpec store`; configured `PROJECT.md` and private `openspec_store` pointing at the vault project root, both staying on the external path and failing closed; repo, vault and other-project collision failures; conflicting IDs; missing/unavailable registration; symlinked and unusable shadow directory. Also exercise explicit external configuration and pointers to prevent shadow shortcut bypass, and retain unbound cases and privacy assertions. Isolate each case and preserve fixture durations, behavior, security and aggregate coverage evidence.

Bump Supervisor `1.31.17` to `1.31.18` and bundle `1.50.0` to `1.50.1`; inspect `git grep` matches and update current applicable scoped references, preserving historical changelog entries and immutable archives. Do not modify the parallel-owned `1.40.0` literals. Keep `wave-train.mjs` strictly below 46,000 bytes and 900 lines, README below 15,200 bytes, and the delivery-operations AGENTS chain below 24,576 bytes; maintain two-space indentation and complete package isolation.

## Risks and rollback

Incorrect classification could turn a collision into a pass; reject uncertainty and check canonical equality before returning. Registry or filesystem races and inaccessible paths fail closed. If compatibility or verification fails, revert the implementation, tests and synchronized version companions together through the authorized workflow; preserve vault and registry data. No rollback or implementation is authorized in Phase 1.
