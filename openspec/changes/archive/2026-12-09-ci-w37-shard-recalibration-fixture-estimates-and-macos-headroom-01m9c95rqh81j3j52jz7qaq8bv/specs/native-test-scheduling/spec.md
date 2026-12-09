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

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** the eight heaviest files occupy distinct shards
- **AND** each shard estimates less than 185 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS test inventory is partitioned for historical two-shard replay
- **THEN** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** each shard estimates less than 300 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use file wall times from Wave 37 PR #408 (run `48209622051`), rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use file wall times from Wave 37 PR #408 (run `48209622051`), rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered test file has both a Windows and a macOS calibrated weight

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target or the Wave 26 five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all thirteen current jobs below five minutes. Model each shard with the two-lane schedule that assigns files from heaviest to lightest to the lane with the least accumulated weight. The model excludes setup, build and contention
- **AND** the four-job macOS estimate and its guard are separate from the 270-second job and 300-second matrix hosted targets

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** the four heaviest files occupy distinct shards
- **AND** each shard estimates less than 145 seconds in the two-lane whole-file model

### Requirement: Independently scheduled delivery-operations suites

The delivery-operations tests SHALL run through three independently scheduled
test files and preserve each existing test and its eligibility to run on
each platform.

#### Scenario: Discover delivery-operations coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes all three delivery-operations suite files
- **AND** each existing test is registered once with its existing platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** the native fixture runner schedules the Briefs or Supervisor suite with capacity for exactly three fixture shards
- **THEN** the suite runs in three worker processes and every test is assigned to exactly one worker
- **AND** a standalone Node test invocation registers every test with its existing guards

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** the runner schedules the Supervisor suite with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using existing per-fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and standalone invocation registers each test with its existing guards

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the runner schedules the remaining delivery-operations suite with capacity for three fixture shards
- **THEN** the suite and its imported workflow tests are distributed across three workers, with each test assigned to exactly one worker
- **AND** standalone invocation registers each test with its existing guards

#### Scenario: Weight delivery-operations fixtures

- **WHEN** the runner distributes Briefs, Supervisor or the remaining delivery-operations fixtures
- **THEN** per-fixture estimates derived from measured test durations guide the distribution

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

### Requirement: Independently scheduled incremental review fixtures

The fixture runner SHALL preserve incremental review coverage and test guards while assigning tests to weighted fixture shards.

#### Scenario: Split the incremental review fixtures

- **WHEN** the fixture runner schedules incremental review with capacity for three fixture shards
- **THEN** it assigns each test to exactly one of three workers using per-test estimates scaled proportionally to the 56.5-second macOS file span in Wave 37 PR #408 (run `48209622051`)
- **AND** standalone invocation registers every test with its existing guards
- **AND** macOS and Linux fallback replay tests retain their Windows skip guards

## ADDED Requirements

### Requirement: Independently scheduled Operator Workflow fixtures

The fixture runner SHALL preserve Operator Workflow coverage and platform guards while splitting its tests by estimated duration.

#### Scenario: Expand Operator Workflow fixture capacity

- **WHEN** the runner schedules the Operator Workflow suite with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using existing per-fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and Linux retains its low-CPU cap
- **AND** standalone invocation registers each test with its existing guards
