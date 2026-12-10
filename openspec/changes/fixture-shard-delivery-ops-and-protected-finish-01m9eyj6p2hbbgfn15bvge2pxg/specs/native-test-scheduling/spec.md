## MODIFIED Requirements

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

### Requirement: Explicit measured fixture inventories

Scheduling tests SHALL require recorded per-test durations for Briefs, Operator
Workflow, incremental review, both Goal-First and Task-Guided PR-fix lineage,
read-only review, protected finish and delivery operations. Fixture discovery
SHALL isolate its machine-readable result from Node test reporter output.

#### Scenario: Require records for discovered fixtures

- **WHEN** a scheduling test discovers the fixtures in any of these suites
- **THEN** each fixture name is unique and has its own positive integer duration entry
- **AND** the configured worker estimates account for the complete recorded fixture duration
- **AND** the four estimates for protected finish and delivery operations match their exact greedy placement loads

#### Scenario: Isolate fixture discovery output

- **WHEN** the parent test runs fixture discovery in an evaluation child
- **THEN** the child has no inherited Node test context and emits a framed fixture inventory
