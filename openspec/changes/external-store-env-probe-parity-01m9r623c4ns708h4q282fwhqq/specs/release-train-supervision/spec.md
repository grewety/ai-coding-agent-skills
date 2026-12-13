## MODIFIED Requirements

### Requirement: Supervisor OpenSpec readiness
Startup, doctor and wave-plan --readiness-lint SHALL check CLI minimum and skill freshness offline using Supervisor installation evidence.

#### Scenario: Unready host
- WHEN CLI missing, outdated or unverified, skills drift or a prompt lacks pointer proof
- THEN report and require remediation before claim or dispatch

#### Scenario: External store
- WHEN product lacks policy and openspec/
- THEN check both in store
