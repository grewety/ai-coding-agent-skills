## MODIFIED Requirements

### Requirement: Bounded native fixture concurrency

Without a valid concurrency override, the test runner SHALL schedule sharded
native fixture runs with at most the smaller of the platform process limit —
six processes on macOS, eight on Windows, and four on other platforms — and
the available parallelism, and SHALL never schedule fewer than one process.

#### Scenario: Sharded macOS run

- **WHEN** a sharded native run starts on macOS reporting three available CPUs without a concurrency override
- **THEN** the runner schedules at most three concurrent fixture processes
- **AND** every fixture keeps its private home, temporary and Git configuration paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** a sharded native run starts on macOS reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Sharded Windows run

- **WHEN** a sharded native run starts on Windows reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most eight concurrent fixture processes

#### Scenario: Single available CPU

- **WHEN** a sharded native run starts on a host reporting one available CPU
- **THEN** the runner schedules exactly one fixture process

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The shard command SHALL place whole files by descending estimated duration on the least-loaded eligible shard, using fixture estimates when platform weights are absent. The `win32/8`, hosted `darwin/4`, and Blacksmith `darwin/2` layouts SHALL enforce their named hotspot separations. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before execution and support filename and JSON inspection without running tests.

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
- **AND** delivery-operations briefs and delivery runtime occupy different shards
- **AND** operator workflow, incremental review, read-only review, and Task-Guided PR-fix lineage occupy four distinct shards
- **AND** a bounded replay balancing pass keeps the eight heaviest files and all named separations fixed

#### Scenario: Separate macOS hotspots

- **WHEN** replaying the four-shard macOS layout
- **THEN** the two PR-fix lineage suites occupy different shards
- **AND** the two Direct-CLI review suites occupy different shards
- **AND** delivery runtime occupies a different shard from Direct-CLI review runtime
- **AND** low-touch delivery occupies a different shard from Task-Guided PR-fix lineage

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning the current inventory for two Blacksmith macOS shards
- **THEN** Goal-First PR-fix lineage and Task-Guided PR-fix lineage occupy different shards
- **AND** Direct-CLI review receipts and Direct-CLI review runtime occupy different shards
- **AND** Protected Finish and Low-Touch Delivery occupy different shards
- **AND** Delivery Operations and Delivery Operations Supervisor occupy different shards
- **AND** regression tests name all four pairs independently of the scheduler's hotspot groups

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying the current inventory in four macOS shards
- **THEN** the Briefs and Supervisor suite files occupy different shards

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor occupy different shards
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime occupy different shards, and low-touch delivery and delivery-operations supervisor occupy different shards
- **AND** the four-shard macOS replay places Direct-CLI review runtime apart from low-touch delivery
- **AND** the four-shard macOS replay places incremental review apart from protected finish
- **AND** regression tests name the cohorts independently of the scheduler's hotspot groups

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** the four-shard macOS replay places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning the current inventory for eight Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places incremental review apart from OpenSpec integration
- **AND** the four-shard macOS replay places incremental review apart from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places incremental review apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** Windows places OpenSpec integration apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Task-Guided PR-fix lineage apart from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** Low-Touch Delivery and Operator Workflow occupy different shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 39 native tails

- **WHEN** the current eight Windows jobs are assigned or the four-shard macOS inventory is replayed
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** the four-shard macOS replay assigns the read-only review suite apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying the current macOS test inventory in four shards
- **THEN** the four-shard macOS replay places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** the current eight Windows jobs are partitioned or the four-shard macOS inventory is replayed
- **THEN** Windows places Briefs, incremental review, candidate review, and documentation on four distinct shards
- **AND** Windows places read-only review, Supervisor, and Direct-CLI review receipts on three distinct shards
- **AND** the four-shard macOS replay places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 42 native tails

- **WHEN** the current eight Windows jobs are partitioned for CI or the four-shard macOS inventory is replayed
- **THEN** Windows places protected finish, Supervisor, and incremental review on three distinct shards
- **AND** Windows places low-touch delivery apart from delivery runtime
- **AND** the four-shard macOS replay places operator workflow apart from Direct-CLI review receipts
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 43 native tails

- **WHEN** the current eight Windows jobs are partitioned for CI or the four-shard macOS inventory is replayed
- **THEN** Windows places read-only review apart from Goal-First PR-fix lineage and places integration, Supervisor, and the remaining delivery-operations suite on distinct shards
- **AND** Windows places delivery runtime apart from the remaining delivery-operations suite and Task-Guided lineage apart from documentation
- **AND** the four-shard macOS replay places read-only review apart from Operator Workflow and protected finish apart from low-touch delivery and Task-Guided lineage
- **AND** regression tests assert the named placements independently of the scheduler

### Requirement: Deterministic native verification matrix

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system in each
supported matrix. Each job SHALL execute its selected files through the
existing platform fixture scheduler and run the distribution build.
The required `verify` check SHALL require every selected native matrix job
to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes either native route
- **THEN** each operating system covers the full test inventory through the selected matrix
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** an eligible owner event takes the Blacksmith native route
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs the full `npm test` inventory
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2 through 2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/6 through 6/6 with `npm run test:shard`
- **AND** macOS shard timing is enabled

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** the GitHub-hosted fallback takes the native route
- **THEN** `ubuntu-latest` and `macos-latest` each run the full `npm test` inventory in one unsharded job
- **AND** `windows-latest` runs shards 1/8 through 8/8 with `npm run test:shard`
- **AND** macOS timing is enabled

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs
- **THEN** use hosted per-file spans from Wave 57 PR #492 (run `48479797995`), Wave 58 PR #497 (run `48490642657`), and Wave 59 PR #502 (run `48494840076`)
- **AND** compute each weight in milliseconds as `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying the hosted four-shard macOS layout
- **THEN** apply the same three-run smoothing rule to the hosted macOS file spans
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** partitioning the two macOS jobs or six Windows jobs on the Blacksmith route
- **THEN** use measured per-file spans from that operating system's Blacksmith runner
- **AND** round the median span for each calibrated file up to the nearest 100 ms
- **AND** keep the Wave 57–59 hosted smoothing for the four-shard macOS replay and eight-shard Windows layout

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered file has separate hosted and Blacksmith weights of at least 100 ms for Windows and macOS
- **AND** exact coverage and determinism apply

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned into eight jobs
- **THEN** the eight heaviest files occupy distinct shards
- **AND** the highest sum of per-file weights is at most 1.002 times the lowest
- **AND** Briefs, incremental review, candidate review, and documentation occupy distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts occupy distinct shards
- **AND** Goal-First PR-fix lineage and delivery runtime occupy different shards
- **AND** Protected Finish and Delivery Runtime occupy different shards
- **AND** Protected Finish and Delivery Operations Briefs occupy different shards
- **AND** each shard leaves at least 20 percent headroom against 225 seconds in the two-lane whole-file model
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review occupy distinct shards
- **AND** Delivery Operations and Operator Workflow occupy different shards
- **AND** the companion lane on the Delivery Operations shard is at most 140 seconds
- **AND** the companion lane on the Protected Finish shard is at most 145 seconds

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying the four-shard layout against the current macOS inventory
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites are placed first and occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard
- **AND** Protected Finish is explicitly separated from Direct-CLI review runtime
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest while preserving all named hotspot separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** Candidate Review occupies a different shard from Delivery Operations, Supervisor, and Read-Only Review
- **AND** each shard leaves at least eight percent headroom against 160 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS replay estimates

- **WHEN** partitioning the current two-shard Blacksmith macOS inventory
- **THEN** the two PR-fix lineage suites occupy different shards, and the two Direct-CLI review suites occupy different shards
- **AND** Protected Finish and Low-Touch Delivery occupy different shards, and Delivery Operations and its Supervisor suite occupy different shards
- **AND** place those pairs before assigning the other files by estimated load
- **AND** each shard has at most 255 seconds of median-weight summed work and the highest sum is at most 1.005 times the lowest
- **AND** each shard stays at or below 125 seconds in the median-weight two-lane whole-file model
- **AND** each shard stays at or below 270 seconds of summed work and 135 seconds of two-lane peak in each of runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** each shard stays at or below 277.3 seconds of summed work and 139 seconds of two-lane peak in run `48723594760`, whose combined spans require at least 277.238 seconds of work on one shard

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 47, Wave 48, Wave 53–55 and Wave 56–59 hosted baselines, the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the Wave 47 baseline records hosted job ranges of 2m19s–4m42s on Windows and 3m03s–3m43s on macOS
- **AND** the Wave 48 baseline records hosted job ranges of 2m09s–5m09s on Windows and 2m08s–3m43s on macOS
- **AND** the Wave 53 baseline records hosted job ranges of 171–241 seconds on Windows and 104–245 seconds on macOS
- **AND** the Wave 54 baseline records hosted job ranges of 148–253 seconds on Windows and 140–205 seconds on macOS
- **AND** the Wave 55 baseline records hosted job ranges of 175–324 seconds on Windows and 197–255 seconds on macOS
- **AND** Wave 56 PR #487 records hosted job ranges of 151–327 seconds on Windows and 132–221 seconds on macOS
- **AND** Wave 57 PR #491 records hosted job ranges of 181–300 seconds on Windows and 113–230 seconds on macOS
- **AND** Wave 57 PR #492 records hosted job ranges of 166–272 seconds on Windows and 86–240 seconds on macOS
- **AND** Wave 58 PR #497 records hosted job ranges of 158–326 seconds on Windows and 180–282 seconds on macOS
- **AND** Wave 59 PR #502 records hosted job ranges of 139–316 seconds on Windows and 127–261 seconds on macOS
- **AND** the historical eleven-job matrix meets the five-minute target only if all eleven jobs finish below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying the eight Windows shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** the respective two-lane peaks stay at or below 195, 200, and 180 seconds
- **AND** the respective summed work per shard stays at or below 350, 330, and 330 seconds

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying the four macOS shards with hosted spans from runs `48479797995`, `48490642657`, and `48494840076`
- **THEN** the respective two-lane peaks stay at or below 145, 160, and 150 seconds
- **AND** the respective summed work per shard stays at or below 280, 315, and 290 seconds
