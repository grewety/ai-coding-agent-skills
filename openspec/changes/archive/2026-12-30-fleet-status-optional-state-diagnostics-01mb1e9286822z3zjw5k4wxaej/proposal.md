---
metadata_version: 1
artifact: proposal
change: fleet-status-optional-state-diagnostics-01mb1e9286822z3zjw5k4wxaej
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1228
---
# Proposal

## Why

A healthy vault can lack a budget, note inbox, bus configuration or unused brief lanes. Fleet diagnostics currently make those gaps look like damaged evidence. An interactive handover also receives the same train reason as a corrupt grant.

## What Changes

- Recognize absence only at designated optional entries under verified parents. Keep failures visible and preserve independent observations.
- Give handover-only waves a distinct advisory reason while retaining unverified status and a structured diagnostic.
- Pin schema 1 behavior and scaffold markers in isolated fixtures. Synchronize wiki sync and its CLI from 1.42.3 to 1.42.4 and delivery-operations from 1.56.3 to 1.56.4.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki-fleet-status` — Refine unavailable evidence, optional counts and train reasons.

## Impact

Consumers retain the existing fields and must allow the new reason and fewer diagnostics. The contract scope below is the exact path list. Only the delta changes the specification until separately authorized archive promotion.

Phase 1 permits drafts, strict validation, issue metadata validation and private handover only. Later gates describe proposed verification under separate authority. No implementation, approval, freeze, external runs, commits, push or finish are authorized. Brief ceilings are 120 minutes, unlimited budget mode and 12 reviews. The proposed correction bound is separate from the review ceiling.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Report healthy optional absence quietly in fleet status and distinguish handovers without a grant from invalid train evidence.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-fleet-status.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "openspec/specs/delivery-wiki-fleet-status/spec.md",
    "openspec/changes/fleet-status-optional-state-diagnostics-01mb1e9286822z3zjw5k4wxaej/**",
    "tests/wiki-fleet-status.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Validate parents and entries in process. Verify private ownership and permissions on POSIX. Windows private-record writers enforce NTFS ACL privacy. Diagnose links, junctions, reparse points, unsafe permissions, unreadable or oversized records, invalid JSON or schema, conflicts and identity mismatches.",
    "Keep schema 1 advisory, bounded and read-only. Never execute vault code, spawn subprocesses, disclose private data or weaken grant enforcement.",
    "Keep scaffold.mjs at or below 46000 bytes and AGENTS.md chains at or below 24576 bytes. Add no AGENTS.md prose."
  ],
  "nonGoals": [
    "No runner, rotation, authorization or state format changes, vault repair, new dependencies or release.",
    "Reserve the current spec path for separate archive promotion."
  ],
  "adaptableAssumptions": [
    "Helper factoring and fixture organization may vary within scope."
  ],
  "acceptance": [
    "Golden snapshots show null budget and bus observations, zero notes and absent lane counts, and no diagnostics for clean optional absence.",
    "Unsafe or unavailable evidence yields scoped diagnostics and null dependent values while independent observations survive.",
    "A handover without a grant or conflicting runner evidence yields matching handover-without-grant reasons in the unverified train and diagnostic, with or without rotation companions. Invalid grants remain diagnostic and clean idle remains idle.",
    "Both scaffold routes retain every active lane marker. Tests, documentation and source versions agree on wiki 1.42.4 and bundle 1.56.4."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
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
    "stop": "After accepted charter review, exact approval and a separate bounded grant, stop at local finish readiness, or earlier on scope drift, missing authority, failed gates or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
