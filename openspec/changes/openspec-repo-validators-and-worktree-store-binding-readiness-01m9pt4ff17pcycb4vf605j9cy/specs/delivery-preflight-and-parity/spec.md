## ADDED Requirements

### Requirement: Active change metadata and readable deltas

The repository SHALL validate OpenSpec 2.4 change mappings, reject unknown fields outside lowercase x- extensions without whitespace, and enforce single-level change identities and valid capability segments at every depth.

#### Scenario: Metadata and layout checks
- **WHEN** an active mapping lacks both schema and preset, contains invalid field values, hides a nested change, or skips populated specs
- **THEN** validation fails with the offending path

#### Scenario: Nested capabilities
- **WHEN** an active change supplies nested capability deltas
- **THEN** validation checks every spec.md and its current counterpart for identity and scenario formatting and refuses unread files

#### Scenario: Last requirement removed
- **WHEN** applying a delta leaves no requirements
- **THEN** projection requires explicit retire_capabilities approval and represents a retired capability with zero bytes
