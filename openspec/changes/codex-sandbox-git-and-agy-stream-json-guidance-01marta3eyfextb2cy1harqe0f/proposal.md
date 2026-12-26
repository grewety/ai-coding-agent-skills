---
metadata_version: 1
artifact: proposal
change: codex-sandbox-git-and-agy-stream-json-guidance-01marta3eyfextb2cy1harqe0f
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1057
---

## Why

A Driver can edit a linked checkout while Git cannot lock its index. Retrying wastes review time. An incorrectly framed AgY prompt, an ambiguous shipment flag or a forgotten Driver terminal can also stall a wave after the work is done.

## What Changes

- Explain how to preserve verified edits and who may accept them on the host.
- Show a complete AgY input line, how to recognize the final answer and how to report partial review coverage.
- Correct closeout commands and define when to reuse or retire a finished session.
- Ship the references with matching patch versions and regression checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `scope_specs: none` covers documentation and package synchronization only.

## Impact

The first five paths below own the guidance. The remaining paths are mechanical companions. Existing commands, schemas and permissions remain compatible.

Phase 1 stops uncommitted at plan-ready for Supervisor charter-v1 review. Phase 2 requires exact approval and a separate bounded grant that must explicitly authorize local candidate commits.

In this repository only the Driver writes Git and native `tasks.md`. The Driver owns all local commits and uses the qualified commit route, obtaining automatic review approval where required for `.git/worktrees/<name>/index.lock`. If Codex `workspace-write` blocks the lock and no approved Driver access is available, preserve the verified edits uncommitted in the worktree. Export a verified single-commit bundle only if explicitly authorized. Stop for an authorized Driver session or an explicit Operator-approved exception. A sandbox denial never transfers Git ownership to the Supervisor.

Require exact-candidate review, E2E and all applicable gates on the committed candidate before `finish-ready`. Protected finish requires separate authorization.

Allow at most three corrections within four rounds, 20 packets, 120 minutes and 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change. Stop on drift, missing custody, uncertain authority or exhausted limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Give Drivers and Supervisors safe, working examples for sandboxed Git handoff, AgY review, closeout and prompt retirement of finished Driver sessions, with consistent delivery-operations package versions.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/dispatch.md",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/wiki-delivery-sync/references/closeout.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Use synthetic examples and keep workspace-write containment, exact-candidate review, E2E and separate host authority intact.",
    "Retain ownership checks and adapter-specific cleanup order. Never retire an active or unrelated session.",
    "Keep scope_specs: none. Limit SKILL.md edits to version fields and keep wiki-delivery-sync/SKILL.md at or below 24,000 bytes."
  ],
  "nonGoals": [
    "No runtime behavior, dependency, capability or current spec changes.",
    "No live review dispatch, installation, deployment, publication, branch deletion or session cleanup."
  ],
  "adaptableAssumptions": [
    "Example placement and cross-links may vary within the five references. Update companions only where needed for consistency."
  ],
  "acceptance": [
    "Both Driver references retain Driver Git ownership by default and explain index.lock recovery. Supervisor staging, commit or bundle import requires adopting-project policy and an explicit grant.",
    "AgY examples cover the user envelope, both malformed inputs, terminal response and error handling and explicitly partial timeout fallback with full diffstat.",
    "Closeout examples match the shipment, archive, retirement, candidate, parity, upgrade and deploy CLIs and preserve YAML comments inside quoted values.",
    "Herdr and CLI guidance distinguish active fix turns from mandatory immediate retirement after verified integration, push and worktree deletion.",
    "Supervisor 1.31.2, wiki skill, scaffold and CLI 1.39.3 and delivery-operations 1.49.2 agree across distributions, guides and tests."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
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
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
