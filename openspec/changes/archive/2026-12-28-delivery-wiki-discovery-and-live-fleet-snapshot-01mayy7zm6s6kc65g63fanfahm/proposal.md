---
metadata_version: 1
artifact: proposal
change: delivery-wiki-discovery-and-live-fleet-snapshot-01mayy7zm6s6kc65g63fanfahm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1173
---

# Proposal

## Why

Operators need a fast, cross-platform view of multiple delivery wikis and their live train bounds without executing code from discovered vaults or confusing unavailable evidence with an empty state.

## What Changes

- Add an optional private per-project records root and a pure-Node, subprocess-free fleet snapshot with bounded, untrusted discovery and explicit diagnostics.
- Derive advisory train states, pause and effective bounds from existing verified records, and align rotation with the same grant-derived bounds.
- Preserve old vault upgrades and synchronize package versions, documentation and offline tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: advisory fleet discovery, snapshot and grant-aligned rotation.

## Impact

Wiki CLI and portable runtime, optional supervisor helper, package distribution, documentation and offline fixtures. Existing bindings remain valid; snapshots convey no authority. No vault code is executed. No protected publication, external run or installation is authorized by this plan.

## Goal Contract and charter

Goal-First is appropriate because the outcome and safety boundaries are fixed while implementation choices can adapt to existing portable runtime contracts. Deliver the entire observable outcome in one native local outcome task. Existing grant, claim, custody, pause and dispatch checks remain authoritative; telemetry never grants action. Exclude live vaults, installed profiles, external runs, publication and unrelated changes. Stop on material scope or authority drift, unverifiable evidence, or invalid extension/claim records. Read-only sandbox cannot execute shell commands or rehash external files.

Standing brief-seal ceilings: maxMinutes: 120; maxReviews: 12; token budget maxInvocationTokens: 1000000, maxRunTokens: 10000000, maxChangeTokens: 20000000. These ceilings are limits, not permission to spend or proceed without required grants and reviews.

## scope_paths

- `openspec/changes/delivery-wiki-discovery-and-live-fleet-snapshot-01mayy7zm6s6kc65g63fanfahm/**`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `skills/delivery-operations/AGENTS.md`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/openspec-workflow.md`
- `packages/delivery-wiki-cli/bin/delivery-wiki.mjs`
- `packages/delivery-wiki-cli/package.json`
- `packages/delivery-wiki-cli/README.md`
- `skills/delivery-operations/wiki-delivery-sync/SKILL.md`
- `skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md`
- `skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md`
- `skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md`
- `skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-fleet-status.mjs`
- `skills/delivery-operations/release-train-supervisor/SKILL.md`
- `skills/delivery-operations/release-train-supervisor/scripts/wave-train-extensions.mjs`
- `tests/wiki-fleet-status.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/wiki-bootstrap-installers.test.mjs`
- `tests/delivery-operations.test.mjs`
- `tests/delivery-operations-env-probe.test.mjs`
- `tests/delivery-operations-portfolio.test.mjs`
- `tests/delivery-operations-wave-train.mjs`
- `tests/wiki-oss-pr-lifecycle.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`

The wiki-delivery-sync package remains at 55 / 60 files. Scope lists possible affected files explicitly; modify only those necessary. Immutable archive references are historical and remain unchanged. If a necessary file is outside this scope, stop for scope approval.

## Verification

```sh
node --test tests/delivery-operations.test.mjs tests/delivery-operations-briefs-intake.test.mjs tests/delivery-operations-supervisor-runner-preclaim.test.mjs tests/delivery-operations-supervisor-runner.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/delivery-operations-supervisor.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
