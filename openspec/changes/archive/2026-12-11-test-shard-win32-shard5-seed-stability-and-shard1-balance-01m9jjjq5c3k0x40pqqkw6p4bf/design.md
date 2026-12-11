---
metadata_version: 1
artifact: design
change: test-shard-win32-shard5-seed-stability-and-shard1-balance-01m9jjjq5c3k0x40pqqkw6p4bf
---

## Context

The six-shard Blacksmith Windows layout uses static suite weights and replays
historical spans. Wave 83 reported live shard 1/6 durations of 117–161 seconds
and shard 6/6 durations of 136–150 seconds.

## Decisions

The scheduling suite is one of 47 replay seeds. Keep it on shard 5/6 during
refinement whenever the replay seeds apply. Small changes to unrelated
weights can otherwise move it to another shard.

Start the Publishing suite on shard 4/6 during replay seeding. This reduces
the largest modeled sum from 176,900 to 176,800 ms using the same weights and
ceilings. Shard 1/6 remains at 172,600 ms summed and its two-lane peak falls
from 86,800 to 86,700 ms. Shard 6/6 retains its 171,800 ms sum and 85,900 ms
two-lane peak. Live job durations also reflect runner overhead and contention.

## Verification

Compare ordered layouts against `061bc6c4` and check all existing placement,
hotspot, and replay constraints. Run the targeted tests, both OpenSpec
validators, the distribution build, and the candidate gate.
