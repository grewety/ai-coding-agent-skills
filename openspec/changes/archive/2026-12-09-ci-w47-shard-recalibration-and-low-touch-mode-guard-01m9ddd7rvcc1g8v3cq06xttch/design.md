---
metadata_version: 1
artifact: design
change: ci-w47-shard-recalibration-and-low-touch-mode-guard-01m9ddd7rvcc1g8v3cq06xttch
---

## Fixture isolation

Create the standalone configured-reviewer seal test's host configuration
with mode `0o600`. This preserves trusted configuration ownership checks
on POSIX hosts with a permissive umask while retaining the seal assertions.

## Native job calibration

Round all 75 measured file spans per platform from Wave 47 PR #458 run
`48302114308` up to 100 ms. Low-Touch Delivery uses its measured spans
directly.

| Hosted suite span (ms) | Windows | macOS |
| --- | ---: | ---: |
| Low-Touch Delivery | 104729 | 73008 |
| Task-Guided PR-fix lineage | 142169 | 57144 |
| Goal-First PR-fix lineage | 138942 | 78052 |
| Delivery Runtime | 136118 | 38685 |
| Protected Finish | 202904 | 64452 |
| Direct-CLI review runtime | 75253 | 121056 |

Keep Delivery Runtime and both lineage suites on separate Windows shards.
On macOS, explicitly separate Protected Finish from both Direct-CLI review
suites in the four-shard layout. Preserve the existing anchor order and
historical two-shard cohorts.

## Modeled job balance

Protected Finish sets the Windows single-file floor at 203.0 s. The
225 s model reference with 9% required headroom caps the modeled peak
at 204.75 s. These estimates cover whole files in two lanes.

| Layout | Two-lane range | Reference | Headroom at peak |
| --- | ---: | ---: | ---: |
| win32/8 | 127.2–203.0 s | 225 s | 9.78% |
| darwin/4 | 137.2–137.2 s | 160 s | 14.25% |
| darwin/2 | 274.4–274.4 s | 315 s | 12.89% |
