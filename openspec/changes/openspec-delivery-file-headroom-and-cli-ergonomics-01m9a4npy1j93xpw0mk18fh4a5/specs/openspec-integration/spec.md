## MODIFIED Requirements

### Requirement: OpenSpec delivery package headroom
OpenSpec Delivery SHALL ship ≤44 files, with scripts <46,000 bytes. Current delivery-wiki and integration specs SHALL each stay ≤36,000 bytes.
#### Scenario: Verify the refactored distribution
- WHEN verifying local candidate and affected delivery suites
- THEN size and inventory checks report zero alerts
- AND retain entrypoints, exit codes, fields and fail-closed checks

## ADDED Requirements

### Requirement: Archive and candidate CLI help
The repository archive and candidate-check CLIs SHALL support `--help`.
#### Scenario: Discover local CLI usage
- WHEN the operator passes `--help` to either CLI
- THEN it prints usage to stdout and exits zero without inspecting or mutating the checkout

### Requirement: Candidate headroom reporting
Candidate JSON SHALL expose `headroomAlerts` for the package and byte-cap warnings and retain the existing `warnings` field.
#### Scenario: Headroom targets met
- WHEN no package or byte-cap warning fires
- THEN the alert array is empty
