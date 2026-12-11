---
metadata_version: 1
artifact: design
change: blacksmith-win32-six-shard-recalibration-from-live-timings-01m9hraw7zbh9ms5xdg0mgnjwf
---

## Calibration and placement

The supplied timing export contained job durations and empty per-file timing
arrays. The original jobs for runs 48717129518, 48716512369, and 48717735568
provided one timing record per shard and exactly 75 unique file spans per runner
and run. Each Blacksmith file weight is the median of its three observed spans
rounded up to 100 ms. The two-shard Blacksmith macOS layout uses those weights
to address a consistent split in the replay. The hosted weights still serve
the eight-shard Windows layout and the four-shard macOS replay.

The six-shard Windows layout separates the four suites from the Wave 71 tail.
It seeds placement with a blend of hosted weights and Blacksmith weights
scaled to the same approximate range. The initial search balances the worst
Blacksmith two-lane peak and summed span with a penalty for exceeding any
Wave 57–59 baseline maximum. The second pass can move smaller files and
prioritizes satisfying the hosted bounds before improving the Blacksmith score.

## Modeled results

Each pair is the worst two-lane peak and the worst shard sum in seconds.
Before and after replay the same file spans on the base and candidate
assignments. These estimates model file work. Wall-clock impact requires
comparable Blacksmith runs on the candidate.

| Replay | Windows 6 before | Windows 6 after | macOS 2 before | macOS 2 after |
| --- | ---: | ---: | ---: | ---: |
| Wave 71 PR #563 | 109.172 / 208.930 | 91.386 / 180.968 | 161.220 / 322.406 | 131.504 / 262.985 |
| Wave 71 PR #564 | 110.892 / 221.769 | 88.605 / 176.770 | 137.559 / 275.117 | 113.281 / 226.543 |
| Wave 71 PR #565 | 122.835 / 245.664 | 100.659 / 193.460 | 148.122 / 296.210 | 119.347 / 238.682 |
| Wave 57 hosted | 197.234 / 394.402 | 197.206 / 394.366 | | |
| Wave 58 hosted | 197.604 / 394.843 | 197.581 / 394.756 | | |
| Wave 59 hosted | 186.163 / 371.190 | 185.486 / 369.456 | | |

The eight-shard Windows fallback produces the same file assignments as the
base. Each Windows layout assigns all 75 test files exactly once.
