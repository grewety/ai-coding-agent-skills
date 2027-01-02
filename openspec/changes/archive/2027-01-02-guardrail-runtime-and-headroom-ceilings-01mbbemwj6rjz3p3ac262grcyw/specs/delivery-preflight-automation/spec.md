## REMOVED Requirements

### Requirement: Limit packaged skill entry files

**Reason**: The reviewer character quota conflicts with the common byte and physical-line limits.
**Migration**: Apply “Uniform limits for packaged skill entries” to every skill. Preserve existing byte and line diagnostics and required Herdr anchors.

## ADDED Requirements

### Requirement: Uniform limits for packaged skill entries

Candidate preflight SHALL measure every complete packaged SKILL.md in UTF-8 bytes, including frontmatter. It SHALL use the same byte and line ceilings for all skills and allow reductions without a limit change. It SHALL report the path, measured size, ceiling and unit for size diagnostics.

#### Scenario: Default warning and failure boundaries

- **WHEN** any skill, including `openspec-delivery`, measures 20,399, 20,400, 24,000 or 24,001 bytes
- **THEN** the byte check passes silently at 20,399, emits a packages warning in headroomAlerts at 20,400 and 24,000, and fails at 24,001

#### Scenario: A reduction leaves unused space

- **WHEN** a skill shrinks below its warning threshold
- **THEN** the byte check passes silently and leaves the shared ceiling unchanged

#### Scenario: Reviewer character counts are informational

- **WHEN** preflight measures the reviewer entry or its Herdr adapter section
- **THEN** character counts SHALL never trigger warnings or failures. Missing required Herdr anchors SHALL fail validation.

#### Scenario: Reviewer entry has no character quota

- **WHEN** an otherwise valid `autonomous-implementation-review/SKILL.md` has 7,000 ASCII characters across 200 physical lines
- **THEN** the entry passes silently in source and distribution. The common 24,000-byte and 500-physical-line ceilings and Claude's 200-character description limit still apply. A 501-line entry of the same byte length fails.
