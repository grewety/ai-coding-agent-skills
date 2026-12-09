---
metadata_version: 1
artifact: design
change: ci-windows-csc-prewarm-and-shard-recalibration-01m9c2j6pk1yqpsc30hcspa1x1
---

## Decisions

- Pre-warm the Windows executable in the runner's private template directory before creating affected workers. The fallback compiler uses a 60-second timeout and stages a unique executable on the same filesystem for atomic publication. Worker scratch directories keep their own executable copies.
- Schedule whole files with Wave 34 run `48191767778` weights rounded to 100 ms. Preserve existing hotspot separations and spread incremental review away from integration on Windows and delivery runtime on macOS. Historical two-shard replay adds a constraint to keep a shard eligible for Direct-CLI review runtime.
- Assign individual fixtures to the least-loaded worker using durations from standalone Windows TAP runs. Keep existing estimates for cases skipped by the Windows run and retain the runner's default for cases without a measurement. Preserve test bodies, platform guards and standalone registration, including the imported delivery-operations workflow tests.
- The eight Windows summed loads range from 304,200 to 304,500 ms and peak at 251,000 ms in the two-lane whole-file model. The four macOS summed loads range from 367,500 to 367,600 ms and peak at 184,900 ms. The longest measured Windows file alone weighs 251,000 ms in that model. The 210-second hosted target requires comparable hosted evidence.

## Verification

Run the scheduler tests, standalone and sharded checks for the four calibrated suites, strict OpenSpec validation, issue-required metadata validation and the candidate gate against the brief's base SHA.
