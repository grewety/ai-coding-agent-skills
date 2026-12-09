---
metadata_version: 1
artifact: design
change: ci-w48-multi-run-shard-smoothing-and-win32-hotspot-separation-01m9dhercjg020yyv8kcqsj66y
---

## Native job calibration

Use all 75 measured file spans per platform from these hosted runs.

| Wave | Pull request | Run |
| --- | --- | --- |
| 46 | #453 | `48295065248` |
| 47 | #458 | `48302114308` |
| 48 | #461 | `48314786847` |

For each file, take 90% of the mean and 10% of the maximum, then
round up to 100 ms using
`Math.ceil((9 * mean(spans) + max(spans)) / 1000) * 100`.
Low-Touch Delivery uses only the post-split W47 and W48 spans.
Those are 104,729 ms and 73,343 ms on Windows and 73,008 ms and
81,467 ms on macOS.

## Hotspot placement

Windows places Delivery Runtime and Low-Touch Delivery early so they
have eligible shards before the remaining hotspots are placed. Keep
Operator Workflow, incremental review, read-only review, and Task-Guided
PR-fix lineage on distinct shards and preserve the existing named
separations. Keep the four macOS anchors and the historical two-shard cohorts.

## Modeled job balance

Whole-file estimates use two lanes. The Protected Finish shard on Windows
has a 162.8 s primary lane and a 96.2 s companion lane. Guard the companion
at 110 s so another heavy file is visible even if Protected Finish still
sets the modeled peak.

| Layout | Two-lane range | Reference | Headroom at peak |
| --- | ---: | ---: | ---: |
| win32/8 | 129.6–162.8 s | 225 s | 27.64% |
| darwin/4 | 137.8–147.1 s | 160 s | 8.06% |
| darwin/2 | 275.7–275.7 s | 315 s | 12.48% |

## Hosted timing replay

Apply each hosted timing set to the candidate Windows partition.
The two-lane model uses the raw spans for all three waves. The summed
file-span comparison uses the first post-split Low-Touch Delivery span
in W46 so it reflects the current inventory.

| Input | Two-lane peak | Summed file-span peak |
| --- | ---: | ---: |
| W46 | 167.232 s | 299.677 s |
| W47 | 202.904 s | 295.997 s |
| W48 | 163.091 s | 297.667 s |

On the W48 timings, the previous partition peaked at 219.592 s in the
two-lane model and at 436.614 s in summed work. The candidate's corresponding
peaks fall by 56.501 s and 138.947 s. Replay omits setup, build, and contention.
Hosted W48 wall times ranged from 2m09s to 5m09s on Windows and 2m08s to
3m43s on macOS.
