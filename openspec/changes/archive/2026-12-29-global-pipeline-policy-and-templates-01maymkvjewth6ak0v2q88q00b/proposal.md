---
metadata_version: 1
artifact: proposal
change: global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1193
---

# Global pipeline policy and templates

## Why

Project pipelines currently require individual configuration and their approved digest does not bind separate runner options or host policy. Operators need reusable, enforceable controls without weakening standalone compatibility, execution custody or approval.

## What Changes

- M1: resolve trusted host policy and typed ceilings, bind composite approval and audit fingerprints, migrate safely and pin wave inputs.
- M2: opt into complete named templates, merge DAG steps by immutable ID and explain materialized configuration and provenance.
- M3: enable explicitly scoped interactive configuration, deterministic guarded writes, separate batch approval and rollback, with offline coverage and synchronized distribution guidance.

## Capabilities

### New Capabilities

- `release-train-pipeline`: global policy, template resolution, configuration, approval, migration and wave custody.

### Modified Capabilities

None. Preserve the existing `release-train-supervision` spec unchanged.

## Impact and authority

Standalone pipelines without global configuration or required policy retain byte-identical compiled output and digest. Policy adoption requires explicit migration and new approvals; it does not confer wave, external run or publication authority. Phase 1 permits only uncommitted drafts; matching approval and a separate bounded grant precede implementation. No installed profile, shared record helper or unrelated package is modified. WSL2 and Windows remain distinct hosts.

## Scope paths

```yaml
scope_paths:
  - openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/.openspec.yaml
  - openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/proposal.md
  - openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/design.md
  - openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/specs/release-train-pipeline/spec.md
  - openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/tasks.md
  - openspec/specs/release-train-pipeline/spec.md
  - skills/delivery-operations/release-train-supervisor/scripts/pipeline-resolve.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train-pipeline.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner-stages.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/effort-profiles.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs
  - skills/delivery-operations/release-train-supervisor/scripts/triage-recovery.mjs
  - skills/delivery-operations/release-train-supervisor/SKILL.md
  - skills/delivery-operations/release-train-supervisor/references/wave-train.md
  - skills/delivery-operations/release-train-supervisor/references/handover.md
  - skills/delivery-operations/AGENTS.md
  - .claude-plugin/marketplace.json
  - README.md
  - CHANGELOG.md
  - AGENTS.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/environment-preparation.md
  - docs/openspec-workflow.md
  - tests/delivery-operations-env-probe.test.mjs
  - tests/delivery-operations-pipeline-policy.mjs
  - tests/delivery-operations-supervisor-runner.test.mjs
  - tests/delivery-operations-supervisor-runner-boundary.test.mjs
  - tests/delivery-operations-supervisor-runner-preclaim.test.mjs
  - tests/delivery-operations-supervisor-runner-recovery.test.mjs
  - tests/delivery-operations-supervisor-lifecycle.test.mjs
  - tests/delivery-operations-supervisor.test.mjs
  - tests/delivery-operations-wave-train.mjs
  - tests/claude-packaging.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/release-notes.test.mjs
  - tests/documentation.test.mjs
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver verified global pipeline policy, opt-in templates and interactive configuration with safe migration and unchanged standalone behavior.",
  "scope": [
    "openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/.openspec.yaml",
    "openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/proposal.md",
    "openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/design.md",
    "openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/specs/release-train-pipeline/spec.md",
    "openspec/changes/global-pipeline-policy-and-templates-01maymkvjewth6ak0v2q88q00b/tasks.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "skills/delivery-operations/release-train-supervisor/scripts/pipeline-resolve.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-pipeline.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner-stages.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/effort-profiles.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/triage-recovery.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/handover.md",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "CHANGELOG.md",
    "AGENTS.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-pipeline-policy.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
    "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "tests/delivery-operations-supervisor-lifecycle.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Keep compiler role, read-only and cancellation invariants immutable; fail closed on security, custody and approval failures.",
    "Bind approvals and checkpoint execution to effective inputs, protect mandatory gates and preserve legacy standalone digest compatibility.",
    "Maintain private host custody, existing shared record I/O parity, package isolation and fixture inventories."
  ],
  "nonGoals": [
    "Registry-backed project discovery, remote publication, shared profile edits or modifying record-io.mjs."
  ],
  "adaptableAssumptions": [
    "Internal representation may change within scope without weakening the specified safety contracts."
  ],
  "acceptance": [
    "All three milestones and delta scenarios pass offline positive and negative regression coverage with synchronized documentation and package versions.",
    "Required gates pass and independent exact-candidate review has no findings or coverage limitations."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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
    "stop": "Phase 1 ends at uncommitted validated drafts; implementation requires matching approval and a separate bounded grant, and protected finish requires separate authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```

## Review charter

Review policy and template trust boundaries, deterministic resolution and approvals, legacy migration and checkpoint behavior, configurator custody, tests and packaging as a whole. Standing brief ceilings: 120 minutes, 12 reviews, token mode with 1,000,000 invocation, 10,000,000 run and 20,000,000 change tokens, 20 packets and 4 rounds; public zero cost. Remaining narrower limits apply and do not confer authority.
