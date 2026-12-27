---
metadata_version: 1
artifact: design
change: rebalance-windows-ci-shard-weights-01maw6kew9ekrcvdwq9dmqr87w
---

# Design

## Context

With `skip_specs: true` and zero native deltas, execution is **Task-Guided** through `tasks.md` under a separate bounded execution grant. The Goal-First delta checks in `delivery-control.mjs` do not apply.

The baseline partitioner reproduced the six file groups from Verify skills run `52139924260` at commit `160fa9fc`. The Supervisor retained the raw capture at `$HOME/.local/state/openspec-delivery/ai-coding-agent-skills/changes/rebalance-windows-ci-shard-weights-01maw6kew9ekrcvdwq9dmqr87w/win-shard-timings.txt`. Its SHA-256 is `350c85b95e4368fd2ea16eca324a73e574c65cc0baeb3ba8662ba9d789eedd59`.

Verify the raw bytes before parsing the six `TEST_SHARD_TIMINGS_MS` objects. Reject duplicate filenames, missing or unexpected files and nonpositive or noninteger spans. The 77 distinct files match the baseline inventory and total 1,772,428 ms, averaging 295,405 ms per shard rounded to the nearest millisecond.

| Windows shard | Files before → after | Sum before (ms) | Sum after (ms) | Two-lane peak before (ms) | Two-lane peak after (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 14 → 17 | 214316 | 242604 | 107171 | 121303 |
| 2 | 11 → 7 | 201191 | 298437 | 101023 | 151681 |
| 3 | 9 → 18 | 203305 | 367175 | 102092 | 262221 |
| 4 | 17 → 7 | 592792 | 372171 | 296402 | 260620 |
| 5 | 13 → 15 | 301597 | 242579 | 160241 | 121303 |
| 6 | 13 → 13 | 259227 | 249462 | 130245 | 130051 |

The baseline fourth `blacksmithWindowsSeedGroups` entry in `scripts/test-shard.mjs` contained both suites. The six-way hotspot rules permitted that pair. With every seed present, `partitionWindowsJobs` refined the groups using replay penalties and historical peaks and sums. A weight change alone cannot guarantee separation.

| Suite | Rounded Blacksmith median (ms) | Job 161226312869 span (ms) |
| --- | ---: | ---: |
| delivery-operations-briefs.test.mjs | 44300 | 260620 |
| delivery-operations-supervisor.test.mjs | 74200 | 262221 |

The medians in `scripts/shard-weights.json` come from runs 48717129518, 48716512369 and 48717735568. The pair appears to cost 118500 ms against a shard 4 median sum cap of 175500 ms. Its observed spans sum to 522841 ms.

## Replay feasibility

An offline OR-Tools CP-SAT model assigned each of the 77 files exactly once across six bins. It required at least five files per bin, the pinned placements and hotspot separations (including briefs and supervisor), the median sum caps and 1.03 load ratio, all six historical sum ceilings and a recent spread of at most 140,000 ms. Minimizing the largest recent sum gave a proven relaxed optimum of 362,338 ms. This model omitted two-lane peak and relative tail checks. Adding them can only restrict the feasible set, so any maximum below 362,338 ms is infeasible.

The best assignment found with all historical checks restored peaks at 372,171 ms with a 129,592 ms spread. This is a feasible upper bound. The exact constrained optimum remains unknown. The revised 375,000 ms ceiling retains 2,829 ms of margin. The 37.2% reduction from 592,792 ms measures summed replay spans only.

## Goals / Non-Goals

Minimize the worst recent load across six jobs within the existing replay constraints. Keep native concurrency, fixture isolation, Linux, macOS and hosted Windows placement behavior intact.

## Decisions

1. Add a win32/6 separation regression, then change the seed and hotspot rule together. The seed validator rejects conflicting groups before placement. Seek a compatible exchange with lighter files across the other five bins. Preserve the shard 5 scheduling suite, existing hotspot pairs, tail budgets and minimum file counts. Check the unseeded subset path as well.
2. Store the run, commit, raw SHA-256 and filename-sorted `spansMs` map under `calibration.blacksmithWindowsReplay52139924260` in `scripts/shard-weights.json`. Tests read the committed snapshot without accessing Supervisor storage. Preserve the top-level keys `calibration`, `darwin` and `win32` asserted at `tests/test-shard.test.mjs:485`, the historical median formula and run-to-ceiling correspondence.
3. Use the verified assignment directly for the calibrated six-shard inventory. Rebalance when weights or inventory change. This keeps historical refinement from trading away the measured improvement and requires no solver in CI. Assert a worst sum of at most 375,000 ms and a max-to-min spread of at most 140,000 ms.
4. Add the pair `delivery-operations-briefs.test.mjs` and `delivery-operations-supervisor.test.mjs` to the `win32/6` separation cohort assertions. After verifying inventory, separation, deterministic order and all balance checks, recompute SHA-256 over `JSON.stringify(shards)` for the ordered layout. Update only the `win32/6` fingerprint at `tests/test-shard.test.mjs:414-419`. Leave `win32/8`, `darwin/2` and `darwin/4` fingerprints unchanged.
5. Keep the two-lane historical replays. In `tests/test-shards.mjs`, each suite requests four workers subject to available capacity. The four estimates per suite in `tests/fixture-shards.json` guide worker order. `printTimings` measures earliest start to latest exit across a suite's workers. Overlap and contention make these elapsed spans unsuitable as CPU totals or per-worker estimates. Leave worker estimates alone absent worker-level evidence.

## Risks / Trade-offs

A single run can overstate contention. Record per-shard sums and two-lane peaks before and after, repeat with reversed input and perturbed weights, and verify disjoint complete inventory. Retain all historical ceilings and assert the live maximum and spread improve. Report infeasibility for review if these constraints conflict. The baseline scheduler is 31729 bytes and 629 lines.

A shorter summed replay can still leave one long suite on the critical path. Compare job durations and end-to-end times on equivalent runners when separately authorized. No live run is part of Phase 1. Rollback consists of restoring the prior scheduling data, placement and associated regression changes together.
