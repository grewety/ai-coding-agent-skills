## ADDED Requirements

### Requirement: Independently scheduled OpenSpec integration and low-touch delivery fixtures

The fixture runner SHALL preserve coverage and platform guards while splitting
OpenSpec integration and low-touch delivery among duration-weighted workers.

#### Scenario: Expand integration and low-touch fixture capacity

- **WHEN** the runner has capacity for four fixture workers
- **THEN** each of the two suites assigns each test to exactly one of four workers using proportional per-test estimates
- **AND** standalone invocation registers each test with its existing guards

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
- **AND** each shard estimates less than 153 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS test inventory is partitioned for historical two-shard replay
- **THEN** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** each shard estimates less than 300 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use file wall times from Wave 36 PR #403 (run `48204800572`), rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use file wall times from Wave 36 PR #403 (run `48204800572`), rounded to the nearest 100 milliseconds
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
- **AND** each shard estimates less than 151 seconds in the two-lane whole-file model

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
- **THEN** each PR-fix lineage suite assigns one test to each of four workers using proportional per-test estimates
- **AND** standalone invocation registers each test with its existing guards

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

- **WHEN** the current test inventory is partitioned into two or four macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Direct-CLI review runtime
- **AND** low-touch delivery occupies a different shard from Task-Guided PR-fix lineage

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** the current inventory is partitioned into four macOS CI shards
- **THEN** the Briefs and Supervisor suite files occupy different shards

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

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** scheduling the eight Windows jobs or replaying the two- or four-shard macOS inventory
- **THEN** Windows places incremental review apart from OpenSpec integration
- **AND** macOS places incremental review apart from delivery runtime
- **AND** the two-shard macOS replay also places incremental review apart from Direct-CLI review receipts

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** scheduling the eight Windows jobs or the four macOS jobs
- **THEN** Windows places incremental review apart from Direct-CLI review receipts
- **AND** macOS places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** scheduling the eight Windows jobs or the four macOS jobs
- **THEN** Windows places OpenSpec integration apart from Direct-CLI review receipts
- **AND** macOS places Task-Guided PR-fix lineage apart from delivery runtime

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
- **THEN** it assigns each test to exactly one of three workers using proportional per-test estimates that retain the established weights of the Windows-enabled fixtures
- **AND** standalone invocation registers every test with its existing guards
- **AND** macOS and Linux fallback replay tests use calibrated fixture estimates and retain their Windows skip guards
