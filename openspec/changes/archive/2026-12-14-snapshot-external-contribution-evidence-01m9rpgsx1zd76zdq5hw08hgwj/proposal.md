---
metadata_version: 1
artifact: proposal
change: snapshot-external-contribution-evidence-01m9rpgsx1zd76zdq5hw08hgwj
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/954
---

## Why

An issue body hash protects approval but cannot reconstruct which comments or PR changes a maintainer inspected. Copying an external report into a manual brief can also lose its origin. Maintainers need a stable evidence reference without bringing contributed content into the workspace.

## What Changes

Add private content-addressed snapshots to Wiki Delivery Sync. Keep online issue discovery as the default, opt into PRs explicitly and require declared manual transfers to supply verifiable evidence. Preserve existing issue approval and ordinary maintainer workflows.

## Capabilities

### New Capabilities

- `external-contribution-intake` covers capture, replay, origin checks, bounds and retention.

### Modified Capabilities

None.

## Impact

Synchronize the wiki runtime, scaffold, package pins, guidance and existing offline suites. Keep current specs untouched during delivery. Step A permits validated planning, the local draft and authorized charter corrections, and private handover. Independent charter acceptance, exact approval and a separate bounded grant precede implementation. Cumulative limits are 120 minutes, 4 bounded correction cycles, 12 reviews and 20 packets. Unlimited budget mode retains integrated token, round and attempt limits.

## Goal Contract

<!-- openspec-goal-contract is defined by the single fenced JSON block below. -->
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Let maintainers verify and replay bounded public issue, opt-in PR and manual evidence without executing contributions.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "tests/wiki-issue-intake.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Enforce cumulative ceilings of 120 minutes, 4 bounded correction cycles, 12 reviews and 20 packets across attempts.",
    "Preserve ADR 006 actor pins, holds, approval freshness and source_issue_sha256. Evidence grants no authority. Keep outbound contributions separate.",
    "Keep evidence private outside Git. Hold uncertain origin, invalid pins, drift, incomplete pagination, unverified comparisons, over 300 files or over 262144 canonical bytes.",
    "No fork checkout, link traversal, attachment download, install, execution of contributions, promotion or publication. Use deterministic offline fixtures without credentials or host paths.",
    "Leave delivery-wiki unchanged. Share at most one new wiki module across B2.1 through B2.3, at most 40 of 42 packaged files and every wiki script below 46000 UTF-8 bytes."
  ],
  "nonGoals": [
    "No analyst or dispatch automation, new dependencies, new test shards, profile changes, remote writes or integration."
  ],
  "adaptableAssumptions": [
    "The issue-only parser and runtime inventory can evolve. Canonical encoding details and private retention indexing may vary if pins, replay and custody remain verifiable."
  ],
  "acceptance": [
    "Both intake commands resolve the private records root. Replays deduplicate independently of change ID, lane and retrieval time. Pruning requires seven days since verified shipment of every reference.",
    "Manual file and digest routes bind origin and reference to verified evidence. Invalid external briefs fail checks. Ordinary maintainer briefs remain usable without evidence.",
    "Online defaults to issues. Explicit PR intake pins comparison and selected comments, records inert link metadata and detects changed or incomplete input before writing. Legacy issue approval remains independently enforced.",
    "Starter, installed runtime, CLI, plugin, skill versions and guidance agree. Boundary and refusal fixtures, all gates and independent exact-candidate review pass."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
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
    "stop": "Only after separate approval and grant, stop at local finish readiness or earlier on drift, uncertain custody, governance decisions, missing evidence or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
