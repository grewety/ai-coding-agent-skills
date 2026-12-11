---
metadata_version: 1
artifact: design
change: test-shard-win32-shard6-tight-ceiling-and-seed-hygiene-01m9jgsq719zq86bpx7ehb1ks3
---

## Context

The integrated `0bde4a12` layout models shard 6/6 at 171,800 ms of
summed work and an 85,900 ms two-lane peak. Replay seeds activate only
when every seeded file is present.

## Decisions

Remove light seeds only when the resulting layout still meets the measured
shard 6/6 bounds, the historical hosted and Blacksmith replay ceilings, and all
existing placement checks. Pin the final modeled sum and peak in the existing
regression test. The replay ceilings govern historical timing inputs and keep
their existing values.

Carry every scenario in the modified scheduling requirement into the delta.
The shared SHALL clause covers independent assertions for both the named pairs
and the larger cohorts. Keep the projected spec below 37,800 bytes.

## Verification

Run the three targeted suites, strict OpenSpec validation, issue metadata
validation, the distribution build, and the candidate gate against
`origin/main`. Confirm the ordered layout fingerprints for Windows eight-shard
and both macOS layouts.
