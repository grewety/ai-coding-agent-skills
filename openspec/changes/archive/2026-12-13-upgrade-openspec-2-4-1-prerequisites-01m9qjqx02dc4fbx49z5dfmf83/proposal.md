---
metadata_version: 1
artifact: proposal
change: upgrade-openspec-2-4-1-prerequisites-01m9qjqx02dc4fbx49z5dfmf83
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/917
---

# Proposal

## Why

Issue #905 added guidance for safer global skill updates. CI and the live compatibility probe still exercise 2.4.0, so they cannot confirm the documented baseline.

## What Changes

Require OpenSpec 2.4.1 on Node 22.20.0+ across verification, installation and the wiki environment check. Keep project configuration and effective store guidance intact.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- ci-supply-chain pins the verified CLI.
- delivery-wiki checks the patch version before reporting readiness.
- openspec-integration aligns the supported CLI and compatibility evidence.

## Impact

Users on 2.4.0 must upgrade to meet the prerequisite. Synchronize package manifests, onboarding, release notes and regression coverage. Only the Driver may commit locally after the applicable gates. Preserve installed profiles and defer publication to the Supervisor.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Upgrade the OpenSpec CLI baseline, CI, current documentation, skill prerequisites and live compatibility probe to 2.4.1 for issue #917.",
  "scope": [
    ".github/workflows/ci.yml",
    "AGENTS.md",
    "README.md",
    "docs-lab/start/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/configurable-backends.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/getting-started.md",
    "docs/openspec-installation.md",
    "docs/openspec-metadata.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-operator-tutorial.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "scripts/build-release-notes.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/software-development/AGENTS.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/software-development/openspec-next/SKILL.md",
    "tests/agent-setup.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/openspec-cli-compatibility.mjs",
    "CHANGELOG.md",
    "skills/delivery-operations/AGENTS.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".agents/plugins/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    "tests/delivery-operations-wave-train.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/ci-supply-chain/spec.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/openspec-integration/spec.md"
  ],
  "invariants": [
    "Keep Node 22.20.0+, isolated credential-free probes, global skill safeguards and tracked Windsurf workflows.",
    "Synchronize approved package versions and preserve all size ceilings, strict gates and independent review."
  ],
  "nonGoals": [
    "No installed profile changes, force updates, historical rewrites, publication, archive or work on issue 918."
  ],
  "adaptableAssumptions": [
    "Replace prior patch-level expectations in current examples and synthetic fixtures."
  ],
  "acceptance": [
    "CI installs and checks exactly 2.4.1. The isolated live probe passes on 2.4.1.",
    "Current prerequisites agree across guides, skills, tests and release notes. Wiki readiness rejects 2.4.0 and accepts 2.4.1.",
    "Build and strict checks pass with zero headroom alerts and independent exact-candidate review resolves all findings."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/agent-setup.test.mjs",
      "tests/ci-supply-chain.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-fixture.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/delivery-operations-workflows.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-runtime-setup.mjs",
      "tests/documentation.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "npm",
      "run",
      "test:openspec"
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
    "minutes": 95,
    "corrections": 3
  }
}
```
