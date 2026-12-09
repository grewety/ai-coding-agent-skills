---
metadata_version: 1
artifact: design
change: ci-w44-shard-recalibration-and-readonly-review-tail-split-01m9d4s9z8gbe508bhvxnkapqt
---

## Fixture timings

The standalone Windows TAP run passed all 23 top-level cases and four nested
cases. The former 71,788 ms fixture now has four independent cases.

| Diagnostic | Measured ms | Recorded ms |
| --- | ---: | ---: |
| Empty input | 5,380.2244 | 5,381 |
| Non-object JSON values | 9,498.1933 | 9,499 |
| Leading output | 29,988.7177 | 29,989 |
| Invalid or duplicate fields | 28,285.8431 | 28,286 |

Refresh all 23 durations from the same run, rounding up to integral
milliseconds. Descending-duration assignment to the lightest of four
workers yields loads of 48,673, 48,125, 48,593 and 49,355 ms. The modeled
worker peak falls by 31% from 71,788 ms.

## Native job calibration

Wave 44 PR #443 run `48276910979` provides 75 file spans per platform.
Round each up to the nearest 100 ms. For read-only review, first scale the
observed four-worker span by `49355 / 71788`. That gives rounded job weights
of 53,700 ms from the 78,027 ms Windows span and 26,200 ms from the
38,027 ms macOS span.

On macOS, the refreshed weights rank Protected Finish, both Direct-CLI
review suites and Goal-First lineage ahead of Low-Touch Delivery.
Each must run apart from Low-Touch Delivery. Place Goal-First lineage with
Protected Finish, preserving the existing hotspot separations and leaving
the fourth shard eligible for Low-Touch Delivery. The historical two-shard
cohorts stay in effect with a 240-second limit for a modeled peak of
220.4 seconds.

## Modeled job balance

Replaying the old assignments with the Wave 44 measured spans, the two-lane
whole-file model ranges from 69.0 to 184.1 seconds on Windows and from
97.8 to 140.9 seconds on macOS. With recalibrated assignments and the fixture
projection it ranges from 113.7 to 184.1 seconds on Windows and models
110.2 seconds on each macOS shard. Windows remains bounded by the
184.1-second Task-Guided lineage file. Build, setup and contention are
outside this model. Hosted improvement requires comparable CI measurements.
