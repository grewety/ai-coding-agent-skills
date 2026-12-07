## ADDED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, two macOS jobs and three Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** the required check fails if any selected matrix job fails

### Requirement: Duration-weighted test-file partitioning

The shard command SHALL deterministically assign whole test files to the
least-loaded shard in descending estimated duration order, using platform
estimates when available. It SHALL produce disjoint and nonempty assignments
for supported shard counts. It SHALL support inspecting a selected shard as a
filename list or JSON without executing tests and SHALL reject invalid shard
selections before executing tests.

#### Scenario: Inspect weighted shards

- **WHEN** all shards for a valid total are listed for the same platform and inventory
- **THEN** the lists contain every discovered test file exactly once across all shards
- **AND** repeated invocations yield the same lists

#### Scenario: Refuse an invalid shard

- **WHEN** the shard index or total is malformed or out of bounds
- **THEN** the command exits nonzero without running tests

## MODIFIED Requirements

### Requirement: Same-runner performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and
Windows verification jobs for each measured runner class, together with the
five slowest suites, before crediting any performance target for native
scheduling. For a sharded matrix, the measured completion time SHALL include
all required shards for that platform. Material slowdown, new timeouts,
out-of-memory failures or new fixture flakes SHALL be treated as abort
conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes job partitioning or the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a candidate raises the default native concurrency and the same-runner measurement shows new fixture timeouts or no material wall-time reduction
- **THEN** the candidate is not credited and the default bound is retained or the override is lowered
