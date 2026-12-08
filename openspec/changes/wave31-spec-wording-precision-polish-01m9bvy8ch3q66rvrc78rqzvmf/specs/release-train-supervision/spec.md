## MODIFIED Requirements

### Requirement: Exclusive wave claim
Train SHALL claim a remaining wave durably, exclusively and atomically before dispatch. Allow at most one successor per claim; reconcile uncertain launches first.
#### Scenario: Final-wave race
- WHEN two continuations race for last wave
- THEN only one wins durable claim; only claimant may dispatch one successor
#### Scenario: Lost acknowledgement
- WHEN adapter loses dispatch-attempt acknowledgment
- THEN hold unresolved claim; block dispatch until actual launch reconciled

### Requirement: Resolve train context before authority
Before forming grant/pause path, Supervisor SHALL unambiguously resolve project, vault and private records root from verified context; verify repo reciprocity for explicit/automatic selection. Ambiguity SHALL trigger manual Decision Card without launch/promotion.
#### Scenario: One eligible project
- WHEN verified vault has exactly one non-wiki project & no explicit selection
- THEN Supervisor may select it only after verifying repo reciprocity
#### Scenario: Explicit project
- WHEN operator names eligible project in verified vault with multiple non-wiki projects
- THEN select only with verified repo reciprocity
#### Scenario: Stale association
- WHEN selected project's vault points to repo with unconfirmed reciprocity
- THEN manual Decision Card pre-grant/pause path; no launch/promotion
#### Scenario: Ambiguous context
- WHEN missing/conflicting/ambiguous project/vault/pause root, incl. multiple eligible unselected projects
- THEN manual Decision Card; infer no train or dispatch
