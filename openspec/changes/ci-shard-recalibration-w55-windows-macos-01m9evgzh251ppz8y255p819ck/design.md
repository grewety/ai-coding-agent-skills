---
metadata_version: 1
artifact: design
change: ci-shard-recalibration-w55-windows-macos-01m9evgzh251ppz8y255p819ck
---

## Calibration

Use the hosted file spans in milliseconds from Wave 53 PR #476 (run `48431027423`), Wave 54 PR #479 (run `48442785641`), and Wave 55 PR #482 (run `48453230824`). Retain the 15:9:16 weighting and round upward to the nearest 100 ms. All three waves ran the post-split Low-Touch Delivery suite, so its replay uses the same direct spans as every other suite.

## Placement

Keep the existing native hotspot constraints and add mutual separation for the four suites identified in the proposal. On macOS, place Read-Only Review after the existing four anchors. That reserves its eligible shard before the other hotspots can use it. Windows retains its current anchor and companion search.

## Verification

The table shows each shard's summed estimate, estimated two-lane peak, and two-lane replay peaks in milliseconds. Each model packs whole suites on two lanes by assigning the longest remaining file to the lighter lane.

| Shard | Suites | Sum | Estimate peak | W53 | W54 | W55 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows 1/8 | 11 | 277600 | 179600 | 139749 | 169266 | 222557 |
| Windows 2/8 | 11 | 277600 | 167600 | 171726 | 117025 | 192102 |
| Windows 3/8 | 6 | 277600 | 148400 | 131378 | 162247 | 156180 |
| Windows 4/8 | 9 | 277500 | 139400 | 125023 | 140635 | 173663 |
| Windows 5/8 | 12 | 277600 | 138900 | 117355 | 162994 | 154275 |
| Windows 6/8 | 8 | 277600 | 141600 | 132543 | 137077 | 145474 |
| Windows 7/8 | 13 | 277500 | 139100 | 126031 | 148707 | 144838 |
| Windows 8/8 | 5 | 278000 | 143900 | 149647 | 128084 | 159189 |
| macOS 1/4 | 16 | 275900 | 138000 | 141486 | 135167 | 135600 |
| macOS 2/4 | 17 | 275900 | 138000 | 148871 | 105386 | 149819 |
| macOS 3/4 | 21 | 275900 | 138000 | 137176 | 96410 | 160842 |
| macOS 4/4 | 21 | 275800 | 137900 | 118453 | 144053 | 151605 |

The Windows Wave 55 peak is the 222,557 ms span of Delivery Operations alone, 2,443 ms below the 225,000 ms target. Its estimated companion lane carries 98,000 ms. Protected Finish has an estimated 138,400 ms companion lane under the updated 140,000 ms ceiling. The highest summed replay workload is 312,479 ms on Windows and 321,671 ms on macOS. Hosted follow-up is needed to measure actual CI wall time.
