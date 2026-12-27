## ADDED Requirements

### Requirement: Bound candidate metadata validation independently

When OpenSpec checks are enabled, the candidate gate SHALL run full issue-required metadata validation with a 60,000 ms default timeout for that check alone.

#### Scenario: Slow valid checkout

- **WHEN** validation succeeds after 20 seconds and before 60 seconds with no timeout override
- **THEN** the candidate reports `openspec_metadata` as passed

#### Scenario: Explicit timeout

- **WHEN** the operator supplies a valid `--timeout-ms` and metadata validation exceeds it
- **THEN** the gate fails `openspec_metadata` and reports the requested deadline

#### Scenario: Missing issue

- **WHEN** an active proposal lacks its required issue
- **THEN** metadata validation still fails the candidate and identifies the violation

### Requirement: Preserve archive scope with linked dependencies

Supervisor guidance SHALL retain archive scope checks while allowing the repository's ignored dependency link.

#### Scenario: Prepare a clean archive worktree

- **WHEN** primary dependencies are available
- **THEN** the guide documents automatic linking and `--link-node-modules` to require it
- **AND** it keeps unrelated changes out of archive scope without requiring the link to be disabled
