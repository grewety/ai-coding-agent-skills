---
metadata_version: 1
artifact: design
change: ci-w37-shard-recalibration-fixture-estimates-and-macos-headroom-01m9c95rqh81j3j52jz7qaq8bv
---

## Decisions

- Round each measured file wall time from Wave 37 PR #408 (run `48209622051`) to 100 milliseconds. Keep the hotspot constraints and historical macOS two-shard replay. Windows summed weights are 282,000 milliseconds per shard with a 175,200-millisecond peak in the two-lane model. macOS summed weights range from 269,700 to 269,800 milliseconds with a 134,900-millisecond two-lane peak. Set exclusive guard limits of 185 and 145 seconds respectively. The macOS limit allows 10.1 seconds above the modeled peak and 49 seconds above the rounded 96-second single-file peak.
- Use the measured 56,519-millisecond macOS file span to scale the prior 155,013-millisecond incremental review estimate, including fallback cases, with a one-millisecond minimum. The measured Windows span was 52,908 milliseconds. File spans are a calibration reference for worker ordering. They provide no individual test timings. Tests skipped on Windows contribute zero estimated work when assigning workers there.
- Raise the Operator Workflow and Delivery Operations Supervisor suite maxima from three workers to four using the existing per-test duration estimates. The native runner caps each suite at effective fixture concurrency. The Linux low-CPU limits and standalone registration behavior continue to apply. Keep the measured job weights pending comparable hosted measurements of the new split.

## Verification

Run the scheduler tests and affected standalone suites, strict OpenSpec and issue metadata checks, the distribution build, and the direct candidate gate against the pinned base. Hosted job performance remains subject to comparable CI measurements.
