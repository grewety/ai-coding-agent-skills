---
metadata_version: 1
artifact: proposal
change: supervisor-stall-guard-and-herdr-alert-01mb5j2p8ttannb4my3q1dbvz2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1288
---
# Recover stalled Supervisors and alert operators locally

## Why

An interactive Supervisor can stop making progress while a train still has work and time. An idle pane can also mean a healthy wait, and a single pending card currently hides independent decisions behind it.

## What Changes

- Confirm stalls from independent observations and reserve bounded diagnostic attempts.
- Separate a contained analyzer from the successor that acquires exclusive custody.
- Track simultaneous slot incidents and one wave decision, with local A1 alerts for operator input.

## Capabilities

### Modified Capabilities

- `release-train-supervision` governs private patrol, decision concurrency and frozen peer eligibility.
- `herdr-supervision` governs interactive recovery and alert evidence on Core and Orca.

## Impact

Issue #1288 builds on the integrated six-suite tick split. Preserve ordinary patrol and legacy wave holds. Keep old records readable where identity is provable and hold ambiguous incidents. Deliver Supervisor 1.37.0 and delivery-operations 1.66.0 together under later authority. External push remains deferred to A2.

The brief limits work to 120 minutes, budgetMode `unlimited`, 12 reviews, 4 rounds and 20 packets. Stricter policy and grant limits apply. This draft grants no execution authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Recover confirmed stalled interactive Wave-Train Supervisors on Herdr Core and Orca without overlapping authority, and surface independent governance decisions locally.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/orca-driver-adapter.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/herdr-core-launch.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/references/orca.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "skills/AGENTS.md",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/herdr-supervision/spec.md",
    "tests/wave-train-watchdog.test.mjs",
    "tests/wave-train-runner-tick.test.mjs",
    "tests/wave-train-runner-tick-custody.test.mjs",
    "tests/herdr-selection.test.mjs",
    "tests/orca-environment-support.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Require repeated fresh stall evidence, proven absence of legitimate waits, active bounds, no pause, verified pins and exclusive durable reservation within three attempts per rolling 15 minutes.",
    "Contain diagnostics read-only. Require full predecessor exit, released or fenced custody, fresh live reconciliation and exclusive successor startup before dispatch or retirement.",
    "Keep decisions private and operator-controlled. Only verified unheld frozen peers may progress during independent slot holds. Preserve remote binding, pause, authority and spend checks.",
    "Keep 50 Supervisor files, scripts at most 900 lines and 50000 bytes each, runner-tick below 890 lines, two sh fences and no hc stop in herdr.md, README at most 15200 bytes and each projected spec below 45000 bytes."
  ],
  "nonGoals": [
    "No A2 push, new Driver reaper, wiki-delivery-sync edits, installed profile changes or edits to the locked 171-test inventory.",
    "No current spec edits before archive, live qualification, external runs, implementation, publication or commits in Phase 1."
  ],
  "adaptableAssumptions": [
    "Tune the deterministic stale interval and diagnostic size against qualified monitor evidence while retaining independent observations and hard bounds."
  ],
  "acceptance": [
    "Prove both transports reject unsafe analysis, false stalls, duplicate attempts and takeover races. Exercise successful recovery and private redaction.",
    "Verify simultaneous cards, durable retry across resolution, reply capacity, independent halts and local delivery failures. Preserve all six tick suites and package parity.",
    "Require separate live adapter evidence before enabling each route and green three-OS CI within the 300-second Blacksmith PR job ceiling before integration."
  ],
  "gates": [
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "node",
      "scripts/validate-openspec-metadata.mjs",
      "--require-issue"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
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
    "stop": "Stop after the first three gates and private Phase 1 draft handover. Require separate authority for implementation, commits, external runs, retries and protected finish."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
