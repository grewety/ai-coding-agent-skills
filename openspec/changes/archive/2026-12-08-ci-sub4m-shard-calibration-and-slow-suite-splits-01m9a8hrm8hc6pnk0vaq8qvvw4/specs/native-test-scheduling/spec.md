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
- **THEN** the estimates use the Wave 21 per-file timing export and measured local split-suite proportions
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the three macOS jobs for the current inventory
- **THEN** the estimates use the Wave 21 per-file timing export and measured local split-suite proportions
- **AND** exact coverage and determinism still apply

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 255-second native shard target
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

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

### Requirement: Superseded verification cancellation

The verification workflow SHALL group runs by workflow and Git ref and cancel superseded runs for that group. Pull-request verification and native verification on pushes to main SHALL remain enabled.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request or main
- **THEN** the newer run supersedes queued or running verification for that ref
- **AND** verification for distinct refs remains independently scheduled

## ADDED Requirements

### Requirement: Independently scheduled PR-fix lineage and Direct-CLI review suites

The PR-fix lineage and Direct-CLI review tests SHALL each run through two
independently scheduled test files and preserve each existing test and its
eligibility to run on each platform.

#### Scenario: Discover the split suite coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes both PR-fix lineage suites and both Direct-CLI review suites
- **AND** each existing test is registered once with its existing platform and opt-in guards
