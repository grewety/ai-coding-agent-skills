## ADDED Requirements

### Requirement: Deterministic record-only closure evidence
The system SHALL admit zero-cost closure proof only when complete tree comparison, byte-identical relocated planning inputs, receipt lineage and exact closure gates verify an archive-only change.

#### Scenario: Verified relocation
- **WHEN** a schema-version 2 closure contains only the dated archive relocation and its verified receipt and all closure gates pass
- **THEN** offline receipt and relocation verification may replace a paid closure review.

#### Scenario: Other changes
- **WHEN** any non-archive path or unverified archive content changes
- **THEN** deterministic closure is refused and independent code review is required.

### Requirement: Path-free gate commands
Gate capture SHALL reject command arrays containing private absolute host paths before capture and retain the actual command, outcome and exact revision for admitted gates.

#### Scenario: Repository gates
- **WHEN** the four approved repository-relative gate commands are captured
- **THEN** their evidence is usable without private machine paths.

#### Scenario: Private scanner path
- **WHEN** a scanner requires a private absolute rules path
- **THEN** it runs separately as a retained sidecar comparison rather than in the gate command array.
