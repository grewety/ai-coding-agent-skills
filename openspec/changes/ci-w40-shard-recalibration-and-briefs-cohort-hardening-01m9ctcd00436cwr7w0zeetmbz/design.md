---
metadata_version: 1
artifact: design
change: ci-w40-shard-recalibration-and-briefs-cohort-hardening-01m9ctcd00436cwr7w0zeetmbz
---

## Decisions

- Round the measured file spans from all 12 Windows and macOS jobs in Wave 40 PR #423 (run `48247640295`) to 100 milliseconds. The Briefs spans round to 92.8 seconds on Windows and 31.7 seconds on macOS.
- Keep deterministic least-loaded eligible placement and the historical two-shard replay. Distribute the eight Windows tails individually and the eight macOS tails as two groups of four, with existing and new cross-group separations.
- Retain the existing load-spread checks and the 145-second four-shard macOS limit. On Windows, keep the 185-second limit except when one file alone reaches it. Require those shards to finish in that file's span, below 225 seconds. The modeled maxima are 220.5 seconds on Windows and 140.5 seconds on macOS. Comparable hosted runs are required to assess the 225-second job target because the model excludes setup, build, and contention.
- Append the forged events for an expired second lease after the first lease's lost-ack recovery, revoke, steal, release, and garbage collection in the shared ledger. Preserve the active-append, settlement, and deleted-history assertions. Use the two changed fixtures' measured local Windows durations to recalculate the four Briefs worker estimates.

## Verification

Run the three scoped test files, the distribution build, strict OpenSpec and issue metadata checks, and the direct candidate gate against the pinned base.
