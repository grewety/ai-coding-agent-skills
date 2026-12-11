---
metadata_version: 1
artifact: design
change: blacksmith-macos-two-shard-calibration-and-spec-delta-01m9hv03bey8p59cxy93g6m8kn
---

## Calibration

Use the five successful runs in the supplied Blacksmith macOS timing export (`48717129518`, `48716512369`, `48717735568`, `48720658192`, and `48723594760`). Each has two successful macOS jobs with a combined inventory of 75 unique spans. Run `48724524015` has no macOS timing samples. Take the median per file and round it up to 100 ms. Select Blacksmith weights only for `darwin/2` and `win32/6`. Other supported shard counts retain their hosted weights or the fixture estimator for unmeasured files.

## Placement and replay

Place the two existing macOS hotspot cohorts before other two-shard placements so that the greedy pass accounts for their full load. Use the existing deterministic least-loaded placement for the remaining suites. Keep the four-shard macOS placement and Windows algorithms intact. Export the existing six-shard Windows hosted replay limits in milliseconds for direct use by the Windows scorer and regression test.

Replay the five runs as two lanes of whole files. The 140-second ceiling measures modeled work using the original file spans. Runner setup, the distribution build, and contention affect live job duration, which requires a comparable runner measurement.
