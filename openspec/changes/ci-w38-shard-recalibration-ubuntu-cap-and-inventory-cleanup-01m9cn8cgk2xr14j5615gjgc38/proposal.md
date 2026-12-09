---
metadata_version: 1
artifact: proposal
change: ci-w38-shard-recalibration-ubuntu-cap-and-inventory-cleanup-01m9cn8cgk2xr14j5615gjgc38
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/415
---

## Why

Wave 38 PR #413 (run `48236377813`) recorded a 251-second Windows shard and an 80.7-second macOS file peak. Moving Delivery Operations Supervisor to four workers also increased contention on four-CPU Linux runners. The fixture estimate inventories need to agree independently of the hosted job weights.

## What Changes

- Cap Delivery Operations Supervisor at two workers on low-CPU Linux and retain four-worker capacity on Windows and macOS.
- Recalibrate Windows and macOS job weights from the Wave 38 file timings and separate the former Windows shard 2 hotspots.
- Align Operator Workflow worker estimates with recorded fixture durations, check incremental review against its own fixture inputs, and explain the Windows baseline headroom.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs native job allocation and fixture scheduling.

## Impact

The Driver prepares one local candidate for Supervisor review. The changes preserve the native matrix, test coverage and standalone registration.
