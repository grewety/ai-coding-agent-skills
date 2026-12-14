---
metadata_version: 1
artifact: proposal
change: contain-contributed-code-evaluation-01m9rpgtwmy3ca75q2p0td6ev5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/963
---

## Why

A reviewer may need to observe a failure that the diff alone cannot explain. Running a contributor's test in a normal checkout exposes the operator's machine. The reviewer needs a way to answer that one question while keeping ordinary intake static.

## What Changes

Add a standalone `evaluate-contribution.mjs` command for a separately authorized evaluator. Bind one operation to an immutable comparison, require verified disposable isolation, and return bounded private evidence with a teardown result. Hold when any guarantee is unavailable.

## Capabilities

### New Capabilities

- `isolated-contribution-evaluation` covers exceptional execution from grant verification through disposal.

### Modified Capabilities

None.

## Impact

Release Train Supervisor packages the command and operator guidance. Existing intake, planning dispatch and exclusive implementer flows remain unchanged. Only evaluators need a qualified Linux Bubblewrap or rootless container provider. Synchronize the optional bundle and its distribution checks.

Limit edits to `docs/worker-runtime.md` to a cross-reference to the standalone evaluator guidance.

Step A ends with one validated plan-only draft commit and private handover. Implementation requires accepted independent charter review, exact Goal-First approval and a separate bounded local grant. Unlimited budget mode retains the integrated ceilings and cumulative limits of 120 minutes, 4 corrections, 12 reviews and 20 packets.

## Goal Contract

<!-- openspec-goal-contract is defined by the single fenced JSON block below. -->
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Answer a review question that static evidence leaves unresolved through one separately authorized operation on the exact contribution in a disposable isolated runtime.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/scripts",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    "docs/worker-runtime.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/wiki-issue-intake.mjs"
  ],
  "invariants": [
    "Ordinary intake, analysis, approval and dispatch never execute contributions or grant execution. Only the independent evaluator may consume an authenticated single-run grant.",
    "Require matching commit and merge base, exact argv, verified provider, enforceable CPU, memory, wall-clock and log-byte caps and cleanup readiness before launch.",
    "No host credentials, writable host mounts, shared caches or network. Treat output as inert private evidence. Never retry, publish, invoke tools from output or reuse environments.",
    "Hold on drift, missing isolation or uncertain teardown. Preserve existing intake and worker custody.",
    "Keep root AGENTS.md below 30720 UTF-8 bytes, Supervisor SKILL.md below 20400 and affected scripts below 46000 each.",
    "Respect cumulative ceilings of 120 minutes, 4 corrections, 12 reviews and 20 packets and all integrated token, round and attempt limits."
  ],
  "nonGoals": [
    "Leave worker runtime code and the exclusive-worker-runtime spec unchanged. Allow only a documentation cross-reference in docs/worker-runtime.md.",
    "No hosting service, wiki deployment, OpenSpec Delivery changes, current spec edits, CI changes, new test suites, real contribution runs, installations, publication or integration."
  ],
  "adaptableAssumptions": [
    "Reuse private record checks where compatible. Provider adapters, evidence format and fixture layout may evolve within scope while preserving the launch and settlement guarantees."
  ],
  "acceptance": [
    "Prove a single authorized invocation through Linux unprivileged Bubblewrap and rootless container adapters. Refuse worktree-only, unqualified and unsupported hosts including default Windows and macOS.",
    "Demonstrate zero launches on invalid grants, replay, drift or incomplete isolation. Exercise all caps, hostile evidence and teardown failure with durable holds.",
    "Keep portable deterministic fixtures distinct from live host qualification. Synchronize Supervisor 1.24.0, delivery-operations 1.40.0, guidance, contracts and package checks. Pass gates and independent exact-candidate review."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/delivery-operations-briefs.test.mjs"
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
    "commits": true,
    "stop": "After separate approval and bounded grant, stop at local finish readiness or earlier on scope drift, uncertain custody, missing evidence, governance decisions or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
