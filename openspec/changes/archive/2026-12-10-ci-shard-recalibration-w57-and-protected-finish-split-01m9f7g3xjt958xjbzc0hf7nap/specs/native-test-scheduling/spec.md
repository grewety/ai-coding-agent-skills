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
- **THEN** use hosted per-file spans from Wave 56 PR #487 (run `48460018240`), Wave 57 PR #491 (run `48468286599`), and Wave 57 PR #492 (run `48479797995`)
- **AND** compute each weight in milliseconds as `Math.ceil((w56 + 2 * w57a + 3 * w57b) / 600) * 100`
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two historical or four current macOS jobs
- **THEN** apply the same three-run smoothing rule to the macOS file spans
- **AND** apply that formula to every suite, including the post-split Low-Touch Delivery suite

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
- **AND** Goal-First PR-fix lineage and delivery runtime occupy different shards
- **AND** Protected Finish and Delivery Runtime occupy different shards
- **AND** each shard leaves at least 20 percent headroom against 225 seconds in the two-lane whole-file model
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review occupy distinct shards
- **AND** the companion lane on the Delivery Operations shard is at most 150 seconds
- **AND** the companion lane on the Protected Finish shard is at most 145 seconds

#### Scenario: Balanced four-shard macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned into four jobs
- **THEN** Protected Finish, Low-Touch Delivery and both Direct-CLI review suites are placed first and occupy distinct shards
- **AND** Goal-First PR-fix lineage shares the Protected Finish shard
- **AND** Protected Finish is explicitly separated from Direct-CLI review runtime
- **AND** the highest sum of per-file weights is at most 1.001 times the lowest while preserving all named hotspot separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage occupy distinct shards
- **AND** Candidate Review occupies a different shard from Delivery Operations, Supervisor, and Read-Only Review
- **AND** each shard leaves at least eight percent headroom against 160 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the macOS inventory is partitioned for historical two-shard replay
- **THEN** incremental review, Direct-CLI review runtime, and Task-Guided PR-fix lineage share one shard while Goal-First PR-fix lineage, Direct-CLI review receipts, protected finish, low-touch delivery, delivery-operations briefs, and delivery runtime share the other
- **AND** the highest sum of per-file weights is at most 1.005 times the lowest
- **AND** each shard leaves at least eight percent headroom against 315 seconds in the two-lane whole-file model

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the Wave 47, Wave 48, Wave 53–55 and Wave 56–57 hosted baselines, the prior 225-second and 195-second hosted job targets, the earlier 270-second and 225-second hosted job targets, or the five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements cover every required job for the target
- **AND** the Wave 47 baseline records hosted job ranges of 2m19s–4m42s on Windows and 3m03s–3m43s on macOS
- **AND** the Wave 48 baseline records hosted job ranges of 2m09s–5m09s on Windows and 2m08s–3m43s on macOS
- **AND** the Wave 53 baseline records hosted job ranges of 171–241 seconds on Windows and 104–245 seconds on macOS
- **AND** the Wave 54 baseline records hosted job ranges of 148–253 seconds on Windows and 140–205 seconds on macOS
- **AND** the Wave 55 baseline records hosted job ranges of 175–324 seconds on Windows and 197–255 seconds on macOS
- **AND** Wave 56 PR #487 records hosted job ranges of 151–327 seconds on Windows and 132–221 seconds on macOS
- **AND** Wave 57 PR #491 records hosted job ranges of 181–300 seconds on Windows and 113–230 seconds on macOS
- **AND** Wave 57 PR #492 records hosted job ranges of 166–272 seconds on Windows and 86–240 seconds on macOS
- **AND** the five-minute matrix target requires all thirteen jobs below five minutes
- **AND** local balancing uses two modeled lanes, assigning files from heaviest to lightest to the lane with the least accumulated weight and excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying the eight Windows shards with hosted spans from runs `48460018240`, `48468286599`, and `48479797995`
- **THEN** the respective two-lane peaks stay at or below 240, 165, and 155 seconds
- **AND** the respective summed work per shard stays at or below 365, 315, and 300 seconds

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying the four macOS shards with hosted spans from runs `48460018240`, `48468286599`, and `48479797995`
- **THEN** the respective two-lane peaks stay at or below 150, 145, and 135 seconds
- **AND** the respective summed work per shard stays at or below 295, 265, and 265 seconds

### Requirement: Independently scheduled protected finish fixtures

The fixture runner SHALL preserve coverage and platform guards in protected
finish and delivery operations while assigning each test to a single worker
using calibrated per-fixture durations.

#### Scenario: Expand protected finish fixture capacity

- **WHEN** the runner selects either suite in sharded mode
- **THEN** Windows and macOS use up to four workers within available fixture concurrency
- **AND** Linux uses one worker at capacity one, two at capacities two through four, and four at capacity five or higher
- **AND** four-worker placement assigns fixtures in descending duration order to the least-loaded worker and uses the resulting worker loads to schedule heavier workers first

#### Scenario: Run either suite directly

- **WHEN** Node runs either suite directly
- **THEN** every fixture registers with its existing guards and assertions

#### Scenario: Schedule the split Protected Finish cases independently

- **WHEN** Protected Finish fixtures are discovered for direct or sharded execution
- **THEN** exact-head and task-child review-proof replay each register as a separate test
- **AND** closure progression and worktree retirement each register as a separate test
- **AND** targeted PR-fix readiness and committed archive replay each register as a separate test
- **AND** all discovered fixtures, including direct-edit custody fixtures, have measured durations
- **AND** every discovered fixture has an estimated duration of at most 65,000 ms, the four-worker estimated peak is at most 130,000 ms, and the heaviest worker is at most 1.05 times the lightest
