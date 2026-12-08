## MODIFIED Requirements

### Requirement: Reviewer package headroom

The reviewer package SHALL ship at most 42 files and each script SHALL be smaller than 46,000 bytes. Keep preflight at or below 45,000 bytes and skill guidance at or below 5,800 characters.

#### Scenario: Package inventory

- **WHEN** packaging the reviewer
- **THEN** the skill and bundle retain all public CLI entrypoints
- **AND** the shared delivery modules remain byte-identical

## ADDED Requirements

### Requirement: Windows reviewer launch paths

The worktree launcher and native supervisor SHALL share Windows path handling for working directories and client executables.

#### Scenario: Select a Windows working directory

- **WHEN** a reviewer is launched with a Windows working directory
- **THEN** a directory below 259 characters stays plain
- **AND** a longer drive or UNC path uses its extended-length form

#### Scenario: Preserve a Windows batch executable

- **WHEN** a Windows reviewer executable ends in a CMD or BAT extension with optional trailing periods or whitespace
- **THEN** the launch passes the plain executable path with its original spelling
