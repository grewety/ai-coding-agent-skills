## MODIFIED Requirements

### Requirement: Review boundaries and packet feasibility

New charter-v1 requests SHALL include the read-only sandbox limitation. Offline preparation SHALL size cumulative packet headroom before opening a multi-round ledger. Review preparation SHALL reject protected operator paths and reject absolute host paths without a recognized synthetic fixture classification. The fixture classification SHALL apply only to tracked test preimages and postimages and SHALL never override an actual operator root or identity match.

#### Scenario: Insufficient packet headroom
- **WHEN** the actual packet plan and remaining rounds exceed the signed remaining allowance
- **THEN** preflight reports required and available headroom without raising a cap or reserving spend

#### Scenario: Windows fixture in a multi-packet export
- **WHEN** tracked test preimages or postimages contain recognized synthetic workspace, sibling, or example home paths
- **THEN** verified fixture text remains reviewable

#### Scenario: Real operator data or fixture outside tracked tests
- **WHEN** a tracked test contains an actual operator path or identifier, a non-synthetic user home, or an export outside tracked test preimages and postimages contains an absolute host path
- **THEN** preparation rejects the export before exposure
