## ADDED Requirements

### Requirement: Guard unapproved ignored dependencies and bound inventory loading
Guarded change verification SHALL reject unapproved ignored inputs capable of affecting verification and SHALL enforce finite file-count and byte limits before loading contributor-controlled planning inventories.

#### Scenario: Ignored dependency override
- **WHEN** a guarded change worktree contains an unapproved ignored dependency or executable override, including a local `node_modules` directory
- **THEN** the guard refuses verification rather than treating the worktree as clean.

#### Scenario: Approved generated output
- **WHEN** an explicitly approved generated output is present and satisfies the existing safe-path checks
- **THEN** the existing approved-output handling remains available without admitting other ignored inputs.

#### Scenario: Oversized contributor inventory
- **WHEN** the inventory exceeds its file-count, individual-byte or aggregate-byte limit, or cannot be read completely within its limits
- **THEN** the guard fails closed before unbounded loading and does not accept a partial inventory.

#### Scenario: Inventory within bounds
- **WHEN** a safe complete inventory is within all applicable limits
- **THEN** the guard processes it with the existing identity and coverage semantics.
