---
metadata_version: 1
artifact: proposal
change: shadow-store-driver-guard-01mavtv35fvpa5aak845ak46nq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1094
---

## Why

A sandboxed Driver can mistake an absent product spec tree for a project that needs initialization. Copying the resulting stubs into the vault risks replacing richer specifications.

## What Changes

Identify shadow stores during readiness lint, add the product write restriction to Driver instructions and repeat the check on the integration worktree. Preserve ordinary in-repository workflows and all existing approval boundaries.

## Capabilities

### Modified Capabilities

- `delivery-wiki` reports store evidence and unexpected local files.
- `release-train-supervision` carries the restriction through dispatch and integration.

## Impact

Update both skills, their distribution pins, synthetic tests and operating guidance. The Operator retains phase authority. No store migration or publication is included.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Prevent sandboxed Drivers from creating untracked `openspec/` directories inside product repositories when a project stores its OpenSpec specs in a shadow/external store inside the delivery wiki vault, and warn/fail-closed before integration if untracked `openspec/` stubs appear.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs",
    "skills/delivery-operations/release-train-supervisor/references/dispatch.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "docs/delivery-operations.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "tests/well-known-skills.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/claude-packaging.test.mjs",
    "CHANGELOG.md",
    "README.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/documentation.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs"
  ],
  "invariants": [
    "Preserve user files and require explicit diff verification before any shadow spec overwrite.",
    "Keep paths portable and synthetic, leave delivery-operations AGENTS.md untouched and both projected specs below 45000 bytes.",
    "Respect AGENTS.md, store custody and operator grants. Use Linux Node for metadata validation."
  ],
  "nonGoals": [
    "No push, PR, merge, archive, store migration or installation changes."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Lint distinguishes shadow and configured stores from tracked projects and identifies product stubs.",
    "Driver instructions prohibit product OpenSpec writes for guarded projects. Integration checks preserve files and flag drift.",
    "Synthetic tests, documentation and package versions agree."
  ],
  "gates": [
    [
      "node",
      "scripts/validate-openspec-metadata.mjs",
      "--require-issue"
    ],
    [
      "openspec",
      "validate",
      "shadow-store-driver-guard-01mavtv35fvpa5aak845ak46nq",
      "--strict"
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
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/documentation.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "npm",
      "test"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop after local verification and handover for Supervisor review."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 3
  }
}
```
