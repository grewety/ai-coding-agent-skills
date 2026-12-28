---
metadata_version: 1
artifact: design
change: win-shard-rebalance-and-readme-headroom-01max6dkhbwa29m5tj2sfa9b94
---

## Context

The 1282.99-second supervisor test wall time in PR #1123 run 52203744383 includes the 733.34-second credential runner and 379.62-second preclaim runner. Their nested Wave-C subtests are serial and the prior estimates do not represent that load. The existing candidate warning category is filtered into `headroomAlerts`.

## Goals / Non-Goals

Preserve behavior and security coverage while distributing work predictably. Improve README headroom and warning visibility. This change does not alter skill packages, specs, hosted workflows or issue state.

## Decisions

1. Extract the heavy nested cases to independently registered `runner:` tests with isolated fixtures and unchanged assertions, retaining all original cases including bounded recovery, preclaim and other credential runner scenarios. Update the exact title inventory and shard-balance assertions. Use measured estimates for the resulting registrations; update fixture durations, fixture shard assignments and shard weights with an additive calibration record retaining existing pinned run IDs, spans and assignments. Modify the shard helper only if required. Verify no lost or duplicated scenarios and run the shard regression suite.
2. Add `readmeWarnBytes: 15200` and issue a warning using the existing `byte_caps`/`headroomAlerts` schema at or above the warning threshold while preserving the 16000-byte failure. Regression fixtures cover 15199 and 15200 bytes, a size below 16000 above the threshold, and the existing hard cap. Compare candidate alerts against the baseline.
3. Edit redundant README prose without removing links, anchors, version pins, disclosure or routing. The observed 15968 bytes requires removal of at least 769 bytes to be strictly below 15200; the approximate 400–600-byte suggestion alone cannot satisfy that explicit acceptance threshold. Preserve readable prose and documentation tests.

## Risks / Trade-offs

Estimated balance is not hosted performance evidence. A sub-600-second Windows shard requires a separately authorized CI observation; local tests and balance projections cannot prove it. Fixture extraction can alter isolation or coverage, so inspect case-by-case and retain assertion and scenario inventories. Timing history must remain verifiable and additive.

## Verification

Run the affected suites and the exact gates listed in the Goal Contract from the linked worktree. Run full unsharded `npm test` locally on Windows only on explicit operator request. Phase 1 uses only the three commands in the brief. Stop on failure or missing authority; no hosted run is implied.
