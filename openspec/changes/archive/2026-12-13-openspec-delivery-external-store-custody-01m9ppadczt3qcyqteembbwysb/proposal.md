---
metadata_version: 1
artifact: proposal
change: openspec-delivery-external-store-custody-01m9ppadczt3qcyqteembbwysb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/891
---

## Why

Fork maintainers need to verify plans without adding delivery files to the product.

## What Changes

Opt into a separate Git store for native planning, task progress and archive evidence. Preserve existing single-root behavior.

## Capabilities

### Modified Capabilities

- `openspec-integration` covers external store selection.
- `openspec-planning-and-freeze` covers two-root plan identity.
- `openspec-protected-finish` covers external archive custody.
- `lossless-closeout-evidence` covers separate store receipts.

## Impact

Delivery scripts, operator references and distribution metadata change together.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Verify external OpenSpec custody through archived receipt replay.",
  "scope": [
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/software-development/openspec-delivery/references/integration.md",
    "skills/software-development/openspec-delivery/references/workspace.md",
    "skills/software-development/openspec-delivery/scripts/change-guard.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-cli.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-policy.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs",
    "skills/software-development/openspec-delivery/scripts/protected-finish.mjs",
    "skills/software-development/openspec-delivery/scripts/records-maintenance.mjs",
    "docs/openspec-workflow.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/worker-runtime.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "skills/software-development/AGENTS.md",
    "tests/change-guard.test.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/openspec-integration.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs"
  ],
  "invariants": [
    "Preserve single-root checks and receipt formats",
    "No product-side delivery files",
    "Require both Git histories",
    "Never weaken planDigest, archive immutability, or receipt.json verification guarantees; fail closed on missing store commits or mismatched store/code bindings."
  ],
  "nonGoals": [
    "Non-Git stores or remote publication"
  ],
  "acceptance": [
    "Offline two-repository lifecycle passes and rejects drift"
  ],
  "adaptableAssumptions": [],
  "gates": [
    [
      "node",
      "scripts/test-shard.mjs",
      "--files",
      "tests/change-guard.test.mjs,tests/openspec-delivery.test.mjs,tests/openspec-integration.test.mjs,tests/claude-packaging.test.mjs,tests/well-known-skills.test.mjs,tests/release-notes.test.mjs,tests/documentation.test.mjs"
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
      "build"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Local commit for Supervisor review"
  },
  "budgets": {
    "minutes": 30,
    "corrections": 4
  }
}
```
