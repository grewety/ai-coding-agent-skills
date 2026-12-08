## ADDED Requirements

### Requirement: Candidate report BOM handling

The worktree review CLI SHALL accept at most one leading UTF-8 BOM in the input supplied to `--check-candidate` and SHALL reject any remaining raw BOM with a specific diagnostic before parsing the report.

#### Scenario: Accept one leading BOM

- **WHEN** a candidate report starts with one UTF-8 BOM followed by valid raw or fenced JSON
- **THEN** parse the report after removing the leading BOM
- **AND** accept JSON string values that use the Unicode escape for U+FEFF

#### Scenario: Reject a repeated or misplaced BOM

- **WHEN** a candidate report contains another raw BOM or a raw BOM anywhere other than its first character
- **THEN** reject it with `Unexpected UTF-8 BOM in --check-candidate JSON`
