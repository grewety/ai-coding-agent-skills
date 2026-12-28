---
metadata_version: 1
artifact: proposal
change: three-minute-ci-matrix-and-heavy-suite-split-01maxk8nw6fswp53aw6egbdzxa
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1131
---

## Why

PR #1129 run 52232731767 shows Ubuntu at 145s, macOS at 165s and 207s, and six Windows shards at 165s, 228s, 472s, 296s, 663s and 178s. The Windows median is 262s and critical path 663s; three heavy suites dominate. The operator target is median at most 198s on each runner, with peak macOS and Windows shards near three minutes.

## What Changes

Split the three heavy outer suites into nine total files, rebalance deterministic scheduling and fixture estimates, expand the managed Windows matrix to twelve and maintain historical replays and fallback matrices. Preserve every test and aggregate coverage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

`native-test-scheduling` and `ci-supply-chain`: narrowly update the managed matrix size while preserving all other requirements.

## Impact

Phase 1 is planning only and leaves drafts uncommitted. Task-Guided execution follows accepted charter review, exact plan approval and a separate bounded local grant. The contract below describes prospective authority; it does not grant execution or external runs. Caps: 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes, subject to tighter remaining limits.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Exact test, assertion and aggregate coverage preservation",
      "Four-worker fixture and calibrated span parity",
      "Twelve-shard Windows and balanced macOS with historical replay protection",
      "Evidence-bound timing and scope authority"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is uncommitted planning only; implementation and external runs require separate authority."
    ],
    "tasks": [
      "1.1",
      "1.2"
    ],
    "gates": [
      "Affected suites",
      "Documentation",
      "Build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate"
    ]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reduce median hosted CI runtime to at most 198 seconds across Ubuntu, macOS and Windows, targeting peak macOS and Windows shards around three minutes while retaining the complete test and coverage inventory.",
  "scope": [
    "openspec/changes/three-minute-ci-matrix-and-heavy-suite-split-01maxk8nw6fswp53aw6egbdzxa/**",
    "CONTRIBUTING.md",
    "openspec/specs/native-test-scheduling/spec.md",
    "openspec/specs/ci-supply-chain/spec.md",
    ".github/AGENTS.md",
    ".github/workflows/ci.yml",
    "scripts/fixture-duration-parity.mjs",
    "scripts/matrix-parity.mjs",
    "scripts/shard-weights.json",
    "scripts/test-shard.mjs",
    "tests/check-candidate.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-briefs-intake.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-helpers.mjs",
    "tests/delivery-operations-supervisor-lifecycle.test.mjs",
    "tests/delivery-operations-supervisor-evaluation.test.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json",
    "tests/publishing.test.mjs",
    "tests/test-shard.test.mjs",
    "tests/test-shards.mjs",
    "tests/workflow-hardening.test.mjs"
  ],
  "invariants": [
    "Preserve every test, subtest and assertion once and aggregate V8 coverage; do not skip, weaken assertions or suppress findings.",
    "Preserve historical calibration run IDs, raw replay records, unsplit totals and replay ceilings; keep fallback matrices and win32/6, win32/8 and darwin/4 replays valid.",
    "Preserve fixture duration sums under the explicitly apportioned title splits and exact original per-run span sums across all four calibration tables; maintain isolated fixtures and four workers per split suite.",
    "Keep scripts/test-shard.mjs below 46000 bytes and at most 900 lines and introduce no candidate headroom alerts.",
    "Phase 1 changes only the change directory, with no commits; execution requires accepted charter review, exact approval and a separate bounded grant."
  ],
  "nonGoals": [
    "No changes to skills/**, specs other than the two narrow matrix-size updates, marketplace, CHANGELOG.md, docs/**, README.md or root AGENTS.md.",
    "No external runs, retries, push, publication, integration or closure without separate authority."
  ],
  "adaptableAssumptions": [
    "The supplied PR 1129 telemetry is pre-split evidence; fixture durations and host scheduling are estimates and do not establish achieved runtime.",
    "Move supervisor out of the legacy exemption only after verifying all registered fixture titles and duration totals; retain it if parity cannot be proven without weakening checks."
  ],
  "acceptance": [
    "Four runner, three supervisor and two briefs outer files retain the exact test inventory and isolated fixture behavior, with at least five registered fixtures per non-legacy four-worker suite.",
    "Blacksmith Windows has twelve shards, macOS has two balanced shards and Ubuntu remains one job; hosted fallback stays unchanged and every OS covers the inventory exactly once.",
    "All split spans sum to their exact original values in each of four tables, all weights use the existing formulas, replay ceilings and raw historical records remain unchanged and live inventory is 84.",
    "Focused suites, documentation, build, strict OpenSpec, issue metadata and candidate gate pass; compare aggregate coverage and retain evidence. Hosted timing acceptance requires separately authorized native runs and observed median at most 198 seconds per runner with peak Windows/macOS near three minutes."
  ],
  "gates": [
    ["npm", "run", "test:shard", "--", "--files", "delivery-operations-briefs.test.mjs,delivery-operations-briefs-intake.test.mjs,delivery-operations-supervisor.test.mjs,delivery-operations-supervisor-lifecycle.test.mjs,delivery-operations-supervisor-evaluation.test.mjs,delivery-operations-supervisor-runner.test.mjs,delivery-operations-supervisor-runner-preclaim.test.mjs,delivery-operations-supervisor-runner-recovery.test.mjs,delivery-operations-supervisor-runner-boundary.test.mjs"],
    [
      "node",
      "--test",
      "tests/test-shard.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/publishing.test.mjs",
      "tests/workflow-hardening.test.mjs"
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
    "stop": "Stop at local finish readiness or on material drift, missing custody, failed verification or exhausted authority; protected finish and external runs require separate grants."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
