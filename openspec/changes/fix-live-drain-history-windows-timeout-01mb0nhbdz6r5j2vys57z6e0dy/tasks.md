---
metadata_version: 1
artifact: tasks
change: fix-live-drain-history-windows-timeout-01mb0nhbdz6r5j2vys57z6e0dy
---

# Tasks

## 1. Preserve live drain coverage with fewer durable writes

- [ ] 1.1 In `tests/delivery-operations-wave-train.mjs`, reduce `testDrainHistory` to five batches of five progress events, two empty polls and terminal event 26. Retain real persistence and assert cursors `[0, 5, 10, 15, 20, 25, 25, 25]`, persisted `lastAckSeq === 26` and continuation to `exhausted`. Verify the focused case, recovery suite and repository gates without changing the runner or timing limits.
