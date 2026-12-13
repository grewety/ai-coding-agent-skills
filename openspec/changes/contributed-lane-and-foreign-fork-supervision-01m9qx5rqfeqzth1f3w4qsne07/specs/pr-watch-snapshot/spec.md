# Spec Delta

## ADDED Requirements

### Requirement: Cross-fork snapshot identity

The read-only snapshot CLI SHALL distinguish the PR base repository from its head repository, retain available fork and head identity and bind observations to the exact PR head without changing existing snapshot states.

#### Scenario: Observe a fork head
- **WHEN** an upstream PR references a contributor fork with a differently owned branch
- **THEN** the snapshot reads the PR, commits, checks, review threads and Actions runs against the upstream base repository and binds CI evidence to the observed head SHA
- **AND** the output identifies the fork without requiring equality with the base repository

#### Scenario: Conflicting evidence
- **WHEN** only unrelated fork runs or evidence for a different revision are available
- **THEN** those observations cannot establish clean upstream checks and the existing ambiguity and failure rules apply
