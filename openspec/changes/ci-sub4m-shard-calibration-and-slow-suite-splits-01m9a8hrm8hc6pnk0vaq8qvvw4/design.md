---
metadata_version: 1
artifact: design
change: ci-sub4m-shard-calibration-and-slow-suite-splits-01m9a8hrm8hc6pnk0vaq8qvvw4
---

## Context

The Wave 21 export covers PR #322 run `48004567328` and PR #323 run
`48008551093`. Several files run concurrently and some split files contribute
multiple fixture-process durations. Summing those durations directly would
overstate elapsed job time.

## Goals / Non-Goals

- Preserve all cases, existing platform guards, and deterministic disjoint coverage of the native inventory.
- Keep estimated Windows and macOS shard loads at or below 255 seconds with a max-to-min ratio at or below 1.10.
- Keep the matrix and fixture concurrency policy intact. Hosted performance acceptance requires same-runner measurements.

## Decisions

- Split by related behavior and retain shared fixture code in non-test modules. Update the fixture scheduler's filename-keyed inventory together with the CI planner.
- Average each file's share of its former job across the two Wave 21 runs and normalize those shares to the latest run's elapsed test steps. Exclude a duplicate Windows attribution for Claude packaging outside its assigned shard. Use local split timings to allocate the former suite's measured contribution.
- On the native Windows and macOS matrices, place each split suite pair on separate shards even when a sibling's shard has the lowest load. Keep the platform's recurring hotspot pairs separate under the same least-loaded eligible placement rule. Verify these pairs, the largest platform weights, and workflow parity in the matrix tests.

## Local Calibration Evidence

The local Windows timings sum the top-level case durations from direct runs
under an owner-private scratch directory. The split ratios apportion each
former suite's normalized CI weight on both platforms.

| Split file | Registered cases | Local case time |
| --- | ---: | ---: |
| `item55-pr-fix-lineage-goal-first.test.mjs` | 4 | 434.0 s |
| `item55-pr-fix-lineage-task-guided.test.mjs` | 4 | 681.0 s |
| `review-direct-receipts.test.mjs` | 42 | 180.6 s |
| `review-direct-runtime.test.mjs` | 30 | 261.4 s |

The original and split suites register the same 8 lineage and 72 Direct-CLI
cases. The Windows direct runs also report the existing nested review case.
The six Windows shards have estimated test loads of 240.5–240.6 seconds.
The three macOS shards have estimated test loads of 223.8–223.9 seconds.

## Risks / Trade-offs

- Parallel fixture work and incomplete timing attribution limit the precision of the estimates. Preserve the observed timing provenance and validate the resulting assignment independently of hosted wall-time acceptance.
