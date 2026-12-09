---
metadata_version: 1
artifact: design
change: ci-w45-shard-recalibration-and-lineage-fixture-speedup-01m9d74nf7jtbkdkw3t90hjeqx
---

## Fixture isolation

Schedule stale readiness evidence apart from the successful readiness route
in both suites. Separate Task-Guided receipt custody controls from receipt
replay and keep the forged-gate controls independent. Run Goal-First's
mechanical union separately from the clean rebase and changed-patch cases.
Each case creates its own Git history, gates and evidence. Receipt replay
and remediation verify sealed review records once per case and give each
consumer its own copy. Full readiness, archive and CLI checks still call
their normal verifiers.

## Native job calibration

Wave 45 PR #448 run `48283298685` supplies 75 spans per platform. Round
each up to the nearest 100 ms. For the two lineage files, first scale the
hosted span by the measured candidate four-worker peak divided by the
previous four-worker peak for the same suite. This projects the effect of
the fixture split while retaining the platform's measured baseline.

The read-only review spans of 48,634 ms on Windows and 52,592 ms on macOS
already include the Wave 44 fixture split and round to 48,700 ms and
52,600 ms. The two-lane model excludes build, setup and contention.

## Windows fixture measurements

The pinned checkout and candidate used the same Windows runner and standalone
TAP command. All ten pinned cases and all fourteen candidate cases passed.
Round up each candidate case duration to an integral millisecond and assign
the longest remaining case to the lightest of four workers.

| Suite | Pinned local peak | Previous recorded peak | Candidate worker loads (ms) | Windows weight (ms) | macOS weight (ms) |
| --- | ---: | ---: | --- | ---: | ---: |
| Goal-First | 150.9 s | 146.4 s | 82241, 85001, 129039, 119804 | 97000 | 84900 |
| Task-Guided | 195.7 s | 184.6 s | 121171, 94136, 132682, 122576 | 111900 | 54800 |

The previous recorded peak is the denominator used for each Wave 45 span
projection. The pinned local run provides a same-runner timing comparison.

## Modeled job balance

Replay the prior assignments with the measured Wave 45 spans and compare them
with the recalibrated assignments and projected lineage spans.

| Layout | Wave 45 replay | Candidate |
| --- | ---: | ---: |
| win32/8 | 90.0–160.9 s | 111.5–137.7 s |
| darwin/4 | 165.0–170.6 s | 164.6–164.6 s |
| darwin/2 | 335.9–336.8 s | 329.1–329.1 s |

The hosted Wave 45 jobs took 2m03s–4m21s on Windows and 3m40s–4m57s on macOS.
Comparable candidate jobs are required to credit a hosted improvement.
