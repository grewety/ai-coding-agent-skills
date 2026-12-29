---
metadata_version: 1
artifact: design
change: rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks
---

# Design

## Context

`fixtureTest` schedules top-level fixtures; the heartbeat fixture awaits `testPolicy` as one nested test, so its policy subtests cannot be assigned independently. The stored heartbeat duration is 7 ms, predating this workload. Policy cases include configuration and resolution, migration and approval, live runner and recovery, and Windows custody; they share setup, environment changes and, in one case, patched built-ins. The measured policy duration is 513,324 ms (513,323.601 ms unrounded); the 480 s streamed log-timestamp delta (06:30:17..06:38:17) understated it by approximately 33 s. The per-case timings below size the work, but do not establish its root cause. Runner startup, filesystem work and contention are plausible contributors, not measured individual diagnoses.

At this HEAD, `partitionTestFiles(..., 12, 'win32')` puts `delivery-operations-supervisor-runner.test.mjs` on shard 1 with `review-direct-runtime.test.mjs`, `openspec-delivery.test.mjs`, `implementer-claims.test.mjs`, `herdr-lifecycle-watch.test.mjs`, `openspec-worker-continuation.test.mjs`, `release-notes.test.mjs`, and `workflow-hardening.test.mjs`. Run 52464123191 confirms this exact eight-file shard 1 membership, with no `pages-parity.test.mjs`; issue #1196’s mention of that file on shard 1 is outdated. `pages-parity.test.mjs` is on shard 8 at HEAD; its pairing with runner on shard 1 is historical in `blacksmithWindowsTwelve` and `blacksmithWindowsPlacement` only. Modeled file spans are distinct from actual shard wall time. The scheduler has separate Blacksmith and hosted weights and preserves older split and replay data. Candidate checks require an exact platform weight inventory and duration parity for registered fixtures.

## Goals / Non-Goals

**Goals:** Expose policy work to duration-weighted scheduling, keep all behavioral and security cases, and improve the modeled 12-shard placement while maintaining all current cross-platform constraints.

**Non-Goals:** Changing production behavior, changing the CI matrix, adding a thirteenth delivery-operations suite, or claiming CI performance from local estimates.

## Decisions

1. Factor policy cases into cohesive independently registered top-level fixture groups, distributing them among the existing Supervisor runner, boundary, preclaim, recovery, lifecycle, evaluation and/or Supervisor suites according to their responsibilities and measured loads. Keep direct Node execution and sharded execution complete and exactly once. Create fresh runner fixtures and private scratch per group; restore environment variables and built-in patches in finally/cleanup, and avoid concurrent shared process mutations. Preserve every nested assertion, platform guard, and case. A single moved monolith or companion-only reshuffle leaves the 513,324 ms unit indivisible; one new test file violates the twelve-file contract.
2. Before updating any digest, create and review an old-to-new mapping of every policy subtest, assertion and platform guard, including its new group and isolation/cleanup. Compare discovery and execution after the move and add meaningful regression coverage for unique registration, direct execution, assignment and fixture isolation. `tests/delivery-operations-supervisor.test.mjs:325-463` pins seven per-suite title digests, 160 titles, their aggregate digest, the exact `runner: ` titles list, at least 15 titles per suite, explicit positive fixture durations and worker spread at most 1.05. `tests/test-shard.test.mjs` also pins the count, aggregate digest and runner's 93,835 ms worker peak. The title count, aggregate digest, affected suite digests, new `runner: ` titles if any, and runner peak must be updated to reflect the reviewed mapping and recalculation. The 15-title minimum, unique titles, explicit durations and worker spread at most 1.05 must not change. Recompute four-worker totals in `fixture-shards.json`, retain `fixture_duration_parity` and exact `checkShardInventory` coverage, and preserve aggregate V8 line, branch and function coverage.

   **Run 52464123191 provenance:** PR #1194 Blacksmith Windows 1/12 job 162299932798 had a 786 s job wall time. `TEST_SHARD_TIMINGS_MS` recorded the `delivery-operations-supervisor-runner.test.mjs` file span as 759,920 ms; the shard TAP test span was 759,955 ms (759,954.9127 ms unrounded). The overlapping companion file spans were `review-direct-runtime.test.mjs` 58,846 ms, `openspec-delivery.test.mjs` 27,615 ms, `release-notes.test.mjs` 4,945 ms, `implementer-claims.test.mjs` 2,182 ms, `workflow-hardening.test.mjs` 350 ms, `herdr-lifecycle-watch.test.mjs` 120 ms, and `openspec-worker-continuation.test.mjs` 53 ms. The `global pipeline policy, templates and live custody` duration was 513,324 ms (513,323.601 ms unrounded), and its `Supervisor heartbeat wiring` parent was 513,329.6123 ms. The 480 s streamed log-timestamp delta (06:30:17..06:38:17) understated the policy workload by approximately 33 s. These overlapping spans are not additive wall times.

   The job's 15 policy case `duration_ms` measurements, rounded to milliseconds with unrounded values in parentheses, must inform the sizes of the factored fixture groups:

   1. `legacy IDs, digest and structured step prompts survive standalone configuration`: 614 ms (613.6972).
   2. `only configured stalls and agent timeouts participate in readiness`: 2 ms (2.2228).
   3. `host identity and typed ceilings govern materialization and runtime`: 2 ms (2.3041).
   4. `templates patch by ID and policy alone owns final review checks`: 7 ms (7.1361).
   5. `usable effort rungs, correction and triage obey role and timeout ceilings`: 1 ms (0.6427).
   6. `root precedence, custody and unused legacy default`: 637 ms (636.9767).
   7. `migration, composite approval, fingerprints and guarded rollback`: 31,513 ms (31513.1441).
   8. `templates-only preferred file and preservation of unused future fields`: 5,228 ms (5228.4403).
   9. `pinned root, mandatory checks and correction survive a policy edit`: 109,840 ms (109840.4643).
   10. `a timed out mandatory gate cannot publish even with a passing payload`: 84,043 ms (84042.9346).
   11. `templates alone keep failed review settlement`: 87,195 ms (87194.7267).
   12. `policy exhaustion retains claim until explicit failed settlement`: 75,280 ms (75280.3654).
   13. `triage repeats at the ceiling and holds on exhaustion`: 61,147 ms (61147.175).
   14. `Windows custody tolerates sibling writes and rechecks replaced approvals`: 2,212 ms (2212.2514).
   15. `runner and patrol check live approvals and pinned evidence on recovery`: 55,103 ms (55102.8289).

   Do not change `blacksmithWindowsPlacement` shards or their digest. The run reports shards 2, 3 and 10 at 194, 272 and 279 s respectively, leaving 310, 232 and 225 s to the 504 s next-slowest reference on that run's layout. Confirm those shards' actual file membership and model their capacity before assigning companions; these gaps are wall-time observations, not additive capacity guarantees.

   **Calibration:** The existing `scripts/test-shard.mjs` formula uses `fixtureWorkMs = 7,379,731` divided by the sum of Supervisor fixture totals; `tests/test-shard.test.mjs` currently hardcodes the same denominator, 2,730,057, a 332,000–367,000 ms band and 386,700 ms projection. Preserve 2,730,057 separately as the historical baseline when the live total changes. For a corrected pre-change model, use the historical conversion rate `7,379,731 / 2,730,057`, subtract the old policy fixture's converted contribution from 7,379,731, and add the measured 513,324 ms policy work once; document rounding, overlap and measurement assumptions. Set the live conversion budget to that corrected total, adjusted explicitly for any separately evidenced non-policy changes, and use the exact same live denominator (the sum of the revised Supervisor fixture totals) in both script and test. Convert each suite's four-worker peak as `round(peak * corrected budget / live denominator)`; do not dilute the added workload by changing only the denominator. Calibrate and validate a corrected pre-change baseline against the observed 759,920 ms runner file span, 759,955 ms shard TAP span and 786 s job wall time, explicitly accounting for companions, overlap and overhead. The pre-change model must reproduce the old schedule: the stale 7 ms weight stacked the 513,324 ms policy workload onto an already loaded runner worker lane (244–254 s + 513.3 s = 758–767 s), matching the observed 759,920 ms file span. If it cannot reproduce these observations with defensible assumptions, stop for reconciliation. Then establish a justified new load band and modeled projection, replacing the old band and projection, while retaining `max / min <= 1.05`; distinguish model from observed timing.

3. Rebalance `win32/12` as needed, focusing on `review-direct-runtime.test.mjs` and the other current shard 1 companions above, and evaluate shards 2, 3 and 10 against the run's actual layout and capacity. The companion index pins in `tests/test-shard.test.mjs` may update when placement changes: `candidateReview` 9, `protectedFinish` 2, `deliveryRuntime` 1, `directRuntime` 0, `portfolio` 5, `taskGuided` 11, `readOnly` 10 and `incremental` 7 (zero-based). Preserve the twelve distinct anchor positions and all applicable separation constraints. Update layout-dependent pins only with a reason; retain deterministic platform weights and hosted Windows constraints.

4. Apply this invariant table, matching `assertSplit` in `tests/test-shard.test.mjs` and the formulas in `scripts/test-shard.mjs`. If all constraints cannot be met, stop for plan reconciliation rather than weaken a guard.

| Treatment | Invariants and derived values |
| --- | --- |
| Must not change | `supervisorSplit.originalSpansMs`, `windowsSixShardSplitSpansMs`, `briefsSplit`, pinned-inventory `win32/6` fingerprint `ae1d374b...`; historical `blacksmithWindowsReplay52177722626`, `blacksmithWindowsReplay52203744383`, `blacksmithWindowsTwelve`, `blacksmithWindowsPlacement` shards and digest, and `assertShippedBlacksmithWindowsSeedGroups`; `preclaimRunnerMs` and `credentialRunnerMs` historical replay pins; the replay projection guard at `tests/delivery-operations-supervisor.test.mjs:444-463` requiring lower peak and spread than both historical replays; 84-file inventory, all replay ceilings, macOS ceilings `[277_300, 139_000]` and `darwin/2` 1.005 / `darwin/4` 1.001 load ratios; hosted `win32/8` 1.002 ratio, 225,000 ms ceiling and 20% headroom; twelve `windowsAnchors` and twelve `delivery-operations*.test.mjs` entrypoints. |
| Must recompute when suite totals change | `supervisorSplit.fixtureTotalsMs`; live-total pins `assert.equal(duration(names), 2_730_057)` at `tests/delivery-operations-supervisor.test.mjs:440` and `assertSplit(..., 7, 2_730_057, ...)` at `tests/test-shard.test.mjs:698` (retain 2,730,057 separately as the historical baseline constant); Supervisor entries in all four apportioned span tables (`windowsSpansMs`, `macosSpansMs`, `blacksmithWindows.spansMs`, `blacksmithMacos.spansMs`); derived `win32`, `darwin`, `blacksmithWindows` and `blacksmithMacos` weights; `darwin/2` expected per-shard sums and peaks. Use existing deterministic formulas. |
| Update only when layout changes, with reason | Ordered layout digests for `win32/12`, `win32/8`, `darwin/2`, `darwin/4` and live-inventory `win32/6` `6207f217...`. |

## Risks / Trade-offs

- [Shared state or cleanup breaks cases] → isolate each group and test the direct and sharded paths, including Windows-specific custody and patched built-ins.
- [Estimates mask contention] → use model only for layout decisions; require comparable Blacksmith Windows and macOS baseline and candidate job times, all shards and five slowest suites before crediting gains. Track flakes, timeout and memory regressions.
- [Moving work degrades macOS or hosted Windows] → retain all fixed guards, model both layouts and require relevant native evidence; do not treat shard wall time as a fixture duration.

## Migration Plan

After separate implementation authority, refactor and recalibrate together, run affected suites and repository gates, then obtain separately authorized exact-candidate review and native PR measurements before merge. Revert the cohesive change if regression evidence appears; historical pins remain intact. No migration of user data is needed.
