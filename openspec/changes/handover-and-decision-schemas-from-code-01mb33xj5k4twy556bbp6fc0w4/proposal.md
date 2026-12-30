---
metadata_version: 1
artifact: proposal
change: handover-and-decision-schemas-from-code-01mb33xj5k4twy556bbp6fc0w4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1263
---
# Proposal

## Why

Copying a checkpoint from prose can produce a rejected `done` state, an incomplete frozen plan or a record written under the wrong directory. Operators need to inspect the installed validator before preparing a record.

## What Changes

- Export the two contracts from the writer and provide offline `--schema`, `--template driver|decision` and `describe --kind driver|decision --json` queries.
- Replace duplicated field tables and action lists with tested commands. Explain the distinction between the records root and its private per-change child.
- Verify parity with the existing writer and decision reader in isolated recovery fixtures.

## Capabilities

### New Capabilities

- `release-train-handover-contracts` covers offline inspection and synthetic templates for both record types.

### Modified Capabilities

None.

## Impact

Existing version 1 records, write commands and decision reads keep their behavior. Scope shared files to Supervisor ownership, release metadata, documentation and related assertions. Reconcile concurrent version changes against the integrated parent. No external runs, implementation, commits or publication are authorized.

## Goal Contract

Phase 1 covers only `openspec/changes/handover-and-decision-schemas-from-code-01mb33xj5k4twy556bbp6fc0w4/**` and the private checkpoint. The current spec path below is reserved for authorized sync or archive. The brief sets 180 minutes, 12 reviews, four rounds including up to three corrections and 20 packets. Its unlimited budget mode grants no spend and does not override repository token limits.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Let Drivers and Supervisors inspect both effective record contracts offline and prepare structurally valid synthetic records without acquiring authority.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/handover-write.mjs",
    "skills/delivery-operations/release-train-supervisor/references/handover.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "openspec/specs/release-train-handover-contracts/spec.md",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Derive queries and validation from shared definitions in handover-write.mjs. Preserve fail-closed record validation, freshness, identity, atomic publication and reporting behavior.",
    "Queries never access records, credentials, Git, clocks or external commands and never write files. Reject mixed modes before effects. All observations and templates remain untrusted.",
    "Add zero Supervisor package files. Stay within 50 files and keep handover-write.mjs within 900 lines and 50,000 bytes."
  ],
  "nonGoals": [
    "No new transitions, grants, decision writer, dependencies, wiki adoption or runtime custody changes.",
    "Exclude wiki-delivery-sync, packages, .github, scripts/limits.json, scripts/check-candidate.mjs and all other capabilities including release-train-supervision, project-brief-review-gate, native-test-scheduling and ci-supply-chain."
  ],
  "adaptableAssumptions": [
    "Descriptor layout, internal helper names and synthetic values may evolve within the specified query forms and validation semantics."
  ],
  "acceptance": [
    "Compare both descriptions with the aggregate export and live predicates. Prove deterministic offline behavior and rejection of mixed flags without effects.",
    "Validate unchanged templates structurally, then verify filled identities with fixed time. Cover malformed, stale, future, mismatched and conditionally incomplete records and preservation of prior bytes.",
    "Exercise documented commands, synchronize Supervisor and bundle versions, guides and release checks, and verify package inventory and candidate headroom."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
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
    "stop": "Stop after strict draft validation and private handover. Require separate approval and bounded grant before execution. Hold on material drift, uncertain custody, failed gates or exhausted limits."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
