## MODIFIED Requirements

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
