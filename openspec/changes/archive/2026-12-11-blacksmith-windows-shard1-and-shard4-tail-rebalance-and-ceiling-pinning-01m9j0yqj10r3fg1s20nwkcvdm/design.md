---
metadata_version: 1
artifact: design
change: blacksmith-windows-shard1-and-shard4-tail-rebalance-and-ceiling-pinning-01m9j0yqj10r3fg1s20nwkcvdm
---

## Context

Wave 75 paired Protected Finish with Task-Guided PR-fix lineage, Implementer Runtime, and Gate Capture on one tail, and Low-Touch Delivery with Delivery Operations and OpenSpec Orchestration Core on the other.

## Goals / Non-Goals

- Separate the observed pairs and retain the existing Blacksmith and hosted replay ceilings.
- Preserve test inventory, all other layouts, and matrix configuration.

## Decisions

- Apply pairwise exclusions only to `win32/6`. Seed its largest workload combinations against both Windows replay tables, then place remaining files by load and refine all assignments against the replay and median limits.
- Deep-freeze the Wave 71 ceilings and validate the run count before balancing. Regression tests pin the values and verify both replays independently.

## Risks / Trade-offs

- Historical span replays model the two-lane workload. A future comparable runner run can measure the effect on live shard durations.
