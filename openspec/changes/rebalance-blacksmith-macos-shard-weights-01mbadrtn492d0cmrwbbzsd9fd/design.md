---
metadata_version: 1
artifact: design
change: rebalance-blacksmith-macos-shard-weights-01mbadrtn492d0cmrwbbzsd9fd
---
# Calibrate the live two-shard macOS layout

## Context

Run 53251720752 used two six-vCPU macOS runners. Attempt 1 took 321 and 199 seconds. The supplied TEST_SHARD_TIMINGS_MS lines match attempt 2 jobs 164912802241 and 164912802294 by timestamp. Their test steps took 279 and 245 seconds and their job walls were 291 and 257 seconds. The two maps cover 47 and 48 disjoint files, matching all 95 discovered tests.

The second attempt recorded review-incremental at 129,845 ms and review-candidate at 120,876 ms on shard 1. The brief’s first-attempt values belong to a separate observation. Historical blacksmithMacos weights are 36,100 and 10,400 ms. Live placement consults blacksmithActive run 52972684484 first, with spans of 47,467 and 116,120 ms. Changing the old medians alone would leave those live inputs in control.

## Goals / Non-Goals

Reduce the peak and gap under normal load while preserving deterministic coverage and all historical constraints. Leave .github/workflows/ci.yml, every other workflow, fixture concurrency, CLI behavior and Windows limits unchanged. No new dependency or public configuration is needed.

## Decisions

1. Retain the complete second-attempt sample with run, attempt, original shard membership and milliseconds in calibration.blacksmithMacos. Preserve historical medians and the provenance of the cross-platform active run. Keep all 95 active spans from run 52972684484 for initial placement as required by native-test-scheduling. Use the new sample only to score legal refinements of live darwin/2. Keep the existing 200 s and 240 s placement warnings advisory. The new peak assertion applies to the fixed regression sample. Preserve exact historical inventory replay and deterministic fallback for new files. Verify that the live inventory reaches refinement.
2. Enforce separation of review-incremental.test.mjs and review-candidate.test.mjs throughout live placement and refinement. Existing reviewSuites covers the direct receipts and runtime pair. Keep those exclusions too. Use stable filename and shard-index tie breaks. Evaluate legal moves or swaps against peak and gap without relaxing existing replay ceilings or replacing recorded fixtures.
3. Test the production partition against the fixed sample independently of the weights used to produce it. Reject duplicate, missing and invalid observations. Check reversed input, repeated calls, exactly-once discovery, a new file, existing pairs and the original failing assignment. Keep Windows 12-shard and older macOS tests as controls.

### Independent macOS balance checks

`tests/test-shard.test.mjs` requires the larger shard sum divided by the smaller to be at most 1.005 in both checks. The recorded 89-file replay sums median weights from `blacksmithMacos.weightsMs`. Neither check uses run 53251720752 for its sums.

For the live 95-file layout, `activeCalibration(calibration)["darwin/2"].provisionalMs` in `scripts/shard-weights.json` supplies optional per-file overrides. These take precedence over `spansMs` from run 52972684484 when `scripts/test-shard.mjs` seeds tick weights and selects placement durations. The live balance test applies the same precedence and falls back to `estimateShardFileDuration(file, "darwin", 2)` (imported as `shardDuration`) for missing values. The current calibration has all 95 spans and no provisional overrides.

## Risks / Trade-offs

Per-file spans overlap across workers. The sums are 732,329 and 823,749 ms, so even the ordering of raw totals misidentifies the slower job. Model concurrent execution using the existing fixture worker counts and start ordering. Document assumptions for split suites.

Before scoring the candidate, replay the original assignments from run 53251720752 attempt 2. In `tests/test-shard.test.mjs`, assert both `abs(predicted1Ms - 279000) <= 25000` and `abs(predicted2Ms - 245000) <= 25000`. Fix this 25-second tolerance before evaluating any candidate. Also require the original replay to fail both peak and gap guards. If either residual exceeds the bound or the replay misses either failure, fail the test and stop for evidence. Do not rely on a sub-248-second projection or retune the model to admit the candidate.

The 25-second tolerance is smaller than the original peak’s 31-second excess over 248 seconds, so even the largest permitted underestimate still flags that peak, and the candidate’s sub-248-second projection includes no allowance for this error.

Apply the same model to the revised layout. Reserve the observed 12 seconds of overhead per job and require a projected test peak below 248 seconds and a gap no greater than 20 seconds. Have `tests/test-shard.test.mjs` print both signed baseline residuals in seconds alongside the revised shard predictions, peak and gap. Label them by original shard, using predicted minus observed (1/2 minus 279 s and 2/2 minus 245 s). Positive values indicate overprediction. On baseline failure, print both residuals and mark the candidate projection withheld.

Equal division of the observed 524 seconds of test time still averages 262 seconds. Meeting the target requires reducing contention or idle time. If the replay cannot support that reduction, report the gap and stop for evidence. A projection alone cannot establish CI success.

## Hosted verification

When separately authorized, compare both `blacksmith-6vcpu-macos-latest` jobs (1/2 and 2/2) from the same standard `Verify skills` PR matrix attempt. Normal load requires complete, non-empty step records (`steps != []`) for both jobs, no runner outage or cancellation and no documented unrelated setup, build or infrastructure anomaly. Retain the runner class, five slowest suites per shard, test-step spans and full job walls for baseline and candidate. Compare overhead (job wall minus test-step span, including setup and build) separately against the 12-second baseline.

Missing steps, cancellation, outages or independently evidenced load or infrastructure anomalies invalidate the pair. Record the cause and defer acceptance until a comparable pair is available. A slow result alone does not establish an anomaly. For a valid pair, require both jobs to pass within 260 seconds each and their test spans to differ by at most 20 seconds. Count all overhead in the wall limit and report any failure or flake.

## Rollback

Revert the calibration, placement and guard together if later verification fails. Keep the 300-second guard in force.
