---
metadata_version: 1
artifact: proposal
change: wave-recap-diagnostics-and-train-bootstrap-ergonomics-01marnz1jkwszekep5sm64pfeh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1054
---

## Why

Operators must guess which closed-wave fields failed and discover startup blockers one run at a time. A new brief can also reach shipment without the spec scope required for drift review.

## What Changes

- Explain invalid verification and friction fields, show the missing shipped scope line and print a digest-consistent example record pair.
- Default new briefs to `scope_specs: none` and ignore that sentinel in overlap declarations.
- Report project authority, private storage, grant and local binding readiness together with safe repair instructions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains actionable recap diagnostics, record examples and consistent empty scope.
- `release-train-supervision` gains a read-only Wave-Train bootstrap check.

## Impact

Keep existing commands, schema v1 and evidence requirements compatible. Update the wiki CLI, both portable skills, bundle metadata, guides and tests together. The current specs have 458 and 631 bytes free respectively. Keep command details in package references and check projected archive sizes before acceptance.

Reserve both current spec paths for later authorized promotion. Keep the Phase 1 draft uncommitted. The contract permits local candidate commits only after Supervisor charter-v1 review, exact approval and a separate Phase 2 grant allowing commits. Stop on material drift, uncertain custody, exhausted limits or missing authority. Protected finish remains separate.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Eliminate opaque closeout and first-run onboarding errors across `wiki.mjs wave-recap`, `brief-new`, `overlap-check`, and `wave-train.mjs` by surfacing exact field-level schema diagnostics, emitting `scope_specs: none` by default on newly minted briefs, and providing a single structured bootstrap/preflight checklist for new Wave-Train projects.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-transition.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "tests/delivery-runtime.test.mjs",
    "tests/xdg-records.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Keep schema_version 1 and strict closed-wave checks, digest binding, private 0700 records, Ed25519 signatures and receipt verification.",
    "Never overwrite verification, friction or grant files or disclose credentials, usernames or machine-local paths.",
    "Preserve strict wiki checks, legacy briefs, real scope conflicts and independent startup admission."
  ],
  "nonGoals": [
    "No automatic repairs, grant issuance, evidence collection, brief migration or changes to merge authority.",
    "No installed profile edits, external runs, publication, integration or release."
  ],
  "adaptableAssumptions": [
    "Helper boundaries, presentation and test placement may vary within scope while preserving observable behavior."
  ],
  "acceptance": [
    "Invalid recap inputs identify failed fields and expected formats without turning missing proof into measured zero. A print-only scaffold round-trips with matching friction bytes.",
    "New briefs declare empty spec scope. Frontmatter and prose sentinels create no synthetic overlap or loss of real conflicts.",
    "One read-only text or JSON preflight reports all four prerequisites, gives remedies even for blocked checks and enforces claimWave root matching without unsafe reads.",
    "Ship synchronized local package sources, references and regression coverage within projected archive and distribution limits."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-runtime.test.mjs",
      "tests/xdg-records.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/release-notes.test.mjs",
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
