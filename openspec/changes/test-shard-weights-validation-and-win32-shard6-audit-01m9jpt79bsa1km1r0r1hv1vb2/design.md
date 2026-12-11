---
metadata_version: 1
artifact: design
change: test-shard-weights-validation-and-win32-shard6-audit-01m9jpt79bsa1km1r0r1hv1vb2
---

## Weight overrides

Validate a supplied override before placement, like the caller-provided hotspot groups. Consume iterable entries once into a copy of the calibrated weights. This preserves partial overrides, zero weights, and last-entry precedence. Apply the resulting weights only to the six-shard Blacksmith Windows layout.

## Shard 6/6 audit

The phase brief records Wave 85 Blacksmith Windows job ranges of 117–180 seconds for PR #661, 131–168 seconds for PR #662, and 131–150 seconds for PR #663. Shard 6/6 was the 180-second job on PR #661. These are job wall times. The checked-in estimator uses per-file spans and a greedy two-lane peak, which cannot attribute the Wave 85 wall-time variation to an individual suite.

Replaying the scheduler from `9b26b6bf`, `d9bb3c86`, and `b31ba4e1` on the same 75-file inventory and calibration produced identical ordered assignments for all four native layouts. The six-shard Windows layout assigns 16 files to shard 6/6. Goal-First PR-fix lineage (50,800 ms), worktree lifecycle (35,300 ms), read-only review (31,500 ms), and wiki bootstrap installers (26,800 ms) account for 144,400 ms of its 171,800 ms median-weight sum. Its estimated two-lane peak is 85,900 ms. Both are the lowest of the six shards. The largest median-weight sum is 176,800 ms on shard 2/6.

| Weight or replay | Shard 6 sum / peak (ms) | All-shard max sum / peak (ms) | Allowed sum / peak (ms) |
| --- | ---: | ---: | ---: |
| Median weights | 171,800 / 85,900 | 176,800 / 89,000 | 176,800 / 90,000 |
| Hosted Wave 57 | 394,322 / 197,168 | 394,322 / 197,168 | 394,402 / 197,234 |
| Hosted Wave 58 | 392,236 / 197,189 | 394,502 / 197,301 | 394,843 / 197,604 |
| Hosted Wave 59 | 371,106 / 185,595 | 371,118 / 186,077 | 371,190 / 186,163 |
| Blacksmith Wave 71, run 48717129518 | 163,615 / 81,971 | 178,972 / 89,538 | 182,000 / 92,000 |
| Blacksmith Wave 71, run 48716512369 | 165,932 / 82,982 | 172,485 / 87,358 | 178,000 / 90,000 |
| Blacksmith Wave 71, run 48717735568 | 177,946 / 88,994 | 194,427 / 100,659 | 195,000 / 102,000 |

With the checked-in weights fixed, enumerate all 1,083 single-file moves and one-for-one swaps between shard 6/6 and each other shard. Check each resulting assignment against the hotspot rules, suite-placement pins, balance limits, and both replay families. Of 48 compliant neighbors, 19 reduce the shard's median sum and none lowers its median two-lane peak. The largest reduction is 100 ms. Across all compliant neighbors, the largest replay peak reduction is 151 ms on hosted Windows and 70 ms on Blacksmith. Moving `delivery-status.test.mjs` to shard 3/6, for example, cuts 100 ms of modeled sum and leaves the median peak at 85,900 ms.

Keep the seed layout and weights. The measured alternatives offer subsecond modeled gains and the available Wave 85 wall times provide insufficient evidence to justify recalibration. The search covers changes involving a single file per shard and establishes the size of gains in that neighborhood.
