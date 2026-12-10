---
metadata_version: 1
artifact: design
change: ci-shard-recalibration-w57-and-protected-finish-split-01m9f7g3xjt958xjbzc0hf7nap
---

## Context

The three hosted runs report a full inventory of 75 file spans per platform.
Job wall time includes checkout, setup, test execution and the distribution build.
The placement model uses the reported file spans to estimate two lanes of work.

| Hosted run | Windows jobs (s) | macOS jobs (s) |
| --- | ---: | ---: |
| Wave 56 PR #487, `48460018240` | 151–327 | 132–221 |
| Wave 57 PR #491, `48468286599` | 181–300 | 113–230 |
| Wave 57 PR #492, `48479797995` | 166–272 | 86–240 |

## Decisions

Apply a linear recency weighting (`1:2:3` across `w56`, `w57a`, `w57b` — weights
`1/6`, `2/6`, and `3/6`) to both platforms and round upward to the next 100 ms:
`Math.ceil((w56 + 2 * w57a + 3 * w57b) / 600) * 100`. Every run receives
meaningful weight while giving the two post-sharding Wave 57 runs `5/6` of the
total weight.

| Layout | Highest to lowest load ratio | Peak modeled lane (s) | Headroom vs. ceiling |
| --- | ---: | ---: | ---: |
| Windows 8 | 1.000337 | 160.300 | 28.8% under 225 s (19.7 s under 180 s cap) |
| macOS 4 | 1.000415 | 127.500 | 20.3% under 160 s |
| macOS 2 historical | 1.000000 | 241.300 | 23.4% under 315 s |

Protected Finish and Delivery Runtime occupy Windows shards 1 and 6, while
Delivery Operations occupies shard 5. On macOS 4-shard layouts, Candidate Review
stays separated from Delivery Operations, Supervisor, and Read-Only Review
(matching the scheduler rule in `scripts/test-shard.mjs`), while the post-sharding
Delivery Operations and Supervisor suites no longer require mutual separation.

The Protected Finish companion lane stays at 136.600 s (within the unchanged
145 s ceiling). Because Wave 57 fixture sharding reduced Delivery Operations from
179.6 s to ~130 s, its companion lane on a 1.0003-balanced shard models 148.400 s
(within a 150 s ceiling, still 31.6 s below the 180 s two-lane headroom cap).

| Hosted run | Windows replay lane / sum (s) | macOS replay lane / sum (s) |
| --- | ---: | ---: |
| `48460018240` (pre-sharding W56) | 239.411 / 362.050 | 145.126 / 290.240 |
| `48468286599` (post-sharding W57) | 162.451 / 308.891 | 137.047 / 254.851 |
| `48479797995` (post-sharding W57) | 149.596 / 294.310 | 128.936 / 256.266 |

The Wave 56 Windows input predates Wave 57 fixture sharding and contains a single
239.411 s Protected Finish file; both post-sharding Wave 57 replays stay well
below 165 s per lane on Windows and 145 s per lane on macOS.

Register receipt-only proof replay separately for exact-head and task-child
histories. Start each closure scenario from an isolated synthetic repository.
The retirement case begins with a reviewed archive, a merged closure and an
accepted issue so it exercises the retirement and skill-sync guards independently
while the sibling closure case retains the full pre-retirement sequence. The
PR-fix archive case shares `expectedLineage` with the readiness case (which
asserts `assert.deepEqual(readiness.prFixLineage, expectedLineage)`) to prove
exact parity between both split tests. In `fixture()`, `readReviewPlan` caches
the deterministic `planning(repo, plan, change, true)` read at the pinned plan
ref across calls within the same fixture instance.

## Same-runner performance evidence

These sequential measurements use the same Windows host, Node v26.13.0,
Git for Windows on PATH, and fixture temp directories restricted to the
current user. Each timing covers the complete suite through the selected
runner. The standalone TAP results supply the per-fixture estimates.

| Windows runner | Base (s) | Candidate (s) | Notes |
| --- | ---: | ---: | --- |
| `node --test --test-reporter=tap tests/protected-finish.test.mjs` | 541.471 | 502.237 | 7.2% faster (-39.2 s) |
| `runTestFiles(["protected-finish.test.mjs"])` | 150.725 / 134.055 | 147.206 | Two local base runs spanned 134–151 s under 4-worker Windows git contention |

Fixture discovery increased from 22 to 25. Every single fixture now runs at
<= 59.047 s (down 30% from 84.806 s same-host base / 89.928 s checked-in).
The measured Windows durations yield four-worker greedy loads in milliseconds
of `[126568, 124330, 125540, 125624]` (peak 126,568 ms <= 130,000 ms, spread
ratio 1.018 <= 1.05), compared with checked-in `[135649, 137849, 137785, 135358]`
and same-host base `[134502, 135143, 136169, 135409]`. Local 4-worker Windows
sharded wall time did not drop cleanly below the fastest local base sample due
to concurrent git setup variance; hosted CI PR wall-clock measurements across
all 13 matrix jobs will verify end-to-end hosted performance before crediting
any hosted job target.

| Rank | Base fixture | Base (s) | Candidate fixture | Candidate (s) |
| --- | --- | ---: | --- | ---: |
| 1 | finish advances verified closure in order and reconciles partial multi-worktree retirement | 84.806 | protected finish and receipt provenance verify the checkbox child before a targeted PR fix | 59.047 |
| 2 | protected finish preserves explicit review proof through exact head, task child and committed archive replay | 75.958 | protected finish preserves task-child review proof through committed archive replay | 47.037 |
| 3 | protected finish and receipt provenance verify the checkbox child before one targeted delta | 71.698 | finish reconciles partial multi-worktree retirement and assesses post-release sync | 44.351 |
| 4 | direct-edit custody replays independently reviewed PR-fix lineage | 39.962 | finish advances verified closure in order through issue closeout | 39.572 |
| 5 | adopted finish requires a fresh current harness for an OPEN closure PR | 36.658 | direct-edit custody replays independently reviewed PR-fix lineage | 37.778 |
