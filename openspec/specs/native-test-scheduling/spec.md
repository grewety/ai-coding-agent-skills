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

Without a valid override, sharded native concurrency SHALL range from one to the lesser of available parallelism and six on macOS, eight on Windows or four elsewhere.

#### Scenario: Sharded macOS run

- **WHEN** macOS sharding starts with three available CPUs without an override
- **THEN** run up to three fixture processes concurrently
- **AND** each fixture keeps private home, temp and Git config paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** macOS sharding starts with eight available CPUs without an override
- **THEN** run up to six fixture processes concurrently

#### Scenario: Sharded Windows run

- **WHEN** Windows sharding starts with eight available CPUs without an override
- **THEN** run up to eight fixture processes concurrently

#### Scenario: Single available CPU

- **WHEN** sharding has one available CPU
- **THEN** use exactly one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL use one fixture process with `--serial` and cap unsharded native runs at the lesser of four and available parallelism. Both SHALL ignore the override. The override SHALL NOT affect configured shard counts, duration estimates, job order or fixture isolation and SHALL apply only to effective per-file shard concurrency.

#### Scenario: Serial inventory

- **WHEN** running inventory with `--serial`
- **THEN** use exactly one fixture process
- **AND** ignore the environment override

#### Scenario: Unsharded native run

- **WHEN** an unsharded run has eight available CPUs
- **THEN** run up to four fixture processes concurrently
- **AND** ignore the environment override

### Requirement: Bounded concurrency override

Sharded native runs SHALL accept integer environment overrides, cap them at 1–32 processes and ignore malformed or non-positive values. Overrides SHALL NOT affect serial or unsharded runs.

#### Scenario: Valid override

- **WHEN** a sharded run gets override 6
- **THEN** run up to six fixture processes concurrently

#### Scenario: Malformed or non-positive override

- **WHEN** a sharded override is non-numeric, zero, negative or fractional
- **THEN** ignore it and use the computed bound

#### Scenario: Excessive override

- **WHEN** a sharded override is an integer above 32
- **THEN** cap it at 32 processes

### Requirement: Same-runner performance evidence

For native scheduling credit, the project SHALL retain macOS and Windows baseline and candidate wall times by measured runner class and list the five slowest suites. Sharded completion times SHALL cover every required platform shard. The project SHALL abort on material slowdown, new timeouts, out-of-memory failures or new fixture flakes.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes job partitioning or native concurrency bounds
- **THEN** retain baseline and candidate wall times by measured runner class and the five slowest suites
- **AND** credit only with unchanged inventory, isolation and gates

#### Scenario: Oversubscribed candidate is refused

- **WHEN** higher default native concurrency introduces fixture timeouts or yields no material same-runner wall-time gain
- **THEN** reject credit and retain the default bound or lower the override

### Requirement: Superseded verification cancellation

Pull request verification SHALL remain enabled, group by workflow and Git ref, and cancel superseded runs per group. Main pushes SHALL group separately by workflow, Git ref and head SHA and verify natively unless eligible for focused `ci-supply-chain`.

#### Scenario: Supersede an active verification run

- **WHEN** a push updates the same pull request
- **THEN** supersede queued or active verification for that ref
- **AND** schedule distinct refs independently

### Requirement: Independently scheduled delivery-operations suites

Three independently scheduled delivery-operations files SHALL retain all tests and platform eligibility.

#### Scenario: Discover delivery-operations coverage

- **WHEN** CI builds the native test inventory
- **THEN** include all three delivery-operations files
- **AND** register tests once each with their platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** Windows or macOS schedules Briefs or Supervisor with exactly three available workers
- **THEN** each test runs in exactly one of three worker processes
- **AND** direct Node runs register all tests with existing guards

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** Supervisor has four available workers
- **THEN** assign each test once to four workers by existing weights
- **AND** cap native workers at effective fixture concurrency and keep all tests and existing guards in direct runs

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** Linux schedules Supervisor with two to four available CPUs
- **THEN** two workers run each test once
- **AND** Windows and macOS keep four-worker capacity within effective concurrency

#### Scenario: Expand Briefs fixture capacity

- **WHEN** Briefs has four available workers
- **THEN** assign each test once to four workers by measured weights
- **AND** cap native workers at effective fixture concurrency and keep all tests and existing guards in direct runs

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** Linux schedules Briefs with two to four available CPUs
- **THEN** two workers run each test once

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the remaining delivery-operations suite has three available shards
- **THEN** assign suite and imported workflow tests once each to three workers
- **AND** direct runs register all tests with existing guards

#### Scenario: Weight delivery-operations fixtures

- **WHEN** scheduling Briefs, Supervisor or remaining delivery-operations fixtures
- **THEN** weight fixtures by measured durations

#### Scenario: Exercise forged events after expiry and ledger history

- **WHEN** the Briefs lease expires on a ledger with lost-ack recovery, revoke, steal, release and garbage collection
- **THEN** forged active appends trigger claim loss in renewal and settlement
- **AND** settlement retires the superseded checkpoint after a conflicting terminal append
- **AND** acquisition detects claim loss after recorded history deletion

### Requirement: Independently scheduled PR-fix lineage and Direct-CLI review suites

PR-fix lineage and Direct-CLI review SHALL each use two independently scheduled files and retain all tests and platform eligibility.

#### Scenario: Discover the split suite coverage

- **WHEN** CI builds the native test inventory
- **THEN** include both PR-fix lineage and both Direct-CLI review suites
- **AND** register tests once each with their platform and opt-in guards

#### Scenario: Expand PR-fix lineage fixture capacity

- **WHEN** four fixture workers are available
- **THEN** each PR-fix lineage suite assigns each test once to four workers by proportional per-test estimates
- **AND** direct runs register all tests with existing guards

### Requirement: Measured shard file durations

Sharded, targeted and full macOS CI runs SHALL emit one final JSON summary sorted by original filename with wall ms from first start to last exit, or null for missing, unreadable or invalid timings. The runner SHALL preserve test exit status.

#### Scenario: Select targeted files

- **WHEN** given comma-separated `--files` or repeated `--file`
- **THEN** select discovered basenames or `tests/` paths in caller order, accepting Windows separators and optional `./` before `tests/`
- **AND** reject unknown, duplicate, empty or traversal names and combinations with `--shard`
- **AND** `--list` and `--json` inspect without execution

#### Scenario: Report the completed shard

- **WHEN** running sharded, targeted or with `TEST_SHARD_TIMINGS=1`
- **THEN** `TEST_SHARD_TIMINGS_MS` reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a timing record is incomplete or invalid
- **THEN** report null for the file and retain other timings
- **AND** return test exit status

#### Scenario: Report full macOS CI timings

- **WHEN** native CI runs unsharded
- **THEN** only macOS sets `TEST_SHARD_TIMINGS=1` for `npm test` and emits final `TEST_SHARD_TIMINGS_MS`

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The command SHALL first assign whole files to the lightest eligible shard and infer missing weights from fixtures. Windows and macOS SHALL enforce named separations. Shards SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before execution and list files or JSON without running tests. Regression tests SHALL check named hotspot placements independently of the scheduler.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for a valid total, platform and inventory
- **THEN** each discovered file occurs exactly once
- **AND** listings repeat identically

#### Scenario: Separate Windows hotspots

- **WHEN** partitioning eight Windows shards
- **THEN** PR-fix lineage suites run apart
- **AND** Direct-CLI review suites run apart
- **AND** delivery-operations briefs and OpenSpec integration run apart
- **AND** delivery runtime and Task-Guided PR-fix lineage run apart
- **AND** delivery-operations briefs and delivery runtime run apart
- **AND** operator workflow, incremental review, read-only review and Task-Guided PR-fix lineage use distinct shards
- **AND** bounded replay preserves all separations and the eight heaviest placements

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the 75-file Blacksmith Windows inventory
- **THEN** retain existing separations
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided lineage, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps in ms are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps in ms are 92000/182000, 90000/178000 and 102000/195000
- **AND** fail descriptively on unequal Wave 71 run and ceiling counts
- **AND** Windows 8-shard and both macOS layouts match baseline
- **AND** Task-Guided lineage and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation avoid shard 4
- **AND** Candidate Check and Gate Capture use shards 1–3, separate from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** shard 1/6: `evidence-retention.test.mjs`; 2/6: Task-Guided PR-fix Lineage and `openspec-delivery.test.mjs`; 5/6: `test-shard.test.mjs`
- **AND** Direct-CLI review receipts run on shard 1/6
- **AND** shards 4 and 6 cap sum/peak at 175.5 s/88.5 s and 101% of each metric's six-shard mean, median and other four shards' max
- **AND** shard 6 also caps sum/peak at 171.8 s/85.9 s

#### Scenario: Separate macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** PR-fix lineage suites run apart
- **AND** Direct-CLI review suites run apart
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

- **WHEN** shard index or total is invalid or out of bounds
- **THEN** exit nonzero before tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows uses distinct shards for Briefs, Direct-CLI review receipts and Delivery Operations, and separates Delivery Runtime from Supervisor
- **AND** Windows separates Briefs from Direct-CLI review runtime and Low-Touch Delivery from Supervisor
- **AND** macOS separates Direct-CLI review runtime from low-touch delivery
- **AND** macOS separates incremental review from protected finish

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates delivery-operations briefs from Task-Guided PR-fix lineage and gate capture
- **AND** macOS separates incremental review from low-touch delivery and delivery-operations briefs

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning eight Windows shards
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts use distinct shards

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
- **THEN** Windows uses four distinct shards for Briefs, incremental review, candidate review and documentation
- **AND** Windows uses three distinct shards for read-only review, Supervisor and Direct-CLI review receipts
- **AND** macOS uses three distinct shards for Low-Touch Delivery, Direct-CLI review receipts and Goal-First PR-fix lineage

#### Scenario: Separate the Wave 42 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows uses three distinct shards for protected finish, Supervisor and incremental review
- **AND** Windows separates low-touch delivery from delivery runtime
- **AND** macOS separates operator workflow from Direct-CLI review receipts

#### Scenario: Separate the Wave 43 native tails

- **WHEN** partitioning eight Windows shards or replaying four on macOS
- **THEN** Windows separates read-only review from Goal-First PR-fix lineage and gives integration, Supervisor and the remaining delivery-operations suite distinct shards
- **AND** Windows separates delivery runtime from the remaining delivery-operations suite and Task-Guided lineage from documentation
- **AND** macOS separates read-only review from Operator Workflow and protected finish from low-touch delivery and Task-Guided lineage

### Requirement: Windows agent setup fixture resilience

Windows agent setup fixtures SHALL bound retries for transient cleanup locks and missing shim PID witnesses, preserving execution and settlement checks.

#### Scenario: Locked fixture directory

- **WHEN** recursive Windows fixture cleanup hits transient EBUSY, EPERM or ENOTEMPTY
- **THEN** retry within a fixed budget and report persistent errors
- **AND** restore original PATH before every removal, even on failure

#### Scenario: Cold shim launch

- **WHEN** the Windows timeout probe returns without a descendant PID witness
- **THEN** retry with a fresh witness path and bounded backoff
- **AND** if still missing, fail with attempt timing and launch progress

#### Scenario: Witnessed timeout

- **WHEN** the probe finds a descendant PID witness
- **THEN** require unavailable version discovery, elapsed ≥ 5,000 ms and ESRCH on PID check

### Requirement: Windows Direct-CLI fixture cache preparation

Windows Direct-CLI fixture shards SHALL prepare the shared executable in the private template directory before worker launch. The cache SHALL publish only completed executables, and fallback compilation SHALL time out at 60 seconds.

#### Scenario: Prepare the shared executable

- **WHEN** Windows pre-warms an empty shard cache successfully
- **THEN** the parent compiles before worker launch
- **AND** workers copy the completed executable to private scratch

#### Scenario: Populate a missing cache entry

- **WHEN** a caller must compile a missing cache entry
- **THEN** compile at a unique staging path that the caller atomically renames after completion
- **AND** accept EEXIST, EPERM, EACCES or EBUSY on concurrent rename if the destination is already a regular file
- **AND** failed compilation publishes no executable

#### Scenario: Recover from parent pre-warm failure

- **WHEN** parent pre-warm first fails
- **THEN** the parent waits 250 ms by default and retries once before launch
- **AND** on retry failure, warn, launch workers and compile fixtures as needed in private scratch
- **AND** tests can verify retry order via injected delay and wait callback

### Requirement: Independently scheduled incremental review fixtures

The runner SHALL shard incremental review tests by weight and retain coverage and test guards.

#### Scenario: Split the incremental review fixtures

- **WHEN** incremental review has three available shards
- **THEN** assign tests once each to three workers by estimates proportional to the 56.5-second Wave 37 PR #408 macOS file span (run `48209622051`)
- **AND** direct runs register all tests with existing guards
- **AND** retain Windows skip guards for macOS and Linux fallback replay tests

### Requirement: Independently scheduled protected finish fixtures

The runner SHALL schedule protected finish and delivery operations tests once each by calibrated duration and retain coverage and platform guards.

#### Scenario: Expand protected finish fixture capacity

- **WHEN** sharding selects either suite
- **THEN** Windows and macOS use up to four workers within fixture concurrency
- **AND** Linux uses one worker at capacity one, two at two through four, and four at five or more
- **AND** with four workers, place longest fixtures first on the lightest worker, then start heaviest workers first

#### Scenario: Run either suite directly

- **WHEN** Node runs either suite directly
- **THEN** all fixtures register with existing guards and assertions

#### Scenario: Schedule the split Protected Finish cases independently

- **WHEN** discovering Protected Finish fixtures for direct or sharded runs
- **THEN** exact-head and task-child review-proof replay register separately
- **AND** closure progression and worktree retirement register separately
- **AND** targeted PR-fix readiness and committed archive replay register separately
- **AND** measure all discovered fixtures, including direct-edit custody
- **AND** estimated caps: 65,000 ms per fixture, 130,000 ms four-worker peak and 1.05 max/min worker load

### Requirement: Independently scheduled OpenSpec integration and low-touch delivery fixtures

The runner SHALL shard OpenSpec integration and low-touch delivery by duration and retain coverage and platform guards.

#### Scenario: Expand integration and low-touch fixture capacity

- **WHEN** four fixture workers are available
- **THEN** both suites assign each test once to four workers by proportional per-test estimates
- **AND** direct runs register all tests with existing guards

#### Scenario: Schedule the low-touch candidate and seal cases independently

- **WHEN** scheduling Low-Touch Delivery
- **THEN** register candidate export and configured-reviewer seal checks separately with isolated state
- **AND** place by case duration with four-worker estimated max/min ≤ 1.05
- **AND** direct runs cover both cases with existing assertions

### Requirement: Independently scheduled Operator Workflow fixtures

The runner SHALL shard Operator Workflow by estimated duration and retain coverage and platform guards.

#### Scenario: Expand Operator Workflow fixture capacity

- **WHEN** Operator Workflow has four workers available
- **THEN** assign each test once to four workers by existing weights
- **AND** cap native workers at effective fixture concurrency and keep Linux's low-CPU cap
- **AND** direct runs register all tests with existing guards

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require per-test timings for Briefs, Operator Workflow, incremental review, Goal-First and Task-Guided PR-fix lineage, read-only review, protected finish and delivery operations. Fixture discovery SHALL separate machine-readable results from Node reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** scheduling tests discover these fixtures
- **THEN** require unique names and positive integer durations
- **AND** worker estimates cover all recorded fixture duration
- **AND** protected finish and delivery operations each have four estimates that exactly match greedy loads

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent discovers fixtures via an evaluation child
- **THEN** the child emits a framed fixture inventory without inherited Node test context

### Requirement: Duration-weighted PR-fix lineage fixtures

Sharded runs SHALL assign Goal-First and Task-Guided PR-fix lineage tests once each by measured duration.

#### Scenario: Schedule the lineage fixtures

- **WHEN** sharding either lineage suite
- **THEN** Windows and macOS cap workers at four and fixture concurrency
- **AND** Linux caps workers at two with up to four CPUs available
- **AND** Goal-First readiness, stale-evidence controls, archive replay and mechanical union run as independent fixtures
- **AND** Task-Guided readiness, stale-evidence controls, receipt replay, receipt custody and forged-gate controls run as independent fixtures
- **AND** fixtures retain assertions and isolation

#### Scenario: Run the suite directly

- **WHEN** Node directly runs either lineage test file
- **THEN** all seven tests in that file register and run

### Requirement: Duration-weighted read-only review fixtures

The runner SHALL schedule all 23 top-level read-only review cases by measured duration and retain platform guards. Diagnostics for empty input, non-object values, leading output, and invalid or duplicate fields SHALL run independently.

#### Scenario: Schedule read-only review fixtures

- **WHEN** sharding selects `run-readonly-review.test.mjs`
- **THEN** each top-level fixture runs on exactly one worker
- **AND** Windows and macOS use up to four workers within fixture concurrency
- **AND** Linux caps workers at two with up to four CPUs available

#### Scenario: Run read-only review fixtures directly

- **WHEN** Node runs `tests/run-readonly-review.test.mjs` directly
- **THEN** register and run all 23 top-level cases with existing guards

### Requirement: Deterministic native verification matrix

Each supported native matrix SHALL cover discovered `tests/*.test.mjs` files once per OS. Each job SHALL use the existing platform fixture scheduler and build the distribution. On native routes, `verify` SHALL require every selected native job to pass.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push uses either native route
- **THEN** the selected matrix covers all files per OS
- **AND** the required `verify` check fails if any selected job fails

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** an eligible owner event routes to native Blacksmith
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs full `npm test`
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2–2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/6–6/6 with `npm run test:shard`
- **AND** enable macOS shard timing

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** running the GitHub-hosted native fallback
- **THEN** `ubuntu-latest` and `macos-latest` each run one unsharded `npm test` job
- **AND** `windows-latest` runs shards 1/8–8/8 with `npm run test:shard`
- **AND** enable macOS timing

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use hosted spans from Wave 57 PR #492 (`48479797995`), Wave 58 PR #497 (`48490642657`), Wave 59 PR #502 (`48494840076`)
- **AND** weight in milliseconds by `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`
- **AND** weight all suites, including split Low-Touch Delivery

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying the hosted four-shard macOS layout
- **THEN** apply the same three-run smoothing to hosted macOS file spans
- **AND** weight all suites, including split Low-Touch Delivery

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** partitioning the two macOS jobs or six Windows jobs on the Blacksmith route
- **THEN** use same-OS Blacksmith file spans
- **AND** round each calibrated median up to a 100 ms multiple
- **AND** keep Wave 57–59 hosted smoothing for four-shard macOS replay and eight-shard Windows

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current inventory
- **THEN** each file has separate hosted and Blacksmith weights of at least 100 ms on Windows and macOS
- **AND** coverage is exact and deterministic

#### Scenario: Balanced Windows CI estimates

- **WHEN** partitioning current Windows inventory across eight jobs
- **THEN** the eight heaviest files use distinct shards
- **AND** max shard sum ≤ 1.002 × min
- **AND** Briefs, incremental review, candidate review, and documentation use distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts use distinct shards
- **AND** Goal-First PR-fix lineage and delivery runtime run apart
- **AND** Protected Finish and Delivery Runtime run apart
- **AND** Protected Finish and Delivery Operations Briefs run apart
- **AND** two-lane whole-file model headroom per shard ≥ 20 percent vs. 225 seconds
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review use distinct shards
- **AND** Delivery Operations and Operator Workflow run apart
- **AND** Delivery Operations companion lane ≤ 140 seconds
- **AND** Protected Finish companion lane ≤ 145 seconds

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying four shards on current macOS inventory
- **THEN** place Protected Finish, Low-Touch Delivery and both Direct-CLI review suites first on distinct shards
- **AND** Goal-First PR-fix lineage shares Protected Finish's shard
- **AND** Protected Finish explicitly runs apart from Direct-CLI review runtime
- **AND** max shard sum ≤ 1.001 × min, preserving all named separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage use distinct shards
- **AND** Candidate Review runs apart from Delivery Operations, Supervisor, and Read-Only Review
- **AND** two-lane whole-file model headroom per shard ≥ eight percent vs. 160 seconds

#### Scenario: Balanced macOS replay estimates

- **WHEN** partitioning current Blacksmith macOS inventory into two shards
- **THEN** separate both PR-fix lineage suites and both Direct-CLI review suites
- **AND** Protected Finish runs apart from Low-Touch Delivery, and Delivery Operations from its Supervisor suite
- **AND** place pairs first, then others by estimated load
- **AND** per-shard median-weight sum ≤ 255 seconds, max/min ≤ 1.005
- **AND** per-shard median-weight two-lane whole-file peak ≤ 125 seconds
- **AND** two-lane per-shard sum/peak ≤ 270/135 seconds in runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** two-lane per-shard sum/peak ≤ 277.3/139 seconds in run `48723594760`, whose spans force one shard to reach at least 277.238 seconds

#### Scenario: Credit the hosted performance target

- **WHEN** assessing hosted baselines (Waves 47, 48, 53–55, 56–59), prior hosted job targets (225 and 195 seconds, earlier 270 and 225 seconds) or the five-minute matrix target
- **THEN** credit only with comparable hosted wall timings for all required jobs
- **AND** Wave 47: 2m19s–4m42s Windows, 3m03s–3m43s macOS
- **AND** Wave 48: 2m09s–5m09s Windows, 2m08s–3m43s macOS
- **AND** Wave 53: 171–241 s Windows, 104–245 s macOS
- **AND** Wave 54: 148–253 s Windows, 140–205 s macOS
- **AND** Wave 55: 175–324 s Windows, 197–255 s macOS
- **AND** Wave 56 PR #487: 151–327 s Windows, 132–221 s macOS
- **AND** Wave 57 PR #491: 181–300 s Windows, 113–230 s macOS
- **AND** Wave 57 PR #492: 166–272 s Windows, 86–240 s macOS
- **AND** Wave 58 PR #497: 158–326 s Windows, 180–282 s macOS
- **AND** Wave 59 PR #502: 139–316 s Windows, 127–261 s macOS
- **AND** credit requires all eleven historical matrix jobs below five minutes
- **AND** local balancing assigns heaviest files first to the lighter of two modeled lanes, excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying eight Windows shards with hosted spans from `48479797995`, `48490642657`, and `48494840076`
- **THEN** respective two-lane peak caps: 195, 200, and 180 seconds
- **AND** respective shard sum limits: 350, 330, and 330 seconds

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying four macOS shards with hosted spans from `48479797995`, `48490642657`, and `48494840076`
- **THEN** respective two-lane peak caps: 145, 160, and 150 seconds
- **AND** respective shard sum limits: 280, 315, and 290 seconds

### Requirement: Blacksmith Windows replay seed validation

`partitionTestFiles` SHALL take `blacksmithWindowsHotspots` as an array of string arrays or throw a descriptive `TypeError`. Groups extend built-ins only on `win32/6`, which SHALL validate seeds before placement and preserve both rule sets during refinement.

#### Scenario: Reject conflicting seeds

- **WHEN** a caller rule separates two files in a seed group
- **THEN** fail with a descriptive error

#### Scenario: Reject malformed caller hotspot groups

- **WHEN** the option or group is not an array or an entry is not a string
- **THEN** throw a `TypeError` naming the option and expected shape
