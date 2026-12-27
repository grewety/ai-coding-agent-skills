---
metadata_version: 1
artifact: proposal
change: deterministic-wave-train-runner-and-pipeline-schema-01maw39fv09gq6szyxb4tv5mg7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1114
---

# Run bounded Wave-Trains from durable checkpoints

## Why

A fresh Supervisor must reconstruct which gates finished, which effects already happened and whether the next claim is allowed. A lost session can leave a recap unrecorded or cause a second dispatch. Put those decisions in the Supervisor package and retain the evidence needed to resume.

## What Changes

- Add a thin Node runner with a strict per-project pipeline, cancellable runtime adapters and read-only status.
- Bind claims, exact-candidate verification, integration, retrospective, relay and settlement to durable transitions. Preserve manual recovery and existing authority checks.
- Exercise restart and failure paths with isolated mocks and synchronize the complete portable distribution.

## Capabilities

### New Capabilities

None in the OpenSpec inventory.

### Modified Capabilities

None. The brief selects `scope_specs: none` and `skip_specs: true`. The runner automates existing bounded supervision obligations. Omit delta specs and leave `openspec/specs/**` untouched.

## Impact

Phase 1 owns only `openspec/changes/deterministic-wave-train-runner-and-pipeline-schema-01maw39fv09gq6szyxb4tv5mg7/`. Leave these drafts uncommitted for Supervisor charter-v1 review. Use Task-Guided execution for this prescribed workflow without deltas. The Goal Contract records prospective limits only. Require accepted review, exact plan freeze, approval and a separate bounded execution grant before implementation or local commits. Protected finish, external actions and paid runs retain their own authorization checks.

Only the Supervisor package is exclusive implementation scope. Other listed paths are mechanical companions for documentation, distribution and verification. Reserve `tests/fixture-shards.json` solely for required registration if the suite strategy changes under renewed authority.

Apply the tighter remaining ceilings across retries and restarts. Allow at most 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes. Hold on unknown usage.

## Review charter

```json
{
  "charter": {
    "clauses": ["Deterministic bounded progression", "Independent review and cancellation", "Recoverable effects", "Retained recap and private relay"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Planning only until reviewed and separately authorized. No scope or grant expansion."
    ],
    "tasks": ["1.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "A bounded Wave-Train completes each admitted wave from durable evidence and automatically advances while eligible, with no inherited Supervisor conversation.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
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
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-fixture.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/fixture-shards.json"
  ],
  "invariants": [
    "Intersect pipeline choices with the sealed scope, grant, phase authority, merge authority, mandatory gates and independent read-only review. Recheck before each effect.",
    "Stop on pause, revocation, exhaustion, unverifiable custody or material drift. Never replay an uncertain effect.",
    "Keep raw evidence and machine paths private. Only authorized sanitized framework findings may leave via the bound bus."
  ],
  "nonGoals": [
    "No current spec or delta, wiki package change, shared record-io change, installation, live pilot or publication. No new top-level suite or shard recalibration."
  ],
  "adaptableAssumptions": [
    "Module boundaries and fixture organization may change within package limits. Preserve existing manual commands, grant formats and stricter project rules."
  ],
  "acceptance": [
    "A valid project graph drives two waves through settlement. Invalid graphs, failed admission and stop signals prevent dispatch.",
    "A required rejection cancels running gates. A fresh round can pass only on matching evidence. Malformed results receive at most one bounded repair.",
    "Crash injection around claims, integration, relay and settlement proves recovery without duplicate effects. Status is read-only.",
    "Every exit accounts for recap and relay. Incomplete mandatory evidence prevents another claim. External contributions never acquire operator merge rights.",
    "Package pins, installation and operations guidance, fixture coverage and candidate headroom agree."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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
