## MODIFIED Requirements

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤44 files with scripts <46,000 B and current delivery-wiki and integration specs ≤36,000 B.
#### Scenario: Verify the refactored distribution
- WHEN running candidate and affected delivery gates
- THEN inventory and size checks report zero alerts and preserve entrypoints, exit codes, fields and fail-closed checks

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. Archive SHALL default omitted `--repo` to the current directory and require a checkout root.
#### Scenario: Discover local CLI usage
- WHEN passed `--help`
- THEN print usage to stdout and exit zero without inspecting or mutating the checkout

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and expose package and size warnings as `headroomAlerts`. Project per-change and combined archive UTF-8 bytes, warning at 38,250 and failing above 45,000. Fail on CI publishing pin, shard coverage or active guide test-path drift.
#### Scenario: Headroom targets met
- WHEN no package or size warning fires
- THEN the alert array is empty
#### Scenario: Detect pre-push drift
- WHEN projected size hits a bound, native CI matrix parity fails, or a root guide or top-level docs guide names a missing test
- THEN report the relevant spec, matrix source or document path
