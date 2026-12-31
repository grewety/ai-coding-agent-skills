---
metadata_version: 1
artifact: proposal
change: default-concurrent-next-promotion-policy-01mb61rjb89s933nq65cta7wpc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1287
---
# Revisit the Next queue after each shipment

## Why

Shipping one brief can unblock another while a sibling is still running. The audit's existing promotion list omits briefs without dependencies and does not separate work awaiting approval. Projects need a predictable opportunity to replenish Next and a way to wait for the whole wave.

## What Changes

- Resolve `next_promotion_policy` per project. Default to `concurrent` and enforce `after-wave` on new admissions when selected.
- Return the existing audit's actionable and review-blocked Later IDs after a qualifying shipment and in read-only planning. Keep executable Now checks independent.
- Expose policy and source in JSON and retain text behavior, existing audit fields and shipment hints.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` governs policy validation, diagnostics, lane moves and shipment results.
- `delivery-wiki-planning` governs review classification and repeatable wave advice.

## Impact

Existing vaults need no migration. Synchronize wiki-delivery-sync and @grewety/delivery-wiki from 1.47.0 to 1.48.0 and the delivery-operations plugin from 1.65.0 to 1.66.0. Limit companion edits to synchronized references, release notes and checks.

## Goal Contract

Only `openspec/changes/default-concurrent-next-promotion-policy-01mb61rjb89s933nq65cta7wpc/**` and the private handover are writable in Phase 1. The scope below matches the brief for later work, with current specs reserved for authorized synchronization. The ceilings are 120 minutes, 12 reviews, four rounds and 20 packets. Unlimited budget mode grants no spend or override of repository limits.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "After a live shipment, show which Later briefs can enter Next and which need review, even with active siblings by default. Honor each project's opt-out and keep dispatch independently guarded.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-brief-grooming.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-transition.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-planning/spec.md",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Reuse existing audit, review, planning and transition logic. Preserve legacy signals, verified dependencies, review, intake, custody, overlap, evidence and revision checks.",
    "Reject invalid policy before writes. A failed advisory read cannot reverse or obscure shipment success. Never infer a wave from archive dates.",
    "Keep changed scripts below 900 lines and 46000 bytes, projected specs below 38250 bytes and package at 57 of 60 files. Version-only equal-length edits to scaffold.mjs and SKILL.md. Leave wiki-help.mjs untouched."
  ],
  "nonGoals": [
    "No automatic moves, reviews, dispatch, scheduling, runner backfill changes, new ledger, rubric, checklist or external operations."
  ],
  "adaptableAssumptions": [
    "Helper placement within scope and diagnostic wording may vary while preserving JSON fields, exit behavior, import boundaries and size limits."
  ],
  "acceptance": [
    "Prove default and explicit policy provenance, invalid project isolation, text compatibility and write-free previews.",
    "Test one of two shipments, final sibling, unavailable audit, repeated planning, historical evidence alone and all review gates. Preserve legacy audit assertions.",
    "Verify guarded moves from Later and Parked, rollback and no-op, unreadable Now refusal and blocked dispatch on missing evidence, dependency or overlap.",
    "Synchronize scoped package, documentation and test companions. Verify offline fixtures on Linux, macOS and Windows and report outstanding platform evidence."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/documentation.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/wave-train-runner-tick.test.mjs"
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
    "commits": false,
    "stop": "Stop after Phase 1 validation and private handover. Require separate approval and grant before execution. Hold on drift, failed gates, unclear custody or exhausted ceilings."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
