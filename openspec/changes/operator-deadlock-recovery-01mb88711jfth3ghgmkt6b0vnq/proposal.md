---
metadata_version: 1
artifact: proposal
change: operator-deadlock-recovery-01mb88711jfth3ghgmkt6b0vnq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1302
---
# Proposal

## Why

A fourth planning review can expose a precise wording defect after all three corrections are spent. The operator needs to see every binding limit and decide whether to fund another cycle or allow bounded local work with the defect visible.

## What Changes

Expose one recovery decision card across planning, implementation, review and resume. Require a fresh independent assessment. Separate signed counter increases from a finding-specific Low disposition. Carry the latter through selected proof, freeze, exact approval and dispatch to a mandatory publication hold.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-planning-and-freeze` governs conditional local acceptance and successor plans.
- `contained-independent-review` verifies assessment, phase allowances and proof replay.
- `delivery-preflight-automation` reconciles custody, diagnosis, restart and publication.

## Impact

Delivery and independent review gain versioned local evidence and CLI checks. Existing plans retain their policy and evidence. Recovery requires separately verified integration before use on an exhausted history. This draft grants no recovery, execution, review or release authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver bounded operator recovery with identical live, offline and resumed decisions and independently verified remediation before publication.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "skills/software-development/openspec-delivery",
    "openspec/specs/openspec-planning-and-freeze/spec.md",
    "openspec/specs/contained-independent-review/spec.md",
    "openspec/specs/delivery-preflight-automation/spec.md",
    "tests/approach-convergence.test.mjs",
    "tests/orchestration-corrections.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-direct-receipts.test.mjs",
    "tests/operator-workflow.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/low-touch-review.test.mjs",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/software-development/AGENTS.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-review-configuration.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Require independently integrated policy, qualified assessment and authenticated single-use operator decisions bound to exact history.",
    "Preserve every charge, prior approval and narrower restriction. Extend only named cycle and review counters.",
    "Keep deferred Low findings open through exact local approval and block publication until independently closed.",
    "Require fresh validation, review and approval on changed planning bytes. Native tasks alone track progress."
  ],
  "nonGoals": [
    "No global increase, self-application, automatic retry, blanket waiver, new credentials or edits to held changes.",
    "No external action, spend, Git authority or finish by implication."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Synthetic Wave 64 replays refusal, 3/4 to 5/6, local continuation, publication hold, F4 repair and exact reapproval.",
    "Prove independent decisions, narrower and repeated grants, race and restart safety, denial matrix and unchanged legacy behavior.",
    "Ship matching CLI, specifications, guidance and isolated versioned packages."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/approach-convergence.test.mjs",
      "tests/orchestration-corrections.test.mjs",
      "tests/review-candidate.test.mjs",
      "tests/review-direct-receipts.test.mjs",
      "tests/operator-workflow.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/low-touch-delivery.test.mjs",
      "tests/low-touch-review.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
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
    "stop": "Stop at verified local edits or any drift, missing authority or exhausted limit. Separate grants required for review, commits and finish."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
