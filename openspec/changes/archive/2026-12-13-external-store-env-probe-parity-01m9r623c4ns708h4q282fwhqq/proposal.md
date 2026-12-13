---
metadata_version: 1
artifact: proposal
change: external-store-env-probe-parity-01m9r623c4ns708h4q282fwhqq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/938
---

# Proposal

## Why

A product without local OpenSpec files can pass a lower CLI minimum than its store permits and preview the wrong checkout. OpenSpec also flags intentional Windsurf routes as legacy files, blocking otherwise clean readiness checks.

## What Changes

Resolve policy and preview location independently. Verify the files behind a legacy-only prompt before allowing read-only readiness to pass.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` defines policy fallback, preview location and the evidence needed to accept pointers.
- `release-train-supervision` applies those rules before claim or dispatch.

## Impact

The wiki probe, offline Supervisor tests, installation and operations guidance and package versions change together. Setup and update authority stay unchanged.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Supervisor readiness enforces the effective minimum and checks the correct checkout while accepting only proven repository pointer prompts.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/openspec-installation.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Keep the 2.4.1 floor, adoption, custody and workset checks. Only ENOENT permits policy fallback. Reject unreadable, linked, oversized (>1 MiB), duplicate or invalid policy.",
    "Never force updates, remove routes or accept skill drift, global edits, genuine legacy artifacts or uncertain evidence. Keep tests offline and portable.",
    "Keep wiki-env-probe.mjs below 46000 bytes with no new package files, wiki SKILL.md within 20400 bytes and package within 42 files. Respect 34500 and 34000 byte integration and supervision projections respectively."
  ],
  "nonGoals": [
    "No contributed lane, external merge authority, foreign upstream custody, delivery-wiki spec edits, publication, archive or installed profile changes."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "A store minimum of 2.5.0 blocks 2.4.1 without product policy. Missing local openspec selects store cwd independently. Preserve product precedence and single-root behavior.",
    "Only verified tracked Windsurf routes alone can explain a legacy-only prompt with empty changes and failures and absent or empty global changes. Cover positive and adversarial cases.",
    "Synchronize wiki-delivery-sync 1.27.0, delivery-operations 1.34.0, docs and mechanical companions. Pass all gates without candidate warnings or headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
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
