## ADDED Requirements

### Requirement: Supervisor OpenSpec readiness
Startup, doctor and wave-plan --readiness-lint SHALL verify the host CLI against each project minimum and check skill freshness offline.

#### Scenario: Unready host
- **WHEN** the CLI is absent, outdated or unverified, or skills drift
- **THEN** report the blocker before claim or dispatch and require remediation.
