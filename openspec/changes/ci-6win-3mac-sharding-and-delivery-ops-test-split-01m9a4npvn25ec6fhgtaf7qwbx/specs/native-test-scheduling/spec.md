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
- **THEN** the six shards use platform weights calibrated from Wave 20 and the local delivery-operations split timings
- **AND** the highest estimated load is at most 1.02 times the lowest and at most 300 seconds
- **AND** the five-minute wall-clock target is credited only after comparable hosted measurements

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the three shards use platform weights calibrated from Wave 20 and the local delivery-operations split timings
- **AND** the highest estimated load is at most 1.02 times the lowest and at most 300 seconds
- **AND** the five-minute wall-clock target is credited only after comparable hosted measurements

### Requirement: Superseded verification cancellation

The verification workflow SHALL group runs by workflow and Git ref and cancel superseded runs for that group. Pull-request verification and native verification on pushes to main SHALL remain enabled.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request or main
- **THEN** the newer run supersedes queued or running verification for that ref
- **AND** verification for distinct refs remains independently scheduled

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the six Windows jobs for the current inventory
- **THEN** the estimates account for Wave 20 job timings and the local delivery-operations split timings
- **AND** the existing exact-coverage, determinism, time and spread requirements still apply

## ADDED Requirements

### Requirement: Independently scheduled delivery-operations suites

The delivery-operations tests SHALL run through three independently scheduled
test files and preserve each existing test and its eligibility to run on
each platform.

#### Scenario: Discover delivery-operations coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes all three delivery-operations suite files
- **AND** each existing test is registered once with its existing platform and opt-in guards
