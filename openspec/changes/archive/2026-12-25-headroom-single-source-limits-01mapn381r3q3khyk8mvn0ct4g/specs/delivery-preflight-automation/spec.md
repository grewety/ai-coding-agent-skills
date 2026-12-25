## MODIFIED Requirements

### Requirement: Limit packaged skill entry files

Candidate preflight SHALL measure every complete packaged SKILL.md in UTF-8 bytes, including frontmatter. It SHALL use the same byte and line ceilings for all skills and allow reductions without a limit change. It SHALL retain the independent reviewer character limit and report the path, measured size, ceiling and unit for size diagnostics.

#### Scenario: Default warning and failure boundaries

- **WHEN** any skill measures 20,399, 20,400, 24,000 or 24,001 bytes
- **THEN** the byte check passes silently at 20,399, emits a packages warning in headroomAlerts at 20,400 and 24,000, and fails at 24,001

#### Scenario: OpenSpec Delivery matches its ceiling

- **WHEN** openspec-delivery measures exactly 24,000 bytes
- **THEN** the byte check passes with a headroom warning

#### Scenario: OpenSpec Delivery cannot grow

- **WHEN** openspec-delivery exceeds the common ceiling at 24,001 bytes
- **THEN** preflight fails

#### Scenario: A reduction leaves unused space

- **WHEN** a skill shrinks below its warning threshold
- **THEN** the byte check passes silently and leaves the shared ceiling unchanged

#### Scenario: Reviewer character checks remain independent

- **WHEN** autonomous-implementation-review stays below the byte warning threshold
- **THEN** its character check still warns from 5,800 through 6,499 characters and fails above 6,499
