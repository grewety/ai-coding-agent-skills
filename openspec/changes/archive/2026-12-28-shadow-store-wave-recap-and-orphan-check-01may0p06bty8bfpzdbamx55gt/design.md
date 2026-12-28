---
metadata_version: 1
artifact: design
change: shadow-store-wave-recap-and-orphan-check-01may0p06bty8bfpzdbamx55gt
---

# Design

## Context

`productSnapshot` uses the product tree for non-external stores. `storeOwnership` identifies shadow ownership from the vault specs directory and product inventory. `snapshotTree` indexes Git blobs, and drift selection, retirement and citation validation use canonical `openspec/` keys. `isEntrypoint` currently exempts project briefs but not OpenSpec artifacts. Intake creates every new brief in Later. Shadow-store drift-audit regressions extend `retirementFixture` and `testWaveScopes` in `tests/delivery-operations-fixture.mjs` with nested `await t.test(...)` calls, executed by `tests/delivery-operations-briefs-intake.test.mjs`.

## Decisions

1. Reuse verified binding and ownership detection, preserving conflict, pointer and unsafe-path rejection. For a confirmed shadow store, require clean vault Git status including untracked files, fail closed on errors, snapshot vault HEAD, and project only `projects/<project>/openspec/` paths to canonical `openspec/` keys for both regular and unsafe entries. Keep product snapshot as the code tree. Preserve existing in-repo and external-store branches and cleanliness checks. Read blobs and line counts through the projected mapping, retaining vault HEAD as `store_head`.
2. Feed the projected tree to existing canonical selection, archived retirement metadata, request construction and citation validation. Preserve request identity and code citations against product HEAD. For shadow-store projects, `store_head` is the clean vault `HEAD`; preview and `--findings` must use that same clean vault `HEAD`. Run `--write-recap` and `--write-briefs` together or commit their writes before a subsequent audit. Add a nested regression asserting that a new vault commit changes `request_id`. Cover `--all-specs`, nested capabilities, missing or unsafe artifacts and malformed or out-of-range citations.
3. For non-external stores, use product planning only when `projects/<project>/openspec` is absent both on disk and at vault HEAD. Otherwise require a clean vault, no ignored shadow files and a nonempty HEAD tree of regular files before verifying ownership. Vault specs permit an untracked product stub but reject tracked product planning. Archive-only evidence requires an absent product `openspec/` after final retirement.
4. Restrict the orphan exemption to Markdown under `projects/<project>/openspec/specs/` and `projects/<project>/openspec/changes/`. Keep hygiene and broken-link checks for canonical specs and active and archived changes. Root-level OpenSpec notes remain subject to orphan checks.
5. Replace the complete trusted intake requirement in the delta, preserving every other scenario and its modal language. Approved actionable issues may create Ready briefs only in Later, with the original issue URL and exact hash. Each requirement body remains at most 500 characters.
6. Extend existing fixture cases via nested `await t.test(...)`; retain all top-level titles and shard manifests. Add the shadow drift cases to `retirementFixture` and `testWaveScopes` in `tests/delivery-operations-fixture.mjs`, including clean and dirty vaults, generated request `store_head`, findings and citations, all specs, retired capabilities, request identity after a new vault commit, and archived-only shadow detection. Preserve existing store regression coverage. Update the `1.39.15` release reference in `skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md` to `1.39.16`.
7. Synchronize wiki skill and CLI 1.39.15 to 1.39.16, delivery-operations bundle 1.49.22 to 1.49.23, applicable scaffold, guides, contracts, changelog and test pins. `scripts/limits.json` sets `scriptWarnBytes` to 46,000. Keep `wiki-overlap.mjs` (about 44–45 KB) changes minimal, limited to exporting `storeOwnership` or a small helper, and keep `wiki-wave-recap.mjs` (about 43–44 KB) shadow-store snapshot projection compact so both remain strictly below 46,000 bytes with zero new `headroomAlerts`. Check README and other script limits; extract by domain if necessary without weakening safeguards.

## Risks and verification

A projected path must never cross project ownership or mask unsafe tree entries. Reject ambiguous ownership, missing commits and dirty vaults; test collisions and negative citations. Changes to path mapping must retain existing in-repo and external behavior. Run all Goal Contract gates and independent exact-candidate review after authorization. No migration of vault data is required. The planned `docs/delivery-operations.md` update will document shared clean vault `HEAD` requirements for preview and `--findings`, and that `--write-recap` and `--write-briefs` run together or are committed before a subsequent audit.
