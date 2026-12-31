---
metadata_version: 1
artifact: proposal
change: ci-five-minute-shard-ceiling-and-doc-suite-split-01mb3vc066965vrk9884gahk21
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1261
---
# Proposal

## Why

Windows 3/12 spent 811,810 ms in the documentation entry point in run 52749950330. Five imported suites share that process. Moving companions between shards cannot divide the work inside it. The required check also lacks elapsed-time diagnostics for successful jobs.

## What Changes

Move the five suites to independently scheduled files and retain every fast check. Predict long suites locally and measure complete job durations in the required PR check. Report both thresholds as advisories. Refresh weights from post-#1252 run 52834254255 and this PR. Split Supervisor only if its own live shard exceeds 240 seconds after unbundling.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` governs independent discovery, isolation and calibrated prediction.
- `ci-supply-chain` governs focused coverage and the required check on native PRs.

## Impact

The contract lists the product scope. Planning stays under `openspec/changes/ci-five-minute-shard-ceiling-and-doc-suite-split-01mb3vc066965vrk9884gahk21/**`. Synchronize only the two named specs at archive. Existing local documentation commands, hosted fallback and the required check name remain compatible. The jobs API adds a read dependency only on eligible PRs.

### Operator authority

Use Goal-First delivery for the ordered evidence and conditional scope. Phase 1 permits only planning, strict change validation, issue metadata and candidate checks and private handover. The standing `openspec-low-touch` budget uses `tokens` mode with limits of 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change. The remaining ceilings are 12 reviews, 4 rounds, 20 packets and 180 minutes. No grant follows from these ceilings.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Independently schedule five bundled suites and report advisory Blacksmith PR timing from calibrated predictions and observed jobs.",
  "scope": [
    "scripts/limits.json",
    "scripts/check-candidate.mjs",
    "scripts/fixture-duration-parity.mjs",
    "scripts/test-shard.mjs",
    "scripts/shard-weights.json",
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    "openspec/specs/native-test-scheduling/spec.md",
    "openspec/specs/ci-supply-chain/spec.md",
    "tests/documentation.test.mjs",
    "tests/docs-site.mjs",
    "tests/docs-site.test.mjs",
    "tests/openspec-policy-context.mjs",
    "tests/openspec-policy-context.test.mjs",
    "tests/wave-train-watchdog.mjs",
    "tests/wave-train-watchdog.test.mjs",
    "tests/wave-train-runner-derivation.mjs",
    "tests/wave-train-runner-derivation.test.mjs",
    "tests/wave-train-runner-tick.mjs",
    "tests/wave-train-runner-tick.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-core.test.mjs",
    "tests/fixture-shards.json",
    "tests/fixture-durations.json",
    "tests/test-shards.mjs",
    "tests/test-shard.test.mjs",
    "tests/native-test-scheduling.test.mjs",
    "tests/check-candidate.test.mjs",
    "tests/workflow-hardening.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/publishing.test.mjs"
  ],
  "invariants": [
    "Preserve all full and fast checks, Linux process isolation, security fixtures, aggregate V8 coverage and deterministic historical replay bounds.",
    "Keep both synchronized specs below 38,250 bytes. Preserve hosted capacity, native action parity and least privilege.",
    "Timing overruns produce warnings only. Preserve aggregate result checks and reject invalid evidence on eligible routes."
  ],
  "nonGoals": [
    "No production packages, root guidance, installation guides, schemas, benchmark workflow or unrelated specs. No changes to native runner counts.",
    "Defer blocking enforcement and Windows 10/12 and 2/12 optimization toward 270 seconds to a follow-up brief."
  ],
  "adaptableAssumptions": [
    "Provisional weights may change with same-PR measurements. The Supervisor split requires a qualifying post-promotion observation."
  ],
  "acceptance": [
    "Run all 17 fast suites and every native file exactly once per OS with complete calibrated inventories.",
    "Report predictive alerts above 200000 and 240000 ms and observed warnings above 300 seconds without failing otherwise successful checks.",
    "Require green Verify skills jobs across all 15 Blacksmith entries, advisory timing output and refreshed calibration and active placement weights from post-#1252 run 52834254255 and this PR before final review."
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
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/test-shard.test.mjs",
      "tests/native-test-scheduling.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/workflow-hardening.test.mjs",
      "tests/ci-supply-chain.test.mjs",
      "tests/publishing.test.mjs"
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
    "stop": "Stop after uncommitted Phase 1 drafts, strict validation and handover. Separate grants required for implementation, commits, external runs, retries and finish."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 4
  }
}
```
