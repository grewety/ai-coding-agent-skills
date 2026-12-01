## ADDED Requirements

### Requirement: Consistent release train roles
Release-train guidance SHALL distinguish the human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer without changing historical serialized evidence identities.

#### Scenario: Parallel changes
- **WHEN** a qualified Supervisor dispatches independent Drivers to separate worktrees
- **THEN** each Driver retains its own change authority and the Supervisor reconciles observations without becoming the implementation writer.

#### Scenario: Historical evidence
- **WHEN** existing records use legacy serialized role keys
- **THEN** replay continues to accept those keys without treating them as new role authority.
