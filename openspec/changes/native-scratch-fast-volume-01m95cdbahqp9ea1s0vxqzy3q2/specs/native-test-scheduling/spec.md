## ADDED Requirements

### Requirement: Qualified private storage for native fixture shards

The runner SHALL use the first qualified alternate scratch root for default sharded Windows and macOS runs, considering the explicit scratch root before runner temp. Qualification SHALL require an identifiable distinct local volume with at least 1 GiB available, safe ancestry, and verified private creation. The existing private temporary directory allocator SHALL apply when no alternate qualifies.

#### Scenario: An alternate qualifies

- **WHEN** a sharded native run has a qualified alternate on a distinct volume
- **THEN** the runner creates a new scratch directory there and verifies its ownership and privacy before starting fixtures
- **AND** macOS scratch uses current UID and mode `0700` with no ACL grants to other principals, or Windows scratch uses the current user SID and a protected inheritable current-user-only DACL
- **AND** each shard retains isolated home, application-data, temp and Git configuration

#### Scenario: Alternate candidates fail selection

- **WHEN** alternate candidates are absent, unsafe, on the same backing store, below the space threshold, or fail creation or privacy verification
- **THEN** the runner removes any owned failed allocation and tries the next candidate
- **AND** it uses the existing private temporary directory allocator when the candidates are exhausted

#### Scenario: An alternate path is unsafe

- **WHEN** a candidate has a link or reparse component, is a Windows UNC path or lies under the Windows user profile, or its ancestors allow untrusted mutation of the scratch path or expose ambient configuration
- **THEN** the runner rejects the candidate

#### Scenario: An attempted allocation cannot be settled safely

- **WHEN** cleanup fails or the runner cannot establish ownership or teardown of an attempted allocation
- **THEN** the runner reports a visible error and exits nonzero
- **AND** no further candidate or fallback is attempted

#### Scenario: The run or setup exits

- **WHEN** wrapper setup fails or the test runner settles after success, failed launch or nonzero exit
- **THEN** the runner removes its owned scratch tree in cleanup and reports any cleanup failure

#### Scenario: An existing execution mode bypasses selection

- **WHEN** Linux, serial, portable or unsharded execution begins
- **THEN** the existing scratch selection and scheduling for that mode apply

## MODIFIED Requirements

### Requirement: Same-runner performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and Windows verification jobs for each measured runner class, together with the five slowest suites, before crediting any performance target for native scheduling. Material slowdown, new timeouts, out-of-memory failures or new fixture flakes SHALL be treated as abort conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a candidate raises the default native concurrency and the same-runner measurement shows new fixture timeouts or no material wall-time reduction
- **THEN** the candidate is not credited and the default bound is retained or the override is lowered

#### Scenario: An alternate volume is evaluated

- **WHEN** scratch selection is evaluated on comparable baseline and candidate hosted jobs within a runner class
- **THEN** retain job and suite timings and the observed selection or fallback outcome
- **AND** credit improvement only where the alternate was used and fixture isolation, test parity and cleanup were preserved
- **AND** Windows scratch-selection changes demonstrate local Windows V8 line, branch and function coverage parity

#### Scenario: Single-store macOS compatibility

- **WHEN** hosted macOS exposes no qualified alternate
- **THEN** full macOS verification exercises the private fallback
- **AND** the result records compatibility without a macOS performance claim
