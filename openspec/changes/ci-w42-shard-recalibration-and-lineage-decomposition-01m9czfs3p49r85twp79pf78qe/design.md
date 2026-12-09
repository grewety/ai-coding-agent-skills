---
metadata_version: 1
artifact: design
change: ci-w42-shard-recalibration-and-lineage-decomposition-01m9czfs3p49r85twp79pf78qe
---

## Context

The Wave 42 timing record contains 75 file spans per platform. File spans are
elapsed intervals from fixture-process start to finish on busy hosted jobs.
The full job durations also include build, setup and scheduling overhead.

## Decisions

- Use the existing lineage fixture's independent readiness and receipt paths.
  The Goal-First readiness case tests stale evidence and the full exact-head
  fallback. The receipt case verifies checkpoint behavior, receipt replay,
  archive custody and integration ancestry. Bounded remediation and clean
  rebase retain their existing cases.
- Task-Guided readiness, ordinary receipt controls and forged-gate controls
  run independently. Both suites already use weighted fixture registration.
  Remeasure five standalone cases per suite and use longest-first greedy
  placement to calculate four worker loads. Use up to three or four fixture
  workers at native capacity and cap the count at two on Linux with up to four
  available CPUs.
- Use the 150 measured file spans as the job-weight baseline. Round each
  scheduling input up to 100 ms. For each lineage suite, project the effect
  of the measured fixture layout onto both hosted spans. Multiply each
  lineage span by its new maximum four-worker load divided by the pre-split
  maximum, then round up. The Goal-First baseline is the recorded 157,220 ms
  combined case. The Task-Guided baseline is 227,979 ms for the original
  combined receipt and forged-gate case measured with the same private
  Windows scratch helper as the split cases.
- Separate protected finish, Supervisor and incremental review on Windows,
  and keep low-touch delivery apart from delivery runtime. On macOS, separate
  operator workflow from Direct-CLI review receipts and preserve the three
  existing macOS pairs documented under the Wave 40 scenario.
- Keep the two-lane whole-file model and the historical two-shard macOS
  replay. The observed Windows protected-finish span alone is 189.49 seconds,
  so the Windows model uses a 195-second ceiling. Use comparable hosted jobs
  to assess the approximately 225-second Windows and 195-second macOS
  end-to-end goals.

## Verification

Run the three affected test files directly and compare standalone lineage case
registration with the weighted runner. Validate the OpenSpec delta strictly,
check issue metadata, and run the candidate gate against the brief's base.

The local Windows measurements put the new maximum worker loads at 146,436 ms
for Goal-First and 184,642 ms for Task-Guided. With the resulting weights, the
two-lane model peaks at 189.5 seconds on Windows and 127.6 seconds on macOS.
The estimated file-weight sums span 288.0–288.2 seconds across the eight
Windows shards and 255.0–255.1 seconds across the four macOS shards.
