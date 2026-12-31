---
metadata_version: 1
artifact: proposal
change: generic-readonly-review-dispatch-cli-01mb47ervf7xywhh2ctd65y3e4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1271
---
# Proposal

## Why

The Wave 57 audit found 26 scratch review scripts across three Supervisor sessions. Rebuilding prompts, fallback rules and AgY parsing per wave makes it hard to tell which bytes reviewers saw and whether a verdict is safe to use.

## What Changes

- Add `review-dispatch.mjs` to the portable reviewer for brief, stage, delta and second-opinion advice.
- Bind every reviewer to the same snapshot, verify read-only execution and publish a single atomic JSON result.
- Add native regression fixtures, measured shard weights and synchronized packaging and operator guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `independent-review-cross-family-and-agy` gains standalone advisory dispatch with strict stream, family and output checks.

## Impact

Keep existing Direct-CLI callers, sealed evidence, qualification and spend controls intact. Limit shared edits to reviewer distribution, documentation and tests. The current spec is reserved for authorized promotion.

## Goal Contract

Phase 1 permits only `openspec/changes/generic-readonly-review-dispatch-cli-01mb47ervf7xywhh2ctd65y3e4/**` and the private handover. The scope includes the authorized shard replay test amendment. The brief ceilings are 120 minutes, 12 reviews, four rounds including up to three corrections and 20 packets. Unlimited budget mode grants no spend and leaves repository limits in force.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Supervisors can obtain one validated advisory verdict for a brief or exact diff from qualified read-only clients without writing scratch scripts.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-dispatch.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "openspec/specs/independent-review-cross-family-and-agy/spec.md",
    "scripts/shard-weights.json",
    "tests/review-dispatch.test.mjs",
    "tests/test-shard.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md"
  ],
  "invariants": [
    "Every mode emits advisory: true and sealed_candidate_eligible: false. Preserve sealed Stage 2, review-candidate.mjs, scripts/run-readonly-review.mjs and references/worker-handoff.md including all eight review_cli forms unchanged.",
    "Bind exact untrusted inputs. Require distinct model families for brief-dual and second-opinion even after explicit settled transient fallback.",
    "Reject any denial, forbidden tool use, incomplete or inconsistent stream, HEAD, index or file mutation and unsafe output. Publish validated results atomically outside worktrees and Git metadata.",
    "Keep SKILL.md within 5,500 characters and review-dispatch.mjs within 900 lines and 50,000 bytes. Add one file for 46 of 60."
  ],
  "nonGoals": [
    "No mcode, live qualification, receipt changes, candidate admission or automatic review authority.",
    "Exclude skills/delivery-operations/**, openspec/specs/release-train-pipeline/**, tests/wave-train-runner-tick.test.mjs and docs/delivery-operations.md."
  ],
  "adaptableAssumptions": [
    "Scheduling flag spelling, fixture organization and version pins may follow the integrated baseline without changing CLI guarantees or bundle ownership."
  ],
  "acceptance": [
    "Demonstrate all five modes, hash parity, exact ranges and prior findings, deterministic aggregation and rejection of unsafe attempts with isolated clients.",
    "Prove containment and mutation detection with native Linux, macOS and Windows fixtures. Calibrate shard weights from measured durations and retain full CI coverage.",
    "Verify package bytes, version alignment, documentation, release notes, unchanged sealed examples and candidate limits."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/review-dispatch.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
    "stop": "Stop after strict draft validation and private handover. Require separate approval and bounded grant before execution. Hold on drift, missing custody, failed checks or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
