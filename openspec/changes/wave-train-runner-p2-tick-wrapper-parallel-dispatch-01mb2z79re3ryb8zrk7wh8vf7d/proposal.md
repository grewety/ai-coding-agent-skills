---
metadata_version: 1
artifact: proposal
change: wave-train-runner-p2-tick-wrapper-parallel-dispatch-01mb2z79re3ryb8zrk7wh8vf7d
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1234
---
# Proposal

## Why

Read-only reconciliation can explain a stranded Driver but cannot reap a hung workload or resume an interrupted wave. A timer retry must preserve edits and avoid launching a second writer, even after the first launch loses its acknowledgement.

## What Changes

- Add opt-in `tick --once` for one bounded observation and action cycle on Windows, Linux, WSL2 native ext4 and macOS.
- Persist launch intent and cost before dispatch, contain detached workloads and recover only from verified exit.
- Freeze disjoint briefs before moving them and apply grant, card and portfolio limits at each action.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-pipeline` defines tick, wrapper and recovery behavior and clarifies exhausted status and UNKNOWN mergeability.
- `release-train-supervision` defines frozen parallel admission and live governance across slots.

## Impact

Issue #1234 (github_issue: 1234) covers runner phase 2 of 3. Preserve existing status, explain-slot, doctor, patrol, journal and host interfaces. Installation confers no launch authority. Keep current wiki versions and historical migration fixtures. Additional existing delivery-operations or wave-train test files qualify only for actual current Supervisor or bundle pins. The existing managed replacement fixture uses a historical version.

Planning artifacts live under `openspec/changes/wave-train-runner-p2-tick-wrapper-parallel-dispatch-01mb2z79re3ryb8zrk7wh8vf7d/**`. Phase 3 owns the host cutover and setup guide.

Only draft planning is authorized. Run `openspec validate --all --strict` and `node scripts/validate-openspec-metadata.mjs --require-issue`, then hand over without freeze or commit. Brief ceilings are 180 minutes, budgetMode unlimited, 12 reviews, 4 rounds and 20 packets. Stricter repository token limits and separate grants still apply. The proposed three correction cycles are independent of review limits. Gates below apply to future implementation.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Run one bounded tick that reconciles every active owner under holds and dispatches eligible disjoint frozen members exactly once per launch identity.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "tests/wave-train-runner-tick.mjs",
    "tests/wave-train-runner-derivation.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Require exclusive custody and full workload exit proof before replacement. Never judge or signal foreign owners.",
    "Keep observation and reaping independent of action authority. Recheck governance at each effect.",
    "Preserve dirty edits, cumulative costs, immutable membership and portfolio capacity across interruptions.",
    "Keep record-io.mjs unchanged. Respect the package, script, documentation and promoted spec limits in the design."
  ],
  "nonGoals": [
    "Exclude Phase 3 publication, merge, closeout, built-in JSON adapter, scheduler templates and legacy retirement.",
    "Reserve canonical spec edits for separately authorized archive promotion."
  ],
  "adaptableAssumptions": [
    "Helper boundaries, platform probes and test seams may vary within scope and custody guarantees."
  ],
  "acceptance": [
    "Prove race, crash, deadline, governance, recovery and parallel admission scenarios in the design on isolated fixtures. Preserve read-only derivation and legacy interfaces.",
    "Keep shard inventory stable. Run npm test on Linux and verify Windows and macOS via authorized native shards. Never run full unsharded Windows tests without explicit request.",
    "Synchronize Supervisor 1.33.0 and delivery-operations 1.58.0 with exact package inventories, guides and release checks."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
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
    "stop": "Stop after draft validation and private handover. Require separate approval and grant before implementation. Stop on custody uncertainty, drift, failed gates or exhausted bounds."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
