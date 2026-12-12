## MODIFIED Requirements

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

- **WHEN** partitioning the 75-file Blacksmith Windows inventory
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
