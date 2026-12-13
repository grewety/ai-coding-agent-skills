---
metadata_version: 1
artifact: proposal
change: harden-windows-direct-reviewer-help-settlement-01m9qjqx6fg1crswba79btm0gc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/918
---

# Proposal

## Why

Windows CI on PR #914 lost the native help probe before it could establish settlement. The parent discards the helper failure details, so the historical trigger remains uncertain.

## What Changes

Keep incomplete Windows Job observations pending within existing settlement bounds. Preserve strict help acceptance and report bounded supervisor failure details. Add offline regression coverage and synchronize the reviewer release.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- contained-independent-review covers transient Windows Job enumeration and helper failure reporting.

## Impact

The reviewer retains its success protocol and quotas. Drivers gain failure diagnostics. The Supervisor authorized local implementation and commits and retains independent review. Publication remains separate.

## Goal Contract
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Harden Windows Direct-CLI native help settlement against transient supervisor failures, surface bounded structured diagnostics and ship deterministic regression coverage with reviewer 0.38.25 and orchestration 1.28.25.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "tests/review-direct-runtime.test.mjs",
    ".claude-plugin/marketplace.json",
    "AGENTS.md",
    "CHANGELOG.md",
    "README.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/contained-independent-review"
  ],
  "invariants": [
    "Require proven quiescence, exit outcome and code zero for help. Preserve Job containment, descendant detection, capture limits and read-only review.",
    "Use deterministic offline tests without blind sleeps or active race probes."
  ],
  "nonGoals": [
    "No CI workflow, delivery or operations skill changes, CLI pin changes, publication or archive."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "A transient incomplete Job observation can settle only on fresh complete evidence. Persistent uncertainty fails closed.",
    "Helper failures report bounded structured causes without exposing reviewer data.",
    "All affected suites and distribution gates pass with zero headroom alerts and matching package versions."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/review-direct-runtime.test.mjs",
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
    "stop": "Stop at local finish-ready, material drift, unverified authority or budget exhaustion. No publication.",
    "commits": true
  },
  "budgets": {
    "corrections": 4,
    "minutes": 120
  }
}
```
