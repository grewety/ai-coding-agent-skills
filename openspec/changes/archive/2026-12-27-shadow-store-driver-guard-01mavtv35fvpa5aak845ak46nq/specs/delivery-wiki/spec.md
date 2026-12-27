## ADDED Requirements

### Requirement: Shadow store readiness
Readiness lint SHALL report per-project store evidence and unexpected product OpenSpec directories without modifying either store.

#### Scenario: Vault holds the specs
- **WHEN** the project vault contains `openspec/specs/` and Git tracks no product `openspec/` tree
- **THEN** lint identifies a shadow store and warns if a local directory exists, even when ignored

#### Scenario: Explicit external store
- **WHEN** external mode is configured and the product has no tracked specs
- **THEN** lint identifies the guard even without a vault mirror

#### Scenario: Product owns the specs
- **WHEN** a normal in-repository project tracks its specs
- **THEN** a vault mirror alone does not activate the guard

#### Scenario: Inspection is uncertain
- **WHEN** a link is unsafe or a required read fails
- **THEN** block selection and report uncertainty without assuming absence

#### Scenario: Conflicting ownership
- **WHEN** explicit external mode conflicts with tracked product specs
- **THEN** block selection and escalate the conflict
