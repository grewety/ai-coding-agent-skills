---
metadata_version: 1
artifact: spec
capability: native-test-scheduling
---
# native-test-scheduling Specification

## Purpose

Define how the test runner schedules isolated native fixtures across processes on
macOS and Windows, keep the default bound safe for deadline-sensitive fixtures,
and require same-runner evidence before any higher concurrency is credited.

## Requirements

### Requirement: Bounded native fixture concurrency

Without a valid concurrency override, the test runner SHALL schedule sharded
native fixture runs with at most the smaller of the platform process limit —
four processes on macOS and other platforms, eight on Windows — and the
available parallelism, and SHALL never schedule fewer than one process.

#### Scenario: Sharded macOS run

- **WHEN** a sharded native run starts on macOS reporting three available CPUs without a concurrency override
- **THEN** the runner schedules at most three concurrent fixture processes
- **AND** every fixture keeps its private home, temporary and Git configuration paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** a sharded native run starts on macOS reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most four concurrent fixture processes

#### Scenario: Sharded Windows run

- **WHEN** a sharded native run starts on Windows reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most eight concurrent fixture processes

#### Scenario: Single available CPU

- **WHEN** a sharded native run starts on a host reporting one available CPU
- **THEN** the runner schedules exactly one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL keep `--serial` at one fixture process and unsharded native
runs at the smaller of four processes and available parallelism, ignoring any
environment concurrency override. Configured shard counts, duration estimates,
job ordering and fixture isolation SHALL NOT depend on the concurrency override,
except that effective per-file shards are bounded by effective concurrency.

#### Scenario: Serial inventory

- **WHEN** the selected inventory runs with `--serial`
- **THEN** the runner uses exactly one fixture process
- **AND** an environment concurrency override does not change that

#### Scenario: Unsharded native run

- **WHEN** an unsharded native run starts on a host reporting eight available CPUs
- **THEN** the runner schedules at most four concurrent fixture processes
- **AND** an environment concurrency override does not change that

### Requirement: Bounded concurrency override

The runner SHALL accept an integer environment override for sharded native
fixture concurrency, SHALL bound it to 1 through 32 processes, SHALL ignore
malformed or non-positive values, and SHALL NOT let it override serial or
unsharded paths.

#### Scenario: Valid override

- **WHEN** a sharded native run starts with an override of 6
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Malformed or non-positive override

- **WHEN** a sharded native run starts with a non-numeric, zero, negative or fractional override
- **THEN** the runner ignores the override
- **AND** the computed bound applies

#### Scenario: Excessive override

- **WHEN** a sharded native run starts with an integer override larger than 32
- **THEN** the runner clamps the override to 32 processes

### Requirement: Same-runner performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and
Windows verification jobs for each measured runner class, together with the
five slowest suites, before crediting any performance target for native
scheduling. For a sharded matrix, the measured completion time SHALL include
all required shards for that platform. Material slowdown, new timeouts,
out-of-memory failures or new fixture flakes SHALL be treated as abort
conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes job partitioning or the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a candidate raises the default native concurrency and the same-runner measurement shows new fixture timeouts or no material wall-time reduction
- **THEN** the candidate is not credited and the default bound is retained or the override is lowered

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
- **AND** at most one shard contains a file above 270 seconds, with a maximum per-file estimate of 282 seconds

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the three heaviest files occupy distinct shards and every file estimate is at most 255 seconds

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the six Windows jobs for the current inventory
- **THEN** use the midpoint of each available Windows duration range from Wave 25 runs `48051278185` and `48053480759`, retaining Wave 24 weights for files without supplied measurements
- **AND** replace the protected finish, low-touch delivery and Direct-CLI review receipts estimates with their Wave 26 Windows timings of 222, 141 and 62 seconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the three macOS jobs for the current inventory
- **THEN** use the midpoint of each available macOS duration range from the same two Wave 25 runs, retaining Wave 24 weights for files without supplied measurements
- **AND** exact coverage and determinism still apply

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target or the Wave 26 five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all ten jobs below five minutes

### Requirement: Superseded verification cancellation

The verification workflow SHALL group runs by workflow and Git ref and cancel superseded runs for that group. Pull-request verification and native verification on pushes to main SHALL remain enabled.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request or main
- **THEN** the newer run supersedes queued or running verification for that ref
- **AND** verification for distinct refs remains independently scheduled

### Requirement: Independently scheduled delivery-operations suites

The delivery-operations tests SHALL run through three independently scheduled
test files and preserve each existing test and its eligibility to run on
each platform.

#### Scenario: Discover delivery-operations coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes all three delivery-operations suite files
- **AND** each existing test is registered once with its existing platform and opt-in guards

### Requirement: Independently scheduled PR-fix lineage and Direct-CLI review suites

The PR-fix lineage and Direct-CLI review tests SHALL each run through two
independently scheduled test files and preserve each existing test and its
eligibility to run on each platform.

#### Scenario: Discover the split suite coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes both PR-fix lineage suites and both Direct-CLI review suites
- **AND** each existing test is registered once with its existing platform and opt-in guards

### Requirement: Measured shard file durations

Explicit shard runs SHALL emit one final JSON timing summary in filename order. The summary SHALL use original test filenames and measured wall milliseconds. A split file spans its first process start through its last process exit. The runner SHALL report null for an affected file when its timing record is missing, unreadable, malformed, or incomplete and SHALL preserve the test exit status.

#### Scenario: Report the completed shard

- **WHEN** a shard executes test files or the fixture runner is invoked with `TEST_SHARD_TIMINGS=1`
- **THEN** the final `TEST_SHARD_TIMINGS_MS` line reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a fixture leaves a truncated or invalid timing record
- **THEN** the final timing summary reports null for that test file and retains complete measurements for other files
- **AND** the runner returns the test exit status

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

- **WHEN** partitioning the current inventory for six Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler
