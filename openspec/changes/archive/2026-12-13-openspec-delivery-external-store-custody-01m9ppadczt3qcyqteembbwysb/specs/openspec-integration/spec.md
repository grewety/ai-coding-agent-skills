## ADDED Requirements

### Requirement: External store selection
Delivery SHALL accept explicit disjoint canonical Git roots and keep native OpenSpec state out of product changes.
External custody SHALL require Goal-First mode and reject incompatible policies, including Task-Guided mode and staged ADR planning.

#### Scenario: Reject invalid custody
- **WHEN** the selected store overlaps the product or its ID is malformed
- **THEN** the guard stops before admission

#### Scenario: Resolve policy for a foreign product
- **WHEN** the foreign `codeRepo` lacks both `AGENTS.md` and `openspec/config.yaml`
- **THEN** delivery SHALL resolve policy from `openspecStore` and default to Goal-First when no mode is declared, without requiring or writing policy files in `codeRepo`

#### Scenario: Preserve single-repository delivery
- **WHEN** the caller omits `--openspec-store`
- **THEN** single-repository custody and receipt behavior SHALL remain unchanged
