---
metadata_version: 1
artifact: design
change: test-shard-non-tautological-stability-and-max-sum-pin-01m9jmppesr8wd36tw1a5ez73s
---

## Decisions

Allow a caller to supply Blacksmith Windows weight overrides for a single
six-shard partition. Use the resulting weights during placement and median
scoring. Historical replay retains its recorded spans and uses the per-call
weights for missing Blacksmith measurements.

Exercise positive and negative changes of 250, 1,000 and 2,500 ms to light
suites. Verify that the layout responds, shard 5/6 retains the scheduling
suite, the inventory is complete, and default calls retain their baseline.

## Wave 84 Audit

| Shard | Modeled sum | Modeled two-lane peak | Live Blacksmith wall time |
| --- | ---: | ---: | ---: |
| 1/6 | 172,600 ms | 86,700 ms | 131–167 s |
| 6/6 | 171,800 ms | 85,900 ms | 153–171 s |

Shard 6/6 has the lower modeled peak and the higher live range. Its modeled
sum already meets its 171,800 ms cap exactly. Rebalancing work between these
two shards would leave shard 2/6's 176,800 ms maximum in place, and the shard
6/6 cap limits the minimum. Keep the `ae29f00a` seed layout and pin 176,800 ms
as the inventory-wide maximum.
