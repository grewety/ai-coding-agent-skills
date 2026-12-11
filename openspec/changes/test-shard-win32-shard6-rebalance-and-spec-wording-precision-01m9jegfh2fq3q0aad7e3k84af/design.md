---
metadata_version: 1
artifact: design
change: test-shard-win32-shard6-rebalance-and-spec-wording-precision-01m9jegfh2fq3q0aad7e3k84af
---

## Context

Shard 6 is the Wave 81 wall-clock tail even though its baseline median
weight is 172 seconds and its modeled two-lane peak is 86 seconds.
The existing models use per-file measurements and omit runner overhead.

## Decisions

Move the Direct-CLI receipts suite from shard 6 to shard 1 by adjusting
the replay seeds. Keep the existing refinement, hotspot rules and both
replay ceiling sets. Preserve the final placement in the regression test
and bound shard 6 below both baseline measurements. The existing
fingerprints verify the ordered assignments of the other native layouts.

Use a shared normative clause to state the independence of hotspot tests.
Retain every scenario and describe the exact pairwise caller conflict in
the seed-validation scenario.
