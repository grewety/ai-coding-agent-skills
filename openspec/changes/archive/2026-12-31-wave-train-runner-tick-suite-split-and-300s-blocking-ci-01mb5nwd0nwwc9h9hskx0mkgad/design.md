---
metadata_version: 1
artifact: design
change: wave-train-runner-tick-suite-split-and-300s-blocking-ci-01mb5nwd0nwwc9h9hskx0mkgad
---
# Design

## Context

PR #1279 run 52969270117 measured 279.833 seconds for the four sequential settlement ticks and 302 seconds for Windows 1/12. Run the two halves concurrently in independent child processes. Each owns its repository, policy, host, registry and reservations. The first records policy, mutates the pipeline and loses the merge acknowledgement. The second publishes and reproduces the lost acknowledgement directly before checking that a retry waits for CI on the integrated commit and settles exactly once.

## Decisions

### Split by behavior and measure by platform

| Entry under tests/ | Responsibility |
| --- | --- |
| wave-train-runner-tick.test.mjs | Admission, parallel selection, deadlines, patrol and host pins |
| wave-train-runner-tick-custody.test.mjs | Guard publication, stale takeover, lock ACLs, containment and teardown |
| wave-train-runner-tick-closeout.test.mjs | Receipts, empty exits, dirty snapshots, owner checks, interrupted grants, publication validation, mixed settlement and both generated variants |
| wave-train-runner-tick-recovery.test.mjs | Pinned enrollment, lost effects, history replay, BEHIND updates, cross-fork base fetch and closed-wave evidence |
| wave-train-runner-tick-guards.test.mjs | Cold-root contention, unsafe guards, clock and reboot identity, turnover and release |
| wave-train-runner-tick-settlement.test.mjs | Concurrent lost-merge and exact integrated CI cases |
| wave-train-runner-tick-helpers.mjs | Shared fixture factories, verified absent PIDs, scratch cleanup and case harness without automatic test registration |

Retain the baseline assertions, options and platform guards. Splitting one settlement case into two gives 17 direct registrations, 40 literal isolated registrations, both generated settlement variants and the nested portfolio guard subtest. Preserve the fresh-root concurrent first-tick test and all negative security controls. Register once per file with a private case map and pass the owning module URL into the harness. Dispatch each isolated case through that file with `--tick-case`, reject unknown or duplicate names, suppress ordinary registrations in children, strip NODE_TEST_CONTEXT and propagate failures. Retain min(4, availableParallelism) per harness and existing runner caps. Keep mock restoration, unique scratch roots, positive recursive rmSync maxRetries (currently 5) and terminal cleanup errors.

For dead-owner fixtures, use signal zero and require ESRCH. On Windows probe odd candidates starting at 2,147,483,645 and decrement by four. On POSIX verify the PID of a successfully exited child. Retry live or inaccessible candidates up to 32 attempts, then fail.

Exercise suites separately and together. Compare baseline and candidate aggregate V8 line, branch and function coverage on comparable hosts without regression. In tests/test-shards.mjs include all six in standalone. Test actual wrapper membership with timings disabled and a small control suite still batched. Verify helper exclusion, serial behavior and once-only discovery on each native matrix.

### Separate active placement from historical replay

Keep the recorded objects for 52749950330 and 52834254255, including refresh 52861165436, intact. Exclude all five split filenames from the historical recordedInventory alongside review-dispatch. Keep the five original promoted names for digest reconstruction. Test exact ordered input, wall arrays, refresh IDs, digest constants, load ceilings and separations using the original inventory and weights.

Use PR #1279 run 52972684484, attempt 1 at e34c6ed0, for placement and candidate prediction. Record all 15 job IDs and 95 measured spans per native OS. Round the active Windows and macOS tick fallback weights up to 100 ms. Preserve hosted smoothing and historical tables. Reject missing, stale or overlapping measurements and estimates.

Reserve six distinct win32/12 shards. Exclude companions of 45 seconds or more and keep settlement companion spans below 15 seconds combined. Compare sums across the other five tick shards. Separate Supervisor suites from each other and keep both Briefs, Low-Touch, Goal-First and integration apart. Give Protected Finish, Candidate Review and Goal-First distinct shards. Separate Task-Guided, Protected Finish and Portfolio. On this exact inventory, seed the 25 files of at least 45 seconds outside the tick suites in six groups. Recheck all separations during placement. Keep Delivery Operations on 8/12 with 380–395 seconds of summed work and a peak of at most 200 seconds. Target 390–415 seconds of work and peaks of at most 210 seconds on 9/12 and 10/12, with Task-Guided on 10/12. Keep 7/12, 11/12 and 12/12 between 430 and 445 seconds of work each. For other inventories, seed free bins by descending span, prioritize the review and finish groups and refine two-lane peaks by legal moves and swaps.

Model file spans longest first on two Windows or three macOS lanes. The six non-tick shards carry 2,515,427 ms. The measured macOS inventory requires at least 224,067 ms on one of six lanes. Check overall Windows and macOS peaks against 226 and 225 seconds respectively. Only live CI can establish elapsed job times. Retain the existing tick, Supervisor and preclaim separation. Admit current additions explicitly without manufacturing refresh IDs or treating every refreshed file as mutually exclusive. Preserve historical placement for historical inputs. Test forward and reverse discovery, exact coverage, anchors, current and replay bounds on Windows 6/8/12 and macOS 2/4. Bound modeled parallel worker peaks by measured same-platform file spans. Provisional values cannot cap worker peaks. Keep predictions advisory at 200000/200001 and 240000/240001 ms using measured single-file spans or peak fixture workers. Check candidate success with alerts and failure on corrupt inventory or duration parity.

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
