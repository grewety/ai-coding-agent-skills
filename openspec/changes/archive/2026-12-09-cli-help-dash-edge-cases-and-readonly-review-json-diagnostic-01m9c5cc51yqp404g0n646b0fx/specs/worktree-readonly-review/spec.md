## ADDED Requirements

### Requirement: Candidate report JSON diagnostics

The worktree review CLI SHALL require a JSON object in the input supplied to `--check-candidate` and SHALL validate the complete payload for JSON syntax and unique keys.

#### Scenario: Reject leading output in a candidate report

- **WHEN** the payload starts with non-object text such as an npm script banner before a JSON object
- **THEN** reject the report without skipping the leading text
- **AND** identify the `--check-candidate` path and suggest generating the report with `node scripts/check-candidate.mjs --json`

#### Scenario: Reject malformed or duplicate JSON fields

- **WHEN** the report starts with a JSON object but contains malformed JSON or duplicate keys
- **THEN** reject the report with the strict JSON validation diagnostic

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

#### Scenario: Reject a literal double dash as a string option value

- **WHEN** a caller invokes `create --branch -- --help`
- **THEN** the CLI rejects the ambiguous branch value without printing help
