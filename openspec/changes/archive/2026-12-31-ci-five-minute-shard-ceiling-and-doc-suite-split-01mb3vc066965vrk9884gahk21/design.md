---
metadata_version: 1
artifact: design
change: ci-five-minute-shard-ceiling-and-doc-suite-split-01mb3vc066965vrk9884gahk21
---
# Design

## Context

The planning base is main at 39adfd3a7837d330a388e6ccad1755941a3ba8c4. It includes #1243 via #1249 and #1244 via #1247. The measured file spans in run 52749950330 may overlap. The 1,018-second Windows 3/12 observation includes setup, tests and build. Only the jobs API can establish elapsed job time for a new run.

## Goals / Non-Goals

Preserve fast and full coverage, portable fixture isolation, historical replay and the existing aggregate truth table. Detect slow suites before submission and report complete job durations on eligible PRs. Keep benchmark actions, production packages, native capacity and Windows ACL checks intact.

## Decisions

### Baseline replay and advisory thresholds

Use the largest individual suite prediction on each shard to expose work that redistribution alone cannot fix. This measure excludes contention, successive files, setup and build. Summing overlapping spans overcounts parallel work. Dividing a measured elapsed span by worker count would credit concurrency twice.

Replay performed in memory at the base above with Node 26.15.1. Use discoverTestFiles() from tests/test-shards.mjs and partitionTestFiles(files, total, platform) from scripts/test-shard.mjs. For win32/12 use capacity 4 and darwin/2 capacity 6. Repeat with reversed inputs. Both yielded the same ordered partitions of 84 files per OS.

For each file call shardedFixtureJobs([file], platform, capacity). For one job use calibration.blacksmithRun52749950330[layout].spansMs[file] from scripts/shard-weights.json. For multiple jobs take the maximum duration across the effective workers, using matching fixture-shards.json estimates or the runner's recorded-total/count fallback. Reject missing or unusable inputs. Take the maximum across files per shard. Ubuntu has no corresponding file calibration and remains subject to observed timing. Keep placement weights separate from this diagnostic.

| Layout | Shard maxima in order, ms |
| --- | --- |
| Windows 1–6 | 360966, 34112, 811810, 488254, 406921, 511239 |
| Windows 7–12 | 496752, 286276, 504762, 151843, 48546, 55744 |
| macOS 1–2 | 511239, 496752 |

**Baseline diagnostics.** ciBlacksmithWallWarnMs = 200000 and ciBlacksmithWallMaxMs = 240000 flag Windows 1, 3–9 and both macOS shards. Besides bundled documentation and Supervisor, the Supervisor runner, recovery, preclaim, boundary, evaluation and lifecycle suites exceed the proposed limit. The shared worker calibration drives both macOS predictions, exceeding the maximum by 271239 and 256752 ms. For comparison the largest measured file spans on those macOS partitions are 120699 and 68413 ms, leaving 119301 and 171587 ms against 240000. These are different measurements. Historical macOS job times were 359 and 265 seconds. No live margin is established.

Report platform, shard, suite, input source and peak in check:candidate JSON. At or below 200000 ms emit no timing alert. Above 200000 through 240000 ms report a headroom warning. Above 240000 ms report a higher-severity advisory. Use headroomAlerts or warnings, never failures for elapsed time. Assert ok: true and exit zero on otherwise clean fixtures at both boundaries and one millisecond above each. Keep stale inventory, missing calibration and fixture parity errors blocking.

For implementation, record post-#1252 run 52834254255 in scripts/shard-weights.json with per-platform provenance. Refresh active placement and single-worker prediction inputs from its measured file spans, keeping the baseline replay reproducible. Repeat with this PR's own live measurements before final review. The operator reports Windows 10/12 at 387 seconds and 2/12 at 306 seconds. A follow-up brief owns bringing both under 270 seconds and making the 300-second threshold blocking.

### Preserve scheduling and coverage

Move the actual bodies of docs-site, openspec-policy-context, wave-train-watchdog, wave-train-runner-derivation and wave-train-runner-tick from .mjs to .test.mjs under tests. Remove only their five imports from documentation.test.mjs. Wrappers hide sourceDuration and mutation guards. Add explicit standalone membership in tests/test-shards.mjs and prove isolation with timings off even at low CPU. Compare registered tests before and after. Keep the original twelve fast entries and add all five unconditionally. Pin the exact 17-file command and update .github/AGENTS.md.

Seed each new file with a clearly provisional estimate of at least 100 ms per active table. Retire the bundled weight from active placement, retaining immutable historical data. Keep reverse-order determinism, disjoint complete partitions, anchors, separation, replay bounds and fixture parity. Refresh documentation and all affected weights from this PR's own authorized Blacksmith measurements before final review. Never infer measured entries from job residuals.

Only a post-unbundling live Blacksmith job containing delivery-operations-supervisor.test.mjs above 240 seconds triggers its split. Exactly 240 seconds or another slow shard alone does not qualify. Retain the original suite and move core fixtures to delivery-operations-supervisor-core.test.mjs. Synchronize expectedWorkerCounts in fixture-duration-parity.mjs, both fixture manifests, deliveryOperationsSuites, shardCounts, lowCpuLinuxSuites, PORTABLE_TEST_FILES, inheritPath and standalone. Check registrations, worker sums, missing entries, wrong counts, native scheduling and workflow inventories. Other duration overruns remain advisory.

### Required check

Read ciBlacksmithJobMaxSeconds from scripts/limits.json inside a separate classify try/catch. Emit only a validated integer string or empty output on failed checkout, missing file or invalid data. Preserve route selection. Pin 300 in tests. Keep verify on always() with its existing dependency checks, two-minute timeout and only job-level actions: read. Retain workflow contents: read. Gate timing exactly on CLASSIFY_RESULT === "success", EVENT_NAME === "pull_request", FAST_PATH === "false" and USE_BLACKSMITH === "true". Skip before validating limits or fetching elsewhere. Reject noncanonical or out-of-range integers outside 1..300 on the eligible path.

Pass `CLASSIFY_RESULT: ${{ needs.classify.result }}`, GH_TOKEN from github.token, EVENT_NAME, USE_BLACKSMITH, FAST_PATH, CI_BLACKSMITH_JOB_MAX_SECONDS, RUN_ID from github.run_id, REPOSITORY from github.repository and `MATRIX: ${{ needs.classify.outputs.matrix }}` via env. Keep credentials confined to the API step. Parse MATRIX.include, require 15 unique fixed rows and build exact names `Verify skills (${label})`, preserving nested parentheses. In offline tests compare against parseDocument(BLACKSMITH_MATRIX).toJS() including OS, index, total and label.

Fetch authenticated GitHub API pages at /repos/{repository}/actions/runs/{run_id}/jobs?filter=all&per_page=100 with ascending page numbers until exhausted. Fail closed on HTTP, pagination or schema errors. Deduplicate by job.id across pages first. Select all matrix names including unexpected ones, ignoring classify, focused verification, verify and Proof. Group by full name, keep the maximum numeric run_attempt per name and reject multiple distinct IDs at that attempt. Require exact set equality before timing. A global latest attempt would drop untouched shards.

If any selected completed_at is null, wait three seconds and refetch all pages, rebuilding selection up to five times after the first read. Bound requests within the job timeout. Never substitute an older completion. Reject absent, invalid, still-null or reversed timestamps. Compare completed_at minus started_at in milliseconds directly to seconds times 1000. For each valid breach emit a warning and include the job name, attempt, elapsed seconds and limit in GITHUB_STEP_SUMMARY. Report the checked job count and maximum even when all are within target. Duration alone leaves verify successful. Invalid configuration, HTTP or schema errors, missing or extra shards, duplicate winners and unusable timestamps fail with distinct diagnostics. Keep native timeout at `${{ needs.classify.outputs.use_blacksmith == 'true' && 15 || 40 }}` with no new uses steps. Hosted Ubuntu, unsharded macOS and eight Windows shards retain 40 minutes.

## Risks / Trade-offs

Keep `npm run test:shard -- --shard ${{ matrix.shard }}/${{ matrix.total_shards }}` unchanged in verify-native and retain its exact assertion in tests/publishing.test.mjs. Only the new verify timing script must contain zero expression interpolation under run. Update the publishing permission loop and checkVerifyPermissions in tests/ci-supply-chain.test.mjs to expect exactly { actions: read } for verify and undefined job permissions everywhere else in ci.yml.

Inject fetch and timers only into the VM running the real workflow script in tests/ci-supply-chain.test.mjs. Assert the CLASSIFY_RESULT binding and verify that failed, cancelled, skipped or missing classification results make no API request. Cover permissions and env, checkout fallback, bad thresholds, all skips, 299/300/301 seconds, invalid timestamps, in-progress aggregate, page overlap, latest duplicates, extra and missing shards, 14 carried jobs plus one rerun, verify-only reruns, eventual completion and exhaustion. Assert that 299 and 300 seconds produce no warning and 301 seconds warns without failure. Check HTTP and schema errors and inventory diagnostics separately. Acceptance requires green Verify skills jobs across the matrix, advisory output and refreshed weights.
