---
metadata_version: 1
artifact: proposal
change: scaffold-portable-supervisor-contract-and-agent-docs-01mae7eqr8jaw75fdt4hagjnvr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/991
---

## Why

A fresh vault gives agents an index but no short route to dispatch instructions. The wave card shows recommendations, yet operators must assemble a Supervisor request by hand. Copying an entire local playbook into each vault would make those instructions drift.

## What Changes

Keep the reusable protocol and prompt templates in release-train-supervisor. Generate a small agent boot table, dispatch runbooks, local override section and pitfalls starter alongside separate human concepts. Extend wave-plan --emit-prompt with verified selections and a skill fallback. Explain how existing vaults can update the managed runtime while keeping local documents.

## Capabilities

### Modified Capabilities

- delivery-wiki will separate agent and human reading paths, preserve upgrade ownership and produce actionable advisory prompts.
- release-train-supervision will own the portable dispatch, monitoring and escalation contract.

## Impact

Update both optional skills, generated starter content, CLI distribution, tests and versioned companions. Existing vaults may keep their current guides. Step A permits only this planning commit. Independent charter review, exact approval and a separate bounded grant precede implementation. Stop on material drift, unsafe evidence, failed gates or exhausted bounds. Finish needs separate authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Give Supervisors a reusable dispatch protocol and wiki users compact agent instructions, separate human guides and safe ready-to-paste wave prompts across new and legacy vaults.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-agents.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/dispatch.md",
    "packages/delivery-wiki-cli/README.md"
  ],
  "invariants": [
    "Starter templates, generated vault files and canonical Supervisor dispatch references must contain zero machine-local paths, usernames, personal model pins or repo-specific parallel_companions.",
    "Keep planning read-only, deterministic and advisory. Preserve identity, priority, dependencies, companion checks, active Driver safety, custody, confirmation, independent review and separate phase grants.",
    "Preserve safe paths, private bindings, historical inventories, preview freshness and managed runtime ownership. Keep local edits, human guides and unmanaged content intact.",
    "Keep starter and npm runtime bytes aligned with the canonical wiki package. Respect file and byte limits and synchronize all affected skill, CLI and plugin pins."
  ],
  "nonGoals": [
    "No live vault migration, adapter or model selection, extra dependencies, automatic dispatch, policy changes, installed profile edits, publication or remote writes."
  ],
  "adaptableAssumptions": [
    "Helper placement, prose and fixture organization may vary within scope. Older vaults may lack all new runbooks."
  ],
  "acceptance": [
    "Automated tests assert zero machine-local paths, usernames, personal model pins or repo-specific parallel_companions across starter templates, generated starter files and the canonical Supervisor dispatch reference.",
    "Both starterDocuments() and templates/vault-agents.md route agents through a boot table to runbooks/agent-dispatch-contract.md. Tests verify links and enforce generated UTF-8 byte limits of 2048 for AGENTS.md, 2048 for runbooks/agent-dispatch-contract.md and 1024 for runbooks/supervisor-dispatch.md.",
    "The Supervisor skill owns portable dispatch, monitoring and escalation templates. Fresh CLI and ZIP vaults link a compact agent boot table and runbooks separately from human concepts.",
    "Text and JSON carry the same prompt with verified project and change IDs for safe parallel or single sequential choices. Missing local guidance uses the skill. Blocked or unverified selections yield diagnostics without runnable instructions.",
    "Synthetic 1.8.0 and 1.32.0 upgrade cases preserve customizations, reject stale previews and verify that the customized-vault guide directs users to previewed upgrade --replace-runtime without manual copying or merging of scripts, hooks or runtime-manifest.json."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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
    "minutes": 30,
    "corrections": 3
  }
}
```
