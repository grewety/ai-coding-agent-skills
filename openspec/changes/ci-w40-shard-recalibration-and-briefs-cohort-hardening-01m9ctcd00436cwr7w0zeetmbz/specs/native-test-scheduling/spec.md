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

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** the eight heaviest files occupy distinct shards
- **AND** every shard whose individual files fit below 185 seconds estimates less than 185 seconds in the two-lane whole-file model
- **AND** each remaining shard estimates exactly its longest file span, currently 220.5 seconds for protected finish and 187.5 seconds for Goal-First PR-fix lineage
- **AND** all eight shards estimate less than 225 seconds in the model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS test inventory is partitioned for historical two-shard replay
- **THEN** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** each shard estimates less than 300 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use file wall times from Wave 40 PR #423 (run `48247640295`), rounded to the nearest 100 milliseconds, including the measured Briefs weight
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** use file wall times from Wave 40 PR #423 (run `48247640295`), rounded to the nearest 100 milliseconds, including the measured Briefs weight
- **AND** exact coverage and determinism still apply

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered test file has both a Windows and a macOS calibrated weight

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target, the Wave 26 five-minute matrix target, or the Wave 40 recalibration goal of native jobs under 225 seconds
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all thirteen current jobs below five minutes. Model each shard with the two-lane schedule that assigns files from heaviest to lightest to the lane with the least accumulated weight. The model excludes setup, build and contention
- **AND** the four-job macOS estimate and its guard are separate from the 270-second job and 300-second matrix hosted targets

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.001 times the lowest
- **AND** the four heaviest files occupy distinct shards
- **AND** each shard estimates less than 145 seconds in the two-lane whole-file model

### Requirement: Independently scheduled delivery-operations suites

The delivery-operations tests SHALL run through three independently scheduled
test files and preserve each existing test and its eligibility to run on
each platform.

#### Scenario: Discover delivery-operations coverage

- **WHEN** the native test inventory is discovered and assigned to CI jobs
- **THEN** it includes all three delivery-operations suite files
- **AND** each existing test is registered once with its existing platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** the Windows or macOS fixture runner schedules the Briefs or Supervisor suite with capacity for exactly three workers
- **THEN** the suite runs in three worker processes and every test is assigned to exactly one worker
- **AND** a standalone Node test invocation registers every test with its existing guards

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** the runner schedules the Supervisor suite with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using existing per-fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and standalone invocation registers each test with its existing guards

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Supervisor with two through four available CPUs
- **THEN** it uses two workers and assigns each test to exactly one worker
- **AND** Windows and macOS retain four-worker capacity when effective concurrency permits

#### Scenario: Expand Briefs fixture capacity

- **WHEN** the runner schedules Briefs with capacity for four fixture workers
- **THEN** it assigns each test to exactly one of four workers using measured fixture estimates
- **AND** native runs cap the worker count at effective fixture concurrency and standalone invocation registers each test with its existing guards

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** the Linux fixture runner schedules Briefs with two through four available CPUs
- **THEN** it uses two workers and assigns each test to exactly one worker

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the runner schedules the remaining delivery-operations suite with capacity for three fixture shards
- **THEN** the suite and its imported workflow tests are distributed across three workers, with each test assigned to exactly one worker
- **AND** standalone invocation registers each test with its existing guards

#### Scenario: Weight delivery-operations fixtures

- **WHEN** the runner distributes Briefs, Supervisor or the remaining delivery-operations fixtures
- **THEN** per-fixture estimates derived from measured test durations guide the distribution

#### Scenario: Exercise forged events after expiry and ledger history

- **WHEN** the Briefs fixture advances past a lease's expiry and the same ledger contains lost-ack recovery, revoke, steal, release, and garbage collection events
- **THEN** a forged active append causes renewal and settlement to report claim loss
- **AND** settlement retires the superseded checkpoint after the conflicting terminal append
- **AND** acquisition detects claim loss after deletion of the recorded history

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

- **WHEN** the current Windows or macOS job shards are assigned
- **THEN** Windows places protected finish, Goal-First PR-fix lineage, Operator Workflow, Task-Guided PR-fix lineage, delivery runtime, read-only review, Low-Touch Delivery, and Briefs on eight distinct shards
- **AND** macOS places Low-Touch Delivery, read-only review, Direct-CLI review runtime, and protected finish on four distinct shards
- **AND** macOS also places Direct-CLI review receipts, Task-Guided PR-fix lineage, incremental review, and Operator Workflow on four distinct shards
- **AND** macOS places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime
- **AND** regression tests assert the named placements independently of the scheduler
