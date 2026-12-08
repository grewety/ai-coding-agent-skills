## ADDED Requirements

### Requirement: Static documentation and workflow contract preflight

The local candidate gate SHALL check the operations version pins in the workflow guide, the literal package version assertions in the documentation test, and the static review and delivery contracts.

#### Scenario: Detect a stale or broken contract locally

- **WHEN** an operations version pin diverges from its canonical version or a checked documentation or skill contract changes
- **THEN** the gate identifies the affected file and fails before review or publication
- **AND** the static checks read source without running candidate test code or writing to the worktree
