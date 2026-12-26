---
metadata_version: 1
artifact: proposal
change: openspec-probe-timeout-and-diagnostics-01maqjp5jaxpj1fhxf28ga01x7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1036
---

# OpenSpec readiness on slow filesystems

## Why

A clean update preview can take 3.1 seconds on a slow filesystem. The shared three-second discovery limit kills that check and directs operators to investigate skill changes even when the preview would have passed.

## What Changes

Give each offline OpenSpec JSON readiness check 15 seconds. Keep lightweight discovery and explicit online checking at three seconds. Report the command and budget when a timeout blocks doctor, env-probe or wave-plan readiness lint.

## Capabilities

### Modified Capabilities

- `openspec-integration` defines the Supervisor's probe budgets and timeout diagnostics.

## Impact

The wiki probe host and its supervisor tests own the behavior. Companion changes are limited to release pins, packaging verification and guidance. The current spec path is reserved for eventual promotion. Existing JSON shapes, installation requirements and admission rules remain compatible.

Phase 1 permits the proposal issue, validation, charter review and one local plan commit after a clean review. Stop at frozen-plan. Implementation, publication and PR creation require separate authority. The gates below describe acceptance of the future outcome.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Allow healthy OpenSpec 2.4.2+ readiness checks to complete on slow filesystems and report the exact check and effective timeout when a probe expires.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe-host.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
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
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/openspec-integration/spec.md"
  ],
  "invariants": [
    "Keep installation and project minimums, skillsScope, workset custody, onlyRoutes and all local and global update admission checks fail-closed.",
    "Preserve sanitized environments, OPENSPEC_NO_UPDATE_CHECK=1 for offline checks, shell: false and windowsHide: true.",
    "Keep private paths, usernames, worksets and child output out of diagnostics and tracked examples."
  ],
  "nonGoals": [
    "No OpenSpec CLI changes, preview bypass, new online checks or unrelated env-probe schema changes.",
    "No unrelated package edits, installed profile updates or publication."
  ],
  "adaptableAssumptions": [
    "The shared runner may carry timeout details internally without adding public inventory fields."
  ],
  "acceptance": [
    "Each offline OpenSpec JSON readiness command gets 15000 ms by default. Lightweight discovery and explicit online checking with openspec version --json --check retain the 3000 ms default. Tests can override the budget.",
    "Timeouts block readiness and identify the exact command and effective milliseconds. Other failures retain existing diagnostics.",
    "Deterministic supervisor fixtures cover both budgets, slow success, timeouts and admission regressions. Synchronize wiki and delivery-operations versions, packaging and operator guidance."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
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
    "stop": "frozen-plan"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
