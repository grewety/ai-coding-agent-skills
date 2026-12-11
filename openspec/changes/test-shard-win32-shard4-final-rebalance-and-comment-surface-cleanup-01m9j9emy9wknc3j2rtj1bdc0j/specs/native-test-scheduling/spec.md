## MODIFIED Requirements

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The command SHALL initially assign whole files to the least-loaded eligible shard using fixture estimates for missing weights. Windows and macOS SHALL enforce named separations. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before execution and list files or JSON without running tests.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for a valid total, platform, and inventory
- **THEN** each discovered file occurs exactly once
- **AND** repeated listings are identical

#### Scenario: Separate Windows hotspots

- **WHEN** the inventory is split into eight Windows shards
- **THEN** the two PR-fix lineage suites run apart
- **AND** the two Direct-CLI review suites run apart
- **AND** delivery-operations briefs and OpenSpec integration run apart
- **AND** delivery runtime and Task-Guided PR-fix lineage run apart
- **AND** delivery-operations briefs and delivery runtime run apart
- **AND** operator workflow, incremental review, read-only review, and Task-Guided PR-fix lineage occupy four distinct shards
- **AND** bounded replay balancing preserves the eight heaviest placements and all separations

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** assigning 75 files to six Blacksmith Windows shards
- **THEN** existing separations hold
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided lineage, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps (ms) are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps (ms) are 92000/182000, 90000/178000 and 102000/195000
- **AND** a Wave 71 run/ceiling count mismatch gives a descriptive error
- **AND** Windows 8-shard and both macOS layouts match baseline
- **AND** Task-Guided lineage and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation run outside shard 4
- **AND** Candidate Check and Gate Capture run on shards 1–3, apart from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** shards 1, 2 and 5 receive subprocess suites from shard 4
- **AND** shard 4 and 6 sum/peak caps are 175.5 s/88.5 s and 101% of each metric's six-shard mean, six-shard median and other four shards' maximum

#### Scenario: Separate macOS hotspots

- **WHEN** replaying the four-shard macOS layout
- **THEN** the two PR-fix lineage suites run apart
- **AND** the two Direct-CLI review suites run apart
- **AND** delivery runtime runs apart from Direct-CLI review runtime
- **AND** low-touch delivery runs apart from Task-Guided PR-fix lineage

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning the inventory for two Blacksmith macOS shards
- **THEN** Goal-First PR-fix lineage and Task-Guided PR-fix lineage run apart
- **AND** Direct-CLI review receipts and Direct-CLI review runtime run apart
- **AND** Protected Finish and Low-Touch Delivery run apart
- **AND** Delivery Operations and Delivery Operations Supervisor run apart
- **AND** regression tests name all four pairs independently

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** Briefs and Supervisor run apart

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor run apart
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime run apart, and low-touch delivery and delivery-operations supervisor run apart
- **AND** the four-shard macOS replay places Direct-CLI review runtime apart from low-touch delivery
- **AND** the four-shard macOS replay places incremental review apart from protected finish
- **AND** regression tests name the cohorts independently of the scheduler's hotspot groups

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows places delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** the four-shard macOS replay places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning the current inventory for eight Windows jobs
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows places incremental review apart from OpenSpec integration
- **AND** the four-shard macOS replay places incremental review apart from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows places incremental review apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows places OpenSpec integration apart from Direct-CLI review receipts
- **AND** the four-shard macOS replay places Task-Guided PR-fix lineage apart from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** partitioning the Windows inventory into eight jobs
- **THEN** Low-Touch Delivery and Operator Workflow run apart
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 39 native tails

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** the four-shard macOS replay assigns the read-only review suite apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying four macOS shards
- **THEN** the four-shard macOS replay places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** partitioning eight Windows jobs or replaying four macOS shards
- **THEN** Windows places Briefs, incremental review, candidate review, and documentation on four distinct shards
- **AND** Windows places read-only review, Supervisor, and Direct-CLI review receipts on three distinct shards
- **AND** the four-shard macOS replay places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 42 native tails

- **WHEN** partitioning eight Windows jobs for CI or replaying four macOS shards
- **THEN** Windows places protected finish, Supervisor, and incremental review on three distinct shards
- **AND** Windows places low-touch delivery apart from delivery runtime
- **AND** the four-shard macOS replay places operator workflow apart from Direct-CLI review receipts
- **AND** regression tests assert the named placements independently of the scheduler

#### Scenario: Separate the Wave 43 native tails

- **WHEN** partitioning eight Windows jobs for CI or replaying four macOS shards
- **THEN** Windows places read-only review apart from Goal-First PR-fix lineage and places integration, Supervisor, and the remaining delivery-operations suite on distinct shards
- **AND** Windows places delivery runtime apart from the remaining delivery-operations suite and Task-Guided lineage apart from documentation
- **AND** the four-shard macOS replay places read-only review apart from Operator Workflow and protected finish apart from low-touch delivery and Task-Guided lineage
- **AND** regression tests assert the named placements independently of the scheduler

### Requirement: Blacksmith Windows replay seed validation

The six-shard Windows scheduler SHALL check seeds before placement and preserve built-in and caller hotspot rules through refinement.

#### Scenario: Reject conflicting seeds

- **WHEN** a caller rule separates two files in a seed group
- **THEN** fail with a descriptive error
