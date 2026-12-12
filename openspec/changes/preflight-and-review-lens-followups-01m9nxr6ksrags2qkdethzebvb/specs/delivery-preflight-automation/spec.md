## MODIFIED Requirements

### Requirement: Limit packaged skill entry files

Candidate preflight SHALL measure every complete packaged SKILL.md in UTF-8 bytes, including frontmatter. Each ratcheted ceiling SHALL equal the current file size. It SHALL retain the independent reviewer character limit and report the path, measured size, ceiling and unit for size diagnostics.

#### Scenario: Default warning and failure boundaries

- **WHEN** a skill without an exception measures 20,399, 20,400, 24,000 or 24,001 bytes
- **THEN** the byte check passes silently at 20,399, emits a packages warning in headroomAlerts at 20,400 and 24,000, and fails at 24,001

#### Scenario: OpenSpec Delivery matches its ceiling

- **WHEN** openspec-delivery measures exactly its ceiling of 30,154 bytes
- **THEN** the byte check passes without a headroom warning

#### Scenario: OpenSpec Delivery cannot grow

- **WHEN** openspec-delivery measures 30,155 bytes
- **THEN** preflight fails

#### Scenario: A reduction leaves unused space

- **WHEN** a ratcheted skill measures less than its ceiling
- **THEN** preflight fails and tells the author to lower the ceiling to the measured size in the same change

#### Scenario: Reviewer character checks remain independent

- **WHEN** autonomous-implementation-review stays below the byte warning threshold
- **THEN** its character check still warns from 5,800 through 6,499 characters and fails above 6,499
