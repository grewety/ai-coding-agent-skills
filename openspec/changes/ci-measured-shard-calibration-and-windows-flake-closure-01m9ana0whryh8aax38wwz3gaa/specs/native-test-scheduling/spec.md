## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, three macOS jobs and six Windows jobs. Each job SHALL execute its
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
- **AND** the six heaviest files occupy distinct shards
- **AND** at most one shard contains a file above 270 seconds, with a maximum per-file estimate of 280 seconds

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the three heaviest files occupy distinct shards and every file estimate is at most 255 seconds

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the six Windows jobs for the current inventory
- **THEN** each weight is the mean of the file's measured Windows durations in Wave 24 runs `48039067160` and `48043005806`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the three macOS jobs for the current inventory
- **THEN** each weight is the mean of the file's measured macOS durations in the same two Wave 24 runs, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target
- **THEN** it credits the target only after comparable hosted wall-clock measurements

### Requirement: Measured shard file durations

Explicit shard runs SHALL emit one final JSON timing summary in filename order. The summary SHALL use original test filenames and measured wall milliseconds. A split file spans its first process start through its last process exit. The runner SHALL report null for an affected file when its timing record is missing, unreadable, malformed, or incomplete and SHALL preserve the test exit status.

#### Scenario: Report the completed shard

- **WHEN** a shard executes test files or the fixture runner is invoked with `TEST_SHARD_TIMINGS=1`
- **THEN** the final `TEST_SHARD_TIMINGS_MS` line reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a fixture leaves a truncated or invalid timing record
- **THEN** the final timing summary reports null for that test file and retains complete measurements for other files
- **AND** the runner returns the test exit status

## ADDED Requirements

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL assign whole files in descending estimated duration to the least-loaded eligible shard, using the platform job weight registry when available. Windows and macOS assignments SHALL separate the specified hotspots. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject malformed or out-of-range shard selections before running tests and SHALL support filename and JSON inspection without executing the selected files.

#### Scenario: Inspect weighted shards

- **WHEN** all shards for a valid total are listed for the same platform and inventory
- **THEN** the lists contain every discovered test file exactly once across all shards
- **AND** repeated invocations yield the same lists

#### Scenario: Separate Windows hotspots

- **WHEN** the current test inventory is partitioned into six Windows shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery-operations briefs and OpenSpec integration occupy different shards
- **AND** delivery runtime and Task-Guided PR-fix lineage occupy different shards

#### Scenario: Separate macOS hotspots

- **WHEN** the current test inventory is partitioned into three macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from each PR-fix lineage suite and Direct-CLI review runtime

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** the current Windows or macOS CI inventory is partitioned
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor occupy different shards
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime occupy different shards, and low-touch delivery and delivery-operations supervisor occupy different shards
- **AND** on macOS, Direct-CLI review runtime, Task-Guided PR-fix lineage, and low-touch delivery occupy three distinct shards
- **AND** on macOS, incremental review, protected finish, and Goal-First PR-fix lineage occupy three distinct shards
- **AND** on macOS, Task-Guided PR-fix lineage and incremental review occupy different shards
- **AND** regression tests name the cohorts independently of the scheduler's hotspot groups

## REMOVED Requirements

### Requirement: Duration-weighted test-file partitioning

**Reason**: Replaced by `Duration-weighted test-file partitioning with hotspot separation`, which retains the partitioning contract and consolidates the two tail cohort scenarios.
