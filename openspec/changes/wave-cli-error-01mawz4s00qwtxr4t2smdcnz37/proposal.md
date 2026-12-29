---
metadata_version: 1
artifact: proposal
change: wave-cli-error-01mawz4s00qwtxr4t2smdcnz37
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1189
---

# Proposal

## Why

A conflicting Hermes Hub registration aborts default local updates before healthy native clients can be addressed, without useful selection guidance. WSL2 writers of Windows-mounted vaults encounter a deliberate lock safety rejection that needs clear, actionable diagnostics and regression coverage.

## What Changes

- Provide actionable, fail-closed Hermes conflict reporting for default updates, with explicit client selection and safe provenance remediation; preserve preflight and backup protections.
- Improve WSL2 DrvFs lock diagnostics and test the brief mutation paths while preserving cross-OS single-writer safety.
- Synchronize the wiki package, bundle, documentation and affected version assertions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This bounded tooling and diagnostics correction uses `scope_specs: none` and `skip_specs: true`; no main specs or delta specs are changed. Task-Guided execution applies.

## Impact and authority

Only the paths listed below may change, and companion files only as needed. Preserve existing CLI selection behavior, provenance and security invariants, package isolation and historical references. Phase 1 authorizes uncommitted planning only; implementation requires applicable approval and a separate grant. No installed-profile changes, external runs, publication, push or protected finish are authorized. Do not add wiki package files or test files. The wave-train companion is limited to the 1.42.0 to 1.42.1 version assertion.

## Scope paths

```yaml
scope_paths:
  - openspec/changes/wave-cli-error-01mawz4s00qwtxr4t2smdcnz37/.openspec.yaml
  - openspec/changes/wave-cli-error-01mawz4s00qwtxr4t2smdcnz37/proposal.md
  - openspec/changes/wave-cli-error-01mawz4s00qwtxr4t2smdcnz37/design.md
  - openspec/changes/wave-cli-error-01mawz4s00qwtxr4t2smdcnz37/tasks.md
  - scripts/install-local-skills.mjs
  - scripts/hermes-skill-provenance.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-vault-lock.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs
  - skills/delivery-operations/wiki-delivery-sync/SKILL.md
  - skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs
  - skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md
  - skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md
  - skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md
  - skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md
  - skills/delivery-operations/AGENTS.md
  - .claude-plugin/marketplace.json
  - packages/delivery-wiki-cli/package.json
  - CHANGELOG.md
  - README.md
  - AGENTS.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/environment-preparation.md
  - docs/openspec-workflow.md
  - docs/package-installation.md
  - tests/local-profile-installation.test.mjs
  - tests/delivery-operations-briefs-intake.test.mjs
  - tests/delivery-operations.test.mjs
  - tests/delivery-operations-env-probe.test.mjs
  - tests/delivery-operations-portfolio.test.mjs
  - tests/delivery-operations-wave-train.mjs
  - tests/claude-packaging.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/wiki-bootstrap-installers.test.mjs
  - tests/release-notes.test.mjs
  - tests/documentation.test.mjs
  - tests/wiki-oss-pr-lifecycle.mjs
```

## Boundaries and verification

Standing brief ceilings: `maxMinutes: 120`, `budgetMode: unlimited`, `maxReviews: 12`; these confer no execution authority. Verify the affected existing suites, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`. Preserve native verification, security, behavioral coverage and timing parity; no full unsharded Windows test without an explicit request.
