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

Apply the same weighted average to both platforms and round upward to the
next 100 ms. The Windows planner replays all three raw observations when
comparing layouts. The coefficients choose a layout that preserves the
existing hotspot constraints and prioritizes the most recent hosted run.

| Layout | Highest to lowest load ratio | Peak modeled lane (s) |
| --- | ---: | ---: |
| Windows 8 | 1.001312 | 179.800 |
| macOS 4 | 1.000412 | 121.500 |
| macOS 2 historical | 1.000000 | 242.900 |

Protected Finish and Delivery Runtime occupy Windows shards 1 and 7.
The Protected Finish companion lane drops to 125.300 s (tightened to a 130 s
ceiling, down from 145 s). Because Wave 57 sharding reduced Delivery Operations
from 179.6 s to ~128 s, its companion lane on a 1.0013-balanced shard rises to
152.400 s (within a 155 s ceiling, still 27.6 s below the 180 s two-lane
headroom cap).

| Hosted run | Windows replay lane / sum (s) | macOS replay lane / sum (s) |
| --- | ---: | ---: |
| `48460018240` | 239.411 / 350.002 | 129.925 / 259.845 |
| `48468286599` | 176.407 / 337.083 | 137.047 / 267.109 |
| `48479797995` | 147.158 / 294.280 | 133.023 / 266.045 |

The Wave 56 Windows input alone contains a 239.411 s file and averages
341.317 s of summed work across eight shards. These are lower bounds on the
replay peaks for that input. Use replay limits specific to the three runs.

Because Wave 57 fixture sharding cut Delivery Operations from 179.6 s to ~128 s,
the prior 105 s companion limit is no longer compatible with the 1.002 shard
load ratio: every shard must carry at least the overall mean divided by 1.002,
so subtracting the shorter Delivery Operations anchor leaves >150.7 s of
companion work in every raw input. Updating the Delivery Operations companion
ceiling to 155 s while tightening Protected Finish from 145 s to 130 s preserves
>=20% headroom under the 225 s two-lane wall limit across all eight shards.

Register receipt-only proof replay separately for exact-head and task-child
histories. Start each closure scenario from an isolated synthetic repository.
The retirement case begins with a reviewed archive, a merged closure and an
accepted issue so it exercises the same retirement and skill-sync guards
independently. The PR-fix archive case creates its own targeted lineage and
uses the retained ancestor proof for its receipt.

## Same-runner performance evidence

These sequential measurements use the same Windows host, Node v26.13.0,
Git for Windows on PATH, and fixture temp directories restricted to the
current user. Each timing covers the complete suite through the selected
runner. The standalone TAP results supply the per-fixture estimates.

| Windows runner | Base (s) | Candidate (s) | Change |
| --- | ---: | ---: | ---: |
| `node --test --test-reporter=tap tests/protected-finish.test.mjs` | 541.471 | 502.237 | 7.2% faster |
| `runTestFiles(["protected-finish.test.mjs"])` | 134.055 | 147.206 | 9.8% slower |

Fixture discovery increased from 22 to 25.
The measured Windows durations yield four-worker greedy loads in milliseconds
of `[126568, 124330, 125540, 125624]`, compared with the checked-in
`[135649, 137849, 137785, 135358]` and measured base
`[134502, 135143, 136169, 135409]`. The peak changed from 137,849 ms in
the checked-in estimate to 126,568 ms using the new data, an 8.2 percent reduction.
In the sharded run, the busiest worker accumulated 146.526 seconds of test
time. The modeled improvement did not translate into a faster sharded run
in this measurement.

| Rank | Base fixture | Base (s) | Candidate fixture | Candidate (s) |
| --- | --- | ---: | --- | ---: |
| 1 | finish advances verified closure in order and reconciles partial multi-worktree retirement | 84.806 | protected finish and receipt provenance verify the checkbox child before a targeted PR fix | 59.047 |
| 2 | protected finish preserves explicit review proof through exact head, task child and committed archive replay | 75.958 | protected finish preserves task-child review proof through committed archive replay | 47.037 |
| 3 | protected finish and receipt provenance verify the checkbox child before one targeted delta | 71.698 | finish reconciles partial multi-worktree retirement and assesses post-release sync | 44.351 |
| 4 | direct-edit custody replays independently reviewed PR-fix lineage | 39.962 | finish advances verified closure in order through issue closeout | 39.572 |
| 5 | adopted finish requires a fresh current harness for an OPEN closure PR | 36.658 | direct-edit custody replays independently reviewed PR-fix lineage | 37.778 |

Candidate hosted wall time requires a comparable hosted CI run.
