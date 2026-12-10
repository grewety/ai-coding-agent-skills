---
metadata_version: 1
artifact: design
change: macos-ci-two-shard-queue-relief-01m9gc64vzbdev1n27c3s91pf5
---

## Context

The weighted scheduler already supports two macOS shards and tests that layout against the calibrated file weights. Each native job runs its assigned tests and the distribution build.

## Decisions

- Select macOS shards `1/2` and `2/2` through the existing workflow inputs. Keep the fixture concurrency and per-file calibration in place.
- Check the matrix count even when a mismatched workflow and its publishing expectations agree. Compare the selected shards' combined file list with the discovered inventory to catch omissions and duplicates.
- Retain the four-shard macOS replay and comparable hosted timing requirements.

## Trade-offs

Two macOS jobs require fewer runner allocations and each job carries more test work (projected around 5.5–6 minutes including setup and build, so the five-minute matrix target stays uncredited for macOS pending hosted measurements or future rebalancing). The modeled shard balance guards the distribution of that work, and four-shard-only hotspot separation scenarios are explicitly scoped to the four-shard macOS replay so the archived specification stays internally consistent.
