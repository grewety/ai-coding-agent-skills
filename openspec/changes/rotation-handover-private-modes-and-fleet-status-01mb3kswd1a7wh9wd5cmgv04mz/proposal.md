---
metadata_version: 1
artifact: proposal
change: rotation-handover-private-modes-and-fleet-status-01mb3kswd1a7wh9wd5cmgv04mz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1292
---
# Proposal

## Why

Wave 57 exposed rotation documents at mode 0664 under umask 002. Fleet inspection correctly rejected them, but operators could neither locate the unsafe entry safely nor distinguish routine interactive handovers and unused project storage from runner failures.

## What Changes

- Publish handovers and prompts privately from both rotation entry points, including explicit output paths. Refuse unsafe replacements.
- Add safe relative permission diagnostics and remediation to schema v1. Identify clean handovers without granting authority and detect conflicting runner records.
- Distinguish an uninitialized default project directory on a verified idle project from missing overrides and unavailable parents.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki-fleet-status` covers private rotation output and read-only evidence classification.

## Impact

Wiki sync writers will reject formerly accepted unsafe output paths. Fleet consumers retain existing fields, reasons and unknown values. Update the CLI, bundle, guides and tests together. No new dependency or migration is required.

## Goal Contract

Phase 1 permits this uncommitted draft and private handover only. Supervisor charter-v1 review and freeze precede separate execution approval and grant. Reserve current spec edits for authorized synchronization. The adapter limits are 120 minutes, 12 reviews, four rounds and 20 packets. Unlimited budget mode confers no spend authority and cannot override tighter integrated limits.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Publish owner-private rotation documents and distinguish clean handovers and unused default records from unsafe or conflicting evidence in schema-v1 fleet snapshots.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation-adapters.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-fleet-status.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/delivery-wiki-fleet-status/spec.md",
    "tests/wiki-fleet-status.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Use session-rotation-adapters.mjs with unchanged record-io.mjs for both writers. Require private directories and destinations, full link rejection, POSIX 0700/0600 and verified Windows ACLs.",
    "Preserve schema v1, vault identifiers, null versus zero, train precedence, independent pause and subprocess-free read-only inspection. Expose no private roots, binding paths, contents or secrets.",
    "Only verified idle default leaf absence or clean handover evidence merits the respective advisory. Preserve admission policy, isolation and all-project planning.",
    "Keep scripts within 900 lines and 50000 bytes each, SKILL.md within 18450 bytes, wiki sync within 60 files and the resulting fleet spec below 45000 bytes."
  ],
  "nonGoals": [
    "No repair, inferred grant, Supervisor tick or grant schema changes, installation, external execution or publication."
  ],
  "adaptableAssumptions": [
    "Internal factoring within the listed files and remediation wording may vary without changing diagnostic semantics or weakening checks."
  ],
  "acceptance": [
    "Exercise both writers under umasks 002, 022 and 077 and native Windows ACLs. Reject unsafe ancestors and destinations before replacement.",
    "Pin advisory and error JSON, hostile names, all runner conflicts, independent pause, default and explicit roots, verified empty lanes and null evidence. Trap writes, subprocesses and disclosure.",
    "Synchronize Rule 5 companions and verify package parity, all six tick suites, affected tests and gates on Linux, macOS and Windows. Identify pending native evidence explicitly."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/wave-train-runner-tick.test.mjs"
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
    "stop": "Stop after Phase 1 validation and private handover. Require separate approval and grant before execution. Hold on drift, failed gates, unclear custody or exhausted ceilings."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
