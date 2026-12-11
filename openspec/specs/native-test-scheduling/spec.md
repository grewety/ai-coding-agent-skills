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

Without a valid override, sharded native runs SHALL cap fixture concurrency at
available parallelism or the platform limit, whichever is lower. The limits are
six on macOS, eight on Windows, and four elsewhere, with a minimum of one process.

#### Scenario: Sharded macOS run

- **WHEN** a sharded run starts on macOS with three available CPUs and no override
- **THEN** the runner runs up to three fixture processes concurrently
- **AND** each fixture keeps private home, temp and Git config paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** a sharded run starts on macOS with eight available CPUs and no override
- **THEN** the runner runs up to six fixture processes concurrently

#### Scenario: Sharded Windows run

- **WHEN** a sharded run starts on Windows with eight available CPUs and no override
- **THEN** the runner runs up to eight fixture processes concurrently

#### Scenario: Single available CPU

- **WHEN** a sharded run starts with one available CPU
- **THEN** the runner uses exactly one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL use one fixture process for `--serial` and cap unsharded native
runs at four processes or available parallelism, whichever is lower. Both SHALL
ignore the environment override. Configured shard counts, duration estimates,
job ordering and fixture isolation SHALL NOT depend on the override, except
that effective concurrency bounds effective per-file shards.

#### Scenario: Serial inventory

- **WHEN** the inventory runs with `--serial`
- **THEN** the runner uses exactly one fixture process
- **AND** the environment override has no effect

#### Scenario: Unsharded native run

- **WHEN** an unsharded run starts on a host with eight available CPUs
- **THEN** the runner runs up to four fixture processes concurrently
- **AND** the environment override has no effect

### Requirement: Bounded concurrency override

For sharded native runs, the runner SHALL accept integer environment overrides,
bound them to 1 through 32 processes, and ignore malformed or non-positive
values. Overrides SHALL NOT affect serial or unsharded paths.

#### Scenario: Valid override

- **WHEN** a sharded run receives override 6
- **THEN** the runner runs up to six fixture processes concurrently

#### Scenario: Malformed or non-positive override

- **WHEN** a sharded run receives a non-numeric, zero, negative or fractional override
- **THEN** the runner ignores the override and applies the computed bound

#### Scenario: Excessive override

- **WHEN** a sharded run receives an integer override above 32
- **THEN** the runner caps it at 32 processes

### Requirement: Same-runner performance evidence

Before crediting a native scheduling target, the project SHALL retain baseline
and candidate wall timings for macOS and Windows verification by measured
runner class and list the five slowest suites. Sharded completion times SHALL
cover every required platform shard. The project SHALL abort the candidate on
material slowdown, new timeouts, out-of-memory failures or new fixture flakes.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes job partitioning or the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a higher default native concurrency yields new fixture timeouts or no material wall-time gain on the same runner
- **THEN** reject credit and retain the default bound or lower the override

### Requirement: Superseded verification cancellation

Verification SHALL group pull-request runs by workflow and Git ref, cancel
superseded runs in each group, and remain enabled for pull requests. Main pushes
SHALL group independently by workflow, Git ref and head SHA, and SHALL run native
verification when ineligible for the `ci-supply-chain` focused route.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request
- **THEN** the new run supersedes queued or running verification for that ref
- **AND** distinct refs remain independently scheduled

### Requirement: Independently scheduled delivery-operations suites

Delivery-operations tests SHALL retain all tests and platform eligibility
across three independently scheduled files.

#### Scenario: Discover delivery-operations coverage

- **WHEN** CI discovers and assigns the native test inventory
- **THEN** it includes all three delivery-operations suite files
- **AND** each test registers once with its existing platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** the Windows or macOS runner schedules the Briefs or Supervisor suite with capacity for exactly three workers
- **THEN** each test runs in exactly one of three worker processes
- **AND** a direct Node invocation registers all tests with existing guards

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** Supervisor has four available workers
- **THEN** the runner assigns each test once across four workers by existing fixture estimates
- **AND** native runs cap workers at effective fixture concurrency and direct invocation registers all tests with existing guards

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Supervisor with two through four available CPUs
- **THEN** two workers run all tests, with one assignment per test
- **AND** Windows and macOS retain four-worker capacity within effective concurrency

#### Scenario: Expand Briefs fixture capacity

- **WHEN** Briefs has four available workers
- **THEN** the runner assigns each test once across four workers by measured fixture estimates
- **AND** native runs cap workers at effective fixture concurrency and direct invocation registers all tests with existing guards

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Briefs with two through four available CPUs
- **THEN** two workers run all tests, with one assignment per test

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the runner schedules the remaining delivery-operations suite with three available shards
- **THEN** assign each suite test and imported workflow test once across three workers
- **AND** direct invocation registers all tests with existing guards

#### Scenario: Weight delivery-operations fixtures

- **WHEN** the runner distributes Briefs, Supervisor or remaining delivery-operations fixtures
- **THEN** distribute fixtures by estimates based on measured test durations

#### Scenario: Exercise forged events after expiry and ledger history

- **WHEN** the Briefs fixture passes lease expiry on a ledger with lost-ack recovery, revoke, steal, release, and garbage collection events
- **THEN** a forged active append causes renewal and settlement to report claim loss
- **AND** settlement retires the superseded checkpoint after the conflicting terminal append
- **AND** acquisition detects claim loss after deletion of the recorded history

### Requirement: Independently scheduled PR-fix lineage and Direct-CLI review suites

PR-fix lineage and Direct-CLI review SHALL each retain all tests and platform
eligibility across two independently scheduled files.

#### Scenario: Discover the split suite coverage

- **WHEN** CI discovers and assigns the native test inventory
- **THEN** it includes both PR-fix lineage suites and both Direct-CLI review suites
- **AND** each test registers once with its existing platform and opt-in guards

#### Scenario: Expand PR-fix lineage fixture capacity

- **WHEN** four fixture workers are available
- **THEN** each PR-fix lineage suite assigns each test once across four workers by proportional per-test estimates
- **AND** direct invocation registers all tests with existing guards

### Requirement: Measured shard file durations

Shard, targeted and full macOS CI runs SHALL emit one final JSON summary sorted
by original filename, reporting wall milliseconds from first start to last exit
or null for missing, unreadable or invalid timings. The runner SHALL preserve
the test exit status.

#### Scenario: Select targeted files

- **WHEN** given comma-separated `--files` or repeated `--file`
- **THEN** select discovered basenames or `tests/` paths in caller order, accepting Windows separators and optional `./` before `tests/`
- **AND** reject unknown, duplicate, empty or traversal names and mixing with `--shard`
- **AND** `--list` and `--json` inspect without execution

#### Scenario: Report the completed shard

- **WHEN** tests run via shard, targeted selection or `TEST_SHARD_TIMINGS=1`
- **THEN** `TEST_SHARD_TIMINGS_MS` reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a timing record is incomplete or invalid
- **THEN** report null for that file and keep other timings
- **AND** the runner returns the test exit status

#### Scenario: Report full macOS CI timings

- **WHEN** native CI runs unsharded
- **THEN** only macOS sets `TEST_SHARD_TIMINGS=1` for `npm test` and emits the final `TEST_SHARD_TIMINGS_MS` summary

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The command SHALL start by placing each whole file on the least-loaded eligible
shard and estimate missing weights from fixtures. Windows and macOS SHALL enforce
named separations. Shards SHALL be deterministic, disjoint and nonempty. The
command SHALL reject invalid selections before execution and list files or JSON
without executing tests. Regression tests SHALL verify named hotspot placements
independently of the scheduler.

#### Scenario: Inspect weighted shards

- **WHEN** listing every shard for a valid total, platform and inventory
- **THEN** each discovered file occurs exactly once
- **AND** repeated listings are identical

#### Scenario: Separate Windows hotspots

- **WHEN** partitioning eight Windows shards
- **THEN** both PR-fix lineage suites run apart
- **AND** both Direct-CLI review suites run apart
- **AND** delivery-operations briefs and OpenSpec integration run apart
- **AND** delivery runtime and Task-Guided PR-fix lineage run apart
- **AND** delivery-operations briefs and delivery runtime run apart
- **AND** operator workflow, incremental review, read-only review and Task-Guided PR-fix lineage use distinct shards
- **AND** bounded replay preserves all separations and the eight heaviest placements

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the 75-file Blacksmith Windows inventory
- **THEN** existing separations hold
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided lineage, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps in ms are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps in ms are 92000/182000, 90000/178000 and 102000/195000
- **AND** mismatched Wave 71 run and ceiling counts fail descriptively
- **AND** Windows 8-shard and both macOS layouts match baseline
- **AND** Task-Guided lineage and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation run outside shard 4
- **AND** Candidate Check and Gate Capture use shards 1–3, apart from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** `evidence-retention.test.mjs` runs on shard 1/6, Task-Guided PR-fix Lineage and `openspec-delivery.test.mjs` on 2/6, and `test-shard.test.mjs` on 5/6
- **AND** Direct-CLI review receipts run on shard 1/6
- **AND** shards 4 and 6 cap sum/peak at 175.5 s/88.5 s and 101% of each metric's six-shard mean, six-shard median and maximum of the other four shards
- **AND** shard 6 also caps sum/peak at 171.8 s/85.9 s

#### Scenario: Separate macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** both PR-fix lineage suites run apart
- **AND** both Direct-CLI review suites run apart
- **AND** delivery runtime runs apart from Direct-CLI review runtime
- **AND** low-touch delivery runs apart from Task-Guided PR-fix lineage

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning two Blacksmith macOS shards
- **THEN** Goal-First PR-fix lineage and Task-Guided PR-fix lineage run apart
- **AND** Direct-CLI review receipts and Direct-CLI review runtime run apart
- **AND** Protected Finish and Low-Touch Delivery run apart
- **AND** Delivery Operations and Delivery Operations Supervisor run apart

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** Briefs and Supervisor run apart

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is invalid or out of bounds
- **THEN** exit nonzero before tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows uses distinct shards for Briefs, Direct-CLI review receipts and Delivery Operations, and keeps Delivery Runtime apart from Supervisor
- **AND** Windows separates Briefs from Direct-CLI review runtime and Low-Touch Delivery from Supervisor
- **AND** macOS separates Direct-CLI review runtime from low-touch delivery
- **AND** macOS separates incremental review from protected finish

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates delivery-operations briefs from Task-Guided PR-fix lineage and gate capture
- **AND** macOS separates incremental review from low-touch delivery and delivery-operations briefs

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning eight Windows shards
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts use three distinct shards

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates incremental review from OpenSpec integration
- **AND** macOS separates incremental review from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates incremental review from Direct-CLI review receipts
- **AND** macOS separates Goal-First PR-fix lineage from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates OpenSpec integration from Direct-CLI review receipts
- **AND** macOS separates Task-Guided PR-fix lineage from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** partitioning eight Windows shards
- **THEN** Low-Touch Delivery and Operator Workflow run apart

#### Scenario: Separate the Wave 39 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates Low-Touch Delivery from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** macOS separates read-only review from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying four macOS shards
- **THEN** macOS separates Low-Touch Delivery from Operator Workflow, protected finish from Direct-CLI review receipts, and Task-Guided PR-fix lineage from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows assigns Briefs, incremental review, candidate review, and documentation to four distinct shards
- **AND** Windows assigns read-only review, Supervisor, and Direct-CLI review receipts to three distinct shards
- **AND** macOS places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards

#### Scenario: Separate the Wave 42 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows assigns protected finish, Supervisor, and incremental review to three distinct shards
- **AND** Windows separates low-touch delivery from delivery runtime
- **AND** macOS separates operator workflow from Direct-CLI review receipts

#### Scenario: Separate the Wave 43 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates read-only review from Goal-First PR-fix lineage and gives integration, Supervisor and the remaining delivery-operations suite distinct shards
- **AND** Windows separates delivery runtime from the remaining delivery-operations suite and Task-Guided lineage from documentation
- **AND** macOS separates read-only review from Operator Workflow and protected finish from low-touch delivery and Task-Guided lineage

### Requirement: Windows agent setup fixture resilience

Windows agent setup fixtures SHALL retry transient cleanup locks and missing
shim PID witnesses within bounds, retaining execution and settlement checks.

#### Scenario: Locked fixture directory

- **WHEN** recursive Windows fixture cleanup hits transient EBUSY, EPERM or ENOTEMPTY
- **THEN** retry within a fixed budget and report persistent errors
- **AND** restore the original PATH before removal even if removal fails

#### Scenario: Cold shim launch

- **WHEN** the Windows timeout probe returns without a descendant PID witness
- **THEN** retry with a fresh witness path and bounded backoff
- **AND** fail with attempt timing and launch progress if no witness appears

#### Scenario: Witnessed timeout

- **WHEN** the probe sees a descendant PID witness
- **THEN** require version discovery to report unavailable, at least 5,000 milliseconds elapsed, and ESRCH on PID check

### Requirement: Windows Direct-CLI fixture cache preparation

Windows shards selecting Direct-CLI fixture consumers SHALL prepare the shared
executable in the private template directory before starting workers. Cache
publication SHALL expose only completed executables. The fallback compiler
SHALL time out at 60 seconds.

#### Scenario: Prepare the shared executable

- **WHEN** an affected Windows shard starts with an empty cache and pre-warm succeeds
- **THEN** the parent compiles the executable before worker launch
- **AND** workers copy the completed executable to private scratch directories

#### Scenario: Populate a missing cache entry

- **WHEN** a caller must compile a missing cached executable
- **THEN** the compiler writes to a unique staging path and the caller atomically renames the completed file
- **AND** a concurrent publisher can satisfy an EEXIST, EPERM, EACCES or EBUSY rename failure if the destination is already a regular file
- **AND** a failed compilation does not publish an executable

#### Scenario: Recover from parent pre-warm failure

- **WHEN** the parent's first pre-warm fails
- **THEN** the parent waits 250 milliseconds by default and retries once before launch
- **AND** if retry fails, the parent warns and starts workers, and fixtures needing the executable compile it in their own scratch directories
- **AND** tests can inject the delay and wait callback to verify retry order

### Requirement: Independently scheduled incremental review fixtures

The runner SHALL assign incremental review tests to weighted shards and keep
coverage and test guards.

#### Scenario: Split the incremental review fixtures

- **WHEN** the runner schedules incremental review with three available shards
- **THEN** it assigns each test once across three workers by per-test estimates scaled proportionally to the 56.5-second Wave 37 PR #408 macOS file span (run `48209622051`)
- **AND** direct invocation registers all tests with existing guards
- **AND** macOS and Linux fallback replay tests retain their Windows skip guards

### Requirement: Independently scheduled protected finish fixtures

The runner SHALL assign each protected finish and delivery operations test to
one worker by calibrated duration and preserve coverage and platform guards.

#### Scenario: Expand protected finish fixture capacity

- **WHEN** sharded mode selects either suite
- **THEN** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses one worker at capacity one, two at two through four, and four at five or more
- **AND** four-worker placement assigns longest fixtures first to the least-loaded worker, then schedules the heaviest workers first

#### Scenario: Run either suite directly

- **WHEN** Node runs either suite directly
- **THEN** all fixtures register with existing guards and assertions

#### Scenario: Schedule the split Protected Finish cases independently

- **WHEN** discovering Protected Finish fixtures for direct or sharded runs
- **THEN** exact-head and task-child review-proof replay register separately
- **AND** closure progression and worktree retirement register separately
- **AND** targeted PR-fix readiness and committed archive replay register separately
- **AND** all discovered fixtures, including direct-edit custody, have measured durations
- **AND** estimates cap each discovered fixture at 65,000 ms and the four-worker peak at 130,000 ms, with heaviest worker at most 1.05 times the lightest

### Requirement: Independently scheduled OpenSpec integration and low-touch delivery fixtures

The runner SHALL split OpenSpec integration and low-touch delivery by duration
while preserving coverage and platform guards.

#### Scenario: Expand integration and low-touch fixture capacity

- **WHEN** four fixture workers are available
- **THEN** both suites assign each test once across four workers by proportional per-test estimates
- **AND** direct invocation registers all tests with existing guards

#### Scenario: Schedule the low-touch candidate and seal cases independently

- **WHEN** the runner selects Low-Touch Delivery
- **THEN** candidate export and configured-reviewer seal checks register separately with isolated fixture state
- **AND** four-worker placement uses case durations, with estimated heaviest worker at most 1.05 times the lightest
- **AND** direct invocation runs both cases with existing assertions

### Requirement: Independently scheduled Operator Workflow fixtures

The runner SHALL split Operator Workflow by estimated duration and preserve
coverage and platform guards.

#### Scenario: Expand Operator Workflow fixture capacity

- **WHEN** the runner schedules the Operator Workflow suite with four available workers
- **THEN** the runner assigns each test once across four workers by existing fixture estimates
- **AND** native runs cap workers at effective fixture concurrency and Linux retains its low-CPU cap
- **AND** direct invocation registers all tests with existing guards

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require per-test duration records for Briefs, Operator
Workflow, incremental review, both Goal-First and Task-Guided PR-fix lineage,
read-only review, protected finish and delivery operations. Fixture discovery
SHALL keep its machine-readable result separate from Node reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** a scheduling test discovers the fixtures in any of these suites
- **THEN** each fixture has a unique name and a positive integer duration entry
- **AND** worker estimates account for all recorded fixture duration
- **AND** the four estimates for protected finish and delivery operations match their greedy placement loads exactly

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent runs fixture discovery in an evaluation child
- **THEN** the child emits a framed fixture inventory without inherited Node test context

### Requirement: Duration-weighted PR-fix lineage fixtures

Sharded runs SHALL assign each Goal-First and Task-Guided PR-fix lineage test
to one worker by measured duration.

#### Scenario: Schedule the lineage fixtures

- **WHEN** a sharded run selects either lineage suite
- **THEN** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses at most two workers when it has up to four available CPUs
- **AND** Goal-First readiness, stale-evidence controls, archive replay and mechanical union run as independent fixtures
- **AND** Task-Guided readiness, stale-evidence controls, receipt replay, receipt custody and forged-gate controls run as independent fixtures
- **AND** fixtures retain assertions and isolation

#### Scenario: Run the suite directly

- **WHEN** Node runs either lineage test file directly
- **THEN** all seven tests in that file register and run

### Requirement: Duration-weighted read-only review fixtures

The runner SHALL retain all 23 top-level read-only review cases and their platform guards
and assign cases by measured duration.
The empty input, non-object values, leading output, and invalid or duplicate
fields diagnostics SHALL run as independent fixtures.

#### Scenario: Schedule read-only review fixtures

- **WHEN** the sharded fixture runner selects `run-readonly-review.test.mjs`
- **THEN** each top-level fixture runs on exactly one worker
- **AND** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses at most two workers with up to four available CPUs

#### Scenario: Run read-only review fixtures directly

- **WHEN** Node runs `tests/run-readonly-review.test.mjs` directly
- **THEN** all 23 top-level cases register and run with existing guards

### Requirement: Deterministic native verification matrix

Each supported native matrix SHALL cover every discovered `tests/*.test.mjs`
file exactly once per OS. Each job SHALL use the existing platform fixture
scheduler for its files and run the distribution build. The required `verify`
check SHALL require every selected native job to pass on the native route.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push uses either native route
- **THEN** the selected matrix covers the full inventory on each OS
- **AND** any selected job failure fails the required check

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** an eligible owner event uses the Blacksmith native route
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs all of `npm test`
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2 through 2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/6 through 6/6 with `npm run test:shard`
- **AND** macOS shard timing is enabled

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** the GitHub-hosted native fallback runs
- **THEN** `ubuntu-latest` and `macos-latest` each run all of `npm test` in one unsharded job
- **AND** `windows-latest` runs shards 1/8 through 8/8 with `npm run test:shard`
- **AND** macOS timing is enabled

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use hosted per-file spans from Wave 57 PR #492 (run `48479797995`), Wave 58 PR #497 (run `48490642657`), and Wave 59 PR #502 (run `48494840076`)
- **AND** compute weights in milliseconds as `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`
- **AND** apply the formula to all suites, including the split Low-Touch Delivery suite

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying the hosted four-shard macOS layout
- **THEN** apply the same three-run smoothing to hosted macOS file spans
- **AND** apply the formula to all suites, including the split Low-Touch Delivery suite

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** partitioning the two macOS jobs or six Windows jobs on the Blacksmith route
- **THEN** use per-file spans measured on that OS's Blacksmith runner
- **AND** round each calibrated median span up to the nearest 100 ms
- **AND** keep the Wave 57–59 hosted smoothing for the four-shard macOS replay and eight-shard Windows layout

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current inventory
- **THEN** each discovered file has separate hosted and Blacksmith weights of at least 100 ms for Windows and macOS
- **AND** coverage stays exact and deterministic

#### Scenario: Balanced Windows CI estimates

- **WHEN** partitioning the current Windows inventory into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the largest shard weight sum is at most 1.002 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** Goal-First PR-fix lineage and delivery runtime run apart
- **AND** Protected Finish and Delivery Runtime run apart
- **AND** Protected Finish and Delivery Operations Briefs run apart
- **AND** at least 20 percent headroom remains on each shard against 225 seconds in the two-lane whole-file model
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review occupy distinct shards
- **AND** Delivery Operations and Operator Workflow run apart
- **AND** the Delivery Operations companion lane is at most 140 seconds
- **AND** the Protected Finish companion lane is at most 145 seconds

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying the four-shard layout against the current macOS inventory
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites are placed first and occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard
- **AND** Protected Finish is explicitly separated from Direct-CLI review runtime
- **AND** the largest shard weight sum is at most 1.001 times the lowest while preserving all named hotspot separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** Candidate Review runs apart from Delivery Operations, Supervisor, and Read-Only Review
- **AND** at least eight percent headroom remains on each shard against 160 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS replay estimates

- **WHEN** partitioning the current two-shard Blacksmith macOS inventory
- **THEN** both PR-fix lineage suites run apart, and both Direct-CLI review suites run apart
- **AND** Protected Finish runs apart from Low-Touch Delivery, and Delivery Operations from its Supervisor suite
- **AND** place those pairs first, then assign other files by estimated load
- **AND** each shard has at most 255 seconds of median-weight summed work and the largest sum is at most 1.005 times the smallest
- **AND** each shard is at most 125 seconds in the median-weight two-lane whole-file model
- **AND** each shard is at most 270 seconds summed and 135 seconds peak across two lanes in each of runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** each shard is at most 277.3 seconds summed and 139 seconds peak across two lanes in run `48723594760`, whose spans force at least 277.238 seconds on one shard

#### Scenario: Credit the hosted performance target

- **WHEN** assessing hosted baselines for Wave 47, Wave 48, Wave 53–55 and Wave 56–59, prior hosted job targets of 225 and 195 seconds, earlier hosted job targets of 270 and 225 seconds, or the five-minute matrix target
- **THEN** credit a target only after comparable hosted wall timings cover every job it requires
- **AND** Wave 47 hosted job ranges are 2m19s–4m42s on Windows and 3m03s–3m43s on macOS
- **AND** Wave 48 hosted job ranges are 2m09s–5m09s on Windows and 2m08s–3m43s on macOS
- **AND** Wave 53 hosted job ranges are 171–241 seconds on Windows and 104–245 seconds on macOS
- **AND** Wave 54 hosted job ranges are 148–253 seconds on Windows and 140–205 seconds on macOS
- **AND** Wave 55 hosted job ranges are 175–324 seconds on Windows and 197–255 seconds on macOS
- **AND** Wave 56 PR #487 hosted job ranges are 151–327 seconds on Windows and 132–221 seconds on macOS
- **AND** Wave 57 PR #491 hosted job ranges are 181–300 seconds on Windows and 113–230 seconds on macOS
- **AND** Wave 57 PR #492 hosted job ranges are 166–272 seconds on Windows and 86–240 seconds on macOS
- **AND** Wave 58 PR #497 hosted job ranges are 158–326 seconds on Windows and 180–282 seconds on macOS
- **AND** Wave 59 PR #502 hosted job ranges are 139–316 seconds on Windows and 127–261 seconds on macOS
- **AND** the historical eleven-job matrix meets the five-minute target only when all eleven jobs finish below five minutes
- **AND** local balancing assigns files in descending weight to the least-loaded of two modeled lanes, excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying the eight Windows shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** respective two-lane peak limits are 195, 200, and 180 seconds
- **AND** respective per-shard summed work limits are 350, 330, and 330 seconds

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying the four macOS shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** respective two-lane peak limits are 145, 160, and 150 seconds
- **AND** respective per-shard summed work limits are 280, 315, and 290 seconds

### Requirement: Blacksmith Windows replay seed validation

`partitionTestFiles` SHALL accept `blacksmithWindowsHotspots` as an array of string arrays and throw a descriptive `TypeError` for other shapes. Groups extend built-in rules only on `win32/6`. That scheduler SHALL validate seeds before placement and preserve both sets of rules during refinement.

#### Scenario: Reject conflicting seeds

- **WHEN** a caller rule separates two files in a seed group
- **THEN** fail with a descriptive error

#### Scenario: Reject malformed caller hotspot groups

- **WHEN** given a non-array option, non-array group or non-string entry
- **THEN** throw a `TypeError` naming the option and expected shape
