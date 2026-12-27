---
metadata_version: 1
artifact: tasks
change: rebalance-windows-ci-shard-weights-01maw6kew9ekrcvdwq9dmqr87w
---

# Tasks

## 1. Balance Blacksmith Windows verification

- [x] 1.1 Separate briefs and supervisor across the six Windows shards and reduce the worst load and spread on the 52139924260 replay. Cover the original collision, deterministic placement, partial inventories and weight variation. Record all six before and after loads, preserve existing placement, coverage and platform replay checks, run the Goal Contract gates and obtain independent review of the exact candidate. Keep projected savings separate from measured CI results.

  Add `delivery-operations-briefs.test.mjs` and `delivery-operations-supervisor.test.mjs` as a pair in the `win32/6` separation cohort assertions. Verify inventory, separation, historical ceilings, worst summed span ≤ 375,000 ms and spread ≤ 140,000 ms before updating only the ordered-assignment SHA-256 fingerprint for `win32/6` at `tests/test-shard.test.mjs:414-419`. Preserve the `win32/8`, `darwin/2` and `darwin/4` fingerprints. Stop and report infeasible bounds with the best measured layout.

With `skip_specs: true` and zero native deltas, execution is **Task-Guided** through `tasks.md`. The Goal-First delta checks in `delivery-control.mjs` do not apply. Keep Phase 1 uncommitted. Begin Phase 2 only after Supervisor charter-v1 review, matching approval and a separate bounded `approve and run` execution grant. Preview local commits and stop at finish-ready. No publication or integration is included.
