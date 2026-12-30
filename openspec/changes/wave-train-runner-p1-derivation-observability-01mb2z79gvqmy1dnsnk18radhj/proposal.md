---
metadata_version: 1
artifact: proposal
change: wave-train-runner-p1-derivation-observability-01mb2z79gvqmy1dnsnk18radhj
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1231
---
# Proposal

## Why

Legacy status shows wave progress but cannot explain whether a specific slot has a live owner, fresh review evidence or a safe next action. Operators need that distinction before a scheduler can reconcile interrupted work.

## What Changes

- Define private, single-writer slot and wave checkpoints with portable custody helpers.
- Derive one advisory outcome from verified ownership, wiki briefs, Git worktrees, candidate `tasks.md`, GitHub PR snapshots, Refinery lock state and runner checkpoints with receipts.
- Extend status and add explain-slot and timer-context doctor with equivalent human and JSON output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-pipeline` gains read-only slot reconciliation and scheduler diagnostics.

## Impact

Phase 1 of three retains the current pipeline, state.json, event cursor, settlement checks and all legacy commands. No scheduler installation, detached wrappers, tick loop, PR creation, Refinery merge or migration. The two helpers add no service dependency. Update packaging inventories, current pins, changelog, setup and recovery guidance together. Only existing pins may change in AGENTS.md files.

Only uncommitted planning is authorized for issue #1231. Run `openspec validate --all --strict` and `node scripts/validate-openspec-metadata.mjs --require-issue`, publish the private draft handover and stop. The commands below are future implementation gates. The repository’s `openspec-low-touch` token policy in `AGENTS.md` and the active Supervisor phase grant govern spending and review limits. The proposed three local corrections are separate from review counts. No freeze, implementation, commit, external run or finish authority follows.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Explain the next safe Wave-Train action per slot and diagnose scheduler readiness without performing any action.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-derivation.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/handover.md",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs-lab/guides/wave-train-runner-setup.md",
    "docs/openspec-workflow.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "openspec/changes/wave-train-runner-p1-derivation-observability-01mb2z79gvqmy1dnsnk18radhj/**",
    "tests/wave-train-runner-derivation.mjs",
    "tests/wave-train-watchdog.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs"
  ],
  "invariants": [
    "Only the runner owns the two private checkpoint formats. Treat Driver handovers as untrusted. Never dispatch or mutate from inspection.",
    "Apply safety guards first. Hold on uncertainty and require exact candidate evidence and complete PR discovery.",
    "Preserve legacy runner behavior and all custody controls across Windows, Linux, WSL2 native ext4 and macOS.",
    "Limit the package to 48 files, runner to 45500 bytes, Supervisor SKILL.md below 20400 bytes and at most 500 lines, AGENTS.md chain to 24576 bytes and promoted spec to 38250 bytes."
  ],
  "nonGoals": [
    "No tick, launch, process control, publishing, merge, database, new cursor journal or legacy cutover.",
    "Reserve the current spec path for separately authorized archive promotion."
  ],
  "adaptableAssumptions": [
    "Internal helper boundaries, probe adapters and fixture organization may vary within scope."
  ],
  "acceptance": [
    "Import tests/wave-train-runner-derivation.mjs from the unsharded tests/documentation.test.mjs using plain node:test (matching tests/wave-train-watchdog.mjs) so calibrated runner fixture inventories remain unchanged.",
    "Run npm test on native Linux. Verify native Windows and macOS through the hosted CI matrix and its applicable shards. Full unsharded npm test on Windows requires explicit operator request. Simulated fixtures cannot substitute for native CI.",
    "Exercise every decision row, precedence collision, forged handover, custody fault and unavailable observation with deterministic fixtures.",
    "Human and JSON views agree on evidence and next action. Mutation spies and before/after snapshots prove read-only behavior and legacy compatibility.",
    "Synchronize Supervisor 1.32.0 and delivery-operations 1.57.0 across packaging, guides and tests. Preserve every existing operator safeguard."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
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
    "stop": "Stop at draft validation and handover. Require separate approval and a bounded grant for implementation. Stop on drift, failed gates, uncertain custody or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
