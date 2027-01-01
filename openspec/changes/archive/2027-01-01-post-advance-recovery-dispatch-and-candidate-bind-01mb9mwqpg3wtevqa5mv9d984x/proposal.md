---
metadata_version: 1
artifact: proposal
change: post-advance-recovery-dispatch-and-candidate-bind-01mb9mwqpg3wtevqa5mv9d984x
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1308
---
# Proposal

## Why

After a signed planning handoff the source ledger can show zero of three corrections used while dispatch still demands a cycles grant. Initial dispatch can lack a head, and the next advance rejects the first implementation commit because the ledger still identifies the plan. Treating that commit as a correction would consume capacity before any rejection.

## What Changes

Use the plan identity for initial dispatch when the head is absent. Honor remaining source capacity after a verified planning handoff. Bind the first implementation commit and its writers on advance after checking ancestry and planning inputs. Keep exact candidate matching for subsequent transitions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-planning-and-freeze` defines how recovery carries planning identity and correction limits into implementation and exact review.

## Impact

Delivery and independent review must replay the same signed history. Existing holds, proof formats and limits remain in force. Only draft preparation and validation are authorized. This proposal grants no recovery, freeze, implementation, review spend, Git writes or publication.

## Standing brief-seal ceilings

These upper bounds include prior consumption. Scope, invariants and exclusions appear in the Goal Contract below.

```json
{
  "maxMinutes": 120,
  "reviewBudget": {
    "schemaVersion": 2,
    "mode": "tokens",
    "maxInvocationTokens": 1000000,
    "maxRunTokens": 10000000,
    "maxChangeTokens": 20000000,
    "maxPackets": 20,
    "maxRounds": 4
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Fix the post-`advance` recovery continuation path in `openspec-delivery` and `autonomous-implementation-review` so a change that recovers in `planning` and validly advances (`kind: \"advance\"`) into `implementation` with unused `sourceLimit` capacity (`0/3` corrections used) can dispatch Phase 2 (`deliveryCommand(\"decision\", { deliveryPhase: \"dispatch\" })`), apply source corrections within its un-exhausted `sourceLimit`, bind its first post-`advance` implementation candidate commit `C1` (`ancestor(plan, C1)` with zero `source` corrections) through `advance(implementation -> review/finish)`, and complete exact-candidate review, `result`, `integration`, and `archive-change` without widening limits or bypassing recovery custody.",
  "scope": [
    "skills/software-development/openspec-delivery/scripts/operator-recovery.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/operator-recovery.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-control.mjs",
    "skills/software-development/openspec-delivery/scripts/recovery-custody.mjs",
    "tests/approach-convergence.test.mjs",
    "skills/software-development/openspec-delivery/references/operator-recovery.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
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
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Never weaken exhausted-phase `cycles` enforcement, `source` correction charging, implementer/assessor/closer independence, ancestry checks, or unchanged-planning-input checks.",
    "Keep `skills/software-development/openspec-delivery/scripts/operator-recovery.mjs` and `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/operator-recovery.mjs` byte-identical.",
    "Preserve all existing negative tests in `tests/approach-convergence.test.mjs` without altering historical expectations."
  ],
  "nonGoals": [
    "Changing `#1301`'s fourth-charter-correction semantics, widening `sourceLimit` or `cumulative` caps, or modifying `change-guard.mjs` `clean()`/`ignoredOutputs()` rules."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Prove headless initial dispatch at 0/3 with a linked dependency directory and no new cycles grant.",
    "Bind the first descendant without a correction, verify exact review and result, then prove finish, integration and archive in isolated fixtures. Cover direct implementation to finish separately.",
    "Charge all three ordinary corrections and deny a fourth without an extension. Test earlier cumulative exhaustion, invalid successors, stale authority and conflicting writers while preserving historical denials.",
    "Validate the active delta and its projected capability size, and synchronize identical helpers, versioned bundles, mirrors, documentation and distribution tests within repository limits. Pass all gates; Supervisor runs Opengrep sidecar prior to publication."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/approach-convergence.test.mjs",
      "tests/operator-workflow.test.mjs",
      "tests/review-direct-receipts.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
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
      "test"
    ],
    [
      "npm",
      "run",
      "test:security"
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
    "stop": "Stop at validated drafts for independent planning review. Any later execution needs separate authority. Stop on scope drift, missing custody, blockers or exhausted budgets."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
