---
metadata_version: 1
artifact: proposal
change: upgrade-openspec-2-4-2-prerequisites-01mae9c36pbynetrjg9qsbqvcn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/994
---

# Proposal

## Why

OpenSpec 2.4.2 ships two references with Explore. The current probe expects a single file per workflow and would reject a complete installation. CI and onboarding still select 2.4.1.

## What Changes

- Pin CI and the opt-in compatibility probe to the same 2.4.2 release and verify the complete generated packages.
- **BREAKING** Raise the local readiness floor to 2.4.2. Limit the tracked Windsurf exception to the verified release and read-only checks.
- Align current prerequisites, distribution versions, release notes and regression fixtures.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ci-supply-chain` verifies the exact CLI before strict validation.
- `delivery-wiki` gates doctor and context on the new minimum.
- `local-skill-installation` documents the current prerequisites and complete packages.
- `openspec-integration` aligns project configuration, workflow inventory and installation evidence and restricts the read-only legacy prompt exception to verified routes on 2.4.2.
- `release-train-supervision` updates global skill overwrite protection for OpenSpec 2.4.2.

## Impact

Operators using older CLIs need a separately authorized upgrade. Node 22.20.0+, installation scopes, store custody and phase authority stay unchanged. Four skills, two bundles and the wiki CLI require synchronized releases.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Upgrade the repository's pinned OpenSpec CLI baseline, CI verification workflow, current documentation, skill prerequisites, and live compatibility probe from OpenSpec 2.4.1 to v2.4.2 (@fission-ai/openspec@2.4.2).",
  "scope": [
    ".agents/plugins/marketplace.json",
    ".claude-plugin/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    ".github/workflows/ci.yml",
    "AGENTS.md",
    "CHANGELOG.md",
    "docs-lab/customize/project-config.md",
    "docs-lab/multi-repo/delivery-wiki-and-skills.md",
    "docs-lab/start/environment-preparation.md",
    "docs-lab/start/installation.md",
    "docs-lab/start/quickstart.md",
    "docs/claude-installation.md",
    "docs/configurable-backends.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-metadata.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-operator-tutorial.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "openspec/specs/ci-supply-chain/spec.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/local-skill-installation/spec.md",
    "openspec/specs/openspec-integration/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "packages/delivery-wiki-cli/package.json",
    "plugin.json",
    "README.md",
    "scripts/build-release-notes.mjs",
    "skills/delivery-operations/AGENTS.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/software-development/AGENTS.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-next/SKILL.md",
    "tests/agent-setup.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/documentation.test.mjs",
    "tests/harness-manifests.mjs",
    "tests/openspec-cli-compatibility.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs"
  ],
  "invariants": [
    "Upgrade the Supervisor host to openspec 2.4.2 before Driver work or the live probe. Never run openspec init --force or openspec update --force.",
    "Keep Node 22.20.0+, isolated credential-free probes, global skill safeguards, tracked Windsurf routes, normal Hermes scanning and complete package inventories.",
    "Preserve prior CHANGELOG.md entries, archives, existing byte ratchets, bundle isolation, independent review and Driver-only task and Git writes. Sync current specs only during authorized promotion."
  ],
  "nonGoals": [
    "No installed-profile edits, unrelated upgrades, new distribution channels, publication, integration or archive."
  ],
  "adaptableAssumptions": [
    "Replace single-file workflow assumptions with exact inventories. Adapt fixtures, escaped patterns and current examples to the verified release."
  ],
  "acceptance": [
    "CI installs and checks exactly 2.4.2. Wiki readiness rejects 2.4.1 and accepts stable 2.4.2 subject to higher project pins. Only verified 2.4.2 read-only readiness may accept the isolated tracked-route prompt.",
    "Verify all three Explore files and four router files. In docs/openspec-installation.md restrict the Hermes raw SKILL.md loop to six verified single-file workflows. Exclude Explore and require its complete scanned package or stop without installing it.",
    "The Windows Driver must pass the live 2.4.2 equivalent of npm run test:openspec through WSL2 Ubuntu. Sourcing . ~/.nvm/nvm.sh selects Linux Node >= 22.20.0 and sibling Linux npm without a hardcoded username. The gate runs the same node tests/openspec-cli-compatibility.mjs entrypoint. Missing or failed live Linux qualification blocks finish-readiness.",
    "Current guides, five deltas, four skill versions, two bundle versions, manifests, wiki CLI, scaffold and release notes agree. All gates pass with zero headroomAlerts and independent exact-candidate review resolves all findings."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/agent-setup.test.mjs",
      "tests/ci-supply-chain.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/documentation.test.mjs",
      "tests/openspec-delivery.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-runtime.test.mjs",
      "tests/operator-workflow.test.mjs",
      "tests/openspec-references.test.mjs"
    ],
    [
      "wsl",
      "-d",
      "Ubuntu",
      "--",
      "bash",
      "-c",
      ". ~/.nvm/nvm.sh && node tests/openspec-cli-compatibility.mjs"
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
