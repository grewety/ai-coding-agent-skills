## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered `tests/*.test.mjs` inventory exactly once per operating system, using one Ubuntu job, two macOS jobs and four Windows jobs. Each job SHALL execute its selected files through the existing platform fixture scheduler and run the distribution build. The required `verify` check SHALL require every native matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the four shards use Windows-specific estimate weights calibrated from PR #313
- **AND** the four heaviest suites land on distinct shards
- **AND** delivery operations runs apart from OpenSpec integration, and direct review runs apart from delivery operations and low-touch review
- **AND** the highest estimated load is at most 1.02 times the lowest
- **AND** the six-minute wall-clock target is credited only after comparable hosted measurements

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the two shards use macOS-specific estimate weights calibrated from PR #313
- **AND** PR-fix lineage runs apart from delivery runtime and direct review
- **AND** the highest estimated load is at most 1.02 times the lowest
- **AND** the six-minute wall-clock target is credited only after comparable hosted measurements
