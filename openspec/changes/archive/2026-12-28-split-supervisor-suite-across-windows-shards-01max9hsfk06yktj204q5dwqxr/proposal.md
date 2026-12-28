---
metadata_version: 1
artifact: proposal
change: split-supervisor-suite-across-windows-shards-01max9hsfk06yktj204q5dwqxr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1128
---

# Split Supervisor tests across Windows shards

## Why

PR #1126 run 52211127674 reported Windows shard 3 at 1015 seconds, including 971.81 seconds for the Supervisor suite; the other Windows shards took 178–310 seconds. Its four internal estimated fixture loads are already [682515, 682514, 682514, 682514] ms. Splitting work across two independent runners could reduce the critical path to 8–9 minutes, but that is a forecast, not an observed result.

## What Changes

Partition the existing Supervisor and Wave-Train runner scenarios into two outer test files and assign them to distinct Windows shards. Keep complete inventory and isolation checks, update scheduling and calibration, and retain every historical replay. The split must not weaken coverage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. scope_specs: none. This is test scheduling, not a change to product capabilities.

## Impact

Only the paths in the Goal Contract are in scope. No skill or package changes. Phase 1 produces uncommitted planning artifacts only; accepted Supervisor charter-v1 review, matching plan approval and a separate bounded execution grant are required before implementation. Remote runs, publication and closure require separate authority.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Preserve exact test and assertion inventory and isolated fixtures",
      "Split and balance Supervisor workload across distinct Windows shards",
      "Preserve historical calibration and replay limits"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is uncommitted planning only",
      "No skills, shared specs, documentation or external runs"
    ],
    "tasks": [
      "1.1",
      "1.2",
      "1.3",
      "1.4"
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

Integrated ceilings: 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets, four rounds and 120 minutes, subject to remaining limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reduce the Blacksmith Windows critical path below 10 minutes by distributing the complete Supervisor workload across two outer shards while preserving all coverage.",
  "scope": [
    "openspec/changes/split-supervisor-suite-across-windows-shards-01max9hsfk06yktj204q5dwqxr/**",
    "scripts/fixture-duration-parity.mjs",
    "scripts/shard-weights.json",
    "scripts/test-shard.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/test-shards.mjs",
    "tests/test-shard.test.mjs",
    "tests/workflow-hardening.test.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json"
  ],
  "invariants": [
    "Preserve every test, subtest, inline check, assertion, runner title inventory check, fixture isolation, security behavior and aggregate V8 line, branch and function coverage; no skipped or duplicated tests or weakened checks.",
    "Keep both four-worker fixture partitions balanced, enforce distinct Windows shards and preserve existing hotspot separation and replay ceilings.",
    "Preserve historical calibration run IDs, original unsplit totals, replay ceilings and raw blacksmithWindowsReplay records; label inventory-keyed span apportionment as estimates, not observations.",
    "No new candidate headroomAlerts; no edits to skills, shared specs, marketplace, changelog, documentation or README."
  ],
  "nonGoals": [
    "Change matrix size or runner capacity; run full unsharded npm test locally on Windows without explicit request.",
    "Commit in Phase 1, push, publish, trigger external runs or modify current specs."
  ],
  "adaptableAssumptions": [
    "Fixture grouping and viable seed placements may be refined under existing constraints; a half-time estimate is not a measured result."
  ],
  "acceptance": [
    "Exact pre-change versus combined post-change title inventories including runner-generated cases, subtests and inline checks demonstrate one-to-one preservation; isolate fixture state and compare aggregate coverage on comparable runners.",
    "Register both suites for native worker scheduling and duration parity; report four worker totals per suite and complete exact-once file assignment on all native layouts.",
    "Apportion original Supervisor spans by summed fixture durations in all four inventory-keyed span tables, prove each pair sums to its original total, and derive all four weight maps using their existing formulas. Retain historical run IDs, unsplit totals, replay ceilings and raw blacksmithWindowsReplay records; add PR 1126 run 52211127674 as additive evidence and assert Windows separation including feasible partial inventories.",
    "Update only the live-inventory count from 77 to 78, retaining replay 52139924260 at 77; update pinned win32/6, win32/8, darwin/2 and darwin/4 layout fingerprints only after balance, hotspot separation and replay-ceiling tests pass.",
    "Report modeled shard loads and comparable hosted Windows measurements; claim under 600 seconds only after an independently authorized comparable hosted run. If measured target or constraints cannot be met, report the limitation and stop."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/test-shard.test.mjs",
      "tests/workflow-hardening.test.mjs",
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
      "node",
      "scripts/validate-openspec-metadata.mjs",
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
    "stop": "Stop on material drift, failed gates, lost custody, exhausted budgets or finish-ready; Phase 1 permits no commit and execution requires accepted charter review, exact plan approval and a separate bounded grant."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
