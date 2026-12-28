---
metadata_version: 1
artifact: tasks
change: oss-intake-readiness-labels-and-stale-pr-lifecycle-01maye6m0nrbr72mkdnrgyhnx8
---

# Tasks

## 1. Authenticated intake and lifecycle

- [x] 1.1 Implement and test trusted readiness event evaluation and bounded verified per-PR re-review counts, retaining existing admission invariants and testing unchanged admission for unconfigured projects. Keep human `parseTrustedApprovers` unchanged and pass `{ trusted_approvers: config.trustedApprovers }`. Implement the strict actor-map parser in `wiki-oss-pr-lifecycle.mjs` for `trustedTriggerActors` and `trustedLifecycleActors`: accept standard GitHub logins with an optional exact `[bot]` suffix and positive safe integer IDs, normalize login case, and fail closed on malformed entries, duplicate logins, conflicting IDs and non-positive or unsafe IDs. Test an accepted `[bot]` actor with matching numeric ID, rejected login/ID mismatch, malformed and duplicate actor entries, cap - 1, cap, cap + 1, ignored well-formed untrusted triggers and malformed or conflicting duplicate event IDs.
- [x] 1.2 Implement and test the pure author-driven lifecycle evaluator, marker authentication, mode guards and standalone read-only JSON CLI; cover a fresh changes-requested episode on an old PR, repeated reviews within an episode, a late day-10 marker with less than four days elapsed, a `github-actions[bot]`-authored day-10 marker enabling `day-14-close` after at least four days in `full` mode, accepted bot login/ID matching, rejected login/ID mismatch and malformed or duplicate actor entries, server timestamps and rejected backdated/future-dated Git commit dates, all stated thresholds, resets and spoofing cases through the existing fixture.
- [x] 1.3 Register the helper with managed runtime and historical baseline compatibility: add `runtimePreOssLifecycle` (full 1.40.0 runtime) to `inventories`, and update the reconciled retained branch to accept `scripts/wiki-oss-pr-lifecycle.mjs` independently of `scripts/wiki-skill-doctor.mjs` only when its recorded baseline hash equals its owned hash. Unit-test 1.40.0 vaults with skill-doctor only, 1.41.0 vaults with both files, and a lifecycle hash mismatch that fails closed; add the synthetic workflow reference and skill link, synchronize affected package versions and companions, and verify size and inventory limits.

## 2. Verification

- [x] 2.1 Run the exact proposal verification commands in the linked worktree, confirm exactly 84 `tests/*.test.mjs` files and unchanged `tests/fixture-shards.json` and `tests/fixture-durations.json`, inspect fixture parity, affected version references and scope, and resolve failures before independent review.
