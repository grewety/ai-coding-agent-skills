---
metadata_version: 1
artifact: proposal
change: wave-train-runner-tick-suite-split-and-300s-blocking-ci-01mb5nwd0nwwc9h9hskx0mkgad
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1276
---
# Split Wave-Train tick tests and enforce the Blacksmith PR time limit

## Why

Windows 9/12 took 644 seconds on #1272, 571 on main run 52932976135 and 640 on #1273. The scheduler cannot distribute a single tick file across jobs. PR #1279 run 52966596431 left two Windows jobs above the 270-second target. Settlement shared a 345-second job with other suites. Protected Finish, Candidate Review and Goal-First shared a 299-second job.

## What Changes

Divide tick tests by responsibility, schedule them independently and keep all six in focused verification. Refresh placement and candidate prediction from the same calibration. Fail required verification for any eligible job over five minutes. Require 30 seconds of additional headroom to accept this change.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` covers placement, isolation, calibration and performance evidence.
- `ci-supply-chain` covers focused inventory and required verification.

## Impact

Planning artifacts stay under `openspec/changes/wave-train-runner-tick-suite-split-and-300s-blocking-ci-01mb5nwd0nwwc9h9hskx0mkgad/**`.

Issue #1276 affects tests, scheduling, contributor guidance and CI. The existing limit registry already supplies the three runtime values. Keep it unchanged unless synchronization requires an in-scope correction. Consolidate historical scenario wording in the scheduling delta to preserve archive headroom.

The brief ceilings are 120 minutes, budgetMode `unlimited`, 12 reviews, 4 rounds and 20 packets. Repository token limits still apply where selected. These ceilings grant no execution authority. Run only the first three gates during planning. Full local testing uses Linux, with unsharded Windows runs reserved for explicit operator requests.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Split Wave-Train tick coverage into six independently scheduled suites and enforce a 300-second ceiling on eligible Blacksmith PR jobs in required verify.",
  "scope": [
    "tests/wave-train-runner-tick.test.mjs",
    "tests/wave-train-runner-tick-custody.test.mjs",
    "tests/wave-train-runner-tick-closeout.test.mjs",
    "tests/wave-train-runner-tick-recovery.test.mjs",
    "tests/wave-train-runner-tick-guards.test.mjs",
    "tests/wave-train-runner-tick-settlement.test.mjs",
    "tests/wave-train-runner-tick-helpers.mjs",
    "scripts/test-shard.mjs",
    "scripts/shard-weights.json",
    "scripts/check-candidate.mjs",
    "scripts/limits.json",
    "scripts/AGENTS.md",
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    "AGENTS.md",
    "tests/test-shards.mjs",
    "tests/test-shard.test.mjs",
    "tests/native-test-scheduling.test.mjs",
    "tests/workflow-hardening.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/check-candidate.test.mjs",
    "openspec/specs/ci-supply-chain/spec.md",
    "openspec/specs/native-test-scheduling/spec.md"
  ],
  "invariants": [
    "Preserve all cases, assertions, platform guards, isolated children, concurrency bounds, positive maxRetries on recursive rmSync, fixture duration parity, security and aggregate V8 coverage.",
    "Run all 22 focused suites unconditionally on the fast path. Preserve exact native coverage per OS, Linux batching, historical replay digests and limits for 52749950330 and 52834254255.",
    "Keep verify restricted to actions: read, with no expression interpolation in run scripts. Select latest attempts per job, poll five times at three-second intervals and fail every eligible overrun.",
    "Both projected specs must remain below 38,250 UTF-8 bytes with historical replay intact. Keep live Windows tick companions below 45 s each and settlement companions below 15 s combined. Separate Protected Finish, Candidate Review and Goal-First."
  ],
  "nonGoals": [
    "No skills/delivery-operations/** changes, new seats, benchmark edits or changes to tests/openspec-policy-context.test.mjs owned by #1277.",
    "Only tick and CI ceiling guidance in shared AGENTS.md. Current specs wait for archive. No change to package prerequisites or installation."
  ],
  "adaptableAssumptions": [
    "Adjust domain boundaries and provisional placement weights using measured cost. Preserve suite names, capacities and all three threshold policies."
  ],
  "acceptance": [
    "Prove exact case parity, six distinct win32/12 shards, Linux standalone scheduling and unchanged replay evidence. Pass the 22-suite fast command and local gates.",
    "Show advisory predictions above 200000 and 240000 ms, passing 300 s timing and blocking any excess on the eligible route.",
    "Refresh active weights from post-split measurements and verify green three-OS PR CI with each of 15 Blacksmith jobs at most 270 s on the final head before merge."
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
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/test-shard.test.mjs",
      "tests/native-test-scheduling.test.mjs",
      "tests/workflow-hardening.test.mjs",
      "tests/ci-supply-chain.test.mjs",
      "tests/check-candidate.test.mjs"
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
    "stop": "Phase 1 ends at validated uncommitted drafts and private handover. Separate authorization required for implementation, commits, external runs, retries and protected finish."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
