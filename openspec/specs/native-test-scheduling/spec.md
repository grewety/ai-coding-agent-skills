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

Without valid override, sharded native concurrency SHALL be 1 to available parallelism, capped at 6 on macOS, 8 on Windows and 4 elsewhere.

#### Scenario: Sharded macOS run

- **WHEN** macOS shards on 3 available CPUs without override
- **THEN** run up to 3 concurrent fixture processes
- **AND** each fixture keeps private home, temp and Git config paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** macOS shards on 8 available CPUs without override
- **THEN** run up to 6 concurrent fixture processes

#### Scenario: Sharded Windows run

- **WHEN** Windows shards on 8 available CPUs without override
- **THEN** run up to 8 concurrent fixture processes

#### Scenario: Single available CPU

- **WHEN** sharding on one CPU
- **THEN** use one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL use one fixture process with `--serial` and cap unsplit native runs at min(4, available parallelism). Both SHALL ignore overrides. Overrides SHALL affect only sharded native runs and SHALL NOT change CI shard counts, total file duration estimates or fixture isolation.

#### Scenario: Serial inventory

- **WHEN** running inventory with `--serial`
- **THEN** use one fixture process regardless of environment override

#### Scenario: Unsharded native run

- **WHEN** running without fixture splitting, such as with `--portable`, extra runner arguments, or fewer than 2 available CPUs
- **THEN** use the unsplit native path capped at min(4, available parallelism), regardless of environment override

#### Scenario: Default full npm test on macOS and Windows

- **WHEN** running default full `npm test` on macOS or Windows with at least 2 available CPUs and no extra runner arguments
- **THEN** use the sharded fixture path and, without a valid override, bound concurrency by available CPUs and 6 on macOS or 8 on Windows
- **AND** apply a valid `AI_SKILLS_TEST_CONCURRENCY` override subject to the bounded concurrency override requirement

### Requirement: Bounded concurrency override

Sharded native runs SHALL accept positive integer environment overrides capped at 32 processes and ignore other values. Overrides SHALL NOT affect serial or unsplit runs. Effective concurrency SHALL cap each split file's worker count; this MAY change job estimates and order while preserving total file estimates and isolation.

#### Scenario: Valid override

- **WHEN** sharded override is 6
- **THEN** run up to 6 concurrent fixture processes

#### Scenario: Override changes a split file's layout

- **WHEN** a valid sharded override changes a file's effective worker count
- **THEN** recompute job estimates using the recorded worker estimates if their count matches, or the total file estimate divided by the effective count otherwise
- **AND** sort the resulting jobs by the specified ordering while retaining the same total file estimate, CI shard counts and fixture isolation

#### Scenario: Malformed or non-positive override

- **WHEN** sharded override is nonnumeric, zero, negative or fractional
- **THEN** use the computed bound

#### Scenario: Excessive override

- **WHEN** sharded integer override exceeds 32
- **THEN** cap at 32 processes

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

Twelve independently scheduled delivery-operations files SHALL retain all tests and platform eligibility. Direct Node runs register all tests with existing guards. Effective fixture concurrency caps native workers.

#### Scenario: Discover delivery-operations coverage

- **WHEN** CI inventories native tests
- **THEN** include all twelve files and register each test once with platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** Briefs or Supervisor has exactly three workers on Windows or macOS
- **THEN** run each test once across three processes

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** Supervisor has four workers
- **THEN** distribute tests once across all four by existing weights

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** Supervisor has 2–4 CPUs on Linux
- **THEN** two workers run each test once
- **AND** Windows and macOS retain capacity for four within concurrency limits

#### Scenario: Expand Briefs fixture capacity

- **WHEN** Briefs has four workers
- **THEN** distribute tests once across all four by measured weights

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** Briefs has 2–4 CPUs on Linux
- **THEN** two workers run each test once

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the remaining suite has three shards
- **THEN** distribute suite and imported workflow tests once across three workers

#### Scenario: Weight delivery-operations fixtures

- **WHEN** scheduling any of the twelve suites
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

The CLI SHALL place whole files on the lightest eligible shard using fixture estimates for unknowns. Shards SHALL be deterministic, disjoint, nonempty and respect named separations. Reject invalid selections before execution. List files or JSON without testing. Test named placements independently. Paired layouts mean eight Windows and four macOS replay shards.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for valid total, platform and inventory
- **THEN** list each discovered file once, identically on repeat

#### Scenario: Separate Windows hotspots

- **WHEN** splitting Windows eight ways
- **THEN** separate PR-fix lineage suites (Goal-First and Task-Guided) and separate Direct-CLI review suites (Receipts and Review Runtime)
- **AND** keep delivery-operations Briefs apart from OpenSpec integration and Delivery Runtime
- **AND** separate Delivery Runtime from Task-Guided
- **AND** operator workflow, incremental review, read-only review and Task-Guided use distinct shards
- **AND** bounded replay preserves all separations and the eight heaviest placements

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the 78-file Blacksmith Windows inventory
- **THEN** retain all separations
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps in ms are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps in ms are 92000/182000, 90000/178000 and 102000/195000
- **AND** fail descriptively on unequal Wave 71 run and ceiling counts
- **AND** Windows eight-shard and macOS four-shard layouts match baseline
- **AND** Task-Guided and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation avoid shard 4
- **AND** Candidate Check and Gate Capture use shards 1–3, separate from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** place `evidence-retention.test.mjs` and Receipts on 1/6, Task-Guided and `openspec-delivery.test.mjs` on 2/6 and `test-shard.test.mjs` on 5/6
- **AND** shards 4 and 6 cap sum/peak at 175.5 s/88.5 s and 101% of each metric's six-shard mean, median and other four shards' max
- **AND** shard 6 also caps sum/peak at 171.8 s/85.9 s

#### Scenario: Separate macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** separate PR-fix lineage suites (Goal-First and Task-Guided) and separate Direct-CLI review suites (Receipts and Review Runtime)
- **AND** delivery runtime runs apart from Review Runtime
- **AND** low-touch delivery runs apart from Task-Guided

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning two Blacksmith macOS shards
- **THEN** separate Goal-First from Task-Guided and Receipts from Review Runtime
- **AND** Protected Finish and Low-Touch Delivery run apart
- **AND** separate Delivery Operations from its Supervisor suite

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** Briefs and Supervisor run apart

#### Scenario: Refuse an invalid shard

- **WHEN** shard index or total is invalid or out of range
- **THEN** exit nonzero before tests

#### Scenario: Separate former native tail cohorts

- **WHEN** testing paired layouts
- **THEN** Windows separates Briefs, Receipts and Delivery Operations
- **AND** Windows separates Briefs from Review Runtime and Supervisor from Delivery Runtime and Low-Touch Delivery
- **AND** macOS separates Review Runtime from low-touch delivery
- **AND** macOS separates incremental review from protected finish

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** testing paired layouts
- **THEN** Windows separates Briefs from Task-Guided and gate capture
- **AND** macOS separates incremental review from low-touch delivery and Briefs

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** splitting Windows eight ways
- **THEN** put Protected Finish, Low-Touch Delivery and Receipts on distinct shards

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** testing paired layouts
- **THEN** Windows separates incremental review from OpenSpec integration
- **AND** macOS separates incremental review from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** testing paired layouts
- **THEN** Windows separates incremental review from Receipts
- **AND** macOS separates Goal-First from Review Runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** testing paired layouts
- **THEN** Windows separates OpenSpec integration from Receipts
- **AND** macOS separates Task-Guided from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** splitting Windows eight ways
- **THEN** Low-Touch Delivery and Operator Workflow run apart

#### Scenario: Separate the Wave 39 native tails

- **WHEN** testing paired layouts
- **THEN** Windows separates Low-Touch Delivery from Briefs, Operator Workflow, both lineage suites, read-only review, Protected Finish and OpenSpec integration
- **AND** macOS separates read-only review from incremental review, Low-Touch Delivery, Receipts and Task-Guided

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying four macOS shards
- **THEN** macOS separates Low-Touch Delivery from Operator Workflow, protected finish from Receipts, and Task-Guided from Review Runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** testing paired layouts
- **THEN** Windows separates Briefs, incremental review, candidate review and documentation
- **AND** Windows separates read-only review, Supervisor and Receipts
- **AND** macOS separates Low-Touch Delivery, Receipts and Goal-First

#### Scenario: Separate the Wave 42 native tails

- **WHEN** testing paired layouts
- **THEN** Windows separates Protected Finish, Supervisor and incremental review
- **AND** Windows separates low-touch delivery from delivery runtime
- **AND** macOS separates operator workflow from Receipts

#### Scenario: Separate the Wave 43 native tails

- **WHEN** testing paired layouts
- **THEN** Windows separates read-only review from Goal-First and gives integration, Supervisor and the remaining delivery-operations suite distinct shards
- **AND** Windows separates delivery runtime from the remaining delivery-operations suite and Task-Guided from documentation
- **AND** macOS separates read-only review from Operator Workflow and protected finish from low-touch delivery and Task-Guided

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

Windows Direct-CLI fixture shards SHALL prepare the shared executable in the private template directory before workers start. Caches SHALL publish only complete executables. Fallback compilation SHALL time out at 60 s.

#### Scenario: Prepare the shared executable

- **WHEN** Windows pre-warms an empty shard cache successfully
- **THEN** the parent compiles before launch and workers copy the executable to private scratch

#### Scenario: Populate a missing cache entry

- **WHEN** a cache miss requires compilation
- **THEN** compile at a unique staging path and rename atomically on success
- **AND** tolerate concurrent EEXIST, EPERM, EACCES or EBUSY if the destination is a regular file
- **AND** publish nothing on failure

#### Scenario: Recover from parent pre-warm failure

- **WHEN** parent pre-warm first fails
- **THEN** wait 250 ms by default and retry once before launch
- **AND** if that fails, warn, launch workers and compile as needed in private scratch
- **AND** allow retry order checks via injected delay and wait callback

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
- **THEN** cap Windows and macOS at four workers within fixture concurrency
- **AND** Linux uses 1/2/4 workers at capacity 1/2–4/5+ respectively
- **AND** for four workers, assign longest first to lightest, then launch heaviest first

#### Scenario: Run either suite directly

- **WHEN** Node runs either suite directly
- **THEN** all fixtures register with existing guards and assertions

#### Scenario: Schedule the split Protected Finish cases independently

- **WHEN** discovering direct or sharded Protected Finish fixtures
- **THEN** register exact-head and task-child review-proof replay, closure progression, worktree retirement, targeted PR-fix readiness and committed archive replay separately
- **AND** measure all discovered fixtures, including direct-edit custody
- **AND** cap estimates at 65 s per fixture, 130 s four-worker peak and 1.05 max/min worker load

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

- **WHEN** the parent discovers fixtures via an evaluation child, including inventory assertions, historical runner replay, supervisor registrations and worker estimates
- **THEN** the child emits exactly one inventory framed with `FIXTURE_NAMES_JSON ` without inherited Node test context
- **AND** the parent parses that frame and rejects missing, duplicate or invalid frames

### Requirement: Duration-weighted PR-fix lineage fixtures

Sharded runs SHALL assign Goal-First and Task-Guided PR-fix lineage tests once each by measured duration.

#### Scenario: Schedule the lineage fixtures

- **WHEN** sharding either lineage suite
- **THEN** Windows and macOS cap workers at four and fixture concurrency
- **AND** Linux caps workers at two with up to four CPUs available
- **AND** Goal-First readiness, stale-evidence controls, archive replay and mechanical union run as independent fixtures
- **AND** Task-Guided readiness, stale-evidence controls, receipt replay, receipt custody and forged-gate controls run as independent fixtures
- **AND** fixtures retain assertions and isolation
- **AND** Goal-First readiness retains the waiver rejection, stale-evidence controls retain the wrong-gate, postimage, unrelated and tampered-review rejections, and archive replay retains committed receipt verification

#### Scenario: Run the suite directly

- **WHEN** Node directly runs the Goal-First lineage test file
- **THEN** all eight tests in that file register and run
- **WHEN** Node directly runs the Task-Guided lineage test file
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

Each native matrix SHALL run each discovered `tests/*.test.mjs` once per OS using the platform fixture scheduler. Every job SHALL build the distribution and pass for `verify` to succeed.

#### Scenario: Complete native matrix

- **WHEN** a PR or push takes either native route
- **THEN** cover all files per OS and fail required `verify` on any job failure

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** eligible owner events use native Blacksmith
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs full `npm test`
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2–2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/12–12/12 with `npm run test:shard`
- **AND** enable macOS shard timing

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** using native GitHub-hosted fallback
- **THEN** `ubuntu-latest` and `macos-latest` each run one full unsharded `npm test`
- **AND** `windows-latest` runs shards 1/8–8/8 with `npm run test:shard`
- **AND** enable macOS timing

#### Scenario: Calibrate Windows shard estimates

- **WHEN** splitting eight Windows jobs
- **THEN** use hosted spans from Wave 57 PR #492 (`48479797995`), Wave 58 PR #497 (`48490642657`), Wave 59 PR #502 (`48494840076`)
- **AND** weight every suite including split Low-Touch Delivery in ms by `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying four hosted macOS shards
- **THEN** smooth hosted macOS spans identically across all suites including split Low-Touch Delivery

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** placing Blacksmith win32/12 or darwin/2
- **THEN** use all 95 measured spans per OS from run `52972684484`, attempt 1 for initial placement
- **AND** refine live `darwin/2` placement with the 95 distinct file spans from run `53251720752`, attempt 2, keeping the original 47 and 48 file observations separate from historical medians and job wall times
- **AND** fall back from absent or null spans to same-OS Blacksmith medians rounded up to 100 ms, then fixture estimates
- **AND** for calibrated files on both layouts, `estimateShardFileDuration` returns those rounded medians independently of placement
- **AND** preserve historical inventories, spans and replay digests for `52749950330` and `52834254255`
- **AND** retain Windows baseline and Supervisor worker peaks from `52506583519`, calibration from `52442292922`, `52399320030` and pipeline policy measurements from `52464123191`
- **AND** keep `52266799586` and `52274185213` as whole-shard evidence only
- **AND** preserve win32/6 and hosted Wave 57–59 smoothing on win32/8 and darwin/4

#### Scenario: Current shard calibration coverage

- **WHEN** checking current files
- **THEN** require exact deterministic coverage with separate hosted and Blacksmith weights ≥ 100 ms per file on Windows and macOS

#### Scenario: Balanced Windows CI estimates

- **WHEN** splitting current Windows files eight ways
- **THEN** separate the eight heaviest files across shards
- **AND** max shard sum ≤ 1.002 × min
- **AND** Briefs, incremental review, candidate review, and documentation use distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts use distinct shards
- **AND** separate Delivery Runtime from Goal-First PR-fix lineage and Protected Finish
- **AND** Protected Finish and Delivery Operations Briefs run apart
- **AND** two-lane whole-file headroom ≥ 20% per shard vs. 225 s
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review use distinct shards
- **AND** Delivery Operations and Operator Workflow run apart
- **AND** cap companion lanes at 140 s for Delivery Operations and 145 s for Protected Finish

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying four current macOS shards
- **THEN** place Protected Finish, Low-Touch Delivery and both Direct-CLI review suites first on distinct shards
- **AND** Goal-First PR-fix lineage shares Protected Finish's shard
- **AND** Protected Finish explicitly runs apart from Direct-CLI review runtime
- **AND** max shard sum ≤ 1.001 × min, preserving all named separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage use distinct shards
- **AND** Candidate Review runs apart from Delivery Operations, Supervisor, and Read-Only Review
- **AND** two-lane whole-file headroom ≥ 8% per shard vs. 160 s

#### Scenario: Balanced macOS replay estimates

- **WHEN** splitting current Blacksmith macOS files two ways
- **THEN** separate both PR-fix lineage suites and both Direct-CLI review suites
- **AND** keep `review-incremental.test.mjs` and `review-candidate.test.mjs` on opposite shards through placement and refinement
- **AND** Protected Finish runs apart from Low-Touch Delivery, and Delivery Operations from its Supervisor suite
- **AND** place pairs first, then others by estimated load
- **AND** per shard, median-weight sum ≤ 255 s (max/min ≤ 1.005 on the recorded 89-file replay) and median-weight two-lane whole-file peak ≤ 125 s
- **AND** independently require max/min ≤ 1.005 for the live 95-file layout using per-shard sums of active spans from run `52972684484`
- **AND** two-lane per-shard sum/peak ≤ 270/135 seconds in runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** two-lane per-shard sum/peak ≤ 277.3/139 seconds in run `48723594760`, whose spans force one shard to reach at least 277.238 seconds
- **AND** replaying the fixed `53251720752` attempt 2 sample detects the original excessive peak and gap against observed test spans of 279 and 245 seconds
- **AND** each original shard prediction differs from its corresponding observed span by at most 25 seconds. If either exceeds that bound or the replay misses either failure, reject the projection pending further evidence
- **AND** on the revised layout the same concurrent replay projects a test peak below 248 seconds and a gap of at most 20 seconds, reserving 12 seconds per job for overhead
- **AND** print both signed original residuals (predicted seconds minus 279 for shard 1 and minus 245 for shard 2) alongside the revised projection. The projected peak includes no allowance for the 25-second error bound
- **AND** for hosted verification both `blacksmith-6vcpu-macos-latest` jobs (1/2 and 2/2) in the same standard `Verify skills` PR attempt pass within 260 seconds each with a test span gap of at most 20 seconds
- **AND** compare test spans and overhead separately while counting all overhead in job walls. Defer acceptance if either job lacks complete non-empty steps, suffers a runner outage or cancellation, or has a documented unrelated load, setup, build or infrastructure anomaly

#### Scenario: Credit the hosted performance target

- **WHEN** assessing hosted baselines, 225/195 s job targets or the five-minute matrix target
- **THEN** credit only with comparable hosted wall times for all required jobs and all eleven historical jobs below five minutes
- **AND** Windows/macOS ranges for Waves 47 and 48 are 2m19s–4m42s/3m03s–3m43s and 2m09s–5m09s/2m08s–3m43s
- **AND** Windows/macOS ranges in seconds for Waves 53–55 are 171–241/104–245, 148–253/140–205 and 175–324/197–255
- **AND** on the same scale, Wave 56 #487 had 151–327/132–221 and Wave 57 #491 and #492 had 181–300/113–230 and 166–272/86–240
- **AND** Wave 58 #497 had 158–326/180–282 and Wave 59 #502 had 139–316/127–261
- **AND** local balancing assigns heaviest files first to the lighter of two modeled lanes, excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying eight Windows shards with the Wave 57–59 hosted inputs above
- **THEN** cap two-lane peak/shard sum respectively at 195/350, 200/330 and 180/330 s

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying four macOS shards with the Wave 57–59 hosted inputs above
- **THEN** cap two-lane peak/shard sum respectively at 145/280, 160/315 and 150/290 s

#### Scenario: Place measured Windows shards

- **WHEN** splitting twelve Windows Blacksmith jobs
- **THEN** for anchors and companions use active spans, then rounded same-OS medians, and fixture estimates only if both are unavailable
- **AND** on the `52506583519` replay cap maximum load at 511,239 ms, companions of anchors ≥ 488,000 ms at 2,500 ms and all remaining sums below 485,000 ms with max/min ≤ 1.35
- **AND** fix replay anchors. Separate live Supervisor suites and spread Briefs, integration, Goal-First and Low-Touch

### Requirement: Blacksmith Windows replay seed validation

`partitionTestFiles` SHALL take `blacksmithWindowsHotspots` as an array of string arrays or throw a descriptive `TypeError`. Groups extend built-ins only on `win32/6`, which SHALL validate seeds before placement and preserve both rule sets during refinement.

#### Scenario: Reject conflicting seeds

- **WHEN** a caller rule separates two files in a seed group
- **THEN** fail with a descriptive error

#### Scenario: Reject malformed caller hotspot groups

- **WHEN** the option or group is not an array or an entry is not a string
- **THEN** throw a `TypeError` naming the option and expected shape

### Requirement: Windows shell discovery for native test children

The shard launcher and direct synchronous fixtures SHALL share a Windows PATH fallback for inherited environments. They SHALL preserve existing PATH entries and key casing, parent state, fixture bindings and shard assignments.

#### Scenario: Git supplies a missing shell
- **WHEN** a Windows shard child or direct fixture inherits a PATH containing Git for Windows but no resolvable `sh.exe`
- **THEN** the helper appends only missing Git directories that contain `sh.exe`, in the order `usr\bin` followed by `bin`
- **AND** a direct delivery operations fixture with additional bindings can run `sh` without the shard launcher

#### Scenario: Explicit tool isolation
- **WHEN** a fixture supplies a custom environment that removes, empties or replaces PATH to exclude the shell
- **THEN** the fixture retains that environment even if the replacement PATH exposes Git
- **AND** a missing shell remains observable as a spawn error

#### Scenario: No fallback needed or available
- **WHEN** a shell already resolves, no eligible Git shell exists, or the platform is outside Windows
- **THEN** shell discovery leaves the child environment unchanged

### Requirement: Windows cancellation race handling

Only the Windows `taskkill` cancellation path SHALL treat `ESRCH` from `process.kill(child.pid, 0)` as confirmed exit after failed termination. Probe success, `EPERM` or another error SHALL fail closed with `Unconfirmed process tree cancellation` and attempt `child.kill()`; POSIX process-group handling remains unchanged.

#### Scenario: Windows taskkill races child exit

- **WHEN** Windows taskkill fails and `process.kill(child.pid, 0)` throws `ESRCH`
- **THEN** retain the original failure

#### Scenario: Windows taskkill probe finds a live child

- **WHEN** Windows taskkill fails and the liveness probe succeeds
- **THEN** report `Unconfirmed process tree cancellation` and attempt to kill the child

#### Scenario: Windows taskkill probe is inconclusive

- **WHEN** Windows taskkill fails and the liveness probe throws `EPERM` or another error
- **THEN** report `Unconfirmed process tree cancellation` and attempt to kill the child

### Requirement: Sharded job layout estimates

The runner SHALL use recorded worker estimates when their count matches the effective worker count; otherwise it SHALL divide the total recorded file estimate by that count. Sharded jobs SHALL sort by descending estimate, filename and shard index.

#### Scenario: Worker count differs from recorded estimates

- **WHEN** a sharded file's effective worker count differs from the number of recorded worker estimates
- **THEN** each job uses the total file estimate divided by the effective count
- **AND** the resulting jobs are sorted by descending estimate, filename and shard index

#### Scenario: Worker count matches recorded estimates

- **WHEN** a sharded file's effective worker count matches the number of recorded worker estimates
- **THEN** its jobs use the recorded worker estimates

### Requirement: Blacksmith placement calibration after fixture growth

The scheduler SHALL account for imported fixture work in its owning suite when balancing Windows twelve-way and macOS two-way layouts. Calibration SHALL retain separate whole-job observations, measured file spans and fallback estimates.

#### Scenario: Replay the Wave 56 observation

- **WHEN** reading run `52749950330` in shard order
- **THEN** Windows job seconds are 390, 265, 1018, 601, 364, 417, 469, 353, 431, 327, 244 and 252 and macOS job seconds are 359 and 265
- **AND** no job duration or residual is used as a measured file span, including the single-suite Windows 4/12 job

#### Scenario: Compare eligible assignments

- **WHEN** scoring the original and proposed assignments with the same per-platform estimates
- **THEN** strictly reduce Windows 3/12 below 1,061,439 ms and the documentation cohort below 12 companions and 249,629 ms of companion work without increasing the Windows maximum
- **AND** reduce the macOS sum gap below 77,839 ms or retain the original assignment with exhaustive evidence that no eligible move or swap improves it within replay bounds
- **AND** preserve anchor positions, hotspot separation, all historical replay ceilings and exact inventory coverage

#### Scenario: Reproduce the partition

- **WHEN** supplying the same inventory in forward and reverse order for each target layout on any supported host
- **THEN** ordered shard contents match for that layout and every suite occurs once
- **AND** estimates remain independent of live timings, host speed and local paths

### Requirement: Predict long native suites

The scheduler SHALL independently discover documentation, docs-site, openspec-policy-context, wave-train-watchdog, wave-train-runner-derivation and the base, custody, closeout, recovery, guards and settlement suites of wave-train-runner-tick.

#### Scenario: Linux batches small suites

- **WHEN** scheduling the complete inventory
- **THEN** each promoted suite runs outside shared batches and documentation runs without importing them

#### Scenario: Split tick work

- **WHEN** scheduling the six tick suites on Windows twelve ways
- **THEN** assign distinct shards, exclude the helper and keep companions below 45 s each and below 15 s combined for settlement
- **AND** separate Protected Finish, Candidate Review and Goal-First
- **AND** separate Task-Guided, Protected Finish and Portfolio
- **AND** preserve every case, assertion, bounded child isolation and positive recursive removal retries

#### Scenario: Measure Linux separately

- **WHEN** calibrating tick files on Linux
- **THEN** collect TEST_SHARD_TIMINGS_MS via isolated targeted runs and keep small-suite batching in ordinary Linux CI
- **AND** require all 15 live Blacksmith PR jobs green within 270 seconds each to accept the split

#### Scenario: Check Blacksmith Windows and macOS partitions

- **WHEN** replaying the active placement calibration on deterministic shards
- **THEN** score single workers by file span and parallel suites by peak worker estimate bounded by the measured same-OS file span
- **AND** warn above 200000 ms and escalate the warning above 240000 ms without failing on duration
- **AND** missing or stale calibration fails validation
