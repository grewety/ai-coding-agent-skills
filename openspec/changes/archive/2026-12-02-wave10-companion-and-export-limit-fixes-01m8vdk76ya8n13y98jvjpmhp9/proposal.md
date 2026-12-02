---
metadata_version: 1
artifact: proposal
change: wave10-companion-and-export-limit-fixes-01m8vdk76ya8n13y98jvjpmhp9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/186
---

# Wave 10 companion and Direct-CLI export fixes

## Why

Packaging checks version pins in `docs/worker-runtime.md`, but the companion inventory omits it from both affected packages. Direct-CLI preparation also rejects the workflow guide and its own review test file because both exceed the current 65,536-byte whole-file limit.

## What Changes

- Add the worker runtime guide to both mechanical companion lists and make the packaging test verify coverage from its existing guide inventory.
- Raise the Direct-CLI whole-file export cap to 128 KiB and verify complete candidate postimages and rejection above the new bound.
- Publish reviewer skill 0.36.0 and marketplace bundle 1.26.0 when the separate release process authorizes publication. Synchronize their pins in the repository as part of the local change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` will specify the whole-file export boundary and preserve the independent aggregate and packet limits.

## Impact

The change affects Direct-CLI export preparation and replay, packaging checks, version pins and the existing review spec. It preserves request and receipt schemas, earlier sealed review bindings, and the existing packet and reply bounds. Wave-Train grant schemas, review budget accounting and delivery core scripts are outside scope.

Phase 1 authorizes the uncommitted draft, strict validation and offline approach-review preparation. The Supervisor owns review admission and launch. Freeze, local implementation and protected finish each require their applicable authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Synchronize the mechanical companion inventory with packaging-checked version guides and let Direct-CLI preparation seal whole files up to 128 KiB.",
  "scope": [
    "AGENTS.md",
    "README.md",
    ".claude-plugin/marketplace.json",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "openspec/specs/contained-independent-review/spec.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/review-direct.test.mjs"
  ],
  "invariants": [
    "Add zero files to autonomous-implementation-review and keep its package at or below 50 files.",
    "Keep every core script at or below 55,000 bytes and every promoted spec at or below 45,000 bytes.",
    "Preserve whole-file byte sealing, secret and path scanning, and exact-head review custody.",
    "Preserve the aggregate export limit, diff packet limits, packet feasibility checks and native reply bounds."
  ],
  "nonGoals": [
    "Changes to the Wave-Train grant schema, review budget model or openspec-delivery core scripts.",
    "Publication, protected integration or installed-profile changes under the local implementation grant."
  ],
  "adaptableAssumptions": [
    "The 64 KiB whole-file export cap can change independently of the diff packet and native reply ceilings."
  ],
  "acceptance": [
    "Packaging verifies that both package companion lists contain docs/worker-runtime.md and that every packaging-checked version guide appears in each applicable list.",
    "Direct-CLI preparation seals complete exact-candidate postimages of changes to docs/openspec-workflow.md and tests/review-direct.test.mjs. A file at 131072 bytes is eligible and a file at 131073 bytes is rejected.",
    "Reviewer skill 0.36.0 and autonomous-orchestration bundle 1.26.0 agree across package metadata, version guides and packaging tests, and all repository gates pass."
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
    "stop": "Stop at local finish readiness or on scope drift, an unmet hard invariant, a failed gate that cannot be corrected within budget, or exhausted authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```
