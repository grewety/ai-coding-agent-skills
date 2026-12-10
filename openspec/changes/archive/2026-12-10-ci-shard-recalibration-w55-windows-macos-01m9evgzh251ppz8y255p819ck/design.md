---
metadata_version: 1
artifact: design
change: ci-shard-recalibration-w55-windows-macos-01m9evgzh251ppz8y255p819ck
---

## Calibration

Use the hosted file spans in milliseconds from Wave 53 PR #476 (run `48431027423`), Wave 54 PR #479 (run `48442785641`), and Wave 55 PR #482 (run `48453230824`). Retain the 15:9:16 weighting and round upward to the nearest 100 ms. All three waves ran the post-split Low-Touch Delivery suite, so its replay uses the same direct spans as every other suite.

## Placement

Keep the existing native hotspot constraints. Windows keeps the four suites identified in the proposal on distinct shards through its anchor and companion search. On macOS, place Supervisor after the existing four anchors and separate Candidate Review from the other three hotspots. The recalibrated loads place all four on distinct shards while the scheduler retains flexibility for future calibrations.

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
| macOS 1/4 | 19 | 275900 | 138000 | 143892 | 126810 | 137476 |
| macOS 2/4 | 18 | 275900 | 138000 | 148871 | 106001 | 149819 |
| macOS 3/4 | 20 | 275900 | 138000 | 132507 | 105472 | 160373 |
| macOS 4/4 | 18 | 275800 | 137900 | 121085 | 142730 | 150250 |

Hosted run `48453230824` measured `delivery-operations.test.mjs` at 222,557 ms on `windows-latest (4/8)`. The phase brief's informal estimate was approximately 199,000–211,000 ms. The replay's 222,557 ms peak is the exact single-file span. The two-lane model excludes setup, build, and contention.

The new layout removes the co-location of Delivery Operations, Candidate Review, and Read-Only Review from the shard that took 324 seconds in Wave 55. The 222,557 ms file span leaves about 2.4 seconds for all remaining job overhead within the 3m45s hosted target. Reaching that target will require fixture-sharding `delivery-operations.test.mjs` in a follow-up wave and measuring comparable hosted job wall time.

The estimated companion lane carries 98,000 ms for Delivery Operations and 138,400 ms for Protected Finish, with ceilings of 105 and 145 seconds respectively. The highest summed replay workload is 312,479 ms on Windows and 320,689 ms on macOS. Replay ceilings are 235 seconds for the two-lane peak and 325 seconds for summed work on Windows, and 175 and 340 seconds respectively on macOS.
