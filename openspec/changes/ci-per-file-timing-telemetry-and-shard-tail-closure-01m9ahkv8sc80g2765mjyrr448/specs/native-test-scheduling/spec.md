## MODIFIED Requirements

### Requirement: Duration-weighted test-file partitioning
The shard command SHALL assign whole files in descending estimated duration
to the least-loaded eligible shard, using the platform job weight registry
when available. Windows and macOS assignments SHALL separate the specified
hotspots. Assignments SHALL be deterministic, disjoint and nonempty.

#### Scenario: Inspect weighted shards

- **WHEN** all shards for a valid total are listed for the same platform and inventory
- **THEN** the lists contain every discovered test file exactly once across all shards
- **AND** repeated invocations yield the same lists
- **AND** inspection supports a filename list and JSON without starting tests

#### Scenario: Separate Windows hotspots

- **WHEN** the current test inventory is partitioned into six Windows shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery-operations briefs and OpenSpec integration occupy different shards

#### Scenario: Separate macOS hotspots

- **WHEN** the current test inventory is partitioned into three macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime shares a shard with neither PR-fix lineage suite

#### Scenario: Separate former native tail cohorts

- **WHEN** the current Windows or macOS CI inventory is partitioned
- **THEN** the leading suites from each former calibrated tail cohort occupy distinct shards
- **AND** the regression checks identify those suites independently of the scheduler's hotspot constraints

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate the Wave 23 tail suites

- **WHEN** the current Windows or macOS CI inventory is partitioned
- **THEN** the leading suites from the slow Wave 23 jobs are distributed across shards to reduce contention

## ADDED Requirements

### Requirement: Measured shard file durations

Explicit shard runs SHALL emit one final JSON timing summary in filename order. The summary SHALL use original test filenames and measured wall milliseconds. A split file spans its first process start through its last process exit.

#### Scenario: Report the completed shard

- **WHEN** a shard executes test files or the fixture runner is invoked with `TEST_SHARD_TIMINGS=1`
- **THEN** the final `TEST_SHARD_TIMINGS_MS` line reports one entry per selected file
- **AND** a file with incomplete timing is marked null
