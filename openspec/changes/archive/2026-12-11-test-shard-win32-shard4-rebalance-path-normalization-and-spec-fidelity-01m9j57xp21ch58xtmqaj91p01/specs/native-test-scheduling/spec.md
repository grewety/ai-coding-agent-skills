## MODIFIED Requirements

### Requirement: Measured shard file durations

Shard, targeted and full macOS CI runs SHALL emit one final JSON summary sorted by original filename. It SHALL report wall milliseconds from first start to last exit or null for missing, unreadable or invalid timings. The runner SHALL preserve the test exit status.

#### Scenario: Select targeted files

- **WHEN** given comma-separated `--files` or repeated `--file`
- **THEN** select discovered basenames or `tests/` paths in caller order, allowing an optional `./` before `tests/` and Windows separators
- **AND** reject unknown, duplicate, empty or traversal names and mixing with `--shard`
- **AND** `--list` and `--json` inspect without execution

#### Scenario: Report the completed shard

- **WHEN** tests run by shard, targeted selection or with `TEST_SHARD_TIMINGS=1`
- **THEN** `TEST_SHARD_TIMINGS_MS` reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a timing record is incomplete or invalid
- **THEN** report null for that file and retain other timings
- **AND** the runner returns the test exit status

#### Scenario: Report full macOS CI timings

- **WHEN** native CI runs unsharded
- **THEN** only macOS sets `TEST_SHARD_TIMINGS=1` for `npm test` and emits the final `TEST_SHARD_TIMINGS_MS` summary

### Requirement: Duration-weighted test-file partitioning with hotspot separation

The command SHALL place whole files initially on the least-loaded eligible shard, using fixture estimates for missing weights. Windows and macOS layouts SHALL enforce named separations. Assignments SHALL be deterministic, disjoint and nonempty. The command SHALL reject invalid selections before execution and list filenames or JSON without running tests.

#### Scenario: Inspect weighted shards

- **WHEN** listing all shards for a valid total on the same platform and inventory
- **THEN** the lists contain every discovered file exactly once
- **AND** repeated listings are identical

#### Scenario: Separate Windows hotspots

- **WHEN** the current test inventory is partitioned into eight Windows shards
- **THEN** the two PR-fix lineage suites run apart
- **AND** the two Direct-CLI review suites run apart
- **AND** delivery-operations briefs and OpenSpec integration run apart
- **AND** delivery runtime and Task-Guided PR-fix lineage run apart
- **AND** delivery-operations briefs and delivery runtime run apart
- **AND** operator workflow, incremental review, read-only review, and Task-Guided PR-fix lineage occupy four distinct shards
- **AND** a bounded replay balancing pass keeps the eight heaviest files and all named separations fixed

#### Scenario: Balance six Blacksmith Windows shards

- **WHEN** partitioning 75 files into six Blacksmith Windows shards
- **THEN** existing separations hold, including Protected Finish from Delivery Runtime
- **AND** Protected Finish runs apart from Task-Guided PR-fix lineage, Implementer Runtime, and Gate Capture
- **AND** Low-Touch Delivery runs apart from Delivery Operations and OpenSpec Orchestration Core
- **AND** each shard's median-weight sum and two-lane peak are at most 177 and 90 seconds
- **AND** the highest sum is at most 1.03 times the lowest
- **AND** Wave 57–59 hosted peak/sum limits are 197,234/394,402, 197,604/394,843, and 186,163/371,190 ms in order
- **AND** Wave 71 Blacksmith peak/sum limits are 92,000/182,000, 90,000/178,000, and 102,000/195,000 ms in order
- **AND** a Wave 71 run/ceiling count mismatch raises a descriptive error
- **AND** Windows 8-shard and both macOS assignments match the baseline
- **AND** Task-Guided PR-fix lineage runs apart from Local Profile Installation, and Supervisor runs apart from Finish Credits
- **AND** Finish Credits, Implementer Claims and Local Profile Installation move from shard 4 to shard 5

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
- **AND** regression tests name all four pairs independently of the scheduler

#### Scenario: Separate the delivery-operations macOS hotspots

- **WHEN** replaying the current inventory in four macOS shards
- **THEN** the Briefs and Supervisor suite files run apart

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

#### Scenario: Separate former native tail cohorts

- **WHEN** partitioning the eight Windows jobs or replaying the four-shard macOS layout
- **THEN** on Windows, delivery-operations briefs, Direct-CLI review receipts, and delivery operations occupy three distinct shards, and delivery runtime and delivery-operations supervisor run apart
- **AND** on Windows, delivery-operations briefs and Direct-CLI review runtime run apart, and low-touch delivery and delivery-operations supervisor run apart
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

- **WHEN** partitioning the Windows inventory into eight jobs
- **THEN** Low-Touch Delivery and Operator Workflow run apart
- **AND** regression tests assert those placements independently of the scheduler

#### Scenario: Separate the Wave 39 native tails

- **WHEN** the current eight Windows jobs are assigned or the four-shard macOS inventory is replayed
- **THEN** Windows assigns Low-Touch Delivery apart from Briefs, Operator Workflow, Task-Guided PR-fix lineage, read-only review, protected finish, Goal-First PR-fix lineage, and OpenSpec integration
- **AND** the four-shard macOS replay assigns the read-only review suite apart from incremental review, Low-Touch Delivery, Direct-CLI review receipts and Task-Guided PR-fix lineage

#### Scenario: Separate the Wave 40 native tails

- **WHEN** replaying the current macOS test inventory in four shards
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
