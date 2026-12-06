---
metadata_version: 1
artifact: design
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
---

# Design

## Context

`tests/test-shards.mjs` has two scheduling paths. On Linux it builds weighted
shard wrappers and runs them with `--test-concurrency` of four times the
parallelism (capped at twenty). On macOS and Windows `runNativeFixtures` clamps
concurrency to `min(4 on macOS | 8 on Windows, availableParallelism())`.

An earlier pre-PR baseline probe on `main` measured summed top-level test
durations of 5613 s on Windows, 3033 s on macOS and 1264 s on Ubuntu against
`npm test` wall times of 1424 s, 1178 s and 99 s (effective parallelism 3.9x,
2.6x and 12.8x), with peak resident memory of 100-140 MB per test process.

## Measured candidate and decision

An oversubscribing candidate — `min(20, 4 x parallelism, host memory / 512 MiB)`
— was implemented at commit `f09a55a` and measured on hosted GitHub Actions
runners (`run 47627658826`) against default-bound runs on the same runner classes
(`main` at `2f9de3b`, `run 47633702237`, and the delivered default-bound candidate
`7e4c420`, `run 47633121733`):

- `macos-latest` (oversubscribed `f09a55a`, `run 47627658826`): job wall `888.0 s`
  (`npm test` `878.6 s`) versus `1267.0 s` job / `1248.2 s` `npm test` on `main`
  `2f9de3b` (`run 47633702237`) and `1173.0 s` job / `1158.2 s` `npm test` on
  `7e4c420` (`run 47633121733`), but **17 tests failed**, all Direct-CLI review
  fixtures reporting `{"phase":"timeout"}` where `complete` was expected.
- `windows-latest` (oversubscribed `f09a55a`, `run 47627658826`): job wall
  `1140.0 s` (`npm test` `1111.8 s`) with **1 failure** in the same fixture family,
  showing no reliable wall-time improvement over observed default Windows runs
  (which vary between `1110 s` and `1889 s` across unchanged code on hosted
  runners).

The abort condition in the evidence requirement therefore applies: the default
bound is retained and the higher concurrency stays an explicit per-run override.
The Linux four-fold oversubscription does not transfer, because per-spawn cost on
macOS and Windows is several times higher and the fixtures carry internal
deadlines.

## Retained same-runner evidence

| Revision | CI Run ID | Runner Class | Outcome | Job Wall | `npm test` Wall |
| --- | --- | --- | --- | --- | --- |
| Baseline `2f9de3b` | `47633702237` | `ubuntu-latest` | pass | 115.0 s | 108.2 s |
| Baseline `2f9de3b` | `47633702237` | `macos-latest` | pass | 1267.0 s | 1248.2 s |
| Baseline `2f9de3b` | `47633702237` | `windows-latest` | pass | 1889.0 s | 1844.4 s |
| Oversubscribed `f09a55a` | `47627658826` | `ubuntu-latest` | pass | 95.0 s | 88.9 s |
| Oversubscribed `f09a55a` | `47627658826` | `macos-latest` | fail (17 timeouts) | 888.0 s | 878.6 s |
| Oversubscribed `f09a55a` | `47627658826` | `windows-latest` | fail (1 failure) | 1140.0 s | 1111.8 s |
| Delivered `7e4c420` | `47633121733` | `ubuntu-latest` | pass | 102.0 s | — |
| Delivered `7e4c420` | `47633121733` | `macos-latest` | pass | 1173.0 s | 1158.2 s |
| Delivered `7e4c420` | `47633121733` | `windows-latest` | pass | 1687.0 s | 1645.7 s |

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

## Decisions

1. **Pure scheduling function.** `nativeFixtureConcurrency()` is exported and
   takes `sharded`, `serial`, `parallelism`, `platform` and `override`, so the
   policy is unit-testable without spawning processes.
2. **Default stays safe.** Sharded native runs use the smaller of the platform
   process limit — four on macOS and other platforms, eight on Windows — and the
   available parallelism; unsharded runs use `min(4, parallelism)`; `--serial`
   uses one process.
3. **Bounded override.** `AI_SKILLS_TEST_CONCURRENCY` accepts an integer for
   sharded native runs, is clamped to 1-32, is ignored when malformed,
   fractional or non-positive, and never overrides the serial or unsharded
   paths.
4. **No inventory, isolation or workflow change.** Configured shard counts in
   `tests/fixture-shards.json`, job ordering, per-fixture private paths,
   platform skip guards and `.github/workflows/ci.yml` stay untouched
   (effective per-file shards stay `min(configured count, effective concurrency)`).
5. **Evidence before credit.** Baseline and candidate wall timings per measured
   runner class, plus the five slowest suites, are required before any higher
   default concurrency is credited.

## Rejected alternatives

- **Raising the default native concurrency.** Measured: macOS deadline failures
  and no Windows gain; retained as an override only.
- **Split the three longest indivisible fixtures.** Measured in a scratch copy:
  combined 21.0 s versus split 18.9 s + 12.9 s, because the shared prefix
  dominates and each half re-pays it; the scheduling model predicts a worse
  makespan at every concurrency.
- **Per-spawn cost reduction or runner-provider selection.** Windows Defender
  process exclusions, fewer fixture subprocesses and larger runners are the
  levers the evidence supports; they belong to their own changes.

## Verification and rollout

Local gates are `npm test`, `npm run build`, `openspec validate --all --strict`
and `npm run validate:openspec -- --require-issue`. The candidate's own CI run
supplies the per-runner-class timings retained with this change.
