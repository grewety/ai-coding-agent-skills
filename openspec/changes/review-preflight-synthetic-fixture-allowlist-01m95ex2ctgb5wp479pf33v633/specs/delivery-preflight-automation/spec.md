## MODIFIED Requirements

### Requirement: Review boundaries and packet feasibility

New charter-v1 requests SHALL include the read-only sandbox limitation. Offline preparation SHALL size cumulative packet headroom before opening a multi-round ledger. Review preparation SHALL reject protected operator roots and operator usernames in home paths before admitting any fixture. Recognized host-path forms SHALL be rejected unless allowlisted as synthetic in tracked test preimages or postimages.

#### Scenario: Insufficient packet headroom
- **WHEN** the actual packet plan and remaining rounds exceed the signed remaining allowance
- **THEN** preflight reports required and available headroom without raising a cap or reserving spend

#### Scenario: Windows fixture in a multi-packet export
- **WHEN** tracked test preimages or postimages contain recognized synthetic workspace, sibling, or example home paths
- **THEN** verified fixture text remains reviewable

#### Scenario: Real operator data or fixture outside tracked tests
- **WHEN** an export contains a protected operator root such as a private temp directory, a home path naming the operator, a non-synthetic user home, or a recognized host-path form outside tracked test preimages and postimages
- **THEN** preparation rejects the export before exposure

#### Scenario: Portable documentation and public names
- **WHEN** an export contains generic POSIX documentation paths or a public display name that matches the operator's username outside a home path
- **THEN** preparation leaves that text reviewable
