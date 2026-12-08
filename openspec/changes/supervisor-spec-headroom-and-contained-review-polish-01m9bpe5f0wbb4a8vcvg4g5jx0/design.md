---
metadata_version: 1
artifact: design
change: supervisor-spec-headroom-and-contained-review-polish-01m9bpe5f0wbb4a8vcvg4g5jx0
---
## Decisions

- Use `MODIFIED Requirements` deltas so OpenSpec applies the prose changes at archive time. Keep requirement titles and text verbatim, and retain scenario titles, bullet order, conditions and outcomes.
- Preserve the original semantics as each sentence is shortened. The two contained-review restorations explicitly name the conservative same-cap hold and verification under the original standalone grant's pinned schema and authority.
- Cap the archive projections at 32,000 bytes for supervision, 31,500 for wiki and 32,750 for contained review. Verify with strict OpenSpec validation, issue metadata validation and the candidate check against `origin/main`.
