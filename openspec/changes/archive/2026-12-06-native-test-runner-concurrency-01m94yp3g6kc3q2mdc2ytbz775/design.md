---
metadata_version: 1
artifact: design
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
---

# Design

## Context

`tests/test-shards.mjs` has two scheduling paths. On Linux it builds weighted
shard wrappers and runs them with `--test-concurrency` set to four times the
parallelism on hosts with up to four CPUs (as on hosted `ubuntu-latest`),
otherwise `min(20, parallelism)`. On macOS and Windows `runNativeFixtures`
clamps concurrency to `min(4 on macOS | 8 on Windows, availableParallelism())`.

As unretained pre-PR exploratory background context (not relied upon for the
keep-or-drop decision below), an earlier informal probe on `main` observed
summed top-level test durations of 5613 s on Windows, 3033 s on macOS and
1264 s on Ubuntu against `npm test` wall times of 1424 s, 1178 s and 99 s, with
peak resident memory of 100-140 MB per test process.

## Measured candidate and decision

The scheduling decision rests exclusively on the retained hosted GitHub Actions
runs tabulated below. An oversubscribing candidate — `min(20, 4 x parallelism,
host memory / 512 MiB)` — was implemented at commit `f09a55a` (`run 47627658826`)
and compared against default-bound runs on the same runner classes (`69e2c49`,
`run 47610518478`; `main` at `2f9de3b`, `run 47633702237`; and delivered
default-bound `7e4c420`, `run 47633121733`):

- `macos-latest` (oversubscribed `f09a55a`, `run 47627658826`): job wall `888.0 s`
  (`npm test` `878.6 s`) versus default runs of `947.0 s` (`47643712314`),
  `1100.0 s` (`47610518478`), `1173.0 s` (`47633121733`), `1267.0 s`
  (`47633702237`) and `1366.0 s` (`47640357110`), with **17 tests failed** (10
  deadline timeouts in Direct-CLI review fixtures, plus native
  supervisor/settlement, probe and low-touch handover failures, including one
  parent aggregate).
- `windows-latest` (oversubscribed `f09a55a`, `run 47627658826`): job wall
  `1140.0 s` (`npm test` `1111.8 s`) with **1 failure** (`delivery admission
  requires the independent expectation to match the configured harness`, which
  also failed on macOS), slower than default-bound `69e2c49` (`run 47610518478`,
  `1072.0 s` job / `1044.7 s` `npm test`, pass) and inside unexplained hosted
  Windows variance (`1072.0 s` to `1889.0 s`), so not creditable.

The abort condition in the evidence requirement therefore applies: the default
bound is retained and the higher concurrency stays an explicit per-run override.
The Linux four-fold oversubscription does not transfer, because per-spawn cost on
macOS and Windows is several times higher and the fixtures carry internal
deadlines.

## Retained same-runner evidence

| Revision | CI Run ID | Runner Class | Outcome | Job Wall | `npm test` Wall |
| --- | --- | --- | --- | --- | --- |
| Default `69e2c49` | `47610518478` | `macos-latest` | pass | 1100.0 s | 1087.1 s |
| Default `69e2c49` | `47610518478` | `windows-latest` | pass | 1072.0 s | 1044.7 s |
| Baseline `2f9de3b` | `47633702237` | `ubuntu-latest` | pass | 115.0 s | 108.2 s |
| Baseline `2f9de3b` | `47633702237` | `macos-latest` | pass | 1267.0 s | 1248.2 s |
| Baseline `2f9de3b` | `47633702237` | `windows-latest` | pass | 1889.0 s | 1844.4 s |
| Oversubscribed `f09a55a` | `47627658826` | `ubuntu-latest` | pass | 95.0 s | 88.9 s |
| Oversubscribed `f09a55a` | `47627658826` | `macos-latest` | fail (17 failures) | 888.0 s | 878.6 s |
| Oversubscribed `f09a55a` | `47627658826` | `windows-latest` | fail (1 failure) | 1140.0 s | 1111.8 s |
| Delivered `7e4c420` | `47633121733` | `ubuntu-latest` | pass | 102.0 s | 90.4 s |
| Delivered `7e4c420` | `47633121733` | `macos-latest` | pass | 1173.0 s | 1158.2 s |
| Delivered `7e4c420` | `47633121733` | `windows-latest` | pass | 1687.0 s | 1645.7 s |
| Delivered `b998839` | `47640357110` | `ubuntu-latest` | pass | 117.0 s | 104.9 s |
| Delivered `b998839` | `47640357110` | `macos-latest` | pass | 1366.0 s | 1352.5 s |
| Delivered `b998839` | `47640357110` | `windows-latest` | pass | 1849.0 s | 1801.8 s |
| Delivered `f7a8351` | `47643712314` | `ubuntu-latest` | pass | 110.0 s | 90.2 s |
| Delivered `f7a8351` | `47643712314` | `macos-latest` | pass | 947.0 s | 934.1 s |
| Delivered `f7a8351` | `47643712314` | `windows-latest` | pass | 1417.0 s | 1375.3 s |
| Final merged `68aa932` | `47646672682` | `ubuntu-latest` | pass | 104.0 s | 87.6 s |
| Final merged `68aa932` | `47646672682` | `macos-latest` | pass | 1349.0 s | 1332.8 s |
| Final merged `68aa932` | `47646672682` | `windows-latest` | pass | 1106.0 s | 1076.9 s |

`Job Wall` is the GitHub Actions job duration and `npm test Wall` is the Node
test reporter summary (`# duration_ms`). Observed hosted runner variance across
unchanged default-bound runs spans `947.0 s` to `1366.0 s` on `macos-latest` and
`1072.0 s` to `1889.0 s` on `windows-latest`.

### Five slowest suites / top-level tests per measured run

- **Baseline `2f9de3b` (`run 47633702237`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (155.2 s), `sealed Goal-First PR-fix lineage` (125.2 s), `Task-Guided results admit a sealed isolated review` (110.5 s), `Task-Guided PR-fix readiness` (101.6 s), `finish advances verified closure in order` (87.6 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (463.8 s), `sealed Goal-First PR-fix lineage` (371.1 s), `Task-Guided PR-fix readiness` (302.2 s), `Task-Guided results admit a sealed isolated review` (297.5 s), `clean rebase retains original independent review` (241.6 s).
- **Oversubscribed `f09a55a` (`run 47627658826`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (437.1 s), `sealed Goal-First PR-fix lineage` (374.5 s), `Task-Guided PR-fix readiness` (307.1 s), `Task-Guided results admit a sealed isolated review` (248.7 s), `Goal-First local dispatch, correction and acceptance` (242.0 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (943.1 s), `sealed Goal-First PR-fix lineage` (838.8 s), `Task-Guided PR-fix readiness` (700.6 s), `Task-Guided results admit a sealed isolated review` (672.1 s), `Goal-First local dispatch, correction and acceptance` (502.7 s).
- **Delivered `7e4c420` (`run 47633121733`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (165.9 s), `sealed Goal-First PR-fix lineage` (118.0 s), `Task-Guided results admit a sealed isolated review` (114.8 s), `Goal-First local dispatch, correction and acceptance` (96.0 s), `Task-Guided PR-fix readiness` (95.3 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (414.0 s), `sealed Goal-First PR-fix lineage` (338.1 s), `Task-Guided PR-fix readiness` (279.1 s), `Task-Guided results admit a sealed isolated review` (252.2 s), `clean rebase retains original independent review` (220.3 s).
- **Delivered `b998839` (`run 47640357110`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (195.0 s), `sealed Goal-First PR-fix lineage` (163.6 s), `Task-Guided PR-fix readiness` (135.7 s), `Task-Guided results admit a sealed isolated review` (131.1 s), `Goal-First local dispatch, correction and acceptance` (104.6 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (454.4 s), `sealed Goal-First PR-fix lineage` (361.6 s), `Task-Guided PR-fix readiness` (301.5 s), `Task-Guided results admit a sealed isolated review` (280.8 s), `clean rebase retains original independent review` (234.5 s).
- **Delivered `f7a8351` (`run 47643712314`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (122.3 s), `sealed Goal-First PR-fix lineage` (100.3 s), `Task-Guided PR-fix readiness` (81.1 s), `Task-Guided results admit a sealed isolated review` (75.9 s), `clean rebase retains original independent review` (62.5 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (336.5 s), `sealed Goal-First PR-fix lineage` (273.2 s), `Task-Guided PR-fix readiness` (227.7 s), `Task-Guided results admit a sealed isolated review` (205.9 s), `clean rebase retains original independent review` (181.5 s).
- **Final merged `68aa932` (`run 47646672682`, PR #231 merge commit `4d9d4cb`):**
  - `macos-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (187.7 s), `sealed Goal-First PR-fix lineage` (148.7 s), `Task-Guided results admit a sealed isolated review` (131.4 s), `Task-Guided PR-fix readiness` (128.7 s), `Goal-First local dispatch, correction and acceptance` (113.2 s).
  - `windows-latest`: `Task-Guided PR-fix receipt and forged-gate controls` (270.9 s), `sealed Goal-First PR-fix lineage` (221.1 s), `Task-Guided results admit a sealed isolated review` (175.2 s), `Task-Guided PR-fix readiness` (173.4 s), `finish advances verified closure in order and reconciles partial multi-worktree retirement` (141.8 s).

## Decisions

1. **Pure scheduling function and env helper.** `nativeFixtureConcurrency()` is
   exported and takes `sharded`, `serial`, `parallelism`, `platform` and
   `override`, and `nativeFixtureConcurrencyFromEnv()` reads
   `AI_SKILLS_TEST_CONCURRENCY` from `env` (defaulting to `process.env`), so
   both the policy and its environment wiring are unit-testable.
2. **Default stays safe.** Sharded native runs use the smaller of the platform
   process limit — four on macOS and other platforms, eight on Windows — and the
   available parallelism; unsharded runs use `min(4, parallelism)`; `--serial`
   uses one process.
3. **Bounded override.** `AI_SKILLS_TEST_CONCURRENCY` accepts an integer for
   sharded native runs, is clamped to 1-32, is ignored when malformed,
   fractional or non-positive, and never overrides the serial or unsharded
   paths.
4. **No inventory, isolation or workflow change.** Configured shard counts
   (`shardCounts` in `tests/test-shards.mjs` and the Windows
   `agent-setup.test.mjs` count), the duration estimates in
   `tests/fixture-shards.json`, job ordering, per-fixture private paths,
   platform skip guards and `.github/workflows/ci.yml` stay untouched
   (effective per-file shards stay `min(configured count, effective concurrency)`).
5. **Evidence before credit.** Baseline and candidate wall timings per measured
   runner class, plus the five slowest suites, are required before any higher
   default concurrency is credited.

## Rejected alternatives

- **Raising the default native concurrency.** Measured (`f09a55a`,
  `run 47627658826`): 17 macOS failures (10 Direct-CLI timeouts plus native
  supervisor, probe and handover failures) and 1 Windows fixture failure
  without reliable wall-time reduction across observed default Windows variance
  (`1072.0 s` to `1889.0 s`); retained as an override only.
- **Split the three longest indivisible fixtures.** Measured in a scratch copy:
  combined 21.0 s versus split 18.9 s + 12.9 s, because the shared prefix
  dominates and each half re-pays it; the scheduling model predicts a worse
  makespan at every concurrency.
- **Per-spawn cost reduction or runner-provider selection.** Windows Defender
  process exclusions, fewer fixture subprocesses and larger runners are the
  levers the evidence supports; they belong to their own changes.

## Verification and rollout

Local gates are `npm test`, `npm run build`, `openspec validate --all --strict`
and `npm run validate:openspec -- --require-issue`. Final merged implementation
candidate `68aa9327443e24786e896ea8b0429957faa8bfa4` passed GitHub Actions
`Verify skills` (`run 47646672682`, `verify` green across Ubuntu, macOS and
Windows), Aikido Security `check code` (`scan 286741951`), and independent
read-only `claude-opus-5-5` exact-candidate review (session
`6f1378de-dcc5-426b-b941-f3f5ad6c04d2`, `Verdict: No findings`, `Findings: []`,
`Coverage limitations: []`) before squash-merging PR #231 as
`4d9d4cb6c03f8f0e54657803b500d35af36499c6`.
