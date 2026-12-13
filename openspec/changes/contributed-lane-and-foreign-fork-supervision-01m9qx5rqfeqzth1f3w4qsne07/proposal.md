---
metadata_version: 1
artifact: proposal
change: contributed-lane-and-foreign-fork-supervision-01m9qx5rqfeqzth1f3w4qsne07
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/941
---

# Proposal

## Why

A contributor can finish local work while maintainers still control the merge. Keeping that PR active occupies a Driver slot. Marking it shipped would release dependencies prematurely.

## What Changes

Record who can merge and where the PR lands. Give published contributions a visible waiting lane, track the upstream PR independently of its fork and document how to resume or close the work.

## Capabilities

### New Capabilities

- `foreign-fork-contributions` covers project registration, contribution custody, reconciliation and Supervisor handoff.

### Modified Capabilities

- `pr-watch-snapshot` preserves fork identity while reading exact-head evidence from the base repository.

## Impact

Both optional operations skills, the wiki CLI package, vault templates, tests and operator guides change together. Existing projects retain operator control by default.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Track review-ready foreign contributions outside active capacity until upstream disposition, preserving exact fork and base evidence through supervision and closeout.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md",
    "skills/delivery-operations/wiki-delivery-sync/references/closeout.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-claims.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-publication-evidence.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/templates/change-brief.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/release-train.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/scripts/pr-watch-snapshot.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
    "skills/delivery-operations/AGENTS.md",
    "docs-lab/multi-repo/zero-footprint-fork-contributions.md",
    "docs-lab/multi-repo/delivery-wiki-and-skills.md",
    "docs-lab/multi-repo/stores-and-pointers.md",
    "docs-lab/guides/release-train-supervision.md",
    "docs-lab/reference/cli.md",
    "docs-lab/reference/glossary.md",
    "docs/delivery-operations.md",
    "AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-workflows.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Default to operator authority. Only published review-ready external PRs qualify. Keep one unchanged change_id filename using git mv. Only verified shipment satisfies dependencies.",
    "Keep wiki GitHub inspection opt-in via --online and read-only. Preserve writer, lease, phase, review, archive and receipt requirements. Keep sibling stores separate from product and vault.",
    "Keep modified wiki scripts below 46000 bytes with two-space indentation, wiki SKILL.md below 20400 bytes, wiki package at most 42 files and README within 300 lines and 16000 bytes. Leave wiki-env-probe and current delivery-wiki and release-train-supervision specs untouched."
  ],
  "nonGoals": [
    "No delivery guard or protected-finish changes, relaxed squash or rebase custody, nested stores, wiki PR mutation, live publication, integration, archive or installed-profile edits."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Use offline fixtures in tests/delivery-operations-briefs.test.mjs to show wiki-issue-intake.mjs creates no duplicate brief for an issue bound in briefs/contributed/ and wiki-heartbeat.mjs and wiki-wave-recap.mjs detect duplicate identities across all lanes including contributed without crashing.",
    "Require exact reviewed open non-draft upstream publication on the bound target. Distinguish pending maintainer approval from red required checks, suppress external rerun and reopen advice, test field cleanup on exit and document the squash or rebase custody stop in the fork tutorial.",
    "Prove offline registration, additive upgrade, lane order, evidence checks, single-copy moves, capacity and dependency isolation, upstream reconciliation and operator compatibility with deterministic fixtures.",
    "Exercise external handoff without Refinery or lingering timers, feedback, closure, verified shipment and cross-fork exact-head snapshots with synthetic transports.",
    "Update the sibling-store tutorial, diagrams, help, contracts and companions for wiki-delivery-sync 1.28.0, release-train-supervisor 1.21.0 and delivery-operations 1.35.0. Pass all gates with zero candidate failures, warnings and headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/delivery-operations-workflows.mjs",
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
    "minutes": 120,
    "corrections": 3
  }
}
```

The phase brief (SHA-256 `2f29106ea31dcf1ae9e80fc11555ca1080e308a70c6fd33522971b32cc834dc8`) bounds the plan. Stop after the plan commit for Supervisor charter-v1 review, matching approval and separate local grant. Stop on drift, uncertain custody, exhausted limits or expiry at 2026-12-13T23:06:23Z. Retain the shared 120-minute limit and token ceilings of 1,000,000 per invocation or round, 10,000,000 per run and 20,000,000 per change across at most four rounds and twenty cumulative packets.
