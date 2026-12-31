---
metadata_version: 1
artifact: design
change: wave-train-runner-tick-suite-split-and-300s-blocking-ci-01mb5nwd0nwwc9h9hskx0mkgad
---
# Design

## Context

PR #1279 run 52962449603 took 293, 297 and 397 seconds on Windows 3/12, 8/12 and 9/12. Closeout took 326.440 seconds alongside 87.549 seconds of read-only review. Its merge-restart case took 315.832 seconds. Recovery took 99.875 seconds. The split moves pinned enrollment to recovery, guard contention to guards, and publication and interrupted grants to settlement.

## Decisions

### Split by behavior and measure by platform

| Entry under tests/ | Responsibility |
| --- | --- |
| wave-train-runner-tick.test.mjs | Admission, parallel selection, deadlines, patrol and host pins |
| wave-train-runner-tick-custody.test.mjs | Guard publication, stale takeover, lock ACLs, containment and teardown |
| wave-train-runner-tick-closeout.test.mjs | Receipts, empty exits, dirty snapshots, owner checks and both generated settlement variants |
| wave-train-runner-tick-recovery.test.mjs | Pinned enrollment, lost effects, history replay, BEHIND updates, cross-fork base fetch and closed-wave evidence |
| wave-train-runner-tick-guards.test.mjs | Cold-root contention, unsafe guards, clock and reboot identity, turnover and release |
| wave-train-runner-tick-settlement.test.mjs | Interrupted grants, publication validation, merge restart and mixed settlement |
| wave-train-runner-tick-helpers.mjs | Shared fixture factories, scratch cleanup and case harness without automatic test registration |

Inventory the baseline before moving bodies. Compare names, options, skips and assertion bodies one for one, including 17 direct registrations, 39 literal isolated registrations, both generated settlement variants and the nested portfolio guard subtest. Preserve the fresh-root concurrent first-tick test and all negative security controls. Register once per file with a private case map and pass the owning module URL into the harness. Dispatch each isolated case through that file with `--tick-case`, reject unknown or duplicate names, suppress ordinary registrations in children, strip NODE_TEST_CONTEXT and propagate failures. Retain min(4, availableParallelism) per harness and existing runner caps. Keep mock restoration, unique scratch roots, positive recursive rmSync maxRetries (currently 5) and terminal cleanup errors.

Exercise suites separately and together. Compare baseline and candidate aggregate V8 line, branch and function coverage on comparable hosts without regression. In tests/test-shards.mjs include all six in standalone. Test actual wrapper membership with timings disabled and a small control suite still batched. Verify helper exclusion, serial behavior and once-only discovery on each native matrix.

### Separate active placement from historical replay

Keep the recorded objects for 52749950330 and 52834254255, including refresh 52861165436, intact. Exclude all five split filenames from the historical recordedInventory alongside review-dispatch. Keep the five original promoted names for digest reconstruction. Test exact ordered input, wall arrays, refresh IDs, digest constants, load ceilings and separations using the original inventory and weights.

Use run 52962449603 for placement and candidate prediction. Record shard-ordered job IDs and all 93 spans per OS. Use all 89 non-tick spans directly. Retain superseded tick observations separately. The six provisional Windows estimates in table order are 155, 135, 90, 150, 150 and 155 seconds. They target reduced contention on four vCPUs. The corresponding macOS estimates are 7.5, 3.5, 5.5, 9, 3.5 and 8 seconds. Round active tick fallback weights up to 100 ms and preserve the historical tables and hosted minimum. Reject missing, stale or overlapping measurements and estimates.

Reserve six distinct win32/12 shards for ticks and exclude any companion at or above 45 seconds. Ten historical anchors exceed that limit. Keep their fixed positions for recorded replays. In live placement separate all Supervisor suites from one another. Keep both Briefs, Low-Touch, Goal-First and integration on distinct shards within that group. Retain the other hotspot pairs. Seed the remaining bins by descending span, place the Protected Finish, Delivery Runtime, Low-Touch and Read-Only Review group before its choices run out and refine their two-lane peak by legal moves and swaps. The 23 heavy files alone require 2,292,480 ms across six bins, so compare tick sums and non-tick lane peaks separately. Model file spans longest first on two Windows or three macOS lanes. Check peaks of at most 215 and 205 seconds respectively. Only live CI can establish elapsed job times. Retain the existing tick, Supervisor and preclaim separation. Admit current additions explicitly without manufacturing refresh IDs or treating every refreshed file as mutually exclusive. Preserve historical placement for historical inputs. Test forward and reverse discovery, exact coverage, anchors, current and replay bounds on Windows 6/8/12 and macOS 2/4. Bound modeled parallel worker peaks by measured same-platform file spans. Provisional values cannot cap worker peaks. Keep predictions advisory at 200000/200001 and 240000/240001 ms using measured single-file spans or peak fixture workers. Check candidate success with alerts and failure on corrupt inventory or duration parity.

### Collect timing without changing Ubuntu CI

Run this command on an isolated Linux checkout of the candidate, once per basename.

```sh
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-custody.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-closeout.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-recovery.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-guards.test.mjs
TEST_SHARD_TIMINGS=1 node scripts/test-shard.mjs --file tests/wave-train-runner-tick-settlement.test.mjs
```

Record successful TEST_SHARD_TIMINGS_MS entries with revision, host and command. Reject null or missing values. Both --json and --list stop before execution. Preserve the macOS-only workflow timing variable and the existing small-batch condition. Linux local observations guide balancing. Verify the live Verify skills (blacksmith-4vcpu-ubuntu-2404) job separately. Windows and macOS shard commands already emit timings. Refresh active placement with actual PR file spans and platform weights with rounded same-platform measurements. Record run, attempt and job IDs. Never substitute whole-job time or residuals for file measurements.

### Enforce the observed ceiling

Update the exact fast command and both workflow test inventories to 22 suites. Assert length, uniqueness and unconditional inclusion. Keep the native timing environment, numeric shard command, matrix, timeouts, action pins and routing unchanged.

Rename the timing step and update offline VM lookups. Keep the two-minute verify job with only actions: read and environment inputs. Check timing only after successful native Blacksmith PR classification. Preserve aggregate success and skip checks on every route. Validate the configured limit, paginate all attempts, deduplicate by ID and select highest run_attempt per expected name across all 15 jobs. Test partial and aggregate-only reruns, duplicate latest IDs, missing or extra jobs, API errors, malformed timestamps and reversed intervals. For null completed_at refresh all pages five times at three-second intervals, then fail if incomplete.

Compare elapsed milliseconds directly to ciBlacksmithJobMaxSeconds × 1000. Write the peak and all violations to the summary before exiting nonzero. Test 299 and 300 seconds, a one-millisecond excess, 301 seconds, multiple offenders and a lowered synthetic limit. Assert failure reaches the job and no warning-only path survives. Retain no-request tests on fast, push, fallback and failed-classification paths.

## Verification and rollout

Update root guidance only for tick and ceiling checks, scripts guidance for active replay and .github guidance for routing, inventory and enforcement. Consolidate historical calibration prose and keep every named scenario, separation pair and group. Check individual and combined projections before archive.

Run Goal Contract gates and the exact fast command. After separate authorization, capture all 15 successful PR wall durations including setup and build. A job above 270 seconds blocks acceptance even when verify passes. Rebalance companions or subdivide expensive work across the six suites and repeat measurements. Seek renewed scope before adding files or seats. If concurrent Supervisor or test changes land, rebase under authority and recalibrate on the combined head. Repeat gates and independent review after changes and bind final evidence to the exact PR head. Stop for missing evidence or authority. Roll back by reverting the coordinated test, scheduling and workflow changes together under separate approval.
