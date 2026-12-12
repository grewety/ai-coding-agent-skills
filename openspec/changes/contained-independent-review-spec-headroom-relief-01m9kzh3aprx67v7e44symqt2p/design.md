---
metadata_version: 1
artifact: design
change: contained-independent-review-spec-headroom-relief-01m9kzh3aprx67v7e44symqt2p
---

## Context

Wave 100-B addresses the contained independent review spec. Wave 100-A addresses delivery wiki headroom.

## Goals / Non-Goals

- Project the contained independent review spec below 32,000 bytes, reclaiming at least 900 bytes.
- Preserve requirement and scenario identities, bullet structure, literal spans, numerical thresholds, cadence, qualifiers and fail-closed distinctions.
- Keep this phase scoped to change artifacts, local verification and one local commit.

## Decisions

Use complete requirement blocks in a single `## MODIFIED Requirements` delta. Edit prose within those blocks and keep the requirement and scenario headings verbatim. Compare the projected spec with the base for ordered headings, scenario blanks, bullet markers, literal spans, thresholds and ASCII quotation marks. Read the edited clauses against the original to verify meaning.

## Risks / Trade-offs

Shorter wording can hide a qualifier or change the scope of a condition. Keep explicit actors and operative conditions, including distinct outcomes for missing and uncertain evidence. Use the repository's archive projection to measure the result without writing current specs.
