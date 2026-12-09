---
metadata_version: 1
artifact: design
change: ci-w35-shard-recalibration-fixture-expansion-and-csc-retry-01m9c5cc33capxsnstcs6j91qr
---

## Decisions

- Use the Windows and macOS file wall times from Wave 35 run `48198929146`, rounded to 100 ms. Separate incremental review from Direct-CLI review receipts on Windows, and Goal-First PR-fix lineage from Direct-CLI review runtime in the four-job macOS matrix. The historical two-job macOS replay keeps its existing hotspot separations by treating their implied groups as two opposite cohorts.
- Schedule three workers for each lineage suite and four for protected finish when capacity permits. Use per-test durations from the offline Ubuntu standalone run to estimate fixture work, including all nine incremental review fallback tests that Windows skips. Keep the existing platform guards and schedule skipped fixtures with zero duration. Retain the native runner's worker concurrency bounds.
- On Windows, accept a concurrent rename sharing violation only when the cache destination is a regular file. Retry pre-warm once. After a second failure, warn and start workers with local compilation for affected fixtures. Retain the shared Git template directory and the compiler's 60-second timeout.
- The eight Windows summed weights range from 274,000 to 274,100 ms and peak at 159,800 ms in the two-lane whole-file model. The four macOS summed weights range from 323,100 to 323,200 ms and peak at 161,600 ms. Comparable hosted measurements are needed to assess the 195-second matrix target.

## Verification

Run the scheduler tests including native Windows compiler recovery, standalone and sharded checks for the four calibrated suites, fixture registration coverage checks, both OpenSpec validators and the candidate gate against the brief's base SHA.
