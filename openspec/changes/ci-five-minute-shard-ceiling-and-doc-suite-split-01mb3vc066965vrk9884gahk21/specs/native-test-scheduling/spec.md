## ADDED Requirements

### Requirement: Predict long native suites

The scheduler SHALL discover docs-site, openspec-policy-context, wave-train-watchdog, wave-train-runner-derivation and wave-train-runner-tick as independent test sources alongside documentation.

#### Scenario: Linux batches small suites

- **WHEN** scheduling the complete inventory
- **THEN** each promoted suite runs outside shared batches and documentation runs without importing them

#### Scenario: Check Blacksmith Windows and macOS partitions

- **WHEN** replaying calibrated files on deterministic shards
- **THEN** candidate checks score single workers by measured file span and parallel suites by maximum modeled worker duration
- **AND** warn above 200000 ms and escalate the warning above 240000 ms without failing on duration
- **AND** missing or stale calibration fails validation

## MODIFIED Requirements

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
- **AND** for `win32/12` and `darwin/2` use same-OS file spans from post-#1252 run `52834254255`, refreshed from the live Blacksmith run on this PR before final review
- **AND** for a missing or null active span use the rounded same-OS Blacksmith median, then the fixture estimator if unavailable
- **AND** retain `52749950330` only as historical baseline evidence
- **AND** keep `win32/6`, `win32/8` and `darwin/4` unchanged
- **AND** retain `52506583519` as the Windows historical replay baseline and source of Supervisor worker peaks, keeping runs `52442292922`, `52399320030` and pipeline policy measurements from `52464123191` as historical calibration evidence
- **AND** retain runs `52266799586` and `52274185213` as historical whole-shard observations, distinguished from file estimates
- **AND** for calibrated suites, `estimateShardFileDuration(name, "win32", 12)` and `estimateShardFileDuration(name, "darwin", 2)` continue to return rounded same-OS Blacksmith medians independently of placement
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
- **THEN** for reserved slots, Briefs and companions use the active span, then the rounded same-OS median, and the fixture estimator only if both are unavailable
- **AND** on the `52506583519` replay cap maximum load at 511,239 ms, companions of anchors ≥ 488,000 ms at 2,500 ms and all remaining sums below 485,000 ms with max/min ≤ 1.35
- **AND** rebalance eligible companions without weakening separations or historical replay ceilings
