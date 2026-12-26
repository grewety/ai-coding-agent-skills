---
metadata_version: 1
artifact: proposal
change: herdr-core-interactive-agents-and-rotation-01maqfq7ekznx29hsm5r3rwqgb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1039
---
# Proposal

## Why

Herdr Core Drivers need to render their interactive agent directly in the terminal so operators can watch and steer them. Supervisor rotation currently targets the standalone Herdr socket and can time out during valid multi-project readiness checks.

## What Changes

- Launch Core Driver and successor Supervisor agents directly in a visible, steerable PTY and register them in the agents sidebar. Join the caller's current Herdr/Ovis space or an explicit override when available.
- Support an explicit `herdr-core` rotation adapter on POSIX and Windows. Require an unambiguous attached runtime and prove an independent, live successor has started its turn before marking the predecessor safe to retire.
- Limit stale Supervisor cleanup to verifiably owned terminals in the exact wiki and known space. Preserve Drivers, operator shells, terminals in other spaces, and the successor.
- Give each rotation planning call enough time for the selected projects' sequential readiness checks. Report actionable timeouts without disclosing executable paths.

## Capabilities

### New Capabilities

### Modified Capabilities

- `release-train-supervision` covers direct interactive Core Driver launch, space routing, fresh Supervisor rotation, and readiness timeout handling.

## Impact

The wiki sync rotation script and the Supervisor's Windows Core launcher and Herdr reference change, with offline delivery operations fixtures and coordinated documentation and packaging updates. Standalone Herdr 0.9.5 and Orca keep their existing routes and guards. Core 0.1.23 or later is eligible subject to the existing platform, client and attachment qualification.

## Non-goals

Changes to Herdr Core, Herdr.app or Ovis Desktop binaries and removal of the standalone Herdr or Orca routes are outside scope.

## Authority

Phase 1 permits planning artifacts, one verified GitHub documentation issue, local validation and bounded read-only charter review. Phase 2 owns the plan-only freeze commit under separate authority. Implementation, live agent qualification and publication require their own grants.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Keep Herdr Core Driver and successor Supervisor agents interactive and watchable in the caller's resolved Herdr/Ovis space, and protect rotation continuity and readiness diagnostics.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/scripts/herdr-windows-run.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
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
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/release-train-supervision/spec.md"
  ],
  "invariants": [
    "Use a direct agent foreground process in the Core PTY without shell wrappers or output redirection.",
    "Route by verified caller space or explicit override, preserve optional workspace metadata, and exclude tab/seen labels and synthetic spaces.",
    "Prove independent lifetime, exact live non-shell agent, first-message delivery where reported, correct resolved space and an active turn before retirement.",
    "Keep stale cleanup within exact verified wiki and space custody and protect unrelated terminals.",
    "Use a fresh session without resume, continue, compaction or hidden background conversation rotation.",
    "Preserve legacy routes and platform guards, and keep machine-local paths and private configuration out of tracked content."
  ],
  "nonGoals": [
    "Changes to Herdr Core, Herdr.app or Ovis Desktop binaries",
    "Removal of standalone Herdr or Orca routes",
    "Implementation, commits or publication in Phase 1"
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Authorized Core Drivers and rotated Supervisors render and accept interactive input in the resolved caller or override space. The launch copies only verified applicable workspace metadata and omits synthetic spaces and tab metadata.",
    "Positive live successor and current-turn proof gates predecessor retirement. Automatic cleanup excludes the caller and successor and affects only verified stale Supervisors in scope. Reconcile any unverified successor before retrying.",
    "All three wave-plan calls cover sequential readiness for the selected projects, with sanitized effective timeout reporting and preserved legacy adapter behavior.",
    "Offline fixtures and distribution checks demonstrate the launch, routing, custody, readiness and compatibility requirements with synchronized portable package companions."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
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
