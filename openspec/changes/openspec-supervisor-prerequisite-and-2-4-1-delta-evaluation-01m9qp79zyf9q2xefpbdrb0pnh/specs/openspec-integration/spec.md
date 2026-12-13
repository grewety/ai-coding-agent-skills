## ADDED Requirements

### Requirement: Supervisor installation evidence
The probe SHALL identify the effective npm or standalone OpenSpec using local version evidence and keep personal worksets outside delivery authority.

#### Scenario: Offline version check
- **WHEN** the Supervisor checks an installation
- **THEN** prefer version --json, allow strict --version fallback for unsupported commands, enforce at least 2.4.1 and any higher project minimum, and require explicit online authority for --check.

#### Scenario: Personal workset
- **WHEN** a workset includes a repository or external store
- **THEN** preserve approved worksetRoots, independently verify linked checkout custody and store binding, and exclude private member paths from shared evidence.
