## MODIFIED Requirements

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and expose package and size warnings as `headroomAlerts`. Project per-change and combined archive UTF-8 bytes, warning at 38,250 and failing above 45,000. Combine only deltas that pass individual projection. Fail on CI publishing pin, shard coverage or active guide test-path drift.
#### Scenario: Headroom targets met
- WHEN no package or size warning fires
- THEN the alert array is empty
#### Scenario: Detect pre-push drift
- WHEN projected size hits a bound, native CI matrix parity fails, or a root guide or top-level docs guide names a missing test
- THEN report the relevant spec, matrix source or document path

#### Scenario: Resolve guide-relative test links
- WHEN an active guide references a test via `./` or `../`
- THEN resolve the target from the guide's directory

#### Scenario: Read matrix assertions from JavaScript
- WHEN matrix tests contain comments or quoted tokens
- THEN preserve lexical boundaries and compare the static assertions against the CI matrix
