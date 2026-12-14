## ADDED Requirements

### Requirement: Bounded Git metadata for review caches

The reviewer SHALL read Git text metadata for local store and diff cache eligibility only from regular, non-symlink files with verified descriptor identity. It SHALL reject content beyond 65,536 bytes including growth during reading.

#### Scenario: Unsafe metadata

- **WHEN** a marker file, commondir, config or packed-refs is linked, non-regular, oversized or changes identity
- **THEN** the affected probe declines cache reuse without accepting partial content

#### Scenario: Optional metadata absent

- **WHEN** commondir or packed-refs is absent in an otherwise eligible repository
- **THEN** the reviewer uses the Git directory as the default common directory and permits absent packed refs
