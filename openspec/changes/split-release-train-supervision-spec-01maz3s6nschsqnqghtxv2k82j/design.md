---
metadata_version: 1
artifact: design
change: split-release-train-supervision-spec-01maz3s6nschsqnqghtxv2k82j
---

# Design

## Context

The six consecutive fleet requirements at the end of release-train-supervision describe advisory wiki fleet behavior and can be relocated without changing their content. The preclaim archive fixture extracts Operator wave decision from the existing capability, so it must remain intact. The delivery-wiki capability remains separate and unchanged.

## Approach

Use six native REMOVED entries with migration pointers and six corresponding ADDED entries copied verbatim, including scenarios. Supply Purpose for the new capability. Compare requirement blocks byte-for-byte, check the unchanged remainder and simulate or inspect authorized archive output in an isolated fixture before promotion. Archive stamps current-spec identity metadata under the repository contract. The 43,278-byte source should reduce to approximately 34,576 bytes; the new capability should be approximately 9 KB. For PR 1, require `archive_projection` to show both specs below 38,250 bytes; the pre-archive `byte_caps` headroom alert on `openspec/specs/release-train-supervision/spec.md` is expected until archive. For PR 2, require actual post-archive sizes of `openspec/specs/release-train-supervision/spec.md` and `openspec/specs/delivery-wiki-fleet-status/spec.md`, including identity frontmatter, below 38,250 bytes, with zero `byte_caps` alerts on either path.

## Boundaries

Only change-local drafts are written in Phase 1. Later local work, archive and publication remain subject to their own approvals and grants. No runtime, package or behavioral change is intended.

## Risks / Rollback

Before archive, recheck the `release-train-supervision/spec.md` source preimage and confirm `openspec/specs/delivery-wiki-fleet-status/` is absent; stop on drift or collision. Discard failed scratch projections. Before integration, drop change-local deltas to roll back. After an integrated archive, revert both specs together as a unit, never one side alone.
