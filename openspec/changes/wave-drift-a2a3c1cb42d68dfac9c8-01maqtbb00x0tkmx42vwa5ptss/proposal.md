---
metadata_version: 1
artifact: proposal
change: wave-drift-a2a3c1cb42d68dfac9c8-01maqtbb00x0tkmx42vwa5ptss
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1066
---

# Default new wiki briefs to explicit spec scope

## Why

A brief created without spec changes can reach wave-recap with missing scope and block verification. The existing delivery-wiki requirement already specifies the default.

## What Changes

- Write `scope_specs: none` for friction and review-gate candidates, heartbeat signals, intake and the starter template. Keep the existing transition default and explicit drift capability.
- Cover each writer with regression tests and synchronize the wiki skill, CLI and operations bundle patch versions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Recap inputs already covers every writer. This implementation correction uses `skip_specs: true`.

## Impact

scope_specs: none

The first eight contract entries are primary scope_paths. The remaining parallel_companions cover mechanical synchronization only. Update affected pins and guidance, retain historical entries and limit the CLI manifest change to its version.

Update the exact starter frontmatter key list in `tests/delivery-operations-workflows.mjs` to include `scope_specs` and verify the parsed default is `none`. Keep strict equality.

Phase 1 stops uncommitted at plan-ready. Future local authority requires accepted charter-v1 review, matching approval and a separate bounded grant. Respect the 120-minute ceiling, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds. Protected finish remains separate.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Close delivery-wiki/new-brief-scope-default-incomplete across fresh wiki briefs and ship-ready package sources.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-heartbeat.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/templates/change-brief.md",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-workflows.mjs",
    "tests/wiki-issue-intake.mjs",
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
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Emit exactly one scope_specs scalar. Preserve drift capability, evidence, admission, deduplication and preview behavior.",
    "Keep shipped-scope checks and overlap semantics intact. Preserve strict fixture assertions and all repository limits.",
    "Stop for unresolved scope, custody, authority or budget gaps."
  ],
  "nonGoals": [
    "No current or delta spec edits, existing brief migrations, changes to Supervisor code or validation policy.",
    "No installation, external execution, publication, integration, archive or release."
  ],
  "adaptableAssumptions": [
    "Field order, YAML quoting and test placement within approved paths may vary while preserving parsed values and coverage."
  ],
  "acceptance": [
    "Fresh transition, starter, friction, review-gate, heartbeat and intake briefs declare none. Drift briefs retain their capability. Shipped recap accepts generated none and still rejects missing or invalid values.",
    "Synchronize wiki-delivery-sync and @grewety/delivery-wiki from 1.39.4 to 1.39.5 and delivery-operations from 1.49.3 to 1.49.4 across source, scaffold, marketplace, documentation, release notes and tests.",
    "Keep recap and intake below 46000 bytes and the delivery-operations contributor chain below 24576 bytes. All gates pass."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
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
