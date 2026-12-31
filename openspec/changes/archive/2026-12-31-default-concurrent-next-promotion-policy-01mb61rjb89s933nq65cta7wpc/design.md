---
metadata_version: 1
artifact: design
change: default-concurrent-next-promotion-policy-01mb61rjb89s933nq65cta7wpc
---
# Design

## Context

Today briefMove checks review and intake before its same-lane return. The grooming inventory already indexes invalid notes and verifies shipped prerequisites. rankedBriefs mixes review failures with other problems, and promotionCandidates requires a nonempty dependency list. A shipment returns a lane hint. Wave planning separately observes wiki Later notes and selects Next work.

## Goals / Non-Goals

Make replenishment timing explicit and observable across projects. Keep the existing review rubric, claim protocol, ranking, runner backfill and operator authority. No automatic promotion, new evidence store or additional handbook procedure.

## Decisions

### Resolve once per project snapshot

Use the existing frontmatter parser and a pure resolver in lib.mjs. Test field presence before validating the exact scalar. Only omission defaults. Refuse unreadable, malformed or unsafe profiles. Reuse project-schema in wiki-check and collect policy observations alongside findings. Render one JSON document on request and use the existing failure and strict-warning calculation for both output modes.

For single results expose string nextPromotionPolicy and source together. For aggregate output use records keyed by project identity, keeping existing collections intact. Support explicit brief-audit --all-projects --json alongside the existing --project route, rejecting mixed selectors. Cover ordinary and portfolio plan entry points with their existing project sets. Shipment remains scoped to one project per invocation. In env-probe enumerate safe vault profiles independently of product bindings so projects/wiki/PROJECT.md is included without adding a product checkout. Isolate diagnostic errors per project. Invalid selected policy blocks audit or planning before emitting actionable advice.

### Check the transition at its source

Validate policy inside briefMove and briefShip before side effects, including dry runs. Guard the selected profile against drift at the existing pre-write revision check. For after-wave Later or Parked to Next, call readLaneBriefs with { includeInvalid: true }. Require a successful scan with no entries. Emit a nonzero JSON refusal with project, policy, source and reason citing `next_promotion_policy: after-wave`. Apply this timing guard only to new admissions. Preserve rollback, same-lane validation, expected digest, claim and intake checks.

Keep existing move restrictions. Next is a queue. Re-evaluate prerequisites and compare each proposed Driver against active Now through wave-plan --readiness-lint and overlap-check before dispatch. Retain the existing handling of missing, malformed or unavailable proof and never turn a candidate into a prompt target directly.

### Derive two lists from the same ranked rows

In wiki-brief-grooming.mjs retain the review result separately during row construction while preserving the original problems array and dual diagnostics. Partition verified Later rows with valid scope, explicit dependencies and no unmet IDs or other problems. Check prerequisite links as well as depends_on. Use evaluateBriefReview for none, required and dual. Queue IDs blocked solely by review for brief-review-record, then recompute from current bytes. Exclude Parked from suggestions while supporting explicit moves. Keep intake and custody enforcement at move time. Avoid fetching live evidence from an offline audit.

### Separate shipment evidence from planning

Use the completed briefResult identity and lane as the live trigger. In wiki.mjs compose the successful JSON transition with a fresh grooming projection after the write succeeds. Pass the validated policy through the result so preview can report provenance without a second profile read. Preserve text output and null preview hint. Catch only follow-up observation failures. Report revisit status as available with both arrays (possibly empty), deferred with neither array while after-wave has siblings, or unavailable with a bounded diagnostic and no arrays if inspection fails. Never turn a transition error into success.

Reuse inventory and ranking without running checkout comparisons for every plan. Supply the projection from the CLI to wave planning via an existing options boundary or decorate results there. Grooming already imports wave and brief helpers. Avoid reverse imports in those modules and keep lib independent of commands. Repeated reads derive advice from live Now, Next and Later, verified prerequisite evidence and any explicitly supplied wave evidence. Archive dates cannot establish wave membership. A plan neither consumes nor synthesizes a shipment event.

## Risks / Trade-offs

- A concurrent edit may stale a suggestion. Revalidate at promotion and dispatch. A failed advisory read after shipment calls for a fresh audit only.
- wiki-briefs.mjs starts at 899 lines, wiki-wave.mjs at 45,605 bytes and wiki.mjs already exceeds the 46,000-byte warning at 46,464 bytes. Move cohesive transition formatting and CLI handling into wiki-transition.mjs and audit handling into grooming. Check byte and line counts before and after without packing code. Keep scaffold.mjs at 45,991 bytes and leave wiki-help.mjs unchanged.
- Verify old JSON consumers and plain output with isolated fixtures, including explicit concurrent versus omission, malformed profiles, invalid Now entries, review refresh, unavailable audit and final-sibling completion. Use existing test entry points and preserve legacy grooming and review assertions. No vault migration is required. Before reverting to older tools remove explicit overrides under separate vault authority to avoid silently ignoring them.
