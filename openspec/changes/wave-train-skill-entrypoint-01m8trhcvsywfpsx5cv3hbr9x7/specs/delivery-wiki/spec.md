# Spec Delta

## ADDED Requirements

### Requirement: Minimal train invocation guidance
New project train guidance SHALL point operators to the explicit short Wave-Train invocation while preserving manual resume and existing authority boundaries. Existing vault files SHALL change only through an authorized wiki operation.

#### Scenario: New project scaffold
- **WHEN** an authorized wiki operation creates project train guidance
- **THEN** the guidance identifies the short skill invocation without duplicating its evolving train rules
- **AND** plain Supervisor resume remains manual and the guidance itself grants no authority

#### Scenario: Existing vault
- **WHEN** the skill package is updated without an authorized vault write
- **THEN** existing project train files remain unchanged
