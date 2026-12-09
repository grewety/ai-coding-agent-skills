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
- **THEN** use the Wave 45 PR #448 run `48283298685` file spans rounded up to 100 ms
- **AND** use the measured 48,634 ms read-only review span and project each lineage span by its new-to-previous four-worker peak ratio before rounding

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use the Wave 45 PR #448 run `48283298685` file spans rounded up to 100 ms
- **AND** use the measured 52,592 ms read-only review span and project each lineage span by the same four-worker peak ratio before rounding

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
- **AND** each shard estimates less than 150 seconds in the two-lane whole-file model

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard, preserving all named hotspot separations
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** each shard estimates less than 170 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS inventory is partitioned for historical two-shard replay
- **THEN** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** each shard estimates less than 340 seconds in the two-lane whole-file model

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 45 hosted baseline from PR #448 run `48283298685` (2m03s–4m21s on Windows and 3m40s–4m57s on macOS), the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the five-minute matrix target requires all thirteen jobs below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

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
