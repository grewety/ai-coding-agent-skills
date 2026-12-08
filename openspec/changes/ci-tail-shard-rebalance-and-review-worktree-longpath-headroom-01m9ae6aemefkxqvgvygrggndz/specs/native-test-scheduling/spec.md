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
- **THEN** the highest estimated load is at most 1.10 times the lowest and at most 255 seconds
- **AND** the six heaviest files occupy distinct shards

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest estimated load is at most 1.10 times the lowest and at most 255 seconds
- **AND** the three heaviest files occupy distinct shards

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the six Windows jobs for the current inventory
- **THEN** the estimates adjust prior per-file weights using the former shards' Wave 22 elapsed job times
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the three macOS jobs for the current inventory
- **THEN** the estimates adjust prior per-file weights using the former shards' Wave 22 elapsed job times
- **AND** exact coverage and determinism still apply

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target
- **THEN** it credits the target only after comparable hosted wall-clock measurements

### Requirement: Duration-weighted test-file partitioning

The shard command SHALL deterministically assign whole test files to the
least-loaded eligible shard in descending estimated duration order, using
platform estimates when available. The native Windows and macOS matrices
SHALL separate the specified hotspot pairs. The command SHALL produce
disjoint and nonempty assignments. It SHALL support inspecting a selected
shard as a filename list or JSON without executing tests and SHALL reject
invalid shard selections before executing tests.

#### Scenario: Inspect weighted shards

- **WHEN** all shards for a valid total are listed for the same platform and inventory
- **THEN** the lists contain every discovered test file exactly once across all shards
- **AND** repeated invocations yield the same lists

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
- **AND** the regression checks identify those suites independently of the scheduler's hotspot pairs

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests
