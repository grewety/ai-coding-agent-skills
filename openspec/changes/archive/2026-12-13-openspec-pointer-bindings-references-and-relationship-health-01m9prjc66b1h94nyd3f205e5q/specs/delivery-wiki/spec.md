## ADDED Requirements

### Requirement: Resolve and diagnose OpenSpec relationships offline
The wiki SHALL honor config-only OpenSpec store pointers, preserve local planning and vault-only bindings, and verify store identity without fetching remotes.

#### Scenario: Shared planning
- **WHEN** a product declares a string or shared map pointer without local planning directories
- **THEN** overlap and wave planning use the matching private or registered store and reject conflicting identities

#### Scenario: Dedicated worktree
- **WHEN** a dedicated pointer lacks a safe local binding to the exact canonical project and matching store
- **THEN** resolution fails without using a shared checkout

#### Scenario: Relationship health
- **WHEN** a pointer is malformed, ignored due to local planning, or carries inert declarations, or governing references are invalid or unavailable
- **THEN** doctor, reconcile and environment inspection identify the problem locally, skipping self references and rejecting malformed config-only routing

#### Scenario: CLI readiness
- **WHEN** environment inspection finds an OpenSpec executable
- **THEN** it reports origin and version readiness for store, doctor and context from version 2.4.0 onward without a command shell
