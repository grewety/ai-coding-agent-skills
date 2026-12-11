---
metadata_version: 1
artifact: design
change: blacksmith-six-shard-windows-rebalance-01m9hkn5n223dxm51td59t6w2r
---

## Context

The generic least-loaded partitioner balanced the six Windows shard totals
within 200 ms but grouped three slow suites on shard 4. The eight-shard Windows
partitioner already separates hotspot cohorts and uses historical Windows spans
to compare balanced layouts.

## Decisions

- Reuse the Windows partitioner with the selected shard count. Give the
  six-shard layout its own separation rules for the Wave 69, Wave 55, and
  Wave 48 cohorts and for the paired lineage and direct-review suites.
- Retain the calibrated weights. The six-shard weighted spread stays at 200 ms,
  and the modeled peak across two lanes drops from 185.1 s to 183.6 s. The peak
  summed span across the three calibration waves drops from 448.804 s to
  395.861 s. These estimates use the existing calibration and hosted wall time
  requires a comparable Blacksmith run.
- Assert deterministic, disjoint coverage, separate hotspot and anchor suites,
  a 1.001 maximum-to-minimum load ratio, and at least 18% headroom under the
  225-second modeled two-lane limit. Compare the eight-shard assignments
  directly with the baseline and retain their existing regression checks.
