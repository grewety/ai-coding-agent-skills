---
metadata_version: 1
artifact: proposal
change: observe-direct-runtime-post-leader-grace-01mb9gnzhyyerdyd5m8aw26jnh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1305
---
# Proposal

## Why

On WSL2, a Windows helper such as `reg.exe` can briefly outlive a successful Claude help or version command. The Linux subreaper immediately reports `surviving-descendants`, blocking candidate preparation before the reviewer starts.

## What Changes

Allow up to 250 ms inside the existing metadata deadline for helpers to exit naturally after a zero exit. Require complete settlement and preserve every failure path. Keep review execution, host configuration and receipt formats compatible.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` defines the deadline, eligibility and required evidence for metadata settlement.

## Impact

Patch `autonomous-implementation-review` from 0.44.0 to 0.44.1 and the Claude `autonomous-orchestration` bundle from 1.34.0 to 1.34.1. Keep `openspec-development` and all five single-root mirrors unchanged at 1.34.0. Synchronize scoped tests, references, guides, indexes and release notes.

## Standing brief ceilings

These limits constrain later authorized work. This draft grants no execution or spending authority.

```json
{
  "maxMinutes": 120,
  "reviewBudget": {
    "schemaVersion": 2,
    "mode": "tokens",
    "maxInvocationTokens": 1000000,
    "maxRunTokens": 10000000,
    "maxChangeTokens": 20000000,
    "maxPackets": 20,
    "maxRounds": 4
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Eliminate deterministic WSL2 interop `surviving-descendants` false failures during `observeDirectRuntime` metadata checks (`claude --help` / `--version`) in `review-candidate.mjs --prepare` by passing a bounded `postLeaderGraceMs` (up to `250ms`, matching `worker-handoff.mjs`) when `metadata: true` is set in `superviseReview`.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.py",
    "tests/review-direct-runtime.test.mjs",
    "tests/review-direct-receipts.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/bounded-worker.test.mjs",
    "openspec/specs/contained-independent-review/spec.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "**Strict containment preserved:** Never weaken process-group/subreaper containment, quiescent checks, `noFork` enforcement, or timeout caps; any descendant still alive after the bounded `<= 250ms` grace window MUST still fail closed and be reaped cleanly.",
    "**Metadata-only scope:** Only `metadata: true` probes (`--help` / `--version` runtime observation) receive the bounded post-leader grace, and only when the leader itself exits cleanly (`code === 0`).",
    "**Cross-platform parity:** Preserve Linux, macOS, and Windows metadata supervisor behavior (`windowsMetadataSupervisor` and POSIX subreaper paths) without introducing platform-specific bypasses."
  ],
  "nonGoals": [
    "Disabling WSL2 interop globally or altering reviewer `host.json` schemas.",
    "Adding post-leader grace to actual review executions (`metadata: false`), non-zero exits, or arbitrary background daemons."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "A synthetic WSL2-style helper that exits naturally about 50 ms after a successful metadata leader permits quiescent version and help observation.",
    "Reject and reap surviving descendants at the grace limit. Preserve earlier timeout, cancellation, quota and signal failures, parser checks and full review behavior.",
    "Verify native containment on Linux, macOS and Windows, unchanged receipt acceptance and isolated patch releases with matching guides and tests."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/bounded-worker.test.mjs",
      "tests/review-direct-runtime.test.mjs",
      "tests/review-direct-receipts.test.mjs",
      "tests/review-candidate.test.mjs"
    ],
    [
      "node",
      "--test",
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
      "test"
    ],
    [
      "npm",
      "run",
      "test:security"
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
    "stop": "Stop after draft validation and handover. Require separate authority for review, freeze, implementation, commits and finish. Stop on pause, drift, missing custody or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
