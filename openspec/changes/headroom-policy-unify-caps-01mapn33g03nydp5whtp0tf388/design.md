---
metadata_version: 1
artifact: design
change: headroom-policy-unify-caps-01mapn33g03nydp5whtp0tf388
---

## Context

The candidate gate checks both contributor guidance and actual inventories. Its file limits also select script checks, so changing one can accidentally change the other.

## Decisions

Share the 60-file ceiling across repository checks for the three named packages. This 60-file ceiling replaces the `exclusive-worker-runtime` rule that “orchestration adds zero files over its 50-file baseline”. Select script checks independently. Retain the 46-file advisory threshold and the default ceiling for other packages. Apply the existing 38,250-byte warning and 45,000-byte maximum to current and projected specs.

## Risks and scope

Test both sides of the inventory boundary and preserve shared-module parity. The separate packaged `delivery-status.mjs` preflight retains its 50-file limit until migration in Phase 2 (`headroom-single-source-limits`). Defer pin migration, a limits registry and module or spec splits.
