---
metadata_version: 1
artifact: design
change: optional-project-brief-review-gate-01mapwa6y6rpcdxf460g2984ej
---

## Context

The starter ships dependency-free Node scripts. Promotion reads a source snapshot, wave planning compares scope and identity, and grooming and strict checks already collect problems for individual briefs.

## Goals / Non-Goals

Bind optional review to the content the operator reads. Preserve existing claim, contribution and dependency rules. Reviewer authentication, automatic approval, rubric execution and publication are outside this change.

## Decisions

- Put policy validation, canonicalization and attestation results in wiki-review-gates.mjs. Reject Git metadata and the private local note before checking the rubric with safeVaultPath and file metadata. Count a validated project pointer as an incoming link.
- Hash compact UTF-8 JSON in the order `title`, `scope_paths`, `scope_specs`, `depends_on`, `body`. Use explicit nulls for absent fields and trim outer body whitespace after LF normalization. This binds capability scope while preserving approval during routine lane updates.
- Exclude only the four brief review fields from the existing intake content binding so either review can happen first. Validate their scalar form in every lane. Refuse dependency edits that would leave Next with stale approval and direct the operator through Later for re-review.
- Return a missing or stale reason to callers. Verify the same content snapshot used for wave eligibility. Use existing audit problems to withhold candidates.
- Extend the shared starter and ownership inventories, retaining exact historical inventory recognition and surfacing new strict checks during upgrade previews.

## Risks / Trade-offs

A digest detects edits but cannot authenticate a reviewer. Operators must check the rubric and record their decision manually. The rubric is advisory content and changing it does not rehash briefs.

## Migration Plan

Preview the runtime upgrade, inspect strict findings, then confirm the reviewed preview. Set required only after reviewing existing Next and Now briefs. Set none to disable enforcement.
