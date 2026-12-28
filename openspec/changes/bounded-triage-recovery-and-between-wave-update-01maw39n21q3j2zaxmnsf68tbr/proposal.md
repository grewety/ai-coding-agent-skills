---
metadata_version: 1
artifact: proposal
change: bounded-triage-recovery-and-between-wave-update-01maw39n21q3j2zaxmnsf68tbr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1122
---
# Bounded recovery and between-wave updates

## Why

Unexpected failures currently require intervention, while effort and framework updates need deterministic safeguards to protect ongoing product waves. Add bounded recovery and qualified between-wave updates while preserving custody and review.

## What Changes

- Add bounded, sanitized triage and retain framework quirks on success and exhaustion.
- Add client/model effort profiles, capable-first selection, bounded retry escalation and telemetry.
- Evaluate downstream-controlled updates before wave claims with verified rollback and receipt or held relay.
- Cover these paths with isolated fixtures and synchronize portable package companions.

## Capabilities

### New Capabilities

None declared: this scoped tooling change explicitly selects `skip_specs: true` and `scope_specs: none`.

### Modified Capabilities

None declared. Existing spec requirements and governance remain binding; the Supervisor should review the explicit no-spec scope because the proposed runner behavior changes.

## Impact

Phase 1 permits only uncommitted planning drafts and the private handover. Subsequent work is Task-Guided, contingent on charter-v1 review, exact plan approval and a separate bounded `approve and run` grant. Existing configurations retain compatible defaults; no installed profile or live project is modified. Stop on material drift, uncertain custody or exhausted authority. Caps: 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes. External operations and protected finish require their own authority.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Bounded guarded triage and durable quirk relay",
      "Capable model effort profiles and bounded escalation",
      "Qualified between-wave update and verified rollback",
      "Isolated coverage and distribution consistency"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Planning only until Supervisor charter-v1 acceptance, exact approval and separate bounded grant; preserve all custody and safety controls."
    ],
    "tasks": [
      "1.1",
      "2.1",
      "3.1",
      "4.1",
      "5.1"
    ],
    "gates": [
      "Affected suites",
      "Build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate with zero new headroomAlerts"
    ]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Recover bounded Wave-Train failures, escalate effort safely, and check qualified framework updates between waves without disrupting product delivery.",
  "scope": [
    "openspec/changes/bounded-triage-recovery-and-between-wave-update-01maw39n21q3j2zaxmnsf68tbr",
    "skills/delivery-operations/release-train-supervisor",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Never weaken tests or bypass review, CI or security, widen scope, force-push, delete user work or touch sibling projects.",
    "Never automatically exceed high effort or start on a weaker model; no mid-wave update.",
    "Sanitize machine-local paths, usernames and secrets before hub relay; preserve owner-private records and existing authorization and custody checks.",
    "No new candidate headroomAlerts; preserve package isolation and record-io byte identity."
  ],
  "nonGoals": [
    "No changes to openspec/specs, wiki-delivery-sync, record-io.mjs, packages/delivery-wiki-cli or fixture shard and duration inventories.",
    "No implementation, local commits, publication or external runs under Phase 1 authority."
  ],
  "adaptableAssumptions": [
    "Use qualified host callbacks and deterministic typed actions; unknown profiles or unsafe and unverifiable operations hold rather than infer authority.",
    "Preserve compatible existing configurations with explicit defaults; treat version ordering and lock observations as verified inputs, not broadcast instructions."
  ],
  "acceptance": [
    "Bounded triage defaults to five attempts; strict JSON requires non-empty diagnosis and recovery_action, boolean retry_stage, classification project/framework/environment, and optional sanitized quirk with friction_key, root_cause, reproduction and prevention_proposal. Reject missing, invalid or extra keys and unsafe actions; false retry_stage halts immediately, while true requests a failed-stage retry after admitted safe recovery. Retain private sanitized diagnostics and relay confirmed framework quirks on recovery and exhaustion.",
    "Effort profiles cover the five requested clients and qualified models, start capable at medium, escalate supported rungs only up to high, scale timeouts and record telemetry.",
    "Between-wave update policy checks a clean unlocked vault before claim, verifies updates and acknowledges success; failed updates restore verified baseline and continue the planned wave, and inaccessible hub fails open.",
    "Isolated fixtures cover recovery, exhaustion, forbidden actions, stall separation, effort and update success, rollback and unavailable hub. Add scenarios as awaited nested t.test subtests inside existing registered fixtures in tests/delivery-operations-wave-train.mjs and tests/delivery-operations-supervisor.test.mjs, preserving exact runner: title and inventory assertions without editing shard or duration inventories.",
    "Supervisor 1.31.14 and delivery-operations 1.49.21 and exact inventories agree across mechanical companions; no new headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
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
      "node",
      "scripts/validate-openspec-metadata.mjs",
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
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
