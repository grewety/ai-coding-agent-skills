---
metadata_version: 1
artifact: proposal
change: rebalance-windows-ci-shard-weights-01maw6kew9ekrcvdwq9dmqr87w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1105
---

# Rebalance the six Blacksmith Windows CI shards

## Why

Windows shard 4 takes 6m00s–6m54s while the other five finish in 2m14s–3m32s. In Verify skills run 52139924260, job 161226312869 ran both Delivery Operations briefs and supervisor. Each spanned over 260 seconds. The scheduler seeds them together and scores them using much shorter historical spans.

## What Changes

- Separate these suites on Windows six-way runs and rebalance their companions across all six shards.
- Replay the observed workload alongside existing historical checks. Target a 3–3.5 minute reduction in the code PR critical path, subject to comparable runner measurements.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Internal scheduling preserves the verification contract. `scope_specs: none` and `skip_specs: true` keep shared specs isolated from this work.

## Impact

Phase 1 may write only `openspec/changes/rebalance-windows-ci-shard-weights-01maw6kew9ekrcvdwq9dmqr87w/**` in the checkout. The five Goal Contract paths complete the exclusive scope for later work. No changes to APIs, dependencies, workflows or packages. Exclude `skills/**`, `.claude-plugin/marketplace.json`, `CHANGELOG.md`, `docs/**`, `openspec/specs/**`, `tests/delivery-operations-supervisor.test.mjs`, `tests/documentation.test.mjs` and `tests/release-notes.test.mjs`.

With `skip_specs: true` and zero native deltas, the Supervisor selected **Task-Guided** execution through `tasks.md`, following archived #1098. The Goal-First delta checks in `delivery-control.mjs` do not apply. The Goal Contract below records scope, acceptance and limits for that task.

Keep Phase 1 uncommitted pending Supervisor charter-v1 review, matching plan approval and a separate bounded `approve and run` execution grant. Only then may the Driver make previewed local commits in Phase 2. Stop at finish-ready or earlier on material drift, uncertain custody or exhausted limits. Run `tests/workflow-hardening.test.mjs` read-only to check `partitionTestFiles` against both Windows matrices.

## Review charter

```json
{
  "charter": {
    "clauses": ["Separate the two Windows hotspots", "Balance all six shards", "Preserve verification coverage"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is uncommitted planning only",
      "No shared spec edits or external runs"
    ],
    "tasks": ["1.1"],
    "gates": ["Shard tests", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

Integrated ceilings are 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 4 rounds, 20 packets and 120 minutes. Apply tighter remaining limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reduce the slowest Blacksmith Windows job by distributing the two long Delivery Operations suites across distinct shards without moving the bottleneck to another job.",
  "scope": [
    "scripts/test-shard.mjs",
    "scripts/shard-weights.json",
    "tests/test-shards.mjs",
    "tests/test-shard.test.mjs",
    "tests/fixture-shards.json"
  ],
  "invariants": [
    "Keep every test, platform, isolation boundary, behavioral and security assertion and aggregate V8 line, branch and function coverage.",
    "Preserve deterministic exact-once inventory, matrix_parity, shard_inventory and Linux, macOS and Windows replay limits.",
    "Keep scripts/test-shard.mjs below 46000 warning bytes, 50000 maximum bytes and 900 lines."
  ],
  "nonGoals": [
    "Change runner capacity, matrix size, public behavior, shared specs or skill distribution.",
    "Push to a remote, create or merge a PR, launch or retry CI, publish artifacts or run unsharded Windows npm test."
  ],
  "adaptableAssumptions": [
    "Seed and companion assignments may change within existing placement constraints. A single observed run supports a stress replay but cannot establish replacement medians."
  ],
  "acceptance": [
    "Briefs and supervisor stay apart on win32/6 for full and feasible partial selections, including weight perturbations.",
    "Replay run 52139924260 across six shards (1,772,428 ms total, 295,405 ms rounded mean). Require a worst summed span <= 375,000 ms and max-to-min spread <= 140,000 ms.",
    "Preserve historical lane, sum, spread and placement checks. If a required bound is infeasible, stop and report the conflicting constraints and best measured layout for review.",
    "Report before and after loads for every shard. Credit the 3–3.5 minute target only with comparable measured Windows job and PR times."
  ],
  "gates": [
    ["node", "--test", "tests/test-shard.test.mjs", "tests/native-test-scheduling.test.mjs", "tests/workflow-hardening.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["node", "scripts/validate-openspec-metadata.mjs", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {"commits": true, "stop": "finish-ready"},
  "budgets": {"minutes": 120, "corrections": 3}
}
```
