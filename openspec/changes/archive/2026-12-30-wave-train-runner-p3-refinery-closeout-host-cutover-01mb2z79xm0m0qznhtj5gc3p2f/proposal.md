---
metadata_version: 1
artifact: proposal
change: wave-train-runner-p3-refinery-closeout-host-cutover-01mb2z79xm0m0qznhtj5gc3p2f
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1244
---
# Proposal

## Why

A tick can dispatch a reviewed candidate but cannot safely tell whether a lost publication response means the remote action succeeded. A duplicate PR or premature next claim could leave a wave with conflicting ownership or missing closeout evidence.

## What Changes

- Reconcile branch and PR observations before effects, serialize conditional integration and hand external contributions to upstream maintainers.
- Resume settlement and closeout by wave identity across crashes.
- Offer pinned JSON configuration and scheduler previews for Windows, Linux including WSL2, and macOS.
- **BREAKING** Retire journal execution and event replay. Finish or explicitly abandon legacy work under verified custody before switching engines.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-pipeline` defines host and scheduler custody, exact candidate checks and retry behavior.
- `release-train-supervision` defines exclusive cutover, Refinery, member settlement and closeout.

## Impact

Runner phase 3 of 3 (github_issue: 1244) preserves pinned custom hosts, read-only inspection, policy approvals and detached containment. The scope below plus `openspec/changes/wave-train-runner-p3-refinery-closeout-host-cutover-01mb2z79xm0m0qznhtj5gc3p2f/**` is exhaustive. Synchronize all listed mechanical companions within their ownership boundaries.

Only uncommitted planning is authorized. Run `openspec validate --all --strict` and `node scripts/validate-openspec-metadata.mjs --require-issue`, then hand over. Require charter review, separate freeze, approval and grant before execution. Brief ceilings are 180 minutes, budgetMode unlimited, 12 reviews, 4 rounds and 20 packets. Stricter policy and token limits prevail. Three proposed correction cycles follow the earlier runner plan. The gates below cover future implementation.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Complete a bounded Wave-Train tick from reviewed HEAD through safe publication, settlement and verified wave closeout on all supported hosts.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "tests/wave-train-runner-tick.mjs",
    "tests/wave-train-runner-derivation.mjs",
    "tests/wave-train-watchdog.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-pipeline-policy.mjs",
    "tests/delivery-operations-supervisor-evaluation.test.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/delivery-operations-supervisor-lifecycle.test.mjs",
    "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
    "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Bind every privileged effect to live authority, charter-v1, frozen plan, actual scope, checked tasks, exact HEAD, runner gates, independent APPROVE and applicable CI.",
    "Serialize Refinery by canonical repository. Treat remote text as untrusted. Never infer merge from ancestry or authority from a handover.",
    "Require exclusive engine and workload custody, private pinned inputs, structured argv and bounded retries. Preserve dirty work and mandatory reaping.",
    "Block the next claim until all settlements and the seven-answer recap, pitfalls and deduplicated relay validate. Preserve record-io.mjs byte for byte."
  ],
  "nonGoals": [
    "No live publication, scheduler installation, automatic legacy migration, governance relaxation or edits to wiki-delivery-sync or shard weights.",
    "Only authorized archive promotion may update current specs."
  ],
  "adaptableAssumptions": [
    "Helper boundaries and fixture layout may change within scope while preserving existing pins, interfaces outside retired paths and all size limits."
  ],
  "acceptance": [
    "Prove crash recovery and end-to-end outcomes in isolated native Linux, Windows and macOS suites including WSL2 boundaries. Preserve shard inventory and Wave 56 regressions.",
    "Run the listed gates on Linux and affected native shards elsewhere under applicable grants. Full unsharded Windows tests require explicit request.",
    "Verify promoted spec sizes, package inventory and synchronized Supervisor 1.34.0 and delivery-operations 1.60.0 guides, pins and release evidence."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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
    "stop": "Stop after draft validation and private handover. Require separate approval and grant before implementation. Stop on custody uncertainty, drift, failed gates or exhausted bounds."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
