## MODIFIED Requirements

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided planning or an immutable Goal-First contract. Review SHALL bind the exact candidate.
#### Scenario: Changed task definition
- WHEN a task or gate changes after Task-Guided approval
- THEN the previous digest is rejected
- AND only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN the reviewed SHA changes
- THEN the old review fails the new candidate gate
- AND finish may reuse it only with verified task-child, PR-fix or reviewed rebase lineage, plus new-head gates and authority
- AND readiness names the reviewed SHA, successor SHA and proof used
#### Scenario: Changed Goal Contract
- WHEN the approved outcome, scope, invariant, non-goal, gate or local authority changes
- THEN the previous approval cannot admit execution

### Requirement: Independent reviewer before merge
A PR SHALL require independent exact-candidate review and dispositioned findings before merge or branch deletion. Finish may reuse a prior review with independently verified task-child, PR-fix or reviewed rebase lineage.
#### Scenario: Implementer reviews itself
- WHEN the only available reviewer is the implementing session
- THEN merge and branch deletion stop
#### Scenario: Reviewed candidate rebase
- WHEN readiness evaluates a rebased head
- THEN reuse requires verified lineage, successor gates and authority
- AND readiness identifies both SHAs and the proof used
- AND failed proof requires ordinary exact-head review

### Requirement: Bounded mechanical companions
The system SHALL admit only declared mechanical edits tied to scoped packages.
#### Scenario: Required companion
- WHEN a scoped skill needs an allowlisted version or inventory update
- THEN preflight identifies the exact assertion and verifies the old and new values against package metadata
#### Scenario: Unauthorized drift
- WHEN an edit is unrelated or substantive outside scope
- THEN delivery stops for renewed authority
