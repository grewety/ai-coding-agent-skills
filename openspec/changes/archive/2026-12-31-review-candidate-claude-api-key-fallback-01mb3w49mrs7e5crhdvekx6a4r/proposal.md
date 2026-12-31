---
metadata_version: 1
artifact: proposal
change: review-candidate-claude-api-key-fallback-01mb3w49mrs7e5crhdvekx6a4r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1281
---
# Recover Direct-CLI review after flat-rate quota exhaustion

## Why

Claude OAuth quota can interrupt independent review. An ambient API key could turn a free request into a charge without proving exhaustion or respecting a change budget. Operators need a predictable last resort with replayable proof of every transition.

## What Changes

- Let a schema 4 Claude OAuth host select a free AgY reviewer, a terminal Claude API reviewer, or both in that order. Show free token reservations and maximum paid exposure separately.
- Separate free retry rules from proof of quota exhaustion. Seal runtime evidence and verify spend without reopening credentials.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `independent-review-cross-family-and-agy` defines ordered stage qualification, estimates and failure evidence.
- `contained-independent-review` governs private authentication, anchored spending and offline replay.

## Impact

Review and delivery share host validation. Operators opt in through private configuration and retain a separate USD history. Existing hosts require no migration. Both bundles, their documentation and offline tests move together.

## Goal Contract

Phase 1 permits only uncommitted drafts under `openspec/changes/review-candidate-claude-api-key-fallback-01mb3w49mrs7e5crhdvekx6a4r/**` and the private handover. The following scope bounds future work. The brief ceilings are 120 minutes, 12 reviews, four rounds and 20 packets. Unlimited budget mode confers no spend authority. Three corrections fit within four rounds including initial review.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Complete independently verified Direct-CLI review after flat-rate quota exhaustion with at most one explicitly configured, USD-bounded Claude API attempt per packet.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-stream-audit.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-cross-critique.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-role-config.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-role-adapters.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/software-development/openspec-delivery/scripts/agent-role-config.mjs",
    "skills/software-development/openspec-delivery/scripts/agent-role-adapters.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-status.mjs",
    "skills/software-development/openspec-delivery/scripts/protected-finish.mjs",
    "skills/software-development/openspec-delivery/scripts/local-harness.mjs",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/AGENTS.md",
    "openspec/specs/independent-review-cross-family-and-agy/spec.md",
    "openspec/specs/contained-independent-review/spec.md",
    "docs/claude-reviewer.md",
    "docs/openspec-review-configuration.md",
    "docs/openspec-operator-runbook.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "tests/review-direct-fixture.mjs",
    "tests/review-direct-receipts.test.mjs",
    "tests/review-direct-runtime.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-incremental.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/agent-setup.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Require schemaVersion 4, integrated policy.fallbackAllowed === true and independently pinned fresh stages before admission. Preserve whole-host configurationSha256 and reject second opinion, cross-critique and standalone probe combinations.",
    "Allow paid execution strictly last after every free stage proves settled, quiescent, unsuccessful structured quota exhaustion. Never pay on overload, unavailable model, auth failure, overage, text alone, success, cancellation or ambiguous evidence.",
    "Reserve before credential access. Enforce 0 < maxBudgetUsd <= 10 and maxBudgetUsd <= maxRunUsd <= maxChangeUsd <= 25 in integer millionths. Share change spend across explicit and automatic runs. Anchor sibling history in immutable primary settlements. Hold uncertain charges.",
    "Keep secrets and locator material out of evidence, exports, diagnostics and environment digests. Isolate the paid child. Verify offline without the file. Preserve schema 3, historical replay and AgY fallback.",
    "Keep shared role helpers byte-identical. Change only the reviewer SKILL.md version. Preserve package and warning limits, native verification and distribution parity."
  ],
  "nonGoals": [
    "No edits to either low-touch-policy.mjs, policy-context.mjs or operator-planning.mjs. No change to token or unlimited policy, ambient key fallback, stored repository credentials, live provider calls or publication."
  ],
  "adaptableAssumptions": [
    "Helper placement within scoped modules, fixture organization and private record encoding may vary while preserving all bindings, compatibility and rejection cases."
  ],
  "acceptance": [
    "Demonstrate both paid paths with native-format fixtures, one paid launch, actual-cost settlement, secret-free offline replay after key file deletion and clean subsequent planning. Verify free-only success and historical AgY behavior.",
    "Prove denial before secret access for ineligible transitions, invalid hosts and exhausted budgets. Reject forged evidence and unsafe files. Demonstrate crash, retry, concurrency and rollback safety as specified in design.md.",
    "Verify estimates, role and harness parity, synchronized guides, skill and plugin versions, package isolation and headroom. Distinguish local results from separately authorized green Linux, macOS and Windows CI."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/review-direct-receipts.test.mjs",
      "tests/review-direct-runtime.test.mjs",
      "tests/review-candidate.test.mjs",
      "tests/review-incremental.test.mjs",
      "tests/low-touch-review.test.mjs",
      "tests/low-touch-delivery.test.mjs",
      "tests/agent-setup.test.mjs",
      "tests/delivery-preflight.test.mjs",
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
    "stop": "Stop at phase1-draft after validation and private handover. Separate approval and grant required for execution. Stop on material drift, failed gates, uncertain custody or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
