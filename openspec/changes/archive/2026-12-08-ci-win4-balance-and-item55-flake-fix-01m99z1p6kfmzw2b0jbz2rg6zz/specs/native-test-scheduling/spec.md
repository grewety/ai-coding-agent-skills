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
- **THEN** the four shards use Windows-specific duration estimates calibrated from Wave 18 observations
- **AND** each of the four heaviest suites lands on a distinct shard
- **AND** direct review runs on a different shard from delivery operations and low-touch review
- **AND** the first shard takes a hotspot from the former fourth shard and those hotspots are spread across at least three jobs
- **AND** the estimated heaviest shard takes at most 360 seconds and at most 1.05 times the estimated lightest shard's duration
- **AND** the wall-clock target is credited only after comparable hosted measurements

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the two shards use macOS-specific duration estimates calibrated from Wave 17 observations
- **AND** direct review runs on a different shard from PR-fix lineage, protected finish and incremental review
- **AND** the estimated heaviest shard takes at most 1.05 times the estimated lightest shard's duration
- **AND** the six-minute wall-clock target per shard is credited only after comparable hosted measurements
