---
metadata_version: 1
artifact: proposal
change: dual-model-brief-review-and-dedupe-gate-01mb3r948353jpwdqk2qchv5pz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1262
---
# Proposal

## Why

A combined reviewer name can pass the single-review gate even when only one reviewer approved the latest edit. Two operators can also overwrite each other's attestations because review metadata is excluded from the content digest. During backlog review, shared release files make it harder to distinguish overlapping work from similar proposals.

## What Changes

- Add opt-in `brief_review_gate: dual` with two scalar records and explicit checks for approval, freshness and distinct reviewers and model families.
- Add `brief-review-record` with a write-free preview and a full-file concurrency check. Reserve review fields for operators.
- Give reviewers offline scope and duplicate hints for Later briefs while retaining all existing conflict evidence.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-brief-review-gate` covers dual admission, recording custody and advisory grooming.

## Impact

Existing projects keep their gate and hash behavior. Upgrade all readers before enabling dual. Older readers reject the unknown mode. Family labels are self-reported. The CLI enforces their presence and distinctness without certifying which model ran.

## Goal Contract

Phase 1 covers only `openspec/changes/dual-model-brief-review-and-dedupe-gate-01mb3r948353jpwdqk2qchv5pz/**` and the private handover. The scope below lists future implementation paths including all mechanical companions. Only authorized archive promotes the delta to `openspec/specs/project-brief-review-gate/spec.md`. Apply the project parallel companion recipes to shared edits.

Standing brief ceilings are 180 minutes, unlimited budget mode, 12 reviews, four rounds and 20 packets. Allow three corrections after the first round. Repository review limits still apply. The gates below describe later execution and convey no grant.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Require two independent, current approvals when configured, record reviews safely and surface possible duplicate Later briefs for human review.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-review-gates.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-brief-grooming.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "tests/wiki-review-gates.mjs",
    "tests/wiki-brief-grooming.mjs",
    "tests/delivery-operations-briefs-intake.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Preserve none, required, rubric checks, scalar metadata and the five-field review digest. Unknown policy fails closed.",
    "Dual requires two approved slots bound to current content with distinct normalized reviewers and mandatory distinct normalized family labels.",
    "Require full-file compare-and-swap and atomic replacement. Reject contributor review metadata and preserve independent intake evidence.",
    "Offline hints cannot change eligibility or hide path or spec conflicts.",
    "Keep each changed packaged script within 900 lines and 50000 bytes and the wiki package within 60 files."
  ],
  "nonGoals": [
    "No inference, external identity verification, automatic merging or scheduling changes.",
    "No edits to wiki-briefs.mjs, Supervisor, CI, candidate or limits tooling, delivery-wiki or unrelated specs.",
    "No installed profile changes, external runs, commits, publication or finish."
  ],
  "adaptableAssumptions": [
    "Tune the offline similarity threshold against synthetic fixtures while retaining deterministic advisory output."
  ],
  "acceptance": [
    "Exercise brief-move, wave-plan, brief-audit and wiki-check with legacy, valid dual, malformed, conflicting and stale reviews.",
    "Prove command discovery, no-write preview, concurrent writer rejection, safe scalar updates and intake isolation.",
    "Show broad scopes, shared companions and Later duplicate evidence alongside real conflicts in text and JSON.",
    "Synchronize package, CLI, plugin, upgrade assertions, mechanical companion declaration and operator guidance. Pass affected suites and repository checks."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
    ],
    [
      "node",
      "--test",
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
    "commits": false,
    "stop": "Stop after strict draft validation and private handover. Execution requires separate approval and grant. Hold on custody uncertainty, material drift, failed gates or exhausted bounds."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
