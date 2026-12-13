---
metadata_version: 1
artifact: proposal
change: hermes-supervisor-profile-binding-01m9rs7mhm3630wn6djqgwn4hn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/950
---

## Why

A director can dispatch several projects from one vault. The shared working directory cannot identify the intended Supervisor, and the fixed Hermes profile in the current playbook can direct a private query to the wrong project.

## What Changes

Support `hermes_profile` per product and an optional `- wiki: <profile>` line under `## Async Decision Gate & Orchestrator` in the private note body. Wire the trusted check into `node scripts/wiki.mjs env-probe --json` and require matching evidence for the selected vault and project before one-shot chat.

## Capabilities

### New Capabilities

- `hermes-supervisor-dispatch` covers deterministic routing, conditional verification and role separation.

### Modified Capabilities

None.

## Impact

Wiki Delivery Sync owns private binding validation and the callable check. Release Train Supervisor owns the director playbook. Synchronize both skill versions, the delivery-operations bundle, wiki CLI and scaffold pins, installation guidance and offline fixtures. Existing unconfigured callers retain their behavior without a Hermes dependency.

Step A ends with one validated plan-only draft commit and private handover. The prospective contract below requires independent charter acceptance, exact approval and a separate local grant. The 120-minute, 12-review and 20-packet ceilings apply cumulatively. The brief's unlimited budget mode preserves integrated token, round and per-attempt limits. No external actions are authorized.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Give the Hermes director a verified Supervisor profile for exactly one vault and project before any private dispatch.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/release-train-supervisor/references/hermes-orchestrator.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/AGENTS.md",
    "README.md", "AGENTS.md", "CHANGELOG.md", ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "docs/delivery-operations.md", "docs/environment-preparation.md",
    "docs/claude-installation.md", "docs/openspec-workflow.md",
    "tests/delivery-operations.test.mjs", "tests/delivery-operations-supervisor.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs", "tests/delivery-operations-wave-train.mjs",
    "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs", "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Trusted code selects by verified vault root and project key. Preserve repository custody, explicit grants, heartbeat checks and Decision Cards.",
    "Reject default and unverifiable identities. Keep B2.2 analysts outside director and Supervisor profiles.",
    "Keep the wiki inventory at 39 of 42 packaged files and wiki-env-probe.mjs below 46000 UTF-8 bytes. Preserve both existing delivery-wiki and release-train-supervision specs.",
    "Keep tests deterministic and offline. Track no machine paths, credentials or private profile state."
  ],
  "nonGoals": ["No live dispatch, profile provisioning, host changes, new dependencies, publication or integration."],
  "adaptableAssumptions": ["The fixed hermes-supervisor example can be replaced while retaining all governance overrides."],
  "acceptance": [
    "Keep projects as the only frontmatter key. Both formats support per-product overrides and the Markdown body carries the wiki override. Shared-vault projects, repeated keys across vaults and the repository-free wiki select the correct verified profile.",
    "env-probe --json verifies configured product and wiki overrides or explicit Hermes selection. Missing profiles, default and missing or mismatched tokens block dispatch. Unconfigured agy and codex report skip with zero Supervisor profile or dispatch calls, preserving tools.hermes --version inventory.",
    "The playbook consumes the checked result in the exact one-shot chat argv. Package pins, starter bytes and operator guidance agree. All gates and independent exact-candidate review pass."
  ],
  "gates": [
    ["node", "--test", "tests/delivery-operations.test.mjs", "tests/delivery-operations-supervisor.test.mjs", "tests/wiki-bootstrap-installers.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs", "tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "After separate approval and grant, stop at local finish readiness or earlier on drift, missing evidence, governance decisions or exhausted limits."
  },
  "budgets": {"minutes": 120, "corrections": 4}
}
```
