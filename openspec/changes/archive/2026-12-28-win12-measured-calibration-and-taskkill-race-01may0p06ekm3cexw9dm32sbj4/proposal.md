---
metadata_version: 1
artifact: proposal
change: win12-measured-calibration-and-taskkill-race-01may0p06ekm3cexw9dm32sbj4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1137
---

# Measured Windows scheduling and cancellation race

## Why

Two Blacksmith Windows 12-shard runs show uneven shard wall times, including a 369-second evaluation shard and a 170-second light shard. Cancellation can replace the actionable failure when Windows taskkill races an exiting child.

## What Changes

- Calibrate and rebalance the twelve-shard layout with retained measurements; redistribute heavy Supervisor registrations and preserve test parity.
- Preserve the original cancellation error after confirmed child exit while retaining fail-closed handling for a live or unconfirmed child.
- Reconcile native scheduling drift, correct macOS guidance and synchronize the scoped distribution versions and companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling`: scheduling inventory, measured placement and race-safe cancellation.

## Impact

The listed scheduler, Supervisor adapter, fixture suites, delta spec and mechanical companions are prospective scope. Existing platform layouts and replay evidence remain compatible. Phase 1 ends with uncommitted drafts; charter review, exact plan approval and a separate bounded local grant precede implementation. Local commits in the contract are prospective, not Phase 1 authority. Protected finish and external runs require separate authority. Limits: 120 minutes, 12 reviews, 20 packets, four rounds, 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Measured Windows placement and full fixture evidence",
      "Fail-closed process cancellation",
      "Spec drift and distribution consistency"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Planning only until reviewed and separately authorized; preserve sibling scope and security controls."
    ],
    "tasks": [
      "1.1",
      "1.2",
      "1.3",
      "2.1",
      "2.2",
      "2.3",
      "3.1",
      "3.2"
    ],
    "gates": [
      "Affected suites",
      "Build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate and fixture duration parity"
    ]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Use measured Windows 12-shard evidence to rebalance native verification and preserve the original failure when cancellation races an exited child.",
  "scope": [
    "openspec/changes/win12-measured-calibration-and-taskkill-race-01may0p06ekm3cexw9dm32sbj4/**",
    ".github/AGENTS.md",
    "openspec/specs/native-test-scheduling/spec.md",
    "scripts/shard-weights.json",
    "scripts/test-shard.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "tests/delivery-operations-supervisor-evaluation.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/test-shard.test.mjs",
    "tests/fixture-shards.json",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Preserve every test, assertion, platform guard, fixture isolation, security control and aggregate V8 line, branch and function coverage.",
    "Preserve all historical calibration run IDs, replay ceilings and other platform layouts; preserve seven Supervisor worker load bounds at or below 1.05 and exactly 149 Supervisor titles with fixture duration parity.",
    "Fail closed when child exit cannot be confirmed after failed process-tree termination; preserve the original error only on confirmed exit.",
    "Keep README below 15,200 UTF-8 bytes and introduce zero candidate headroom alerts.",
    "Do not edit current specs directly; archive synchronizes the delta. Stop on material drift, missing custody, ambiguous authority or exhausted budget."
  ],
  "nonGoals": [
    "No publication, external runs or installed profile changes without separate authority.",
    "No changes outside the specified scope or sibling shadow-store ownership."
  ],
  "adaptableAssumptions": [
    "Shard durations are whole-shard observations, not per-file spans; use honest estimates and document uncertainty. Move shared runner registrations through existing import boundaries; stop for scope authority if necessary."
  ],
  "acceptance": [
    "Record runs 52266799586 and 52274185213 additively and use measured evidence for twelve-shard placement; independently test balanced assignments and preserve replay ceilings.",
    "Redistribute heavy evaluation registrations across the scoped Supervisor files while preserving title inventory, worker bounds and fixture-duration parity.",
    "Regression subtests deterministically exercise failed termination after confirmed exit and failed termination with a live or unconfirmed child.",
    "Reconcile twelve suites, the 78-file six-shard replay, measured twelve-shard calibration and placement in the native-test-scheduling delta, and correct the macOS concurrency documentation to six.",
    "Synchronize Supervisor 1.31.16, delivery-operations 1.49.23 and all scoped mechanical companions.",
    "Relocating `deterministic runner cancels, resumes, relays and settles` (`testRunnerSettlement`, 335s on run 52266799586; 84,733 ms in fixture-durations.json) reduces win8 contention and companion load. Treat peak <= ~240s as an evidence-bound target: if the isolated case still exceeds 240s on hosted CI, require a separate scope decision. Credit median at most 198s and peak approximately 240s only after comparable same-runner baseline and candidate measurements, all shards and five slowest suites, with no material slowdown, timeouts, OOM or new flakes."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/test-shard.test.mjs",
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
    "minutes": 120,
    "corrections": 3
  }
}
```
