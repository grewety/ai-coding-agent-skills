---
metadata_version: 1
artifact: design
change: spec-semantic-lint-setext-and-spec-headroom-01m9mv9yn40fhfm96ynfaqbg0k
---

## Preamble boundaries

Use the previous line's indentation state to recognize a setext underline only in an open paragraph. Accept a run of equals signs or hyphens with up to three leading spaces and optional trailing spaces or tabs. The heading ends the paragraph, so skip subsequent indented code lines until prose resumes. After a blank line, standalone equals signs or two hyphens start prose. Three or more hyphens still form a thematic break.

## Specification headroom

Shorten repeated conditions and outcomes within their existing requirement and scenario boundaries. Preserve normative language, literal spans, numerical limits and exclusivity. Compare in-memory projections with the current specs and check both against the 30,000-byte ceiling before archive.
