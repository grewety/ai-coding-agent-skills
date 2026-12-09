## MODIFIED Requirements

### Requirement: Worktree lifecycle action help

The worktree lifecycle CLI SHALL honor explicit action help before strict action option validation without inspecting or mutating a repository.

#### Scenario: Show help with an option from the other action

- **WHEN** a caller supplies a standalone `--help` or `-h` as an option before any `--` terminator in the arguments to `create` or `retire`
- **THEN** the CLI prints usage and exits successfully even if other action arguments are invalid

#### Scenario: Honor the option terminator

- **WHEN** a help flag appears only after the `--` terminator in the action arguments
- **THEN** the CLI treats it as a positional argument and rejects the invocation

#### Scenario: Reserve known string option values

- **WHEN** a help token appears only as the value following `--repo`, `--worktree`, `--branch` or `--base`
- **THEN** the CLI applies strict action option validation without printing help
