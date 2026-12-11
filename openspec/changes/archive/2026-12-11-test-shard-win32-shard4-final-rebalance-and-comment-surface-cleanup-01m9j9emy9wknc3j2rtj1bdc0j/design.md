---
metadata_version: 1
artifact: design
change: test-shard-win32-shard4-final-rebalance-and-comment-surface-cleanup-01m9j9emy9wknc3j2rtj1bdc0j
---

## Context

The existing Blacksmith layout models historical file spans and refines
seeded assignments using both hosted and Blacksmith replay ceilings. Wave 79
job durations show spare capacity on shards 1, 2 and 5 when shard 4 is slow.

## Decisions

- Adjust the six-shard seeds and retain deterministic replay refinement.
  Verify final placements, hotspot separations and both pinned replay tables.
  Shard 1 receives Evidence Retention, shard 2 receives Task-Guided PR-fix
  lineage and OpenSpec Delivery, and shard 5 receives Test Shard. Replay
  balancing also redistributes their companions across the six shards.
- Compare each former tail's median-weight sum and two-lane peak against
  101% of the six-shard mean and median, 101% of the maximum across the
  other four shards, and fixed ceilings of 175.5 s and 88.5 s.
- Test caller hotspot conflicts through the public test-file partitioner
  so the Windows-specific placement routine can stay private.
- Use the existing layout fingerprints and replay tests as regression
  evidence. Real wall-clock improvement requires comparable Blacksmith jobs.
