---
metadata_version: 1
artifact: proposal
change: upstream-framework-recap-auto-relay-01mas0jcf5yn5e5pgqg8q9yvst
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1076
---

# Relay reusable wave findings to the framework backlog

## Why

A downstream recap can identify a defect that affects every adopter. Manual copying risks duplicate briefs, private disclosures and messages to stale panes after Supervisor rotation.

## What Changes

- Document an optional private binding and separate permissions for upstream Later intake and a single Herdr notification.
- Classify findings during closeout, check for duplicates, validate new briefs and retain missed handoffs locally.
- Cover the instructions with contract tests and synchronize Supervisor and bundle patch versions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision` adds optional relay to the existing Wave-Train retrospective.

## Impact

scope_specs: release-train-supervision

The first five scope entries are primary scope_paths. The remaining ten parallel_companions cover only synchronized documentation, release metadata and assertions. Existing projects retain local closeout by default. No CLI, vault schema or runtime changes.

Phase 1 stops uncommitted at plan-ready for Supervisor charter-v1 review. The contract describes a prospective ceiling only. Require accepted review, approved freeze and separate bounded local grant before execution. Stop on material drift, lost custody, uncertain authority or exhausted limits. Protected finish requires separate authorization.

The integrated token budget permits at most 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change, with at most 20 packets, four rounds and 12 reviews.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Add opt-in upstream framework recap auto-relay and dynamic Herdr handoff for release-train-supervisor.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "tests/delivery-operations-supervisor.test.mjs",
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
    "Require a private binding and explicit Wave-Train authority for each external write or notification.",
    "Keep local findings local. Sanitize generic findings, deduplicate across all four lanes and strictly validate Later briefs.",
    "Resolve live Herdr targets dynamically and record missed handoffs without blocking local progress.",
    "Reserve upstream review, promotion and execution for its own Supervisor under separate grants.",
    "Keep the delivery-operations AGENTS.md chain below 24576 bytes and wiki-delivery-sync at 1.39.7."
  ],
  "nonGoals": [
    "No external commits, pushes, product edits or automatic upstream promotion.",
    "No changes to wiki-delivery-sync, delivery-operations AGENTS.md or current specs."
  ],
  "adaptableAssumptions": [
    "Reference placement and test grouping may follow existing conventions."
  ],
  "acceptance": [
    "Without binding and grants, closeout stays local. Only sanitized novel generic findings reach Later.",
    "One authorized live handoff covers new validated paths. Offline or ambiguous delivery leaves an unnotified record and permits local continuation.",
    "Contract tests preserve recap and custody requirements. Supervisor 1.31.5 and bundle 1.49.7 agree across distribution surfaces.",
    "Supervisor SKILL.md stays below 20400 bytes and within 500 lines."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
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
