## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, two macOS jobs and eight Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the eight heaviest files occupy distinct shards
- **AND** each shard estimates less than 270 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.01 times the lowest
- **AND** the two heaviest files occupy distinct shards
- **AND** each shard estimates less than 460 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use the mean file wall times from Wave 27 runs `48071126217` and `48073800005`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two macOS jobs for the current inventory
- **THEN** use file wall times from Wave 31 run `48170911092`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered test file has both a Windows and a macOS calibrated weight

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target or the Wave 26 five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all eleven jobs below five minutes. Model each shard with the two-lane schedule that assigns files from heaviest to lightest to the lane with the least accumulated weight. The model excludes setup, build and contention
- **AND** two macOS jobs reduce overlap between contending macOS runners at the cost of more work per job. The approximately 454-second two-lane estimate and its guard are separate from the 270-second job and 300-second matrix hosted targets

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL place whole files by descending estimated duration on the least-loaded eligible shard. Files without a calibrated platform weight, including newly added files, SHALL use the fixture estimator. Windows and macOS shards SHALL separate the specified hotspots. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before running tests and support filename and JSON inspection without execution.

#### Scenario: Inspect weighted shards

- **WHEN** all shards for a valid total are listed for the same platform and inventory
- **THEN** the lists contain every discovered test file exactly once across all shards
- **AND** repeated invocations yield the same lists

#### Scenario: Separate Windows hotspots

- **WHEN** the current test inventory is partitioned into eight Windows shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery-operations briefs and OpenSpec integration occupy different shards
- **AND** delivery runtime and Task-Guided PR-fix lineage occupy different shards

#### Scenario: Separate macOS hotspots

- **WHEN** the current test inventory is partitioned into two macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Direct-CLI review runtime
- **AND** low-touch delivery occupies a different shard from Task-Guided PR-fix lineage

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** the current Windows or macOS CI inventory is partitioned
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor occupy different shards
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime occupy different shards, and low-touch delivery and delivery-operations supervisor occupy different shards
- **AND** on macOS, Direct-CLI review runtime occupies a different shard from low-touch delivery
- **AND** on macOS, incremental review occupies a different shard from protected finish
- **AND** regression tests name the cohorts independently of the scheduler's hotspot groups

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning the current native CI inventory
- **THEN** Windows places delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** macOS places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning the current inventory for eight Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler
