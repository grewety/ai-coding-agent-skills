## ADDED Requirements

### Requirement: Dispatch for zero-footprint forks
The Supervisor SHALL coordinate from the vault and verify the external store identity separately from the clean product worktree.

#### Scenario: Authorized external dispatch
- **WHEN** a fork uses an external store
- **THEN** the Driver selects the store explicitly without binding the fork and direct worktree review checks the product diff for delivery files

#### Scenario: Unresolved identity
- **WHEN** the configured store cannot be verified
- **THEN** the Supervisor stops before dispatch
