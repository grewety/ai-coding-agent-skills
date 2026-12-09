---
metadata_version: 1
artifact: design
change: ci-w43-shard-recalibration-and-readonly-review-sharding-01m9d2qhmvg6pm76p7tmmx6j29
---

## Timing inputs

Wave 43 PR #438, run `48270187083`, supplied 75 measured file spans
each for Windows and macOS. Round each span up to the nearest 100 ms.
The read-only review suite used one worker in that run and measured
144,940 ms on Windows and 109,149 ms on macOS.

A standalone Windows run of the original suite measured all 20 top-level
cases with Node's TAP reporter. Round each case up to a positive integer
millisecond. The resulting single-worker load is 186,258 ms. Assign cases
in descending duration order to the least-loaded of four workers. The
loads are 71,788, 38,042, 38,524, and 37,904 ms. Project each hosted
read-only review span using `ceil(span * 71788 / 186258 / 100) * 100`.
That gives 55,900 ms on Windows and 42,100 ms on macOS.

## Scheduling

Use the existing weighted fixture registrar and native-capacity checks
for read-only review. Native Windows and macOS run up to four workers.
Linux with at most four available CPUs runs up to two. A direct Node test
invocation registers all 20 cases and preserves the nested cases and guards.

On Windows, separate read-only review from Goal-First lineage and place
integration, Supervisor and the remaining delivery-operations suite on
distinct shards. Separate delivery runtime from delivery operations to
preserve an eligible placement for Briefs, and Task-Guided lineage from
documentation to spread the largest single-file load. On macOS, separate
read-only review from Operator Workflow and protected finish from low-touch
delivery and Task-Guided lineage. Enforce the named read-only review pairs
without requiring incremental review and Direct-CLI receipts to be separated
in the four-shard layout. Keep the two-shard replay's original cohorts.

## Verification

The local two-lane model peaks at 179.7 seconds on Windows and 174.0 seconds
on macOS. Windows file-weight sums span 267.3–267.6 seconds and macOS sums
are 347.9 seconds per shard. The historical two-shard macOS replay peaks at
347.9 seconds. The hosted targets of approximately 225 seconds on Windows
and 210 seconds on macOS require comparable hosted runs. The local model
excludes setup, build and contention.

The standalone baseline and the four-worker Windows run each passed all 20
top-level cases and all four nested cases. The weighted run reported a
74,662 ms file span on this workstation.

Run the two affected test suites directly and exercise the weighted review
test through the fixture runner. Validate the OpenSpec delta and issue
metadata, and check the candidate against the brief's base.
