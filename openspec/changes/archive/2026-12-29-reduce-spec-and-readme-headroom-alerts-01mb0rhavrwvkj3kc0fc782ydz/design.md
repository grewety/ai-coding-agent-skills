---
metadata_version: 1
artifact: design
change: reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz
---
# Design

## Context

The candidate gate checks current sizes and projects delta application at archive. The README warning is inclusive at 15,200 bytes; spec warnings start at 38,250 and failure is above 45,000. The plan digest includes `specs/**`, so complete all deltas before freeze. Phase 2 edits only README and runs verification; actual spec promotion happens after merge under the separate closure/archive grant.

## Decisions

Use Task-Guided planning because the brief prescribes the method, ordered verification and staged authority. Move complete requirement blocks and scenarios verbatim, rather than compressing normative prose. Removal entries identify the destination. The source-to-destination mapping is:

- `contained-independent-review` to `independent-review-cross-family-and-agy`: Static-only AgY delta review, Independent second-opinion admission, and Two-stage packet evidence.
- `openspec-integration` to `openspec-external-stores-and-worktrees`: Recoverable isolated workspace lifecycle, External store selection, Supervisor installation evidence, Project configuration, and Bounded Supervisor readiness probes.

The repository reference search across `skills/`, `scripts/`, and `tests/` identifies consumers of `openspec-integration`; retain `Verified checkbox-only gate inheritance` there, including its original scenarios. The moved blocks retain their exact titles, obligations, conditions and scenarios. Reconcile concurrent changes and recheck consumers before separately authorized promotion.

The Phase 1 candidate `archive_projection` reports these exact UTF-8 bytes:

| Capability | Current bytes | Projected bytes |
| --- | ---: | ---: |
| `contained-independent-review` | 41,851 | 32,252 |
| `independent-review-cross-family-and-agy` | 0 | 9,816 |
| `openspec-integration` | 38,778 | 33,100 |
| `openspec-external-stores-and-worktrees` | 0 | 5,894 |

All four projections are below the 38,250-byte warning and the 35,000-byte target. README is currently 15,188 bytes and Phase 2 must reduce it to at most 14,700 bytes while preserving documentation assertions and current guidance. The proposal identifies the specific redundant and historical passages for editing. Avoid packing lines, obscuring terminology, dropping invariants or changing limits.

Before archive, inspect projection separately from `byte_caps`, which still reports the two unarchived source specs. After separately authorized archive and relocation, check actual bytes, promoted spec validation, and zero `byte_caps` and `headroomAlerts` across README and the promoted specs. Other package headroom warnings are outside this change.

## Risks and boundaries

Relocation can affect readers that address a capability by path even when wording is unchanged. The reference search and pinned requirement protect known code consumers; compare the source and destination blocks and verify the projection before freeze. No behavior, package contents, tests or gate policy changes are intended.
