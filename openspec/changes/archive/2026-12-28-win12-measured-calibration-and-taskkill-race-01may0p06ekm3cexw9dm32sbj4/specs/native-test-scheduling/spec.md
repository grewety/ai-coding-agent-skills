## MODIFIED Requirements

### Requirement: Independently scheduled delivery-operations suites

Twelve independently scheduled delivery-operations files SHALL retain all tests and platform eligibility. Direct Node runs register all tests with existing guards. Effective fixture concurrency caps native workers.

#### Scenario: Discover delivery-operations coverage

- **WHEN** CI inventories native tests
- **THEN** include all twelve files and register each test once with platform and opt-in guards

#### Scenario: Split the Briefs and Supervisor fixtures

- **WHEN** Briefs or Supervisor has exactly three workers on Windows or macOS
- **THEN** run each test once across three processes

#### Scenario: Expand Supervisor fixture capacity

- **WHEN** Supervisor has four workers
- **THEN** distribute tests once across all four by existing weights

#### Scenario: Cap Supervisor fixtures on low-CPU Linux

- **WHEN** Supervisor has 2–4 CPUs on Linux
- **THEN** two workers run each test once
- **AND** Windows and macOS retain capacity for four within concurrency limits

#### Scenario: Expand Briefs fixture capacity

- **WHEN** Briefs has four workers
- **THEN** distribute tests once across all four by measured weights

#### Scenario: Cap Briefs fixtures on low-CPU Linux

- **WHEN** Briefs has 2–4 CPUs on Linux
- **THEN** two workers run each test once

#### Scenario: Split the remaining delivery-operations fixtures

- **WHEN** the remaining suite has three shards
- **THEN** distribute suite and imported workflow tests once across three workers

#### Scenario: Weight delivery-operations fixtures

- **WHEN** scheduling any of the twelve suites
- **THEN** weight fixtures by measured durations

#### Scenario: Exercise forged events after expiry and ledger history

- **WHEN** the Briefs lease expires on a ledger with lost-ack recovery, revoke, steal, release and garbage collection
- **THEN** forged active appends trigger claim loss in renewal and settlement
- **AND** settlement retires the superseded checkpoint after a conflicting terminal append
- **AND** acquisition detects claim loss after recorded history deletion

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The CLI SHALL first assign whole files to the lightest eligible shard and infer missing weights from fixtures. Windows and macOS SHALL enforce named separations. Shards SHALL be deterministic, disjoint and nonempty. The CLI SHALL reject invalid selections pre-run and list files or JSON without running tests. Regression tests SHALL check named placements independently of the scheduler. Paired layouts mean eight Windows shards and four-shard macOS replay.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for valid total, platform and inventory
- **THEN** list each discovered file once, identically on repeat

#### Scenario: Separate Windows hotspots

- **WHEN** splitting Windows eight ways
- **THEN** separate PR-fix lineage suites (Goal-First and Task-Guided) and separate Direct-CLI review suites (Receipts and Review Runtime)
- **AND** keep delivery-operations Briefs apart from OpenSpec integration and Delivery Runtime
- **AND** separate Delivery Runtime from Task-Guided
- **AND** operator workflow, incremental review, read-only review and Task-Guided use distinct shards
- **AND** bounded replay preserves all separations and the eight heaviest placements

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the 78-file Blacksmith Windows inventory
- **THEN** retain all separations
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps in ms are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps in ms are 92000/182000, 90000/178000 and 102000/195000
- **AND** fail descriptively on unequal Wave 71 run and ceiling counts
- **AND** Windows 8-shard and both macOS layouts match baseline
- **AND** Task-Guided and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation avoid shard 4
- **AND** Candidate Check and Gate Capture use shards 1–3, separate from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** place `evidence-retention.test.mjs` and Receipts on 1/6, Task-Guided and `openspec-delivery.test.mjs` on 2/6 and `test-shard.test.mjs` on 5/6
- **AND** shards 4 and 6 cap sum/peak at 175.5 s/88.5 s and 101% of each metric's six-shard mean, median and other four shards' max
- **AND** shard 6 also caps sum/peak at 171.8 s/85.9 s

#### Scenario: Separate macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** separate PR-fix lineage suites (Goal-First and Task-Guided) and separate Direct-CLI review suites (Receipts and Review Runtime)
- **AND** delivery runtime runs apart from Review Runtime
- **AND** low-touch delivery runs apart from Task-Guided

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning two Blacksmith macOS shards
- **THEN** separate Goal-First from Task-Guided and Receipts from Review Runtime
- **AND** Protected Finish and Low-Touch Delivery run apart
- **AND** separate Delivery Operations from its Supervisor suite

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** Briefs and Supervisor run apart

#### Scenario: Refuse an invalid shard

- **WHEN** shard index or total is invalid or out of range
- **THEN** exit nonzero before tests

#### Scenario: Separate former native tail cohorts

- **WHEN** checking either paired layout
- **THEN** Windows splits Briefs, Receipts and Delivery Operations across distinct shards
- **AND** Windows separates Briefs from Review Runtime and Supervisor from Delivery Runtime and Low-Touch Delivery
- **AND** macOS separates Review Runtime from low-touch delivery
- **AND** macOS separates incremental review from protected finish

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** checking either paired layout
- **THEN** Windows separates Briefs from Task-Guided and gate capture
- **AND** macOS separates incremental review from low-touch delivery and Briefs

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** splitting Windows eight ways
- **THEN** put Protected Finish, Low-Touch Delivery and Receipts on distinct shards

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** checking either paired layout
- **THEN** Windows separates incremental review from OpenSpec integration
- **AND** macOS separates incremental review from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** checking either paired layout
- **THEN** Windows separates incremental review from Receipts
- **AND** macOS separates Goal-First from Review Runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** checking either paired layout
- **THEN** Windows separates OpenSpec integration from Receipts
- **AND** macOS separates Task-Guided from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** splitting Windows eight ways
- **THEN** Low-Touch Delivery and Operator Workflow run apart

#### Scenario: Separate the Wave 39 native tails

- **WHEN** checking either paired layout
- **THEN** Windows separates Low-Touch Delivery from Briefs, Operator Workflow, both lineage suites, read-only review, Protected Finish and OpenSpec integration
- **AND** macOS separates read-only review from incremental review, Low-Touch Delivery, Receipts and Task-Guided

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying four macOS shards
- **THEN** macOS separates Low-Touch Delivery from Operator Workflow, protected finish from Receipts, and Task-Guided from Review Runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** checking either paired layout
- **THEN** Windows assigns distinct shards to Briefs, incremental review, candidate review and documentation
- **AND** Windows assigns distinct shards to read-only review, Supervisor and Receipts
- **AND** macOS assigns distinct shards to Low-Touch Delivery, Receipts and Goal-First

#### Scenario: Separate the Wave 42 native tails

- **WHEN** checking either paired layout
- **THEN** Windows assigns distinct shards to Protected Finish, Supervisor and incremental review
- **AND** Windows separates low-touch delivery from delivery runtime
- **AND** macOS separates operator workflow from Receipts

#### Scenario: Separate the Wave 43 native tails

- **WHEN** checking either paired layout
- **THEN** Windows separates read-only review from Goal-First and gives integration, Supervisor and the remaining delivery-operations suite distinct shards
- **AND** Windows separates delivery runtime from the remaining delivery-operations suite and Task-Guided from documentation
- **AND** macOS separates read-only review from Operator Workflow and protected finish from low-touch delivery and Task-Guided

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
- **AND** add Windows 12-shard placement observations from runs `52266799586` and `52274185213`, distinguishing shard spans from file estimates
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

### Requirement: Windows cancellation race handling

Only the Windows `taskkill` cancellation path SHALL treat `ESRCH` from `process.kill(child.pid, 0)` as confirmed exit after failed termination. Probe success, `EPERM` or another error SHALL fail closed with `Unconfirmed process tree cancellation` and attempt `child.kill()`; POSIX process-group handling remains unchanged.

#### Scenario: Windows taskkill races child exit

- **WHEN** Windows taskkill fails and `process.kill(child.pid, 0)` throws `ESRCH`
- **THEN** retain the original failure

#### Scenario: Windows taskkill probe finds a live child

- **WHEN** Windows taskkill fails and the liveness probe succeeds
- **THEN** report `Unconfirmed process tree cancellation` and attempt to kill the child

#### Scenario: Windows taskkill probe is inconclusive

- **WHEN** Windows taskkill fails and the liveness probe throws `EPERM` or another error
- **THEN** report `Unconfirmed process tree cancellation` and attempt to kill the child
