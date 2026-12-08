## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, two macOS jobs and four Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the four shards use Windows-specific duration estimates
- **AND** the estimated heaviest shard takes at most 360 seconds and at most 1.10 times the estimated lightest shard's duration
- **AND** the wall-clock target is credited only after comparable hosted measurements
