---
metadata_version: 1
artifact: design
change: shadow-store-readiness-lint-and-dirty-isolation-01maw1dyz4803h7hy5pbq9bj06
---

# Design

## Context

`lintNextBriefs` checks scope paths against the product or external planning root. A vault shadow can be missed, and an external specs parent can suppress a genuine missing capability. `assertWaveCheckouts` currently checks the whole wiki primary before selecting projects. The common runtime can receive either a dirty boolean or Git status output.

## Goals / Non-Goals

Make lint follow verified ownership and let one project inspect its wave during an unrelated move. Preserve overlap keys, store conflict diagnostics, selection rules and all other callers' cleanliness requirements. No new configuration, registration, automatic cleanup or Supervisor changes.

## Decisions

1. Extract the shared owning-store logic from `inspectStoreGuard` into `wiki-overlap.mjs`, which already owns `lintNextBriefs`. Keep the exported guard signature and Driver-specific checks in `wiki-wave.mjs`. Move enough logic to restore headroom below its current 898 lines and stay within 50,000 bytes. Keep imports one-way from wave to overlap. Pass verified binding and registry evidence into the helper without importing the CLI or wave module back into overlap. Both `wave-plan --readiness-lint` and `doctor --readiness-lint` (via `wiki-check.mjs` → `lintNextBriefs`) must use this same resolver. For explicit external mode use the verified store root. Otherwise use the safe vault project root only when the guard confirms shadow ownership at `projects/<project>/openspec/specs`. A tracked product tree retains normal ownership despite a mirror. Block unresolved pointers, missing configured roots, conflicts, unsafe links and failed reads. Searching all roots would let stale mirrors mask omissions.
2. In `wiki-overlap.mjs`, check declared capability keys including nested keys against a confined regular `openspec/specs/<cap>/spec.md`. Cover keys without explicit paths. Deduplicate implied directory findings and remove the parent-only exemption for these declarations. Distinguish proven absence from inaccessible evidence. Keep ordinary file, planned directory, product validation and overlap handling intact.
3. In `wiki.mjs`, pass validated project identity only from explicitly scoped read-only wave planning to the wiki primary check. Keep product checks strict. In `wiki-runtime.mjs`, retain registration and branch checks and obtain complete Git porcelain v1 NUL-delimited status with all untracked files, submodules and existing read-only flags. A dirty boolean alone cannot establish isolation. Block failed, truncated, ambiguous or inconsistent observations.
4. Classify both endpoints of renames and copies, staged and unstaged edits, deletions and untracked files. Match complete path components against known distinct sibling projects. Target paths, shared or root files, unknown owners and aliases remain blocking. A pathspec filtered to the target would hide shared edits. Preserve the dirty error prefix and list exact blocking paths relative to each checkout, escaping control characters without exposing absolute roots.
5. For sibling-only dirt, return a typed warning with sorted unique vault-relative paths and render it in text and JSON independently of lint. Keep it advisory in readiness and generated outputs. Preserve clean output. Update `wiki-help.mjs` to explain that only explicit `wave-plan --project` warns on sibling-only edits while unscoped planning requires a clean primary.
6. Retain full primary checkout checks for vault-wide `wave-plan` and `reconcile`, reporting exact relative dirty paths. Preserve existing portfolio and grooming checks. Leave `wiki-check` without a new Git status requirement. Committed transitions keep checking only touched paths and preserving unrelated edits.

## Risks / Trade-offs

A second status read may race a move. Refuse uncertain observations and grant no write authority from a plan. Exercise temporary vaults and products with present, missing and unsafe specs, misleading copies, siblings with similar names, staged renames across boundaries, unstaged moves, spaces, mixed dirt and failed status. Compare index and file contents before and after planning. Verify full checks and diagnostics for unscoped plans and reconcile. Confirm unchanged wiki-check behavior and existing protections for brief-new, brief-move and brief-ship.

In `tests/delivery-operations-fixture.mjs`, seed `openspec/specs/planned/spec.md` in the external store for the existing clean assertions, including registry and alternate binding cases. Use a separate clean fixture with the specs parent present and the declared capability absent. Assert a specific missing warning from both commands while preserving the original empty results for present specs. Extend direct `lintNextBriefs` coverage in `tests/delivery-operations-briefs.test.mjs`, which runs the shared fixture and belongs in the Node test gate.

## Migration and rollback

No data migration. Synchronize wiki 1.39.12 to 1.39.13 and bundle 1.49.14 to 1.49.15 with companion tests and guides. Preserve sibling additions at rebase. Stop for conflicting pins or required scope expansion. Rollback restores the prior runtime and matching package guidance without changing vault data.
