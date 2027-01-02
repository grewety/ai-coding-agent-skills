---
metadata_version: 1
artifact: proposal
change: guardrail-runtime-and-headroom-ceilings-01mbbemwj6rjz3p3ac262grcyw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1329
---
# Proposal

## Why

Supervisor has 50 files against a limit of 50. Wiki has 58 against 60. Extracting a helper can fail CI even when it improves readability. A projected spec can also fail archive simply because the author added acceptance examples.

## What Changes

- Separate mandatory platform budgets from early warnings about package growth, script length and spec size. Retain higher hard ceilings to catch accidental bundles.
- Remove per-package exceptions and reviewer character quotas. Keep platform checks, structured alerts and historical replay.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` defines common thresholds and candidate reporting.
- `openspec-protected-finish` checks archived bytes including metadata.
- `delivery-wiki` aligns warnings and preserves replay of pinned evidence.
- `contained-independent-review` applies common distribution limits.
- `delivery-preflight-automation` uses uniform skill measurements.
- `delivery-preflight-and-parity` aligns local feasibility limits and preserves packet, cost and Hermes checks.
- `delivery-wiki-readiness` applies the shared script policy while preserving the separate home discovery bound.

## Impact

Part A changes candidate checks, archive validation, review evidence, portable preflight and wiki heartbeat. Preserve CLI entry points and security verdicts. The seven current specs are archive targets only. Part B (#1335) owns guidance and release synchronization.

Phase 1 ends with an uncommitted draft for Supervisor charter-v1 review. The Operator retains freeze, implementation and finish authority. The following limits bound subsequent authorized work.

```json
{
  "charter": {
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files"
    ],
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
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Allow modular package growth and clear OpenSpec scenarios while enforcing platform budgets and reporting pressure consistently across candidate checks, archive, review, preflight and heartbeat.",
  "scope": [
    "scripts/limits.json",
    "scripts/check-candidate.mjs",
    "scripts/check-candidate-contracts.mjs",
    "scripts/archive-change.mjs",
    "scripts/run-readonly-review.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-status.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-heartbeat.mjs",
    "tests/check-candidate.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/run-readonly-review.test.mjs",
    "tests/worktree-lifecycle.test.mjs",
    "tests/well-known-skills.test.mjs",
    "openspec/specs/openspec-integration/spec.md",
    "openspec/specs/openspec-protected-finish/spec.md",
    "openspec/specs/contained-independent-review/spec.md",
    "openspec/specs/delivery-preflight-automation/spec.md",
    "openspec/specs/delivery-preflight-and-parity/spec.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-readiness/spec.md"
  ],
  "invariants": [
    "Keep instruction, skill, README and Claude description limits hard. Preserve security scans, static scope, shared bytes, version pins, Hermes parity and candidate-bound replay.",
    "Derive repository limits from scripts/limits.json and verify standalone parity. Keep both copies of low-touch-policy.mjs and operator-recovery.mjs unchanged and byte-identical. Preserve mode-aware Hermes skills-guard-v16 parity with addedFindings: 0."
  ],
  "nonGoals": [
    "No unrelated refactoring, code compression, weakened security checks, changed review budgets, installation or publication.",
    "Leave documentation, retrospective rules and version changes to #1335."
  ],
  "adaptableAssumptions": [
    "Portable defaults may be embedded and parity-tested where repository policy is absent."
  ],
  "acceptance": [
    "At 46 files, 50,000 script bytes and 45,000 spec bytes warn through the respective inclusive maxima of 150, 120,000 and 100,000. Fail on the next unit. Keep over 900 script lines advisory.",
    "Verify platform boundaries, full-source inspection, archive projections and metadata, reviewer evidence and historical replay with isolated fixtures.",
    "Pass the complete test suite on Linux with Part A alone and retain native cross-platform evidence. Stop for scope review if an external consumer still requires retired fields."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/check-candidate.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/run-readonly-review.test.mjs",
      "tests/worktree-lifecycle.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
      "test:security"
    ],
    [
      "npm",
      "test"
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
    "stop": "Stop at the uncommitted draft. Require charter-v1 review and explicit freeze authorization before committing. Implementation and protected finish require separate grants."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
