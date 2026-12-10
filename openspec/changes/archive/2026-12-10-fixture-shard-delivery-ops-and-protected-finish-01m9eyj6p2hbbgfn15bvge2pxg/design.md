---
metadata_version: 1
artifact: design
change: fixture-shard-delivery-ops-and-protected-finish-01m9eyj6p2hbbgfn15bvge2pxg
---

## Scheduling

Use the existing longest-processing-time-first placement. Sort fixtures by
recorded duration descending, then assign each to the least-loaded worker.
Retain registration order for tied fixture durations and worker index order
for tied worker loads. Copy the four per-worker sums into the scheduling
estimates. The native runner already starts heavier estimates first and uses
the suite total divided by worker count when fewer workers are available.
The outer job assignments continue to use their separate CI weights.

Both suites use up to four workers. On Linux, capacities two through four
use two workers to limit contention, while capacity one uses one worker.
Standalone invocations register the entire suite.

## Measurement

Use top-level TAP case durations from standalone runs, rounded to the nearest
positive integer millisecond. Compare the pinned base
`10fd088cacf62bee51951cc03e18df0945322154` and the candidate on the same
Windows host using Node v26.13.0 and Git for Windows 2.55.0. The host exposes
32 logical processors. Base standalone runs measured process wall time for
each test file. Candidate standalone runs used the scoped `node --test` gate
with test-file concurrency set to one and recorded each test-file process
span. The direct protected-finish runs used an owner-private temporary
root for fixture ACLs. The candidate gate used that root for all four files.
The sharded runs used `runTestFiles` with `AI_SKILLS_TEST_CONCURRENCY=4` and
`TEST_SHARD_TIMINGS=1`. Sharded results include total wall time and each suite's
first-to-last worker span, which can include gaps between worker executions.

## Fixture inventory and estimated worker loads

| Suite | Registrations, base and candidate | Prior duration records | Measured total (ms) | Largest case | Calibrated loads (ms, worker order) |
| --- | ---: | ---: | ---: | ---: | --- |
| Delivery operations | 48 | 28 | 310,679 | 38,112 ms (12.3%) | 77,725 / 77,652 / 77,651 / 77,651 |
| Protected finish | 22 | 22 | 546,641 | 89,928 ms (16.5%) | 135,649 / 137,849 / 137,785 / 135,358 |

Protected finish includes seven cases from the direct-edit custody fixtures.
The largest cases were portfolio ranking and multi-worktree retirement,
respectively. Both were below one quarter of their suite totals, and both
four-worker schedules have a maximum-to-minimum load ratio below 1.05. This
preserves the original cases, assertions and platform guards. For the POSIX
backslash-filename case, 1 ms records the rounded Windows skip duration. The
runtime gives skipped fixtures zero weight.

Replaying the base's assignments with the measured Windows case durations
projects a delivery operations peak of 146,364 ms across three workers and a
protected-finish peak of 143,274 ms across four workers. These are sums of
standalone case timings for each assigned worker.

## Same-runner performance

| Windows measurement | Base (seconds) | Candidate (seconds) |
| --- | ---: | ---: |
| Standalone delivery operations | 310.983 | 279.588 |
| Standalone protected finish | 546.817 | 548.415 |
| Combined sharded wall time | 309.253 | 248.199 |
| Sharded delivery operations worker span | 174.691 | 101.797 |
| Sharded protected finish worker span | 308.460 | 156.874 |

The combined sharded wall time fell by 61.054 seconds (19.7%) in this pair of
local runs. The shared process pool permits overlapping suite spans.
Standalone mode registers every case in a single process.

The base and candidate sharded runs each reported the same 70 case titles
exactly once, with 69 passing and the same Windows platform skip. The
standalone runs confirmed the same fixture inventory. The candidate's
four-file scoped gate finished with 131 passes and one skip.
