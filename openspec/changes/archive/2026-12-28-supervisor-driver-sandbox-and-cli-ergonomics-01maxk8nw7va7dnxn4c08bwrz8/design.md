---
metadata_version: 1
artifact: design
change: supervisor-driver-sandbox-and-cli-ergonomics-01maxk8nw7va7dnxn4c08bwrz8
---

# Design

## Context

`wave-train.mjs` `trainPreflight` (line 515) builds four checks, calls `checkBootstrapGrant` (430), reads `PROJECT.md` and the private checkout binding, and `printTrainPreflight` (590) emits text or JSON. The grant helper currently returns only a check, so a verified grant store ID must be exposed internally without printing private grant contents. Existing `--preflight` coverage lives in env-probe, delivery-runtime, xdg-records and feedback-loop via runner-preclaim; these suites are run-only. The main spec's Wave-Train preflight requirement currently describes the four checks.

## Goals / Non-Goals

**Goals:** Make configured store failures visible before dispatch while preserving unbound callers and test determinism. Make operating instructions precise without altering authority.

**Non-Goals:** Store creation or repair, changes to claim authority, direct main-spec editing, and external publication.

## Decisions

- Use sibling `installedWiki` `storeSettings` and `resolveStore` for precedence, conflicts, product `openspec/config.yaml` shared/dedicated pointers, and root-to-ID resolution from `.openspec-store/store.yaml`. Cover public `openspec_mode: external-store` / `openspec_store`, private `openspec_store` / `openspec_store_root`, including root-only, and optional verified `grant.store_id`; reject conflicts. Separately require the resolved ID in a valid injected or default read-only `openspec store list --json`, and its registered root to exist as a directory and match any bound root. Fail closed for missing or unregistered IDs, failed or malformed listings, stale, inaccessible or non-directory paths and root mismatch. Emit redacted remedies without raw stderr, paths or private data.
- Detect shadow ownership using existing `storeOwnership` rules: vault `projects/<project>/openspec/specs`, or archive-only `projects/<project>/openspec/changes/archive` after final retirement when no external store is configured. Verify the vault-contained `projects/<project>/openspec` directory is usable read-only, including archive-only state; do not require a registry ID or listing. Inject listing and directory probes for deterministic tests. In `wave-train.mjs` replicate the sibling `scaffold-paths.mjs` Windows npm `.cmd` shim bypass, minimal environment, `shell: false`, disabled telemetry and 10-second timeout; do not edit the sibling helper.
- Validate optional `store_id` against the store-ID grammar in `wave-train-lifecycle.mjs` `validatedGrant`, projecting it only when present so `grantDigest` remains byte-for-byte unchanged for existing grants without it. Preserve private-root and grant validation before reading grant data. Test legacy digest stability, invalid ID rejection, valid ID preflight and conflicts with project, local and pointer bindings.
- Append `openspec_store` only when a binding is configured; retain existing checks, order, text/JSON shape and readiness behavior otherwise. When the vault or installed wiki helpers are unverifiable, return the existing four-check output unchanged, already failing, without appending a store check. Add nested `await t.test(...)` cases for `trainPreflight` and `validatedGrant`/`grantDigest` inside the existing top-level `fixtureTest("Wave-Train claims enforce the pinned root, authenticated cancellation and the selected outcome", ...)` in `tests/delivery-operations-supervisor.test.mjs`; never add or rename top-level fixtures. Cover all modes and failures without live external stores. Update the four-check statements in `references/wave-train.md:95-96` and `skills/delivery-operations/AGENTS.md:11` to describe the conditional fifth check, keeping the latter's net byte delta <= 0 B.
- Extend the existing `references/wave-train.md` native transactions section: `wave-train.mjs claim-wave` and `close-wave`, implemented through `lifecycleCommand` in `wave-close.mjs`, require the qualified runner's inherited duplex descriptor-3 live challenge/response and do not accept `--json`; `wave-train-lifecycle.mjs` is a library, not a standalone CLI. `wave-plan --emit-handover` produces advisory planning input without the retained handover's `grant_sha256` binding; the runner constructs and validates its retained handover with `grant_sha256`, `planned`, wave and identity, and lifecycle binds its hash to the claim. Never weaken or replay authority.
- In `references/driver-safeguards.md` workspace-write guidance (around line 105), keep private records writes with Supervisor; Driver returns worktree edits and concise stdout rather than writing outside its writable root. In `references/cli-efficiency.md` AgY section (line 56), show `{"event":"result","result":{"conversation_id":"...","status":"SUCCESS","response":"..."}}`, parse `ev.result.response` and `ev.result.error`, and distinguish `step_update`. State Node engines LTS PATH pin and non-cancellable CI watches `TimerCondition: "never"` with explicit `NotificationTimeoutSeconds` verification floors.
- In `references/self-improvement-loop.md` spec drift audit (line 106), map shadow-store `store_head` to the verified vault HEAD and pin both findings and evidence there. In `references/herdr.md`, show visible Core Driver streaming with `bash -o pipefail -c '... 2>&1 | tee <log>'`, preserving failure status and private log custody.
- Bump Supervisor `1.31.16` to `1.31.17` and bundle `1.49.25` (#1143) to `1.49.26`; synchronize listed mechanical companions only as applicable. Keep `skills/delivery-operations/AGENTS.md` net byte delta <= 0, README < 15,200 UTF-8 bytes, package count unchanged and script < 46,000 bytes / 900 lines. Do not rely on sibling PR headroom. Prefer concise, accurate updates or refactor within scope; never remove invariants to fit.

## Risks / Trade-offs

- [Unavailable or malformed store listing] → Fail closed with redacted remediation and deterministic injected tests.
- [Discovery conflates different bindings] → Verify each actual binding source and reject conflicting identities; preserve no-binding behavior.
- [Private evidence leaks or authority bypass] → Do not print raw paths or errors; retain live descriptor-3 checks and Supervisor custody.
- [Concurrent store changes after preflight] → Preflight is a readiness observation, not authority or a substitute for subsequent startup checks.

## Migration Plan

After separate approval and bounded grant, implement, synchronize versions and guidance, run ordered gates, and independently review the exact candidate. Roll back the package change if needed; no store data migration occurs. Promote the delta only through a separately authorized archive.
