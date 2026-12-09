---
metadata_version: 1
artifact: design
change: ci-w46-shard-recalibration-and-low-touch-delivery-split-01m9daz691zazkxqthkceqjje7
---

## Fixture isolation

Register candidate export and the configured-reviewer seal checks as
separate test cases. Share the fixture construction and use private Git
state, reviewer configuration, request files, and ledger paths per case.
Keep the candidate, closure export, and configured seal assertions on
their original verifier paths.

## Native job calibration

Wave 46 PR #453 run `48295065248` supplies all 75 spans per platform.
Round each up to 100 ms. For Low-Touch Delivery, first multiply its hosted
span by the updated four-worker peak divided by 7,433 ms.

| Hosted suite span (ms) | Windows | macOS |
| --- | ---: | ---: |
| Low-Touch Delivery | 167232 | 61834 |
| Task-Guided PR-fix lineage | 117140 | 76970 |
| Goal-First PR-fix lineage | 86705 | 85989 |
| Protected Finish | 157229 | 99621 |

Place the four mutually exclusive macOS anchors first. The lighter
Low-Touch Delivery suite thus has a shard before other suites occupy its
eligible placement. Fill the remaining slots by descending weight with the
existing colocations and separations. The Windows replay limit accounts
for the 162,651 ms hosted Briefs span, the new modeled single-file floor.

## Fixture measurements

The standalone TAP run on Ubuntu WSL passed all 18 cases. Candidate export
took 2,783.263 ms and the configured-reviewer seal case took 2,902.016 ms.
Round up each measured case to an integral millisecond. Record the two
previously unrecorded cases from the same run and keep the other recorded
durations. Assign the longest remaining case to the lightest of four workers.

| Previous worker estimates (ms) | Candidate worker estimates (ms) | Windows projected weight (ms) | macOS projected weight (ms) |
| --- | --- | ---: | ---: |
| 7433, 3704, 3652, 3676 | 4089, 4107, 4138, 4262 | 95900 | 35500 |

The estimated worker peak falls by 42.7%, and the heaviest worker is 1.042
times the lightest. The hosted projection still requires comparable CI
measurements to confirm the improvement.

## Modeled job balance

| Layout | Two-lane range | Limit | Headroom at peak |
| --- | ---: | ---: | ---: |
| win32/8 | 128.1–162.7 s | 175 s | 7.03% |
| darwin/4 | 142.7–144.9 s | 160 s | 9.44% |
| darwin/2 | 285.4–285.4 s | 315 s | 9.40% |
