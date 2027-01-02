---
metadata_version: 1
artifact: proposal
change: herdr-core-wave-launch-and-batch-grant-cli-01mbaezft8c6s6np0qebqm5cnk
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1317
---
# Launch Herdr Core waves and relay scoped decisions

## Why

Seven one-off scripts across downstream projects repeated worktree setup, terminal placement and decision delivery. A missed check can send a valid decision to the wrong Driver or launch a second Driver after an ambiguous response.

## What Changes

- Make `herdr-core-launch.mjs --wave-launch` the default documented path for approved multi-slot Core dispatch. Check the entire selection before creating any worktree.
- Add `--batch-grant` for one or more independent decisions. Publish each atomically and recheck its live recipient before sending a literal relay.
- Support pure `--dry-run` and redacted `--json` in both modes. Keep evidence for reconciliation and identify outstanding monitor checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision` governs batch admission, previews and partial failures.
- `herdr-supervision` binds each interactive launch and relay to its Core session.
- `release-train-driver-runtime` governs private briefs and per-change decision publication.

## Impact

Preserve single-Driver and runner calls, manual checkpoint handling and the existing decision schema. Leave standalone Herdr and Wave-Train tick unchanged. Plan Supervisor 1.38.0 → 1.39.0 and delivery-operations 1.71.0 → 1.72.0 with the listed distribution companions.

## Authority and review

Phase 1 permits planning, one local freeze commit after the integrated gates pass and private handover only. No implementation, external runs, spend, publication or finish. The Supervisor owns independent charter review. Include this entry in `charter.boundaries` verbatim.

> Read-only sandbox cannot execute shell commands or rehash external files

Ceilings are maxMinutes 120, maxReviews 12, maxRounds 4 and maxPackets 20. Token mode limits each invocation to 1000000, each run to 10000000 and the change to 20000000 tokens. Keep tighter grants and the Windows sharding rule for npm test.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Launch approved Herdr Core Driver waves and relay individually authorized decisions from one packaged CLI with verifiable per-change custody and recovery.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/herdr-core-launch.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/handover-write.mjs",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/references/handover.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/herdr-supervision/spec.md",
    "openspec/specs/release-train-driver-runtime/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "tests/herdr-selection.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Validate all slots before mutation. Recheck live authority and exact session before each input. Neither wave advice, a request, a decision record nor a trigger grants permission. Never broadcast grants.",
    "Keep briefs at $RECORDS_ROOT/changes/<change_id>/ and decisions at $RECORDS_ROOT/<change_id>/supervisor-decision.json. Preserve separate private terminal evidence, uncertainty holds and same-turn monitoring. Never affect unrelated terminals.",
    "Keep Supervisor at 50 files, scripts within 50000 bytes and 900 lines each, synchronized specs below 45000 bytes each and the AGENTS.md chain below 24576 bytes. Retain two sh fences and zero hc stop occurrences in references/herdr.md."
  ],
  "nonGoals": [
    "No tick replacement, standalone Herdr changes, automatic retries, terminal cleanup, real installation edits or live host qualification."
  ],
  "adaptableAssumptions": [
    "Private input field names and helper placement may evolve within scope while preserving existing interfaces and evidence checks."
  ],
  "acceptance": [
    "Mock Git and Core on Linux, macOS and Windows. Prove N-slot admission, refusal before effects, direct launch, placement, private transport and stale identity rejection.",
    "Prove atomic single and multi-change publication, checkpoint and freshness checks, cross-change refusal, literal limits, redaction, pure previews and reconciliation after interrupted publication, launch or send.",
    "Preserve all 171 Supervisor tests. Verify isolated packaging, versions, docs and headroom. Report missing platform evidence separately."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/herdr-selection.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
    "stop": "Stop after one Phase 1 plan commit and private handover. Hold on drift, missing custody, gate failure or exhausted ceilings. Require separate approval and execution authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
