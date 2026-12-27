---
metadata_version: 1
artifact: proposal
change: wave-drift-514ccca1ad47228c4b3b-01maqtbb00wzsqsckqk5a17nep
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1081
---

# Clarify receipt evidence for wiki shipment

## Why

The delivery-wiki specification and closeout guide treat a missing receipt as a universal blocker. The shipment CLI already allows operator-owned delivery to omit a receipt while requiring a digest for external-authority delivery.

## What Changes

- Define when operator-owned shipments can omit receipt evidence and record `receipt_sha256: none`.
- Require a verified SHA-256 receipt digest for external-authority shipment. Preserve integration, archive, custody and replay checks under both authority modes.
- Align portable closeout guidance and existing shipment regressions with the clarified contract. Ship the corresponding wiki and bundle patch versions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` defines closeout evidence by merge authority.

## Impact

Existing CLI flags, shipped fields, and historical operator-owned records remain compatible. The runtime file is in scope for a focused correction if an existing regression block exposes an input validation gap. Phase 1 ends at an uncommitted draft for Supervisor charter-v1 review. The Goal Contract describes the later local execution ceiling, which requires an approved plan and a separate bounded grant. Protected finish requires separate authority.

`scope_specs` is `delivery-wiki`.

### Primary scope paths

- `openspec/changes/wave-drift-514ccca1ad47228c4b3b-01maqtbb00wzsqsckqk5a17nep/**`
- `skills/delivery-operations/wiki-delivery-sync/references/closeout.md`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs`
- `tests/delivery-operations-briefs.test.mjs`
- `tests/delivery-operations.test.mjs`
- `tests/delivery-operations-env-probe.test.mjs`
- `tests/delivery-operations-portfolio.test.mjs`
- `tests/delivery-operations-wave-train.mjs`
- `tests/wiki-bootstrap-installers.test.mjs`
- `tests/release-notes.test.mjs`

### Mechanical companions

- `skills/delivery-operations/wiki-delivery-sync/SKILL.md`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs`
- `packages/delivery-wiki-cli/package.json`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `docs/environment-preparation.md`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/openspec-workflow.md`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/documentation.test.mjs`

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Align the delivery-wiki specification and closeout procedure with authority-specific shipment receipt requirements.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/references/closeout.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Verify integration and archive identity for every shipment. Reject stale or conflicting supplied receipt evidence and keep active brief and history intact.",
    "Permit omitted receipt evidence only for operator-owned shipment when adopting policy allows it. Preserve the none sentinel, valid digests, compatible commit forms and external contribution custody.",
    "Require a verified receipt digest and full integration commit for external authority. Preserve preview, replay, and conflict safeguards.",
    "Author a frontmatter-free delivery-wiki delta. Preserve all current specs, the delivery-operations AGENTS.md and release-train-supervisor 1.31.5."
  ],
  "nonGoals": [
    "New receipt verification services, receipt formats or changes to merge authority and custody.",
    "Live vault writes, installed-profile changes, publication, integration, or archive in the local delivery phase."
  ],
  "adaptableAssumptions": [
    "The existing receipt input checks appear to cover the required distinction. Make a narrow runtime correction only if a regression assertion exposes a gap."
  ],
  "acceptance": [
    "The delta and portable closeout procedure agree on operator omission and external receipt requirements, including who verifies evidence before invocation.",
    "Existing regression blocks demonstrate the persisted operator none sentinel, external digest requirement and fail-closed invalid inputs without changing fixture inventory.",
    "Wiki skill, scaffold and npm CLI use 1.39.9, the delivery-operations bundle uses 1.49.9, and affected documentation and packaging assertions agree."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/documentation.test.mjs"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
