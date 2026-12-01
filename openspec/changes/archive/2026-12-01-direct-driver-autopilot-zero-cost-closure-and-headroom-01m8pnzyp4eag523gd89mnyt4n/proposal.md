---
metadata_version: 1
artifact: proposal
change: direct-driver-autopilot-zero-cost-closure-and-headroom-01m8pnzyp4eag523gd89mnyt4n
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/132
---

# Proposal

## Why

Current role language and planning checkpoints interrupt routine isolated Driver work, while record-only closure repeats paid review of already reviewed bytes. Core scripts and specifications also have insufficient space for safe maintenance.

## What Changes

- Define Operator, optional Supervisor, Driver and independent Reviewer consistently; preserve exclusive sub-worker execution and historical serialized identities.
- Adopt brief-bound propose-to-finish-ready for future changes, content-bound approvals, bounded mechanical companions, and the specified review ceilings; retain separate finish authority and inherited policy for this change.
- Verify strictly record-only archive closure deterministically, detect eligible public zero-cost triggers, and carry candidate review over a proven clean rebase only with exact successor gates and bounded companion review where required.
- Restore script and specification headroom without adding files to either constrained skill package or changing normative requirements during relocation.
- Support pinned `agy` native-home reviewer authentication, probes, and bounded pinned-model fallback with execution-specific receipt verification; classify sandbox containment boundaries correctly.
- Reject private absolute paths in gate commands and retain separately executed scanner comparisons as sidecar evidence. Synchronize versions, tests and documentation.

## Capabilities

### New Capabilities

- `openspec-planning-and-freeze`: cohesive planning and freeze requirements relocated from integration.
- `openspec-protected-finish`: cohesive protected finish requirements relocated from integration.

### Modified Capabilities

- `openspec-integration`: Driver authority, planning continuation, companion scope, ceilings and specification relocation.
- `contained-independent-review`: native-home, bounded fallback and containment classification.
- `lossless-closeout-evidence`: deterministic record-only proof and path-free gate capture.
- `delivery-preflight-and-parity`: bounded companion and successor readiness checks.
- `exclusive-worker-runtime`: retain exclusive execution as an opt-in sub-worker route.
- `release-train-supervision`: consistent role and authority terminology.

## Impact

The change affects the delivery and independent-review skill packages, supervisor guidance, repository contracts, applicable current specs, packaging inventories, tests and installation and operator documentation identified in the authoritative brief. Existing receipt replay and serialized keys remain compatible. The Driver 2 exclusive paths in the dispatch are excluded. Planning and local commits are authorized here; implementation, publication and protected finish require their own applicable authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver direct Driver delivery, brief-bound continuation, deterministic record-only closure, bounded reviewer fallback and durable byte-cap headroom.",
  "scope": [
    "AGENTS.md",
    "README.md",
    ".claude-plugin/marketplace.json",
    "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/delivery-operations/AGENTS.md",
    "skills/software-development/openspec-delivery",
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "docs/openspec-workflow.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-review-configuration.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/configurable-backends.md",
    "docs/worker-runtime.md",
    "docs/delivery-operations.md",
    "openspec/specs/openspec-integration",
    "openspec/specs/openspec-planning-and-freeze",
    "openspec/specs/openspec-protected-finish",
    "openspec/specs/lossless-closeout-evidence",
    "openspec/specs/contained-independent-review",
    "openspec/specs/delivery-preflight-and-parity",
    "openspec/specs/exclusive-worker-runtime",
    "openspec/specs/release-train-supervision",
    "tests/agent-setup.test.mjs",
    "tests/approach-convergence.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/delivery-runtime-fixtures.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/delivery-status.test.mjs",
    "tests/direct-edit-custody-fixtures.mjs",
    "tests/documentation.test.mjs",
    "tests/evidence-retention.test.mjs",
    "tests/external-verification.test.mjs",
    "tests/fixture-durations.json",
    "tests/gate-capture.test.mjs",
    "tests/implementer-claims.test.mjs",
    "tests/implementer-observations.test.mjs",
    "tests/implementer-runtime.test.mjs",
    "tests/implementer-sandbox.test.mjs",
    "tests/item55-finish-credits.test.mjs",
    "tests/item55-pr-fix-lineage.test.mjs",
    "tests/item55-review-concurrency.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/openspec-integration.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/openspec-orchestration-core.test.mjs",
    "tests/openspec-policy.test.mjs",
    "tests/openspec-references.test.mjs",
    "tests/openspec-routing.test.mjs",
    "tests/openspec-worker-continuation.test.mjs",
    "tests/operator-workflow.test.mjs",
    "tests/orchestration-corrections.test.mjs",
    "tests/planning-boundary.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-command-fixture.mjs",
    "tests/review-direct-fixture.mjs",
    "tests/review-direct.test.mjs",
    "tests/review-incremental.test.mjs",
    "tests/run-implementer.test.mjs",
    "tests/terminal-adapters.test.mjs",
    "tests/test-shards.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/worker-handoff.test.mjs"
  ],
  "invariants": [
    "Preserve separate reviewer workspace, exact candidate and successor gate custody, approved scope enforcement and receipt replay compatibility.",
    "Record-only closure requires verified byte-identical relocation, receipt and gates; any non-archive diff requires independent review.",
    "Keep both low-touch-policy.mjs copies byte-identical, no new files in the two constrained skill packages, refactored core scripts at most 55000 bytes and all current specs at most 45000 bytes.",
    "Retain exclusive runtime qualification and keep all skill packages within 50 files."
  ],
  "nonGoals": [
    "Modify Driver 2 exclusive paths named in the dispatch.",
    "Publish, integrate, close issues or modify installed profiles under local execution authority."
  ],
  "adaptableAssumptions": [
    "Helper placement among the named existing sibling modules and fixture organization can adapt without changing required behavior or scope."
  ],
  "acceptance": [
    "Direct Driver role and future brief-bound continuation work without spurious exclusive worker or mechanical companion stops; unauthorized drift stops.",
    "Record-only closure, public trigger inventory and clean-rebase review inheritance are verified fail-closed with exact successor gates and required targeted review.",
    "AgY native-home and pinned primary-to-fallback receipt replay work, with unauthorized models and failures rejected.",
    "Moved current requirements and scenarios are preserved; specified script and spec headroom, package inventory and shared-policy identity are verified.",
    "Affected versions, contracts and guides are synchronized; positive and negative regression tests, all gates and detached zero-waiver exact-candidate review pass."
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
    "stop": "After separately approved and granted local execution, stop at verified finish readiness, material drift, failed gate, missing proof or exhausted budget; protected finish requires separate authority."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 3
  }
}
```

Run the dispatch-specified opengrep and skills-guard baseline comparisons separately as retained sidecars; do not pass private absolute paths to gate capture.
