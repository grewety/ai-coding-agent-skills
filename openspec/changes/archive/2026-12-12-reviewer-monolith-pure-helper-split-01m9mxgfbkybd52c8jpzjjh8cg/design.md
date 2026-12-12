---
metadata_version: 1
artifact: design
change: reviewer-monolith-pure-helper-split-01m9mxgfbkybd52c8jpzjjh8cg
---

## Context

The input, adapter and supervisor modules depend on one another. Importing the input module from either extracted module would introduce a cycle.

## Decisions

- Share canonical data and path checks through `review-schemas.mjs`. Keep worker and planning validation injected through the existing factory.
- Move native response parsing and usage accounting into `review-stream-audit.mjs`. Keep file and process access in their existing owners.
- Hash both scripts together when either appears. The independent digest distinguishes an older package from a current package missing both scripts.

## Risks and verification

Re-export identity checks and native fixtures catch interface drift. Exercise partial inventories, byte changes and earlier consolidated and Direct-CLI layouts. Verify package limits and run the local gates before Supervisor review.
