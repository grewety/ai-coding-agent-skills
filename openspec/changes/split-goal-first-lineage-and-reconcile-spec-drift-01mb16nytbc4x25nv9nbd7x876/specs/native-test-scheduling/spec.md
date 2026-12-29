## MODIFIED Requirements

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require per-test timings for Briefs, Operator Workflow, incremental review, Goal-First and Task-Guided PR-fix lineage, read-only review, protected finish and delivery operations. Fixture discovery SHALL separate machine-readable results from Node reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** scheduling tests discover these fixtures
- **THEN** require unique names and positive integer durations
- **AND** worker estimates cover all recorded fixture duration
- **AND** protected finish and delivery operations each have four estimates that exactly match greedy loads

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent discovers fixtures via an evaluation child, including inventory assertions, historical runner replay, supervisor registrations and worker estimates
- **THEN** the child emits exactly one inventory framed with `FIXTURE_NAMES_JSON ` without inherited Node test context
- **AND** the parent parses that frame and rejects missing, duplicate or invalid frames

### Requirement: Duration-weighted PR-fix lineage fixtures

Sharded runs SHALL assign Goal-First and Task-Guided PR-fix lineage tests once each by measured duration.

#### Scenario: Schedule the lineage fixtures

- **WHEN** sharding either lineage suite
- **THEN** Windows and macOS cap workers at four and fixture concurrency
- **AND** Linux caps workers at two with up to four CPUs available
- **AND** Goal-First readiness, stale-evidence controls, archive replay and mechanical union run as independent fixtures
- **AND** Task-Guided readiness, stale-evidence controls, receipt replay, receipt custody and forged-gate controls run as independent fixtures
- **AND** fixtures retain assertions and isolation
- **AND** Goal-First readiness retains the waiver rejection, stale-evidence controls retain the wrong-gate, postimage, unrelated and tampered-review rejections, and archive replay retains committed receipt verification

#### Scenario: Run the suite directly

- **WHEN** Node directly runs the Goal-First lineage test file
- **THEN** all eight tests in that file register and run
- **WHEN** Node directly runs the Task-Guided lineage test file
- **THEN** all seven tests in that file register and run
