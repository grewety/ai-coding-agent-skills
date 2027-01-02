---
metadata_version: 1
artifact: proposal
change: rebalance-blacksmith-macos-shard-weights-01mbadrtn492d0cmrwbbzsd9fd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1321
---
# Balance Blacksmith macOS test shards

## Why

Run 53251720752 passed the individual test shards but failed the first attempt’s 300-second job guard. Both expensive review suites landed on shard 1, which took 321 seconds while shard 2 took 199.

## What Changes

- Calibrate live macOS placement with the second attempt’s complete file timings and separate the two review suites.
- Guard the projected peak and gap with a deterministic replay that also detects the original failure.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` updates the deterministic native verification matrix in `openspec/specs/native-test-scheduling/spec.md` to account for run 53251720752 and separate the two review suites on macOS.

## Impact

The change covers calibration, the shard scheduler and its regression tests. The change-local delta targets `openspec/specs/native-test-scheduling/spec.md` for later synchronization. Keep CI workflows, public flags, Windows scheduling and packaged skills unchanged. Phase 1 stops at the validated, uncommitted draft for Supervisor charter review. Freeze, implementation, review launches, pushes and hosted runs require separate authority.

## Goal Contract

The ceilings are 120 minutes, 12 reviews, four rounds and 20 packets. Token limits are 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. Allow at most three corrections within four rounds.

```json
{"charter":{"boundaries":["Read-only sandbox cannot execute shell commands or rehash external files"]}}
```

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Balance the two Blacksmith macOS shards using run 53251720752, separate review-incremental and review-candidate, and guard against a projected job wall above 260 seconds or a test span gap above 20 seconds.",
  "scope": [
    "scripts/shard-weights.json",
    "scripts/test-shard.mjs",
    "tests/test-shard.test.mjs",
    "openspec/specs/native-test-scheduling/spec.md"
  ],
  "invariants": [
    "Preserve the exact npm run test:shard CLI, deterministic exactly-once coverage of discovered tests and all existing Windows 12-shard ceilings.",
    "Keep runner counts, concurrency, historical replay evidence and the 300-second Blacksmith job cap intact."
  ],
  "nonGoals": [
    "No workflow edits, test exclusions, runner changes, cap increases, unrelated capability changes or unrelated platform tuning."
  ],
  "adaptableAssumptions": [
    "The deterministic placement heuristic and replay model may vary within scope if supported by measured timings and checked against the original layout."
  ],
  "acceptance": [
    "Replay the complete 95-file timing sample from run 53251720752 attempt 2. Detect the original co-location and excessive peak. Separate review-incremental.test.mjs and review-candidate.test.mjs on the live darwin/2 layout and retain existing exclusions.",
    "In tests/test-shard.test.mjs assert that each original shard prediction is within 25 seconds of its observed 279 or 245 seconds respectively. Require the original replay to violate both peak and gap guards. Otherwise stop for evidence before trusting the candidate projection.",
    "With the same model require a test span gap of at most 20 seconds and a peak below 248 seconds, reserving 12 seconds for overhead. Print both signed baseline residuals (predicted minus observed) beside the revised projection, which includes no allowance for the 25-second error bound. Report hosted results separately.",
    "Keep both max/min shard sum ratios at or below 1.005 using median weights for the 89-file replay and active spans from run 52972684484 for the live 95-file layout.",
    "On separately authorized CI, require both blacksmith-6vcpu-macos-latest jobs (1/2 and 2/2) in one standard Verify skills PR attempt to pass within 260 seconds each with a test gap of at most 20 seconds. Compare setup and build overhead separately. Defer acceptance for incomplete or empty step records, outages, cancellations or documented unrelated load, setup or infrastructure anomalies.",
    "Pass the shard suite on Linux, macOS and Windows. Preserve historical replay bounds, duration parity, CLI selection and deterministic inventory coverage. Record unavailable host evidence as pending."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/test-shard.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/wave-train-runner-tick.test.mjs"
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
    "commits": false,
    "stop": "Hand over the validated draft uncommitted for Supervisor charter-v1 review. Stop on missing custody, scope drift, failed gates or exhausted budgets. Separate authority is required for freeze, implementation, external runs and publication."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
