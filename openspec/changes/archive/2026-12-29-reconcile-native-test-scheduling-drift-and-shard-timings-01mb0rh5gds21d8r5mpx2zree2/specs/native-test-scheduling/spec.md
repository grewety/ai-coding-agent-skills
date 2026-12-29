## MODIFIED Requirements

### Requirement: Unchanged serial and unsharded paths

The runner SHALL use one fixture process with `--serial` and cap unsplit native runs at min(4, available parallelism). Both SHALL ignore overrides. Overrides SHALL affect only sharded native runs and SHALL NOT change CI shard counts, total file duration estimates or fixture isolation.

#### Scenario: Serial inventory

- **WHEN** running inventory with `--serial`
- **THEN** use one fixture process regardless of environment override

#### Scenario: Unsharded native run

- **WHEN** running without fixture splitting, such as with `--portable`, extra runner arguments, or fewer than 2 available CPUs
- **THEN** use the unsplit native path capped at min(4, available parallelism), regardless of environment override

#### Scenario: Default full npm test on macOS and Windows

- **WHEN** running default full `npm test` on macOS or Windows with at least 2 available CPUs and no extra runner arguments
- **THEN** use the sharded fixture path and, without a valid override, bound concurrency by available CPUs and 6 on macOS or 8 on Windows
- **AND** apply a valid `AI_SKILLS_TEST_CONCURRENCY` override subject to the bounded concurrency override requirement

### Requirement: Bounded concurrency override

Sharded native runs SHALL accept positive integer environment overrides capped at 32 processes and ignore other values. Overrides SHALL NOT affect serial or unsplit runs. Effective concurrency SHALL cap each split file's worker count; this MAY change job estimates and order while preserving total file estimates and isolation.

#### Scenario: Valid override

- **WHEN** sharded override is 6
- **THEN** run up to 6 concurrent fixture processes

#### Scenario: Override changes a split file's layout

- **WHEN** a valid sharded override changes a file's effective worker count
- **THEN** recompute job estimates using the recorded worker estimates if their count matches, or the total file estimate divided by the effective count otherwise
- **AND** sort the resulting jobs by the specified ordering while retaining the same total file estimate, CI shard counts and fixture isolation

#### Scenario: Malformed or non-positive override

- **WHEN** sharded override is nonnumeric, zero, negative or fractional
- **THEN** use the computed bound

#### Scenario: Excessive override

- **WHEN** sharded integer override exceeds 32
- **THEN** cap at 32 processes

### Requirement: Deterministic native verification matrix

Each native matrix SHALL run all discovered `tests/*.test.mjs` once per OS. Jobs SHALL use the existing platform fixture scheduler and build the distribution. Native `verify` SHALL require every selected job to pass.

#### Scenario: Complete native matrix

- **WHEN** a PR or push takes either native route
- **THEN** cover all files per OS and fail required `verify` on any job failure

#### Scenario: Complete trusted Blacksmith matrix

- **WHEN** eligible owner events use native Blacksmith
- **THEN** `blacksmith-4vcpu-ubuntu-2404` runs full `npm test`
- **AND** `blacksmith-6vcpu-macos-latest` runs shards 1/2–2/2 and `blacksmith-4vcpu-windows-2025` runs shards 1/12–12/12 with `npm run test:shard`
- **AND** enable macOS shard timing

#### Scenario: Complete GitHub-hosted fallback matrix

- **WHEN** using native GitHub-hosted fallback
- **THEN** `ubuntu-latest` and `macos-latest` each run one full unsharded `npm test`
- **AND** `windows-latest` runs shards 1/8–8/8 with `npm run test:shard`
- **AND** enable macOS timing

#### Scenario: Calibrate Windows shard estimates

- **WHEN** splitting eight Windows jobs
- **THEN** use hosted spans from Wave 57 PR #492 (`48479797995`), Wave 58 PR #497 (`48490642657`), Wave 59 PR #502 (`48494840076`)
- **AND** weight every suite including split Low-Touch Delivery in ms by `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`

#### Scenario: Calibrate macOS shard estimates

- **WHEN** replaying four hosted macOS shards
- **THEN** smooth hosted macOS spans identically across all suites including split Low-Touch Delivery

#### Scenario: Calibrate Blacksmith shard estimates

- **WHEN** splitting two macOS or twelve Windows Blacksmith jobs
- **THEN** round same-OS Blacksmith median file spans up to 100 ms multiples for macOS and Windows
- **AND** derive Windows 12-shard companion placement and supervisor worker-peak estimates using post-#1206 run `52506583519`, retaining runs `52442292922`, `52399320030` and pipeline policy measurements from `52464123191` as historical calibration evidence
- **AND** retain runs `52266799586` and `52274185213` as historical whole-shard observations, distinguished from file estimates
- **AND** use the rounded same-OS Blacksmith median file weights as the fallback when a Windows 12-shard placement estimate is absent
- **AND** keep Wave 57–59 hosted smoothing for four-shard macOS replay and eight-shard Windows

#### Scenario: Current shard calibration coverage

- **WHEN** checking current files
- **THEN** require exact deterministic coverage with separate hosted and Blacksmith weights ≥ 100 ms per file on Windows and macOS

#### Scenario: Balanced Windows CI estimates

- **WHEN** splitting current Windows files eight ways
- **THEN** separate the eight heaviest files across shards
- **AND** max shard sum ≤ 1.002 × min
- **AND** Briefs, incremental review, candidate review, and documentation use distinct shards
- **AND** read-only review, Supervisor, and Direct-CLI review receipts use distinct shards
- **AND** separate Delivery Runtime from Goal-First PR-fix lineage and Protected Finish
- **AND** Protected Finish and Delivery Operations Briefs run apart
- **AND** two-lane whole-file headroom ≥ 20% per shard vs. 225 s
- **AND** Delivery Operations, Supervisor, Candidate Review, and Read-Only Review use distinct shards
- **AND** Delivery Operations and Operator Workflow run apart
- **AND** cap companion lanes at 140 s for Delivery Operations and 145 s for Protected Finish

#### Scenario: Balanced four-shard macOS replay estimates

- **WHEN** replaying four current macOS shards
- **THEN** place Protected Finish, Low-Touch Delivery and both Direct-CLI review suites first on distinct shards
- **AND** Goal-First PR-fix lineage shares Protected Finish's shard
- **AND** Protected Finish explicitly runs apart from Direct-CLI review runtime
- **AND** max shard sum ≤ 1.001 × min, preserving all named separations
- **AND** low-touch delivery, Direct-CLI review receipts, and Goal-First lineage use distinct shards
- **AND** Candidate Review runs apart from Delivery Operations, Supervisor, and Read-Only Review
- **AND** two-lane whole-file headroom ≥ 8% per shard vs. 160 s

#### Scenario: Balanced macOS replay estimates

- **WHEN** splitting current Blacksmith macOS files two ways
- **THEN** separate both PR-fix lineage suites and both Direct-CLI review suites
- **AND** Protected Finish runs apart from Low-Touch Delivery, and Delivery Operations from its Supervisor suite
- **AND** place pairs first, then others by estimated load
- **AND** per shard, median-weight sum ≤ 255 s (max/min ≤ 1.005) and median-weight two-lane whole-file peak ≤ 125 s
- **AND** two-lane per-shard sum/peak ≤ 270/135 seconds in runs `48717129518`, `48716512369`, `48717735568`, and `48720658192`
- **AND** two-lane per-shard sum/peak ≤ 277.3/139 seconds in run `48723594760`, whose spans force one shard to reach at least 277.238 seconds

#### Scenario: Credit the hosted performance target

- **WHEN** assessing hosted baselines below, hosted job targets (225/195 s, formerly 270/225 s) or the five-minute matrix target
- **THEN** credit only with comparable hosted wall times for all required jobs and all eleven historical jobs below five minutes
- **AND** Windows/macOS ranges for Waves 47 and 48 are 2m19s–4m42s/3m03s–3m43s and 2m09s–5m09s/2m08s–3m43s
- **AND** Windows/macOS ranges in seconds for Waves 53–55 are 171–241/104–245, 148–253/140–205 and 175–324/197–255
- **AND** on the same scale, Wave 56 #487 had 151–327/132–221 and Wave 57 #491 and #492 had 181–300/113–230 and 166–272/86–240
- **AND** Wave 58 #497 had 158–326/180–282 and Wave 59 #502 had 139–316/127–261
- **AND** local balancing assigns heaviest files first to the lighter of two modeled lanes, excluding setup, build and contention

#### Scenario: Replay the three Windows timing inputs

- **WHEN** replaying eight Windows shards with hosted spans from `48479797995`, `48490642657`, and `48494840076`
- **THEN** cap two-lane peak/shard sum respectively at 195/350, 200/330 and 180/330 s

#### Scenario: Replay the three macOS timing inputs

- **WHEN** replaying four macOS shards with hosted spans from `48479797995`, `48490642657`, and `48494840076`
- **THEN** cap two-lane peak/shard sum respectively at 145/280, 160/315 and 150/290 s

#### Scenario: Place measured Windows shards

- **WHEN** splitting twelve Windows Blacksmith jobs
- **THEN** use measured observations and documented estimates for reserved slots and Briefs placement
- **AND** rebalance eligible companions without weakening separations or historical replay ceilings


## ADDED Requirements

### Requirement: Sharded job layout estimates

The runner SHALL use recorded worker estimates when their count matches the effective worker count; otherwise it SHALL divide the total recorded file estimate by that count. Sharded jobs SHALL sort by descending estimate, filename and shard index.

#### Scenario: Worker count differs from recorded estimates

- **WHEN** a sharded file's effective worker count differs from the number of recorded worker estimates
- **THEN** each job uses the total file estimate divided by the effective count
- **AND** the resulting jobs are sorted by descending estimate, filename and shard index

#### Scenario: Worker count matches recorded estimates

- **WHEN** a sharded file's effective worker count matches the number of recorded worker estimates
- **THEN** its jobs use the recorded worker estimates
