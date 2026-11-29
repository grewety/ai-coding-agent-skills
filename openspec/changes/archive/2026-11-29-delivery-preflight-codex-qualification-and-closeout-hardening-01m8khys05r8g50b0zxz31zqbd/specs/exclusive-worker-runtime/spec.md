## ADDED Requirements

### Requirement: Codex schema-4 qualification compatibility
The implementer adapter SHALL support schema-4 qualification for Codex 0.172.0 and later compatible versions while retaining the existing qualified-route admission controls.

#### Scenario: Compatible qualified Codex
- **WHEN** the observed Codex version and schema-4 evidence satisfy every applicable qualification control
- **THEN** worker-backed execution can be admitted without a direct-edit fallback.

#### Scenario: Qualification evidence is inadequate
- **WHEN** version, effective settings, native containment, controls or evidence are unsupported, missing or mismatched
- **THEN** dispatch remains blocked with the actual failed predicate and no automatic fallback.
