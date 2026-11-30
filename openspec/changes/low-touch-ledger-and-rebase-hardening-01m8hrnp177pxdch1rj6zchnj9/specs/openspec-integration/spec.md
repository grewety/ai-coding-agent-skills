## ADDED Requirements

### Requirement: Brief-bound local continuation
An integrated parent MAY explicitly adopt `propose-to-finish-ready` for a brief-bound Goal-First run. The system SHALL bind the sealed brief and its goal, scope, invariants, non-goals, spend and execution ceilings to the run and require validated planning and independent charter acceptance before automatic approval and local continuation.

#### Scenario: Unchanged brief and accepted plan
- **WHEN** strict native and metadata validation pass, proposalFreeze accepts a zero-finding charter-v1 approach review with only charter-validated declared deferrals and containment boundaries and no unaccepted coverage limitations, and the frozen contract is within the sealed brief and held ceilings
- **THEN** the system records the plan-only freeze and brief-bound approval and continues local implementation, gates and exact-candidate independent review to finish readiness within the original bounded authority
- **AND** exact-candidate implementation, PR-fix and closure reviews require an empty coverageLimitations array
- **AND** remote finish requires separate explicit operator authority

#### Scenario: Drift or missing evidence
- **WHEN** scope or invariants drift, covered planning bytes change after freeze, a required review or validation is missing, or a ceiling is exhausted
- **THEN** automatic continuation stops and the system requires operator disposition without widening authority

#### Scenario: No adoption or prior plan
- **WHEN** the integrated parent does not select this mode or an earlier frozen plan uses its original policy
- **THEN** existing approval and separate local grant boundaries remain in force

### Requirement: Content-addressed Goal Contract approval
Goal-First approval SHALL bind canonical covered planning content and authority rather than a raw parent commit identity, while preserving verified policy provenance and exact revision binding for candidate review, gate runs and finish.

#### Scenario: Unchanged clean rebase
- **WHEN** a clean rebase preserves all covered Goal Contract bytes, gates, scope and authority and verified policy provenance
- **THEN** the approved contract digest remains valid while candidate reviews and gates are rerun or independently admitted for the exact resulting SHA

#### Scenario: Changed covered content
- **WHEN** a rebase changes a covered artifact or contract boundary
- **THEN** the previous approval cannot authorize automatic continuation

### Requirement: Bounded finish remediation
An adopted low-touch finish grant SHALL admit one local fix, regression-test and independent re-review cycle for a genuine in-scope PR logic or custody finding within frozen file scope and held spend, preserving exact-head gates, lineage, untouched-worktree integrity and zero-waiver coverage.

#### Scenario: Eligible fix
- **WHEN** the finding and fix are verified within scope and do not weaken a safeguard
- **THEN** the system performs the bounded cycle and admits the resulting head only with the required exact-head evidence and independent review

#### Scenario: Ineligible or repeated finding
- **WHEN** a finding needs scope expansion, weakens a safeguard, requires false-positive disposition, or exceeds the one-cycle allowance
- **THEN** the system stops for operator disposition without silencing the finding

### Requirement: Distinguish duplicate check runs
The finish watcher SHALL identify required check runs by verified run identity and details URL in addition to their names and SHALL fail closed on unresolved ambiguity.

#### Scenario: Duplicate check names
- **WHEN** distinct push and pull-request runs share a check name
- **THEN** the watcher associates each observation with its actual run and head and does not substitute one run for another
