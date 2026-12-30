---
metadata_version: 1
artifact: design
change: ci-windows-shard-rebalance-and-tick-calibration-01mb3jrkxzq9677g490kw94mhc
---
# Design

## Context

Run `52749950330` records start and finish times for jobs. Replaying the 84 discovered files at the PR #1241 merge and its archive gives the same inputs. Listed names omit `.test.mjs`.

| Windows shard | Contents | Prior placement sum | Observed job |
| --- | --- | ---: | ---: |
| 3/12 | agent-setup, agy-implementer, bounded-worker, documentation, evidence-retention, implementer-observations, intent-driven-adr, item55-pr-fix-lineage-goal-first, low-touch-review, native-test-scheduling, pr-watch, protected-finish, review-direct-runtime | 438,365 ms | 1,018 s |
| 4/12 | delivery-operations-supervisor | 488,254 ms | 601 s |

Waves 55–56 added no outer suites. Documentation imports wave-train-runner-tick, wave-train-runner-derivation, wave-train-watchdog and openspec-policy-context. Its prior Windows placement cost was 42,913 ms. The standalone openspec-policy suite runs on 5/12. Delivery operations and portfolio import delivery-operations-wave-train. Supervisor runner, recovery, preclaim and boundary occupy 1, 5, 6 and 7 respectively.

## Goals / Non-Goals

Reduce concentrated work without splitting suites, changing concurrency or relaxing replay bounds. The measured documentation span alone exceeds ten minutes. Only separately authorized comparable hosted jobs can establish a Windows peak below ten minutes or progress toward 7–9 minutes.

## Decisions

1. **Freeze the measured inputs.** Use the flat `win32/12` and `darwin/2` maps in [Run 52749950330 timings](#run-52749950330-timings), extracted from all 14 Blacksmith `TEST_SHARD_TIMINGS_MS` records for run `52749950330`. Before updating `scripts/shard-weights.json`, verify both SHA-256 digests below and stop on any mismatch. Preserve the existing `52506583519` evidence. Pin run ID, runner label, original shard membership, job seconds and per-file spans separately. Require one positive integer per discovered suite per platform, rejecting duplicate or stale keys. All 84 names per platform match the original assignments. Hash each flat filename-to-ms map as compact UTF-8 JSON with ascending filename keys and no trailing newline.

   | Placement table | Original shard sums in milliseconds, in index order | SHA-256 |
   | --- | --- | --- |
   | `win32/12` | 449604, 424871, 1061439, 570484, 365514, 391350, 440568, 373766, 404866, 407231, 381738, 344851 | `ebc1f0e909cf109348c2f31365889e9cad4be940483ccfaf6b4976b9a219bcb2` |
   | `darwin/2` | 749237, 671398 | `fea3bf6dfdbcff9143827e13aa7d10aa4bebb9d4aae328f460a3b4e991f3be19` |

2. **Isolate placement from fixture scheduling.** Keep `tests/fixture-durations.json`, `tests/fixture-shards.json`, top-level hosted `win32` and `darwin` maps, `calibration.formula`, Supervisor worker peaks and the `52506583519` spans and digest byte-identical. Only the new `win32/12` and `darwin/2` placement tables use the new observations. For both layouts, use the measured `52749950330` file span first. If absent or null, use the rounded same-OS Blacksmith median, then the fixture estimator if the median is unavailable. All 84 suites have measured spans on both platforms. Preserve hosted smoothing. As tested in `tests/test-shard.test.mjs`, `estimateShardFileDuration(name, "win32", 12)` and `estimateShardFileDuration(name, "darwin", 2)` continue to return rounded same-OS Blacksmith medians for the calibrated inventory. Never infer measured spans from job residuals or blend Linux ratios into observed data. A no-op Windows fallback leaves the goal unmet.

3. **Constrain placement.** Freeze baseline membership independently of candidate output. Starting with existing anchors, rank eligible companions by descending measured cost. Search legal moves and swaps, minimizing maximum sum then spread, breaking ties by filename and shard index. Preserve separations and co-location rules. Windows 3/12 carries 249,629 ms beside documentation, including Protected Finish (84,085), Goal-First lineage (74,108), Intent-driven ADR (43,321) and Review Runtime (27,253). Prefer isolating documentation where feasible. Keeping the pinned Goal-First anchor with documentation gives a floor of 885,918 ms there before other companions. Move expensive companions away and balance the remaining shards. Leave the single Supervisor on 4/12 without extra work. On macOS documentation costs only 28,293 ms. Seek a smaller absolute gap than 77,839 ms with both anchors and historical replay constraints enforced.

4. **Compare like inputs.** Score both memberships with the same new tables. Require strictly fewer companions and less companion work around documentation, a strictly smaller 3/12 sum and no higher Windows maximum. Record the moved-suite list, before/after shard sums and peaks, and exhaustive macOS comparison in deterministic assertions in `tests/test-shard.test.mjs` and in the private handover evidence. Keep `design.md` unchanged after freeze. For macOS accept unchanged membership only with reproducible enumeration showing no eligible improving move or swap. Independently rescore the candidate on the old Windows scale with maximum 511,239 ms, at most 2,500 ms beside anchors of at least 488,000 ms, remaining sums below 485,000 ms and max/min at most 1.35. Keep six-way seeds and ceilings, hosted replays, macOS median and five historical sum and two-lane peak limits. Retain baseline snapshots and test candidate constraints separately.

5. **Verify coverage and parity.** Test forward and reverse inputs and both workflow routes. Require zero stale or uncalibrated entries on both platforms and passing `shard_inventory`, `matrix_parity` and `fixture_duration_parity`. Compare matched Linux baseline and candidate runs with the same Node version, suite inventory, coverage filters and concurrency. Keep behavioral and security assertions, inspect test counts and skips, and retain both V8 reports. Compare aggregate line, branch and function ratios by integer cross-products using the proposal gates.

## Risks / Trade-offs

Overlapping file spans can sum beyond job wall time. One run cannot isolate tick costs within documentation or guarantee hosted improvement. If no legal Windows reduction survives historical replay, report the unmet goal and stop for review. Rollback restores prior placement selection and inputs together.

## Run 52749950330 timings

```json
{
  "win32/12": {
    "agent-setup.test.mjs": 9539,
    "agy-implementer.test.mjs": 141,
    "approach-convergence.test.mjs": 63,
    "bounded-worker.test.mjs": 46,
    "change-guard.test.mjs": 329,
    "check-candidate.test.mjs": 33350,
    "ci-supply-chain.test.mjs": 11768,
    "claude-packaging.test.mjs": 13427,
    "delivery-operations-briefs-intake.test.mjs": 171237,
    "delivery-operations-briefs.test.mjs": 216541,
    "delivery-operations-env-probe.test.mjs": 22769,
    "delivery-operations-portfolio.test.mjs": 57897,
    "delivery-operations-supervisor-evaluation.test.mjs": 276302,
    "delivery-operations-supervisor-lifecycle.test.mjs": 404866,
    "delivery-operations-supervisor-runner-boundary.test.mjs": 440568,
    "delivery-operations-supervisor-runner-preclaim.test.mjs": 391350,
    "delivery-operations-supervisor-runner-recovery.test.mjs": 342964,
    "delivery-operations-supervisor-runner.test.mjs": 349050,
    "delivery-operations-supervisor.test.mjs": 570484,
    "delivery-operations.test.mjs": 119894,
    "delivery-preflight.test.mjs": 22234,
    "delivery-runtime.test.mjs": 101343,
    "delivery-status.test.mjs": 76,
    "documentation.test.mjs": 811810,
    "evidence-retention.test.mjs": 1913,
    "executable-specs-and-tdd.test.mjs": 576,
    "external-verification.test.mjs": 2562,
    "gate-capture.test.mjs": 35966,
    "generator-safety.test.mjs": 170,
    "git-environment.test.mjs": 13703,
    "herdr-lifecycle-watch.test.mjs": 72,
    "herdr-pane-state.test.mjs": 283,
    "herdr-selection.test.mjs": 1231,
    "implementer-claims.test.mjs": 1895,
    "implementer-observations.test.mjs": 62,
    "implementer-runtime.test.mjs": 8146,
    "implementer-sandbox.test.mjs": 1685,
    "intent-driven-adr.test.mjs": 43321,
    "item55-finish-credits.test.mjs": 228,
    "item55-pr-fix-lineage-goal-first.test.mjs": 74108,
    "item55-pr-fix-lineage-task-guided.test.mjs": 100873,
    "item55-review-concurrency.test.mjs": 69,
    "local-profile-installation.test.mjs": 11488,
    "low-touch-delivery.test.mjs": 56446,
    "low-touch-review.test.mjs": 8758,
    "native-installation.test.mjs": 2190,
    "native-test-scheduling.test.mjs": 101,
    "openspec-delivery.test.mjs": 26650,
    "openspec-integration.test.mjs": 118878,
    "openspec-metadata.test.mjs": 11289,
    "openspec-naming.test.mjs": 2647,
    "openspec-orchestration-core.test.mjs": 191,
    "openspec-policy.test.mjs": 76,
    "openspec-references.test.mjs": 50,
    "openspec-routing.test.mjs": 1251,
    "openspec-worker-continuation.test.mjs": 58,
    "openspec-workspace.test.mjs": 14610,
    "operator-workflow.test.mjs": 101886,
    "orca-environment-support.test.mjs": 49,
    "orchestration-corrections.test.mjs": 80,
    "pages-parity.test.mjs": 1610,
    "planning-boundary.test.mjs": 9770,
    "pr-watch-snapshot.test.mjs": 157,
    "pr-watch.test.mjs": 302,
    "protected-finish.test.mjs": 84085,
    "publishing.test.mjs": 2210,
    "record-io-containment.test.mjs": 2207,
    "release-notes.test.mjs": 4317,
    "review-candidate.test.mjs": 151843,
    "review-direct-receipts.test.mjs": 53501,
    "review-direct-runtime.test.mjs": 27253,
    "review-git-safety.test.mjs": 21983,
    "review-incremental.test.mjs": 42905,
    "run-implementer.test.mjs": 1588,
    "run-readonly-review.test.mjs": 54896,
    "skills.test.mjs": 121,
    "terminal-adapters.test.mjs": 93,
    "test-shard.test.mjs": 34112,
    "well-known-skills.test.mjs": 676,
    "wiki-bootstrap-installers.test.mjs": 54790,
    "worker-handoff.test.mjs": 682,
    "workflow-hardening.test.mjs": 305,
    "worktree-lifecycle.test.mjs": 52205,
    "xdg-records.test.mjs": 3062
  },
  "darwin/2": {
    "agent-setup.test.mjs": 598,
    "agy-implementer.test.mjs": 47,
    "approach-convergence.test.mjs": 46,
    "bounded-worker.test.mjs": 37,
    "change-guard.test.mjs": 117,
    "check-candidate.test.mjs": 18344,
    "ci-supply-chain.test.mjs": 6065,
    "claude-packaging.test.mjs": 5829,
    "delivery-operations-briefs-intake.test.mjs": 40311,
    "delivery-operations-briefs.test.mjs": 51496,
    "delivery-operations-env-probe.test.mjs": 9596,
    "delivery-operations-portfolio.test.mjs": 34236,
    "delivery-operations-supervisor-evaluation.test.mjs": 29746,
    "delivery-operations-supervisor-lifecycle.test.mjs": 94315,
    "delivery-operations-supervisor-runner-boundary.test.mjs": 43272,
    "delivery-operations-supervisor-runner-preclaim.test.mjs": 68449,
    "delivery-operations-supervisor-runner-recovery.test.mjs": 65893,
    "delivery-operations-supervisor-runner.test.mjs": 62828,
    "delivery-operations-supervisor.test.mjs": 61087,
    "delivery-operations.test.mjs": 22685,
    "delivery-preflight.test.mjs": 8496,
    "delivery-runtime.test.mjs": 43408,
    "delivery-status.test.mjs": 47,
    "documentation.test.mjs": 28293,
    "evidence-retention.test.mjs": 1357,
    "executable-specs-and-tdd.test.mjs": 330,
    "external-verification.test.mjs": 1442,
    "gate-capture.test.mjs": 11020,
    "generator-safety.test.mjs": 77,
    "git-environment.test.mjs": 6084,
    "herdr-lifecycle-watch.test.mjs": 78,
    "herdr-pane-state.test.mjs": 37,
    "herdr-selection.test.mjs": 725,
    "implementer-claims.test.mjs": 804,
    "implementer-observations.test.mjs": 41,
    "implementer-runtime.test.mjs": 4666,
    "implementer-sandbox.test.mjs": 610,
    "intent-driven-adr.test.mjs": 18172,
    "item55-finish-credits.test.mjs": 333,
    "item55-pr-fix-lineage-goal-first.test.mjs": 53511,
    "item55-pr-fix-lineage-task-guided.test.mjs": 68413,
    "item55-review-concurrency.test.mjs": 38,
    "local-profile-installation.test.mjs": 3862,
    "low-touch-delivery.test.mjs": 35957,
    "low-touch-review.test.mjs": 5082,
    "native-installation.test.mjs": 1166,
    "native-test-scheduling.test.mjs": 63,
    "openspec-delivery.test.mjs": 8801,
    "openspec-integration.test.mjs": 52296,
    "openspec-metadata.test.mjs": 5642,
    "openspec-naming.test.mjs": 1350,
    "openspec-orchestration-core.test.mjs": 102,
    "openspec-policy.test.mjs": 45,
    "openspec-references.test.mjs": 30,
    "openspec-routing.test.mjs": 665,
    "openspec-worker-continuation.test.mjs": 34,
    "openspec-workspace.test.mjs": 5267,
    "operator-workflow.test.mjs": 40486,
    "orca-environment-support.test.mjs": 40,
    "orchestration-corrections.test.mjs": 33,
    "pages-parity.test.mjs": 793,
    "planning-boundary.test.mjs": 3630,
    "pr-watch-snapshot.test.mjs": 98,
    "pr-watch.test.mjs": 176,
    "protected-finish.test.mjs": 47275,
    "publishing.test.mjs": 1375,
    "record-io-containment.test.mjs": 188,
    "release-notes.test.mjs": 3306,
    "review-candidate.test.mjs": 120699,
    "review-direct-receipts.test.mjs": 32878,
    "review-direct-runtime.test.mjs": 37814,
    "review-git-safety.test.mjs": 8022,
    "review-incremental.test.mjs": 39514,
    "run-implementer.test.mjs": 426,
    "run-readonly-review.test.mjs": 32352,
    "skills.test.mjs": 59,
    "terminal-adapters.test.mjs": 89,
    "test-shard.test.mjs": 13874,
    "well-known-skills.test.mjs": 338,
    "wiki-bootstrap-installers.test.mjs": 28534,
    "worker-handoff.test.mjs": 1083,
    "workflow-hardening.test.mjs": 205,
    "worktree-lifecycle.test.mjs": 19720,
    "xdg-records.test.mjs": 4287
  }
}
```
