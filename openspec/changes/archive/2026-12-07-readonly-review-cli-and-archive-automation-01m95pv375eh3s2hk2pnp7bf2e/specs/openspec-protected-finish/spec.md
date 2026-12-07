## ADDED Requirements

### Requirement: Promotion-aware archive closeout

Authorized closeout SHALL select archive skip-specs only when all delta operations are already reflected in current specs. Closeout with promotion SHALL add version-1 spec identity frontmatter to newly created current specs and run strict OpenSpec and repository metadata validation.

#### Scenario: All requirements were promoted before archive

- **WHEN** the current specs already reflect every delta operation
- **THEN** archive relocates the change without reapplying the deltas

#### Scenario: Archive creates a capability

- **WHEN** authorized archive creates a current spec
- **THEN** it receives the capability's spec identity frontmatter and passes both required validation gates
