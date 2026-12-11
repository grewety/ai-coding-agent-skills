## MODIFIED Requirements

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The command SHALL initially place whole files on the least-loaded eligible shard, estimating missing weights from fixtures. Windows and macOS SHALL enforce named separations. Shards SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before execution and list files or JSON without running tests.

#### Scenario: Inspect weighted shards

- **WHEN** listing every shard for a valid total, platform and inventory
- **THEN** each discovered file occurs exactly once
- **AND** repeated listings are identical

#### Scenario: Separate Windows hotspots

- **WHEN** partitioning eight Windows shards
- **THEN** both PR-fix lineage suites run apart
- **AND** both Direct-CLI review suites run apart
- **AND** delivery-operations briefs and OpenSpec integration run apart
- **AND** delivery runtime and Task-Guided PR-fix lineage run apart
- **AND** delivery-operations briefs and delivery runtime run apart
- **AND** operator workflow, incremental review, read-only review and Task-Guided PR-fix lineage use distinct shards
- **AND** bounded replay preserves the eight heaviest placements and all separations

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning the 75-file Blacksmith Windows inventory
- **THEN** existing separations hold
- **AND** Protected Finish runs apart from Delivery Runtime, Task-Guided lineage, Implementer Runtime and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and Orchestration Core
- **AND** median-weight sum/peak caps are 177 s/90 s, with max/min sum ≤ 1.03
- **AND** hosted Wave 57–59 peak/sum caps in ms are 197234/394402, 197604/394843 and 186163/371190
- **AND** Blacksmith Wave 71 peak/sum caps in ms are 92000/182000, 90000/178000 and 102000/195000
- **AND** mismatched Wave 71 run and ceiling counts give a descriptive error
- **AND** Windows 8-shard and both macOS layouts match baseline
- **AND** Task-Guided lineage and Local Profile Installation run apart
- **AND** Finish Credits, Implementer Claims and Local Profile Installation run outside shard 4
- **AND** Candidate Check and Gate Capture use shards 1–3, apart from Supervisor and Goal-First lineage respectively
- **AND** Supervisor runs apart from Finish Credits
- **AND** `evidence-retention.test.mjs` runs on shard 1/6, Task-Guided PR-fix Lineage and `openspec-delivery.test.mjs` on 2/6, and `test-shard.test.mjs` on 5/6
- **AND** shards 4 and 6 cap sum/peak at 175.5 s/88.5 s and 101% of each metric's six-shard mean, six-shard median and maximum of the other four shards

#### Scenario: Separate macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** both PR-fix lineage suites run apart
- **AND** both Direct-CLI review suites run apart
- **AND** delivery runtime runs apart from Direct-CLI review runtime
- **AND** low-touch delivery runs apart from Task-Guided PR-fix lineage

#### Scenario: Separate Blacksmith macOS hotspots

- **WHEN** partitioning two Blacksmith macOS shards
- **THEN** Goal-First PR-fix lineage and Task-Guided PR-fix lineage run apart
- **AND** Direct-CLI review receipts and Direct-CLI review runtime run apart
- **AND** Protected Finish and Low-Touch Delivery run apart
- **AND** Delivery Operations and Delivery Operations Supervisor run apart
- **AND** tests name each pair independently

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying four macOS shards
- **THEN** Briefs and Supervisor run apart

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** exit nonzero before running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows separates Briefs, Direct-CLI review receipts and Delivery Operations onto distinct shards and separates Delivery Runtime from Supervisor
- **AND** Windows separates Briefs from Direct-CLI review runtime and Low-Touch Delivery from Supervisor
- **AND** macOS places Direct-CLI review runtime apart from low-touch delivery
- **AND** macOS places incremental review apart from protected finish
- **AND** tests name cohorts independently of scheduler hotspot groups

#### Scenario: Separate Wave 25 tail cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows puts delivery-operations briefs apart from Task-Guided PR-fix lineage and gate capture
- **AND** macOS places incremental review apart from low-touch delivery and delivery-operations briefs
- **AND** tests assert placements independently

#### Scenario: Separate the Wave 26 Windows tail

- **WHEN** partitioning eight Windows shards
- **THEN** protected finish, low-touch delivery and Direct-CLI review receipts occupy three distinct shards
- **AND** tests assert placements independently

#### Scenario: Separate the Wave 34 review cohorts

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows puts incremental review apart from OpenSpec integration
- **AND** macOS places incremental review apart from delivery runtime

#### Scenario: Separate the Wave 35 review hotspots

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows puts incremental review apart from Direct-CLI review receipts
- **AND** macOS places Goal-First PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 36 native hotspots

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows puts OpenSpec integration apart from Direct-CLI review receipts
- **AND** macOS places Task-Guided PR-fix lineage apart from delivery runtime

#### Scenario: Separate the Wave 38 Windows tail

- **WHEN** partitioning eight Windows shards
- **THEN** Low-Touch Delivery and Operator Workflow run apart
- **AND** tests assert placements independently

#### Scenario: Separate the Wave 39 native tails

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** macOS places read-only review apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying four macOS shards
- **THEN** macOS places Low-Touch Delivery apart from Operator Workflow, protected finish apart from Direct-CLI review receipts, and Task-Guided PR-fix lineage apart from Direct-CLI review runtime

#### Scenario: Separate the Wave 41 native tails

- **WHEN** partitioning eight Windows shards or replaying four macOS shards
- **THEN** Windows puts Briefs, incremental review, candidate review, and documentation on four distinct shards
- **AND** Windows puts read-only review, Supervisor, and Direct-CLI review receipts on three distinct shards
- **AND** macOS places Low-Touch Delivery, Direct-CLI review receipts, and Goal-First PR-fix lineage on three distinct shards
- **AND** tests assert placements independently

#### Scenario: Separate the Wave 42 native tails

- **WHEN** partitioning eight Windows CI shards or replaying four macOS shards
- **THEN** Windows puts protected finish, Supervisor, and incremental review on three distinct shards
- **AND** Windows puts low-touch delivery apart from delivery runtime
- **AND** macOS places operator workflow apart from Direct-CLI review receipts
- **AND** tests assert placements independently

#### Scenario: Separate the Wave 43 native tails

- **WHEN** partitioning eight Windows CI shards or replaying four macOS shards
- **THEN** Windows separates read-only review from Goal-First PR-fix lineage and gives integration, Supervisor and the remaining delivery-operations suite distinct shards
- **AND** Windows puts delivery runtime apart from the remaining delivery-operations suite and Task-Guided lineage apart from documentation
- **AND** macOS places read-only review apart from Operator Workflow and protected finish apart from low-touch delivery and Task-Guided lineage
- **AND** tests assert placements independently

### Requirement: Blacksmith Windows replay seed validation

`partitionTestFiles` SHALL accept `blacksmithWindowsHotspots` as an array of string arrays and throw a descriptive `TypeError` for other shapes. Groups extend built-in rules only on `win32/6`. That scheduler SHALL validate seeds before placement and preserve both sets of rules during refinement.

#### Scenario: Reject conflicting seeds

- **WHEN** a caller hotspot rule conflicts with a seed group
- **THEN** fail with a descriptive error

#### Scenario: Reject malformed caller hotspot groups

- **WHEN** given a non-array option, non-array group or non-string entry
- **THEN** throw a `TypeError` naming the option and expected shape
