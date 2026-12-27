---
metadata_version: 1
artifact: design
change: split-oversized-delivery-and-supervision-specs-01maw6k9j86075ch003gdf5t9b
---

# Split by operational responsibility

## Context

At base `4e1f41274fff51837c18628a7924442ae6b5eeef`, both parents exceed the 38,250-byte warning threshold in `scripts/limits.json`. The 45,000-byte cap stays fixed.

## Goals / Non-Goals

Restore growth room while preserving every observable rule. Leave software, documentation, public commands, installation and historical records unchanged. Keep planning files in this change directory. The Goal Contract lists the four eventual spec targets separately from the native planning inputs.

## Decisions

- Group wiki discovery, checkout and storage checks, overlap detection, path diagnostics and external store verification under readiness. Keep the decisions that consume those findings with wiki planning, custody and shipment.
- Group terminal interaction, startup, checkpoint transport, monitoring and cleanup under Driver runtime. Keep grants, wave policy, Supervisor rotation and publication with supervision. Splitting by file position would separate related safety checks.
- Use matching REMOVED and ADDED headings across each pair. The source removal gives the destination and the destination carries the entire original block in source order. Never apply one side alone. New deltas supply Purpose and OpenSpec creates Requirements. Stamp only missing current-spec identities during authorized promotion.
- A search of tests, scripts, docs and current specs found a Supervisor fixture that extracts “Operator wave decision” up to the next requirement. Keep “Bounded revocable Wave-Train grant” immediately after it. The wiki scope fixture uses the existing Purpose anchor. Both paths remain valid.
- OpenSpec 2.4.2 rejects unknown top-level metadata in strict mode. Use `x-delivery.github_issue` for the numeric ID and proposal frontmatter for the canonical issue URL.

Keep “Live nonblocking Herdr notification” with “Private opt-in for framework feedback” and “Deduplicated Later intake” in supervision. The Supervisor owns the decision to notify and the feedback policy.

## Two-PR promotion route

1. PR #1 carries only `openspec/changes/split-oversized-delivery-and-supervision-specs-01maw6k9j86075ch003gdf5t9b/**`. Leave `openspec/specs/**` untouched to satisfy `main_spec_edits`. Verify projected bytes including headers, full block and scenario parity, all declared gates and independent review. Stop locally at `review-ready`. Publication and integration require separate authority.
2. After verified integration, separately authorize Archive PR #2. Pin `promotionBase` to the verified pre-promotion revision and check both source preimages and absence of the new destinations. Run `delivery-cli archive-change` on the clean integrated base with that pin. Promote all four specs, stamp the two new capability identities and relocate the active change into the archive together. Preserve both parent identities.

On the archived tree, verify actual identities, purposes, requirements and byte counts against the limits below. Compare all blocks and scenarios with the pinned sources. Rerun every Goal Contract gate and require zero `byte_caps` warnings on the four paths. For each PR retain the pinned Supervisor suite pass count and evidence that the native wave archive fixture ran and passed.

## Promotion rehearsal

The installed 2.4.2 `findSpecUpdates` and `buildUpdatedSpec` functions rebuilt all four specs in memory. The strict content validator accepted each result including the identity headers. The repository archive projection also reported no warning or failure. Its smaller figures for new specs exclude those headers.

| Capability | Requirements | Scenarios | Projected bytes including identity |
| --- | ---: | ---: | ---: |
| delivery-wiki | 30 | 91 | 29,187 |
| delivery-wiki-readiness | 18 | 62 | 15,136 |
| release-train-supervision | 40 | 92 | 31,646 |
| release-train-driver-runtime | 21 | 44 | 13,155 |

Split each source and projected body at every level-three requirement heading. Remove only trailing newline separators and compare the sorted lists with multiplicity. All 109 blocks matched exactly, including all 289 scenarios.

## Risks / Trade-offs

A concurrent edit could invalidate a removal or strand a new delta at the old owner. Recheck preimages, references, block equality and byte counts against the integration base. Stop on drift or a new destination collision. Before promotion the current files still generate size warnings. Require zero warnings for these four paths after promotion. Keep both pairs together for review and any rollback. Discard failed projections without modifying archived records.
