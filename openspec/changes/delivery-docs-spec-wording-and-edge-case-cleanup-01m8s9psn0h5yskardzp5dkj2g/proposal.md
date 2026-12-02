---
metadata_version: 1
artifact: proposal
change: delivery-docs-spec-wording-and-edge-case-cleanup-01m8s9psn0h5yskardzp5dkj2g
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/183
---

# Proposal

## Why

The direct Driver rollout deferred documentation and reviewer edge cases under the N1 and O1 dispositions on issue #132 and PR #136. Issue #183 brings those items together so operators can apply the same evidence rules across review, delivery and closure.

## What Changes

- Clarify review inheritance after rebase, archive-only routing and the fresh-review checklist. Update the Hermes direct Driver example, the maintainer bundle verification commands and the source-writing authority guidance.
- Verify assigned empty file reads in Claude, identify mixed-model reviewer runs and require native evidence of fresh `agy` conversations.
- Restrict automatic companion substitutions to discovered assertion lines and the exact old and new package metadata.
- Recognize an operator-waived closure receipt with inline deferred-item provenance. Preserve its explicit waiver and the independent checks that apply to the closure.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` clarifies review reuse at rebase and the limits of mechanical companion edits.
- `lossless-closeout-evidence` aligns closure routing and adds verifiable operator-waived receipt custody.

## Impact

Updates the delivery and reviewer packages, the two affected Claude bundles, their mechanical companions, and focused regression tests within the Goal Contract scope. Existing frozen authority, receipt replay and archived evidence remain valid under their original policies. The integrated records-and-retention change is the baseline. This phase prepares an uncommitted draft and charter review export. Implementation requires a matching approval and separate local grant. Protected integration and closeout require separate finish authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Resolve the deferred delivery documentation, spec consistency, reviewer edge cases, and operator-waived closure receipt handling tracked by issue #183.",
  "scope": [
    "docs/openspec-operator-runbook.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "README.md",
    "AGENTS.md",
    ".claude-plugin/marketplace.json",
    "openspec/specs/openspec-integration/spec.md",
    "openspec/specs/lossless-closeout-evidence/spec.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "skills/software-development/openspec-delivery",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests"
  ],
  "invariants": [
    "Each affected skill has at most 50 package files and each core script is at most 55,000 bytes. Add no files to the reviewer skill.",
    "Each promoted capability spec is at most 45,000 bytes.",
    "Preserve exact-head review and custody, fail-closed containment, and the independent review checklist for non-qualifying closures. An operator waiver cannot satisfy deterministic zero-waiver proof.",
    "Preserve legacy receipt replay and archived evidence. Require verified, exact-scope operator authority for the new waived receipt.",
    "Keep both package versions, affected bundle versions, and mechanical companions synchronized."
  ],
  "nonGoals": [
    "Change the review budget model.",
    "Implement in Phase 1, rewrite archived evidence, weaken review requirements, change installed profiles, or perform remote writes under local authority."
  ],
  "adaptableAssumptions": [
    "Reuse current receipt and adapter validators where they can express the new evidence without weakening legacy replay. The concrete schema discriminator and test placement may follow existing interfaces."
  ],
  "acceptance": [
    "Runbook, README, install guides and skill guidance agree on exact-head rebase reporting, closure routing and fresh-review checklist, Driver authority, and explicit verification of the delivery-operations bundle.",
    "Require autonomous-implementation-review/SKILL.md to direct the Driver to verify authorization under the integrated parent before direct source edits.",
    "Require openspec-delivery/references/delivery-policy.md to identify the authorized source writer for direct continuation and exclusive worker handoff. Preserve Driver-only Git and task writes.",
    "Both promoted specs preserve unrelated requirements and pass the byte caps. Packaging checks verify the affected skill and bundle versions and both package inventories.",
    "Focused fixtures prove Claude coverage for assigned empty regular files and reject missing, partial, substituted or unassigned reads. They prove truthful mixed-model metadata with per-packet provenance, and reject agy native-home reviews without fresh-conversation evidence.",
    "Focused guard fixtures accept only discovered companion assertion substitutions tied to expected old and new metadata. Reject unrelated versions and mixed edits under mechanical allowance.",
    "Focused closeout fixtures accept a valid operator-waived-closure-receipt with mandatory inline deferredItems provenance and independent replay evidence. They reject missing provenance, invalid authority, stale or cross-change evidence and substitution for deterministic zero-waiver proof. Preserve legacy replay and ordinary closure checks.",
    "Retain the exact candidate gate results, applicable local scanner evidence and independent exact-candidate review before local acceptance. GitHub/Aikido thread settlement is checked during separately authorized protected finish."
  ],
  "gates": [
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
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Exact-candidate finish readiness after matching approval and separate local execution grant. Protected finish remains separate."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```
