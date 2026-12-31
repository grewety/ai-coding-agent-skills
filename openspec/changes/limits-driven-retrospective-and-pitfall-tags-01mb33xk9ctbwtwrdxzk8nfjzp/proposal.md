---
metadata_version: 1
artifact: proposal
change: limits-driven-retrospective-and-pitfall-tags-01mb33xk9ctbwtwrdxzk8nfjzp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1296
---
# Proposal

## Why

Heartbeat uses one set of headroom defaults across package classes, while wave recap can count a near miss without verifying how the candidate was measured. Operators also need to find pitfalls relevant to their platform, client and stage while keeping the full runbook visible to audit and pruning.

## What Changes

- Resolve repository headroom from the bound candidate policy and keep historical recap tied to verified evidence from the wave.
- Add optional structured pitfall applicability and share active-rule parsing across the CLI, Supervisor context, recap and whole-runbook audit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` covers headroom observations, pitfall selection, audit and portable runtime behavior.
- `delivery-wiki-context` covers applicable pitfall projection and its existing reference and completeness contract.

## Impact

Tagged rules can narrow display in explicit contexts. Existing untagged rules stay universal. The portable CLI, installer inventory, bundle, guides and tests move together. The brief's dependency on `default-concurrent-next-promotion-policy-01mb61rjb89s933nq65cta7wpc` is present in the worktree parent history.

Advance `wiki-delivery-sync`, the runtime version pin in `scaffold.mjs`, and `@grewety/delivery-wiki` from 1.49.0 to 1.50.0. The `delivery-operations` bundle is at 1.67.0 after #1292. This change uses 1.68.0 if it lands before #1288, or 1.69.0 if #1288 lands first at 1.68.0. Verify the integrated version before Stage 2 and reconcile the marketplace and companion version tables on the resulting base.

## Goal Contract

### Goal

Use authoritative thresholds for live heartbeat and verified retrospective observations. Surface relevant pitfalls without weakening audit or pruning.

### Scope

The `scope` field below is the exact implementation allowlist from the governing brief's `scope_paths`. Phase 1 consists of this change's native OpenSpec planning files.

### Hard Invariants

Whole-runbook integrity, retrospective evidence, portable behavior and headroom limits are required by the `invariants` field below.

### Non-Goals

The exclusions in `nonGoals` below include historical rescans, policy relaxation and work outside the listed package and companion scope.

### Done Looks Like

The `acceptance` and `gates` fields below define parity, filtering and audit behavior, package verification and native three-OS evidence. The time and correction ceilings are proposed for review. The Phase 1 commit authorizes the planning record only. Execution authority comes from a separate grant.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make heartbeat and verified wave recap agree with candidate headroom policy, and let operators and Supervisor context select applicable pitfall rules without weakening the runbook audit.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-heartbeat.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-context.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-pitfalls.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md",
    "skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-context/spec.md",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "packages/delivery-wiki-cli/package.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Whole-runbook auditing always runs on every active rule and preserves needs_pruning, excess-rule and missing-tracking-tag checks, shipped-fix eligibility, external-rule protection and legacy Markdown. Applicability never changes counts, fix verification or pruning.",
    "All seven retrospective questions, causal reasoning and Q1 hosted CI timing evidence remain intact. Historical headroom uses verified candidate-bound evidence and its recorded policy, with unresolved measurements reported as unavailable.",
    "Preserve validated project overrides, the built-in warning defaults when scripts/limits.json is absent, bounded external-store traversal, the 13-entry pitfall warning, the strictly below 85% improvement target and mandatory untrusted framing of rule prose.",
    "Keep wiki-delivery-sync at most 60 files, wiki-wave-recap.mjs at most 900 physical lines and 50000 bytes, and wiki.mjs and wiki-help.mjs at most 50000 bytes each. Remove superseded logic and avoid unnecessary growth. Keep each projected current specification at most 45000 bytes."
  ],
  "nonGoals": [
    "Rescanning current checkouts to classify past waves, relaxing wiki-check or pruning guarantees, editing non-wiki skill packages, or changing the repository candidate gate or limits.",
    "Migrating existing runbooks or retained wave records. Tagging is optional and legacy records remain readable.",
    "Implementation, phase1-freeze, remote writes or protected finish under the Phase 1 assignment."
  ],
  "adaptableAssumptions": [
    "Internal factoring within the allowlist and diagnostic wording may change while preserving published behavior, evidence binding and package limits."
  ],
  "acceptance": [
    "Compare live and candidate-bound replay results with the candidate gate just below warning, at warning, at maximum and above maximum where applicable. Exercise explicit overrides, bounded external stores, built-in warnings when scripts/limits.json is absent and unavailable policy metrics when the file is corrupt, unreadable, oversized or unsafe.",
    "Replay valid, missing and invalid candidate_headroom evidence supplied via --evidence-root. Retain legacy near-miss counts in the recap summary and exclude them from actionable signals and --write-briefs candidates. Preserve Q1 through Q7, including hosted CI timing in Q1.",
    "Exercise pitfalls selectors and context --platform and --client, including aliases, stage coverage, missing runbooks, malformed applies_to and invalid or repeated selectors. Verify that wiki-wave.mjs compact recap delegates to the shared projection with equivalent untrusted framing, including truncation. Demonstrate identical whole-runbook audits and pruning decisions across filters.",
    "Verify the complete package, upgrades, docs and spec projection. Assert 1.50.0 in the wiki skill, scaffold and CLI, and the next integrated delivery-operations bundle version and aligned companion pins. Pass the affected suites on Linux, macOS and Windows and retain exact-candidate evidence before implementation acceptance."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor-evaluation.test.mjs",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/test-shard.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/wave-train-runner-tick.test.mjs"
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
    "stop": "Stop this assignment at the validated local Phase 1 planning commit. Supervisor charter-v1 review precedes freeze. Require separate approval and a bounded execution grant for implementation."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
