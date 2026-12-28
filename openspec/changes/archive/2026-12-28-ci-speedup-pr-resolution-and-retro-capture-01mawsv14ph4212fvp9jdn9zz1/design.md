---
metadata_version: 1
artifact: design
change: ci-speedup-pr-resolution-and-retro-capture-01mawsv14ph4212fvp9jdn9zz1
---

# Design

## Context

The Wave 31 brief reports PR #1115, Blacksmith Windows 2025 job 161347743907. Shard 3/6 took 1,163.35 s against 138–316 s for peers. The short-request test consumed 1,068.87 s (92%), including 1,021.97 s in 22 sequential runner cases. The duration table gives that parent 166 ms. Its estimate cannot represent this Windows run.

The Supervisor suite passes `fixtureTest` into `testWaveTrain`. Only top-level registrations enter the weighted worker bins (up to four for this file). Nested cases share a root, vault and pipeline setup. The outer Windows scheduler assigns whole files to jobs. Moving this file alone would move the delay to another job.

## Goals / Non-Goals

Reduce the longest job while preserving test fidelity and bounded concurrency. Give Supervisors actionable evidence and Drivers a clear rule for routine feedback. Keep the seven questions, retained recap, grant model, runner behavior and both native matrices unchanged.

## Decisions

### Capture the critical path in Q1

For every wave including manual waves, use `gh run view <run-id> --json jobs` and `gh api repos/<owner>/<repo>/actions/jobs/<id>` on authorized observations. Retain the SHA, attempt, OS, runner, shard and timestamps. Separate queue time from execution, compare overlapping jobs by finish time and rank slow steps against peers and earlier comparable runs. Check setup/cache misses, repeated test invocations and slow OS shards. Record missing evidence explicitly.

For repeatable delays, draft a CI-speedup brief with run links, measured contribution, suspected cause, affected paths, proposed experiment, coverage safeguards and a comparable timing target. Deduplicate against existing work and retain normal write and promotion controls. A single outlier warrants investigation.

### Settle only evidenced PR feedback

Under an active applicable `finish` or bounded `wave-train` grant, verify repository, PR, current head, thread and grant bounds. Without another confirmation, post a disposition reply citing the fix and tests, identical base evidence, documented style-only or out-of-scope rationale, or immutable archive context. Resolve that thread after confirming the reply. Read back existing replies before retrying to avoid duplicate writes.

Escalate genuine unfixed blockers, goal/scope/invariant drift and ambiguous security or CI false-positive judgments via a numbered Decision Card. Leave contested threads open. Hold on missing evidence, stale head or uncertain authority. Recheck the live head, `unresolvedThreads: 0` and `mergeStateStatus: CLEAN` before advancing. Preserve all required checks, independent reviews and merge controls. Exercise allowed and stopped cases in Supervisor guidance tests without live writes.

### Separate expensive cases and measure both levels

1. Map all 22 expanded cases, setup assertions and remaining short-request checks to stable names. Measure setup, Git, Windows ACL operations, process launches, polling and teardown separately. Treat costs as hypotheses until measured.
2. Extract a fixture factory with per-case private scratch, isolated Git state, grants, clocks, hooks and cleanup. Register independent cases through the injected top-level test function. Keep stateful sequences together, including lost acknowledgements and recovery. Share only immutable definitions. Remove proven duplicate setup or waits while retaining real subprocess, permission, timeout and cancellation checks.
3. Split `deterministicRunner` across the four Supervisor fixture workers. Measure the effect of this split and removal of redundant setup or subprocess calls with the outer assignments fixed. Compare each of the six Windows job times, peak, median and spread against the baseline. Require a lower peak and narrower spread on comparable evidence.
4. Append a calibration record for PR #1115 to `scripts/shard-weights.json` following `blacksmithWindowsReplay52139924260`. Verify the run ID, commit, evidence digest and file spans before recording them. Job 161347743907 identifies a job, not the run. Preserve all prior run IDs, spans and derived weights. The unchanged `tests/test-shard.test.mjs` pins those inputs and the win32/6, win32/8, darwin/2 and darwin/4 assignment fingerprints.

### Verify registration and worker loads

The candidate command `npm run check:candidate -- --base origin/main --json` invokes the exported parity checker. Require explicit `passed` results for `fixture_duration_parity`, `shard_inventory` and `matrix_parity`. Missing or skipped results block acceptance.

In `scripts/fixture-duration-parity.mjs`, `legacySuites` includes `delivery-operations-supervisor.test.mjs`. Duplicate checks still run, but missing durations and worker-sum mismatches escape detection. Add a regression test in `tests/delivery-operations-supervisor.test.mjs` that captures the full suite's registrations in isolation. Compare against an independent list of expected split titles. Require exactly one registration per title and an explicit positive integer entry for each in `tests/fixture-durations.json`.

Replay the complete registered inventory including the residual parent using the calibration estimates from `tests/test-shards.mjs`. Sort by descending duration with registration order breaking ties. Place each case on the least-loaded of four workers, choosing the first on ties. Compare the ordered four totals exactly with the Supervisor array in `tests/fixture-shards.json`. An equal grand total alone can hide a misplaced case.

Keep the Wave-Train helper exports compatible. Run `tests/delivery-operations.test.mjs` for `offlineOpenSpec`, `portfolioFixture` and `testCoreRotation`, and `tests/delivery-operations-portfolio.test.mjs` for `portfolioFixture`. Both remain under #1117 ownership and are run-only.

## Risks / Trade-offs

Extra setup can offset parallelism. Compare aggregate V8 line, branch and function coverage and scenario evidence against base. Compare actual longest jobs and spread on equivalent Windows runs before claiming a speedup. If data or authorization is missing, record the gap and hold the claim. Escalate if balancing requires changes outside scope. Never mask regressions by lowering weights or weakening checks.

## Migration Plan

Ship guidance, fixtures, estimates and mechanical companions together after approval. Bump Supervisor 1.31.12 to 1.31.13 and delivery-operations 1.49.18 to 1.49.19. Verify package limits and documentation parity. If regressions appear, restore the previous fixture layout and matching worker estimates together under authorized change control. No persistent data migration is needed.
