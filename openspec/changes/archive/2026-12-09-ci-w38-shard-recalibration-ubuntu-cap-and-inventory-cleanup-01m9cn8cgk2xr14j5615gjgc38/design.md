---
metadata_version: 1
artifact: design
change: ci-w38-shard-recalibration-ubuntu-cap-and-inventory-cleanup-01m9cn8cgk2xr14j5615gjgc38
---

## Decisions

- Round all 75 measured file spans on each platform to the nearest 100 milliseconds. Keep the existing hotspot separations and historical macOS two-shard replay. Place the formerly co-located Low-Touch Delivery and Operator Workflow suites on separate Windows shards. With the new weights, shard 2 pairs Low-Touch Delivery with a shorter companion, Delivery Operations Briefs at 72.0 seconds compared with 130.9 seconds for Operator Workflow. The Windows weights span 279.6–279.7 seconds per shard, with a 182.0-second two-lane peak. The 195-second hosted goal for shard 2 requires a new wall-time measurement.
- macOS weights span 220.4–220.5 seconds per shard, with a 110.3-second two-lane peak and an 80.7-second maximum file weight. Retain the existing two-lane guards. Windows reserves 85 seconds between its 185-second baseline guard and the 270-second hosted job target for setup, build and contention.
- Apply the existing low-CPU Linux cap to Supervisor, keeping effective concurrency and standalone fixture registration on their existing paths.
- Compute Operator Workflow's four estimates from its recorded test durations, totaling 25,696 milliseconds. An unmeasured test still receives the scheduler's fallback when assigning live tests to workers. Incremental review's worker total follows its own recorded fixture durations, and its individual worker estimates remain within 5% of each other and large enough for the longest test.

## Verification

Run the scheduler tests, the affected standalone suites, the distribution build, strict OpenSpec and issue metadata checks, and the direct candidate gate against the pinned base. Confirm hosted runtime gains with comparable runner measurements when available.
