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

Weight W46, W47, and W48 at 37.5%, 22.5%, and 40%, then round up
to 100 ms using `Math.ceil((15 * w46 + 9 * w47 + 16 * w48) / 4000) * 100`.
Give the most recent run the largest share while retaining enough of W46
to account for its long Briefs span. The mean-plus-maximum half blend
raised the modeled four-shard macOS peak to 152 s, leaving 5% headroom
against 160 s. The selected blend leaves 8.5% and lets Windows place all
eight heaviest suites separately. With the 90% mean and 10% maximum
blend, Low-Touch Delivery conflicted with all eight heaviest suites.

Low-Touch Delivery uses only the post-split W47 and W48 spans and
renormalizes their coefficients using
`Math.ceil((9 * w47 + 16 * w48) / 2500) * 100`. The inputs are 104,729 ms
and 73,343 ms on Windows and 73,008 ms and 81,467 ms on macOS.

## Hotspot placement

Windows seeds one shard per heaviest suite. It places suites with a
single eligible shard first, then other constrained suites and files
of at least 15 seconds. A bounded pass tries moves and swaps of these
companion files, keeping the eight seeds and named separations fixed.
It refills the small files for each trial, prefers the 1.002 modeled
spread bound, and minimizes the sum of the two largest replay loads.

Briefs and Delivery Runtime ran for a combined 255.334 s in W46, so
they occupy different shards. Operator Workflow, incremental review,
read-only review, and Task-Guided PR-fix lineage also remain on four
distinct shards. macOS keeps its four anchors and historical two-shard
cohorts.

## Modeled job balance

Whole-file estimates use two lanes. The Protected Finish shard on Windows
has a 150.6 s primary lane and a 101.6 s companion lane. Guard the companion
at 110 s so another heavy file is visible even if Protected Finish still
sets the modeled peak.

| Layout | Two-lane range | Reference | Headroom at peak |
| --- | ---: | ---: | ---: |
| win32/8 | 126.2–150.6 s | 225 s | 33.07% |
| darwin/4 | 134.3–146.4 s | 160 s | 8.50% |
| darwin/2 | 268.5 s | 315 s | 14.76% |

## Hosted timing replay

Apply each hosted timing set to the candidate Windows partition.
The two-lane model uses the raw spans for all three waves. The summed
file-span comparison uses the first post-split Low-Touch Delivery span
in W46 so it reflects the current inventory.

| Input | Two-lane peak | Summed file-span peak | Margin under 300 s |
| --- | ---: | ---: | ---: |
| W46 | 167.232 s | 293.174 s | 6.826 s |
| W47 | 202.904 s | 281.260 s | 18.740 s |
| W48 | 163.091 s | 280.190 s | 19.810 s |

The regression test reserves at least three seconds under the 300 s
summed-work ceiling. The previous W46 layout left 0.323 s.

On the W48 timings, the previous partition peaked at 219.592 s in the
two-lane model and at 436.614 s in summed work. The candidate's corresponding
peaks fall by 56.501 s and 156.424 s. Replay omits setup, build, and contention.
Hosted W48 wall times ranged from 2m09s to 5m09s on Windows and 2m08s to
3m43s on macOS.
