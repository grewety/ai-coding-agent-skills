## MODIFIED Requirements

### Requirement: Windows Core package parity

The distributed orchestration and delivery packages SHALL keep shared scripts byte-identical and each package SHALL contain at most 150 files.

#### Scenario: Packaging verification
- **WHEN** package inventory and parity gates inspect the exact candidate
- **THEN** allow 150 files per package, reject 151 and reject any shared-script byte difference even below the warning threshold.
