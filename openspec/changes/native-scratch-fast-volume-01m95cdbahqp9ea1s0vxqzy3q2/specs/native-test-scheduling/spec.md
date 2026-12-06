## ADDED Requirements

### Requirement: Qualified private storage for native fixture shards

The runner SHALL use the first qualified alternate scratch root for default sharded Windows and macOS runs, considering the explicit scratch root before the runner temp directory. A candidate SHALL be on an identifiable local volume distinct from the default, with at least 1 GiB available. The runner SHALL reject links, Windows reparse points and UNC paths, and ancestry that permits untrusted mutation or exposes ambient configuration. A Windows alternate SHALL be outside the host user profile.

#### Scenario: An alternate qualifies

- **WHEN** a sharded native run has a qualified alternate on a distinct volume
- **THEN** the runner creates a new scratch directory there and verifies its ownership and privacy before starting fixtures
- **AND** macOS scratch uses current UID and mode `0700` with no ACL grants to other principals, or Windows scratch uses the current user SID and a protected inheritable current-user-only DACL
- **AND** each shard retains isolated home, application-data, temp and Git configuration

#### Scenario: Alternate candidates fail selection

- **WHEN** alternate candidates are absent, unsafe, on the same backing store, below the space threshold, or fail creation or privacy verification
- **THEN** the runner removes any owned failed allocation and tries the next candidate
- **AND** it uses the existing private temporary directory allocator when the candidates are exhausted

#### Scenario: The run or setup exits

- **WHEN** wrapper setup fails or the test runner settles after success, failed launch or nonzero exit
- **THEN** the runner removes its owned scratch tree in cleanup and reports any cleanup failure

#### Scenario: An existing execution mode bypasses selection

- **WHEN** Linux, serial, portable or unsharded execution begins
- **THEN** the existing scratch selection and scheduling for that mode apply

### Requirement: Hosted evidence for scratch selection

The project SHALL evaluate alternate scratch storage independently on comparable hosted Windows and macOS runners and require unchanged fixture outcomes, isolation, skip rules and per-host V8 line, branch and function coverage parity. A platform selector SHALL be retained only when paired end-to-end timings show at least 5% median improvement, at least 80% of qualifying pairs improve, and matched filesystem timings corroborate the improvement.

#### Scenario: A platform qualifies

- **WHEN** at least five comparable pairs exercise the alternate root and meet the performance and parity gates
- **THEN** retain baseline and candidate root and runner evidence, job and suite timings, and coverage counts for that platform

#### Scenario: Evidence fails or is incomplete

- **WHEN** selection never exercises a distinct alternate, gains are below threshold, evidence is unavailable, or coverage, fixture stability or cleanup regresses
- **THEN** no speedup is credited for that platform and its selector is excluded from integration
