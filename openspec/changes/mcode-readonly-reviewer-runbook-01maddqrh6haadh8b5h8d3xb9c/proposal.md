---
metadata_version: 1
artifact: proposal
change: mcode-readonly-reviewer-runbook-01maddqrh6haadh8b5h8d3xb9c
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/985
---

## Why

Operators requesting a second opinion need a safe way to share a committed diff without granting shell access or inheriting default MCP servers.

## What Changes

Add a standalone MiniMax Code playbook to the packaged Supervisor CLI reference. Cover inline packets and a dedicated read-only profile, then synchronize distribution pins and test the safety guidance.

## Capabilities

### Modified Capabilities

- `release-train-supervision` gains an explicit operator-request boundary for mcode.

## Impact

Only guidance, distribution metadata and tests change. Existing review runners and evidence requirements remain in force.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Add the operator-requested MiniMax Code (`mcode`) read-only / second-opinion reviewer playbook to `skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md` (and synchronize affected `release-train-supervisor` / `delivery-operations` mechanical companions and test assertions) so packaged Supervisor skills carry the exact safety and transport rules verified in `runbooks/adapters/mcode.md`.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs"
  ],
  "invariants": [
    "Keep mcode standalone and operator-requested. Preserve both review runners and all existing playbook assertions.",
    "Require smart permissions, zero tools or isolated read-only tools, and safe stdin and OAuth transport.",
    "Limit root AGENTS.md to byte-neutral pin swaps on lines 66 (Supervisor 1.24.0 to 1.24.1) and 107 (delivery-operations 1.40.2 to 1.40.3). Preserve 30,647 UTF-8 bytes, below the 30,720-byte warning threshold."
  ],
  "nonGoals": [
    "No runtime adapter, receipt verifier, profile edits, publication or PR operations."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Document lightweight inline and dedicated read-only profile reviews, committed diff transport, Windows stdin, permission and OAuth safeguards.",
    "Ship Supervisor 1.24.1 in delivery-operations 1.40.3 with synchronized guidance and regression assertions."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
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
    "minutes": 180,
    "corrections": 3
  }
}
```
