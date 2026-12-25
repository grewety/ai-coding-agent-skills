## ADDED Requirements

### Requirement: Operator-directed backlog revisit

The Supervisor SHALL accept literal `revisit` with at most one valid project and no overrides. It SHALL begin with the read-only brief audit and readiness-linted wave plan.

#### Scenario: Review one card

- **WHEN** the operator requests a revisit
- **THEN** one numbered Backlog Revisit Card groups drop or supersede, promote or defer and reprioritize or re-sequence decisions with a parallel or sequential preview
- **AND** only approved items may be applied through wiki helpers with strict verification and repository commit controls
- **AND** the Supervisor stops without dispatching

#### Scenario: Reject ambiguous requests

- **WHEN** extra arguments, invalid project names or flags accompany revisit
- **THEN** parsing fails without effects on any train, claim or brief
