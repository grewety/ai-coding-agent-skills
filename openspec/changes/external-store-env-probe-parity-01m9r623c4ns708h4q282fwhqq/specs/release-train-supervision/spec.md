## MODIFIED Requirements

### Requirement: Supervisor OpenSpec readiness
Startup, doctor and wave-plan --readiness-lint SHALL verify CLI against project minimum and skill freshness offline.

#### Scenario: Unready host
- **WHEN** CLI fails verification, skills drift or a prompt lacks pointer proof
- **THEN** report and block claim and dispatch until fixed

#### Scenario: External store
- **WHEN** product lacks AGENTS.md or openspec/
- **THEN** check each missing item in store
