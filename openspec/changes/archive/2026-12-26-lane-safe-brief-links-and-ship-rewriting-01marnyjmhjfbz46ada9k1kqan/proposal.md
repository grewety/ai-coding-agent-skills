---
metadata_version: 1
artifact: proposal
change: lane-safe-brief-links-and-ship-rewriting-01marnyjmhjfbz46ada9k1kqan
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1042
---

# Preserve brief links through shipment

## Why

A brief in `projects/demo/briefs/next/` can link to `../../PROJECT.md` and pass validation. Under `briefs/shipped/2026-03/` the same spelling points into `briefs/`. Closeout can fail late or silently link to another file. Shipment summaries containing issue numbers also need to survive YAML parsing.

## What Changes

- Distinguish automatic rebasing notes from manual repair warnings during vault checks and opt-in wave readiness. Keep existing failures for broken references.
- Preview verified destination edits in source order. Apply the same edits on shipment, verify the result and restore the original on validation failure.
- Exercise scalar quoting on insert and replacement. Synchronize package versions, operator guidance and distribution tests.

## Capabilities

### Modified Capabilities

- `delivery-wiki` gains portability diagnostics and shipment guarantees alongside existing closeout and readiness requirements.

## Impact

Only later, next, now and parked gain diagnostics. Automatic rebasing notes allow strict checks and committed moves to pass. Manual repair warnings block both. Shipment also rebases contributed briefs under existing contribution rules. The Supervisor suite runs `testWaveTrain` as a run-only gate and stays under sibling ownership. The ordinary wave command, successful live output, IDs, receipts and existing shipped history retain their contracts. The current capability path is reserved for eventual promotion. Shared companions are reconciled at finish.

Phase 1 ends at uncommitted plan-ready. The contract below describes the proposed later grant. Require Supervisor charter-v1 re-check, matching approval and separate bounded authority before execution. Stop on material drift, missing custody, exhausted budgets or scope expansion. No publication is authorized.

The integrated ceilings are 120 minutes, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds including the initial review.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Keep verified brief links pointed at the same vault files through shipment, warn before dispatch and preserve YAML scalar values.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-markdown.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-transition.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "CHANGELOG.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/delivery-wiki/spec.md"
  ],
  "invariants": [
    "Preserve strict broken-link and anchor checks. Require safeVaultPath containment and the same verified target before and after rebasing.",
    "Never rewrite Markdown in frontmatter, fenced or inline code, external URLs or pure fragments.",
    "Keep dry runs read-only, enforce --expected-sha and --expected-head, preserve custody and rollback safely on checkVault failure."
  ],
  "nonGoals": [
    "No historical migration, inbound link edits, new Markdown dialect, network access or changes to contributed-lane policy.",
    "Exclude edits to Supervisor sources and sibling tests. Exclude installed profiles, publication and protected finish."
  ],
  "adaptableAssumptions": [
    "Reuse the existing scalar formatter where round-trip tests pass. Extract pure helpers into wiki-markdown.mjs to keep scripts below 900 lines and 50 KB.",
    "Call the wiki-markdown.mjs collector from lintNextBriefs in wiki-overlap.mjs before empty Next or missing repository exits, retaining findings alongside errors. Limit wiki-transition.mjs edits to filtering advisories if needed. Leave wiki-wave.mjs unchanged."
  ],
  "acceptance": [
    "wiki-check and opt-in wave readiness identify depth-sensitive and unportable links across later, next, now and parked. Test advisory nextHint and unchanged selection. Verify wiki-check --strict and brief-move --commit allow automatic rebasing notes and reject manual repair warnings. Preserve existing failures.",
    "Preview the same ordered rewrites applied live, including shipment from contributed. Prefix ../ only when verified, retain fragments and titles, and reject unsafe, missing or different targets without losing the source.",
    "Exercise protected spans, YAML quoting, CAS and rollback in isolated brief fixtures. Align wiki skill and CLI 1.39.0, delivery-operations 1.47.0, guidance and packaging checks."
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
