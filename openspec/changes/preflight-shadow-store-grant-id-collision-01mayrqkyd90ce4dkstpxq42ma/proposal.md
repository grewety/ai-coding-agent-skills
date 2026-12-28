---
metadata_version: 1
artifact: proposal
change: preflight-shadow-store-grant-id-collision-01mayrqkyd90ce4dkstpxq42ma
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1167
---

# Preflight shadow-store grant ID collision

## Why

A grant-bound vault shadow store is currently sent through external-store collision validation and rejected even when its registered root is the correct project directory. Preflight should recognize this existing supported store arrangement while retaining fail-closed external-store checks.

## What Changes

- Classify grant-only store IDs by registered-root identity while preserving external resolution and unbound shadow verification.
- Add isolated offline regression subtests without changing fixture inventories or shard calibration.
- Bump the Supervisor and delivery-operations bundle versions and synchronize current owned companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: clarify registry verification for grant-bound shadow stores.

Task-Guided execution applies because prescribed safety checks, test inventory and mechanical version synchronization require ordered, independently verifiable tasks.

## Impact and authority

Preserve existing unbound preflight compatibility, redacted failure reporting, registry validation and external collision protections. Phase 1 authorizes uncommitted planning only. Implementation requires matching approval and a separate bounded grant; external runs, commits, publication and protected finish are not authorized here. Do not edit wiki-delivery-sync, delivery-wiki CLI, autonomous-implementation-review, openspec-delivery, or 1.40.0 version literals; preserve historical archive references.

## Scope paths

```yaml
scope_paths:
  - openspec/changes/preflight-shadow-store-grant-id-collision-01mayrqkyd90ce4dkstpxq42ma/**
  - skills/delivery-operations/release-train-supervisor/references/wave-train.md
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs
  - skills/delivery-operations/release-train-supervisor/SKILL.md
  - tests/delivery-operations-wave-train.mjs
  - tests/claude-packaging.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/documentation.test.mjs
  - tests/release-notes.test.mjs
  - .claude-plugin/marketplace.json
  - CHANGELOG.md
  - README.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/environment-preparation.md
  - docs/openspec-workflow.md
```

## Review charter

```json
{
  "clauses": [
    "Recognize only verified vault shadow stores and preserve strict external-store collision checks.",
    "Preserve fixture inventories, package isolation, current documentation and version consistency."
  ],
  "boundaries": [
    "Read-only sandbox cannot execute shell commands or rehash external files",
    "Phase 1 is uncommitted planning only; implementation requires matching approval and a separate bounded grant.",
    "Do not edit parallel-owned packages, immutable archives or 1.40.0 version literals."
  ],
  "tasks": ["1.1", "1.2", "2.1", "3.1"],
  "gates": [
    "node --test tests/delivery-operations-supervisor.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs tests/xdg-records.test.mjs",
    "node scripts/build-distribution.mjs",
    "openspec validate --all --strict",
    "node scripts/validate-openspec-metadata.mjs --require-issue",
    "node scripts/check-candidate.mjs --base origin/main --json"
  ]
}
```

Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, `budget: { schemaVersion: 2, mode: tokens, maxInvocationTokens: 1000000, maxRunTokens: 10000000, maxChangeTokens: 20000000, maxPackets: 20, maxRounds: 4 }`, `publicZeroCost: true`. Stricter remaining limits apply; ceilings do not grant authority.

## Verification

```sh
node --test tests/delivery-operations-supervisor.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs tests/xdg-records.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
