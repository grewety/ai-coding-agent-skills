## ADDED Requirements

### Requirement: Measured improvement admission
A heartbeat recommendation SHALL pass existing grant, custody, governance and dispatch checks. The Supervisor SHALL bind an improvement metric, baseline and target before promotion and require a comparable measurement and passing regression gates before recommending merge.

#### Scenario: An improvement misses its target
- **WHEN** comparable evidence shows the candidate falls short or introduces a regression
- **THEN** the Supervisor stops promotion and reverts or closes the candidate under applicable authority.
