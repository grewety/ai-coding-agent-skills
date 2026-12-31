---
metadata_version: 1
artifact: proposal
change: tick-guard-init-contention-race-fix-01mb47erpcww0sbpt54fc3mpt3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1270
---
# Make first tick acquisition safe under contention

## Why

Concurrent runners can observe a guard between publication and staging-link removal, or miss it during turnover. A losing runner can throw before reaching normal contention handling (#185). On Windows, lingering child handles can also make scratch removal fail after the job assertions finish (#193).

## What Changes

- Move bounded guard initialization and validation into the existing runner wrapper. Keep the lock protocol and busy response compatible.
- Add a synchronized multi-process regression and bounded Windows teardown retries in the tick suite.
- Update the Supervisor patch version and its release documentation and checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-pipeline` covers first acquisition under “Reconcile one bounded tick”.

## Impact

Both tick and portfolio guards use the same path. Existing records need no migration. Shared companion edits cover only Supervisor and delivery-operations versions and release notes. The current spec is reserved for authorized synchronization.

## Goal Contract

Phase 1 permits only `openspec/changes/tick-guard-init-contention-race-fix-01mb47erpcww0sbpt54fc3mpt3/**` and the private handover. The scope below bounds later work. The brief allows at most 120 minutes, 12 reviews, four rounds including three corrections and 20 packets. Unlimited budget mode grants no spend or override of repository ceilings.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "On Linux, macOS and Windows, admit one owner on a fresh records root, report competing calls as busy, permit reacquisition after release and tolerate temporary Windows fixture locks during teardown.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "tests/wave-train-runner-tick.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Use confined no-replace publication and require record(guard)?.version === 1 before lock access. Never create an empty guard with O_CREAT | O_EXCL, follow redirects, ingest linked records or repair another publication.",
    "Keep record-io.mjs, shared record() checks, tick.lock acquisition and release, and Windows job drain assertions intact. Preserve positive maxRetries on every recursive rmSync and surface terminal failures.",
    "Keep each script within 900 lines and 50,000 bytes, the Supervisor within 50 files and the promoted spec within 45,000 bytes without packing lines."
  ],
  "nonGoals": [
    "No lock protocol, record format, recovery policy or host changes. No other skills, capabilities, shard weights or unrelated guide edits."
  ],
  "adaptableAssumptions": [
    "Helper names, contender count and finite backoff intervals may vary within the existing tick and test time bounds."
  ],
  "acceptance": [
    "Synchronize independent processes without pre-seeding tick.guard. Observe one held lease, null from every peer, clean exits and a fresh acquisition after release.",
    "Exercise transient publication and missing reads. Prove corrupt, redirected and persistently linked guards fail closed and remain untouched.",
    "Demonstrate bounded cleanup recovery and propagation of unrelated or exhausted failures. Retain job exit evidence and pass recursive cleanup checks.",
    "Synchronize Supervisor 1.36.1 and the delivery-operations patch with scoped companions. Verify package limits and projected spec size."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick.test.mjs"
    ],
    [
      "node",
      "--test",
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
    "stop": "Stop after strict draft validation and private handover. Separate approval and grant required for execution. Hold on drift, uncertain custody, gate failure or exhausted ceilings."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
