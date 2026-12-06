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

Measured at current `main`: sum of top-level test durations was 5613 s on
Windows, 3033 s on macOS and 1264 s on Ubuntu against wall times of 1424 s,
1178 s and 99 s, so effective parallelism was 3.9x, 2.6x and 12.8x. Peak
resident memory measured 100-140 MB per test process.

## Measured candidate and decision

An oversubscribing candidate — `min(20, 4 x parallelism, host memory / 512 MiB)`
— was implemented, gated and measured on the hosted runners:

- macOS: `npm test` fell from about 17 m to 14 m 38 s, but **17 tests failed**,
  all Direct-CLI review fixtures reporting `{"phase":"timeout"}` where
  `complete` was expected.
- Windows: 18 m 32 s against a recent 18 m 30 s baseline — **no wall-time gain**
  — with one failure in the same fixture family.

The abort condition in the evidence requirement therefore applies: the default
bound is retained and the higher concurrency stays an explicit override. The
Linux four-fold oversubscription does not transfer, because per-spawn cost on
macOS and Windows is several times higher and the fixtures carry internal
deadlines.

## Decisions

1. **Pure scheduling function.** `nativeFixtureConcurrency()` is exported and
   takes `sharded`, `serial`, `parallelism`, `platform` and `override`, so the
   policy is unit-testable without spawning processes.
2. **Default stays safe.** Sharded native runs use the smaller of the platform
   process limit — four on macOS and other platforms, eight on Windows — and the
   available parallelism; unsharded runs use `min(4, parallelism)`; `--serial`
   uses one process.
3. **Bounded override.** `AI_SKILLS_TEST_CONCURRENCY` accepts an integer, is
   clamped to 1-32, is ignored when malformed, fractional or non-positive, and
   never overrides the serial path.
4. **No inventory, isolation or workflow change.** Shard counts, job ordering,
   per-fixture private paths, platform skip guards and `.github/workflows/ci.yml`
   stay untouched.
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
