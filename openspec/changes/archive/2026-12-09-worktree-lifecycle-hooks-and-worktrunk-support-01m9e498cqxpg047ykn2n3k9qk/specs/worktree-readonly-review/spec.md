## ADDED Requirements

### Requirement: Opt-in worktree lifecycle hooks

The lifecycle CLI SHALL run explicitly configured argv without a shell in a verified linked checkout. It SHALL expose the worktree, branch, project, change and stage through the portable DELIVERY environment and bound each invocation.

#### Scenario: An operator selects lifecycle hooks

- **WHEN** an operator opts in with an explicit JSON config
- **THEN** the CLI can run after_create, before_run, after_run and before_remove
- **AND** create runs after_create after setup and retire runs before_remove before removal
- **AND** an unsafe config or failed hook stops the operation
