---
metadata_version: 1
artifact: proposal
change: openspec-supervisor-prerequisite-and-2-4-1-delta-evaluation-01m9qp79zyf9q2xefpbdrb0pnh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/928
---

# Proposal

## Why

A Driver can inherit a wave whose Supervisor cannot run the repository's OpenSpec version. The current environment report checks a fixed floor and cannot establish skill freshness or authorize a personal workspace.

## What Changes

Check each managed project's CLI and skills before admission. Recognize standalone and npm installs offline, preserve existing worktree checks and publish a decision matrix for the 2.4.1 command surface.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- release-train-supervision blocks unready hosts before claim or dispatch.
- openspec-integration defines version evidence and personal workset boundaries.

## Impact

Older or unverifiable hosts need operator remediation. Preserve the existing Node prerequisite and supported installations. Only the Driver may change tasks and commit locally after the applicable approval. The Supervisor owns independent review and separately authorized closeout.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Block Supervisor admission on unmet OpenSpec prerequisites and document validated 2.4.1 feature decisions for issue #928.",
  "scope": [
    "AGENTS.md",
    "README.md",
    "CHANGELOG.md",
    "plugin.json",
    ".claude-plugin/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    ".agents/plugins/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "scripts/build-release-notes.mjs",
    "skills/delivery-operations/AGENTS.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "docs-lab/guides/release-train-supervision.md",
    "docs-lab/start/environment-preparation.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Read-only offline checks by default across startup, doctor and readiness lint. Verify the effective executable, project minimum and skill freshness before claim or dispatch.",
    "Keep private workset and store bindings local. Preserve linked checkout, Driver ownership, review and phase grants.",
    "Keep package isolation, file and byte ceilings, 21 docs pages and unmodified installations."
  ],
  "nonGoals": [
    "No automatic installation, forced update, profile edits, personal workset management, release, push, PR, integration or archive."
  ],
  "adaptableAssumptions": [
    "Replace path-only origin inference and the fixed minimum with verified evidence and a project-aware floor."
  ],
  "acceptance": [
    "Offline fixtures cover missing, malformed, outdated and eligible npm and standalone installations, higher project pins, skill drift and workset boundaries.",
    "Synchronize both operations skills, CLI, bundle, documentation, release metadata and the upstream decision matrix. Pass all gates with no candidate warnings or headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/delivery-runtime-setup.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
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
      "node",
      "scripts/check-candidate.mjs",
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
    "minutes": 90,
    "corrections": 3
  }
}
```
