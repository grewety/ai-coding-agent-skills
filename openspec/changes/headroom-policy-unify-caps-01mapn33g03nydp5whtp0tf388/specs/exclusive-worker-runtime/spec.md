## MODIFIED Requirements

### Requirement: Windows Core package parity

The distributed orchestration and delivery packages SHALL keep shared scripts byte-identical and each package SHALL contain at most 60 files.

#### Scenario: Packaging verification
- **WHEN** package inventory and parity gates inspect the exact candidate
- **THEN** both packages meet the ceiling and shared-script parity.
