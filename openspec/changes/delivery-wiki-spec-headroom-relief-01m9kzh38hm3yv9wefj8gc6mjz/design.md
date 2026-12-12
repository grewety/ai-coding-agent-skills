---
metadata_version: 1
artifact: design
change: delivery-wiki-spec-headroom-relief-01m9kzh38hm3yv9wefj8gc6mjz
---
# Design

## Context

The current delivery wiki spec defines 43 requirements and 114 scenarios. The headroom budget applies to the complete current spec projected after archival.

## Goals / Non-Goals

Reclaim at least 1,014 bytes so the projected spec sits strictly below 32,000 bytes through wording changes that preserve runtime behavior, policy, and interfaces.

## Decisions

Use full replacement blocks under `## MODIFIED Requirements` for Trusted public GitHub issue intake and 35 existing requirements. Use plain WHEN, THEN, and AND bullets for issue intake, keeping its scenario spacing and approval, replay, promotion, and write-cap conditions. Preserve all requirement and scenario headings, existing scenario blanks, backticked literals, numeric bounds, cadences, and fail-closed distinctions.

The archive projection is 31,970 bytes, down 1,043 bytes from 33,013 (strictly below the 32,000-byte cap). It retains 43 requirements, 114 scenarios, all four existing post-heading blank lines, and all 11 backticked spans, with zero typographic quotes and zero semantic lint errors.

## Risks / Trade-offs

Compact wording can change the scope of a condition or qualifier. Keep the original phrasing whenever a shorter equivalent is ambiguous. Verify the projection locally before committing.
