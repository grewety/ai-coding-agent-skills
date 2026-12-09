---
metadata_version: 1
artifact: design
change: ci-w36-shard-recalibration-fixture-expansion-and-csc-backoff-01m9c7czch6w9cdf2bez41mjwh
---

## Decisions

- Round each Windows and macOS file wall time from Wave 36 PR #403 (run `48204800572`) to 100 milliseconds. Separate OpenSpec integration from Direct-CLI review receipts on Windows, and Task-Guided PR-fix lineage from delivery runtime in the four-job macOS matrix. Exercise the historical two-job macOS cohort membership in a dedicated regression test.
- Recompute the four expanded worker groups using the existing per-test duration ratios. Restore pre-Wave-36 weights for incremental review fixtures whose estimates were reduced by the offline Ubuntu calibration. Keep the newer weights and Windows skip guards for the fallback cases. The Wave 36 input reports file wall times, so the per-test figures and worker loads remain scheduling estimates.
- With four workers, each lineage test gets a worker. OpenSpec integration distributes estimated work close to the average and low-touch delivery isolates its longest test. Existing CPU limits and standalone registration still apply.
- Use one 250-millisecond delay between attempts. Inject the wait and its duration in tests to verify the default, a zero-delay override, and the warning after a second failure without timing assumptions.
- The eight Windows summed weights range from 265,800 to 265,900 milliseconds and peak at 152,300 milliseconds in the two-lane whole-file model. The four macOS summed weights range from 298,300 to 298,400 milliseconds and peak at 150,400 milliseconds. The model omits setup, build, and contention.

## Verification

Run the scheduler tests, the four expanded fixture suites, fixture coverage and balance checks, strict OpenSpec and metadata validation, the distribution build, and the candidate gate against the pinned base.
