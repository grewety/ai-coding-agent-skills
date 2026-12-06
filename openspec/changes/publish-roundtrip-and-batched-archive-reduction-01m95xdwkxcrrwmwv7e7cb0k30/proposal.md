---
metadata_version: 1
artifact: proposal
change: publish-roundtrip-and-batched-archive-reduction-01m95xdwkxcrrwmwv7e7cb0k30
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/254
---
# Reduce publish roundtrips and batch wave archives

## Why

Repeated pushes for changes that could converge locally and a separate archive PR for every implementation PR make sibling branches chase the protected target. The CI fast path shipped in #242 makes it possible to give a wave one archive PR while retaining the required `verify` check.

## What Changes

- Complete the exact-candidate local gates, independent read-only review and in-scope corrections before the first implementation push or PR. Hold cosmetic follow-ups that add no runtime verification signal. Admit hosted-only measurements only under explicit, bounded authority.
- Prepare wave changes in parallel and serialize implementation publication on the latest verified target. Use `Refs #<issue>` on implementation PRs. When the base changes, reconcile locally and renew exact-candidate evidence before publishing.
- After at least two implementation PRs in an explicitly adopted Supervisor wave have merged to `main` and passed integrated gates, use one separately authorized protected closure PR. Run native archive and spec promotion, stamp newly created current specs, and record a factual receipt for each change. After strict spec and metadata validation, full local tests and build, and confirmation of an `openspec/**`-only diff, require fresh independent read-only Direct-CLI worktree review of the exact closure SHA covering every archive and promotion. Use factual `Refs #<issue>` lines in the closure PR and keep closing keywords out of its body and commits. After protected merge and verified spec, archive and receipt readback for every member, explicitly close each verified issue with `gh issue close` under the closure grant and read back its closed disposition.
- Keep the existing two-PR route for one change, with its single-change `finish-readiness.mjs`, `change-guard.mjs`, `protected-finish.mjs` and `review-candidate.mjs` `relocatedPlan` behavior and historical replay. The Supervisor route uses separate implementation and batch authority and stops on missing evidence or a failed check.

## Single-PR closeout audit

Archiving inside each implementation PR was evaluated and rejected for parallel waves. Concurrent edits under `openspec/specs/**` can conflict, implementation PRs still need the full 20–30 minute three-OS verification, and post-merge archival preserves the actual integration evidence required by `propose-to-finish-ready`. A single batch archive for two or more merged PRs uses #242's estimated 1–2 minute PR fast path. For one change, retain the two-PR route.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-protected-finish` governs local publication readiness and the evidence required for a protected batched closure.
- `release-train-supervision` orders wave publication and reconciles each member before declaring closure or advancing a train.

## Impact

Phase 2 is limited to the brief's two skill entry points and existing references, `docs/delivery-operations.md`, `docs/openspec-workflow.md`, `tests/documentation.test.mjs`, `tests/delivery-operations.test.mjs` and the mechanical version companions listed in the design. Delivery and Supervisor keep their current package inventories.

The normal target is one implementation push per change and one fast-path closure PR per wave. Actual CI times and any exceptional reruns are measured observations. Required branch protection, Aikido, exact-head evidence, full local closure gates, factual receipt replay and issue acceptance remain mandatory. CI configuration, third-party packages, installed profiles and runtime runner changes are outside scope. This proposal grants no implementation or publication authority.
