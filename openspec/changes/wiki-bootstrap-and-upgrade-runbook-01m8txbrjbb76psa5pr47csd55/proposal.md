---
metadata_version: 1
artifact: proposal
change: wiki-bootstrap-and-upgrade-runbook-01m8txbrjbb76psa5pr47csd55
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/178
---

# Proposal

## Why

Operators need a repeatable, safe way to establish and update delivery wiki vaults as the packaged runtime evolves. Existing vaults lack durable package baseline provenance, making drift and customized files difficult to assess.

## What Changes

- Record portable, secret-free baseline provenance on initialization and successful upgrade; expose baseline and drift in offline dry-run and doctor.
- Supply an agent-executable bootstrap and migration runbook and copyable prompts with explicit, separate root-specific write authority.
- Preserve customized and unowned content, fail closed on uncertain provenance, and synchronize skill and bundle versions, companion documentation and tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: baseline-aware vault initialization, safe upgrade preview, and guided bootstrap and migration.

## Impact

The optional wiki skill, delivery operations bundle, capability spec, packaging and user documentation change. Existing vaults remain supported through a safe legacy reconciliation path; no target repository or installed profile is modified by this planning work. Local implementation, protected publication and external operations require their respective authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Package an agent-executable bootstrap and migration runbook, persist secret-free baseline provenance for delivery wiki vaults, and provide safe operator prompts for bootstrap and upgrades.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/delivery-wiki",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    ".claude-plugin/marketplace.json",
    "tests/delivery-operations.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Never record machine-local absolute paths, usernames, hostnames or secrets in tracked baseline provenance.",
    "Preview upgrades before writes; never silently overwrite unowned or customized files, and preserve briefs, decisions and local bindings.",
    "Prompts declare preview and separate authorization for vault and target repository writes.",
    "Keep the delivery-wiki current spec at most 45000 bytes and the skill at most 50 files."
  ],
  "nonGoals": [
    "Automatically mutate target repositories or silently overwrite customized files.",
    "Require live network access for local provenance inspection or upgrade dry runs."
  ],
  "adaptableAssumptions": [
    "Existing vaults may lack provenance and require explicit, safe baseline establishment or manual reconciliation.",
    "Current ownership manifests and package contents may not retain historical template bytes; never claim an unavailable comparison."
  ],
  "acceptance": [
    "Clean init records portable provenance; doctor and offline dry-run report baseline and actionable differences or explicit uncertainty.",
    "Upgrade preserves customization, validates provenance, previews and requires explicit confirmation before mutation.",
    "Runbook and copyable prompts guide multi-project bootstrap and migration with distinct authority boundaries.",
    "Skill and bundle version 1.6.0 and affected documentation and tests are synchronized."
  ],
  "gates": [
    [
      "npm",
      "test"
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
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop for scope drift, unresolved provenance ambiguity, unsafe overwrite, exhausted budgets, or separate authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```
