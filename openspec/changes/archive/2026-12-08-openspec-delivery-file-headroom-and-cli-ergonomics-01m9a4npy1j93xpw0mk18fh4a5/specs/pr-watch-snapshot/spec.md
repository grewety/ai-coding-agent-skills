## ADDED Requirements

### Requirement: PR snapshot CLI help
The standalone PR snapshot CLI SHALL support help without a live transport.
#### Scenario: Display snapshot usage
- WHEN invoked with `--help` alone
- THEN it prints usage to stdout, exits zero and makes no GitHub or status-page calls
