---
metadata_version: 1
artifact: design
change: test-shard-win32-six-shard-live-rebalance-and-seed-guard-fidelity-01m9j727bm7e3d0bc5mf2a86gq
---

## Approach

Use the Wave 78 suite timings to separate Candidate Check from Supervisor
and Gate Capture from Goal-First PR-fix lineage. Seed Candidate Check on
shard 2 and Gate Capture on shard 3, with companions that keep the refined
layout within both pinned historical replay ceiling tables.

Test seed validation through the Windows partitioner using a caller-supplied
rule that conflicts with a shipped seed. Keep independent assertions for
hotspot placement, median-weight sums, two-lane peaks, and the unchanged
layout fingerprints.

The local model checks placement and replay. Comparable Blacksmith runs
measure the realized wall-clock impact.
