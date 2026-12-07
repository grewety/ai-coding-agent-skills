---
metadata_version: 1
artifact: design
change: windows-ci-shard-rebalance-and-headroom-parity-01m999fn25qe0j7r880rj0f4e7
---

## Decisions

The Wave 14 timing record for run 47929504126 contains Windows job elapsed times. Use the existing per-file weights to apportion each job total among that job's files, rounding to 100 milliseconds. The first job covered only `review-incremental.test.mjs`, so its weight uses that job's full elapsed time. Treat all weights as estimates that include a share of job overhead. Apply the calibrated weights only to Windows CI partitioning and keep the native fixture scheduler's weights and concurrency. Files added later use the existing estimator until calibrated.

Three jobs imply a mean of about 545 seconds at the observed total. Four jobs imply about 409 seconds, the smallest count that can meet the 420-second target under that model. Verify the estimated upper bound and the maximum-to-minimum load ratio of 1.25. Assess actual wall-clock performance with comparable hosted timings before crediting the target.

The local gate counts the same regular package files as delivery preflight. It enforces 49 files for OpenSpec Delivery and 50 for Autonomous Implementation Review, the 55,000-byte script limit for those packages, and the 50,000-byte limit for Delivery's change guard. Preserve the existing review section and current spec checks. The gate reads repository data and builds in disposable scratch with direct child-process execution.

## Verification

Run the focused shard, candidate, delivery preflight and publishing tests, the workflow contract test, the candidate gate against `origin/main`, and both strict OpenSpec validators. Record the clean local commit for review.
