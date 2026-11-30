---
metadata_version: 1
artifact: design
change: autopilot-direct-custody-and-pr-shift-left-01m8nema6ank17t6e64azwtd3c
---

# Design

## Context

The existing direct-edit replay in protected-finish and schema 2 receipt guard coexist with separate task-completion and PR-fix proof paths. Finish readiness still requires evidence assembly that direct-edit operators cannot produce through a first-class deterministic path. The reviewer preparation currently duplicates attachment content and requires manual detached workspace setup; PR watch uses a gh flag unavailable in 2.45. See the proposal for the outcome and authority boundaries.

## Goals / Non-Goals

Preserve existing exclusive-runtime and historical receipt verification while making direct-edit custody independently replayable. Do not add worker adapter behavior, automatic review-thread disposition or profile updates to this change.

## Decisions

1. Extend the existing schema 2 direct-edit replay and receipt path, reusing existing checkbox-child and PR-fix verifiers with explicit edge and exact-head bindings. Seal authority, custody, closure and receipt deterministically from retained stream-verified Direct-CLI status, gate bundle and actual merge readbacks. Require `deliveryAccepted: false`, `zeroWaiver: true`, exact candidate and integrated evidence; never infer acceptance from a status label. This avoids inventing an exclusive worker checkpoint or weakening historical proof. Preserve both legacy and exclusive routes.
2. Use a clean standalone detached snapshot at the candidate SHA for candidate delivery and reviewer scripts, independently verifying identity and cleanliness before and after use. Keep its workspace separate from the live checkout and reviewer packet. Installing updated shared-profile packages remains separately authorized after merge. Running old installed scripts during self-hosted evaluation risks mismatched evidence and settlement.
3. Deduplicate only paths whose packet inventory already carries the same reviewed bytes, record the deduplication and retain all other attachments. Prepare a separate detached clone automatically and use same-filesystem rename into an owner-private quarantine for superseded identified clones; fail closed when safety or rename cannot be established. Recursive deletion and silently dropping unmatched attachments are excluded.
4. Parse `gh api --paginate --jq '.check_runs[]'` as NDJSON and independently verify complete totals and page results, including empty and malformed responses. Distinguish optional completed SKIPPED/NEUTRAL from required checks. Read all GraphQL review-thread pages with identities, comment URLs, outdated status and commit OIDs; unresolved or incomplete observations pause applicable gates. No mutations or automatic false-positive resolutions occur. Optional local scanners run under explicit applicable authority before PR creation and report failures.
5. Place new logic in existing files: finish-readiness, evidence-cli, delivery-preflight, pr-fix-lineage or operator-records for delivery and review-preflight or compact review-candidate wiring for review. Do not grow delivery-cli (65533/65536 bytes); keep change-guard (65229) and protected-finish (64472) wiring compact and review-inputs (65250) effectively unchanged. Both packages are 49/50 files; prefer zero new files. Put deltas in lossless-closeout-evidence, contained-independent-review and delivery-preflight-and-parity; openspec-integration is 63487/63488 bytes and must not grow. Keep duplicated low-touch policy modules byte-identical. Avoid literal control-character regexes and unguarded exported reads of user paths.
6. Update delivery and its marketplace bundle to 1.14.9, reviewer to 0.29.7 and orchestration bundle to 1.19.7; reconcile all affected current documentation, ownership contracts, command forms and packaging assertions in the same candidate. Compare the unmodified Hermes scanner and negative controls on complete baseline and candidate packages, retaining a finding-level diff and requiring no added findings, severity or occurrences.

## Risks / Trade-offs

- [Lineage composition could accept the wrong revision] → Exercise valid and invalid checkbox-child and PR-fix chains, missing evidence and tampered review/gate bindings; preserve each verifier's separate checks.
- [NDJSON loses page metadata] → Retain independent total/completeness checks and test multi-page, zero, truncated and malformed responses; report unverified on uncertainty.
- [Quarantine can cross filesystems or target another workspace] → Verify identity and ownership before same-filesystem rename; stop on error and preserve existing data.
- [File budgets block packaging] → Measure all scripts, package inventories and promoted specs in the exact candidate; refactor into existing roomy helpers rather than weaken limits.

## Migration Plan

Promote the deltas with the implementation, validate both old and new receipt paths and synchronize documentation before integration. Existing receipts and pinned review policies retain their original verifiers. Roll back source and current specs together if needed; retained evidence remains immutable. Publication, integrated verification and profile updates remain separately authorized.
