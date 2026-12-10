---
metadata_version: 1
artifact: design
change: ci-win-shard-delivery-ops-operator-separation-and-w58-recalibration-01m9fc42f0tpj3zb7b95sfes4m
---

## Hosted measurements

The Supervisor's offline export contains 75 positive per-file spans for each
platform in each run. Job wall times come from the same export.

| Hosted run | Windows job range | macOS job range | Windows Delivery Operations | Windows Operator Workflow | Windows Protected Finish |
|---|---:|---:|---:|---:|---:|
| W57 PR #491, `48468286599` | 181–300 s | 113–230 s | 110.016 s | 137.145 s | 152.482 s |
| W57 PR #492, `48479797995` | 166–272 s | 86–240 s | 128.161 s | 126.399 s | 138.951 s |
| W58 PR #497, `48490642657` | 158–326 s | 180–282 s | 190.908 s | 117.073 s | 90.183 s |

Wave 58 Windows jobs 1/8 and 6/8 completed in 166 and 158 seconds. Job 5/8
took 326 seconds while running Delivery Operations and Operator Workflow.

## Calibration and placement

Retain linear recency weighting with `1:2:3` coefficients across the three
post-sharding runs. The latest run receives half the weight, reflecting the
Protected Finish split and recent contention while retaining both Wave 57
observations. Round the weighted mean up to the nearest 100 ms using
`Math.ceil((w57a + 2 * w57b + 3 * w58) / 600) * 100`.

On Windows, keep the eight heaviest files as anchors. Place each large or
constrained companion in order of increasing eligible anchor count, using
descending weight for ties. This gives files with fewer placements first
access to their eligible shards before the existing replay-balancing pass.
On four-shard macOS, place Read-Only Review and Supervisor directly after the
four existing anchors so that Read-Only Review retains an eligible placement.
The historical two-shard macOS layout retains its original cohorts.

## Modeled loads and replay

| Layout | Total modeled load per shard in seconds, in shard order | Max/min | Peak lane | Headroom |
|---|---|---:|---:|---:|
| Windows 8 | 286.8, 286.7, 286.8, 286.8, 286.6, 286.6, 286.6, 287.1 | 1.001745 | 156.6 s | 30.4% of 225 s |
| macOS 4 | 261.7, 261.7, 261.7, 261.7 | 1.000000 | 130.9 s | 18.2% of 160 s |
| macOS 2 historical layout | 523.4, 523.4 | 1.000000 | 261.7 s | 16.9% of 315 s |

Delivery Operations and Operator Workflow land on Windows shards 1/8 and
5/8. The Delivery Operations companion lane is 130.2 seconds, supporting a
140-second bound. The Protected Finish companion lane is 143.3 seconds
against its existing 145-second bound.

| Hosted spans replayed on the proposed current layouts | Windows peak lane / max summed work | macOS peak lane / max summed work |
|---|---:|---:|
| `48468286599` | 171.590 / 343.128 s | 137.047 / 270.373 s |
| `48479797995` | 177.297 / 339.543 s | 133.565 / 267.119 s |
| `48490642657` | 190.908 / 320.731 s | 152.937 / 305.869 s |

The Wave 58 Windows replay peak equals the recorded Delivery Operations file
span. The model schedules whole files on two lanes and excludes setup, build,
and changes in contention. Comparable hosted wall times from the complete
matrix are required to credit any hosted performance target.
