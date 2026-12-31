---
metadata_version: 1
artifact: design
change: wave-train-runner-tick-suite-split-and-300s-blocking-ci-01mb5nwd0nwwc9h9hskx0mkgad
---
# Design

## Context

Run 52960015540 on PR #1279 measured Windows recovery at 326.715 seconds and closeout at 111.326 seconds. Their jobs took 434 and 178 seconds. Custody and base jobs took 299 and 279 seconds. Delivery operations and protected finish shared shard 6/12, which took 299 seconds. Ubuntu took 179 seconds and macOS took 229 and 158 seconds.

## Decisions

### Split by behavior and measure by platform

| Entry under tests/ | Responsibility |
| --- | --- |
| wave-train-runner-tick.test.mjs | Admission, parallel selection, deadlines, patrol, enrollment and host pins |
| wave-train-runner-tick-custody.test.mjs | Guard publication, cold-root contention, locks, process identity, containment and teardown |
| wave-train-runner-tick-closeout.test.mjs | Receipts, interrupted reservations, empty exits, dirty snapshots, owner checks, publication validation, merge restart and settlement |
| wave-train-runner-tick-recovery.test.mjs | Lost effects, history replay, BEHIND updates, cross-fork base fetch and closed-wave evidence |
| wave-train-runner-tick-helpers.mjs | Shared fixture factories, scratch cleanup and case harness without automatic test registration |

Inventory the baseline before moving bodies. Compare names, options, skips and assertion bodies one for one, including 17 direct registrations, 39 literal isolated registrations, both generated settlement variants and the nested portfolio guard subtest. Preserve the fresh-root concurrent first-tick test and all negative security controls. Register once per file with a private case map and pass the owning module URL into the harness. Dispatch each isolated case through that file with `--tick-case`, reject unknown or duplicate names, suppress ordinary registrations in children, strip NODE_TEST_CONTEXT and propagate failures. Retain min(4, availableParallelism) per harness and existing runner caps. Keep mock restoration, unique scratch roots, positive recursive rmSync maxRetries (currently 5) and terminal cleanup errors.

Exercise suites separately and together. Compare baseline and candidate aggregate V8 line, branch and function coverage on comparable hosts without regression. In tests/test-shards.mjs include all four in standalone. Test actual wrapper membership with timings disabled and a small control suite still batched. Verify helper exclusion, serial behavior and once-only discovery on each native matrix.

### Separate active placement from historical replay

Keep the recorded objects for 52749950330 and 52834254255, including refresh 52861165436, intact. Exclude all three split filenames from the historical recordedInventory alongside review-dispatch. Keep the five original promoted names for digest reconstruction. Test exact ordered input, wall arrays, refresh IDs, digest constants, load ceilings and separations using the original inventory and weights.

Use run 52960015540 for placement and candidate prediction. Record shard-ordered job IDs and all 93 spans per OS. Use all 89 non-tick spans directly. Retain superseded tick observations separately. On Windows, estimate each tick at 215 seconds after moving three recovery cases and two custody cases to closeout and reducing companion load. The unchanged base measured 239.904 seconds, so check that assumption on live CI. On macOS, use the measured base of 8,482 ms and estimate custody, closeout and recovery at 5,442, 13,000 and 11,000 ms. Round active tick fallback weights up to 100 ms and preserve the historical tables and hosted minimum. Reject missing, stale or overlapping measurements and estimates.

Place all four ticks on distinct win32/12 shards with light anchors and keep companions of 75 seconds or more apart from ticks. Model file spans longest first on two Windows or three macOS lanes. Check peaks of at most 215 and 205 seconds respectively. Only live CI can establish elapsed job times. Retain the existing tick, Supervisor and preclaim separation. Admit current additions explicitly without manufacturing refresh IDs or treating every refreshed file as mutually exclusive. Preserve historical placement for historical inputs. Test forward and reverse discovery, exact coverage, anchors, current and replay bounds on Windows 6/8/12 and macOS 2/4. Bound modeled parallel worker peaks by measured same-platform file spans. Provisional values cannot cap worker peaks. Keep predictions advisory at 200000/200001 and 240000/240001 ms using measured single-file spans or peak fixture workers. Check candidate success with alerts and failure on corrupt inventory or duration parity.

### Collect timing without changing Ubuntu CI

Run this command on an isolated Linux checkout of the candidate, once per basename.

```sh
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-custody.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-closeout.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-recovery.test.mjs
```

Record successful TEST_SHARD_TIMINGS_MS entries with revision, host and command. Reject null or missing values. Both --json and --list stop before execution. Preserve the macOS-only workflow timing variable and the existing small-batch condition. Linux local observations guide balancing. Verify the live Verify skills (blacksmith-4vcpu-ubuntu-2404) job separately. Windows and macOS shard commands already emit timings. Refresh active placement with actual PR file spans and platform weights with rounded same-platform measurements. Record run, attempt and job IDs. Never substitute whole-job time or residuals for file measurements.

### Enforce the observed ceiling

Update the exact fast command and both workflow test inventories from 17 to 20. Assert length, uniqueness and unconditional inclusion. Keep the native timing environment, numeric shard command, matrix, timeouts, action pins and routing unchanged.

Rename the timing step and update offline VM lookups. Keep the two-minute verify job with only actions: read and environment inputs. Check timing only after successful native Blacksmith PR classification. Preserve aggregate success and skip checks on every route. Validate the configured limit, paginate all attempts, deduplicate by ID and select highest run_attempt per expected name across all 15 jobs. Test partial and aggregate-only reruns, duplicate latest IDs, missing or extra jobs, API errors, malformed timestamps and reversed intervals. For null completed_at refresh all pages five times at three-second intervals, then fail if incomplete.

Compare elapsed milliseconds directly to ciBlacksmithJobMaxSeconds × 1000. Write the peak and all violations to the summary before exiting nonzero. Test 299 and 300 seconds, a one-millisecond excess, 301 seconds, multiple offenders and a lowered synthetic limit. Assert failure reaches the job and no warning-only path survives. Retain no-request tests on fast, push, fallback and failed-classification paths.

## Verification and rollout

Update root guidance only for tick and ceiling checks, scripts guidance for active replay and .github guidance for routing, inventory and enforcement. Consolidate historical calibration prose and keep every named scenario, separation pair and group. Check individual and combined projections before archive.

Run Goal Contract gates and the exact fast command. After separate authorization, capture all 15 successful PR wall durations including setup and build. A job above 270 seconds blocks acceptance even when verify passes. Rebalance companions or subdivide expensive work across the four suites and repeat measurements. Seek renewed scope before adding files or seats. If concurrent Supervisor or test changes land, rebase under authority and recalibrate on the combined head. Repeat gates and independent review after changes and bind final evidence to the exact PR head. Stop for missing evidence or authority. Roll back by reverting the coordinated test, scheduling and workflow changes together under separate approval.
