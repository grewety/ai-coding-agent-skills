---
metadata_version: 1
artifact: proposal
change: vault-scoped-wiki-records-root-01mb3nwb13v6tyf7k6e977w46p
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1300
---
# Isolate private records for each vault’s wiki project

## Why

Independent vaults all name their self-project wiki. Sharing the default directory can expose another vault’s inbox and budget, while simply switching directories can hide a revoked admission.

## What Changes

- Scope default self-project records to the vault and report the effective path in local env-probe output. Keep explicit bindings and verified legacy pins usable.
- Suppress shared records in fleet snapshots and warn once about unattributed legacy state.
- Require conclusive legacy evidence checks before rewriting, promoting or dispatching a brief, including from an independently installed Supervisor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `xdg-records-layout` defines self-project identity and platform defaults.
- `delivery-wiki-fleet-status` isolates observations and identifies collisions.
- `delivery-wiki-onboarding` covers effective local paths, diagnosis and runtime upgrades.
- `external-contribution-intake` protects admission and dispatch across both stores.

## Impact

Unpinned self-projects start with separate records. Operators can inspect old state privately and retain verified explicit bindings. Existing generic projects, configuration, cache and vault bus paths stay unchanged.

Publishable companions for later implementation include wiki-delivery-sync and @grewety/delivery-wiki 1.50.0 → 1.51.0, release-train-supervisor 1.37.0 → 1.38.0 for dispatch, and delivery-operations 1.69.0 → 1.70.0. Synchronize scaffold, marketplace, README, changelog, ownership guides, installation and workflow docs and their checks. Include the 1.50.0 → 1.51.0 CLI alignment in `docs/openspec-installation.md`. Route `scripts/wiki-context.mjs` pause reads through the shared resolver and document that behavior in `references/runtime-provenance.md`.

Update the existing Supervisor `references/contribution-analyst.md` in place (lines 40 and 50). For wiki, `XDG_STATE_HOME` supplies only the fallback base. A verified legacy self-binding or a sole explicit CLI or environment root without a binding excludes the unused default. Even marker-free wiki dispatch requires a verified `vault` in the Orca binding or Herdr request. Hold dispatch if verification fails.

## Goal Contract

Phase 1 permits only this plan and private handover. Current specs await authorized synchronization. The 120-minute, $30 and 12-review ceilings confer no spend or review authority. Retain integrated token limits, 20 packets and four rounds. Use sharded coverage on Windows unless explicitly authorized otherwise.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Give independent wiki vaults distinct private records by default across readers, writers and admission, while holding unsafe dispatch and preserving verified legacy pins.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-fleet-status.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-context.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-brief-grooming.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-vault-lock.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/local-config.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md",
    "skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md",
    "skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs",
    "skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/xdg-records-layout/spec.md",
    "openspec/specs/delivery-wiki-fleet-status/spec.md",
    "openspec/specs/delivery-wiki-onboarding/spec.md",
    "openspec/specs/external-contribution-intake/spec.md",
    "tests/wiki-fleet-status.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-supervisor-evaluation.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/xdg-records.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "docs/openspec-installation.md",
    "docs/openspec-operator-runbook.md",
    "AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "README.md",
    "CHANGELOG.md"
  ],
  "invariants": [
    "Resolve the self-project from verified vault context. Keep strict non-wiki bindings, unscoped config and runtime pins, cache and bus isolation, explicit custody and canonical ambiguity checks.",
    "Keep fleet offline, read-only and subprocess-free. Suppress shared records observations. Never infer legacy absence from a new root, stripped markers or failed reads.",
    "Preserve isolated installs. Keep the shared self-project resolver in the existing wiki-delivery-sync/scripts/local-config.mjs. Add no files and retain 58/60 wiki files and the unchanged 39 runtimeNames entries including wiki-pitfalls.mjs. Retain both exact 38-entry and 39-entry upgrade inventories. Keep Supervisor at 50 with no new files. Keep the delivery AGENTS chain at or below 24430 bytes and below 24576 bytes.",
    "Respect scripts/limits.json unchanged. Keep wiki-help.mjs below 50000 bytes, wiki SKILL.md at most 18450 bytes and synchronized external-contribution-intake below 45000 bytes."
  ],
  "nonGoals": [
    "No project rename, global layout change, config scoping, automatic migration, pin replacement, new authority, real installation edits or publication."
  ],
  "adaptableAssumptions": [
    "Diagnostic prose may vary while preserving package independence, stable codes, path semantics and privacy."
  ],
  "acceptance": [
    "Hold marker-free wiki dispatch without a verified vault. In tests/delivery-operations-supervisor.test.mjs change only the existing fixture at lines 846-851 to supply a verified vault for wiki. Preserve all 171 tests and their titles.",
    "Prove zero cross-vault observations with matching names and metadata, canonical alias equality, private ID stability, copied ID and override collisions, platform precedence, invalid settings and XDG layouts. Verify the shared ID vector in both packages, vault-specific wave-train.pause reads and a pinned legacy binding with XDG_STATE_HOME set. With the same state base and no self-binding, test --records-root, RECORDS_ROOT and OPENSPEC_DELIVERY_RECORDS_ROOT individually against a different unused default. Require success for each and refusal on conflicting explicit paths.",
    "Prove fleet subprocess traps, independent lane and bus fields, clean healthy diagnostics, single legacy advisories and one effective wiki env-probe row with promotion policy intact.",
    "Exercise intake, check, promotion, grooming and isolated installed dispatch against conflicting sources, stripped markers, absent new intake, legacy associations, revocations, unreadable stores and verified pinned runs.",
    "Verify fresh and upgraded vaults, ownership refusals, CLI dist, isolated bundles, synchronized versions, guides, tests and headroom on supported platforms. Report missing native evidence."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/xdg-records.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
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
      "node",
      "--test",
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
    ],
    [
      "npm",
      "test"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after the single authorized planning commit and private handover for charter-v1 review. Require separate approval and execution authority. Hold on drift, custody gaps, failed gates or budget exhaustion."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
