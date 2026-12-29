---
metadata_version: 1
artifact: design
change: wave-cli-error-01mawz4s00qwtxr4t2smdcnz37
---

# Design

## Current behavior

The installer checks each Hermes registration while building the preflight plan before native-client entries are processed. A conflicting Hub entry throws before mutations, including when defaults select both families. Default detection selects Hermes, Claude Code and Codex; Antigravity requires an explicit selector. The Hub lock records source and installed-content provenance, and updates retain backups.

`vaultState` resolves the vault, derives a canonical locator beside it, binds state to vault, host and platform, then refuses WSL DrvFs roots before creating state. `withBriefLock` wraps mutations with the vault and Git locks; preview transitions bypass this lock. The vault-wide lock uses private owner records and conservative recovery; an explicit `VAULT_STATE` also requires committed, clean transitions. `writeWaveRecap` in `wiki-wave-recap.mjs` currently uses `withLock` from `lib.mjs`, rather than `withVaultLock` from `wiki-vault-lock.mjs`, and `wiki.mjs` does not wrap `runWaveRecap` in `withVaultLock`. Consequently `wave-recap --write-briefs`, `--write-recap` and `--prune-pitfalls`, which share `writeWaveRecap`, bypass `vaultState` and its WSL2 DrvFs refusal. Windows and Linux paths, host identity and process liveness are not interchangeable. An independent Linux-local state directory alone would create a second lock domain and is unsafe.

## Decisions

For implicit default `--update`, retain the all-target preflight failure and report the affected Hermes profile and skill, explain that no writes occurred, and give concrete `--client` selection and review-based Hub remediation guidance. Do not silently skip a profile, rewrite registrations, infer ownership, or suppress unrelated safety errors. Explicit selectors and non-update behavior retain their existing protections. Test the actual default-selection behavior in isolated homes, including healthy native destinations, conflicting/untracked registration, dry-run, explicit client update, untouched Hub bytes and unrelated entries, backups and existing attack fixtures. Cover Antigravity explicitly because it is not selected by default.

Replace the inner `withLock` in `writeWaveRecap` with `withVaultLock` for all three write modes; no-flag previews remain lock-free. Since `wave-recap` has no `--commit` flag, reject all three write modes when an explicit `VAULT_STATE` is set, before any vault or state mutation, preserving the shared-state clean-commit requirement; previews remain available. Consequently, recap write modes are unavailable for vaults bound to a non-default `VAULT_STATE` (only previews remain until a commit-capable recap is separately designed); both the CLI error diagnostic and `brief-custody.md` must state this explicitly and must never suggest unsetting `VAULT_STATE` or editing the binding. With no explicit `VAULT_STATE`, write modes use the canonical vault lock and its existing binding and platform checks.

For WSL DrvFs retain the rejection and provide a specific native Windows writer instruction for mutating commands. This is the safe alternative until one canonical cross-OS lock and owner identity protocol can be proved; no Linux-local lock may claim mutual exclusion with Windows. Exercise `brief-move`, `brief-ship` and `wave-recap --write-briefs` through their actual locking paths with deterministic isolated fixtures; assert no brief, Git or state mutation on refusal and test preview behavior, existing POSIX/Windows lock paths, conflicting bindings, stale owners, symlinks and private 0700/0600 record protections. Simulated WSL fixtures do not establish native WSL or Windows interoperability. Preserve `VAULT_STATE` clean-commit rules and avoid host-specific assumptions in tests.

All new lock regression cases in `tests/delivery-operations-briefs-intake.test.mjs` and `tests/delivery-operations.test.mjs` must be nested via `await t.test(...)` under existing `fixtureTest` registrations, and all new installer regression cases in `tests/local-profile-installation.test.mjs` must be nested via `await t.test(...)` under existing top-level `test(...)` registrations. Do not add top-level `fixtureTest` or `test(...)` registrations, do not modify `tests/fixture-durations.json` or `tests/fixture-shards.json`, and keep the `.test.mjs` shard count unchanged to avoid conflict with the parallel shard-rebalance change.

Update `docs/package-installation.md` with the default `--update` Hermes conflict diagnostic, explicit `--client` alternative, no-writes guarantee and review-based Hub registration remediation. Update the existing `brief-custody.md` reference with the WSL2 DrvFs refusal, native Windows writer command and recap write-lock behavior; modifying this existing file preserves the package inventory at 55/60 files.

Use wiki and CLI version 1.42.1 and delivery-operations bundle 1.55.1, a patch increment consistent with nearby maintenance releases; update current pins and preserve historical entries. `check-candidate` checks exact current pins, not a required minor increment. Keep README below 15,200 bytes. Synchronize documentation with the implemented diagnostics, avoiding claims of WSL write support. No new package or test files; maintain package inventory and shard structure.

## Risks and verification

Error context must not turn a security exception into a recoverable bypass or leak unnecessary private content. Confirm preflight occurs before writes and existing selected-target semantics survive. Test lock rejection before attempting any on-disk fixture effects. If a safe diagnostic cannot be exercised without changing production semantics, stop and resolve scope before implementation. Apply the repository gates and affected suites after final changes; native host and external verification remain separately authorized.
