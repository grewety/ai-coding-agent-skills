---
metadata_version: 1
artifact: design
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
---

# Design

## Context

`tests/test-shards.mjs` has two scheduling paths. On Linux it builds weighted
shard wrappers and runs them with `--test-concurrency` of four times the
parallelism (capped at twenty), which reaches about 12.8x effective parallelism
on a 4-vCPU runner. On macOS and Windows `runNativeFixtures` clamps concurrency
to `min(4 on macOS | 8 on Windows, availableParallelism())`, which resolves to 3
and 4 processes on the hosted runners and would stay at the CPU count on larger
runner classes.

Measured on main run `47610331518` (2026-12-06): sum of top-level test durations
was 5613 s on Windows, 3033 s on macOS and 1264 s on Ubuntu, against wall times
of 1424 s, 1178 s and 99 s. Effective parallelism was therefore 3.9x, 2.6x and
12.8x, and wall time equalled sum divided by the cap almost exactly. Peak
resident memory measured 100-140 MB per test process.

## Decisions

1. **Pure scheduling function.** Extract the bound into an exported pure
   function so the policy is unit-testable without spawning processes:
   sharded runs use `min(20, parallelism * 4, floor(totalmem / 512 MiB))`,
   unsharded native runs keep `min(4, parallelism)`, and `--serial` stays 1.
2. **Runner-class agnostic.** The bound derives only from reported parallelism
   and host memory, never from a provider name, so a 4-vCPU hosted runner gets
   16, a 3-vCPU hosted macOS runner 12, and an 8-vCPU alternative runner the
   ceiling of 20.
3. **Bounded override.** `AI_SKILLS_TEST_CONCURRENCY` accepts an integer, is
   clamped to 1-32, is ignored when malformed or non-positive, and never
   overrides the serial path.
4. **Memory ceiling.** 512 MiB per concurrent process keeps a 7 GB macOS runner
   inside its memory while leaving the CPU-derived bound effective on larger
   hosts. The allowance is an adaptable assumption, not an invariant.
5. **Dedicated unit suite.** Coverage lives in `tests/native-test-scheduling.test.mjs`
   so the change does not edit the shared `tests/ci-supply-chain.test.mjs` suite.
6. **No inventory, isolation or workflow change.** Shard counts, job ordering,
   per-fixture private paths, platform skip guards and `.github/workflows/ci.yml`
   stay untouched, so the change is revertible in one expression.
7. **Evidence before credit, per runner class.** Baseline and candidate wall
   timings per measured runner class, plus the five slowest suites, are required
   before any performance target is credited. The manual runner benchmark
   workflow, when it exists, supplies additional alternative-provider rows; this
   change neither depends on nor modifies it.

## Rejected alternatives

- **Split the three longest indivisible fixtures.** Measured in a scratch copy:
  the combined `receipt-and-forged` fixture took 21.0 s, while the split halves
  took 18.9 s and 12.9 s, because the shared prefix (fixture repository, gates,
  worktrees, contained reviews, bundle) dominates and each half re-pays it. A
  scheduling model built from the real per-test CI durations predicts a worse
  makespan at every concurrency on both platforms (+7 s to +51 s). Lowering the
  364 s single-test floor would instead require caching that shared prefix, which
  is a separate refactor with retained-record and worktree identity risk.
- **Runner-provider selection or larger runners.** Being pursued separately; the
  concurrency bound is complementary because it applies to whatever runner class
  executes the inventory.
- **Windows Defender process exclusions and fewer fixture subprocesses.** Real
  per-test cost reduction, but a wider change across fixture setup and host
  configuration; deferred to its own change.

## Risks

- Higher concurrency can inflate per-test durations through contention; this is
  unmeasured until the candidate runs on the runners.
- Memory pressure on the 3-vCPU, roughly 7 GB macOS runner is bounded by the
  memory ceiling and the measured per-process footprint, but not proven.
- Timing-sensitive fixtures could flake under load; new flakes are an explicit
  abort condition.

## Verification and rollout

Local gates are `npm test`, `npm run build`, `openspec validate --all --strict`
and `npm run validate:openspec -- --require-issue`. The candidate is measured on
the macOS and Windows jobs against the recorded baseline for each measured
runner class; revert or lower the override on any abort condition.
