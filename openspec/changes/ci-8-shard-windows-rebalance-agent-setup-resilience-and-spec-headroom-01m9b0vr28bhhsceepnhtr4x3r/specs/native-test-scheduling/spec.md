## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, three macOS jobs and eight Windows jobs. Each job SHALL execute its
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
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the three heaviest files occupy distinct shards
- **AND** each shard estimates less than 270 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use the mean file wall times from Wave 27 runs `48071126217` and `48073800005`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the three macOS jobs for the current inventory
- **THEN** use file wall times from the same Wave 27 runs in a 1:3 ratio favoring `48073800005`, rounded to the nearest 100 milliseconds to support the existing hotspot separations
- **AND** exact coverage and determinism still apply

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target or the Wave 26 five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all twelve jobs below five minutes. Model each shard with the two-lane schedule that assigns files from heaviest to lightest to the lane with the least accumulated weight. The model excludes setup, build and contention

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL assign whole files in descending estimated duration to the least-loaded eligible shard, using the platform job weight registry when available. Windows and macOS assignments SHALL separate the specified hotspots. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject malformed or out-of-range shard selections before running tests and SHALL support filename and JSON inspection without executing the selected files.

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

- **WHEN** the current test inventory is partitioned into three macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Goal-First PR-fix lineage and Direct-CLI review runtime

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

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning the current native CI inventory
- **THEN** Windows places delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** macOS places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning the current inventory for eight Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler

## ADDED Requirements

### Requirement: Windows agent setup fixture resilience

Windows agent setup fixtures SHALL use bounded retries for transient cleanup locks and missing shim PID witnesses while preserving execution and settlement checks.

#### Scenario: Locked fixture directory

- **WHEN** recursive Windows fixture cleanup encounters a temporary EBUSY or EPERM
- **THEN** retry within a fixed budget and report a persistent error

#### Scenario: Cold shim launch

- **WHEN** the Windows timeout probe returns without a descendant PID witness
- **THEN** retry with a fresh witness path and bounded backoff
- **AND** fail with attempt timing and launch progress if no attempt produces a witness

#### Scenario: Witnessed timeout

- **WHEN** the probe sees a descendant PID witness
- **THEN** require version discovery to report unavailable, elapsed time of at least 5,000 milliseconds and an ESRCH result when checking the PID
