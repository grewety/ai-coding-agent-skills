## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, four macOS jobs and eight Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** macOS verification runs shards 1/4 through 4/4
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use the Wave 41 PR #428 run `48253465215` file spans rounded to the nearest 100 ms
- **AND** use the longest remeasured Windows fixture worker as a floor for the already sharded Goal-First lineage file span and round an increase up to 100 ms

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use the Wave 41 PR #428 run `48253465215` file spans rounded to the nearest 100 ms
- **AND** apply the same proportional Goal-First lineage increase to the macOS hosted file span and round an increase up to 100 ms

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered file has a calibrated Windows and macOS weight of at least 100 ms
- **AND** exact coverage and determinism apply

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** each shard estimates less than 185 seconds in the two-lane whole-file model

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** the four heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** each shard estimates less than 145 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS inventory is partitioned for historical two-shard replay
- **THEN** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** each shard estimates less than 300 seconds in the two-lane whole-file model

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 41 targets of approximately 210 seconds for Windows and 195 seconds for macOS, the prior 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the five-minute matrix target requires all thirteen jobs below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require recorded per-test durations for Briefs, Operator
Workflow, incremental review, and Goal-First PR-fix lineage. Fixture discovery
SHALL isolate its machine-readable result from Node test reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** a scheduling test discovers the fixtures in any of these suites
- **THEN** each fixture name has its own positive integer duration entry
- **AND** the configured worker estimates account for the complete recorded fixture duration

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent test runs fixture discovery in an evaluation child
- **THEN** the child has no inherited Node test context and emits a framed fixture inventory

## ADDED Requirements

### Requirement: Duration-weighted Goal-First lineage fixtures

The fixture scheduler SHALL assign each Goal-First PR-fix lineage test to one
worker by measured duration when running the suite in sharded mode.

#### Scenario: Schedule the lineage fixtures

- **WHEN** a sharded run selects the Goal-First lineage suite
- **THEN** Windows and macOS use up to four workers bounded by available fixture concurrency
- **AND** Linux uses at most two workers when it has up to four available CPUs
- **AND** each fixture retains its existing assertions and isolation

#### Scenario: Run the suite directly

- **WHEN** Node runs the Goal-First lineage test file directly
- **THEN** all four tests register and execute
