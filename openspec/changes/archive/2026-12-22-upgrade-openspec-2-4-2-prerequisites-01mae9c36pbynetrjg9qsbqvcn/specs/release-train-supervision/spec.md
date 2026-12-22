## MODIFIED Requirements

### Requirement: Protect global skill edits
The Supervisor SHALL require an update dry-run for freshness checks and preserve edited or unverifiable global skills.

#### Scenario: Overwrite risk
- **WHEN** OpenSpec 2.4.2 reports edits, unverifiable files or a prompt
- **THEN** stop unattended setup and require explicit Operator Decision Card approval before any forced init or update
