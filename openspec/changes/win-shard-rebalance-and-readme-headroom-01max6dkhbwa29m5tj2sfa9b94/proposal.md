---
metadata_version: 1
artifact: proposal
change: win-shard-rebalance-and-readme-headroom-01max6dkhbwa29m5tj2sfa9b94
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1125
---

## Why

Wave-33 Windows shard 3/6 took 1310 seconds, largely because newly nested Wave-C cases ran serially under stale fixture weights. README at 15968 bytes also leaves only seven bytes after the candidate test fixture, making small edits fail the 16000-byte limit.

## What Changes

- Extract and balance heavy nested runner cases while retaining every scenario and assertion; update runner inventory and additive calibration.
- Add a 15200-byte README warning and reduce README size below it while retaining the existing hard limit and required content.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a tooling, test scheduling and documentation change: scope_specs: none; `skip_specs: true`.

## Impact

Only the paths in the Goal Contract are in scope. Existing CI test and README contracts remain compatible; candidate JSON gains a warning when the README crosses the warning threshold. The prescribed method and staged authority select Task-Guided delivery. Phase 1 ends with uncommitted drafts for Supervisor charter-v1 review; accepted review, exact freeze and separate `approve and run` are required before implementation. This prospective contract grants no current execution or commit authority. Protected finish remains separate. Limits: 1000000 tokens per invocation, 10000000 per run, 20000000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes, subject to tighter remaining bounds.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Preserve all fixture scenarios and rebalance registered runners with additive calibration",
      "README warning threshold and real byte headroom",
      "No new headroom alerts or weakened coverage"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only; no code, tests, README, commits or remote writes before accepted charter review and separate approval and run."
    ],
    "tasks": [
      "1.1",
      "1.2",
      "1.3"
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
  "outcome": "Rebalance the Windows Wave-C fixture workload and restore usable README byte headroom without losing coverage.",
  "scope": [
    "openspec/changes/win-shard-rebalance-and-readme-headroom-01max6dkhbwa29m5tj2sfa9b94/**",
    "README.md",
    "scripts/limits.json",
    "scripts/check-candidate.mjs",
    "scripts/shard-weights.json",
    "tests/check-candidate.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/test-shards.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json"
  ],
  "invariants": [
    "Preserve every assertion, scenario, fixture isolation, security finding and aggregate coverage; do not skip tests or weaken assertions.",
    "Preserve README links, anchors, version pins, disclosures, quickstart routing and documentation assertions.",
    "Do not edit skills/**, openspec/specs/**, docs/**, marketplace or CHANGELOG; introduce no new candidate headroom alerts.",
    "Preserve historical pinned calibration run IDs, spans and assignments; add new calibration evidence without rewriting history."
  ],
  "nonGoals": [
    "Publication, remote branch push, protected finish and spec changes."
  ],
  "adaptableAssumptions": [
    "Fixture grouping and calibrated estimates may be adjusted within scope; actual Windows CI timing needs separately authorized hosted evidence."
  ],
  "acceptance": [
    "Register balanced top-level runner tests for the nested heavy scenarios; exact inventory and balance tests preserve all scenarios and assertions.",
    "Target Windows shard 3/6 under 600 seconds; report measured hosted timing only after an authorized run, not as a local guarantee.",
    "Warn through the existing headroomAlerts convention at README size >= 15200 bytes; below 15200 produces no README warning and 16000 remains the hard cap.",
    "README is below 15200 bytes and documentation assertions pass; no new candidate headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/test-shard.test.mjs",
      "tests/check-candidate.test.mjs"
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
    "stop": "Stop at local finish readiness, scope or authority drift, failed gates, missing evidence or exhausted limits; independent review and protected finish require separate authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
