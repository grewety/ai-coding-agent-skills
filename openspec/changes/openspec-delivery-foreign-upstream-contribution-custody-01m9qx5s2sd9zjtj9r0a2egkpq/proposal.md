---
metadata_version: 1
artifact: proposal
change: openspec-delivery-foreign-upstream-contribution-custody-01m9qx5s2sd9zjtj9r0a2egkpq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/944
---

## Why

A maintainer can squash or replay a reviewed fork branch while unrelated commits land upstream. The resulting target can legitimately have neither the contributor's commit as an ancestor nor the same tree. Today the external store cannot distinguish this case from missing custody.

## What Changes

Introduce an explicit two-root external-upstream route. Seal an exact reviewed submission at contributed, renew it after feedback or base movement, then verify the actual upstream integration and archive in the store. A canonical upstream PR anchors evidence even when the adopting project has no documentation issue.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `foreign-fork-contributions` gains portable submission and renewal evidence.
- `openspec-planning-and-freeze` pins the mode, original base and issue policy.
- `openspec-protected-finish` verifies maintainer integration and containing-target gates.
- `lossless-closeout-evidence` binds the submission chain to the archived receipt.

## Impact

### Scope and Pre-Approved Mechanical Companions

The scope array below is exhaustive. It covers the canonical delivery package, four current specs at authorized promotion, behavioral tests and synchronized manifests, installation guides, tutorials, release notes, indexes and packaging assertions. Bump openspec-delivery and openspec-development from 1.28.0 to 1.29.0 together. Only adjust the root version pin without growth and, if the skill shrinks, its matching byte ceiling. The candidate checker and its test are conditional on that ratchet.

### Hard Invariants and Non-Goals

The arrays below bind these boundaries. This repository still requires issue #944. External-upstream is a downstream choice. Legacy evidence remains replayable under its original rules.

### Authority

This phase covers planning and one validated plan-only commit following accepted charter review. It ends before approval or execution. The local authority below is a ceiling for a later grant. Retain the sealed token limits, at most 12 reviews, 20 cumulative packets and four rounds. Stop for uncertain custody or changed scope and obtain renewed approval for covered changes.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Extend two-root external OpenSpec store custody in `openspec-delivery` so contributions from a fork to a **foreign upstream GitHub repository** (where maintainers hold merge authority and routinely squash-merge or rebase-merge PRs onto a fast-moving default branch) have an end-to-end cryptographic lifecycle — from pre-merge **`contributed` handoff** and **upstream-rebase review renewal** through **squash/rebase-compatible post-merge archive & receipts** — accompanied by synchronized documentation, skill instructions, and operator tutorials.",
  "scope": [
    "skills/software-development/openspec-delivery",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".agents/plugins/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "skills/software-development/AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/openspec-operator-tutorial.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-metadata.md",
    "docs/worker-runtime.md",
    "docs-lab/multi-repo/zero-footprint-fork-contributions.md",
    "docs-lab/guides/planning-and-delivery.md",
    "docs-lab/reference/glossary.md",
    "docs-lab/help/faq.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "scripts/check-candidate.mjs",
    "tests/check-candidate.test.mjs",
    "tests/change-guard.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/openspec-integration.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/external-verification.test.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/delivery-status.test.mjs",
    "openspec/specs/openspec-protected-finish/spec.md",
    "openspec/specs/lossless-closeout-evidence/spec.md",
    "openspec/specs/openspec-planning-and-freeze/spec.md",
    "openspec/specs/foreign-fork-contributions/spec.md"
  ],
  "invariants": [
    "Require explicit external-upstream selection and two distinct verified roots. Preserve operator and in-repo behavior and historical replay.",
    "Bind every submission to the approved plan, canonical PR, exact contributor gates and independent review. Reject forbidden delivery paths throughout the submitted range.",
    "Keep the original plan digest across renewals. Verify integration, detached target gates and immutable archive custody offline without local paths.",
    "Allow a null documentation issue only for external-upstream. Never grant maintainer authority or infer shipment from submission."
  ],
  "nonGoals": [
    "No network automation, merge or publication authority, profile changes, wiki or Supervisor implementation changes, or weakening of existing safeguards.",
    "No edits to openspec-integration, packaging ceiling increases or unrelated refactoring."
  ],
  "adaptableAssumptions": [
    "Helper placement, test fixture organization and example wording may vary within scope and byte limits. Full independent review on every renewal suffices."
  ],
  "acceptance": [
    "Synthetic fork and store fixtures demonstrate contribution, renewal and offline merge, squash and multi-commit rebase replay with unrelated upstream changes.",
    "Tampering with mode, PR, issue, history, evidence, archive or plan fails closed. Legacy operator fixtures keep their original results.",
    "Publishable local packages and tutorials agree on the 1.29.0 behavior and all candidate limits pass."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/change-guard.test.mjs",
      "tests/protected-finish.test.mjs",
      "tests/openspec-delivery.test.mjs",
      "tests/openspec-integration.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/openspec-metadata.test.mjs",
      "tests/external-verification.test.mjs",
      "tests/delivery-runtime.test.mjs",
      "tests/delivery-status.test.mjs"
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
    "stop": "Stop at local finish readiness under a separate approved execution grant. Stop earlier for drift, missing evidence or exhausted authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 8
  }
}
```
