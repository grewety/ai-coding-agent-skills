## RENAMED Requirements

- FROM: `### Requirement: Duration-weighted Goal-First lineage fixtures`
- TO: `### Requirement: Duration-weighted PR-fix lineage fixtures`

## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, four macOS jobs and eight Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** macOS verification runs shards 1/4 through 4/4
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use the Wave 43 PR #438 run `48270187083` file spans rounded up to 100 ms
- **AND** project the read-only review span using the measured four-worker maximum divided by the original single-worker load before rounding

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use the Wave 43 PR #438 run `48270187083` file spans rounded up to 100 ms
- **AND** apply the same proportional read-only review projection to the macOS span before rounding

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered file has a calibrated Windows and macOS weight of at least 100 ms
- **AND** exact coverage and determinism apply

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.002 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** each shard estimates less than 185 seconds in the two-lane whole-file model

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** the four heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** each shard estimates less than 175 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS inventory is partitioned for historical two-shard replay
- **THEN** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** each shard estimates less than 350 seconds in the two-lane whole-file model

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the targets under the Wave 43 calibration of approximately 225 seconds for Windows and 210 seconds for macOS, the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the five-minute matrix target requires all thirteen jobs below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL place whole files by descending estimated duration on the least-loaded eligible shard. Files without a calibrated platform weight, including newly added files, SHALL use the fixture estimator. Windows and macOS shards SHALL separate the specified hotspots. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before running tests and support filename and JSON inspection without execution.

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

- **WHEN** the current test inventory is partitioned into two or four macOS shards
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Direct-CLI review runtime
- **AND** low-touch delivery occupies a different shard from Task-Guided PR-fix lineage

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** the current inventory is partitioned into four macOS CI shards
- **THEN** the Briefs and Supervisor suite files occupy different shards

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** the current Windows or macOS CI inventory is partitioned
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor occupy different shards
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime occupy different shards, and low-touch delivery and delivery-operations supervisor occupy different shards
- **AND** on macOS, Direct-CLI review runtime occupies a different shard from low-touch delivery
- **AND** on macOS, incremental review occupies a different shard from protected finish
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

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** scheduling the eight Windows jobs or replaying the two- or four-shard macOS inventory
- **THEN** Windows places incremental review apart from OpenSpec integration
- **AND** macOS places incremental review apart from delivery runtime
- **AND** the two-shard macOS replay also places incremental review apart from Direct-CLI review receipts

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** scheduling the eight Windows jobs or the four macOS jobs
- **THEN** Windows places incremental review apart from Direct-CLI review receipts
- **AND** macOS places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** scheduling the eight Windows jobs or the four macOS jobs
- **THEN** Windows places OpenSpec integration apart from Direct-CLI review receipts
- **AND** macOS places Task-Guided PR-fix lineage apart from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** Low-Touch Delivery and Operator Workflow occupy different shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 39 native tails

- **WHEN** the current Windows or macOS job shards are assigned
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** macOS assigns the read-only review suite apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** macOS places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** the current native CI inventory is partitioned
- **THEN** Windows places Briefs, incremental review, candidate review, and documentation on four distinct shards
- **AND** Windows places read-only review, Supervisor, and Direct-CLI review receipts on three distinct shards
- **AND** macOS places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 42 native tails

- **WHEN** the current Windows or macOS test inventory is partitioned for CI
- **THEN** Windows places protected finish, Supervisor, and incremental review on three distinct shards
- **AND** Windows places low-touch delivery apart from delivery runtime
- **AND** macOS places operator workflow apart from Direct-CLI review receipts
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 43 native tails

- **WHEN** the current Windows or macOS test inventory is partitioned for CI
- **THEN** Windows places read-only review apart from Goal-First PR-fix lineage and places integration, Supervisor, and the remaining delivery-operations suite on distinct shards
- **AND** Windows places delivery runtime apart from the remaining delivery-operations suite and Task-Guided lineage apart from documentation
- **AND** macOS places read-only review apart from Operator Workflow and protected finish apart from low-touch delivery and Task-Guided lineage
- **AND** regression tests assert those placements independently of the scheduler

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require recorded per-test durations for Briefs, Operator
Workflow, incremental review, both Goal-First and Task-Guided PR-fix lineage,
and the read-only review suite (`run-readonly-review.test.mjs`). Fixture discovery
SHALL isolate its machine-readable result from Node test reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** a scheduling test discovers the fixtures in any of these suites
- **THEN** each fixture name has its own positive integer duration entry
- **AND** the configured worker estimates account for the complete recorded fixture duration

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent test runs fixture discovery in an evaluation child
- **THEN** the child has no inherited Node test context and emits a framed fixture inventory

### Requirement: Duration-weighted PR-fix lineage fixtures

The fixture scheduler SHALL assign each Goal-First and Task-Guided PR-fix lineage test to one
worker by measured duration when running the suite in sharded mode.

#### Scenario: Schedule the lineage fixtures

- **WHEN** a sharded run selects either lineage suite
- **THEN** Windows and macOS use up to four workers bounded by available fixture concurrency
- **AND** Linux uses at most two workers when it has up to four available CPUs
- **AND** Goal-First readiness and archive replay run as independent fixtures
- **AND** Task-Guided receipt replay and forged-gate controls run as independent fixtures
- **AND** each fixture retains its assertions and isolation

#### Scenario: Run the suite directly

- **WHEN** Node runs either lineage test file directly
- **THEN** all five tests in the selected file register and execute

## ADDED Requirements

### Requirement: Duration-weighted read-only review fixtures

The fixture runner SHALL preserve all 20 top-level cases and their platform
guards in the read-only review suite and assign them by measured duration.

#### Scenario: Schedule read-only review fixtures

- **WHEN** the sharded fixture runner selects `run-readonly-review.test.mjs`
- **THEN** each top-level fixture runs in exactly one worker
- **AND** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses at most two workers with up to four available CPUs

#### Scenario: Run read-only review fixtures directly

- **WHEN** Node runs `tests/run-readonly-review.test.mjs` directly
- **THEN** all 20 top-level cases register and execute with their existing guards
