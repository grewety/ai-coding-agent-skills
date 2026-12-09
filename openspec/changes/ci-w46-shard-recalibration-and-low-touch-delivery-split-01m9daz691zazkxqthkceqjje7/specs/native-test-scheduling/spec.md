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
- **THEN** use the Wave 46 PR #453 run `48295065248` file spans rounded up to 100 ms
- **AND** use the hosted Task-Guided and Goal-First lineage spans of 117,140 ms and 86,705 ms
- **AND** scale the hosted Low-Touch Delivery span by the measured new-to-previous four-worker peak ratio before rounding

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use the Wave 46 PR #453 run `48295065248` file spans rounded up to 100 ms
- **AND** use the hosted Task-Guided and Goal-First lineage spans of 76,970 ms and 85,989 ms
- **AND** scale the hosted Low-Touch Delivery span by the same four-worker peak ratio before rounding

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered file has a calibrated Windows and macOS weight of at least 100 ms
- **AND** exact coverage and determinism apply

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.002 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** each shard estimates less than 175 seconds in the two-lane whole-file model

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites are placed first and occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard, preserving all named hotspot separations
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** each shard leaves at least eight percent headroom against 160 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS inventory is partitioned for historical two-shard replay
- **THEN** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** each shard leaves at least eight percent headroom against 315 seconds in the two-lane whole-file model

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 46 hosted baseline from PR #453 run `48295065248`, the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the five-minute matrix target requires all thirteen jobs below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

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
