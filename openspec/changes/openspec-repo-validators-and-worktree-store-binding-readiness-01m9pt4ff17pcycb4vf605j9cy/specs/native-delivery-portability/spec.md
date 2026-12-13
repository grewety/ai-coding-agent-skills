## ADDED Requirements

### Requirement: Dedicated store binding for linked worktrees

The lifecycle CLI SHALL propagate a verified primary binding as a private ignored binding to the same external store with the canonical linked project path.

#### Scenario: Create and retire
- **WHEN** a bound checkout creates and later retires a linked worktree
- **THEN** creation reports propagation and retirement cleans the untracked local pair without changing the primary binding or store

#### Scenario: Unsafe local state
- **WHEN** a binding is malformed, linked, mismatched or overlaps a checkout, or retirement encounters unexpected local content
- **THEN** the operation fails without deleting that content
