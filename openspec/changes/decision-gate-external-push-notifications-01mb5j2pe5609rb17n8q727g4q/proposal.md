---
metadata_version: 1
artifact: proposal
change: decision-gate-external-push-notifications-01mb5j2pe5609rb17n8q727g4q
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1336
---
# Notify operators when a Wave-Train decision needs concurrence

## Why

A Supervisor or Stall-Guard recovery session can pause while the operator is away from the terminal. The bridge currently sends local display text to adapters and accepts a successful HTTP status without checking the receipt. An unattended sender needs a private destination, a minimal message and durable protection against duplicate attempts.

## What Changes

- Enroll new pending cards awaiting operator concurrence (scope-drift, cap-exhaustion, security-disposition, and governance-stop) only under verified host opt-in. Add explicit create-and-dispatch support and reconcile after direct ticks and each watchdog row.
- Share one claim and one opaque payload across webhook, Hermes gateway and injected Hermes delivery. Preserve local rendering, legacy settlement, bound Orca fallback and independent reply verification.
- Protect reaping from slow host discovery and late synchronous observers. Document setup, failure recovery and qualification using synthetic examples.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision` adds private single-attempt delivery to async governance decisions and patrol.
- `release-train-pipeline` binds host opt-in to verified custody and bounds tick observation.

## Impact

Plan release-train-supervisor 1.39.0 → 1.40.0 and delivery-operations 1.72.0 → 1.73.0 on e703cb74. Preserve Wave 69 sibling edits and verify limits before spec synchronization. The scope includes current specs for later authorized sync and companion files for required alignment only.

## Authority and review

Phase 1 permits the uncommitted draft, local validation and private handover only. The Supervisor owns charter-v1 review and freeze authorization. No execution, Git writes, external runs, retries, publication or finish. These ceilings grant no spend. Apply tighter grants and the Windows restriction on unsharded npm test.

```json
{
  "charter": {
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files"
    ]
  },
  "maxMinutes": 120,
  "maxReviews": 12,
  "maxRounds": 4,
  "maxPackets": 20,
  "budget": {
    "schemaVersion": 2,
    "mode": "tokens",
    "maxInvocationTokens": 1000000,
    "maxRunTokens": 10000000,
    "maxChangeTokens": 20000000
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Notify the operator off-host once per eligible Supervisor or Stall-Guard Decision Card through an opted-in, pinned webhook or Hermes gateway while preserving private custody and human control.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/hermes-orchestrator.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "tests/wave-train-watchdog.test.mjs",
    "tests/wave-train-runner-tick.test.mjs",
    "tests/wave-train-runner-tick-custody.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Only newly enrolled pending scope-drift (including goal drift), cap-exhaustion, security-disposition and governance-stop cards can push. Recheck the live grant, host, project, records root, route and destination before every claim. Never enroll legacy cards retroactively.",
    "Send only the exact opaque projection. No secrets, tokens, usernames, paths, bindings, labels, summaries or raw PR or terminal content. Require both exact 64-hex bindings on remote replies and cancellation. Delivery conveys no authority.",
    "Sweep all abandoned claims first. Reserve 256 bytes per active claim across every write, including settlement. Make at most one attempt across all callers outside ledger and tick locks. Never retry ambiguous delivery.",
    "Keep native reaping first under one observation budget. Probe custom code outside the tick process before observation. Preserve holds, local attention and recovery identity on notification failure.",
    "Keep Supervisor at 50 files with no new package files, each script at most 50000 bytes and 900 lines, runner-tick growth at most 20 lines. Preserve shared record-io bytes and all 171 frozen test titles. Respect integrated spec and documentation limits."
  ],
  "nonGoals": [
    "No direct Hermes executable, desktop alert changes, automatic approvals, finish notifications, real installation edits, live sends or changes to review and release authority."
  ],
  "adaptableAssumptions": [
    "Internal helper signatures and synthetic fixture data may vary within scope. Reconcile sibling patch pins and verified parallel_companions on rebase without losing either change or expanding authority."
  ],
  "acceptance": [
    "Demonstrate exact decoded payload keys, pinned routes, bounded receipts and reply isolation for all three send paths. Exercise both CLIs and both host formats, separate decision roots, absent configuration, legacy cards and hostile inputs.",
    "Prove one attempt under contention, completion capacity across settlement, crash recovery without resend, post-lease direct delivery and same-pass patrol sends even for newly created holds. Exercise mixed slots, stalled probes and late synchronous observations.",
    "Verify the design test matrix, package pins, documentation, merged spec sizes and distribution headroom with isolated fixtures. Retain Linux, macOS and Windows evidence separately and flag missing coverage."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/wave-train-watchdog.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/record-io-containment.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/harness-manifests.mjs"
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
    ],
    [
      "npm",
      "test"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop at the uncommitted validated draft and private handover for Supervisor charter-v1 review. Require separate freeze and execution authority. Hold on drift, missing custody, gate failure or exhausted ceilings."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
