## ADDED Requirements

### Requirement: Active change metadata and readable deltas

The repository SHALL validate OpenSpec 2.4 change mappings, reject unknown fields outside lowercase x- extensions without whitespace, and enforce single-level change identities and valid capability segments at every depth.

#### Scenario: Metadata and layout checks
- **WHEN** an active mapping lacks both schema and preset, contains invalid field values, hides a nested change, or skips populated specs
- **THEN** validation fails with the offending path

#### Scenario: Nested capabilities
- **WHEN** an active change supplies nested capability deltas
- **THEN** validation checks every spec.md and its current counterpart for identity and scenario formatting and refuses unread files

#### Scenario: Archive sizing after full removal
- **WHEN** a delta removes all requirements from an existing capability and a caller such as `checkArchiveProjection` invokes `projectSpec(current, delta, change, capability)`
- **THEN** `options?.retireCapabilities === undefined` and the projector returns `""` (0 projected bytes)

#### Scenario: Full removal without explicit retirement approval
- **WHEN** a delta removes all requirements from an existing capability and `.openspec.yaml` does not declare `retire_capabilities: true`
- **THEN** `validateMetadata` reads the mapping and passes `{ retireCapabilities: Boolean(retire_capabilities) }` to `projectSpec`
- **AND** `projectSpec` rejects full removal with `{ retireCapabilities: false }`, causing validation to fail
