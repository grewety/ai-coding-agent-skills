---
metadata_version: 1
artifact: spec
capability: native-test-scheduling
---
# native-test-scheduling Specification

## Purpose

Define how the test runner schedules isolated native fixtures across processes on
macOS and Windows, keep the default bound safe for deadline-sensitive fixtures,
and require same-runner evidence before any higher concurrency is credited.

## Requirements

### Requirement: Bounded native fixture concurrency

Without a valid concurrency override, the test runner SHALL schedule sharded
native fixture runs with at most the smaller of the platform process limit —
six processes on macOS, eight on Windows, and four on other platforms — and
the available parallelism, and SHALL never schedule fewer than one process.

#### Scenario: Sharded macOS run

- **WHEN** a sharded native run starts on macOS reporting three available CPUs without a concurrency override
- **THEN** the runner schedules at most three concurrent fixture processes
- **AND** every fixture keeps its private home, temporary and Git configuration paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** a sharded native run starts on macOS reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Sharded Windows run

- **WHEN** a sharded native run starts on Windows reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most eight concurrent fixture processes

#### Scenario: Single available CPU

- **WHEN** a sharded native run starts on a host reporting one available CPU
- **THEN** the runner schedules exactly one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL keep `--serial` at one fixture process and unsharded native
runs at the smaller of four processes and available parallelism, ignoring any
environment concurrency override. Configured shard counts, duration estimates,
job ordering and fixture isolation SHALL NOT depend on the concurrency override,
except that effective per-file shards are bounded by effective concurrency.

#### Scenario: Serial inventory

- **WHEN** the selected inventory runs with `--serial`
- **THEN** the runner uses exactly one fixture process
- **AND** an environment concurrency override does not change that

#### Scenario: Unsharded native run

- **WHEN** an unsharded native run starts on a host reporting eight available CPUs
- **THEN** the runner schedules at most four concurrent fixture processes
- **AND** an environment concurrency override does not change that

### Requirement: Bounded concurrency override

The runner SHALL accept an integer environment override for sharded native
fixture concurrency, SHALL bound it to 1 through 32 processes, SHALL ignore
malformed or non-positive values, and SHALL NOT let it override serial or
unsharded paths.

#### Scenario: Valid override

- **WHEN** a sharded native run starts with an override of 6
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Malformed or non-positive override

- **WHEN** a sharded native run starts with a non-numeric, zero, negative or fractional override
- **THEN** the runner ignores the override
- **AND** the computed bound applies

#### Scenario: Excessive override

- **WHEN** a sharded native run starts with an integer override larger than 32
- **THEN** the runner clamps the override to 32 processes

### Requirement: Same-runner performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and
Windows verification jobs for each measured runner class, together with the
five slowest suites, before crediting any performance target for native
scheduling. For a sharded matrix, the measured completion time SHALL include
all required shards for that platform. Material slowdown, new timeouts,
out-of-memory failures or new fixture flakes SHALL be treated as abort
conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes job partitioning or the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a candidate raises the default native concurrency and the same-runner measurement shows new fixture timeouts or no material wall-time reduction
- **THEN** the candidate is not credited and the default bound is retained or the override is lowered

### Requirement: Superseded verification cancellation

The verification workflow SHALL group pull-request runs by workflow and Git ref and cancel superseded runs for that group. Main-push runs SHALL use independent groups per workflow, Git ref and head SHA. Pull-request verification SHALL remain enabled. Native verification SHALL run for main pushes ineligible for the focused route defined by `ci-supply-chain`.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request
- **THEN** the newer run supersedes queued or running verification for that ref
- **AND** verification for distinct refs remains independently scheduled

### Requirement: Independently scheduled delivery-operations suites

The delivery-operations tests SHALL run through three independently scheduled
test files and preserve each existing test and its eligibility to run on
each platform.

#### Scenario: Discover delivery-operations coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes all three delivery-operations suite files
- **AND** each existing test is registered once with its existing platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** the Windows or macOS fixture runner schedules the Briefs or Supervisor suite with capacity for exactly three workers
- **THEN** the suite runs in three worker processes and every test is assigned to exactly one worker
- **AND** a standalone Node test invocation registers every test with its existing guards

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** the runner schedules the Supervisor suite with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using existing per-fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and standalone invocation registers each test with its existing guards

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Supervisor with two through four available CPUs
- **THEN** it uses two workers and assigns each test to exactly one worker
- **AND** Windows and macOS retain four-worker capacity when effective concurrency permits

#### Scenario: Expand Briefs fixture capacity

- **WHEN** the runner schedules Briefs with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using measured fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and standalone invocation registers each test with its existing guards

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Briefs with two through four available CPUs
- **THEN** it uses two workers and assigns each test to exactly one worker

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the runner schedules the remaining delivery-operations suite with capacity for three fixture shards
- **THEN** the suite and its imported workflow tests are distributed across three workers, with each test assigned to exactly one worker
- **AND** standalone invocation registers each test with its existing guards

#### Scenario: Weight delivery-operations fixtures

- **WHEN** the runner distributes Briefs, Supervisor or the remaining delivery-operations fixtures
- **THEN** per-fixture estimates derived from measured test durations guide the distribution

#### Scenario: Exercise forged events after expiry and ledger history

- **WHEN** the Briefs fixture advances past a lease's expiry and the same ledger contains lost-ack recovery, revoke, steal, release, and garbage collection events
- **THEN** a forged active append causes renewal and settlement to report claim loss
- **AND** settlement retires the superseded checkpoint after the conflicting terminal append
- **AND** acquisition detects claim loss after deletion of the recorded history

### Requirement: Independently scheduled PR-fix lineage and Direct-CLI review suites

The PR-fix lineage and Direct-CLI review tests SHALL each run through two
independently scheduled test files and preserve each existing test and its
eligibility to run on each platform.

#### Scenario: Discover the split suite coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes both PR-fix lineage suites and both Direct-CLI review suites
- **AND** each existing test is registered once with its existing platform and opt-in guards

#### Scenario: Expand PR-fix lineage fixture capacity

- **WHEN** the runner has capacity for four fixture workers
- **THEN** each PR-fix lineage suite assigns each test to exactly one of four workers using proportional per-test estimates
- **AND** standalone invocation registers each test with its existing guards

### Requirement: Measured shard file durations

Shard, targeted and full macOS native runs SHALL finish with one JSON timing summary sorted by original filename. Report wall milliseconds from first start to last exit. Use null for missing, unreadable or invalid timings. Preserve the test exit status.

#### Scenario: Select targeted files

- **WHEN** given comma-separated `--files` or repeated `--file`
- **THEN** select discovered basenames or `tests/` paths in caller order, accepting Windows separators
- **AND** reject unknown, duplicate or empty names and mixing with `--shard`
- **AND** `--list` and `--json` inspect without execution

#### Scenario: Report the completed shard

- **WHEN** tests run by shard, targeted selection or with `TEST_SHARD_TIMINGS=1`
- **THEN** `TEST_SHARD_TIMINGS_MS` reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a timing record is incomplete or invalid
- **THEN** report null for that file and retain other timings

#### Scenario: Report full macOS CI timings

- **WHEN** native CI runs unsharded
- **THEN** only macOS sets `TEST_SHARD_TIMINGS=1` for `npm test`

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL assign whole files to the least-loaded eligible shard initially, using fixture estimates for missing platform weights. Every Windows and macOS layout SHALL enforce its named hotspot separations. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before running tests and support listing filenames or JSON without execution.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for a valid total on the same platform and inventory
- **THEN** the lists contain every discovered file exactly once
- **AND** repeated listings are identical

#### Scenario: Separate Windows hotspots

- **WHEN** the current test inventory is partitioned into eight Windows shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery-operations briefs and OpenSpec integration occupy different shards
- **AND** delivery runtime and Task-Guided PR-fix lineage occupy different shards
- **AND** delivery-operations briefs and delivery runtime occupy different shards
- **AND** operator workflow, incremental review, read-only review, and Task-Guided PR-fix lineage occupy four distinct shards
- **AND** a bounded replay balancing pass keeps the eight heaviest files and all named separations fixed

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the current 75-file inventory into six Windows shards
- **THEN** all prior hotspot separations hold, including Protected Finish apart from Delivery Runtime
- **AND** Protected Finish runs apart from Task-Guided PR-fix lineage, Implementer Runtime, and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and OpenSpec Orchestration Core
- **AND** each shard has at most 177 seconds of median-weight summed work and a two-lane peak of at most 90 seconds
- **AND** the highest summed work is at most 1.03 times the lowest
- **AND** Wave 57–59 hosted peak/sum maxima stay within 197,234/394,402, 197,604/394,843, and 186,163/371,190 ms respectively
- **AND** Wave 71 Blacksmith peak/sum maxima stay within 92,000/182,000, 90,000/178,000, and 102,000/195,000 ms respectively
- **AND** a mismatch between the Wave 71 run and ceiling counts raises a descriptive error
- **AND** the eight-shard Windows and both macOS assignments are unchanged

#### Scenario: Separate macOS hotspots

- **WHEN** replaying the four-shard macOS layout
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Direct-CLI review runtime
- **AND** low-touch delivery occupies a different shard from Task-Guided PR-fix lineage

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning the inventory for two Blacksmith macOS shards
- **THEN** Goal-First PR-fix lineage and Task-Guided PR-fix lineage occupy different shards
- **AND** Direct-CLI review receipts and Direct-CLI review runtime occupy different shards
- **AND** Protected Finish and Low-Touch Delivery occupy different shards
- **AND** Delivery Operations and Delivery Operations Supervisor occupy different shards
- **AND** regression tests name all four pairs independently of the scheduler

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying the current inventory in four macOS shards
- **THEN** the Briefs and Supervisor suite files occupy different shards

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor occupy different shards
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime occupy different shards, and low-touch delivery and delivery-operations supervisor occupy different shards
- **AND** the four-shard macOS replay places Direct-CLI review runtime apart from low-touch delivery
- **AND** the four-shard macOS replay places incremental review apart from protected finish
- **AND** regression tests name the cohorts independently of the scheduler's hotspot groups

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** the four-shard macOS replay places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning the current inventory for eight Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places incremental review apart from OpenSpec integration
- **AND** the four-shard macOS replay places incremental review apart from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places incremental review apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places OpenSpec integration apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Task-Guided PR-fix lineage apart from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** partitioning the Windows inventory into eight jobs
- **THEN** Low-Touch Delivery and Operator Workflow occupy different shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 39 native tails

- **WHEN** the current eight Windows jobs are assigned or the four-shard macOS inventory is replayed
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** the four-shard macOS replay assigns the read-only review suite apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying the current macOS test inventory in four shards
- **THEN** the four-shard macOS replay places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** partitioning eight Windows jobs or replaying four macOS shards
- **THEN** Windows places Briefs, incremental review, candidate review, and documentation on four distinct shards
- **AND** Windows places read-only review, Supervisor, and Direct-CLI review receipts on three distinct shards
- **AND** the four-shard macOS replay places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 42 native tails

- **WHEN** partitioning eight Windows jobs for CI or replaying four macOS shards
- **THEN** Windows places protected finish, Supervisor, and incremental review on three distinct shards
- **AND** Windows places low-touch delivery apart from delivery runtime
- **AND** the four-shard macOS replay places operator workflow apart from Direct-CLI review receipts
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 43 native tails

- **WHEN** partitioning eight Windows jobs for CI or replaying four macOS shards
- **THEN** Windows places read-only review apart from Goal-First PR-fix lineage and places integration, Supervisor, and the remaining delivery-operations suite on distinct shards
- **AND** Windows places delivery runtime apart from the remaining delivery-operations suite and Task-Guided lineage apart from documentation
- **AND** the four-shard macOS replay places read-only review apart from Operator Workflow and protected finish apart from low-touch delivery and Task-Guided lineage
- **AND** regression tests assert the named placements independently of the scheduler

### Requirement: Windows agent setup fixture resilience

Windows agent setup fixtures SHALL use bounded retries for transient cleanup locks and missing shim PID witnesses while preserving execution and settlement checks.

#### Scenario: Locked fixture directory

- **WHEN** recursive Windows fixture cleanup encounters a temporary EBUSY, EPERM or ENOTEMPTY
- **THEN** retry within a fixed budget and report a persistent error
- **AND** restore the original PATH before removal, including when removal fails

#### Scenario: Cold shim launch

- **WHEN** the Windows timeout probe returns without a descendant PID witness
- **THEN** retry with a fresh witness path and bounded backoff
- **AND** fail with attempt timing and launch progress if no attempt produces a witness

#### Scenario: Witnessed timeout

- **WHEN** the probe sees a descendant PID witness
- **THEN** require version discovery to report unavailable, elapsed time of at least 5,000 milliseconds and an ESRCH result when checking the PID

### Requirement: Windows Direct-CLI fixture cache preparation

Windows sharded runs that select Direct-CLI fixture consumers SHALL prepare the shared executable in the private template directory before launching workers. Cache publication SHALL expose only a completed executable. The fallback compiler SHALL use a 60-second timeout.

#### Scenario: Prepare the shared executable

- **WHEN** an affected Windows shard starts with an empty fixture cache and pre-warm succeeds
- **THEN** the parent compiles the executable before starting its workers
- **AND** workers copy the completed executable into their own scratch directories

#### Scenario: Populate a missing cache entry

- **WHEN** a caller must compile a missing cached executable
- **THEN** the compiler writes to a unique staging path and the caller atomically renames the completed file
- **AND** a concurrent publication may satisfy a rename failure with EEXIST, EPERM, EACCES or EBUSY when the destination is already a regular file
- **AND** a failed compilation does not publish an executable

#### Scenario: Recover from parent pre-warm failure

- **WHEN** the first parent pre-warm attempt fails
- **THEN** the parent waits 250 milliseconds by default and retries once before starting workers
- **AND** if the retry fails, the parent warns and starts the workers, and fixtures that need the executable compile it in their own scratch directories
- **AND** tests can inject the delay duration and wait callback to verify the retry order

### Requirement: Independently scheduled incremental review fixtures

The fixture runner SHALL preserve incremental review coverage and test guards while assigning tests to weighted fixture shards.

#### Scenario: Split the incremental review fixtures

- **WHEN** the fixture runner schedules incremental review with capacity for three fixture shards
- **THEN** it assigns each test to exactly one of three workers using per-test estimates scaled proportionally to the 56.5-second macOS file span in Wave 37 PR #408 (run `48209622051`)
- **AND** standalone invocation registers every test with its existing guards
- **AND** macOS and Linux fallback replay tests retain their Windows skip guards

### Requirement: Independently scheduled protected finish fixtures

The fixture runner SHALL preserve coverage and platform guards in protected
finish and delivery operations while assigning each test to a single worker
using calibrated per-fixture durations.

#### Scenario: Expand protected finish fixture capacity

- **WHEN** the runner selects either suite in sharded mode
- **THEN** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses one worker at capacity one, two at capacities two through four, and four at capacity five or higher
- **AND** four-worker placement assigns fixtures in descending duration order to the least-loaded worker and uses the resulting worker loads to schedule heavier workers first

#### Scenario: Run either suite directly

- **WHEN** Node runs either suite directly
- **THEN** every fixture registers with its existing guards and assertions

#### Scenario: Schedule the split Protected Finish cases independently

- **WHEN** Protected Finish fixtures are discovered for direct or sharded execution
- **THEN** exact-head and task-child review-proof replay each register as a separate test
- **AND** closure progression and worktree retirement each register as a separate test
- **AND** targeted PR-fix readiness and committed archive replay each register as a separate test
- **AND** all discovered fixtures, including direct-edit custody fixtures, have measured durations
- **AND** every discovered fixture has an estimated duration of at most 65,000 ms, the four-worker estimated peak is at most 130,000 ms, and the heaviest worker is at most 1.05 times the lightest

### Requirement: Independently scheduled OpenSpec integration and low-touch delivery fixtures

The fixture runner SHALL preserve coverage and platform guards while splitting
OpenSpec integration and low-touch delivery among duration-weighted workers.

#### Scenario: Expand integration and low-touch fixture capacity

- **WHEN** the runner has capacity for four fixture workers
- **THEN** each of the two suites assigns each test to exactly one of four workers using proportional per-test estimates
- **AND** standalone invocation registers each test with its existing guards

#### Scenario: Schedule the low-touch candidate and seal cases independently

- **WHEN** the runner selects Low-Touch Delivery
- **THEN** candidate export and the configured-reviewer seal checks register as separate test cases with isolated fixture state
- **AND** four-worker placement uses the case durations and the heaviest estimated worker is at most 1.05 times the lightest
- **AND** standalone invocation executes both cases with their existing assertions

### Requirement: Independently scheduled Operator Workflow fixtures

The fixture runner SHALL preserve Operator Workflow coverage and platform guards while splitting its tests by estimated duration.

#### Scenario: Expand Operator Workflow fixture capacity

- **WHEN** the runner schedules the Operator Workflow suite with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using existing per-fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and Linux retains its low-CPU cap
- **AND** standalone invocation registers each test with its existing guards

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require recorded per-test durations for Briefs, Operator
Workflow, incremental review, both Goal-First and Task-Guided PR-fix lineage,
read-only review, protected finish and delivery operations. Fixture discovery
SHALL isolate its machine-readable result from Node test reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** a scheduling test discovers the fixtures in any of these suites
- **THEN** each fixture name is unique and has its own positive integer duration entry
- **AND** the configured worker estimates account for the complete recorded fixture duration
- **AND** the four estimates for protected finish and delivery operations match their exact greedy placement loads

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent test runs fixture discovery in an evaluation child
- **THEN** the child has no inherited Node test context and emits a framed fixture inventory

### Requirement: Duration-weighted PR-fix lineage fixtures

The fixture scheduler SHALL assign each Goal-First and Task-Guided PR-fix lineage test to one
worker by measured duration when running the suite in sharded mode.

#### Scenario: Schedule the lineage fixtures

- **WHEN** a sharded run selects either lineage suite
- **THEN** Windows and macOS use up to four workers bounded by available fixture concurrency
- **AND** Linux uses at most two workers when it has up to four available CPUs
- **AND** Goal-First readiness, stale-evidence controls, archive replay and mechanical union run as independent fixtures
- **AND** Task-Guided readiness, stale-evidence controls, receipt replay, receipt custody and forged-gate controls run as independent fixtures
- **AND** each fixture retains its assertions and isolation

#### Scenario: Run the suite directly

- **WHEN** Node runs either lineage test file directly
- **THEN** all seven tests in the selected file register and execute

### Requirement: Duration-weighted read-only review fixtures

The fixture runner SHALL preserve all 23 top-level cases and their platform
guards in the read-only review suite and assign them by measured duration.
The empty input, non-object values, leading output, and invalid or duplicate
fields diagnostics SHALL run as independent fixtures.

#### Scenario: Schedule read-only review fixtures

- **WHEN** the sharded fixture runner selects `run-readonly-review.test.mjs`
- **THEN** each top-level fixture runs in exactly one worker
- **AND** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses at most two workers with up to four available CPUs

#### Scenario: Run read-only review fixtures directly

- **WHEN** Node runs `tests/run-readonly-review.test.mjs` directly
- **THEN** all 23 top-level cases register and execute with their existing guards

### Requirement: Deterministic native verification matrix

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system in each
supported matrix. Each job SHALL execute its selected files through the
existing platform fixture scheduler and run the distribution build.
The required `verify` check SHALL require every selected native matrix job
to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes either native route
- **THEN** each operating system covers the full test inventory through the selected matrix
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** an eligible owner event takes the Blacksmith native route
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs the full `npm test` inventory
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2 through 2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/6 through 6/6 with `npm run test:shard`
- **AND** macOS shard timing is enabled

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** the GitHub-hosted fallback takes the native route
- **THEN** `ubuntu-latest` and `macos-latest` each run the full `npm test` inventory in one unsharded job
- **AND** `windows-latest` runs shards 1/8 through 8/8 with `npm run test:shard`
- **AND** macOS timing is enabled

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use hosted per-file spans from Wave 57 PR #492 (run `48479797995`), Wave 58 PR #497 (run `48490642657`), and Wave 59 PR #502 (run `48494840076`)
- **AND** compute each weight in milliseconds as `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying the hosted four-shard macOS layout
- **THEN** apply the same three-run smoothing rule to the hosted macOS file spans
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** partitioning the two macOS jobs or six Windows jobs on the Blacksmith route
- **THEN** use measured per-file spans from that operating system's Blacksmith runner
- **AND** round the median span for each calibrated file up to the nearest 100 ms
- **AND** keep the Wave 57–59 hosted smoothing for the four-shard macOS replay and eight-shard Windows layout

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered file has separate hosted and Blacksmith weights of at least 100 ms for Windows and macOS
- **AND** exact coverage and determinism apply

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.002 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** Goal-First PR-fix lineage and delivery runtime occupy different shards
- **AND** Protected Finish and Delivery Runtime occupy different shards
- **AND** Protected Finish and Delivery Operations Briefs occupy different shards
- **AND** each shard leaves at least 20 percent headroom against 225 seconds in the two-lane whole-file model
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review occupy distinct shards
- **AND** Delivery Operations and Operator Workflow occupy different shards
- **AND** the companion lane on the Delivery Operations shard is at most 140 seconds
- **AND** the companion lane on the Protected Finish shard is at most 145 seconds

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying the four-shard layout against the current macOS inventory
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites are placed first and occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard
- **AND** Protected Finish is explicitly separated from Direct-CLI review runtime
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest while preserving all named hotspot separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** Candidate Review occupies a different shard from Delivery Operations, Supervisor, and Read-Only Review
- **AND** each shard leaves at least eight percent headroom against 160 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS replay estimates

- **WHEN** partitioning the current two-shard Blacksmith macOS inventory
- **THEN** the two PR-fix lineage suites occupy different shards, and the two Direct-CLI review suites occupy different shards
- **AND** Protected Finish and Low-Touch Delivery occupy different shards, and Delivery Operations and its Supervisor suite occupy different shards
- **AND** place those pairs before assigning the other files by estimated load
- **AND** each shard has at most 255 seconds of median-weight summed work and the highest sum is at most 1.005 times the lowest
- **AND** each shard stays at or below 125 seconds in the median-weight two-lane whole-file model
- **AND** each shard stays at or below 270 seconds of summed work and 135 seconds of two-lane peak in each of runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** each shard stays at or below 277.3 seconds of summed work and 139 seconds of two-lane peak in run `48723594760`, whose combined spans require at least 277.238 seconds of work on one shard

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 47, Wave 48, Wave 53–55 and Wave 56–59 hosted baselines, the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the Wave 47 baseline records hosted job ranges of 2m19s–4m42s on Windows and 3m03s–3m43s on macOS
- **AND** the Wave 48 baseline records hosted job ranges of 2m09s–5m09s on Windows and 2m08s–3m43s on macOS
- **AND** the Wave 53 baseline records hosted job ranges of 171–241 seconds on Windows and 104–245 seconds on macOS
- **AND** the Wave 54 baseline records hosted job ranges of 148–253 seconds on Windows and 140–205 seconds on macOS
- **AND** the Wave 55 baseline records hosted job ranges of 175–324 seconds on Windows and 197–255 seconds on macOS
- **AND** Wave 56 PR #487 records hosted job ranges of 151–327 seconds on Windows and 132–221 seconds on macOS
- **AND** Wave 57 PR #491 records hosted job ranges of 181–300 seconds on Windows and 113–230 seconds on macOS
- **AND** Wave 57 PR #492 records hosted job ranges of 166–272 seconds on Windows and 86–240 seconds on macOS
- **AND** Wave 58 PR #497 records hosted job ranges of 158–326 seconds on Windows and 180–282 seconds on macOS
- **AND** Wave 59 PR #502 records hosted job ranges of 139–316 seconds on Windows and 127–261 seconds on macOS
- **AND** the historical eleven-job matrix meets the five-minute target only if all eleven jobs finish below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying the eight Windows shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** the respective two-lane peaks stay at or below 195, 200, and 180 seconds
- **AND** the respective summed work per shard stays at or below 350, 330, and 330 seconds

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying the four macOS shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** the respective two-lane peaks stay at or below 145, 160, and 150 seconds
- **AND** the respective summed work per shard stays at or below 280, 315, and 290 seconds

### Requirement: Blacksmith Windows replay seed validation

The six-shard Windows scheduler SHALL validate every seed before placement.

#### Scenario: Reject conflicting seeds

- **WHEN** a hotspot rule separates two files in a seed group
- **THEN** fail with a descriptive error
