---
metadata_version: 1
artifact: tasks
change: wave-cli-error-01mawz4s00qwtxr4t2smdcnz37
---

## 1. Installer conflict

- [ ] 1.1 Add isolated default-update conflict and explicit-client regression fixtures nested via `await t.test(...)` under existing top-level `test(...)` registrations in `tests/local-profile-installation.test.mjs` (adding no new top-level `test(...)` entries and keeping `.test.mjs` shard count unchanged), then implement actionable fail-closed Hermes diagnostics while retaining registration, backup, collision and provenance protections; run the local profile installation suite.

## 2. Vault lock safety

- [ ] 2.1 Replace the inner lock in `wiki-wave-recap.mjs` with `withVaultLock` for all recap write modes, reject those modes with explicit `VAULT_STATE` because recap has no `--commit` (without suggesting unsetting `VAULT_STATE` or editing bindings), and keep previews lock-free. Test WSL DrvFs rejection and previews for brief-move, brief-ship and all wave-recap write modes, including no mutation, shared-state behavior and existing lock/security invariants; improve native Windows writer guidance without creating a separate cross-OS lock domain. Nest all new lock regression cases via `await t.test(...)` under existing `fixtureTest` registrations in `tests/delivery-operations-briefs-intake.test.mjs` and `tests/delivery-operations.test.mjs`; add no top-level `fixtureTest` entries, do not modify `tests/fixture-durations.json` or `tests/fixture-shards.json`, and preserve the `.test.mjs` shard count.

## 3. Distribution and verification

- [ ] 3.1 Update wiki and CLI to 1.42.1 and delivery-operations to 1.55.1, synchronize `docs/package-installation.md` (default `--update` Hermes conflict diagnostic, explicit `--client` alternative, no-writes guarantee and review-based Hub registration remediation), `skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md` (WSL2 DrvFs refusal, native Windows writer command, recap write-lock behavior, and explicit non-default `VAULT_STATE` limitation without suggesting unsetting it), `skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md` and `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs` (noting or linking the `VAULT_STATE` and WSL2 DrvFs refusals on recap write flags), other affected documentation, release notes and existing version assertions, preserving inventory, historical references and wave-train companion restrictions.
- [ ] 3.2 Run affected existing test suites and documentation suite, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`; inspect coverage, headroom and timing evidence and report limitations.
