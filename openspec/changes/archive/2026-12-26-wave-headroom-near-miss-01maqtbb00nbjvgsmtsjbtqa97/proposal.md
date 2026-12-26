---
metadata_version: 1
artifact: proposal
change: wave-headroom-near-miss-01maqtbb00nbjvgsmtsjbtqa97
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1060
---

# Restore headroom for delivery specifications and the wiki playbook

## Why

The wiki and supervision specs have only 23 and 50 bytes free. The wiki skill has 177 bytes free. Routine corrections could block the next archive or package build.

## What Changes

- Transfer complete requirement blocks through paired removal and addition deltas.
- Move detailed brief custody and wave planning procedures into linked wiki references.
- Synchronize patch versions, documentation and distribution tests.

## Capabilities

### New Capabilities

- `delivery-wiki-onboarding` owns vault setup, starter distribution, baseline upgrades and private onboarding.
- `herdr-supervision` owns native Windows Herdr operation and interactive Core session custody.

### Modified Capabilities

- `delivery-wiki` retains ongoing vault operations, intake, wave planning and closeout.
- `release-train-supervision` retains general Driver supervision, wave decisions and verification.

## Impact

scope_specs: delivery-wiki, release-train-supervision, delivery-wiki-onboarding, herdr-supervision

The contract lists the two primary scope_paths first, followed by approved mechanical companions and four archive-only destinations. Treat shared companions as parallel_companions with #1061. Preserve existing CLI behavior, paths, evidence requirements and installation routes.

Phase 1 ends at uncommitted plan-ready. The local contract applies only after Supervisor charter-v1 review, exact approval and a separate bounded grant. Stop for drift, custody gaps, exhausted budgets or missing authority. Protected finish requires separate authorization.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Restore archive and wiki skill headroom without changing delivery behavior, then verify the synchronized portable packages.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references",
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
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/delivery-wiki-onboarding/spec.md",
    "openspec/specs/herdr-supervision/spec.md"
  ],
  "invariants": [
    "Only archive may promote the four specs. Preserve every requirement and scenario verbatim exactly once across each pair.",
    "Keep every skill rule, command, link destination, authority boundary and package resource available offline.",
    "Change only the version field of packages/delivery-wiki-cli/package.json. Preserve sibling edits and all existing limits."
  ],
  "nonGoals": [
    "No runtime changes, openspec-delivery edits, Supervisor package changes or distribution pipeline changes.",
    "No profile edits, publication, integration, archive or release under local authority."
  ],
  "adaptableAssumptions": [
    "Reference headings, placement and test organization may vary within scope while preserving discoverability and coverage."
  ],
  "acceptance": [
    "All four projected current specs are at most 35000 UTF-8 bytes each including archive metadata. The combined requirement blocks match the base byte for byte.",
    "wiki-delivery-sync/SKILL.md is at most 18500 bytes with at most two new references and at most 50 package files. Verify commands and resolved links in source and build.",
    "wiki-delivery-sync and @grewety/delivery-wiki are 1.39.4 and delivery-operations is 1.49.3 across affected manifests, scaffold, guides and tests."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
