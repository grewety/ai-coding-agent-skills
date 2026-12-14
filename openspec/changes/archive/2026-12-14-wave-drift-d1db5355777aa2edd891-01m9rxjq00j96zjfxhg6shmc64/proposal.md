---
metadata_version: 1
artifact: proposal
change: wave-drift-d1db5355777aa2edd891-01m9rxjq00j96zjfxhg6shmc64
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/969
---

## Why

Manual snapshots can pin a title, yet analysis rejects the title bytes and citations because the manual evidence index contains only the body. A reviewer loses the ability to trace a requirement back to that title.

## What Changes

Require the matching title source for a titled manual snapshot and allow citations to that title. Keep body-only snapshots compatible and reject evidence that the snapshot does not bind.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `external-contribution-intake` clarifies when a manual title is available to the analyst and validator.

## Impact

Wiki Delivery Sync owns both checks. Synchronize its patch release, CLI, plugin, documentation and tests without changing the snapshot format. Step A stops at one validated, independently reviewed plan commit and private handover. Implementation needs separate approval and a bounded local grant.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Bind manual contribution title citations to verified title evidence while preserving body-only analysis, with regression coverage and synchronized wiki 1.32.2 and delivery-operations 1.40.2 pins.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "skills/delivery-operations/AGENTS.md",
    "AGENTS.md",
    "README.md",
    "CHANGELOG.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs"
  ],
  "invariants": [
    "Accept manual title evidence only with a verified title_sha256 and matching source. Preserve body-only snapshots, exact digest binding, unique IDs, HTML and bidi safeguards and non-manual behavior.",
    "Keep 40 wiki files, wiki-contribution-intake.mjs below 46000 bytes, wiki SKILL.md and root AGENTS.md pin-only with zero growth below 20400 and 30720 bytes respectively. Require zero candidate warnings and headroom alerts.",
    "Limit work to 120 minutes, 12 reviews, 20 packets and 4 rounds within integrated token ceilings."
  ],
  "nonGoals": [
    "No new suite, current spec edit, Supervisor change, dependency, profile edit, remote write, integration or publication."
  ],
  "adaptableAssumptions": [
    "The shared citation map can serve both consumers. Fixture construction and internal helpers may adapt within scope."
  ],
  "acceptance": [
    "Exercise manual evidence ingestion, exact title and body sources and valid paired references in the existing briefs suite. Reject missing or changed title bytes, wrong or missing reference digests, duplicate IDs and undeclared title sources or references. Preserve body-only acceptance.",
    "Synchronize wiki 1.32.2 and delivery-operations 1.40.2 packaging, guidance and assertions. Verify inventory, byte limits, gates and independent exact-candidate acceptance."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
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
    "stop": "Require exact approval and separate bounded local grant. Stop at local finish readiness or earlier on drift, missing evidence, uncertain custody, governance decisions or exhausted limits."
  },
  "budgets": {
    "corrections": 4,
    "minutes": 120
  }
}
```
