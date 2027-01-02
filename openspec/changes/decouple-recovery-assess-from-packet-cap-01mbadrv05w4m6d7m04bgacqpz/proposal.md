---
metadata_version: 1
artifact: proposal
change: decouple-recovery-assess-from-packet-cap-01mbadrv05w4m6d7m04bgacqpz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1330
---
# Proposal

## Why

On #1317, eleven review packets and nine recovery assessments consumed all twenty packet slots. The next review was blocked even though the assessments only inspected existing findings.

## What Changes

- Select Option 1. Use a distinct, separately signed control assessment that inspects existing evidence and launches no execution review. Release its provisional packet hold on verified settlement and charge all other actual usage.
- Reject signed `maxPackets` increases. The existing packet ceiling remains in force.
- Keep ordinary reviews, existing signed histories and uncertain reservations under their current accounting rules. Preserve the packet ceiling across phases.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` defines how verified control assessments affect review packet budgets.

## Impact

Update recovery replay in both portable packages, isolated fixtures, operator guidance and distribution pins. Keep the low-touch policy aligned across packages. No new dependency, packet expansion, retroactive credit or automatic grant. The Operator retains custody of extensions. Phase 1 covers planning only and the Supervisor owns charter review.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Prevent routine signed `operator-recovery` `assess` settlements (used to recover after `charter-v1` rounds) from burning half of a change's non-expandable `maxPackets: 20` resource ceiling: either exclude zero-execution `assess` control records from `packets` consumption OR support explicit signed `maxPackets` recovery grants via `low-touch-policy.mjs` / `operator-recovery.mjs` (both dual copies kept byte-identical).",
  "scope": [
    "skills/software-development/openspec-delivery/scripts/operator-recovery.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/operator-recovery.mjs",
    "skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs",
    "openspec/specs/openspec-integration/spec.md",
    "tests/delivery-preflight.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/openspec-policy.test.mjs",
    "tests/approach-convergence.test.mjs",
    "AGENTS.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".agents/plugins/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    "README.md",
    "CHANGELOG.md",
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
    "Maintain fail-closed Ed25519 signature verification and anti-replay nonces on every recovery extension; keep dual copies of `operator-recovery.mjs` and `low-touch-policy.mjs` byte-identical."
  ],
  "nonGoals": [
    "Removing resource ceilings on autonomous execution rounds or bypassing operator custody for real budget expansion."
  ],
  "adaptableAssumptions": [
    "Option 1 is selected. The encoding of the separately signed zero-execution control assessment may vary, but it must remain distinct from ordinary and legacy assess events. Signed maxPackets increases are rejected."
  ],
  "acceptance": [
    "After eleven ordinary packets and nine verified control assessments, nine of twenty packets remain available across phases subject to all other limits. The twenty-first ordinary packet still fails.",
    "Retain pending holds, legacy packet charges, independent route checks, signed custody and all non-packet accounting. Reject replay, uncertain evidence and contradictory usage.",
    "Keep both shared scripts byte-identical across packages and synchronize distribution pins, documentation and tests."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-preflight.test.mjs",
      "tests/low-touch-review.test.mjs",
      "tests/openspec-policy.test.mjs",
      "tests/approach-convergence.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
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
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop before implementation until exact approval and separate local authority. Stop on drift, failed gates, exhaustion or local finish readiness. No publication."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
